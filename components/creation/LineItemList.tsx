"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Reorder, useDragControls } from "framer-motion";
import { ChevronDown, ChevronUp, GripVertical, Lock, LockOpen } from "lucide-react";

import { ItemCard } from "@/components/creation/ItemCard";
import { Button } from "@/components/ui/button";
import { useDocumentStore } from "@/lib/stores/documentStore";
import type { LineItem } from "@/lib/types/database";
import { formatIndianCurrency } from "@/lib/utils/formatting";

/** Short version of a line item card, so a long bill fits on a phone while moving. */
function MovableItem({
  itemKey,
  item,
  count,
}: {
  itemKey: string;
  item: LineItem;
  count: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const dragControls = useDragControls();
  const moveLineItem = useDocumentStore((s) => s.moveLineItem);
  const slNo = item.sl_no;

  const handleMove = (direction: -1 | 1) => {
    const el = ref.current;
    if (!el) return;
    const before = el.offsetTop;
    flushSync(() => moveLineItem(slNo, direction));
    // Scroll along with the card, so the arrow stays under the finger for the next tap.
    window.scrollBy({ top: el.offsetTop - before, behavior: "smooth" });
  };

  return (
    <Reorder.Item
      ref={ref}
      as="div"
      value={itemKey}
      layout="position"
      dragListener={false}
      dragControls={dragControls}
      className="relative flex items-center gap-1 rounded-xl border bg-card py-2 pr-2 shadow-xs"
    >
      <span
        className="flex h-14 w-11 shrink-0 cursor-grab touch-none items-center justify-center text-muted-foreground select-none active:cursor-grabbing"
        onPointerDown={(event) => dragControls.start(event)}
        title="Hold and drag to move"
        aria-hidden
      >
        <GripVertical className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <span className="text-muted-foreground">#{slNo}</span>{" "}
          {item.description || "No title"}
        </p>
        {item.subtext ? (
          <p className="truncate text-xs text-muted-foreground">{item.subtext}</p>
        ) : null}
        <p className="text-sm font-bold tabular-nums">
          {formatIndianCurrency(item.amount)}
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 shrink-0"
        disabled={slNo === 1}
        onClick={() => handleMove(-1)}
        aria-label={`Move item ${slNo} up`}
      >
        <ChevronUp className="size-5" />
      </Button>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="size-11 shrink-0"
        disabled={slNo === count}
        onClick={() => handleMove(1)}
        aria-label={`Move item ${slNo} down`}
      >
        <ChevronDown className="size-5" />
      </Button>
    </Reorder.Item>
  );
}

/** The line item cards. They can only be moved after tapping "Unlock drag". */
export function LineItemList() {
  const itemKeys = useDocumentStore((s) => s.itemKeys);
  const lineItems = useDocumentStore((s) => s.draft.line_items);
  const reorderLineItems = useDocumentStore((s) => s.reorderLineItems);
  // Not remembered on purpose: every time the page opens, the cards are locked.
  const [unlocked, setUnlocked] = useState(false);
  const canMove = itemKeys.length > 1;
  const moving = unlocked && canMove;

  return (
    <>
      <div className="flex min-h-11 items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Line items</h2>
        {canMove ? (
          <Button
            type="button"
            variant={moving ? "default" : "outline"}
            className="h-11 px-4 text-sm"
            onClick={() => setUnlocked(!moving)}
          >
            {moving ? <Lock className="size-4" /> : <LockOpen className="size-4" />}
            {moving ? "Lock drag" : "Unlock drag"}
          </Button>
        ) : null}
      </div>

      {moving ? (
        <>
          <p className="text-sm text-muted-foreground">
            Hold the dots and drag, or tap the arrows. Tap Lock drag when
            done, or to edit an item.
          </p>
          <Reorder.Group
            as="div"
            axis="y"
            values={itemKeys}
            onReorder={reorderLineItems}
            className="space-y-2"
          >
            {itemKeys.map((key, index) => (
              <MovableItem
                key={key}
                itemKey={key}
                item={lineItems[index]}
                count={itemKeys.length}
              />
            ))}
          </Reorder.Group>
        </>
      ) : (
        itemKeys.map((key, index) => <ItemCard key={key} slNo={index + 1} />)
      )}
    </>
  );
}
