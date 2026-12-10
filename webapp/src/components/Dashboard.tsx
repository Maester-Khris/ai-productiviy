import { type FormEvent, useMemo, useRef, useState } from "react";
import type { ProposalAction, SessionEvent, State } from "../../../shared/types";
import {
  computeDashboardStats,
  type GoalReminder,
  type IntegrationsData,
  loadIntegrations,
  loadProfile,
  type NavTab,
  type ProfileData,
  saveIntegrations,
  saveProfile,
  seedExtraGoals,
  type TrackedGoal,
} from "../dashboardData";
import { dateInputToIso, offsetDateKey, toLocalDateKey } from "../dates";
import { rankPeers } from "../peers";
import { AgentChat, type Busy, type ChatMessage } from "./AgentChat";
import { DayList } from "./DayList";
import { GoalsSection, type NewGoalInput } from "./GoalsSection";
import { IntegrationsPage } from "./IntegrationsPage";
import { Nav } from "./Nav";
import { OverviewCard } from "./OverviewCard";
import { PeopleLikeYouCard } from "./PeopleLikeYouCard";
import { ProfilePage } from "./ProfilePage";
import { RemindersSection } from "./RemindersSection";
import { RepsTracker } from "./RepsTracker";
import { StatsRow } from "./StatsRow";
import { StepsTracker } from "./StepsTracker";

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

function sortByStart(events: SessionEvent[]): SessionEvent[] {
  return [...events].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

function toggleLocalEvent(event: SessionEvent): SessionEvent {
  if (event.status !== "done") return { ...event, status: "done" };
  return { ...event, status: Date.parse(event.startsAt) < Date.now() ? "missed" : "planned" };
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
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
  const [selectedGoalId, setSelectedGoalId] = useState(state.goal.id);
  const [extraGoals, setExtraGoals] = useState<TrackedGoal[]>(seedExtraGoals);
  const [primaryLocalEvents, setPrimaryLocalEvents] = useState<SessionEvent[]>([]);
  const [goalReminders, setGoalReminders] = useState<GoalReminder[]>([]);
  const [profile, setProfile] = useState<ProfileData>(loadProfile);
  const [integrations, setIntegrations] = useState<IntegrationsData>(loadIntegrations);

  const [showLogProgress, setShowLogProgress] = useState(false);
  const [logTitle, setLogTitle] = useState("");
  const [logDate, setLogDate] = useState(() => offsetDateKey(0));
  const [mobileChatOpen, setMobileChatOpen] = useState(false);

  const localSeq = useRef(1);

  const primaryEvents = useMemo(
    () => (primaryLocalEvents.length === 0 ? state.events : sortByStart([...state.events, ...primaryLocalEvents])),
    [state.events, primaryLocalEvents],
  );

  const allGoals = useMemo<TrackedGoal[]>(
    () => [
      {
        goal: state.goal,
        isPrimary: true,
        trackingType: "sessions",
        events: primaryEvents,
        dailyTarget: 0,
        unit: "",
        repsByDate: {},
        steps: [],
      },
      ...extraGoals,
    ],
    [state.goal, primaryEvents, extraGoals],
  );

  const activeEntry = allGoals.find((g) => g.goal.id === selectedGoalId) ?? allGoals[0];
  const dashboardStats = useMemo(() => computeDashboardStats(allGoals), [allGoals]);
  const rankedPeers = useMemo(
    () =>
      rankPeers(
        profile.interests,
        allGoals.map((g) => g.goal.title),
        3,
      ),
    [profile.interests, allGoals],
  );

  const activeGoalReminders = useMemo(
    () => goalReminders.filter((r) => r.goalId === activeEntry.goal.id),
    [goalReminders, activeEntry.goal.id],
  );

  function handleSelectGoal(id: string) {
    setSelectedGoalId(id);
    setShowLogProgress(false);
  }

  function handleCreateGoal(input: NewGoalInput) {
    const id = `local-goal-${localSeq.current++}`;
    const created: TrackedGoal = {
      goal: { id, title: input.title, targetDate: input.targetDate },
      isPrimary: false,
      trackingType: input.trackingType,
      events: [],
      dailyTarget: input.dailyTarget,
      unit: input.unit,
      repsByDate: {},
      steps: [],
    };
    setExtraGoals((prev) => [...prev, created]);
    setSelectedGoalId(id);
    setShowLogProgress(false);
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
    setLogDate(offsetDateKey(0));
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

  function handleAddReps(amount: number) {
    const todayKey = toLocalDateKey();
    setExtraGoals((prev) =>
      prev.map((item) => {
        if (item.goal.id !== activeEntry.goal.id) return item;
        const existing = item.repsByDate[todayKey] ?? [];
        return {
          ...item,
          repsByDate: { ...item.repsByDate, [todayKey]: [...existing, amount] },
        };
      }),
    );
  }

  function handleUndoReps() {
    const todayKey = toLocalDateKey();
    setExtraGoals((prev) =>
      prev.map((item) => {
        if (item.goal.id !== activeEntry.goal.id) return item;
        const existing = item.repsByDate[todayKey] ?? [];
        if (existing.length === 0) return item;
        return {
          ...item,
          repsByDate: { ...item.repsByDate, [todayKey]: existing.slice(0, -1) },
        };
      }),
    );
  }

  function handleAddStep(title: string) {
    const stepId = `local-step-${localSeq.current++}`;
    setExtraGoals((prev) =>
      prev.map((item) =>
        item.goal.id === activeEntry.goal.id
          ? { ...item, steps: [...item.steps, { id: stepId, title, done: false }] }
          : item,
      ),
    );
  }

  function handleToggleStep(stepId: string) {
    const todayKey = toLocalDateKey();
    setExtraGoals((prev) =>
      prev.map((item) =>
        item.goal.id !== activeEntry.goal.id
          ? item
          : {
              ...item,
              steps: item.steps.map((s) =>
                s.id === stepId
                  ? { ...s, done: !s.done, completedDate: !s.done ? todayKey : undefined }
                  : s,
              ),
            },
      ),
    );
  }

  function handleRemoveStep(stepId: string) {
    setExtraGoals((prev) =>
      prev.map((item) =>
        item.goal.id === activeEntry.goal.id
          ? { ...item, steps: item.steps.filter((s) => s.id !== stepId) }
          : item,
      ),
    );
  }

  function handleAddReminder(input: Omit<GoalReminder, "id" | "goalId">) {
    const id = `local-rem-${localSeq.current++}`;
    setGoalReminders((prev) => [...prev, { ...input, id, goalId: activeEntry.goal.id }]);
  }

  function handleRemoveReminder(id: string) {
    setGoalReminders((prev) => prev.filter((r) => r.id !== id));
  }

  function handleUpdateProfile(next: ProfileData) {
    setProfile(next);
    saveProfile(next);
  }

  function handleSavePhone(phone: string) {
    const next: IntegrationsData = { smsPhone: phone };
    setIntegrations(next);
    saveIntegrations(next);
  }

  function handleDecideClick(action: ProposalAction["action"]) {
    if (action === "approve") {
      setSelectedGoalId(state.goal.id);
      setActiveTab("dashboard");
      setMobileChatOpen(false);
    }
    onDecide(action);
  }

  return (
    <div className="flex min-h-dvh flex-col overflow-x-hidden bg-bg text-ink lg:h-dvh lg:overflow-hidden">
      <header className="shrink-0 border-b border-stone-200 bg-white/95 backdrop-blur-sm">
        <div className="flex h-13 items-center justify-between gap-2 px-3.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex min-w-0 items-center gap-2">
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

            <div className="hidden md:block">
              <Nav activeTab={activeTab} onChange={setActiveTab} />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeTab === "dashboard" && (
              <button
                type="button"
                onClick={() => setMobileChatOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold lg:hidden ${
                  state.proposal
                    ? "bg-agent text-white"
                    : "border border-indigo-200 bg-agent-bg text-agent"
                }`}
              >
                <span>{state.proposal ? "Proposal" : "Agent"}</span>
                {state.proposal && <span aria-hidden="true" className="size-1.5 rounded-full bg-white" />}
              </button>
            )}

            <button
              type="button"
              onClick={onRestart}
              disabled={busy !== null || starting}
              className="rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-600 transition hover:border-stone-300 hover:text-ink disabled:opacity-60 sm:px-3"
            >
              {starting ? "Resetting..." : "Reset demo"}
            </button>
          </div>
        </div>

        <div className="border-t border-stone-100 px-3.5 py-1.5 md:hidden">
          <Nav activeTab={activeTab} onChange={setActiveTab} />
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <main className="min-h-0 min-w-0 flex-1 lg:overflow-y-auto">
          {activeTab === "integrations" ? (
            <IntegrationsPage integrations={integrations} onSavePhone={handleSavePhone} />
          ) : activeTab === "profile" ? (
            <ProfilePage profile={profile} peers={rankedPeers} onChangeProfile={handleUpdateProfile} />
          ) : (
            <div className="mx-auto flex w-full max-w-6xl flex-col gap-3.5 px-3.5 pt-3.5 pb-24 sm:px-6 lg:pb-6">
              <OverviewCard entry={activeEntry} reminders={state.reminders} />

              <StatsRow
                stats={dashboardStats}
                selectedGoalId={activeEntry.goal.id}
                onSelectGoal={handleSelectGoal}
              />

              <div className="grid gap-4 md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
                <div className="min-w-0 space-y-4">
                  <GoalsSection
                    goals={allGoals}
                    selectedGoalId={activeEntry.goal.id}
                    onSelectGoal={handleSelectGoal}
                    onCreateGoal={handleCreateGoal}
                  />

                  <PeopleLikeYouCard
                    peers={rankedPeers}
                    compact
                    onOpenProfile={() => setActiveTab("profile")}
                  />
                </div>

                <div className="min-w-0 space-y-4">
                  <section aria-labelledby="tracker-heading" className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 id="tracker-heading" className="text-xs font-bold tracking-wider text-stone-500 uppercase">
                        {activeEntry.trackingType === "reps"
                          ? `Reps tracker · ${activeEntry.goal.title}`
                          : activeEntry.trackingType === "steps"
                            ? `Milestones · ${activeEntry.goal.title}`
                            : `Sessions · ${activeEntry.goal.title}`}
                      </h2>
                      {activeEntry.trackingType === "sessions" && (
                        <button
                          type="button"
                          onClick={() => setShowLogProgress((open) => !open)}
                          aria-expanded={showLogProgress}
                          className="rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-teal-800"
                        >
                          {showLogProgress ? "Close" : "Log progress"}
                        </button>
                      )}
                    </div>

                    {activeEntry.trackingType === "sessions" && showLogProgress && (
                      <form
                        onSubmit={handleLogProgress}
                        className="rounded-2xl border border-done/35 bg-white p-3.5 shadow-xs"
                      >
                        <p className="text-sm font-bold text-ink">Log completed session</p>
                        <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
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
                            className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="rounded-xl bg-done px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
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

                    {activeEntry.trackingType === "reps" ? (
                      <RepsTracker
                        goal={activeEntry}
                        onAddReps={handleAddReps}
                        onUndoReps={handleUndoReps}
                      />
                    ) : activeEntry.trackingType === "steps" ? (
                      <StepsTracker
                        goalId={activeEntry.goal.id}
                        steps={activeEntry.steps}
                        onAddStep={handleAddStep}
                        onToggleStep={handleToggleStep}
                        onRemoveStep={handleRemoveStep}
                      />
                    ) : activeEntry.events.length > 0 ? (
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

                  <RemindersSection
                    goalId={activeEntry.goal.id}
                    goalTitle={activeEntry.goal.title}
                    reminders={activeGoalReminders}
                    integrations={integrations}
                    onAddReminder={handleAddReminder}
                    onRemoveReminder={handleRemoveReminder}
                    onGoToIntegrations={() => setActiveTab("integrations")}
                  />
                </div>
              </div>
            </div>
          )}
        </main>

        {activeTab === "dashboard" && (
          <AgentChat
            selectedGoalTitle={activeEntry.goal.title}
            activeProposalId={state.proposal?.id ?? null}
            busy={busy}
            capped={capped}
            starting={starting}
            messages={messages}
            mobileOpen={mobileChatOpen}
            onCloseMobile={() => setMobileChatOpen(false)}
            onCheckIn={onCheckIn}
            onRestart={onRestart}
            onDecide={handleDecideClick}
            onSendMessage={onSendMessage}
          />
        )}
      </div>

      {activeTab === "dashboard" && !mobileChatOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-bg/95 px-4 pt-3 pb-[max(0.875rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
          <div className="mx-auto flex max-w-md items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileChatOpen(true)}
              className={`flex-1 rounded-2xl py-3 text-sm font-semibold text-white shadow-md ${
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
