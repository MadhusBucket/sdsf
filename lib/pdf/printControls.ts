/**
 * Appends a non-printing action bar and auto-print trigger to a standalone
 * printable HTML document when opened in a top-level mobile browser tab
 * (`?print=1`). Desktop iframes do not pass `print=1`, so they stay untouched.
 */
export function injectPrintControls(html: string): string {
  const snippet = `
<style>
  .sdsf-print-bar {
    position: sticky;
    top: 0;
    z-index: 9999;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px 16px;
    background: #0B2A5B;
    color: #fff;
    font-family: -apple-system, BlinkMacSystemFont, 'Inter', sans-serif;
    box-shadow: 0 2px 10px rgba(0, 0, 0, 0.15);
  }
  .sdsf-print-bar button {
    appearance: none;
    border: 0;
    border-radius: 8px;
    padding: 10px 16px;
    font-size: 14px;
    font-weight: 600;
    cursor: pointer;
  }
  .sdsf-print-bar .sdsf-btn-back {
    background: rgba(255, 255, 255, 0.16);
    color: #fff;
  }
  .sdsf-print-bar .sdsf-btn-print {
    background: #fff;
    color: #0B2A5B;
  }
  @media print {
    .sdsf-print-bar {
      display: none !important;
    }
  }
</style>
<div class="sdsf-print-bar" role="region" aria-label="Print controls">
  <button type="button" class="sdsf-btn-back" onclick="if (window.opener && !window.opener.closed) { window.close(); } else { history.back(); }">Back</button>
  <button type="button" class="sdsf-btn-print" onclick="window.print()">Save as PDF / Print</button>
</div>
<script>
  (function () {
    var triggered = false;
    function triggerPrint() {
      if (triggered) return;
      triggered = true;
      setTimeout(function () { window.print(); }, 250);
    }
    window.addEventListener("load", function () {
      var fallback = setTimeout(triggerPrint, 1500);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          clearTimeout(fallback);
          triggerPrint();
        }, triggerPrint);
      } else {
        clearTimeout(fallback);
        triggerPrint();
      }
    });
  })();
</script>`;

  const bodyOpenIdx = html.search(/<body[^>]*>/i);
  if (bodyOpenIdx !== -1) {
    const closeTag = html.indexOf(">", bodyOpenIdx);
    if (closeTag !== -1) {
      return html.slice(0, closeTag + 1) + snippet + html.slice(closeTag + 1);
    }
  }
  return html + snippet;
}

/**
 * Returns true on mobile phones and tablets (including iPadOS 13+ which
 * reports Macintosh in UA), where `iframe.contentWindow.print()` is broken
 * or unreliable.
 */
export function isMobilePrintBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  if (/Android|iPhone|iPad|iPod|Mobile|IEMobile|Opera Mini/i.test(navigator.userAgent)) {
    return true;
  }
  return navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
}

/** Appends `print=1` to a relative invoice/export path while preserving existing query params. */
export function withPrintParam(relativePath: string): string {
  const sep = relativePath.includes("?") ? "&" : "?";
  return `${relativePath}${sep}print=1`;
}
