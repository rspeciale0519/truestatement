-- Run this in a free Supabase project if you want the optional encrypted online copy.
-- The app works fully offline without it. The server only ever stores ciphertext.

create table if not exists public.vault_snapshots (
  vault_id uuid primary key,
  storage_path text not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.vault_auth (
  vault_id uuid primary key,
  token_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.vault_snapshots enable row level security;
alter table public.vault_auth enable row level security;

insert into storage.buckets (id, name, public)
values ('vault-backups', 'vault-backups', false)
on conflict (id) do nothing;

-- Access is through the Next.js /api/sync route using the service role key.
-- Do not expose the service role key to the browser.
