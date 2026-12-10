import type { Reminder } from "../../../shared/types";
import { goalProgress, type TrackedGoal } from "../dashboardData";
import { shortDate } from "../dates";

interface Props {
  entry: TrackedGoal;
  reminders: Reminder[];
}

const TYPE_LABEL: Record<TrackedGoal["trackingType"], string> = {
  sessions: "Sessions",
  reps: "Reps / count",
  steps: "Steps / milestones",
};

export function OverviewCard({ entry, reminders }: Props) {
  const stats = goalProgress(entry);
  const ringRadius = 20;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - stats.percent / 100);

  const metricBoxes =
    entry.trackingType === "reps"
      ? [
          { label: "Today", value: `${stats.done}`, tone: "border-emerald-200/80 bg-emerald-50/50 text-done" },
          { label: "Target", value: `${stats.total}`, tone: "border-stone-200 bg-bg/60 text-primary" },
          {
            label: "Left",
            value: `${Math.max(0, stats.total - stats.done)}`,
            tone: "border-stone-200 bg-bg/60 text-stone-700",
          },
        ]
      : entry.trackingType === "steps"
        ? [
            { label: "Done", value: `${stats.done}`, tone: "border-emerald-200/80 bg-emerald-50/50 text-done" },
            { label: "Left", value: `${stats.upcoming}`, tone: "border-stone-200 bg-bg/60 text-primary" },
            { label: "Total", value: `${stats.total}`, tone: "border-stone-200 bg-bg/60 text-stone-700" },
          ]
        : [
            { label: "Done", value: `${stats.done}`, tone: "border-emerald-200/80 bg-emerald-50/50 text-done" },
            {
              label: "Missed",
              value: `${stats.missed}`,
              tone:
                stats.missed > 0
                  ? "border-amber-300 bg-amber-50/80 text-missed"
                  : "border-stone-200 bg-bg/60 text-stone-700",
            },
            { label: "Upcoming", value: `${stats.upcoming}`, tone: "border-stone-200 bg-bg/60 text-primary" },
          ];

  return (
    <section
      aria-labelledby="overview-heading"
      className="rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold tracking-wider text-stone-500 uppercase">Overview</span>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600">
              {TYPE_LABEL[entry.trackingType]}
            </span>
          </div>
          <h1 id="overview-heading" className="mt-0.5 truncate text-lg font-bold tracking-tight text-ink sm:text-xl">
            {entry.goal.title}
          </h1>
          <p className="text-xs text-stone-600">
            Target: {shortDate(entry.goal.targetDate)} · <span className="font-semibold text-ink">{stats.label}</span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <dl className="grid grid-cols-3 gap-1.5">
            {metricBoxes.map((box) => (
              <div key={box.label} className={`rounded-xl border px-2.5 py-1.5 text-center ${box.tone}`}>
                <dt className="text-[10px] font-medium text-stone-600">{box.label}</dt>
                <dd className="text-sm leading-tight font-bold">{box.value}</dd>
              </div>
            ))}
          </dl>

          <div
            role="img"
            aria-label={`${stats.percent}% complete, ${stats.label}`}
            className="relative flex size-12 shrink-0 items-center justify-center"
          >
            <svg viewBox="0 0 48 48" className="size-12 -rotate-90">
              <circle cx="24" cy="24" r={ringRadius} fill="none" stroke="#E7E5E4" strokeWidth="5" />
              <circle
                cx="24"
                cy="24"
                r={ringRadius}
                fill="none"
                stroke="#15803D"
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="motion-safe:transition-[stroke-dashoffset] motion-safe:duration-500"
              />
            </svg>
            <span className="absolute text-[11px] font-bold text-ink">{stats.percent}%</span>
          </div>
        </div>
      </div>

      <progress
        value={stats.done}
        max={stats.total || 1}
        aria-label="Selected goal progress"
        className="mt-2.5 block h-1.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-done [&::-webkit-progress-bar]:bg-stone-200 [&::-webkit-progress-value]:bg-done"
      />

      {entry.trackingType === "sessions" && stats.missed > 0 && (
        <p className="mt-2.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-missed">
          <strong className="font-bold">
            {stats.missed} {stats.missed === 1 ? "session" : "sessions"} behind.
          </strong>{" "}
          {entry.isPrimary
            ? "Use Agent check-in in the chat to propose moving missed sessions to open days."
            : "Check off missed sessions or log progress below."}
        </p>
      )}

      {entry.isPrimary && reminders.length > 0 && (
        <div className="mt-2 space-y-1.5">
          {reminders.map((r) => (
            <p key={r.id} className="rounded-xl bg-agent-bg px-3 py-2 text-xs text-agent">
              {r.message}
            </p>
          ))}
        </div>
      )}
    </section>
  );
}
