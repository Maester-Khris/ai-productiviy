// API contract, frozen. Backend Pydantic models mirror these.
//
// Auth: guests send `X-Guest-Id`, signed-in users send `Authorization: Bearer <token>`.
// Errors: non-2xx with { detail: string }. 401 unknown user, 404 not yours,
// 409 proposal not pending, 422 bad input, 429 run cap reached.
// Timestamps are ISO 8601 with offset.

export type EventStatus = "planned" | "done" | "missed";

export interface Goal {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
}

export interface SessionEvent {
  id: string;
  title: string;
  startsAt: string;
  status: EventStatus; // a past "planned" session is returned as "missed"
}

export interface Change {
  event_id: string; // snake_case: stored as-is in proposals.changes
  from: string;
  to: string;
  title: string;
}

export interface Proposal {
  id: string;
  summary: string;
  changes: Change[];
}

export interface Reminder {
  id: string;
  message: string;
  remindAt: string;
}

export interface State {
  goal: Goal;
  events: SessionEvent[]; // ordered by startsAt
  proposal: Proposal | null; // pending only
  reminders: Reminder[]; // not dismissed
}

// POST /api/try                      -> TryResponse
// GET  /api/state                    -> State
// POST /api/events/{id}/check        -> State   (toggle done)
// POST /api/checkin                  -> MessageResponse
// POST /api/proposals/{id}           ProposalAction -> State
// POST /api/me                       -> State   (bearer only)
// PUT  /api/me/phone                 PhoneRequest -> State   (bearer only)
// POST /api/calendar/sync            CalendarSyncRequest -> CalendarSyncResponse   (bearer only)
// GET  /health                       -> { ok: true }   (queries the database)

export type TryResponse = State & { guestId: string };
export type MessageResponse = State & { message: string };
export interface ProposalAction {
  action: "approve" | "reject";
}
export interface PhoneRequest {
  phone: string; // E.164
}
export interface CalendarSyncRequest {
  providerToken: string;
}
export interface CalendarSyncResponse {
  synced: number;
}
