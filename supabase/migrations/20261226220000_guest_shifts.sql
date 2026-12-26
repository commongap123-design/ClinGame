-- Смена гостя: сервер засекает её начало, а вошедший игрок может забрать её себе в течение часа.
alter table public.shifts alter column user_id drop not null;
create index shifts_guest on public.shifts (started_at) where user_id is null;

create or replace function public.start_shift(p_mode text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); new_id uuid; ip text;
begin
  if me is null then
    ip := coalesce(current_setting('request.headers', true)::json->>'cf-connecting-ip', '');
    if not public.allow_attempt('guest:' || md5(ip), 200) then raise exception 'слишком много смен за час'; end if;
    delete from public.shifts where user_id is null and started_at < now() - interval '2 hours';
  else
    delete from public.shifts where user_id = me and finished_at is null and started_at < now() - interval '1 day';
    if (select count(*) from public.shifts where user_id = me and started_at > now() - interval '1 hour') >= 80 then
      raise exception 'слишком много смен за час';
    end if;
  end if;
  insert into public.shifts (user_id, mode) values (me, p_mode) returning id into new_id;
  return new_id;
end $$;
grant execute on function public.start_shift(text) to anon;

create or replace function public.finish_shift(p_id uuid, p_log jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid(); s public.shifts; a jsonb; want text; sec numeric; total numeric := 0;
  combo int := 0; lives int := 3; pts int := 0; good int := 0; n int;
begin
  if me is null then raise exception 'нужен вход'; end if;
  select * into s from public.shifts where id = p_id and finished_at is null
    and (user_id = me or (user_id is null and started_at > now() - interval '1 hour')) for update;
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
  if total > (case s.mode when 'shift' then 90 else 120 end) + 1
    or total > extract(epoch from now() - s.started_at) + 5
    or (good > 5 and total < n) then
    raise exception 'время не сходится';
  end if;
  update public.shifts set user_id = me, finished_at = now(), score = pts, correct = good, answered = n where id = s.id;
  return pts;
end $$;
