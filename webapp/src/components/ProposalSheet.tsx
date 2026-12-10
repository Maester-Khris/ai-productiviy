import { useEffect, useRef } from "react";
import type { Proposal, ProposalAction, SessionEvent } from "../../../shared/types";
import { dayAndTime } from "../dates";

interface Props {
  proposal: Proposal;
  events: SessionEvent[];
  busy: boolean;
  error: string | null;
  onDecide: (action: ProposalAction["action"]) => void;
  onClose: () => void;
}

export function ProposalSheet({ proposal, events, busy, error, onDecide, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (el && !el.open) el.showModal();
    return () => el?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="sheet flex-col rounded-t-3xl bg-white p-0 text-ink"
      aria-labelledby="proposal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div className="flex items-center justify-between px-5 pt-4">
        <h2 id="proposal-title" className="text-xl font-bold">
          Your new week
        </h2>
        <button type="button" onClick={onClose} className="rounded-lg px-2 py-2 text-sm font-semibold text-stone-600">
          Later
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-3">
        <p className="mt-2 rounded-2xl bg-agent-bg p-4 font-medium text-agent">{proposal.summary}</p>
        <ul className="mt-3 divide-y divide-stone-200">
          {proposal.changes.map((c) => {
            const oldTitle = events.find((e) => e.id === c.event_id)?.title;
            return (
              <li key={c.event_id} className="py-3">
                <div className="font-semibold">
                  {c.title}
                  {oldTitle && oldTitle !== c.title && (
                    <span className="text-sm font-normal text-stone-600"> (was {oldTitle})</span>
                  )}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
                  <span className="sr-only">From </span>
                  <s className="rounded-lg bg-stone-100 px-2 py-1 text-stone-600">{dayAndTime(c.from)}</s>
                  <span aria-hidden="true">→</span>
                  <span className="sr-only"> to </span>
                  <strong className="rounded-lg bg-agent px-2 py-1 text-white">{dayAndTime(c.to)}</strong>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="border-t border-stone-200 px-5 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="mb-2 font-medium text-missed">
            {error}
          </p>
        )}
        <p className="mb-2 text-center text-sm text-stone-600">Nothing changes until you approve.</p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => onDecide("reject")}
            disabled={busy}
            className="flex-1 rounded-2xl border-2 border-stone-300 py-4 font-semibold disabled:opacity-60"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => onDecide("approve")}
            disabled={busy}
            autoFocus
            className="flex-[2] rounded-2xl bg-primary py-4 text-lg font-semibold text-white disabled:opacity-60"
          >
            {busy ? "Saving..." : "Approve"}
          </button>
        </div>
      </div>
    </dialog>
  );
}
