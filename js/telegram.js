// Мини-приложение Telegram. На обычном сайте этот файл ничего не делает.
// Скрипт Telegram грузится асинхронно: если telegram.org недоступен, игра всё равно работает.
{
  const KEY = '__telegram__initParams', params = Object.fromEntries(new URLSearchParams(location.hash.slice(1)));
  let old = null; try { old = JSON.parse(sessionStorage.getItem(KEY)); } catch { /* нет хранилища */ }
  const inside = !!(params.tgWebAppPlatform || params.tgWebAppData || old?.tgWebAppPlatform || window.TelegramWebviewProxy);
  if (inside) {
    // Скрипт читает параметры из адреса при загрузке. Сохраняем их там, где он ищет запасную копию,
    // на случай если игрок успеет открыть колоду раньше.
    if (params.tgWebAppPlatform) try { sessionStorage.setItem(KEY, JSON.stringify({ ...old, ...params })); } catch { /* не критично */ }
    const s = document.createElement('script');
    s.src = 'https://telegram.org/js/telegram-web-app.js'; s.async = true;
    s.onload = () => { try { start(window.Telegram.WebApp); } catch (e) { console.error(e); } };
    document.head.append(s);
  }

  function start(tg) {
    const root = document.documentElement, v = n => tg.isVersionAtLeast(n);
    root.classList.add('tg');
    const paint = () => {
      root.dataset.theme = tg.colorScheme === 'dark' ? 'dark' : 'light';
      const bg = root.dataset.theme === 'dark' ? '#2a0f1f' : '#ffd3dc';
      if (v('6.1')) { tg.setHeaderColor(bg); tg.setBackgroundColor(bg); }
      if (v('7.10')) tg.setBottomBarColor(bg);
    };
    paint(); tg.onEvent('themeChanged', paint);
    tg.expand();
    if (v('7.7')) tg.disableVerticalSwipes(); // иначе свайп в «Кровотоке» сворачивает окно

    // Кнопка «Назад» в шапке Telegram
    const busy = () => !!$('.play,.run', app), isHome = () => !/^#(deck-|new)/.test(location.hash);
    if (v('6.1')) {
      tg.BackButton.onClick(() => { if (busy() && location.hash !== '#new') route(); else location.hash = 'home'; });
      const sync = () => busy() || !isHome() ? tg.BackButton.show() : tg.BackButton.hide();
      new MutationObserver(sync).observe(app, { childList: true }); sync();
      const ok = SND.ok, no = SND.no, tick = SND.tick, h = tg.HapticFeedback;
      SND.ok = () => { ok(); h.notificationOccurred('success'); };
      SND.no = () => { no(); h.notificationOccurred('error'); };
      SND.tick = () => { tick(); h.selectionChanged(); };
    }

    // Ссылка вида t.me/бот?startapp=deck-pain открывает нужную колоду
    const to = tg.initDataUnsafe?.start_param;
    let used = null; try { used = sessionStorage.getItem('clingame-start'); sessionStorage.setItem('clingame-start', '1'); } catch { /* откроется витрина */ }
    if (to && !used && isHome() && !busy() && DECKS.some(d => 'deck-' + d.id === to)) location.hash = to;

    if (APP_LINK) Share.fn = (text, deckId) => {
      const known = DECKS.some(d => d.id === deckId), url = APP_LINK + (known ? '?startapp=deck-' + deckId : '?startapp');
      tg.openTelegramLink('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text));
    };
    if (v('6.9')) cloud(tg.CloudStorage, busy);
    tg.ready();
  }

  // Прогресс в облаке Telegram: одинаковый на всех устройствах. Побеждает более поздняя запись.
  // Значение ограничено 4096 знаками, поэтому режем на части и пишем их в свободный слот, а затем переключаем meta.
  function cloud(cs, busy) {
    const SIZE = 4000, bootT = Store.s.t || 0;
    const call = (m, ...a) => new Promise((ok, no) => cs[m](...a, (e, r) => e ? no(e) : ok(r)));
    let slot = 'a', timer, running = false, dirty = false;
    async function push() {
      if (running) { dirty = true; return; }
      running = true; clearTimeout(timer); timer = 0;
      try {
        const text = JSON.stringify(Store.s), t = Store.s.t || 0, next = slot === 'a' ? 'b' : 'a', n = Math.ceil(text.length / SIZE);
        for (let i = 0; i < n; i++) await call('setItem', next + i, text.slice(i * SIZE, (i + 1) * SIZE));
        await call('setItem', 'meta', JSON.stringify({ slot: next, n, t }));
        slot = next;
      } catch (e) { console.warn('Облако Telegram не приняло прогресс', e); }
      running = false; if (dirty) { dirty = false; push(); }
    }
    async function pull() {
      const raw = await call('getItem', 'meta');
      if (!raw) return Store.s.t ? push() : undefined;
      const m = JSON.parse(raw); slot = m.slot;
      if (m.t <= bootT) return Store.s.t > m.t ? push() : undefined;
      const keys = Array.from({ length: m.n }, (_, i) => m.slot + i), got = await call('getItems', keys);
      Object.assign(Store.s, JSON.parse(keys.map(k => got[k]).join('')));
      Store.write(); paintSound(); if (!busy()) route();
    }
    // До удачного чтения ничего не пишем, чтобы пустое устройство не затёрло прогресс
    pull().then(() => {
      Store.onSave = () => { clearTimeout(timer); timer = setTimeout(push, 1500); };
      document.addEventListener('visibilitychange', () => { if (document.hidden && timer) push(); });
    }).catch(e => console.warn('Облако Telegram недоступно', e));
  }
}
