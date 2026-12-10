import { type FormEvent, useState } from "react";
import { sumReps, type TrackedGoal } from "../dashboardData";
import { lastNDaysKeys, shortWeekday, toLocalDateKey } from "../dates";

interface Props {
  goal: TrackedGoal;
  onAddReps: (amount: number) => void;
  onUndoReps: () => void;
}

const QUICK_AMOUNTS = [5, 10, 25] as const;

export function RepsTracker({ goal, onAddReps, onUndoReps }: Props) {
  const [customInput, setCustomInput] = useState("");
  const todayKey = toLocalDateKey();
  const todayEntries = goal.repsByDate[todayKey] ?? [];
  const todayTotal = sumReps(todayEntries);
  const target = Math.max(1, goal.dailyTarget);
  const percent = Math.min(100, Math.round((todayTotal / target) * 100));

  const ringRadius = 32;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - percent / 100);

  const days = lastNDaysKeys(7).map((dateKey) => ({
    dateKey,
    total: sumReps(goal.repsByDate[dateKey]),
  }));
  const chartMax = Math.max(target, ...days.map((d) => d.total), 1);
  const targetLineBottomPx = 19 + Math.round((target / chartMax) * 64);

  function handleCustomSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = Number.parseInt(customInput, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    onAddReps(parsed);
    setCustomInput("");
  }

  return (
    <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-center gap-4">
        <div
          role="img"
          aria-label={`Today: ${todayTotal} of ${target} ${goal.unit} (${percent}%)`}
          className="relative flex size-20 shrink-0 items-center justify-center"
        >
          <svg viewBox="0 0 80 80" className="size-20 -rotate-90">
            <circle cx="40" cy="40" r={ringRadius} fill="none" stroke="#E7E5E4" strokeWidth="7" />
            <circle
              cx="40"
              cy="40"
              r={ringRadius}
              fill="none"
              stroke={todayTotal >= target ? "#15803D" : "#0F766E"}
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-300"
            />
          </svg>
          <span className="absolute text-sm font-bold text-ink">{percent}%</span>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-bold tracking-wider text-stone-500 uppercase">Today&apos;s total</p>
          <p className="mt-0.5 text-2xl font-extrabold text-ink">
            {todayTotal} <span className="text-sm font-semibold text-stone-500">/ {target} {goal.unit}</span>
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {QUICK_AMOUNTS.map((amt) => (
              <button
                key={amt}
                type="button"
                onClick={() => onAddReps(amt)}
                className="rounded-xl border border-primary/30 bg-teal-50/60 px-3 py-1.5 text-xs font-bold text-primary transition hover:bg-primary hover:text-white"
              >
                +{amt}
              </button>
            ))}
            <button
              type="button"
              onClick={onUndoReps}
              disabled={todayEntries.length === 0}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:bg-stone-50 disabled:opacity-40"
            >
              Undo
            </button>
          </div>
        </div>
      </div>

      <form onSubmit={handleCustomSubmit} className="flex items-center gap-2">
        <label htmlFor={`custom-reps-${goal.goal.id}`} className="sr-only">
          Custom {goal.unit} amount
        </label>
        <input
          id={`custom-reps-${goal.goal.id}`}
          type="number"
          min={1}
          step={1}
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          placeholder={`Custom ${goal.unit}...`}
          className="min-w-0 flex-1 rounded-xl border border-stone-300 bg-bg px-3 py-2 text-sm text-ink placeholder:text-stone-400"
        />
        <button
          type="submit"
          disabled={!customInput || Number.parseInt(customInput, 10) <= 0}
          className="shrink-0 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-40"
        >
          Add
        </button>
      </form>

      <div className="border-t border-stone-100 pt-3">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-bold tracking-wider text-stone-500 uppercase">Last 7 days</span>
          <span className="text-stone-500">Target: {target} {goal.unit}</span>
        </div>

        <div className="relative mt-3 h-28 pt-3" role="img" aria-label={`7-day ${goal.unit} bar chart against target ${target}`}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-amber-500/80"
            style={{ bottom: `${targetLineBottomPx}px` }}
          />
          <div className="relative flex h-full items-end justify-between gap-2">
            {days.map((day) => {
              const barPct = day.total === 0 ? 4 : Math.max(8, Math.round((day.total / chartMax) * 100));
              const hitTarget = day.total >= target;
              const isTodayDay = day.dateKey === todayKey;
              return (
                <div key={day.dateKey} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                  <span className="text-[10px] font-semibold text-stone-600">{day.total}</span>
                  <div className="flex h-16 w-full items-end justify-center">
                    <div
                      title={`${day.dateKey}: ${day.total} ${goal.unit}`}
                      className={`w-full max-w-[26px] rounded-t-md transition-all ${
                        hitTarget ? "bg-done" : day.total > 0 ? "bg-primary" : "bg-stone-200"
                      }`}
                      style={{ height: `${barPct}%` }}
                    />
                  </div>
                  <span className={`text-[10px] ${isTodayDay ? "font-bold text-primary" : "text-stone-500"}`}>
                    {isTodayDay ? "Today" : shortWeekday(day.dateKey).slice(0, 2)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
