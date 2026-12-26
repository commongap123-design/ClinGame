// Вебхук Telegram: отвечает на сообщения приветствием и кнопкой «Играть».
const { crypto, SITE, token, secret } = require('./_bot.js');

const HELLO = `Привет! Это ClinGame: здесь фармакологию учат в игре.

• Смена в аптеке: разложите препараты по группам на время
• Кровоток: ведите капсулу к верному ответу
• Приём: расспросите пациента и выберите препарат
• Карточки и повторение ошибок

Внутри 13 колод и 25 клинических случаев. Можно добавить свою колоду из конспекта.

Это учебная игра, а не медицинская рекомендация.`;
const OTHER = 'Я умею только открывать игру. Нажмите кнопку ниже.';

module.exports = (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Только для Telegram' });
  if (!token()) return res.status(503).json({ error: 'BOT_TOKEN не задан' });
  const got = Buffer.from(String(req.headers['x-telegram-bot-api-secret-token'] || '')), want = Buffer.from(secret());
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return res.status(401).json({ error: 'Неверная подпись' });

  let msg; try { msg = req.body?.message; } catch { /* не JSON */ }
  // Кнопки web_app Telegram разрешает только в личных чатах
  if (!msg?.chat || msg.chat.type !== 'private') return res.status(200).json({});
  // Ответ отдаём прямо в теле, отдельный запрос к Telegram не нужен
  res.status(200).json({
    method: 'sendMessage', chat_id: msg.chat.id,
    text: /^\/(start|help)\b/.test(msg.text || '') ? HELLO : OTHER,
    reply_markup: { inline_keyboard: [[{ text: 'Играть', web_app: { url: SITE + '/' } }]] },
  });
};
