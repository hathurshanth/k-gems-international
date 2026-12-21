"use client";
import { useEffect, useRef } from "react";
export type Confirmation = {
  title: string;
  message: string;
  action: string;
  run: () => Promise<void>;
};
export default function Confirm({
  item,
  busy,
  onClose,
  onConfirm,
}: {
  item: Confirmation;
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    const before = document.activeElement as HTMLElement | null;
    el?.showModal();
    return () => {
      el?.close();
      before?.focus();
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className="portal-dialog"
      aria-labelledby="confirm-title"
      aria-describedby="confirm-body"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onClose();
      }}
    >
      <h2 id="confirm-title">{item.title}</h2>
      <p id="confirm-body">{item.message}</p>
      <div className="actions">
        <button
          className="btn"
          type="button"
          disabled={busy}
          autoFocus
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          className="btn primary"
          type="button"
          disabled={busy}
          onClick={onConfirm}
        >
          {busy ? "Saving…" : item.action}
        </button>
      </div>
    </dialog>
  );
}
