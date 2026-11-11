-- Run in Supabase SQL Editor to enable student and admin replies.
-- Existing comments remain unchanged. Safe to run again.
alter table comments add column if not exists parent_id uuid references comments(id) on delete cascade;
alter table comments add column if not exists is_admin boolean not null default false;
create index if not exists comments_parent_idx on comments (parent_id);
