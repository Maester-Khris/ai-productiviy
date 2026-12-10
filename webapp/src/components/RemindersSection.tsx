import { type FormEvent, useState } from "react";
import {
  DAYS_OF_WEEK,
  type DayOfWeek,
  type GoalReminder,
  type IntegrationsData,
  type ReminderChannel,
} from "../dashboardData";

interface Props {
  goalId: string;
  goalTitle: string;
  reminders: GoalReminder[];
  integrations: IntegrationsData;
  onAddReminder: (reminder: Omit<GoalReminder, "id" | "goalId">) => void;
  onRemoveReminder: (id: string) => void;
  onGoToIntegrations: () => void;
}

const CHANNELS: { id: ReminderChannel; label: string }[] = [
  { id: "in-app", label: "In-app" },
  { id: "sms", label: "SMS" },
  { id: "calendar", label: "Google Calendar" },
];

const CHANNEL_LABEL: Record<ReminderChannel, string> = {
  "in-app": "In-app",
  sms: "SMS",
  calendar: "Google Calendar",
};

export function RemindersSection({
  goalId,
  goalTitle,
  reminders,
  integrations,
  onAddReminder,
  onRemoveReminder,
  onGoToIntegrations,
}: Props) {
  const [time, setTime] = useState("08:00");
  const [days, setDays] = useState<DayOfWeek[]>(["Mon", "Wed", "Fri"]);
  const [channel, setChannel] = useState<ReminderChannel>("in-app");
  const [showForm, setShowForm] = useState(false);

  const smsConfigured = integrations.smsPhone.trim().length > 0;
  const needsIntegrationsSetup = (channel === "sms" && !smsConfigured) || channel === "calendar";

  function toggleDay(day: DayOfWeek) {
    setDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!time || days.length === 0) return;
    onAddReminder({ time, days, channel });
    setShowForm(false);
  }

  return (
    <section
      aria-labelledby={`reminders-heading-${goalId}`}
      className="space-y-2.5 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h3 id={`reminders-heading-${goalId}`} className="text-xs font-bold tracking-wider text-stone-500 uppercase">
            Reminders · {goalTitle}
          </h3>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Sending is not live yet in this demo. Reminders are saved locally for preview.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((open) => !open)}
          aria-expanded={showForm}
          className="shrink-0 rounded-xl border border-stone-300 bg-bg px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-primary hover:text-primary"
        >
          {showForm ? "Close" : "+ Add reminder"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-3 rounded-xl border border-stone-200 bg-bg/60 p-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor={`reminder-time-${goalId}`} className="block text-xs font-semibold text-stone-600">
                Time
              </label>
              <input
                id={`reminder-time-${goalId}`}
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor={`reminder-channel-${goalId}`} className="block text-xs font-semibold text-stone-600">
                Channel
              </label>
              <select
                id={`reminder-channel-${goalId}`}
                value={channel}
                onChange={(e) => setChannel(e.target.value as ReminderChannel)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm text-ink"
              >
                {CHANNELS.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-stone-600">Days of week</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {DAYS_OF_WEEK.map((day) => {
                const active = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={active}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      active
                        ? "border-primary bg-primary text-white"
                        : "border-stone-300 bg-white text-stone-600 hover:border-stone-400"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          {needsIntegrationsSetup && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-missed">
              <span>
                {channel === "sms"
                  ? "SMS phone number is not set up yet."
                  : "Google Calendar is not set up yet."}
              </span>
              <button
                type="button"
                onClick={onGoToIntegrations}
                className="font-bold underline hover:text-amber-900"
              >
                Open Integrations →
              </button>
            </div>
          )}

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={days.length === 0}
              className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
            >
              Save reminder
            </button>
          </div>
        </form>
      )}

      {reminders.length === 0 ? (
        <p className="text-xs text-stone-500">No reminders set for this goal yet.</p>
      ) : (
        <ul className="space-y-1.5">
          {reminders.map((rem) => {
            const unconfigured =
              (rem.channel === "sms" && !smsConfigured) || rem.channel === "calendar";
            return (
              <li
                key={rem.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-bg/50 px-3 py-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-bold text-ink">{rem.time}</span>
                    <span className="text-stone-600">{rem.days.join(", ")}</span>
                    <span className="rounded-full bg-agent-bg px-2 py-0.5 text-[10px] font-semibold text-agent">
                      {CHANNEL_LABEL[rem.channel]}
                    </span>
                    {unconfigured && (
                      <button
                        type="button"
                        onClick={onGoToIntegrations}
                        className="text-[11px] font-semibold text-missed underline hover:text-amber-900"
                      >
                        Set up in Integrations
                      </button>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveReminder(rem.id)}
                  aria-label={`Remove ${rem.time} ${CHANNEL_LABEL[rem.channel]} reminder`}
                  className="rounded-lg px-2 py-1 text-xs font-semibold text-stone-500 hover:bg-stone-200/70 hover:text-ink"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
