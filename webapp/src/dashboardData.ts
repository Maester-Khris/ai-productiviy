import type { Goal, SessionEvent } from "../../shared/types";
import { isoToLocalDateKey, lastNDaysKeys, offsetDateKey, toLocalDateKey } from "./dates";

export type NavTab = "dashboard" | "integrations" | "profile";
export type TrackingType = "sessions" | "reps" | "steps";
export type DayOfWeek = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
export type ReminderChannel = "in-app" | "sms" | "calendar";

export const DAYS_OF_WEEK: readonly DayOfWeek[] = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export interface StepItem {
  id: string;
  title: string;
  done: boolean;
  completedDate?: string;
}

export interface GoalReminder {
  id: string;
  goalId: string;
  time: string;
  days: DayOfWeek[];
  channel: ReminderChannel;
}

export interface TrackedGoal {
  goal: Goal;
  isPrimary: boolean;
  trackingType: TrackingType;
  events: SessionEvent[];
  dailyTarget: number;
  unit: string;
  repsByDate: Record<string, number[]>;
  steps: StepItem[];
}

export interface ProfileData {
  name: string;
  bio: string;
  interests: string[];
}

export interface IntegrationsData {
  smsPhone: string;
}

export interface GoalProgressSummary {
  done: number;
  missed: number;
  upcoming: number;
  total: number;
  percent: number;
  label: string;
}

export interface DashboardStats {
  last7Days: { dateKey: string; count: number }[];
  streak: number;
  completionRate: number;
  comparisons: {
    id: string;
    title: string;
    trackingType: TrackingType;
    percent: number;
    label: string;
  }[];
}

const PROFILE_STORAGE_KEY = "fixmyweek.profile.v1";
const INTEGRATIONS_STORAGE_KEY = "fixmyweek.integrations.v1";
export const E164_REGEX = /^\+[1-9]\d{6,14}$/;

export function isValidE164(phone: string): boolean {
  return E164_REGEX.test(phone.trim());
}

export function loadProfile(): ProfileData {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    if (!raw) return { name: "", bio: "", interests: [] };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { name: "", bio: "", interests: [] };
    const record = parsed as Record<string, unknown>;
    const name = typeof record.name === "string" ? record.name : "";
    const bio = typeof record.bio === "string" ? record.bio : "";
    const interests = Array.isArray(record.interests)
      ? record.interests.filter((item): item is string => typeof item === "string")
      : [];
    return { name, bio, interests };
  } catch {
    return { name: "", bio: "", interests: [] };
  }
}

export function saveProfile(profile: ProfileData): void {
  try {
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors in static demo mode.
  }
}

export function loadIntegrations(): IntegrationsData {
  try {
    const raw = localStorage.getItem(INTEGRATIONS_STORAGE_KEY);
    if (!raw) return { smsPhone: "" };
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return { smsPhone: "" };
    const record = parsed as Record<string, unknown>;
    return { smsPhone: typeof record.smsPhone === "string" ? record.smsPhone : "" };
  } catch {
    return { smsPhone: "" };
  }
}

export function saveIntegrations(data: IntegrationsData): void {
  try {
    localStorage.setItem(INTEGRATIONS_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in static demo mode.
  }
}

export function seedExtraGoals(): TrackedGoal[] {
  return [
    {
      goal: {
        id: "goal-reps-pushups",
        title: "100 push-ups per day",
        targetDate: offsetDateKey(30),
      },
      isPrimary: false,
      trackingType: "reps",
      events: [],
      dailyTarget: 100,
      unit: "push-ups",
      repsByDate: {
        [offsetDateKey(-5)]: [85],
        [offsetDateKey(-4)]: [100],
        [offsetDateKey(-3)]: [105],
        [offsetDateKey(-2)]: [60],
        [offsetDateKey(-1)]: [100],
        [offsetDateKey(0)]: [25, 15],
      },
      steps: [],
    },
  ];
}

export function sumReps(entries: readonly number[] | undefined): number {
  if (!entries) return 0;
  let total = 0;
  for (const val of entries) total += val;
  return total;
}

export function getTodayRepsTotal(item: TrackedGoal): number {
  return sumReps(item.repsByDate[toLocalDateKey()]);
}

export function summarizeSessions(events: readonly SessionEvent[]): GoalProgressSummary {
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
  return { done, missed, upcoming, total, percent, label: `${done}/${total} done` };
}

export function goalProgress(item: TrackedGoal): GoalProgressSummary {
  if (item.trackingType === "reps") {
    const done = getTodayRepsTotal(item);
    const total = item.dailyTarget;
    const percent = total <= 0 ? 0 : Math.min(100, Math.round((done / total) * 100));
    return { done, missed: 0, upcoming: 0, total, percent, label: `${done}/${total} ${item.unit}` };
  }
  if (item.trackingType === "steps") {
    const total = item.steps.length;
    const done = item.steps.filter((s) => s.done).length;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { done, missed: 0, upcoming: total - done, total, percent, label: `${done}/${total} steps` };
  }
  return summarizeSessions(item.events);
}

export function computeDashboardStats(goals: readonly TrackedGoal[]): DashboardStats {
  const activityByDate: Record<string, number> = {};
  const addActivity = (dateKey: string, amount = 1) => {
    activityByDate[dateKey] = (activityByDate[dateKey] ?? 0) + amount;
  };

  for (const item of goals) {
    if (item.trackingType === "sessions") {
      for (const ev of item.events) {
        if (ev.status === "done") addActivity(isoToLocalDateKey(ev.startsAt));
      }
    } else if (item.trackingType === "reps") {
      for (const [dateKey, entries] of Object.entries(item.repsByDate)) {
        if (sumReps(entries) > 0) addActivity(dateKey);
      }
    } else {
      for (const step of item.steps) {
        if (step.done && step.completedDate) addActivity(step.completedDate);
      }
    }
  }

  const last7Days = lastNDaysKeys(7).map((dateKey) => ({
    dateKey,
    count: activityByDate[dateKey] ?? 0,
  }));

  let cursor = (activityByDate[offsetDateKey(0)] ?? 0) > 0 ? 0 : (activityByDate[offsetDateKey(-1)] ?? 0) > 0 ? -1 : 1;
  let streak = 0;
  if (cursor <= 0) {
    while (cursor >= -365 && (activityByDate[offsetDateKey(cursor)] ?? 0) > 0) {
      streak += 1;
      cursor -= 1;
    }
  }

  const comparisons = goals.map((item) => {
    const progress = goalProgress(item);
    return {
      id: item.goal.id,
      title: item.goal.title,
      trackingType: item.trackingType,
      percent: progress.percent,
      label: progress.label,
    };
  });

  const completionRate =
    comparisons.length === 0
      ? 0
      : Math.round(comparisons.reduce((sum, c) => sum + c.percent, 0) / comparisons.length);

  return { last7Days, streak, completionRate, comparisons };
}
