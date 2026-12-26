// «Смена в аптеке»: разложить 12 упаковок по ящикам.
function startSort(d) {
  const ROUND = 60, timed = Store.s.timer, queue = pick(d, 12), total = queue.length, miss = new Map();
  let score = 0, streak = 0, done = 0, left = ROUND, item, hint, busy = false, tries = 0, right = 0, last = performance.now(), raf;
  app.innerHTML = `<section class="play"><div class="hud"><div>Счёт<b id="sc">0</b></div><div>Серия<b id="cb">×1</b></div><div>${timed ? 'Время' : 'Без времени'}<b id="tm"></b></div><div>Разложено<b id="dn"></b></div><button class="ghost" id="quit">Выйти</button></div>
    ${timed ? '<div class="bar"><i id="tb"></i></div>' : ''}<div class="belt" id="belt"></div>
    <div class="cab" id="cab">${d.g.map((c, i) => `<button data-i="${i}" class="${i % 5 === 2 ? 'y' : ''}" style="--c:${['var(--teal)', 'var(--blue)', 'var(--yellow)', 'var(--tomato)', '#98306f', '#3d5a1e'][i % 6]}">${esc(c.n)}${Store.s.hints && c.h ? `<small>${esc(c.h)}</small>` : ''}</button>`).join('')}</div>
    <div id="fb" aria-live="polite"></div></section>`;
  const cab = $('#cab'), belt = $('#belt'), fb = $('#fb');
  const hud = () => { $('#sc').textContent = score; $('#cb').textContent = '×' + Math.max(1, Math.min(5, streak)); $('#dn').textContent = done + '/' + total; };
  const clock = () => { if (timed) { const s = Math.ceil(left); $('#tm').textContent = (s / 60 | 0) + ':' + String(s % 60).padStart(2, '0'); $('#tb').style.transform = `scaleX(${left / ROUND})`; } };
  function loop(t) {
    const dt = Math.min(.25, (t - last) / 1000); last = t;
    if (!busy && !document.hidden) { left -= dt; if (left <= 0) { left = 0; clock(); return finish(); } clock(); }
    raf = requestAnimationFrame(loop);
  }
  function next() {
    fb.innerHTML = ''; [...cab.children].forEach(b => { b.classList.remove('right', 'wrong'); b.disabled = false; });
    if (!queue.length) return finish();
    item = queue.shift(); hint = false; busy = false;
    belt.innerHTML = `<div class="drug in" id="drug">${esc(item.name)}<button id="help" aria-label="Подсказка: показать механизм, половина очков">?</button></div>`;
    $('#help').onclick = () => { hint = true; fb.innerHTML = `<div class="note"><h3>Подсказка</h3><p>${esc(d.g[item.c].m || item.note || d.g[item.c].h || 'Для этой группы подсказки нет.')}</p></div>`; };
    drag($('#drug')); hud();
  }
  function answer(i) {
    if (busy) return; busy = true; tries++;
    const ok = i === item.c, c = d.g[item.c], card = $('#drug'), btn = cab.children[i];
    Store.mark(item, ok);
    [...cab.children].forEach(b => b.disabled = true);
    cab.children[item.c].classList.add('right');
    let gain = 0;
    if (ok) {
      streak++; done++; right++; gain = 100 * Math.min(5, streak) / (hint ? 2 : 1); score += gain; SND.ok();
      const a = card.getBoundingClientRect(), b = btn.getBoundingClientRect(), m = new DOMMatrix(getComputedStyle(card).transform);
      card.classList.remove('in'); card.classList.add('go');
      card.style.transform = `translate(${m.e + b.x + b.width / 2 - a.x - a.width / 2}px,${m.f + b.y + b.height / 2 - a.y - a.height / 2}px) scale(.25)`; card.style.opacity = 0;
    } else {
      streak = 0; SND.no(); btn.classList.add('wrong'); card.style.transform = '';
      miss.set(item.key, { title: item.name, why: c.n + '. ' + item.note });
      queue.push(item); // вернётся в конце смены
    }
    hud();
    fb.innerHTML = `<div class="note ${ok ? 'ok' : 'no'}"><h3>${ok ? 'Верно, +' + gain : 'Нет, это другой ящик'}</h3><p><b>${esc(item.name)}: ${esc(c.n)}.</b> ${esc(item.note)}</p>${ok ? '' : '<p class="soft">Упаковка вернётся в конце смены.</p>'}<button id="next">${queue.length ? 'Дальше' : 'Закончить смену'}</button></div>`;
    $('#next').onclick = next; $('#next').focus({ preventScroll: true });
    fb.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function drag(el) {
    let x, y, on = false;
    const at = e => { el.style.pointerEvents = 'none'; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cab button'); el.style.pointerEvents = ''; return b; };
    const clear = () => cab.querySelector('.over')?.classList.remove('over');
    el.onpointerdown = e => { if (busy || e.target.id === 'help') return; on = true; x = e.clientX; y = e.clientY; el.setPointerCapture(e.pointerId); el.classList.remove('in'); };
    el.onpointermove = e => { if (!on) return; el.style.transform = `translate(${e.clientX - x}px,${e.clientY - y}px)`; clear(); at(e)?.classList.add('over'); };
    el.onpointerup = e => { if (!on) return; on = false; clear(); const b = at(e); if (b && !busy) answer(+b.dataset.i); else el.style.transform = ''; };
    el.onpointercancel = () => { on = false; clear(); el.style.transform = ''; };
  }
  const key = e => { const n = +e.key; if (n >= 1 && n <= d.g.length) answer(n - 1); };
  function stop() { cancelAnimationFrame(raf); removeEventListener('keydown', key); }
  function finish() {
    stop();
    results(d, { game: 'sort', score, title: done === total ? 'Смена закрыта' : 'Время вышло', again: () => startSort(d), miss: [...miss.values()],
      text: `Разложено ${done} из ${total}${tries ? ', точность ' + Math.round(right / tries * 100) + '%' : ''}.` });
  }
  cab.onclick = e => { const b = e.target.closest('button'); if (b) answer(+b.dataset.i); };
  $('#quit').onclick = () => route();
  addEventListener('keydown', key);
  stopGame = stop;
  if (timed) { clock(); raf = requestAnimationFrame(loop); }
  next(); scrollTo(0, 0);
}
