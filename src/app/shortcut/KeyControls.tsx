"use client";

import { useState, useTransition } from "react";
import { DeleteButton } from "@/components/DeleteButton";
import { Modal } from "@/components/Modal";
import type { Dictionary } from "@/i18n/dictionaries";
import { buttonPrimary, buttonSecondary } from "@/lib/styles";
import { createKey, deleteKey } from "./actions";

export function KeyControls({ writable, hasKey, copy, common }: {
  writable: boolean;
  hasKey: boolean;
  copy: Dictionary["shortcut"];
  common: Dictionary["common"];
}) {
  const [token, setToken] = useState("");
  const [status, setStatus] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function generate() {
    startTransition(async () => {
      setToken(await createKey());
      setStatus("");
      setConfirming(false);
    });
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-3">
        {writable ? (
          <button type="button" className={buttonPrimary} disabled={pending} onClick={hasKey ? () => setConfirming(true) : generate}>
            {pending ? common.saving : hasKey ? copy.replace : copy.create}
          </button>
        ) : <p>{copy.readOnly}</p>}
        {hasKey && !pending && <DeleteButton
          action={async () => { await deleteKey(); setToken(""); }}
          label={copy.remove} pendingLabel={common.deleting} cancelLabel={common.cancel} confirmMessage={copy.confirmRemove}
        />}
      </div>
      <Modal open={confirming} title={copy.replace} onClose={() => setConfirming(false)}>
        <p>{copy.confirmReplace}</p>
        <div className="mt-4 flex gap-2">
          <button type="button" autoFocus className={`${buttonSecondary} flex-1`} onClick={() => setConfirming(false)}>{common.cancel}</button>
          <button type="button" className={buttonPrimary} disabled={pending} onClick={generate}>{pending ? common.saving : copy.replace}</button>
        </div>
      </Modal>
      {token && hasKey && writable && (
        <div className="space-y-2 rounded-lg bg-canvas p-3">
          <p role="status">{copy.once}</p>
          <code className="block select-all break-all">{token}</code>
          <button type="button" className={buttonPrimary} onClick={async () => {
            try {
              await navigator.clipboard.writeText(token);
              setStatus(copy.copied);
            } catch {
              setStatus(copy.copyFailed);
            }
          }}>{copy.copy}</button>
          <p role="status">{status}</p>
        </div>
      )}
    </>
  );
}
