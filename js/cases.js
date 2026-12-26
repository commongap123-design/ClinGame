// «Приём»: расспросить пациента и выбрать препарат.
const casesFor = d => d.id === 'systems' ? CASES : CASES.filter(c => c.deck === d.id);
const solved = list => list.filter(c => Store.s.cases[c.id]).length;

// Портрет; mood: 0 — болен, 1 — лучше, -1 — хуже
function face([sex, age, hair, state], mood = 0) {
  const ill = mood < 1, skin = !ill ? '#f2b896' : state === 'pale' || mood < 0 ? '#dccfb4' : state === 'flush' ? '#f19a84' : '#eeb08d', dark = '#2b0b1c', f = sex === 'f';
  return `<svg viewBox="0 0 120 130" aria-hidden="true"><path d="M10 130c2-26 20-36 50-36s48 10 50 36z" fill="${f ? '#98306f' : '#2445d6'}"/>
  ${f ? `<path d="M26 58C20 8 100 8 94 58l4 44H22z" fill="${hair}"/>` : ''}<path d="M48 78h24v20q-12 12-24 0z" fill="${skin}"/><path d="M48 84q12 10 24 0v6q-12 8-24 0z" fill="#0002"/>
  <circle cx="32" cy="58" r="6" fill="${skin}"/><circle cx="88" cy="58" r="6" fill="${skin}"/><path d="M33 48c0-34 54-34 54 0v14c0 32-54 32-54 0z" fill="${skin}"/>
  <path d="${f ? 'M31 52C28 14 92 14 89 52 84 40 74 34 62 32 50 42 38 42 31 52z' : 'M30 50C24 12 96 10 90 50 86 38 82 36 76 34 60 40 44 36 38 38 34 42 32 46 30 50z'}" fill="${hair}"/>
  ${mood < 0 || ill && state !== 'normal' ? `<path d="M44 58h10M66 58h10" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>` : `<circle cx="49" cy="57" r="3.4" fill="${dark}"/><circle cx="71" cy="57" r="3.4" fill="${dark}"/>`}
  <path d="${ill ? 'M43 48l11-3M77 48l-11-3' : 'M43 47q5-4 11-1M66 46q6-3 11 1'}" stroke="${age > 55 ? '#8d8580' : dark}" stroke-width="2.6" stroke-linecap="round" fill="none"/>
  <path d="M60 58l-3 9h5" stroke="#0004" stroke-width="2" fill="none"/><path d="${ill ? 'M51 76q9-6 18 0' : 'M49 72q11 10 22 0'}" stroke="${dark}" stroke-width="3" stroke-linecap="round" fill="none"/>
  ${age > 50 ? '<path d="M41 66q3 3 7 2M79 66q-3 3-7 2M50 41q10-3 20 0" stroke="#0003" stroke-width="1.8" fill="none"/>' : ''}
  ${ill && (state === 'flush') ? '<ellipse cx="42" cy="67" rx="6" ry="4" fill="#e8402c66"/><ellipse cx="78" cy="67" rx="6" ry="4" fill="#e8402c66"/>' : ''}
  ${ill && state === 'sweat' ? '<path d="M38 42q-4 7 0 8 4-1 0-8M80 38q-4 7 0 8 4-1 0-8" fill="#5aa9e6"/>' : ''}</svg>`;
}

function startCases(d) {
  const all = d ? casesFor(d) : CASES, S = Store.s;
  const list = shuffle(all).sort((a, b) => (S.cases[a.id] || 0) - (S.cases[b.id] || 0)).slice(0, 5);
  const miss = []; let n = 0, score = 0, good = 0, opts, asked, done;
  const again = () => startCases(d);
  function next() {
    if (n >= list.length) return finish();
    const c = list[n]; opts = shuffle(c.o); asked = new Set(); done = false;
    app.innerHTML = `<section class="play visit"><div class="hud"><div>Пациент<b>${n + 1}/${list.length}</b></div><div>Счёт<b id="sc">${score}</b></div><button class="ghost" id="quit">Выйти</button></div>
      <div class="patient"><div id="face">${face(c.look)}</div><div><h1>${esc(c.who)}</h1><blockquote>${esc(c.say)}</blockquote></div></div>
      <div class="note"><h3>Осмотр</h3><p>${esc(c.find)}</p></div>
      <h2>Что уточнить?</h2><div class="asks" id="asks">${c.ask.map((a, i) => `<button class="ghost" data-i="${i}">${esc(a[0])}</button>`).join('')}</div>
      <h2>Что назначить?</h2><div class="rx" id="rx">${opts.map((o, i) => `<button data-i="${i}"><b>${esc(o[0])}</b></button>`).join('')}</div>
      <div id="fb" aria-live="polite"></div></section>`;
    $('#quit').onclick = () => route();
    $('#asks').onclick = e => { const b = e.target.closest('button'); if (b) { open(b); asked.add(+b.dataset.i); SND.tick(); } };
    $('#rx').onclick = e => { const b = e.target.closest('button'); if (b) answer(c, +b.dataset.i); };
    scrollTo(0, 0);
  }
  function open(b) { // вопрос превращается в ответ на том же месте
    const a = list[n].ask[b.dataset.i], el = document.createElement('div');
    el.className = 'fact'; el.tabIndex = -1; el.innerHTML = `<b>${esc(a[0])}.</b> ${esc(a[1])}`; b.replaceWith(el); el.focus({ preventScroll: true });
  }
  function answer(c, i) {
    if (done) return; done = true;
    const ok = !!opts[i][2], skipped = c.ask.filter((a, k) => a[2] && !asked.has(k)).map(a => a[0].toLowerCase()), gain = ok ? (skipped.length ? 50 : 100) : 0;
    score += gain; if (ok) good++; ok ? SND.ok() : SND.no();
    if (ok && !skipped.length) S.cases[c.id] = 1; else if (!ok) delete S.cases[c.id];
    Store.save();
    const right = c.o.find(o => o[2]);
    if (!ok) miss.push({ title: `${c.who}: ${right[0]}`, why: right[1] });
    $('#sc').textContent = score; $('#face').innerHTML = face(c.look, ok ? 1 : -1);
    $('#asks').querySelectorAll('button').forEach(open);
    $('#rx').innerHTML = opts.map((o, k) => [o, k]).sort((a, b) => (b[1] === i) - (a[1] === i) || (b[0][2] || 0) - (a[0][2] || 0)).map(([o, k]) => `<div class="${o[2] ? 'yes' : k === i ? 'bad' : ''}"><b>${esc(o[0])}</b><span class="tagline">${o[2] ? 'Верный выбор' : k === i ? 'Ваш выбор' : ''}</span><p>${esc(o[1])}</p></div>`).join('');
    $('#fb').innerHTML = `<div class="note ${ok ? 'ok' : 'no'}"><h3>${ok ? 'Верно, +' + gain : 'Этот препарат не подходит'}</h3>${skipped.length ? `<p>Не уточнено важное: ${esc(skipped.join(', '))}. От этого зависел выбор${ok ? ', поэтому очков половина' : ''}.</p>` : ok ? '<p>Вы уточнили всё, от чего зависел выбор.</p>' : ''}<button id="next">${n + 1 < list.length ? 'Следующий пациент' : 'Закончить приём'}</button></div>`;
    $('#next').onclick = () => { n++; next(); }; $('#next').focus({ preventScroll: true });
    $('#rx').previousElementSibling.textContent = 'Разбор назначений';
    $('#rx').before($('#fb'));
    $('#fb').scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
  }
  function finish() {
    results(d || { id: 'all' }, { game: 'cases', score, title: 'Приём окончен', again, miss, back: d ? 'К колоде' : 'На витрину', text: `Верных назначений: ${good} из ${list.length}. Решено случаев: ${solved(all)} из ${all.length}.` });
  }
  next();
}
