# Product backlog: goal agent that fixes your week (2026-12-10)

Build details (schema, agent, API, integrations, repo rules) are in `handoff.md`.

**Guiding goal:** help someone who has fallen behind on a goal get a realistic new week, show why it was proposed, and change nothing without their sign-off.

**Delivery**

| Stage | Time | Ends with |
|---|---|---|
| Setup | Before 5:00, if allowed | Accounts and consoles ready (checklist in `handoff.md`) |
| Sprint 1 (hackathon) | 5:00-6:30, solo | Live link, votes, pitch, backup recording |
| Later | After the event | Only if the idea is worth continuing |

## Sprint 1: notice, propose, approve

**Goal:** a visitor taps **Try it** on their phone, is already behind, gets a new schedule with reasons, approves it, and sees their week move. A signed-in user also gets it in Google Calendar and by text.

**What "agentic" means here.** The model reads progress, decides whether a change is needed, looks up similar people, and proposes one. Code checks the proposal. A person approves it. The model cannot edit the calendar.

### Priority and clock

**P0** = no demo without it. **P1** = build only once P0 works on the live link, in the order listed. **P2** = only if ahead.

| # | Priority | Item | Tracks | Due | If it fails |
|---|---|---|---|---|---|
| 1 | **P0** | Foundation: repo, schema, both apps deployed | A, C | 5:20 | Nothing else starts until the live link works |
| 2 | **P0** | Try it and week view | A, B | 5:35 | Fixed demo data |
| 3 | **P0** | Agent check-in | A | 5:40 | One model call with the data passed in, no agent framework |
| 4 | **P0** | Sign-off: proposal, Approve, Reject | A, B | 5:50 | Drop all P1 until this works |
| 5 | **P1** | Google sign-in | A, B | 5:55 | Guests only |
| 6 | **P1** | Google Calendar write | A, B | 6:00 | Cut it and its pitch line |
| 7 | **P1** | SMS reminder | A, B | 6:10 | In-app reminder, call SMS "next" |
| 8 | **P1** | Peer evidence | A | 6:10 | Cut it and its pitch line |
| 9 | **P2** | Chat | A, B | none | "Next step" in the pitch |

**Fixed times:** share the link at **6:00**. Code freeze at **6:10**, then bug fixes, two rehearsals and a backup recording. Voting closes at 6:30.

This is tight: P1 has about 20 minutes for four items. Expect to cut from the bottom.

### P0 (never cut)

**1. Foundation.**
- **Why:** deploy problems found early are cheap, and voters need a link.
- **Done when:** the live frontend gets a response from the live backend, which can query Supabase.

**2. Try it and week view.**
- **Why:** voters won't sign up, and a new account has nothing to react to.
- Work: one tap creates a guest with a goal and a messy week. Phone layout, check-off, progress.
- **Done when:** a phone shows 3 missed sessions after one tap, and two visitors don't see each other's data.

**3. Agent check-in.**
- **Why:** this is the product.
- Work: LangGraph agent with Postgres checkpointing; the server rejects past dates and other users' sessions.
- **Done when:** a live call creates a pending proposal with future dates and a two-sentence reason.

**4. Sign-off.**
- **Why:** it makes people trust an agent with their calendar, and it is the demo's payoff.
- Work: before/after sheet, Approve, Reject, sessions visibly moving.
- **Done when:** Approve moves sessions, Reject changes nothing, approving twice fails.

### P1

**5. Google sign-in.** **Done when:** your account signs in on the live link and keeps its data after a reload.

**6. Google Calendar write.** Your own account only; Google shows an unverified-app warning. **Done when:** an approved session appears in your calendar, and a Google failure doesn't undo the approval.

**7. SMS reminder.** Allowlisted numbers only. Needs Twilio behind OneSignal. **Done when:** approving sends a text to your phone.

**8. Peer evidence.** About 20 seeded peers, matched with pgvector. **Done when:** the proposal names the peer approach it borrowed.

### P2

**9. Chat.** "I'm travelling Thursday" produces a proposal with the same sign-off.

### Testing
Only key paths, listed in `handoff.md`: proposal validation, approve once, no access to others' data, and one browser run of the main flow.

### Success check (written before building)
- **Main:** Try it → check-in → Approve works on a stranger's phone without help.
- **Hard counter:** zero schedule changes without approval.
- **Miss response:** if that path isn't working at 5:50, all P1 work stops.

### Release blockers (don't share the link if true)
- The schedule changes without approval.
- One user can see or change another's data.
- A key is visible in the browser or committed to the repo.
- SMS can be sent to a number that isn't allowlisted.
- No cap on agent runs on the public link.

### May claim / may not claim
- **May claim:** the agent reads real progress, proposes a new schedule and waits for sign-off.
- **May not claim:** that the history or peers are real (they are seeded), that the plans are proven to work, that anyone can connect Google Calendar today, or any feature that was cut.

**Done when:** items 1 to 4 pass on the live link, the pitch has been rehearsed, and a recording exists.

## Pitch (about 2.5 minutes)

*Italics are what you do on screen. Cut any line about a feature that didn't get built.*

**Opening (0:00-0:10)**
"Fell behind on your goal? This agent rebuilds your week, and you just tap approve."

**Problem (0:10-0:30)**
"Who here has started a goal, missed one week, and quietly given up? The app probably told you that you broke your streak. Your calendar still showed the old plan, and the old plan was already impossible."

**Demo (0:30-1:55)**
*Tap Try it.*
"I want to run 10k in six weeks. I've had a rough week: three sessions missed. This history is seeded for the demo."

*Tap Agent check-in.*
"I ask the agent to check on me. It reads my progress and looks at how people like me got back on track. Those people are seeded too."

*Show the proposal.*
"Here's what moves, where it moves, and why."

*Tap Approve.*
"I approve, and my week is rebuilt."

*Switch to your signed-in account, show Google Calendar and the text.*
"Signed in with Google, it lands in my real calendar, and I get a text."

**How it works (1:55-2:20)**
"Supabase does the heavy lifting: Google login, Postgres for goals and sessions, pgvector to find similar people, and the agent's memory in the same database. The key design choice: the agent can propose, but only you can change your calendar."

**Close (2:20-2:30)**
"Other apps tell you you're behind. This one gets you back on track."

**Likely judge questions**
- *"How is this different from asking ChatGPT?"* It has your progress and calendar, it can act on them once you approve, and it remembers.
- *"Are those real users you matched?"* No, they're seeded. The matching is real.
- *"What stops the agent wrecking my calendar?"* It has no way to write to it. Approval is the only path.
- *"What doesn't work yet?"* Calendar access needs Google verification before the public can use it, and nothing runs on a schedule yet.

## Later (not in the hackathon)

In order:
1. Google verification for calendar access.
2. Reading busy times from the calendar, then two-way sync.
3. Daily automatic check-ins.
4. Push and email reminders.
5. Several goals competing for the same week.
6. Opt-in peer matching with real users.
7. Learning from rejected proposals.

## Open risks
- **Scope:** Google login, Calendar and SMS were added to a 90-minute solo build. The minute budgets are untested guesses.
- **Setup:** if consoles can't be prepared before 5:00, Calendar and SMS are out.
- **SMS:** depends on a Twilio sender and a OneSignal plan that allows it. Neither is confirmed.
- **User evidence:** none. That people want an agent to move their calendar is an assumption.
- **Event rules:** whether prepared code or setup is allowed is not published.
