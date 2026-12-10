import { useLayoutEffect, useRef } from "react";
import type { SessionEvent } from "../../../shared/types";
import { dayOfMonth, isToday, time, weekday } from "../dates";

interface Props {
  events: SessionEvent[];
  movedIds: ReadonlySet<string>;
  disabled: boolean;
  onToggle: (id: string) => void;
}

export const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function DayList({ events, movedIds, disabled, onToggle }: Props) {
  const rows = useRef(new Map<string, HTMLLIElement>());
  const tops = useRef(new Map<string, number>());

  // FLIP: after a reorder, start each row at its old position and slide it to the new one.
  useLayoutEffect(() => {
    let moving = 0;
    for (const { id } of events) {
      const row = rows.current.get(id);
      if (!row) continue;
      const before = tops.current.get(id);
      const after = row.offsetTop;
      tops.current.set(id, after);
      if (before === undefined || before === after || reducedMotion()) continue;
      const moved = movedIds.has(id);
      row.animate(
        [
          { transform: `translateY(${before - after}px) scale(1)`, zIndex: moved ? 2 : 0 },
          ...(moved
            ? [{ transform: `translateY(${(before - after) / 2}px) scale(1.05)`, zIndex: 2 }]
            : []),
          { transform: "translateY(0) scale(1)", zIndex: moved ? 2 : 0 },
        ],
        { duration: 1100, delay: moved ? 140 * moving++ : 0, easing: "ease-in-out", fill: "backwards" },
      );
    }
  }, [events, movedIds]);

  return (
    <ol className="relative flex flex-col gap-2">
      {events.map((e) => {
        const done = e.status === "done";
        const missed = e.status === "missed";
        const moved = movedIds.has(e.id);
        return (
          <li
            key={e.id}
            data-id={e.id}
            ref={(el) => {
              if (el) rows.current.set(e.id, el);
              else rows.current.delete(e.id);
            }}
            className={`relative flex scroll-mt-28 items-center gap-3 rounded-2xl border-2 p-3 shadow-sm ${
              moved ? "border-agent bg-agent-bg" : missed ? "border-missed bg-amber-50" : "border-stone-200 bg-white"
            }`}
          >
            <div className="w-11 shrink-0 text-center" aria-current={isToday(e.startsAt) ? "date" : undefined}>
              <div className={`text-xs font-semibold uppercase ${isToday(e.startsAt) ? "text-primary" : "text-stone-600"}`}>
                {isToday(e.startsAt) ? "Today" : weekday(e.startsAt)}
              </div>
              <div className="text-xl leading-tight font-bold">{dayOfMonth(e.startsAt)}</div>
            </div>
            <div className="min-w-0 flex-1">
              <div className={`font-semibold ${done ? "text-stone-600 line-through" : ""}`}>{e.title}</div>
              <div className="text-sm text-stone-600">
                {time(e.startsAt)}
                {missed && <span className="font-bold text-missed"> · Missed</span>}
                {done && <span className="font-semibold text-done"> · Done</span>}
                {moved && !done && <span className="font-bold text-agent"> · Moved</span>}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggle(e.id)}
              disabled={disabled}
              aria-pressed={done}
              aria-label={`Done: ${e.title}, ${weekday(e.startsAt)} ${dayOfMonth(e.startsAt)}`}
              className={`flex size-11 shrink-0 items-center justify-center rounded-full border-2 text-xl font-bold ${
                done ? "border-done bg-done text-white" : "border-stone-300 bg-white text-transparent"
              }`}
            >
              ✓
            </button>
          </li>
        );
      })}
    </ol>
  );
}
