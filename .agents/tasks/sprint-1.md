# Sprint 1: notice, propose, approve

Source: docs/product-backlog.md (what), docs/handoff.md (how). Contract: shared/types.ts.
Share the link 6:00, code freeze 6:10, voting closes 6:30.

## Track A: data and agent (`backend/`, branch feat/backend)

| ID | Task | Pri | Due | Depends |
|---|---|---|---|---|
| A1 | Skeleton: FastAPI, `/health`, CORS, DB pool, deploy files | P0 | 5:25 | - |
| A2 | `/api/try` with messy history, `/api/state`, check-off | P0 | 5:35 | A1 |
| A3 | Agent check-in: LangGraph, tools, proposal validation, run caps, checkpoint RLS | P0 | 5:40 | A2 |
| A4 | Approve/Reject, plus the 3 key tests in one pytest file | P0 | 5:50 | A2 |
| A5 | Google sign-in: token check, `/api/me` | P1 | 5:55 | A4 |
| A6 | Calendar write | P1 | 6:00 | A5 |
| A7 | SMS after approve, server-side allowlist, phone route | P1 | 6:10 | A5 |
| A8 | Seed ~20 peers, `find_similar` | P1 | 6:10 | A3 |

## Track B: product and UI (`webapp/`, branch feat/webapp)

| ID | Task | Pri | Due | Depends |
|---|---|---|---|---|
| B1 | Skeleton, palette, landing with Try it | P0 | 5:25 | - |
| B2 | Week view on mock data: progress, day list, check-off | P0 | 5:35 | B1 |
| B3 | Proposal bottom sheet, Approve/Reject, sliding animation, loading state | P0 | 5:45 | B2 |
| B4 | Wire to the real API | P0 | 5:50 | B3 (A2-A4 for live) |
| B5 | Google sign-in button | P1 | 5:55 | B4 |
| B6 | Connect Calendar button, phone field | P1 | 6:00 | B5 |

## Track C: repo and deploy (coordinator and user)

| ID | Task | Pri | Due | Depends |
|---|---|---|---|---|
| C1 | Repo layout, CLAUDE.md, contract, worktrees | P0 | 5:20 | - |
| C2 | User: database connection string, model key, spend limit | P0 | now | - |
| C3 | Run schema.sql on Supabase | P0 | 5:25 | C2 |
| C4 | Deploy backend (Railway), then frontend (Vercel), then set allowed origin | P0 | 5:30 | A1, B1, C2 |
| C5 | Redeploy on each merged step | P0 | rolling | C4 |
| C6 | Phone smoke test on live link: Try it, check-in, Approve | P0 | 5:50 | A4, B4, C5 |
| C7 | Share link | P0 | 6:00 | C6 |
| C8 | Backup video, pitch rehearsal | P0 | 6:30 | C6 |

## Graph

```mermaid
flowchart LR
  A1["A1 backend skeleton"] ==> A2["A2 try + state"] ==> A3["A3 agent"]
  A2 ==> A4["A4 approve"]
  B1["B1 UI skeleton"] --> B2["B2 week view"] --> B3["B3 proposal sheet"] --> B4["B4 wire API"]
  C2{"C2 secrets"} ==> C3["C3 schema"] ==> C4["C4 deploy"]
  A1 ==> C4
  B1 --> C4
  A3 ==> C6["C6 phone test"]
  A4 ==> C6
  B4 --> C6
  C4 ==> C6 ==> C7["C7 share 6:00"]
  A4 --> A5["A5-A7 sign-in, calendar, SMS"]
  A3 --> A8["A8 peers"]
```

## Rules for workers
- Stay inside your track's folder. Do not edit shared/types.ts.
- Gate: backend `pytest backend` passes; webapp `npm run build` passes.
- A separate reviewer reads each diff before it merges into preview.
- If C6 is not passing at 5:50, all P1 work stops.
