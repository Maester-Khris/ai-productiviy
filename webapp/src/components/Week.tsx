import type { ProposalAction, State } from "../../../shared/types";
import { shortDate } from "../dates";
import { DayList } from "./DayList";
import { ProposalSheet } from "./ProposalSheet";

export type Busy = "toggle" | "checkin" | "decide" | null;

interface Props {
  state: State;
  busy: Busy;
  error: string | null;
  message: string | null;
  movedIds: ReadonlySet<string>;
  sheetOpen: boolean;
  capped: boolean;
  starting: boolean;
  onRestart: () => void;
  onToggle: (id: string) => void;
  onCheckIn: () => void;
  onDecide: (action: ProposalAction["action"]) => void;
  onSheet: (open: boolean) => void;
}

export function Week(props: Props) {
  const { state, busy, error, message, movedIds, sheetOpen } = props;
  const { goal, events, proposal, reminders } = state;
  const done = events.filter((e) => e.status === "done").length;
  const missed = events.filter((e) => e.status === "missed").length;
  const showSheet = proposal !== null && sheetOpen;
  const restart = props.capped && !proposal;

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-6 pb-48">
      <header className="mb-4">
        <h1 className="text-2xl font-bold tracking-tight">{goal.title}</h1>
        <p className="text-sm text-stone-600">Goal date: {shortDate(goal.targetDate)}</p>
        <p className="mt-3 font-semibold">
          {done} of {events.length} done
        </p>
        <progress
          value={done}
          max={events.length || 1}
          aria-label="Sessions done"
          className="mt-1 block h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-done [&::-webkit-progress-bar]:bg-stone-200 [&::-webkit-progress-value]:bg-done"
        />
      </header>

      {missed > 0 && (
        <p className="mb-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-missed">
          <strong className="block">
            You're {missed} {missed === 1 ? "session" : "sessions"} behind.
          </strong>
          Let the agent find {missed === 1 ? "it" : "them"} a new day.
        </p>
      )}

      {reminders.map((r) => (
        <p key={r.id} className="mb-2 rounded-xl bg-agent-bg p-3 text-sm text-agent">
          {r.message}
        </p>
      ))}

      <DayList events={events} movedIds={movedIds} disabled={busy !== null} onToggle={props.onToggle} />

      <div className="fixed inset-x-0 bottom-0 z-10 bg-linear-to-t from-bg from-80% to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-md">
          <div aria-live="polite">
            {message && busy !== "checkin" && (
              <p className="mb-2 rounded-2xl bg-agent-bg p-3 font-medium text-agent shadow">{message}</p>
            )}
          </div>
          {error && !showSheet && (
            <p role="alert" className="mb-2 rounded-2xl border-2 border-missed bg-amber-50 p-3 font-medium text-missed">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={restart ? props.onRestart : proposal ? () => props.onSheet(true) : props.onCheckIn}
            disabled={busy !== null || props.starting}
            className={`w-full rounded-2xl py-4 text-lg font-semibold text-white shadow-lg disabled:opacity-70 ${
              busy === "checkin" ? "bg-agent motion-safe:animate-pulse" : "bg-primary"
            }`}
          >
            {busy === "checkin"
              ? "Looking at your week..."
              : props.starting
                ? "Setting up your week..."
                : restart
                  ? "Start a fresh demo"
                  : proposal
                    ? "Review proposal"
                    : "Agent check-in"}
          </button>
        </div>
      </div>

      {showSheet && (
        <ProposalSheet
          proposal={proposal}
          events={events}
          busy={busy === "decide"}
          error={error}
          onDecide={props.onDecide}
          onClose={() => props.onSheet(false)}
        />
      )}
    </main>
  );
}
