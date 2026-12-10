import { useCallback, useEffect, useState } from "react";
import type { ProposalAction, State } from "../../shared/types";
import { api, ApiError, guest } from "./api";
import { type Busy, type ChatMessage, Dashboard } from "./components/Dashboard";
import { reducedMotion } from "./components/DayList";
import { Landing } from "./components/Landing";

const NOTHING_MOVED: ReadonlySet<string> = new Set();

let nextMessageId = 1;
const msgId = (prefix: string): string => `${prefix}-${nextMessageId++}`;

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : "Something went wrong. Try again.";

const isGone = (error: unknown): boolean => error instanceof ApiError && (error.status === 401 || error.status === 404);

function titlesById(state: State): Record<string, string> {
  const map: Record<string, string> = {};
  for (const event of state.events) {
    map[event.id] = event.title;
  }
  return map;
}

function initialMessages(state: State): ChatMessage[] {
  const list: ChatMessage[] = [
    {
      id: msgId("agent"),
      kind: "agent",
      text: `I'm watching "${state.goal.title}". Run an agent check-in anytime — nothing changes until you approve.`,
    },
  ];
  if (state.proposal) {
    list.push({
      id: msgId("proposal"),
      kind: "proposal",
      proposal: state.proposal,
      status: "pending",
      oldTitles: titlesById(state),
    });
  }
  return list;
}

export function App() {
  const [state, setState] = useState<State | null>(null);
  const [loading, setLoading] = useState(() => guest.get() !== null);
  const [starting, setStarting] = useState(false);
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState<string | null>(null);
  const [movedIds, setMovedIds] = useState(NOTHING_MOVED);
  const [capped, setCapped] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sessionKey, setSessionKey] = useState(0);

  const fail = useCallback((cause: unknown) => {
    if (isGone(cause)) {
      guest.clear();
      setState(null);
      setMessages([]);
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
      .then((loaded) => {
        setState(loaded);
        setMessages(initialMessages(loaded));
      })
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
      if (!isGone(cause) && (kind === "checkin" || kind === "decide")) {
        setMessages((prev) => [
          ...prev.map((m): ChatMessage => (m.kind === "agent" && m.thinking ? { ...m, thinking: false } : m)),
          { id: msgId("error"), kind: "error", text: messageOf(cause) },
        ]);
      }
      // 409: the proposal changed under us, so show what the server has now.
      if (cause instanceof ApiError && cause.status === 409) {
        await api
          .getState()
          .then((fresh) => {
            setState(fresh);
            setMessages((prev) =>
              prev.map(
                (m): ChatMessage =>
                  m.kind === "proposal" && m.status === "pending" && m.proposal.id !== fresh.proposal?.id
                    ? { ...m, status: "superseded" }
                    : m,
              ),
            );
          })
          .catch(fail);
      }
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
      setMovedIds(NOTHING_MOVED);
      setCapped(false);
      setState(next);
      setMessages(initialMessages(next));
      setSessionKey((k) => k + 1);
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
    });

  const checkIn = () =>
    run("checkin", async () => {
      const thinkingId = msgId("agent");
      setMovedIds(NOTHING_MOVED);
      setMessages((prev) => [
        ...prev,
        { id: thinkingId, kind: "agent", text: "Looking at your week...", thinking: true },
      ]);
      const { message: reply, ...next } = await api.checkIn();
      setState(next);
      setMessages((prev) => {
        const updated: ChatMessage[] = prev.map((m): ChatMessage => {
          if (m.id === thinkingId && m.kind === "agent") return { ...m, thinking: false };
          if (m.kind === "proposal" && m.status === "pending") return { ...m, status: "superseded" };
          return m;
        });
        updated.push({ id: msgId("agent"), kind: "agent", text: reply });
        if (next.proposal) {
          updated.push({
            id: msgId("proposal"),
            kind: "proposal",
            proposal: next.proposal,
            status: "pending",
            oldTitles: titlesById(next),
          });
        }
        return updated;
      });
    });

  const decide = (action: ProposalAction["action"]) =>
    run("decide", async () => {
      const proposal = state?.proposal;
      if (!proposal) return;
      const next = await api.decide(proposal.id, action);
      if (action === "reject") {
        setState(next);
        setMessages((prev) => [
          ...prev.map((m): ChatMessage =>
            m.kind === "proposal" && m.proposal.id === proposal.id ? { ...m, status: "rejected" } : m,
          ),
          { id: msgId("agent"), kind: "agent", text: "Okay, your week stays as it is." },
        ]);
        return;
      }

      const first = proposal.changes[0]?.event_id;
      if (first) {
        document
          .querySelector(`[data-id="${CSS.escape(first)}"]`)
          ?.scrollIntoView({ block: "center", behavior: reducedMotion() ? "auto" : "smooth" });
        if (!reducedMotion()) {
          await new Promise((resolve) => setTimeout(resolve, 450));
        }
      }
      setMovedIds(new Set(proposal.changes.map((c) => c.event_id)));
      setState(next);
      setMessages((prev) => [
        ...prev.map((m): ChatMessage =>
          m.kind === "proposal" && m.proposal.id === proposal.id ? { ...m, status: "approved" } : m,
        ),
        { id: msgId("agent"), kind: "agent", text: "Done. Your week is rebuilt." },
      ]);
    });

  const sendMessage = (text: string) => {
    const reply = state?.proposal
      ? "You have a proposal ready above — tap Approve or Reject, or run another Agent check-in anytime."
      : capped
        ? "You've reached the check-in limit for this demo. Start a fresh demo below to run another check-in."
        : "I rebuild schedules directly from your week. Tap Agent check-in below and I'll propose changes — nothing changes until you approve.";
    setMessages((prev) => [
      ...prev,
      { id: msgId("user"), kind: "user", text },
      { id: msgId("agent"), kind: "agent", text: reply },
    ]);
  };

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
    <Dashboard
      key={sessionKey}
      state={state}
      busy={busy}
      error={error}
      movedIds={movedIds}
      capped={capped}
      starting={starting}
      messages={messages}
      onRestart={tryIt}
      onToggle={toggle}
      onCheckIn={checkIn}
      onDecide={decide}
      onSendMessage={sendMessage}
    />
  );
}
