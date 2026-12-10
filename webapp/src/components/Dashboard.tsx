import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Goal, Proposal, ProposalAction, SessionEvent, State } from "../../../shared/types";
import { dayAndTime, shortDate } from "../dates";
import { DayList, reducedMotion } from "./DayList";

export type Busy = "toggle" | "checkin" | "decide" | null;

export type ChatMessage =
  | { id: string; kind: "user"; text: string }
  | { id: string; kind: "agent"; text: string; thinking?: boolean }
  | { id: string; kind: "error"; text: string }
  | {
      id: string;
      kind: "proposal";
      proposal: Proposal;
      status: "pending" | "approved" | "rejected" | "superseded";
      oldTitles: Record<string, string>;
    };

interface ExtraGoal {
  goal: Goal;
  events: SessionEvent[];
}

interface Props {
  state: State;
  busy: Busy;
  error: string | null;
  movedIds: ReadonlySet<string>;
  capped: boolean;
  starting: boolean;
  messages: ChatMessage[];
  onRestart: () => void;
  onToggle: (id: string) => void;
  onCheckIn: () => void;
  onDecide: (action: ProposalAction["action"]) => void;
  onSendMessage: (text: string) => void;
}

const EMPTY_MOVED: ReadonlySet<string> = new Set();

function offsetDateInput(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString("en-CA");
}

function dateInputToIso(dateStr: string): string {
  return new Date(`${dateStr}T09:00:00`).toISOString();
}

function sortByStart(events: SessionEvent[]): SessionEvent[] {
  return [...events].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

function toggleLocalEvent(event: SessionEvent): SessionEvent {
  if (event.status !== "done") return { ...event, status: "done" };
  return { ...event, status: Date.parse(event.startsAt) < Date.now() ? "missed" : "planned" };
}

function summarize(events: SessionEvent[]) {
  let done = 0;
  let missed = 0;
  let upcoming = 0;
  for (const e of events) {
    if (e.status === "done") done += 1;
    else if (e.status === "missed") missed += 1;
    else upcoming += 1;
  }
  const total = events.length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { done, missed, upcoming, total, percent };
}

export function Dashboard({
  state,
  busy,
  error,
  movedIds,
  capped,
  starting,
  messages,
  onRestart,
  onToggle,
  onCheckIn,
  onDecide,
  onSendMessage,
}: Props) {
  const [selectedGoalId, setSelectedGoalId] = useState(state.goal.id);
  const [extraGoals, setExtraGoals] = useState<ExtraGoal[]>([]);
  const [primaryLocalEvents, setPrimaryLocalEvents] = useState<SessionEvent[]>([]);

  const [showAddGoal, setShowAddGoal] = useState(false);
  const [newGoalTitle, setNewGoalTitle] = useState("");
  const [newGoalDate, setNewGoalDate] = useState(() => offsetDateInput(30));

  const [showLogProgress, setShowLogProgress] = useState(false);
  const [logTitle, setLogTitle] = useState("");
  const [logDate, setLogDate] = useState(() => offsetDateInput(0));

  const [draft, setDraft] = useState("");
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const localSeq = useRef(1);
  const chatLogRef = useRef<HTMLDivElement>(null);

  const primaryEvents = useMemo(
    () => (primaryLocalEvents.length === 0 ? state.events : sortByStart([...state.events, ...primaryLocalEvents])),
    [state.events, primaryLocalEvents],
  );

  const allGoals = useMemo(
    () => [{ goal: state.goal, events: primaryEvents, isPrimary: true }, ...extraGoals.map((g) => ({ ...g, isPrimary: false }))],
    [state.goal, primaryEvents, extraGoals],
  );

  const activeEntry = allGoals.find((g) => g.goal.id === selectedGoalId) ?? allGoals[0];
  const stats = useMemo(() => summarize(activeEntry.events), [activeEntry.events]);

  useEffect(() => {
    const el = chatLogRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: reducedMotion() ? "auto" : "smooth" });
  }, [messages, mobileChatOpen]);

  function handleAddGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = newGoalTitle.trim();
    if (!title || !newGoalDate) return;
    const id = `local-goal-${localSeq.current++}`;
    const created: ExtraGoal = {
      goal: { id, title, targetDate: newGoalDate },
      events: [],
    };
    setExtraGoals((prev) => [...prev, created]);
    setSelectedGoalId(id);
    setNewGoalTitle("");
    setNewGoalDate(offsetDateInput(30));
    setShowAddGoal(false);
  }

  function handleLogProgress(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const title = logTitle.trim();
    if (!title || !logDate) return;
    const created: SessionEvent = {
      id: `local-event-${localSeq.current++}`,
      title,
      startsAt: dateInputToIso(logDate),
      status: "done",
    };
    if (activeEntry.isPrimary) {
      setPrimaryLocalEvents((prev) => sortByStart([...prev, created]));
    } else {
      setExtraGoals((prev) =>
        prev.map((item) =>
          item.goal.id === activeEntry.goal.id ? { ...item, events: sortByStart([...item.events, created]) } : item,
        ),
      );
    }
    setLogTitle("");
    setLogDate(offsetDateInput(0));
    setShowLogProgress(false);
  }

  function handleToggle(eventId: string) {
    if (activeEntry.isPrimary) {
      const isLocal = primaryLocalEvents.some((ev) => ev.id === eventId);
      if (isLocal) {
        setPrimaryLocalEvents((prev) => prev.map((ev) => (ev.id === eventId ? toggleLocalEvent(ev) : ev)));
      } else {
        onToggle(eventId);
      }
      return;
    }
    setExtraGoals((prev) =>
      prev.map((item) =>
        item.goal.id === activeEntry.goal.id
          ? { ...item, events: item.events.map((ev) => (ev.id === eventId ? toggleLocalEvent(ev) : ev)) }
          : item,
      ),
    );
  }

  function handleCheckInClick() {
    setMobileChatOpen(true);
    onCheckIn();
  }

  function handleDecideClick(action: ProposalAction["action"]) {
    if (action === "approve") {
      setSelectedGoalId(state.goal.id);
      setMobileChatOpen(false);
    }
    onDecide(action);
  }

  function handleChatSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(text);
    setDraft("");
  }

  const ringRadius = 24;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.percent / 100);
  const restartNeeded = capped && !state.proposal;

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-ink lg:h-dvh lg:overflow-hidden">
      <header className="shrink-0 border-b border-stone-200 bg-white/95 backdrop-blur-sm">
        <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-white"
            >
              <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="3">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </span>
            <span className="truncate font-bold tracking-tight text-ink">Fix my week</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold lg:hidden ${
                state.proposal
                  ? "bg-agent text-white"
                  : "border border-indigo-200 bg-agent-bg text-agent"
              }`}
            >
              <span>{state.proposal ? "Proposal" : "Agent"}</span>
              {state.proposal && <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />}
            </button>

            <button
              type="button"
              onClick={onRestart}
              disabled={busy !== null || starting}
              className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 transition hover:border-stone-300 hover:text-ink disabled:opacity-60"
            >
              {starting ? "Resetting..." : "Reset demo"}
            </button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-h-0 flex-1 lg:overflow-y-auto">
          <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 pt-5 pb-28 sm:px-6 lg:px-8 lg:pb-8">
            <section
              aria-labelledby="overview-heading"
              className="rounded-3xl border border-stone-200 bg-white p-5 shadow-xs"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs font-semibold tracking-wider text-stone-500 uppercase">Progress overview</p>
                  <h1 id="overview-heading" className="mt-1 text-xl font-bold tracking-tight text-ink sm:text-2xl">
                    {activeEntry.goal.title}
                  </h1>
                  <p className="mt-0.5 text-sm text-stone-600">Target: {shortDate(activeEntry.goal.targetDate)}</p>
                </div>

                <div
                  role="img"
                  aria-label={`${stats.percent}% complete, ${stats.done} of ${stats.total} sessions done`}
                  className="relative flex size-16 shrink-0 items-center justify-center"
                >
                  <svg viewBox="0 0 60 60" className="size-16 -rotate-90">
                    <circle cx="30" cy="30" r={ringRadius} fill="none" stroke="#E7E5E4" strokeWidth="6" />
                    <circle
                      cx="30"
                      cy="30"
                      r={ringRadius}
                      fill="none"
                      stroke="#15803D"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
                    />
                  </svg>
                  <span className="absolute text-xs font-bold text-ink">{stats.percent}%</span>
                </div>
              </div>

              <progress
                value={stats.done}
                max={stats.total || 1}
                aria-label="Sessions completed"
                className="mt-4 block h-2 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-done [&::-webkit-progress-bar]:bg-stone-200 [&::-webkit-progress-value]:bg-done"
              />

              <dl className="mt-4 grid grid-cols-3 gap-2.5">
                <div className="rounded-2xl border border-emerald-200/80 bg-emerald-50/50 px-3 py-2.5">
                  <dt className="text-xs font-medium text-stone-600">Done</dt>
                  <dd className="mt-0.5 text-xl font-bold text-done">{stats.done}</dd>
                </div>
                <div
                  className={`rounded-2xl border px-3 py-2.5 ${
                    stats.missed > 0 ? "border-amber-300 bg-amber-50/80" : "border-stone-200 bg-bg/60"
                  }`}
                >
                  <dt className="text-xs font-medium text-stone-600">Missed</dt>
                  <dd className={`mt-0.5 text-xl font-bold ${stats.missed > 0 ? "text-missed" : "text-stone-700"}`}>
                    {stats.missed}
                  </dd>
                </div>
                <div className="rounded-2xl border border-stone-200 bg-bg/60 px-3 py-2.5">
                  <dt className="text-xs font-medium text-stone-600">Upcoming</dt>
                  <dd className="mt-0.5 text-xl font-bold text-primary">{stats.upcoming}</dd>
                </div>
              </dl>

              {stats.missed > 0 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-missed">
                  <p className="text-sm">
                    <strong className="font-bold">
                      {stats.missed} {stats.missed === 1 ? "session" : "sessions"} behind.
                    </strong>{" "}
                    {activeEntry.isPrimary
                      ? "Run an agent check-in to move missed sessions to open days."
                      : "Check off missed sessions or log your progress below."}
                  </p>
                  {activeEntry.isPrimary && !restartNeeded && (
                    <button
                      type="button"
                      onClick={handleCheckInClick}
                      disabled={busy !== null || starting}
                      className="shrink-0 rounded-xl bg-missed px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:opacity-60"
                    >
                      {busy === "checkin" ? "Checking..." : "Agent check-in"}
                    </button>
                  )}
                </div>
              )}

              {activeEntry.isPrimary && state.reminders.length > 0 && (
                <div className="mt-3 space-y-2">
                  {state.reminders.map((r) => (
                    <p key={r.id} className="rounded-xl bg-agent-bg px-3.5 py-2.5 text-sm text-agent">
                      {r.message}
                    </p>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="goals-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <h2 id="goals-heading" className="text-xs font-bold tracking-wider text-stone-500 uppercase">
                  Goals ({allGoals.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setShowAddGoal((open) => !open)}
                  aria-expanded={showAddGoal}
                  className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-sm font-semibold text-ink transition hover:border-primary hover:text-primary"
                >
                  {showAddGoal ? (
                    "Close"
                  ) : (
                    <>
                      <span aria-hidden="true">+ </span>Add goal
                    </>
                  )}
                </button>
              </div>

              {showAddGoal && (
                <form
                  onSubmit={handleAddGoal}
                  className="rounded-2xl border border-primary/35 bg-white p-4 shadow-xs"
                >
                  <p className="text-sm font-bold text-ink">Add a goal</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="new-goal-title" className="block text-xs font-semibold text-stone-600">
                        Goal title
                      </label>
                      <input
                        id="new-goal-title"
                        type="text"
                        required
                        value={newGoalTitle}
                        onChange={(e) => setNewGoalTitle(e.target.value)}
                        placeholder="e.g. Ship portfolio site"
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
                      />
                    </div>
                    <div>
                      <label htmlFor="new-goal-date" className="block text-xs font-semibold text-stone-600">
                        Target date
                      </label>
                      <input
                        id="new-goal-date"
                        type="date"
                        required
                        value={newGoalDate}
                        onChange={(e) => setNewGoalDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowAddGoal(false)}
                      className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                    >
                      Save goal
                    </button>
                  </div>
                </form>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                {allGoals.map(({ goal, events }) => {
                  const s = summarize(events);
                  const selected = goal.id === activeEntry.goal.id;
                  return (
                    <button
                      key={goal.id}
                      type="button"
                      onClick={() => setSelectedGoalId(goal.id)}
                      aria-pressed={selected}
                      className={`flex min-w-0 flex-col gap-2 rounded-2xl border-2 p-4 text-left transition ${
                        selected
                          ? "border-primary bg-teal-50/40 shadow-xs"
                          : "border-stone-200 bg-white hover:border-stone-300"
                      }`}
                    >
                      <div className="flex w-full items-start justify-between gap-2">
                        <span className="min-w-0 truncate font-semibold text-ink">{goal.title}</span>
                        {s.missed > 0 ? (
                          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-missed">
                            {s.missed} behind
                          </span>
                        ) : selected ? (
                          <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-bold text-primary">
                            Active
                          </span>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                        <span>Target {shortDate(goal.targetDate)}</span>
                        <span className="font-semibold text-ink">
                          {s.done}/{s.total} done
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                        <div className="h-full rounded-full bg-done" style={{ width: `${s.percent}%` }} />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section aria-labelledby="week-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 id="week-heading" className="text-xs font-bold tracking-wider text-stone-500 uppercase">
                  Sessions · {activeEntry.goal.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowLogProgress((open) => !open)}
                  aria-expanded={showLogProgress}
                  className="rounded-xl bg-primary px-3.5 py-1.5 text-sm font-semibold text-white transition hover:bg-teal-800"
                >
                  {showLogProgress ? "Close" : "Log progress"}
                </button>
              </div>

              {showLogProgress && (
                <form
                  onSubmit={handleLogProgress}
                  className="rounded-2xl border border-done/35 bg-white p-4 shadow-xs"
                >
                  <p className="text-sm font-bold text-ink">Log completed session</p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="log-session-title" className="block text-xs font-semibold text-stone-600">
                        Session title
                      </label>
                      <input
                        id="log-session-title"
                        type="text"
                        required
                        value={logTitle}
                        onChange={(e) => setLogTitle(e.target.value)}
                        placeholder="e.g. Easy run, 5 km"
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
                      />
                    </div>
                    <div>
                      <label htmlFor="log-session-date" className="block text-xs font-semibold text-stone-600">
                        Date
                      </label>
                      <input
                        id="log-session-date"
                        type="date"
                        required
                        value={logDate}
                        onChange={(e) => setLogDate(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink"
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLogProgress(false)}
                      className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold text-stone-700"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="rounded-xl bg-done px-4 py-2 text-sm font-semibold text-white hover:bg-green-800"
                    >
                      Save session
                    </button>
                  </div>
                </form>
              )}

              {error && (
                <p
                  role="alert"
                  className="rounded-2xl border border-missed bg-amber-50 px-4 py-3 text-sm font-medium text-missed"
                >
                  {error}
                </p>
              )}

              {activeEntry.events.length > 0 ? (
                <DayList
                  key={activeEntry.goal.id}
                  events={activeEntry.events}
                  movedIds={activeEntry.isPrimary ? movedIds : EMPTY_MOVED}
                  disabled={busy !== null}
                  onToggle={handleToggle}
                />
              ) : (
                <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 p-6 text-center">
                  <p className="text-sm font-medium text-stone-700">No sessions recorded for this goal yet.</p>
                  <p className="mt-1 text-xs text-stone-500">
                    Tap Log progress to record a completed session.
                  </p>
                </div>
              )}
            </section>
          </div>
        </main>

        <aside
          aria-label="Agent chat"
          className={`${
            mobileChatOpen ? "fixed inset-0 z-40 flex h-dvh flex-col bg-white" : "hidden"
          } lg:static lg:z-auto lg:flex lg:h-auto lg:min-h-0 lg:w-[400px] lg:shrink-0 lg:flex-col lg:border-l lg:border-stone-200 lg:bg-white xl:w-[430px]`}
        >
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-stone-200 bg-agent-bg/70 px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                aria-hidden="true"
                className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-agent text-xs font-bold text-white"
              >
                AI
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-ink">Week agent</h2>
                <p className="truncate text-xs text-agent">Nothing changes until you approve</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setMobileChatOpen(false)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink lg:hidden"
            >
              Back to week
            </button>
          </div>

          <div
            ref={chatLogRef}
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-bg/55 px-4 py-4"
          >
            {messages.map((m) => {
              if (m.kind === "user") {
                return (
                  <div key={m.id} className="flex justify-end">
                    <p className="max-w-[85%] rounded-2xl rounded-br-sm bg-ink px-3.5 py-2.5 text-sm leading-relaxed text-white">
                      {m.text}
                    </p>
                  </div>
                );
              }

              if (m.kind === "error") {
                return (
                  <p
                    key={m.id}
                    role="alert"
                    className="rounded-2xl border border-missed bg-amber-50 px-3.5 py-2.5 text-sm font-medium text-missed"
                  >
                    {m.text}
                  </p>
                );
              }

              if (m.kind === "agent") {
                return (
                  <div key={m.id} className="flex justify-start">
                    <p
                      className={`inline-flex max-w-[90%] items-center gap-2 rounded-2xl rounded-bl-sm border border-indigo-200/70 bg-agent-bg px-3.5 py-2.5 text-sm leading-relaxed text-agent ${
                        m.thinking ? "font-medium" : ""
                      }`}
                    >
                      {m.thinking && (
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-agent motion-safe:animate-pulse"
                        />
                      )}
                      <span>{m.text}</span>
                    </p>
                  </div>
                );
              }

              const isLivePending = m.status === "pending" && state.proposal?.id === m.proposal.id;

              return (
                <article
                  key={m.id}
                  aria-label="Schedule rebuild proposal"
                  className="rounded-2xl border-2 border-agent/30 bg-white p-4 shadow-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-bold tracking-wider text-agent uppercase">Proposed rebuild</h3>
                    {m.status === "approved" && (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-done">
                        Approved
                      </span>
                    )}
                    {m.status === "rejected" && (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-600">
                        Rejected
                      </span>
                    )}
                    {m.status === "superseded" && (
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-semibold text-stone-500">
                        Replaced
                      </span>
                    )}
                  </div>

                  <p className="mt-2 rounded-xl bg-agent-bg p-3 text-sm leading-snug font-medium text-agent">
                    {m.proposal.summary}
                  </p>

                  <ul className="mt-3 divide-y divide-stone-100">
                    {m.proposal.changes.map((c) => {
                      const oldTitle = m.oldTitles[c.event_id];
                      return (
                        <li key={c.event_id} className="py-2.5 first:pt-1 last:pb-1">
                          <div className="text-sm font-semibold text-ink">
                            {c.title}
                            {oldTitle && oldTitle !== c.title && (
                              <span className="text-xs font-normal text-stone-600"> (was {oldTitle})</span>
                            )}
                          </div>
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="sr-only">From </span>
                            <s className="rounded-md bg-stone-100 px-2 py-0.5 text-stone-600">{dayAndTime(c.from)}</s>
                            <span aria-hidden="true" className="text-stone-500">
                              →
                            </span>
                            <span className="sr-only"> to </span>
                            <strong className="rounded-md bg-agent px-2 py-0.5 text-white">{dayAndTime(c.to)}</strong>
                          </div>
                        </li>
                      );
                    })}
                  </ul>

                  {isLivePending && (
                    <div className="mt-3 border-t border-stone-100 pt-3">
                      <p className="mb-2.5 text-center text-xs text-stone-600">Nothing changes until you approve.</p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => handleDecideClick("reject")}
                          disabled={busy !== null}
                          className="flex-1 rounded-xl border-2 border-stone-300 bg-white py-2.5 text-sm font-semibold text-ink transition hover:bg-stone-50 disabled:opacity-60"
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDecideClick("approve")}
                          disabled={busy !== null}
                          className="flex-[1.5] rounded-xl bg-primary py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
                        >
                          {busy === "decide" ? "Saving..." : "Approve"}
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>

          <div className="shrink-0 border-t border-stone-200 bg-white p-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={restartNeeded ? onRestart : onCheckIn}
              disabled={busy !== null || starting}
              className={`w-full rounded-xl py-2.5 text-sm font-semibold text-white shadow-xs transition disabled:opacity-65 ${
                busy === "checkin"
                  ? "bg-agent motion-safe:animate-pulse"
                  : "bg-primary hover:bg-teal-800"
              }`}
            >
              {busy === "checkin"
                ? "Looking at your week..."
                : starting
                  ? "Setting up your week..."
                  : restartNeeded
                    ? "Start a fresh demo"
                    : "Agent check-in"}
            </button>

            <form onSubmit={handleChatSubmit} className="mt-2.5 flex items-center gap-2">
              <label htmlFor="agent-chat-input" className="sr-only">
                Message the agent
              </label>
              <input
                id="agent-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Ask about your week..."
                className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-bg px-3.5 py-2.5 text-sm text-ink placeholder:text-stone-500"
              />
              <button
                type="submit"
                disabled={!draft.trim()}
                className="shrink-0 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-40"
              >
                Send
              </button>
            </form>
          </div>
        </aside>
      </div>

      {!mobileChatOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-bg/95 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-md items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              className={`flex-1 rounded-2xl py-3.5 text-base font-semibold text-white shadow-md ${
                state.proposal || busy === "checkin" ? "bg-agent" : "bg-primary"
              }`}
            >
              {busy === "checkin"
                ? "Looking at your week..."
                : state.proposal
                  ? "Review agent proposal"
                  : "Open agent chat"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
