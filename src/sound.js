import { store } from './store.js';
let ctx;
const SONGS = {
  tap: [[520, 0, .04]],
  ok: [[523, 0, .08], [659, .07, .08], [880, .14, .16]],
  bad: [[220, 0, .14], [155, .12, .26]],
  arrive: [[392, 0, .05]],
  alarm: [[880, 0, .07], [660, .1, .07]],
  start: [[262, 0, .1], [392, .1, .1], [523, .2, .22]],
  end: [[523, 0, .12], [440, .13, .12], [349, .26, .3]],
};
export function play(name) {
  if (!store.sound) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') ctx.resume();
    for (const [f, at, len] of SONGS[name]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
      o.type = 'square';
      o.frequency.value = f;
      g.gain.setValueAtTime(.045, t);
      g.gain.exponentialRampToValueAtTime(.0005, t + len);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len);
    }
  } catch { /* звук необязателен */ }
}
