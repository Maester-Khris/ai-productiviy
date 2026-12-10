import { type FormEvent, useState } from "react";
import { goalProgress, type TrackedGoal, type TrackingType } from "../dashboardData";
import { offsetDateKey, shortDate } from "../dates";

export interface NewGoalInput {
  title: string;
  targetDate: string;
  trackingType: TrackingType;
  dailyTarget: number;
  unit: string;
}

interface Props {
  goals: TrackedGoal[];
  selectedGoalId: string;
  onSelectGoal: (id: string) => void;
  onCreateGoal: (input: NewGoalInput) => void;
}

const TRACKING_OPTIONS: { id: TrackingType; label: string; hint: string }[] = [
  { id: "sessions", label: "Sessions", hint: "Day check-off" },
  { id: "reps", label: "Reps / count", hint: "Daily target" },
  { id: "steps", label: "Steps / milestones", hint: "Checklist" },
];

const BADGE_LABEL: Record<TrackingType, string> = {
  sessions: "Sessions",
  reps: "Reps",
  steps: "Steps",
};

export function GoalsSection({ goals, selectedGoalId, onSelectGoal, onCreateGoal }: Props) {
  const [showAddGoal, setShowAddGoal] = useState(false);
  const [title, setTitle] = useState("");
  const [targetDate, setTargetDate] = useState(() => offsetDateKey(30));
  const [trackingType, setTrackingType] = useState<TrackingType>("sessions");
  const [dailyTarget, setDailyTarget] = useState("100");
  const [unit, setUnit] = useState("push-ups");

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed || !targetDate) return;
    const parsedTarget = Math.max(1, Number.parseInt(dailyTarget, 10) || 100);
    const cleanedUnit = unit.trim() || "reps";
    onCreateGoal({
      title: trimmed,
      targetDate,
      trackingType,
      dailyTarget: parsedTarget,
      unit: cleanedUnit,
    });
    setTitle("");
    setTargetDate(offsetDateKey(30));
    setTrackingType("sessions");
    setDailyTarget("100");
    setUnit("push-ups");
    setShowAddGoal(false);
  }

  return (
    <section aria-labelledby="goals-heading" className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="goals-heading" className="text-xs font-bold tracking-wider text-stone-500 uppercase">
          Goals ({goals.length})
        </h2>
        <button
          type="button"
          onClick={() => setShowAddGoal((open) => !open)}
          aria-expanded={showAddGoal}
          className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
        >
          {showAddGoal ? "Close" : "+ Add goal"}
        </button>
      </div>

      {showAddGoal && (
        <form onSubmit={handleSubmit} className="space-y-3 rounded-2xl border border-primary/35 bg-white p-3.5 shadow-xs">
          <p className="text-sm font-bold text-ink">Add a goal</p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div>
              <label htmlFor="new-goal-title" className="block text-xs font-semibold text-stone-600">
                Goal title
              </label>
              <input
                id="new-goal-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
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
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <fieldset>
            <legend className="text-xs font-semibold text-stone-600">Tracking type</legend>
            <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {TRACKING_OPTIONS.map((opt) => {
                const active = trackingType === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setTrackingType(opt.id)}
                    aria-pressed={active}
                    className={`rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? "border-primary bg-teal-50/70 text-primary"
                        : "border-stone-200 bg-bg/60 text-stone-700 hover:border-stone-300"
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <div className="text-[11px] text-stone-500">{opt.hint}</div>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {trackingType === "reps" && (
            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label htmlFor="new-goal-target" className="block text-xs font-semibold text-stone-600">
                  Daily target
                </label>
                <input
                  id="new-goal-target"
                  type="number"
                  min={1}
                  required
                  value={dailyTarget}
                  onChange={(e) => setDailyTarget(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="new-goal-unit" className="block text-xs font-semibold text-stone-600">
                  Unit
                </label>
                <input
                  id="new-goal-unit"
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder="e.g. push-ups, pages"
                  className="mt-1 w-full rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddGoal(false)}
              className="rounded-xl border border-stone-300 px-3 py-1.5 text-xs font-semibold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Save goal
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-2">
        {goals.map((item) => {
          const s = goalProgress(item);
          const selected = item.goal.id === selectedGoalId;
          return (
            <button
              key={item.goal.id}
              type="button"
              onClick={() => onSelectGoal(item.goal.id)}
              aria-pressed={selected}
              className={`flex min-w-0 flex-col gap-1.5 rounded-2xl border-2 p-3 text-left transition ${
                selected
                  ? "border-primary bg-teal-50/40 shadow-xs"
                  : "border-stone-200 bg-white hover:border-stone-300"
              }`}
            >
              <div className="flex w-full items-start justify-between gap-2">
                <span className="min-w-0 truncate text-sm font-semibold text-ink">{item.goal.title}</span>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                    {BADGE_LABEL[item.trackingType]}
                  </span>
                  {s.missed > 0 ? (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-missed">
                      {s.missed} behind
                    </span>
                  ) : selected ? (
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary">
                      Active
                    </span>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-stone-600">
                <span>Target {shortDate(item.goal.targetDate)}</span>
                <span className="font-semibold text-ink">{s.label}</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
                <div className="h-full rounded-full bg-done" style={{ width: `${s.percent}%` }} />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
