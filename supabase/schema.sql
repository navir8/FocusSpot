-- FocusSpot — proposed Supabase schema (template, not yet applied to a live project).
-- Security model: the browser only ever uses the public anon key. Anonymous users can READ approved
-- places and INSERT proposals/corrections/reports/ratings. Nobody but moderators (service role,
-- used only server-side or in the Supabase dashboard) can change `places`.

create table public.places (
  id uuid primary key default gen_random_uuid(),
  country text not null default 'PL',          -- ISO 3166-1 alpha-2, ready for other countries
  city text not null,
  district text,
  name text not null,
  address text not null,
  type text not null check (type in ('library','cafe','coworking','campus','other')),
  lat double precision not null,
  lng double precision not null,
  hours text,
  cost text not null check (cost in ('free','paid','purchase_expected')),
  cost_note text,
  access text not null check (access in ('open','student_id','other')),
  access_note text,
  mode text not null check (mode in ('solo','group','both')),
  amenities jsonb not null default '{}'::jsonb, -- {wifi, sockets, quiet, accessible}
  note text,
  photos text[] not null default '{}',
  verified jsonb not null default '{}'::jsonb,  -- {hours:'YYYY-MM-DD', cost:..., ...}
  status text not null default 'active' check (status in ('active','closed','archived')),
  created_at timestamptz not null default now()
);

create table public.place_submissions (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at timestamptz not null default now()
);

create table public.place_corrections (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  field text not null,
  value text,
  comment text,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table public.place_reports (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  kind text not null check (kind in ('closed','outdated','other')),
  comment text,
  resolved boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.field_confirmations (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  field text not null,
  created_at timestamptz not null default now()
);

create table public.place_reviews (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  user_id uuid references auth.users(id),
  rating smallint not null check (rating between 1 and 5),
  text text check (char_length(text) <= 500),
  author text,
  hidden boolean not null default false,          -- moderation
  created_at timestamptz not null default now()
);
alter table public.place_reviews enable row level security;
create policy "read reviews"  on public.place_reviews for select to anon, authenticated using (not hidden);
create policy "write review"  on public.place_reviews for insert to authenticated with check (user_id = auth.uid());

create table public.place_ratings (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  score smallint not null check (score between 1 and 5),
  created_at timestamptz not null default now()
);

-- Public read model: latest confirmation per field + rating + open reports.
create view public.places_public with (security_invoker = on) as
select p.*,
  jsonb_build_object('sum', coalesce(r.sum, 0), 'count', coalesce(r.cnt, 0)) as rating,
  jsonb_build_object(
    'closed',   (select count(*) from place_reports x where x.place_id = p.id and x.kind = 'closed'   and not x.resolved),
    'outdated', (select count(*) from place_reports x where x.place_id = p.id and x.kind = 'outdated' and not x.resolved),
    'other',    (select count(*) from place_reports x where x.place_id = p.id and x.kind = 'other'    and not x.resolved)
  ) as reports
from places p
left join (select place_id, sum(score) sum, count(*) cnt from place_ratings group by place_id) r on r.place_id = p.id
where p.status <> 'archived';
-- NOTE: map snake_case columns (cost_note, access_note) to the camelCase fields used in the UI
-- in store-supabase.js, and merge field_confirmations into `verified` (view or trigger).

alter table public.places              enable row level security;
alter table public.place_submissions   enable row level security;
alter table public.place_corrections   enable row level security;
alter table public.place_reports       enable row level security;
alter table public.field_confirmations enable row level security;
alter table public.place_ratings       enable row level security;

create policy "read places"          on public.places              for select to anon, authenticated using (status <> 'archived');
create policy "propose place"        on public.place_submissions   for insert to anon, authenticated with check (status = 'pending');
create policy "propose correction"   on public.place_corrections   for insert to anon, authenticated with check (status = 'pending');
create policy "report problem"       on public.place_reports       for insert to anon, authenticated with check (resolved = false);
create policy "confirm field"        on public.field_confirmations for insert to anon, authenticated with check (true);
create policy "rate place"           on public.place_ratings       for insert to anon, authenticated with check (true);
create policy "read ratings"         on public.place_ratings       for select to anon, authenticated using (true);
create policy "read reports"         on public.place_reports       for select to anon, authenticated using (true);

-- TODO before production: rate limiting / captcha (e.g. Supabase Auth anonymous sign-in + Turnstile),
-- one rating per user, moderation UI for submissions and corrections.
