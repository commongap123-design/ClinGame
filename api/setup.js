// Откройте /api/setup один раз после смены токена. Повторный вызов безопасен: адрес всегда один и тот же.
const { SITE, token, secret } = require('./_bot.js');

async function call(method, body = {}) {
  const r = await fetch(`https://api.telegram.org/bot${token()}/${method}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.error_code === 401 || j.error_code === 404 ? 'Telegram не принял токен. Проверьте BOT_TOKEN в настройках Vercel.' : `${method}: ${j.description}`);
  return j.result;
}

module.exports = async (req, res) => {
  res.setHeader('content-type', 'text/plain; charset=utf-8'); res.setHeader('cache-control', 'no-store');
  if (!token()) return res.status(503).send('BOT_TOKEN не задан. Добавьте его в Vercel: Settings → Environment Variables, затем разверните проект заново.');
  try {
    const me = await call('getMe');
    await call('setWebhook', { url: SITE + '/api/bot', secret_token: secret(), allowed_updates: ['message'] });
    await call('setMyCommands', { commands: [{ command: 'start', description: 'Открыть игру' }, { command: 'help', description: 'Что умеет бот' }] });
    const w = await call('getWebhookInfo');
    res.status(200).send(`Готово. Бот @${me.username} отвечает на «Старт».\nАдрес: ${w.url}\nОжидают доставки: ${w.pending_update_count}${w.last_error_message ? '\nПоследняя ошибка доставки: ' + w.last_error_message : ''}`);
  } catch (e) {
    // В тексте сетевой ошибки может оказаться адрес с токеном
    res.status(502).send('Не получилось. ' + String(e.message).replaceAll(token(), '***'));
  }
};
