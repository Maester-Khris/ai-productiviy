// In-memory stand-in for the backend, used in dev when VITE_API_URL is unset.
import type { Change, SessionEvent, State } from "../../shared/types";
import { type Api, ApiError, guest } from "./api";

const MAX_RUNS = 5;

function at(dayOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  date.setHours(7, 0, 0, 0);
  return date.toISOString();
}

function seed(): State {
  const plan: [number, string, SessionEvent["status"]][] = [
    [-8, "Easy run, 3 km", "done"],
    [-7, "Intervals, 25 min", "done"],
    [-6, "Easy run, 4 km", "done"],
    [-4, "Strength, 20 min", "done"],
    [-3, "Tempo run, 4 km", "missed"],
    [-2, "Easy run, 4 km", "missed"],
    [-1, "Long run, 6 km", "missed"],
    [2, "Intervals, 30 min", "planned"],
    [6, "Long run, 7 km", "planned"],
  ];
  const target = new Date();
  target.setDate(target.getDate() + 42);
  return {
    goal: { id: "goal-1", title: "Run 10k in 6 weeks", targetDate: target.toLocaleDateString("en-CA") },
    events: plan.map(([offset, title, status], i) => ({ id: `event-${i}`, title, startsAt: at(offset), status })),
    proposal: null,
    reminders: [],
  };
}

export function createMockApi(): Api {
  let state: State | null = null;
  let guestId = "";
  let runs = 0;

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  function current(): State {
    if (!state || guest.get() !== guestId) throw new ApiError(401, "Your demo session ended. Start a new one.");
    return state;
  }

  const sorted = (events: SessionEvent[]) => [...events].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));

  return {
    async tryIt() {
      await wait(400);
      state = seed();
      runs = 0;
      guestId = `mock-${Date.now()}`;
      return { ...structuredClone(state), guestId };
    },

    async getState() {
      return structuredClone(current());
    },

    async toggle(id) {
      const s = current();
      const events = s.events.map((e): SessionEvent => {
        if (e.id !== id) return e;
        if (e.status !== "done") return { ...e, status: "done" };
        return { ...e, status: Date.parse(e.startsAt) < Date.now() ? "missed" : "planned" };
      });
      state = { ...s, events };
      return structuredClone(state);
    },

    async checkIn() {
      const s = current();
      if (runs >= MAX_RUNS) throw new ApiError(429, "You've used all 5 agent check-ins for this demo.");
      runs += 1;
      await wait(1800);
      const missed = s.events.filter((e) => e.status === "missed");
      if (missed.length === 0) {
        state = { ...s, proposal: null };
        return { ...structuredClone(state), message: "You're on track. Nothing to move this week." };
      }
      const taken = new Set(s.events.filter((e) => !missed.includes(e)).map((e) => new Date(e.startsAt).toDateString()));
      let offset = 0;
      const changes: Change[] = missed.map((e) => {
        do offset += 1;
        while (taken.has(new Date(at(offset)).toDateString()));
        const shorter = e.title.startsWith("Long run") ? "Long run, 5 km" : e.title;
        return { event_id: e.id, from: e.startsAt, to: at(offset), title: shorter };
      });
      const count = missed.length === 1 ? "1 session" : `${missed.length} sessions`;
      state = {
        ...s,
        proposal: {
          id: `proposal-${runs}`,
          summary: `You're ${count} behind. Like Maya, who got back on track by spreading missed runs out instead of doubling up, move them to your free days.`,
          changes,
        },
      };
      return { ...structuredClone(state), message: "I found a way to catch up." };
    },

    async decide(proposalId, action) {
      const s = current();
      const proposal = s.proposal;
      if (!proposal || proposal.id !== proposalId) throw new ApiError(409, "That proposal is no longer pending.");
      await wait(300);
      const events =
        action === "reject"
          ? s.events
          : sorted(
              s.events.map((e): SessionEvent => {
                const change = proposal.changes.find((c) => c.event_id === e.id);
                return change && e.status !== "done"
                  ? { ...e, startsAt: change.to, title: change.title, status: "planned" }
                  : e;
              }),
            );
      state = { ...s, events, proposal: null };
      return structuredClone(state);
    },
  };
}
