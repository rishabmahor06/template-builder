import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MdHelpOutline, MdWarningAmber } from "react-icons/md";

const ANIM_MS = 200;

function ConfirmDialog({ request, onDone }) {
  const snap = useRef(request);
  if (request) snap.current = request;
  const opts = snap.current || {};
  const open = !!request;
  const [mounted, setMounted] = useState(open);
  const [shown, setShown] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const cancelRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) {
      setShown(false);
      const t = setTimeout(() => setMounted(false), ANIM_MS);
      return () => clearTimeout(t);
    }
    setMounted(true);
    setTyped("");
    setBusy(false);
    setError("");
    const r = requestAnimationFrame(() => {
      setShown(true);
      (opts.requireText ? inputRef.current : cancelRef.current)?.focus();
    });
    return () => cancelAnimationFrame(r);
  }, [open, request]);

  const danger = opts.tone === "danger";
  const locked = !!opts.requireText && typed.trim().toUpperCase() !== String(opts.requireText).toUpperCase();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (!busy) onDone(false);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open, onDone, busy]);

  const accept = async () => {
    if (locked || busy) return;
    if (!opts.onConfirm) return onDone(true);
    setBusy(true);
    setError("");
    try {
      await opts.onConfirm();
      onDone(true);
    } catch (err) {
      setError(err?.message || "Something went wrong. Please try again.");
      setBusy(false);
    }
  };

  if (!mounted) return null;

  return createPortal(
    <div className={`fixed inset-0 z-[90] flex items-end justify-center p-3 sm:items-center sm:p-4 ${open ? "" : "pointer-events-none"}`}>
      <div
        className={`absolute inset-0 bg-zinc-900/40 backdrop-blur-[2px] transition-opacity duration-200 ${shown ? "opacity-100" : "opacity-0"}`}
        onClick={() => !busy && onDone(false)}
      />
      <div
        role="alertdialog"
        aria-modal="true"
        className={`relative w-full max-w-[420px] rounded-2xl bg-white p-5 shadow-2xl transition-all duration-200 ease-out sm:p-6 ${
          shown ? "translate-y-0 scale-100 opacity-100" : "translate-y-4 scale-95 opacity-0"
        }`}
      >
        <div className="flex gap-3.5">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
              danger ? "bg-red-50 text-red-600" : "bg-blue-50 text-blue-600"
            }`}
          >
            {danger ? <MdWarningAmber size={22} /> : <MdHelpOutline size={22} />}
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-[15.5px] font-bold text-zinc-900">{opts.title || "Are you sure?"}</h3>
            {opts.message && <div className="mt-1.5 break-words text-[13px] leading-relaxed text-zinc-500">{opts.message}</div>}
          </div>
        </div>

        {opts.requireText && (
          <label className="mt-4 block">
            <span className="text-[12px] text-zinc-500">
              Type <b className="font-mono text-zinc-800">{opts.requireText}</b> to confirm
            </span>
            <input
              ref={inputRef}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && accept()}
              disabled={busy}
              className="mt-1.5 h-10 w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 font-mono text-[13px] uppercase outline-none focus:border-red-400 focus:bg-white"
            />
          </label>
        )}

        {error && <p className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-700">{error}</p>}

        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            onClick={() => onDone(false)}
            disabled={busy}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-zinc-300 bg-zinc-100 px-5 text-[13px] font-semibold text-zinc-800 transition-colors hover:bg-zinc-200 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {opts.cancelLabel || "Cancel"}
          </button>
          <button
            onClick={accept}
            disabled={locked || busy}
            className={`inline-flex h-10 min-w-[130px] items-center justify-center gap-2 rounded-lg border border-transparent px-5 text-[13px] font-bold text-white shadow-sm transition-colors disabled:cursor-not-allowed ${
              locked ? "opacity-40" : ""
            } ${danger ? "bg-red-600 hover:bg-red-700" : "bg-zinc-900 hover:bg-zinc-700"}`}
          >
            {busy && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {busy ? opts.busyLabel || "Please wait…" : opts.confirmLabel || "Confirm"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

export function useConfirm() {
  const [request, setRequest] = useState(null);
  const confirm = useCallback((opts) => new Promise((resolve) => setRequest({ ...opts, resolve })), []);
  const onDone = useCallback((value) => {
    setRequest((cur) => {
      cur?.resolve(value);
      return null;
    });
  }, []);
  return [confirm, <ConfirmDialog request={request} onDone={onDone} />];
}
