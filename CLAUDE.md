# ai-productiviy - Claude Code Project Context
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
Only the key tests listed in docs/handoff.md. No coverage targets, no extra suites.

## Git
Conventional commits. No AI co-author. One commit per logical change.
Never commit directly to main or preview. Branches (feat/, fix/, chore/, docs/) are cut
from preview. One branch per track.

## Before big tasks
For work spanning several files or changing the API contract: short plan, wait for
approval, implement, summarize deviations.

## Sprint lifecycle
/start-sprint, /execute-task, /end-sprint (.claude/commands). Tasks in .agents/tasks/.
