-- Run once in Supabase: SQL Editor > New query > Run. Safe to run again.
create table if not exists comments (
  id uuid primary key default gen_random_uuid(),
  guide_slug text not null,
  body text not null check (char_length(body) between 3 and 600),
  approved boolean not null default false,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists comments_slug_idx on comments (guide_slug, approved, created_at desc);

create table if not exists guides (
  slug text primary key,
  title text not null,
  category text not null default 'General',
  summary text not null default '',
  steps jsonb not null default '[]',
  mistakes jsonb not null default '[]',
  images jsonb not null default '[]',
  source_title text not null default '',
  source_owner text not null default 'UNILESA',
  source_url text not null default '',
  last_verified date,
  published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  source_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- RLS on with no policies: the public cannot touch these tables directly.
-- Only the server (service key) reads and writes them.
alter table comments enable row level security;
alter table guides enable row level security;
alter table announcements enable row level security;

-- Public bucket for guide images (uploads happen only through the admin page).
insert into storage.buckets (id, name, public) values ('guide-images', 'guide-images', true) on conflict (id) do nothing;

-- AI moderation columns
alter table comments add column if not exists ai_verdict text;
alter table comments add column if not exists ai_reason text;

-- Guide upgrades, reports, missed searches, link checker
alter table guides add column if not exists key_facts jsonb not null default '[]';
alter table guides add column if not exists troubleshooting jsonb not null default '[]';
alter table guides add column if not exists related jsonb not null default '[]';
alter table guides add column if not exists valid_until date;
alter table guides add column if not exists link_ok boolean;
alter table guides add column if not exists link_checked_at timestamptz;

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  guide_slug text not null,
  kind text not null,
  note text,
  ip_hash text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);
create table if not exists search_misses (
  id uuid primary key default gen_random_uuid(),
  q text not null,
  ip_hash text,
  created_at timestamptz not null default now()
);
alter table reports enable row level security;
alter table search_misses enable row level security;

-- Named editors, change history, departments, push notifications
alter table guides add column if not exists verified_by text;

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor text not null,
  action text not null check (action in ('create', 'update', 'delete', 'verify', 'approve', 'import', 'upload')),
  table_name text not null,
  target text,
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists audit_log_created_idx on audit_log (created_at desc);
create index if not exists audit_log_push_idx on audit_log (table_name, created_at desc);

create table if not exists departments (
  id text primary key,
  name text not null,
  faculty text not null default '',
  created_at timestamptz not null default now()
);
-- Department ids a guide or update is for. An empty array means "all students".
alter table guides add column if not exists departments jsonb not null default '[]';
alter table announcements add column if not exists departments jsonb not null default '[]';

-- No names, emails or phone numbers. ip_hash is a salted hash used only to rate limit sign-ups.
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  departments jsonb not null default '[]',
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_ip_idx on push_subscriptions (ip_hash, created_at desc);

-- RLS on with no policies, like every other table: only the server (service key) can read or write.
alter table audit_log enable row level security;
alter table departments enable row level security;
alter table push_subscriptions enable row level security;
