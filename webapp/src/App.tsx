import { useCallback, useEffect, useState } from "react";
import type { ProposalAction, State } from "../../shared/types";
import { api, ApiError, guest } from "./api";
import { reducedMotion } from "./components/DayList";
import { Landing } from "./components/Landing";
import { type Busy, Week } from "./components/Week";

const NOTHING_MOVED: ReadonlySet<string> = new Set();

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";

const isGone = (error: unknown): boolean => error instanceof ApiError && (error.status === 401 || error.status === 404);

export function App() {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(() => guest.get() !== null);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [movedIds, setMovedIds] = useState(NOTHING_MOVED);
  const [sheetOpen, setSheetOpen] = useState(true);
  const [capped, setCapped] = useState(false);

  const fail = useCallback((cause: unknown) => {
    if (isGone(cause)) {
      guest.clear();
      setState(null);
      setError("Your demo session ended. Tap Try it to start a new one.");
    } else {
      setError(messageOf(cause));
    }
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    api
      .getState()
      .then(setState)
      .catch(fail)
      .finally(() => setLoading(false));
  }, [fail]);

  useEffect(() => {
    if (guest.get()) load();
  }, [load]);

  async function run(kind: Exclude<Busy, null>, action: () => Promise<void>) {
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (cause) {
      fail(cause);
      if (cause instanceof ApiError && cause.status === 429) setCapped(true);
      // 409: the proposal changed under us, so show what the server has now.
      if (cause instanceof ApiError && cause.status === 409) await api.getState().then(setState).catch(fail);
    } finally {
      setBusy(null);
    }
  }

  async function tryIt() {
    setStarting(true);
    setError(null);
    try {
      const { guestId, ...next } = await api.tryIt();
      guest.set(guestId);
      setMessage(null);
      setMovedIds(NOTHING_MOVED);
      setCapped(false);
      setState(next);
      window.scrollTo(0, 0);
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      setStarting(false);
    }
  }

  const toggle = (id: string) =>
    run("toggle", async () => {
      setState(await api.toggle(id));
      setMessage(null);
    });

  const checkIn = () =>
    run("checkin", async () => {
      setMessage(null);
      setMovedIds(NOTHING_MOVED);
      const { message: reply, ...next } = await api.checkIn();
      setState(next);
      setSheetOpen(true);
      if (!next.proposal) setMessage(reply);
    });

  const decide = (action: ProposalAction["action"]) =>
    run("decide", async () => {
      const proposal = state?.proposal;
      if (!proposal) return;
      const next = await api.decide(proposal.id, action);
      if (action === "reject") {
        setState(next);
        setMessage("Okay, your week stays as it is.");
        return;
      }
      // Close the sheet and bring the sessions into view first, so the slide is seen.
      setSheetOpen(false);
      const first = proposal.changes[0]?.event_id;
      if (first) {
        document
          .querySelector(`[data-id="${CSS.escape(first)}"]`)
          ?.scrollIntoView({ block: "start", behavior: reducedMotion() ? "auto" : "smooth" });
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
      setMovedIds(new Set(proposal.changes.map((c) => c.event_id)));
      setState(next);
      setMessage("Done. Your week is rebuilt.");
    });

  if (loading) {
    return (
      <p role="status" className="flex min-h-dvh items-center justify-center text-stone-600">
        Loading your week...
      </p>
    );
  }

  if (!state) {
    // A saved guest whose state failed to load for a passing reason can retry.
    if (guest.get() && error && !starting) {
      return (
        <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-6 text-center">
          <p role="alert" className="font-medium text-missed">
            {error}
          </p>
          <button type="button" onClick={load} className="w-full rounded-2xl bg-primary py-4 font-semibold text-white">
            Try again
          </button>
          <button type="button" onClick={tryIt} className="py-2 font-semibold text-primary">
            Start over
          </button>
        </main>
      );
    }
    return <Landing busy={starting} error={error} onTry={tryIt} />;
  }

  return (
    <Week
      state={state}
      busy={busy}
      error={error}
      message={message}
      movedIds={movedIds}
      sheetOpen={sheetOpen}
      capped={capped}
      starting={starting}
      onRestart={tryIt}
      onToggle={toggle}
      onCheckIn={checkIn}
      onDecide={decide}
      onSheet={setSheetOpen}
    />
  );
}
