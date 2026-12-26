// Правила игры без DOM: их можно менять и проверять отдельно от интерфейса.
export const RULES = {
  lives: 3,
  queueMax: 6,
  urgentSeconds: 16,
  speedWindow: 10, // за сколько секунд сгорает бонус за скорость
};

export const MODES = {
  shift: { time: 90, arrive: [8, 4.5] },
  hard: { time: 120, arrive: [7, 3.5] },
  train: { time: null },
  mistakes: { time: null, once: true },
};

export function shuffle(list, rng = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export class Shift {
  constructor(mode, cases, rng = Math.random) {
    if (!cases.length) throw new Error('Нет пациентов для этого режима');
    Object.assign(this, {
      mode, rng, pool: cases, cfg: MODES[mode], timed: MODES[mode].time !== null,
      time: MODES[mode].time, score: 0, combo: 0, bestCombo: 0, lives: RULES.lives,
      queue: [], current: null, phase: 'play', log: [], lost: 0, over: null,
      deck: shuffle(cases, rng), sinceArrival: 0, elapsed: 0, patience: null, last: null,
    });
    this.total = cases.length;
    if (this.timed) { this.arrive(); this.arrive(); }
    this.call();
  }

  draw() {
    if (!this.deck.length) {
      if (this.cfg.once) return null;
      const busy = new Set([this.current, ...this.queue].map((c) => c?.id));
      const fresh = this.pool.filter((c) => !busy.has(c.id));
      this.deck = shuffle(fresh.length ? fresh : this.pool, this.rng);
    }
    return this.deck.pop();
  }

  arrive() {
    const c = this.draw();
    if (!c) return;
    if (!c.urgent) return void this.queue.push(c);
    // Срочные встают перед несрочными, но после уже ждущих срочных.
    const at = this.queue.findIndex((q) => !q.urgent);
    this.queue.splice(at < 0 ? this.queue.length : at, 0, c);
  }

  call() {
    if (!this.queue.length) this.arrive();
    this.current = this.queue.shift() ?? null;
    if (!this.current) return this.finish('done');
    this.elapsed = 0;
    this.patience = this.timed && this.current.urgent ? RULES.urgentSeconds : null;
    this.phase = 'play';
  }

  get load() { return this.queue.length / RULES.queueMax; }

  tick(dt) {
    if (this.phase !== 'play') return null;
    this.elapsed += dt;
    if (!this.timed) return null;
    this.time = Math.max(0, this.time - dt);
    if (this.time === 0) { this.finish('time'); return 'over'; }

    if (this.patience !== null) {
      this.patience = Math.max(0, this.patience - dt);
      if (this.patience === 0) { this.answer(null); return 'expired'; }
    }

    this.sinceArrival += dt;
    const [slow, fast] = this.cfg.arrive;
    const every = fast + (slow - fast) * (this.time / this.cfg.time);
    if (this.sinceArrival >= every) {
      this.sinceArrival = 0;
      if (this.queue.length < RULES.queueMax) { this.arrive(); return 'arrived'; }
      this.lost++;
      this.lives--;
      if (this.lives <= 0) { this.finish('lives'); return 'over'; }
      return 'left';
    }
    return null;
  }

  // dept === null — время срочного пациента вышло
  answer(dept) {
    if (this.phase !== 'play') return null;
    const c = this.current;
    const ok = dept === c.dept;
    const sec = Math.round(this.elapsed * 1000) / 1000; // с той же точностью счёт проверяет сервер
    let points = 0;
    if (ok) {
      this.combo++;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      if (this.timed) {
        const speed = 50 * Math.max(0, 1 - sec / RULES.speedWindow);
        const mult = 1 + 0.1 * Math.min(this.combo - 1, 10);
        points = Math.round((100 + speed) * mult);
        this.score += points;
      }
    } else {
      this.combo = 0;
      if (this.timed) this.lives--;
    }
    this.last = { case: c, dept, ok, points, sec };
    this.log.push(this.last);
    this.phase = 'review';
    return this.last;
  }

  next() {
    if (this.phase !== 'review') return;
    if (this.timed && this.lives <= 0) return this.finish('lives');
    this.call();
  }

  finish(reason) { this.phase = 'over'; this.over = reason; }
}
