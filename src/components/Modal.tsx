"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { card, iconButton } from "@/lib/styles";
import { CloseIcon } from "./icons";

export function Modal({
  open,
  onClose,
  title,
  closeLabel,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      {...({ closedby: "any" } as object)}
      onClose={onClose}
      className={`m-auto max-h-[90vh] w-[calc(100%-2rem)] overflow-y-auto ${closeLabel ? "max-w-2xl p-4 sm:p-6" : "max-w-md p-6"} text-left text-ink backdrop:bg-black/40 ${card}`}
      onClick={(event) => {
        const dialog = event.currentTarget;
        if ("closedBy" in HTMLDialogElement.prototype || event.target !== dialog) return;
        const rect = dialog.getBoundingClientRect();
        if (
          event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom
        ) dialog.close();
      }}
    >
      <h1 id={titleId} className={`text-lg font-semibold text-ink ${closeLabel ? "mb-3 pr-11" : "mb-4"}`}>
        {title}
      </h1>
      {open && (
        <>
          {children}
          {closeLabel && (
            <button
              type="button"
              aria-label={closeLabel}
              title={closeLabel}
              className={`${iconButton} absolute top-2 right-2 min-h-11 min-w-11 sm:top-4 sm:right-4`}
              onClick={() => dialogRef.current?.close()}
            >
              <CloseIcon className="size-5" />
            </button>
          )}
        </>
      )}
    </dialog>
  );
}
