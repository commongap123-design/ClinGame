// Аккаунты, общий рейтинг и синхронизация прогресса через Supabase.
import { createClient } from '@supabase/supabase-js';
import { forget, merge, save, store } from './store.js';

const URL = 'https://yhmajkobvhezbtpryjfw.supabase.co';
const KEY = 'sb_publishable_TgdzTK1jRIPmmvqOWmt8MA_iIvQbTjH'; // публичный ключ: права ограничены правилами базы
const db = createClient(URL, KEY, { auth: { storageKey: 'clingame.auth', detectSessionInUrl: false } });

const OFFLINE = 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз';
export const cleanNick = (s) => s.trim().normalize('NFC');
export const nickProblem = (s) => (/^[a-zа-яё0-9_-]{3,16}$/i.test(s) ? '' : 'Ник: от 3 до 16 букв, цифр, «_» или «-»');
// Почту не спрашиваем. Supabase Auth требует адрес, поэтому кодируем в нём ник; писем туда не бывает.
const emailOf = (nick) => [...new TextEncoder().encode(nick.toLowerCase())].map((b) => b.toString(16).padStart(2, '0')).join('') + '@players.clingame.invalid';

let session = null;
db.auth.onAuthStateChange((_, s) => { session = s; });
export const player = () => (session ? { id: session.user.id, nick: String(session.user.user_metadata.nick ?? 'Игрок') } : null);
export async function restore() {
  const { data } = await db.auth.getSession();
  session = data.session;
}

async function account(body, token) {
  let res, data;
  try {
    res = await fetch(`${URL}/functions/v1/account`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: KEY, ...(token && { Authorization: `Bearer ${token}` }) },
      body: JSON.stringify(body),
    });
    data = await res.json();
  } catch { throw new Error(OFFLINE); }
  if (!res.ok) throw new Error(data.error ?? OFFLINE);
  return data;
}

export async function login(nick, password) {
  const { data, error } = await db.auth.signInWithPassword({ email: emailOf(cleanNick(nick)), password });
  if (error) {
    throw new Error(error.code === 'invalid_credentials' ? 'Неверный ник или пароль'
      : error.status === 429 ? 'Слишком много попыток. Подождите несколько минут' : OFFLINE);
  }
  session = data.session;
}
export const register = async (nick, password) => (await account({ action: 'register', nick, password })).code;
export const recover = async (nick, password, code) => (await account({ action: 'recover', nick, password, code })).code;
export async function logout() {
  await db.auth.signOut({ scope: 'local' });
  session = null;
  forget();
}
export async function removeAccount() {
  const { data } = await db.auth.getSession();
  await account({ action: 'delete' }, data.session?.access_token);
  await logout();
}

// Прогресс: сливаем с сервером, поэтому игра на двух устройствах ничего не теряет.
export async function sync() {
  const me = player();
  if (!me) return;
  const { data, error } = await db.from('progress').select('data').maybeSingle();
  if (error) throw new Error(OFFLINE);
  if (player()?.id !== me.id) return;
  if (store.owner && store.owner !== me.id) forget();
  store.owner = me.id;
  merge(data?.data);
  save();
  const { best, xp, shifts, seen, mistakes } = store;
  const { error: e2 } = await db.from('progress').upsert({ user_id: me.id, data: { best, xp, shifts, seen, mistakes }, updated_at: new Date().toISOString() });
  if (e2) throw new Error(OFFLINE);
}

// Рейтинг. Сервер сам засекает смену и сам считает очки по присланным ответам.
// Гостю смену тоже засекаем: он сможет забрать её в течение часа, когда войдёт.
export async function startShift(mode) {
  const { data, error } = await db.rpc('start_shift', { p_mode: mode });
  return error ? null : data;
}
export async function finishShift(id, log) {
  const { data, error } = await db.rpc('finish_shift', { p_id: id, p_log: log });
  // У ошибок базы есть код, у обрыва связи его нет — тогда можно повторить
  if (error) throw Object.assign(new Error(error.code ? 'Сервер не принял результат в рейтинг' : OFFLINE), { retry: !error.code });
  return data;
}
export async function leaderboard(mode, week) {
  const { data, error } = await db.rpc('leaderboard', { p_mode: mode, p_week: week });
  if (error) throw new Error(OFFLINE);
  return data;
}
