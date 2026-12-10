import type { DashboardStats } from "../dashboardData";
import { shortWeekday, toLocalDateKey } from "../dates";

interface Props {
  stats: DashboardStats;
  selectedGoalId: string;
  onSelectGoal: (goalId: string) => void;
}

export function StatsRow({ stats, selectedGoalId, onSelectGoal }: Props) {
  const maxCount = Math.max(1, ...stats.last7Days.map((d) => d.count));
  const todayKey = toLocalDateKey();

  return (
    <section
      aria-labelledby="stats-heading"
      className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.15fr)_auto_auto_minmax(0,1.35fr)]"
    >
      <h2 id="stats-heading" className="sr-only">
        Activity statistics
      </h2>

      <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">7-day activity</span>
          <span className="text-[11px] text-stone-500">Completed logs</span>
        </div>
        <div className="mt-2 flex h-14 items-end justify-between gap-1.5" role="img" aria-label="7-day activity bar chart">
          {stats.last7Days.map((day) => {
            const heightPct = day.count === 0 ? 8 : Math.max(20, Math.round((day.count / maxCount) * 100));
            const isTodayBar = day.dateKey === todayKey;
            return (
              <div key={day.dateKey} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-9 w-full items-end justify-center">
                  <div
                    title={`${day.dateKey}: ${day.count}`}
                    className={`w-full max-w-[20px] rounded-t-md transition-all ${
                      day.count > 0 ? (isTodayBar ? "bg-primary" : "bg-done") : "bg-stone-200"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className={`text-[10px] ${isTodayBar ? "font-bold text-primary" : "text-stone-500"}`}>
                  {isTodayBar ? "Today" : shortWeekday(day.dateKey).slice(0, 2)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3 shadow-xs sm:min-w-[110px]">
        <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">Current streak</span>
        <div className="mt-1">
          <span className="text-2xl font-extrabold text-ink">{stats.streak}</span>
          <span className="ml-1 text-xs font-medium text-stone-600">{stats.streak === 1 ? "day" : "days"}</span>
        </div>
      </div>

      <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-3 shadow-xs sm:min-w-[120px]">
        <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">Completion rate</span>
        <div className="mt-1">
          <span className="text-2xl font-extrabold text-done">{stats.completionRate}%</span>
          <span className="ml-1 text-xs font-medium text-stone-600">avg</span>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-3 shadow-xs sm:col-span-2 xl:col-span-1">
        <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">Goal comparison</span>
        <ul className="mt-1.5 space-y-1.5">
          {stats.comparisons.map((goal) => {
            const active = goal.id === selectedGoalId;
            return (
              <li key={goal.id}>
                <button
                  type="button"
                  onClick={() => onSelectGoal(goal.id)}
                  className="group block w-full text-left"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`truncate font-medium ${active ? "font-bold text-primary" : "text-ink group-hover:text-primary"}`}>
                      {goal.title}
                    </span>
                    <span className="shrink-0 font-semibold text-stone-600">{goal.percent}%</span>
                  </div>
                  <div className="mt-0.5 h-1.5 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full ${active ? "bg-primary" : "bg-done/80"}`}
                      style={{ width: `${goal.percent}%` }}
                    />
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
