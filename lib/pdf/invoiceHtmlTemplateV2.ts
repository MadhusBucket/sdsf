import { format } from "date-fns";

import type { LineItem } from "@/lib/types/database";
import { inferGstFromDocument } from "@/lib/utils/calculations";
import { formatIndianCurrency } from "@/lib/utils/formatting";

import { escapeHtml } from "./escapeHtml";
import type { InvoiceHtmlPayload } from "./invoiceHtmlTemplate";

function parseDocDate(dateStr: string): Date {
  const d = dateStr.length >= 10 ? dateStr.slice(0, 10) : dateStr;
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

function filterLineItems(items: LineItem[]): LineItem[] {
  return items.filter((i) => {
    const desc = String(i.description ?? "").trim();
    const amount = Number(i.amount ?? 0);
    const qty = Number(i.qty ?? 0);
    return desc !== "" || amount !== 0 || qty !== 0;
  });
}

export function buildInvoiceHtmlV2(p: InvoiceHtmlPayload): string {
  const { document: doc, company, merchant, bank, signatoryName } = p;
  const title = doc.type === "invoice" ? "INVOICE" : "QUOTATION";
  const issueDate = format(parseDocDate(doc.date ?? ""), "dd MMMM yyyy").toUpperCase();
  const docIdLabel = doc.type === "invoice" ? "Invoice ID" : "Quotation ID";
  const rows = filterLineItems(Array.isArray(doc.items) ? doc.items : []);
  const subtotal = doc.subtotal ?? 0;
  const cgst = doc.cgst_amount ?? 0;
  const sgst = doc.sgst_amount ?? 0;
  const grandTotal = doc.grand_total ?? 0;
  const roundOff = doc.round_off ?? 0;
  const { gstEnabled, gstType } = inferGstFromDocument({
    subtotal,
    cgst_amount: cgst,
    sgst_amount: sgst,
    grand_total: grandTotal,
    round_off: roundOff,
  });
  const impliedIgst =
    gstEnabled && gstType === "inter"
      ? Math.round(((grandTotal - subtotal - roundOff) + Number.EPSILON) * 100) /
        100
      : 0;
  const subject = doc.subject?.trim();

  const subtotalRow = gstEnabled
    ? `
            <div class="total-row">
                <span>Subtotal</span>
                <span class="bold-num">${escapeHtml(formatIndianCurrency(subtotal))}</span>
            </div>`
    : "";

  const taxRows = !gstEnabled
    ? ""
    : gstType === "inter"
      ? `
            <div class="total-row">
                <span>IGST (18%)</span>
                <span class="bold-num">${escapeHtml(formatIndianCurrency(impliedIgst))}</span>
            </div>`
      : `
            <div class="total-row">
                <span>CGST (9%)</span>
                <span class="bold-num">${escapeHtml(formatIndianCurrency(cgst))}</span>
            </div>
            <div class="total-row">
                <span>SGST (9%)</span>
                <span class="bold-num">${escapeHtml(formatIndianCurrency(sgst))}</span>
            </div>`;

  const merchantGstin = merchant.gstin?.trim() || "N/A";
  const billGstin = company.gstin?.trim() || "N/A";
  const merchantLines = Array.isArray(merchant.addressLines) ? merchant.addressLines : [];
  const companyAddrLines = (company.address ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const dash = (v: string | null | undefined) => escapeHtml((v ?? "").trim() || "—");

  const poRow =
    doc.type === "invoice" && doc.po_number
      ? `
            <div class="meta-row">
                <div class="meta-row" style="border:none; width:100%">
                    <div class="meta-label">PO Number</div>
                    <div class="meta-value">${escapeHtml(doc.po_number)}</div>
                </div>
            </div>`
      : "";

  const tableBodyRows = rows
    .map((item) => {
      const sub = item.subtext?.trim();
      const qty = Number(item.qty ?? 0);
      const rate = Number(item.rate ?? 0);
      const amount = Number(item.amount ?? 0);
      const isLumpsum = item.is_lumpsum;
      const qtyDisplay = isLumpsum ? "-" : escapeHtml(String(qty));
      const unitDisplay = isLumpsum ? "-" : escapeHtml(item.unit ?? "");
      const rateDisplay = isLumpsum ? "-" : escapeHtml(formatIndianCurrency(rate));
      return `
            <tr>
                <td>${escapeHtml(String(item.sl_no ?? ""))}</td>
                <td>
                    <span class="item-title">${escapeHtml(item.description || "—")}</span>
                    ${sub ? `<span class="item-sub">${escapeHtml(sub)}</span>` : ""}
                </td>
                <td class="text-center bold-num">${qtyDisplay}</td>
                <td class="text-center">${unitDisplay}</td>
                <td class="text-right bold-num">${rateDisplay}</td>
                <td class="text-right bold-num">${escapeHtml(formatIndianCurrency(amount))}</td>
            </tr>`;
    })
    .join("");

  const subjectBlock =
    subject && subject.length > 0
      ? `
    <div class="subject">
        <strong>Subject:</strong>
        <span>${escapeHtml(subject)}</span>
    </div>`
      : "";

  const termsLine =
    doc.type === "quotation"
      ? `<p style="margin-top: 20px; font-size: 12.5px; line-height: 1.5;">Terms &amp; Conditions: Valid for 7 days from quote date</p>`
      : "";

  const paymentColumn = `
        <div class="payment-info">
            <strong>Payment Information</strong>
            <div class="payment-data">
                <span>Bank</span> <span>${dash(bank.bankName)}</span>
                <span>A/C No</span> <span>${dash(bank.accountNumber)}</span>
                <span>IFSC</span> <span>${dash(bank.ifsc)}</span>
                <span>Branch</span> <span>${dash(bank.branch)}</span>
            </div>
            ${termsLine}
        </div>`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(doc.doc_number ?? "")}</title>
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

        /* Palette: navy #0B2A5B (company name / strong accents), mid blue #2457A8,
           ice #EEF4FC / #F6F9FE (panels), line #D6E2F3 */

        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        @page {
            margin: 50px;
        }

        body {
            font-family: 'Inter', sans-serif;
            background-color: #fff;
            color: #0F172A;
            padding: 0;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
        }

        .container {
            max-width: 900px;
            margin: 0 auto;
            padding: 49px 0;
        }

        /* HEADER */
        header {
            display: flex;
            justify-content: space-between;
            align-items: flex-start;
            gap: 24px;
            padding-bottom: 24px;
            border-bottom: 1.5px solid #D6E2F3;
            margin-bottom: 28px;
        }

        .header-left {
            flex: 1;
            min-width: 0;
        }

        /* Balanced wrapping: long names split into two even lines
           (e.g. "SRI DAYANAND SARASWATI / FABRICATION & ENGG. WORKS")
           instead of one full line plus a short orphan. */
        .company-name {
            font-size: 28px;
            font-weight: 900;
            letter-spacing: -0.5px;
            line-height: 1.15;
            text-transform: uppercase;
            color: #0B2A5B;
            text-wrap: balance;
            overflow-wrap: anywhere;
        }

        .doc-title {
            margin-top: 10px;
        }

        .doc-title h2 {
            font-size: 22px;
            font-weight: 800;
            letter-spacing: normal;
            line-height: 1;
            text-transform: uppercase;
            color: #000;
        }

        /* METADATA CARD */
        .meta-box {
            min-width: 295px;
            flex-shrink: 0;
            border: 1px solid #D6E2F3;
            border-radius: 10px;
            overflow: hidden;
        }

        .meta-row {
            display: flex;
            align-items: center;
            border-bottom: 1px solid #D6E2F3;
        }

        .meta-row:last-child { border-bottom: none; }

        .meta-label {
            width: 120px;
            flex-shrink: 0;
            padding: 10px 12px 10px 14px;
            font-size: 10.5px;
            font-weight: 700;
            letter-spacing: 0.2px;
            text-transform: uppercase;
            white-space: nowrap;
            color: #4A6694;
        }

        .meta-value {
            padding: 10px 14px 10px 4px;
            font-size: 13px;
            font-weight: 700;
            white-space: nowrap;
            color: #0B2A5B;
        }

        /* ADDRESS CARDS */
        .address-grid {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 40px;
            margin-bottom: 24px;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .label {
            display: block;
            font-size: 10.5px;
            font-weight: 800;
            letter-spacing: 1.2px;
            text-transform: uppercase;
            color: #2457A8;
            margin-bottom: 10px;
        }

        .address-block strong {
            display: block;
            font-size: 14.5px;
            font-weight: 800;
            line-height: 1.3;
            text-transform: uppercase;
            color: #0B2A5B;
            margin-bottom: 8px;
            overflow-wrap: anywhere;
        }

        .address-block p {
            font-size: 12.5px;
            line-height: 1.5;
            color: #334155;
            overflow-wrap: anywhere;
        }

        /* SUBJECT */
        .subject {
            display: flex;
            align-items: baseline;
            gap: 14px;
            background: #F6F9FE;
            border-radius: 8px;
            padding: 12px 16px;
            margin-bottom: 26px;
        }

        .subject strong {
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #2457A8;
            white-space: nowrap;
        }

        .subject span {
            font-size: 14.5px;
            font-weight: 600;
            line-height: 1.45;
            color: #0F172A;
        }

        /* TABLE */
        table {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            margin-bottom: 28px;
        }

        thead th {
            background: #0B2A5B;
            color: #fff;
            text-align: left;
            padding: 11px 10px;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.8px;
            text-transform: uppercase;
        }

        thead th:first-child { border-radius: 8px 0 0 8px; }
        thead th:last-child { border-radius: 0 8px 8px 0; }

        tr {
            page-break-inside: avoid;
            break-inside: avoid;
        }

        td {
            padding: 10px 10px;
            border-bottom: 1px solid #E3EAF5;
            vertical-align: top;
            font-size: 13px;
            color: #0F172A;
        }

        tbody tr:nth-child(even) td {
            background: #F7FAFE;
        }

        td:first-child {
            font-size: 13px;
            font-weight: 600;
            color: #4A6694;
        }

        .item-title {
            display: block;
            font-weight: 700;
            font-size: 14.5px;
            color: #0B2A5B;
            margin-bottom: 3px;
            overflow-wrap: anywhere;
        }

        .item-sub {
            font-size: 13px;
            font-weight: 500;
            line-height: 1.5;
            color: #475569;
            overflow-wrap: anywhere;
        }

        @media print {
            .company-name { font-size: 23px; }
            .item-title { font-size: 15px; }
            .item-sub { font-size: 13px; color: #3F4B5F; }
        }

        .text-right { text-align: right; }
        .text-center { text-align: center; }
        td.text-right { white-space: nowrap; }
        td.text-center { font-size: 13px; }
        .bold-num { font-weight: 600; font-size: 13px; font-variant-numeric: tabular-nums; }
        td.bold-num { font-weight: 600; font-size: 13px; }

        /* TOTALS */
        .totals-container {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 30px;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .totals-box {
            width: 330px;
            background: #F6F9FE;
            border: 1px solid #D6E2F3;
            border-radius: 10px;
            overflow: hidden;
        }

        .total-row {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 10px 16px;
            font-size: 13.5px;
            color: #334155;
            border-bottom: 1px solid #D6E2F3;
        }

        .total-row .bold-num {
            font-size: 14px;
            color: #0F172A;
        }

        .total-row.main {
            background: #0B2A5B;
            color: #fff;
            padding: 14px 16px;
            border-bottom: none;
        }

        .total-row.main span:first-child {
            font-size: 13px;
            font-weight: 800;
            letter-spacing: 2px;
        }

        .total-row.main span:last-child {
            font-size: 20px;
            font-weight: 800;
            font-variant-numeric: tabular-nums;
        }

        /* FOOTER */
        .footer-grid {
            display: grid;
            grid-template-columns: 1.4fr 1fr;
            gap: 28px;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .payment-info {
            border: 1px solid #D6E2F3;
            border-radius: 10px;
            padding: 16px 18px;
            page-break-inside: avoid;
            break-inside: avoid;
        }

        .payment-info strong {
            display: block;
            font-size: 11px;
            font-weight: 800;
            letter-spacing: 1.2px;
            text-transform: uppercase;
            color: #2457A8;
            border-bottom: 1px solid #D6E2F3;
            padding-bottom: 8px;
            margin-bottom: 12px;
        }

        .payment-data {
            display: grid;
            grid-template-columns: 80px 1fr;
            gap: 6px 10px;
            font-size: 13px;
        }

        .payment-data span:nth-child(odd) {
            align-self: center;
            font-size: 11px;
            font-weight: 700;
            letter-spacing: 0.5px;
            text-transform: uppercase;
            color: #4A6694;
        }

        .payment-data span:nth-child(even) {
            font-weight: 600;
            color: #0F172A;
            overflow-wrap: anywhere;
        }

        .payment-info p {
            color: #475569;
        }

        .auth-sign {
            text-align: right;
            display: flex;
            flex-direction: column;
            justify-content: flex-end;
        }

        .sign-line {
            border-bottom: 1.5px solid #D2D2D2;
            margin-bottom: 10px;
        }

        .auth-sign p {
            font-size: 11.5px;
            font-weight: 700;
            letter-spacing: 1px;
            text-transform: uppercase;
            color: #4A6694;
        }

        .auth-sign p.signatory {
            padding-bottom: 10px;
            font-size: 16px;
            font-weight: 800;
            letter-spacing: 0.3px;
            color: #0B2A5B;
        }
    </style>
</head>
<body>

<div class="container">
    <header>
        <div class="header-left">
            ${merchant.name ? `<h1 class="company-name">${escapeHtml(merchant.name)}</h1>` : ""}
            <div class="doc-title">
                <h2>${escapeHtml(title)}</h2>
            </div>
        </div>

        <div class="meta-box">
            <div class="meta-row">
                <div class="meta-label">Date</div>
                <div class="meta-value">${escapeHtml(issueDate)}</div>
            </div>
            <div class="meta-row">
                <div class="meta-label">${escapeHtml(docIdLabel)}</div>
                <div class="meta-value">${escapeHtml(doc.doc_number ?? "—")}</div>
            </div>
            ${poRow}
        </div>
    </header>

    <div class="address-grid">
        <div class="address-block">
            <span class="label">From</span>
            ${merchant.name ? `<strong>${escapeHtml(merchant.name)}</strong>` : ""}
            ${merchantLines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
            ${merchant.phone ? `<p>${escapeHtml(merchant.phone)}</p>` : ""}
            ${merchant.email ? `<p>${escapeHtml(merchant.email)}</p>` : ""}
            <p>GSTIN: ${escapeHtml(merchantGstin)}</p>
        </div>
        <div class="address-block">
            <span class="label">Bill To</span>
            <strong>${escapeHtml(company.name)}</strong>
            ${companyAddrLines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}
            <p>GST: ${escapeHtml(billGstin)}</p>
        </div>
    </div>

    ${subjectBlock}

    <table>

        <thead>
            <tr>
                <th style="width: 50px;">SL</th>
                <th>Description of Work</th>
                <th class="text-center" style="width: 60px;">Qty</th>
                <th class="text-center" style="width: 60px;">Unit</th>
                <th class="text-right" style="width: 120px;">Unit Price</th>
                <th class="text-right" style="width: 140px;">Amount</th>
            </tr>
        </thead>
        <tbody>
            ${tableBodyRows}
        </tbody>
    </table>

    <div class="totals-container">
        <div class="totals-box">
            ${subtotalRow}
            ${taxRows}
            <div class="total-row main">
                <span>TOTAL</span>
                <span>${escapeHtml(formatIndianCurrency(grandTotal))}</span>
            </div>
        </div>
    </div>

    <div class="footer-grid">
        ${paymentColumn}
        <div class="auth-sign">
            <p class="signatory">${escapeHtml(signatoryName)}</p>
            <div class="sign-line"></div>
            <p>Authorised Signatory</p>
        </div>
    </div>
</div>

</body>
</html>`;
}
