// Регистрация, восстановление пароля и удаление аккаунта.
// Почты у игроков нет: в Supabase Auth ник превращается в служебный адрес (см. src/cloud.js).
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const fail = (error: string, status = 400) => reply({ error }, status);

const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const sha = async (s: string) => hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))));
const keyOf = (nick: string) => nick.toLowerCase();
const emailOf = (nick: string) => hex(new TextEncoder().encode(keyOf(nick))) + '@players.clingame.invalid';
const NICK = /^[a-zа-яё0-9_-]{3,16}$/i;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 знака без похожих друг на друга
const newCode = () => [...crypto.getRandomValues(new Uint8Array(16))].map((x) => ALPHABET[x % 32]).join('');
const pretty = (code: string) => code.match(/.{4}/g)!.join('-');
const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '');

async function allow(key: string, max: number) {
  const { data, error } = await db.rpc('allow_attempt', { p_key: key, p_max: max });
  if (error) throw error;
  return data === true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return fail('Неверный запрос', 405);
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action;

    if (action === 'delete') {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
      const { data } = await db.auth.getUser(token);
      if (!data?.user) return fail('Сначала войдите', 401);
      const { error } = await db.auth.admin.deleteUser(data.user.id);
      if (error) throw error;
      return reply({ ok: true });
    }

    const nick = String(body.nick ?? '').trim().normalize('NFC');
    const password = String(body.password ?? '');
    if (!NICK.test(nick)) return fail('Ник: от 3 до 16 букв, цифр, «_» или «-»');
    if (password.length < 8 || new TextEncoder().encode(password).length > 72) return fail('Пароль: от 8 символов, не длиннее 36 русских или 72 латинских букв');
    const ip = await sha('ip:' + (req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0] ?? ''));

    if (action === 'register') {
      // Запас на учебную группу за одним адресом
      if (!await allow('reg:' + ip, 40)) return fail('Слишком много регистраций с этого адреса. Попробуйте через час', 429);
      const { data: taken } = await db.from('profiles').select('id').eq('nick_key', keyOf(nick)).maybeSingle();
      if (taken) return fail('Этот ник уже занят', 409);
      const { data, error } = await db.auth.admin.createUser({
        email: emailOf(nick), password, email_confirm: true, user_metadata: { nick },
      });
      if (error) {
        if (error.code === 'email_exists') return fail('Этот ник уже занят', 409);
        if (error.code === 'weak_password') return fail('Слишком простой пароль');
        throw error;
      }
      const code = newCode();
      const { error: e2 } = await db.from('profiles').insert({
        id: data.user.id, nick, nick_key: keyOf(nick), recovery_hash: await sha(code),
      });
      if (e2) { await db.auth.admin.deleteUser(data.user.id); throw e2; }
      return reply({ code: pretty(code) });
    }

    if (action === 'recover') {
      if (!await allow('rec:' + ip, 30) || !await allow('rec:' + await sha(keyOf(nick)), 10)) return fail('Слишком много попыток. Попробуйте через час', 429);
      const { data: p } = await db.from('profiles').select('id, recovery_hash').eq('nick_key', keyOf(nick)).maybeSingle();
      if (!p || p.recovery_hash !== await sha(cleanCode(String(body.code ?? '')))) return fail('Ник или код восстановления не подходят', 403);
      const { error } = await db.auth.admin.updateUserById(p.id, { password });
      if (error) { if (error.code === 'weak_password') return fail('Слишком простой пароль'); throw error; }
      const code = newCode(); // код одноразовый
      const { error: e2 } = await db.from('profiles').update({ recovery_hash: await sha(code) }).eq('id', p.id);
      if (e2) throw e2;
      return reply({ code: pretty(code) });
    }
    return fail('Неверный запрос');
  } catch (e) {
    console.error(e);
    return fail('Сервер не смог выполнить запрос. Попробуйте ещё раз', 500);
  }
});
