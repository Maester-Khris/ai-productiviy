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
