-- Аккаунты и общий рейтинг. Таблицы закрыты для браузера: доступ только через функции ниже,
-- кроме progress, где игрок видит и меняет одну свою строку.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  nick text not null check (char_length(nick) between 3 and 16),
  nick_key text not null unique,
  recovery_hash text not null,
  hidden boolean not null default false, -- true убирает игрока из рейтинга
  created_at timestamptz not null default now()
);
create table public.progress (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 20000),
  updated_at timestamptz not null default now()
);
create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles on delete cascade,
  mode text not null check (mode in ('shift', 'hard')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  score int, correct int, answered int
);
create index shifts_user on public.shifts (user_id, started_at desc);
create index shifts_rating on public.shifts (mode, user_id, score desc) where finished_at is not null;

-- Ответы для серверной проверки счёта. Должны совпадать с src/data/cases.js (это проверяет npm test).
create table public.case_key (id text primary key, dept text not null);
insert into public.case_key (id, dept)
select unnest(ids::text[]), dept from (values
  ('cardio', '{mi,edema,af,angina,avblock,svt,pericard,chf,crisis,pe,stenosis,vt}'),
  ('neuro', '{stroke,sciatica,migraine,status,sah,bell,ms,gbs,bppv,myasthenia,parkinson,tia}'),
  ('infect', '{meningo,meningitis,malaria,hepatitis,salmonella,botulism,measles,mono,lyme,tetanus,varicella,hfrs}'),
  ('surgery', '{append,perforation,cholecyst,ileus,hernia,gibleed,pancreatitis,pneumothorax,spleen,abscess,limb,fasciitis}'),
  ('uro', '{colic,retention,torsion,pyelo,hematuria,obstructed,bph}'),
  ('endo', '{dka,hypo,storm,adrenal,hypothyroid,cushing,hhs}')
) as t(dept, ids);

create table public.attempts (key text not null, at timestamptz not null default now());
create index attempts_key on public.attempts (key, at);

alter table public.profiles enable row level security;
alter table public.progress enable row level security;
alter table public.shifts enable row level security;
alter table public.case_key enable row level security;
alter table public.attempts enable row level security;
revoke all on public.profiles, public.progress, public.shifts, public.case_key, public.attempts from anon, authenticated;
grant select, insert, update on public.progress to authenticated;
create policy "свой прогресс: чтение" on public.progress for select to authenticated using ((select auth.uid()) = user_id);
create policy "свой прогресс: создание" on public.progress for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "свой прогресс: изменение" on public.progress for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Начало смены: сервер запоминает время, чтобы потом проверить длительность.
create function public.start_shift(p_mode text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); new_id uuid;
begin
  if me is null then raise exception 'нужен вход'; end if;
  delete from public.shifts where user_id = me and finished_at is null and started_at < now() - interval '1 day';
  if (select count(*) from public.shifts where user_id = me and started_at > now() - interval '1 hour') >= 80 then
    raise exception 'слишком много смен за час';
  end if;
  insert into public.shifts (user_id, mode) values (me, p_mode) returning id into new_id;
  return new_id;
end $$;

-- Конец смены. Клиент присылает ответы [[id, отделение, секунды], ...], счёт считает сервер
-- по тем же правилам, что src/engine.js.
create function public.finish_shift(p_id uuid, p_log jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  s public.shifts; a jsonb; want text; sec numeric; total numeric := 0;
  combo int := 0; lives int := 3; pts int := 0; good int := 0; n int;
begin
  select * into s from public.shifts where id = p_id and user_id = auth.uid() and finished_at is null for update;
  if not found then raise exception 'смена не найдена'; end if;
  if jsonb_typeof(p_log) is distinct from 'array' then raise exception 'неверный журнал'; end if;
  n := jsonb_array_length(p_log);
  if n > 200 then raise exception 'неверный журнал'; end if;
  for a in select value from jsonb_array_elements(p_log) loop
    if lives <= 0 then raise exception 'неверный журнал'; end if;
    select dept into want from public.case_key where id = a->>0;
    if not found or (s.mode = 'shift' and want not in ('cardio', 'neuro', 'infect', 'surgery')) then
      raise exception 'неизвестный пациент';
    end if;
    sec := (a->>2)::numeric;
    if sec is null or not (sec >= 0 and sec <= 120) then raise exception 'неверное время'; end if;
    total := total + sec;
    if a->>1 = want then
      combo := combo + 1; good := good + 1;
      pts := pts + round((100 + 50 * greatest(0, 1 - sec / 10)) * (1 + 0.1 * least(combo - 1, 10)));
    else
      combo := 0; lives := lives - 1;
    end if;
  end loop;
  -- Ответы не могут занять больше смены или больше времени, чем прошло на самом деле.
  if total > (case s.mode when 'shift' then 90 else 120 end) + 1
    or total > extract(epoch from now() - s.started_at) + 5
    or (good > 5 and total < n) then
    raise exception 'время не сходится';
  end if;
  update public.shifts set finished_at = now(), score = pts, correct = good, answered = n where id = s.id;
  return pts;
end $$;

-- Лучшая смена каждого игрока: первые 50 мест и место самого игрока.
create function public.leaderboard(p_mode text, p_week boolean)
returns table (place bigint, nick text, score int, correct int, answered int, me boolean)
language sql stable security definer set search_path = '' as $$
  with best as (
    select distinct on (s.user_id) s.user_id, s.score, s.correct, s.answered, s.finished_at
    from public.shifts s
    where s.mode = p_mode and s.score > 0 and s.finished_at is not null
      and (not p_week or s.finished_at > now() - interval '7 days')
    order by s.user_id, s.score desc, s.finished_at
  ), ranked as (
    select row_number() over (order by b.score desc, b.finished_at) as place, p.nick, b.score, b.correct, b.answered,
      coalesce(b.user_id = auth.uid(), false) as me
    from best b join public.profiles p on p.id = b.user_id where not p.hidden
  )
  select * from ranked r where r.place <= 50 or r.me order by r.place
$$;

-- Ограничение частоты для функции account. Возвращает true, если попытка разрешена.
create function public.allow_attempt(p_key text, p_max int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtext(p_key));
  delete from public.attempts where at < now() - interval '1 hour';
  if (select count(*) from public.attempts where key = p_key) >= p_max then return false; end if;
  insert into public.attempts (key) values (p_key);
  return true;
end $$;

revoke execute on function public.start_shift(text), public.finish_shift(uuid, jsonb), public.leaderboard(text, boolean), public.allow_attempt(text, int) from public, anon, authenticated;
grant execute on function public.start_shift(text), public.finish_shift(uuid, jsonb) to authenticated;
grant execute on function public.leaderboard(text, boolean) to anon, authenticated;
grant execute on function public.allow_attempt(text, int) to service_role;
grant all on public.profiles, public.progress, public.shifts, public.case_key, public.attempts to service_role;
