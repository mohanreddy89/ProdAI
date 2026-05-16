-- Run this once in Supabase Dashboard → SQL Editor

-- Users table
create table if not exists users (
  id          uuid primary key default gen_random_uuid(),
  email       text unique not null,
  password    text not null,
  plan        text not null default 'free',
  created_at  timestamptz default now(),
  updated_at  timestamptz default now()
);

-- Analyses table
create table if not exists analyses (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references users(id) on delete cascade,
  name            text not null,
  feedback        text not null,
  tickets         text not null default '[]',
  analysis_type   text not null,
  result          text not null,
  recommendations text not null default '[]',
  roadmap         text not null default '[]',
  created_at      timestamptz default now(),
  updated_at      timestamptz default now()
);

-- Share links table
create table if not exists share_links (
  id          uuid primary key default gen_random_uuid(),
  token       text unique not null,
  user_id     uuid not null references users(id) on delete cascade,
  analysis_id uuid not null references analyses(id) on delete cascade,
  view_count  int default 0,
  expires_at  timestamptz not null,
  created_at  timestamptz default now()
);

-- Indexes for fast lookups
create index if not exists analyses_user_id_idx on analyses(user_id);
create index if not exists share_links_token_idx on share_links(token);
create index if not exists share_links_user_id_idx on share_links(user_id);

-- Auto-update updated_at on analyses
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create or replace trigger analyses_updated_at
  before update on analyses
  for each row execute function update_updated_at();
