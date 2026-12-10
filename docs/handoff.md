# Handoff: goal agent that fixes your week

Supabase Builder Day x Codex Community, Toronto, Thursday Dec 10. Build 5:00-6:30pm. **Solo, 90 minutes.**

`product-backlog.md` says **what** to build and in what priority. This file says **how**.

## Start sequence
1. Set up the project (layout and CLAUDE.md under Track C) in `/home/niki/Documents/saas/ai-productiviy`. The repo exists and `main` is pushed; create the `preview` branch.
2. Copy both files into it, under `docs/`.
3. Break the sprint down into tasks from the backlog's sprint scope and this file, tagged by track (A, B, C).
4. Freeze the schema and API contract, then run the three tracks in parallel.

**One line:** "Fell behind on your goal? This agent rebuilds your week, and you just tap approve."

## How this gets won
From the [event page](https://luma.com/supabase-builder-day-toronto): people vote all night, the ranking is hidden for the first hour, the **top 3 by votes** pitch live, then judges pick. "Working beats perfect." No judging criteria are published.

From [one judge's notes](https://dev.to/kurbaitaev/what-judges-actually-score-notes-from-a-year-of-hackathon-judging-3p4l) (opinion, three events): a demo that runs matters most, say what it does in the first sentence, build one narrow thing, admit what doesn't work yet.

So:
1. **Live link by minute 20**, even if it is nearly empty.
2. **No sign-up.** A **Try it** button gives each visitor their own account, already 3 sessions behind.
3. **Phone first.** Voters will open it on phones.
4. **Three taps to the wow:** Try it → Agent check-in → Approve.
5. **Share the link at 6:00**, when the ranking becomes visible.

## Scope

| Priority | Feature |
|---|---|
| **P0** | Try it (guest with a messy week), week view with check-off, agent check-in, before/after proposal, Approve/Reject, deployed |
| **P1**, in this order | 1. Sign in with Google. 2. Approved sessions written to Google Calendar. 3. SMS reminder through OneSignal. 4. Peer evidence in the proposal (pgvector). |
| **P2** | Chat ("I'm travelling Thursday"), own profile and goal form, reading busy times from Google Calendar |
| **Out** | Push and email, two-way calendar sync, multiple goals, daily cron, Realtime |

**Try it stays the front door.** Google sign-in is a second button, so voters never need an account.

## Stack

| Part | Choice | Deploy |
|---|---|---|
| Frontend `webapp/` | React, Vite, TypeScript strict, Tailwind | Vercel (via Vercel MCP) |
| Backend `backend/` | Python 3.11, FastAPI | Railway (Railway CLI, from `backend/`) |
| Data | Supabase Postgres + pgvector, **direct Postgres connection** with `psycopg` | Supabase |
| Agent | LangGraph (Python) with `PostgresSaver` on the same database | in backend |
| Model | OpenAI, plus `text-embedding-3-small` for embeddings | |

## Work plan: three parallel tracks

Freeze the data model and API contract first. After that the tracks don't block each other, so each can run in its own agent session.

| Minute | Clock | A: Data and agent | B: Product and UI | C: Repo and deploy |
|---|---|---|---|---|
| 0-10 | 5:00 | Run schema on Supabase | Pick palette and layout | Create repo, CLAUDE.md, skeletons |
| 10-20 | 5:10 | DB connection, seed peers | Week view with mock JSON | **Deploy both skeletons**, CORS working |
| 20-40 | 5:20 | `/api/try`, `/api/state`, agent check-in | Proposal card, phone layout | Redeploy on each working step |
| 40-50 | 5:40 | Approve/Reject | Wire UI to the real API, Google sign-in button | Test the live link on a phone |
| 50-60 | 5:50 | Google Calendar write | Connect Calendar button, phone number field | Deploy |
| 60-70 | **6:00** | SMS, then peer evidence | Polish the first screen | **Share the link, ask people to try it** |
| 70-90 | 6:10 | **Code freeze.** Bug fixes only | Rehearse the pitch twice | Record a backup video |

**Done when**
- Minute 20: the live frontend gets a response from the live backend.
- Minute 40: `curl` on the live check-in creates a sensible proposal.
- Minute 50: a phone completes Try it → check-in → Approve. **If not, drop all P1 work until it does.**
- Minute 60: your Google account signs in and an approved session appears in your calendar.
- Minute 70: the SMS arrives on your phone. If either integration still fails, cut it and its pitch line.

## Track A: data model

The whole platform. The demo uses everything except `goal_steps`, which is there for step-based goals.

```sql
create extension if not exists vector;

create table profiles (
  id uuid primary key default gen_random_uuid(),   -- also the guest id
  auth_user_id uuid unique,                        -- set after Google sign-in
  phone text,                                      -- E.164, for SMS
  name text not null,
  bio text not null,
  interests text[] not null default '{}',
  is_peer boolean not null default false,          -- seeded example people
  recovery_story text,                             -- peers only
  embedding vector(1536),                          -- bio + interests + goal
  created_at timestamptz not null default now()
);

create table goals (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles on delete cascade,
  title text not null,
  target_date date not null,
  tracking text not null default 'days' check (tracking in ('days','steps')),
  created_at timestamptz not null default now()
);

create table goal_steps (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals on delete cascade,
  position int not null,
  title text not null,
  done_at timestamptz,
  unique (goal_id, position)
);

create table events (                              -- calendar sessions
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals on delete cascade,
  title text not null,
  starts_at timestamptz not null,
  status text not null default 'planned' check (status in ('planned','done','missed')),
  google_event_id text                             -- set once written to Google Calendar
);

create table proposals (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals on delete cascade,
  summary text not null,                           -- why, in two sentences
  changes jsonb not null,                          -- [{event_id, from, to, title}]
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table reminders (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals on delete cascade,
  message text not null,
  remind_at timestamptz not null,
  dismissed_at timestamptz
);

create table agent_runs (                          -- what the agent did, and a usage cap
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references goals on delete cascade,
  trigger text not null check (trigger in ('checkin','chat')),
  outcome text,
  created_at timestamptz not null default now()
);

create index on goals (profile_id);
create index on events (goal_id, starts_at);
create index on proposals (goal_id, status);

-- Approval is atomic and works only once.
create function approve_proposal(p_id uuid) returns void language plpgsql as $$
declare c jsonb; g uuid;
begin
  update proposals set status = 'approved'
   where id = p_id and status = 'pending'
   returning changes, goal_id into c, g;
  if c is null then raise exception 'proposal is not pending'; end if;

  update events e
     set starts_at = (x->>'to')::timestamptz,
         title = coalesce(x->>'title', e.title),
         status = 'planned'
    from jsonb_array_elements(c) x
   where e.id = (x->>'event_id')::uuid and e.goal_id = g and e.status <> 'done';
end $$;
revoke execute on function approve_proposal(uuid) from public, anon, authenticated;

-- Lock the Supabase REST API: RLS on, no policies. The backend connects as the
-- database owner, so it is unaffected.
alter table profiles   enable row level security;
alter table goals      enable row level security;
alter table goal_steps enable row level security;
alter table events     enable row level security;
alter table proposals  enable row level security;
alter table reminders  enable row level security;
alter table agent_runs enable row level security;
```

No vector index: 20 peers don't need one.

## Track A: database connection

The backend talks to Postgres directly. No Supabase REST client, and the frontend never touches the database.

- Use the **session pooler** connection string (port 5432). The direct host is IPv6 by default and may not be reachable from Railway.
- One shared pool for app queries and the checkpointer:

```python
from psycopg_pool import ConnectionPool
from psycopg.rows import dict_row
from langgraph.checkpoint.postgres import PostgresSaver

pool = ConnectionPool(
    DB_URL,
    max_size=5,
    kwargs={"autocommit": True, "row_factory": dict_row, "prepare_threshold": 0},
)
checkpointer = PostgresSaver(pool)
checkpointer.setup()  # creates the checkpoint tables
```

- `thread_id = goal_id`, so check-ins and chat share one memory.
- The checkpoint tables are created without RLS. After `setup()`, enable RLS on each of them too.
- Always use query parameters, never string formatting.

## Track A: agent

| Tool | Does |
|---|---|
| `get_progress` | Goal, target date, all sessions. Past sessions still `planned` count as missed. |
| `find_similar` | 3 nearest peers by embedding, with their recovery stories |
| `propose_reschedule` | Inserts a `pending` proposal. Never edits sessions. |
| `add_reminder` | Inserts one reminder (P1) |

The goal id comes from the server, never from the model. No tool writes to `events`.

**Prompt**
> Check this user's progress. If they are on track, say so in one sentence and propose nothing. If they are behind, look up similar people, then propose a realistic new schedule: future dates only, no more than one session per day, shorten sessions before adding more. In the summary, say how far behind they are and which peer's approach you borrowed.

Before inserting, the server checks that every `event_id` belongs to this goal and every `to` is in the future. A new proposal replaces a pending one.

## Integrations

### Google sign-in (Supabase Auth)
- The frontend uses `supabase-js` **for auth only**: `signInWithOAuth({provider: 'google'})`. All data still goes through the backend.
- The frontend sends the Supabase access token as `Authorization: Bearer`. The backend verifies it against Supabase Auth (`GET /auth/v1/user`), then finds or creates the profile by `auth_user_id`. A new profile gets the same demo goal as Try it.
- A signed-in user's profile is reached only through the token, never through `X-Guest-Id`.
- Publish the Google app ("In production") so anyone can do basic sign-in. In "Testing", only listed test users can.

### Google Calendar
- A separate **Connect Google Calendar** button signs in again, adding the scope `https://www.googleapis.com/auth/calendar.events`. Keeping it separate means plain sign-in shows no warning.
- That scope is not verified for a new app: users see an "unverified app" warning and Google [caps how many can grant it](https://support.google.com/cloud/answer/7454865). **Demo it with your own account only.**
- Send `session.provider_token` to the backend with the request. It is short-lived; don't store or refresh it today.
- After Approve, create or update one Google event per changed session and save `google_event_id`. A Google failure must not undo the approval; show "calendar not synced".

### SMS reminder (OneSignal + Twilio)
OneSignal's self-serve SMS [needs your own Twilio account](https://documentation.onesignal.com/docs/en/sms-setup). Its managed option goes through a sales demo.
- Setup: new OneSignal app → Settings → SMS → Twilio integration → Twilio SID and token → pick the sender → **Send Test SMS**.
- A Twilio trial account sends only to numbers you've verified in Twilio. Verify your own phone.
- New sender numbers can need carrier registration that takes days. Use a sender you already have, or test early.
- Your OneSignal plan may not allow SMS through the API (it returns 403). The test send plus one `curl` settles it.

```
POST https://api.onesignal.com/notifications?c=sms
Authorization: Key <app key>
{"app_id": "<app id>", "target_channel": "sms",
 "contents": {"en": "You moved 3 runs. Next one: tomorrow 7am."},
 "include_phone_numbers": ["+1..."]}
```
A 200 response with an empty `id` means nothing was sent.

- Send it after Approve.
- **Only send to numbers on a server-side allowlist** (yours). Otherwise a public link lets anyone text anyone.
- If it fails by minute 70, show the reminder in the app and call SMS "next".

## API contract (freeze at minute 10)

Guests send an `X-Guest-Id` header, as in MediCoord. Signed-in users send the bearer token instead. Every route checks the row belongs to that user.

| Route | Does | Returns |
|---|---|---|
| `POST /api/try` | New guest, goal "Run 10k in 6 weeks", messy history | `{guestId}` + state |
| `GET /api/state` | Everything the screen needs | `{goal, events, proposal, reminders}` |
| `POST /api/events/{id}/check` | Toggle done | state |
| `POST /api/checkin` | Run the agent | `{message}` + state |
| `POST /api/proposals/{id}` | `{action: "approve" \| "reject"}` | state |
| `POST /api/me` | Token → find or create profile | state |
| `PUT /api/me/phone` | `{phone}`, signed-in only | state |
| `POST /api/calendar/sync` | `{providerToken}`, writes upcoming sessions | `{synced: n}` |
| `POST /api/chat` (P2) | `{text}` | `{message}` + state |

Types live in `shared/types.ts`; Pydantic models mirror them.

**Messy history** (inside `/api/try`, replaces the old script): sessions dated from one week ago to one week ahead, a few `done`, the 3 most recent past ones `missed`, one skipped weekend.

**Public link protection:** allow only the Vercel origin in CORS, cap check-ins and chat at 5 per guest using `agent_runs`, cap total runs per day, and set a spend limit on the model account.

## Track B: product and UI

**References:** [Aura design systems](https://www.aura.build/design-systems) (open it in a browser; it could not be read automatically). For more ideas, look at habit and calendar apps on Mobbin, and Linear's and Todoist's screens.

**Time box: 10 minutes** for inspiration and palette, then stop.

**Starting palette** (a proposal, not researched; replace it if you find better):

| Use | Color |
|---|---|
| Background | `#FAFAF7` |
| Text | `#1C1917` |
| Primary action | `#0F766E` |
| Done | `#15803D` |
| Missed | `#B45309` |
| Agent suggestion | `#EEF2FF` with `#4338CA` |

**Screens**
1. **Landing:** the one line and a big **Try it** button. Nothing else.
2. **Week:** progress ("4 of 9 done"), a vertical day list, missed sessions clearly marked, **Agent check-in** fixed at the bottom.
3. **Proposal:** a bottom sheet with the reason, the peer it borrowed from, old → new for each session, **Approve** and **Reject**.

The wow moment is sessions visibly sliding to their new days after Approve. Spend any animation time there. Show a "Looking at your week..." state while the agent runs.

## Track C: repo and deploy

New repo, same rules as MediCoord.

```
<repo>/
├── backend/     FastAPI, agent, db
├── webapp/      React + Vite + TS
├── shared/      types.ts
├── docs/
├── artifacts/   untracked
├── .claude/     commands copied from medicoordai/.claude/commands
└── CLAUDE.md
```

Global Claude skills and commands (`~/.claude/`) work in any repo with nothing to set up. Only MediCoord's project commands need copying.

`.gitignore`: `artifacts/`, `graphify-out/`, `.claude/skills/`, `.env`, `.env.*`, `!.env.example`, `node_modules/`, `dist/`, `__pycache__/`.

**CLAUDE.md to create**
```markdown
# <name> - Claude Code Project Context
A goal agent that rebuilds your week when you fall behind. Changes need the user's approval.

## Stack (do not suggest alternatives)
React, Vite, TypeScript strict, Tailwind (webapp/, Vercel).
Python 3.11, FastAPI, LangGraph (backend/, Railway).
Supabase Postgres + pgvector over a direct connection. No Supabase REST client.

## Commands
Python: `source /home/niki/Documents/workenv/pydev/bin/activate` only. No new venvs.
Dependencies go in requirements.txt. Env vars come from Doppler (`doppler run --`)
or the shell. Never hardcode secrets.

## Conventions
No `any`. Type hints on all functions. Pydantic for request and response bodies.
New routes: type in shared/types.ts first.

## Testing
Only the key tests listed in handoff.md. No coverage targets, no extra suites.

## Git
Conventional commits. No AI co-author. One commit per logical change.
Never commit directly to main or preview. Branches (feat/, fix/, chore/, docs/) are cut
from preview. One branch per track.

## Before big tasks
For work spanning several files or changing the API contract: short plan, wait for
approval, implement, summarize deviations.

## Sprint lifecycle
/start-sprint, /execute-task, /end-sprint (.claude/commands). Tasks in .agents/tasks/.
```

Parallel tracks in one repo each need their own git worktree.

**Deploy order:** Railway first (to get the backend URL), then Vercel with that URL, then add the Vercel URL to the backend's allowed origins.

## Testing: key paths only

**Backend** (one `pytest` file, model call mocked):
1. A proposal with a past date or another user's session is rejected.
2. Approve moves the sessions; a second approve fails.
3. A user can't read or approve another user's data.

**Frontend:** no unit tests. One agent-browser run on the live link at phone width: Try it → check-in → Approve → sessions moved.

**Integrations:** checked by hand once (calendar event appears, SMS arrives).

## Orchestration: the main session stays free

**The main session only coordinates:** it splits tasks, picks a model, launches workers in the background, reads results, merges, and talks to you. It doesn't write features.

1. Every build task runs in the background (`run_in_background`, or a background agent), in its own git worktree.
2. A task goes out with: the files it may touch, the contract it must follow, and a test or build that decides pass/fail.
3. When it finishes, a **separate background reviewer** reads the diff. The main session acts on the verdict.
4. Merge into the track branch only after the gate and the review pass. One merge at a time.
5. Two failures on a task: move it up to a stronger model.
6. Never wait on a worker. Launch the next unblocked task.

## Models

### Free (pinged Dec 10, one tool request each)

| Model | Ping | Use for |
|---|---|---|
| `nvidia/stepfun-ai/step-5-preview` | pass, 6s | Backend new files |
| `nvidia/nvidia/nemotron-3.5-super-vl-120b-a12b` | pass, 2s | Medium new files, UI components, screenshot checks |
| `nvidia/nvidia/nemotron-3.5-lightning-30b-a3b` | pass, 3s | Seed data, copy, boilerplate. New files only: it has damaged existing ones |
| `gemini/gemini-3.1-flash-lite` | pass, 1s | Tiny jobs: SQL seed rows, text |
| `nvidia/nvidia/nemotron-3-ultra-550b-a55b` | pass, 17s | Second-pass review, debugging ideas |
| `gemini/gemini-4-hydrogen` | pass, 38s, rate-limited recently | UI design |
| `openrouter/recursive/flint-v1.1:free` | pass, 6s | Spare |

**Too slow for today:** Kimi K3.1 Pro (152s), MiniMax M3.1 Flash (154s), Mistral Large 4 (59s). **Down:** `groq/qwen/qwen3.8-27b` (HTTP 403).

Run them with `claude-omniroute`. `agy` (Gemini Hydrogen, Neon for harder work, via `claude-agy-orch`) is also available; its remaining quota wasn't checked.

### Paid (USD per 1M tokens, read Dec 10)

| Budget | Model | Input | Output | Use for |
|---|---|---|---|---|
| **Ollama, under $1** | `beam:cloud` | 0.125 (cached 0.015) | 0.40 | **Main coding worker:** multi-file work, wiring, editing existing code. [Prices](https://ollama.com/pricing) |
| Ollama | `nemotron-3-super:cloud` | 0.015 | 0.60 | Fallback if beam fails |
| **OpenRouter, $2** | `openrouter/z-ai/glm-5.3-flash` | 0.105 | 0.34 | Second coding worker |
| OpenRouter | `openrouter/deepseek/deepseek-v4.1-flash` | 0.12 | 0.48 | Debugging when a free model is stuck |
| OpenRouter | `openrouter/openai/gpt-oss-120b` | 0.09 | 0.36 | Cheap fallback, the only one tried before here |
| OpenRouter | `openrouter/deepseek/deepseek-v4-pro` | 0.624 | 1.579 | One or two hard problems only |

Paid models were **not** pinged. Probe each once before 5:00 (`claude-openrouter/probe.py`).

At an assumed 200k input and 20k output per task, one task costs about 3 cents on beam or GLM Flash, so roughly 25 tasks on Ollama and 70 on OpenRouter. Agent loops that re-send context can use much more. Set a $2 cap on the OpenRouter key.

### Routing

| Task | First | If it fails |
|---|---|---|
| Schema, auth check, approval path, SMS allowlist | Claude or Codex | none |
| Agent loop, API routes | `beam:cloud` | Claude or Codex |
| UI components | Super VL or Hydrogen | GLM Flash |
| Seed data, copy, pytest file | Lightning, Step 5 | GLM Flash |
| Diff review | Nemotron Ultra | Claude for anything touching auth, user data or SMS |

- Ollama allows 3 requests at once; free routes have rate limits, so spread workers across models.
- No keys, tokens or phone numbers to any free or paid third-party model.

## agent-browser
Used for console setup (Google Cloud, Supabase Auth, OneSignal, Vercel) and the live smoke test.
- One agent controls the browser at a time. Pass `--auto-connect` on every command.
- **You paste the keys and tokens yourself.**

## Before 5:00
Ask whether prepared setup and code are allowed. If setup is, do all of this first; the plan assumes it, and it won't fit inside the 90 minutes:

- [ ] Supabase project created
- [ ] Google Cloud project: consent screen published, OAuth client with Supabase's callback URL, Calendar API enabled
- [ ] Google provider turned on in Supabase Auth
- [ ] Twilio account with an SMS sender, your phone verified
- [ ] New OneSignal app connected to Twilio, **test SMS received**
- [ ] Doppler or shell secrets ready
- [ ] `railway whoami` works, Vercel MCP connected
- [ ] agent-browser attaches to your Chrome, free models respond
- [ ] `medicoordai/.claude/commands` located

If setup isn't allowed early, do Google sign-in only and skip Calendar and SMS.

## First prompt for each session
> Read goal-agent-hackathon/handoff.md. You own Track [A/B/C] only. Follow the API contract exactly and don't edit another track's folder. At each "Done when" point, show that it passes.
