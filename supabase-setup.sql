-- Run this in the Supabase SQL Editor after creating a project.
-- Replace owner@example.com below with the same owner email set in supabase-config.js.

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  excerpt text not null default '',
  body text not null,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  published_at timestamptz
);

alter table public.posts enable row level security;

drop policy if exists "Anyone can read published posts" on public.posts;
create policy "Anyone can read published posts" on public.posts
  for select using (status = 'published');

drop policy if exists "Owner can read all posts" on public.posts;
create policy "Owner can read all posts" on public.posts
  for select using (lower((auth.jwt() ->> 'email')) = lower('owner@example.com'));

drop policy if exists "Owner can create posts" on public.posts;
create policy "Owner can create posts" on public.posts
  for insert with check (lower((auth.jwt() ->> 'email')) = lower('owner@example.com'));

drop policy if exists "Owner can update posts" on public.posts;
create policy "Owner can update posts" on public.posts
  for update using (lower((auth.jwt() ->> 'email')) = lower('owner@example.com'))
  with check (lower((auth.jwt() ->> 'email')) = lower('owner@example.com'));

drop policy if exists "Owner can delete posts" on public.posts;
create policy "Owner can delete posts" on public.posts
  for delete using (lower((auth.jwt() ->> 'email')) = lower('owner@example.com'));
