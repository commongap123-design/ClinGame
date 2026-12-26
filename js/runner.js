// «Кровоток»: капсула бежит по сосуду, верный ответ — нужные ворота.
function startRunner(d) {
  const TOTAL = Math.min(15, d.items.length), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pool = pick(d, TOTAL), P = 3, LANE = 1.3;
  app.innerHTML = `<section class="run" id="run"><canvas aria-label="Капсула бежит по кровеносному сосуду"></canvas>
    <div class="hud"><button id="pause">Пауза</button><div class="lives" id="lives" role="img"></div><div><b id="num"></b></div></div>
    <div class="q" id="q" hidden></div><div class="say" id="say" aria-live="polite" hidden></div>
    <div class="cover" id="cover"><h2>Кровоток</h2><p>Свайп или стрелки влево и вправо меняют дорожку, вверх — прыжок. Можно нажимать и на варианты ответа.</p><p>Жёлтые бляшки перепрыгивайте, тёмные тромбы обходите. У вас три жизни.</p><button id="go">Начать</button><button id="leave" class="ghost" style="background:none;color:#fff;box-shadow:inset 0 0 0 2px #fff">Выйти</button></div></section>`;
  const box = $('#run'), cv = $('canvas', box), g = cv.getContext('2d'), qEl = $('#q'), say = $('#say'), cover = $('#cover');
  let W, H, F, hy, camH, lane = 1, x = 0, jump = 0, vy = 0, lives = 3, n = 0, good = 0, score = 0, streak = 0, dist = 0, ents = [], cur = null, hurt = 0, sayT = 0;
  let paused = true, over = false, last = 0, raf; const miss = [];
  const cells = Array.from({ length: 16 }, () => ({ a: Math.random() * 6.28, z: 4 + Math.random() * 40, r: .22 + Math.random() * .2, w: Math.random() > .9 }));

  function size() {
    W = cv.clientWidth; H = cv.clientHeight; const k = Math.min(2, devicePixelRatio || 1);
    cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
    hy = H * .4; F = Math.min(.74 * W, .73 * H); camH = Math.min(3.2, (H * .8 - hy) * P / F); draw();
  }
  const sx = (X, z) => W / 2 + X * F / z, sy = (Y, z) => hy + (camH - Y) * F / z;
  const hud = () => { const l = $('#lives'); l.innerHTML = [0, 1, 2].map(i => `<i class="${i < lives ? '' : 'off'}"></i>`).join(''); l.setAttribute('aria-label', 'Жизни: ' + lives); $('#num').textContent = Math.min(n + (cur ? 1 : 0), TOTAL) + '/' + TOTAL; };
  const speed = () => (calm ? 6 : 8) + n * .22;

  function wave(first) {
    let z = 26;
    if (!first) for (let i = 0; i < 2 + (n > 6); i++, z += 15) {
      const free = Math.random() * 3 | 0;
      [0, 1, 2].filter(l => l !== free && Math.random() > .3).forEach(l => ents.push({ t: Math.random() > .5 ? 'clot' : 'plaque', l, z }));
    }
    ents.push({ t: 'gate', z: first ? 8 * speed() : z + 6.5 * speed(), q: makeQuestion(d, pool[n]) });
  }
  function ask(e) {
    cur = e; e.shown = true; qEl.hidden = false;
    qEl.innerHTML = `<p>${esc(e.q.q)}</p><div>${e.q.a.map((a, i) => `<button data-l="${i}">${esc(a.t)}</button>`).join('')}</div>`;
    light(); hud();
  }
  const light = () => qEl.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i === lane));
  function tell(ok, head, text) { say.hidden = false; say.className = 'say ' + (ok ? 'ok' : 'no'); say.innerHTML = `<b>${esc(head)}</b>${esc(text)}`; sayT = 5; }
  function lose() { lives--; hurt = 1; streak = 0; SND.no(); hud(); }
  function gate(e) {
    const ok = !!e.q.a[lane].ok; n++; cur = null; qEl.hidden = true;
    if (e.q.item) Store.mark(e.q.item, ok);
    if (ok) { good++; streak++; score += 100 * Math.min(5, streak); SND.ok(); hud(); }
    else { miss.push({ title: e.q.item ? e.q.item.name : e.q.title, why: e.q.item ? d.g[e.q.item.c].n + '. ' + e.q.item.note : e.q.why }); lose(); }
    tell(ok, ok ? 'Верно' : 'Неверно. Правильно: ' + e.q.a.find(a => a.ok).t, e.q.why);
    if (lives > 0 && n < TOTAL) wave();
  }
  function step(dt) {
    const v = speed() * dt; dist += v;
    x += ((lane - 1) * LANE - x) * Math.min(1, dt * 12);
    if (jump > 0 || vy > 0) { jump += vy * dt; vy -= 15 * dt; if (jump <= 0) jump = vy = 0; }
    hurt = Math.max(0, hurt - dt * 1.4);
    if (sayT > 0 && (sayT -= dt) <= 0) say.hidden = true;
    for (const c of cells) if ((c.z -= v * .8) < 1.5) c.z += 42;
    for (const e of [...ents]) {
      const was = e.z; e.z -= v;
      if (e.t === 'gate' && !e.shown && e.z < 6.5 * speed()) ask(e);
      if (was > P && e.z <= P && !e.hit) {
        e.hit = true;
        if (e.t === 'gate') gate(e);
        else if (Math.abs((e.l - 1) * LANE - x) < .75 && !(e.t === 'plaque' && jump > .45) && !hurt) { lose(); tell(false, e.t === 'clot' ? 'Тромб' : 'Бляшка', e.t === 'clot' ? 'Тромб можно только обойти.' : 'Бляшку можно перепрыгнуть.'); }
      }
    }
    ents = ents.filter(e => e.z > .9);
    if (lives <= 0 || n >= TOTAL && sayT < 2.5) finish();
  }

  // Рисование
  function ell(X, Y, a, b, c) { g.fillStyle = c; g.beginPath(); g.ellipse(X, Y, a, b, 0, 0, 7); g.fill(); }
  function rr(X, Y, w, h, r, c) { g.fillStyle = c; g.beginPath(); g.roundRect(X, Y, w, h, r); g.fill(); }
  function draw() {
    const R = Math.max(2.7, camH + .5), step = 2.2;
    g.fillStyle = '#6d0a19'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 20; i++) { // кольца стенки от ближних к дальним
      const z = 1.1 + i * step - (dist % step), k = i / 20, odd = (i + Math.floor(dist / step)) % 2;
      if (z < .7) continue;
      const r = R * F / z * 1.05;
      ell(W / 2, hy, r, r, `hsl(${354 + k * 14} ${78}% ${(odd ? 25 : 29) + k * 38}%)`);
    }
    // дорожка
    const far = 46, near = .95;
    const strip = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(sx(a, near), sy(0, near)); g.lineTo(sx(b, near), sy(0, near)); g.lineTo(sx(b, far), sy(0, far)); g.lineTo(sx(a, far), sy(0, far)); g.fill(); };
    strip(-LANE * 1.5, LANE * 1.5, '#a31a2c'); strip(-LANE / 2, LANE / 2, '#b52436');
    for (let i = 0; i < 16; i++) { const z = 1 + i * 3 - (dist % 3), z2 = z + 1.1; if (z < .95) continue;
      for (const X of [-LANE / 2, LANE / 2]) { g.fillStyle = '#ffd3dc'; g.beginPath(); g.moveTo(sx(X - .04, z), sy(0, z)); g.lineTo(sx(X + .04, z), sy(0, z)); g.lineTo(sx(X + .04, z2), sy(0, z2)); g.lineTo(sx(X - .04, z2), sy(0, z2)); g.fill(); } }
    // клетки крови у стенок
    cells.sort((a, b) => b.z - a.z);
    for (const c of cells) {
      if (Math.sin(c.a) > .1) continue; // только верхняя половина
      const s = F / c.z, X = W / 2 + Math.cos(c.a) * R * .82 * s, Y = hy + Math.sin(c.a) * R * .82 * s, r = c.r * s;
      ell(X, Y, r, r * .72, c.w ? '#fff3ee' : '#d92f3f'); ell(X, Y + r * .05, r * .5, r * .3, c.w ? '#b9a4e0' : '#a31727');
    }
    const list = ents.filter(e => e.z < 60).sort((a, b) => b.z - a.z); let drawn = false;
    for (const e of list) { if (e.z < P && !drawn) { hero(); drawn = true; } e.t === 'gate' ? gateDraw(e) : obstacle(e); }
    if (!drawn) hero();
    if (hurt > .4) { g.fillStyle = `rgba(255,255,255,${(hurt - .4) * .5})`; g.fillRect(0, 0, W, H); }
  }
  function obstacle(e) {
    const s = F / e.z, X = sx((e.l - 1) * LANE, e.z), Y = sy(0, e.z);
    ell(X, Y, .55 * s, .12 * s, '#0004');
    if (e.t === 'plaque') { ell(X, Y - .14 * s, .52 * s, .22 * s, '#e39a12'); ell(X - .12 * s, Y - .24 * s, .32 * s, .18 * s, '#ffc52e'); ell(X + .22 * s, Y - .2 * s, .18 * s, .12 * s, '#ffe08a'); }
    else {
      for (const [a, b, r] of [[0, .4, .46], [-.24, .85, .34], [.22, .95, .36], [0, 1.3, .3]]) ell(X + a * s, Y - b * s, r * s, r * s, '#3b0612');
      for (const [a, b, r] of [[-.16, .5, .16], [.16, .92, .15], [-.22, .95, .12], [0, 1.36, .13]]) ell(X + a * s, Y - b * s, r * s, r * .7 * s, '#7d1226');
      g.strokeStyle = '#f0b9a8'; g.lineWidth = Math.max(1, .035 * s); g.beginPath(); g.moveTo(X - .45 * s, Y - .3 * s); g.lineTo(X + .4 * s, Y - 1.15 * s); g.moveTo(X + .42 * s, Y - .35 * s); g.lineTo(X - .4 * s, Y - 1.05 * s); g.stroke();
    }
  }
  function wrap(t, w) { // перенос по словам, длинные слова режем
    const out = ['']; for (let word of t.split(' ')) {
      const i = out.length - 1, try1 = (out[i] + ' ' + word).trim();
      if (g.measureText(try1).width <= w) { out[i] = try1; continue; }
      if (out[i]) out.push('');
      while (g.measureText(word).width > w && word.length > 3) { let k = word.length; while (k > 2 && g.measureText(word.slice(0, k) + '-').width > w) k--; out[out.length - 1] = word.slice(0, k) + '-'; out.push(''); word = word.slice(k); }
      out[out.length - 1] = word;
    } return out;
  }
  function gateDraw(e) {
    const s = F / e.z;
    e.q.a.forEach((a, i) => {
      const X = sx((i - 1) * LANE, e.z), Y = sy(0, e.z), w = 1.16 * s, h = 1.75 * s, col = e.hit ? (a.ok ? '#0b7f77' : '#5a2a42') : '#2445d6';
      if (e.hit) g.globalAlpha = .55;
      rr(X - w / 2, Y - h, w, h, .16 * s, col); rr(X - w / 2 + .07 * s, Y - h + .08 * s, w - .14 * s, h * .66, .1 * s, '#fff8f6');
      rr(X - w * .3, Y - .42 * s, w * .6, .14 * s, .07 * s, '#ffc52e');
      const fs = .15 * s; if (fs > 4) {
        g.font = `700 ${fs}px "Golos Text",sans-serif`; g.fillStyle = '#2b0b1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
        const L = wrap(a.t, w - .22 * s).slice(0, 6), y0 = Y - h + .08 * s + h * .33; L.forEach((t, k) => g.fillText(t, X, y0 + (k - (L.length - 1) / 2) * fs * 1.12));
      }
      g.globalAlpha = 1;
    });
  }
  function hero() {
    const s = F / P * .92, X = sx(x, P), Y0 = sy(0, P), Y = Y0 - jump * s, run = jump ? .5 : Math.sin(dist * 2.6), w = .5 * s, h = .98 * s;
    ell(X, Y0, .34 * s * (1 - jump * .3), .09 * s, '#0005');
    g.save(); g.translate(X, Y); g.rotate(((lane - 1) * LANE - x) * .16);
    if (hurt && Math.sin(hurt * 40) > 0) g.globalAlpha = .45;
    g.lineCap = 'round'; g.lineWidth = .1 * s; g.strokeStyle = '#2b0b1c';
    for (const k of [-1, 1]) { const u = Math.max(0, run * k) * .14 * s; // ноги и руки
      g.beginPath(); g.moveTo(k * .12 * s, -.24 * s); g.lineTo(k * .13 * s, -.05 * s - u); g.stroke();
      g.beginPath(); g.moveTo(k * .22 * s, -.62 * s); g.lineTo(k * .36 * s, (-.46 - run * k * .12) * s); g.stroke(); }
    rr(-w / 2, -h - .18 * s, w, h, w / 2, '#fff8f6');
    g.save(); g.beginPath(); g.roundRect(-w / 2, -h - .18 * s, w, h, w / 2); g.clip();
    g.fillStyle = '#ffc52e'; g.fillRect(-w / 2, -h / 2 - .18 * s, w, h); g.fillStyle = '#2b0b1c22'; g.fillRect(w * .22, -h - .2 * s, w, h * 1.1);
    g.fillStyle = '#2445d6'; g.fillRect(-w / 2, -h + .1 * s, w, .11 * s); g.restore(); // повязка
    rr(-w * .32, -h - .02 * s + .32 * s, w * .12, h * .4, w * .06, '#ffffffb0');
    g.fillStyle = '#2445d6'; const f = Math.sin(dist * 3) * .05 * s; g.beginPath(); g.moveTo(0, -h + .13 * s); g.lineTo(.2 * s, -h + .34 * s + f); g.lineTo(.08 * s, -h + .38 * s - f); g.lineTo(-.02 * s, -h + .16 * s); g.fill(); // хвост повязки
    g.restore();
  }

  function loop(t) { const dt = Math.min(.05, (t - last) / 1000); last = t; if (!paused && !over) { step(dt); if (!over) draw(); } if (!over) raf = requestAnimationFrame(loop); }
  function pause(p) { if (over) return; paused = p; cover.hidden = !p; if (p) { $('h2', cover).textContent = 'Пауза'; $('#go').textContent = 'Продолжить'; } }
  const move = k => { if (paused) return; const l = Math.max(0, Math.min(2, lane + k)); if (l !== lane) { lane = l; light(); } };
  const hop = () => { if (!paused && !jump && !vy) { vy = 6.2; jump = .01; } };
  const key = e => {
    if (e.key === 'ArrowLeft' || e.code === 'KeyA') move(-1); else if (e.key === 'ArrowRight' || e.code === 'KeyD') move(1);
    else if (e.key === 'ArrowUp' || e.code === 'KeyW' || e.key === ' ' && !e.target.closest?.('button')) hop(); else if (e.key === 'Escape') pause(!paused); else return;
    e.preventDefault();
  };
  const hide = () => document.hidden && pause(true);
  let px, py, down = false;
  cv.onpointerdown = e => { px = e.clientX; py = e.clientY; down = true; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!down) return; const dx = e.clientX - px, dy = e.clientY - py; if (Math.abs(dx) > 28) { down = false; move(Math.sign(dx)); } else if (dy < -28) { down = false; hop(); } };
  cv.onpointerup = e => { if (down) { down = false; const r = cv.getBoundingClientRect(), k = (e.clientX - r.x) / r.width; if (k < .4) move(-1); else if (k > .6) move(1); else hop(); } };
  qEl.onclick = e => { const b = e.target.closest('button'); if (b && !paused) { lane = +b.dataset.l; light(); b.blur(); } };
  $('#go').onclick = () => { if (!ents.length && !n) wave(true); pause(false); $('#go').blur(); };
  $('#leave').onclick = () => route(); $('#pause').onclick = () => pause(!paused);
  addEventListener('keydown', key); document.addEventListener('visibilitychange', hide);
  const ro = new ResizeObserver(size); ro.observe(cv);
  function stop() { over = true; cancelAnimationFrame(raf); ro.disconnect(); removeEventListener('keydown', key); document.removeEventListener('visibilitychange', hide); }
  function finish() { stop(); results(d, { game: 'run', score, title: lives > 0 ? 'Капсула дошла до цели' : 'Жизни закончились', again: () => startRunner(d), miss, text: `Верных ответов: ${good} из ${n}.` }); }
  stopGame = stop; hud(); size(); raf = requestAnimationFrame(t => { last = t; loop(t); }); scrollTo(0, 0);
}
