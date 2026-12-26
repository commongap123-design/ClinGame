// Общее для функций бота. Файлы с «_» Vercel не публикует как адреса.
const crypto = require('node:crypto');
const SITE = 'https://' + (process.env.VERCEL_PROJECT_PRODUCTION_URL || 'clingame-pharma.vercel.app');
const token = () => (process.env.BOT_TOKEN || '').trim();
// Подпись вебхука: Telegram присылает её в заголовке. Выводим из токена, чтобы не заводить второй секрет.
const secret = () => crypto.createHash('sha256').update('clingame-webhook:' + token()).digest('hex');
module.exports = { crypto, SITE, token, secret };
