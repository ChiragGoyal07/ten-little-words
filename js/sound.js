/* tiny synthesised sounds. no audio files, and nothing plays before she taps something. */

let ac = null;
let master = null;
let noiseBuf = null;
let on = true;

function ctx() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.9;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}

function envelope(g, t, attack, peak, decay) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(freq, { type = 'sine', dur = 0.12, vol = 0.06, attack = 0.005, slideTo, delay = 0 } = {}) {
  const c = on && ctx();
  if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  envelope(g, t, attack, vol, dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + attack + dur + 0.05);
}

function noise({ dur = 0.25, vol = 0.05, type = 'bandpass', from = 2500, to = 800, q = 1.2, delay = 0 } = {}) {
  const c = on && ctx();
  if (!c) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + delay;
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = type;
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  envelope(g, t, 0.004, vol, dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.05);
}

// a pentatonic run, so a row of hearts always sounds like a little tune
const RUN = [1046.5, 1174.7, 1318.5, 1568, 1760];

export const sound = {
  get on() { return on; },
  set on(v) { on = !!v; },
  unlock() { if (on) ctx(); },
  // acrylic bead clicking onto the string
  tap(n = 0) {
    noise({ dur: 0.035, vol: 0.05, type: 'bandpass', from: 3200 + n * 140, to: 2600, q: 2.2 });
    tone(2100 + n * 110, { dur: 0.02, vol: 0.012, type: 'triangle' });
  },
  del() { noise({ dur: 0.05, vol: 0.04, type: 'bandpass', from: 1500, to: 900, q: 2 }); },
  bead(status, i) {
    if (status === 'correct') tone(RUN[i], { dur: 0.22, vol: 0.045 });
    else if (status === 'present') tone(RUN[i] / 2, { dur: 0.16, vol: 0.04, type: 'triangle' });
    else noise({ dur: 0.05, vol: 0.045, type: 'bandpass', from: 1900, to: 1300, q: 3 });
  },
  nope() { tone(240, { dur: 0.12, vol: 0.05, type: 'triangle', slideTo: 170 }); },
  win() { [0, 0.08, 0.16, 0.28].forEach((d, i) => tone([1318.5, 1568, 2093, 2637][i], { dur: 0.4, vol: 0.03, delay: d })); },
  lose() {
    tone(392, { dur: 0.3, vol: 0.035, slideTo: 349 });
    tone(330, { dur: 0.45, vol: 0.03, delay: 0.2, slideTo: 262 });
  },
  soft() { tone(700, { dur: 0.16, vol: 0.035 }); },
  swish() { noise({ dur: 0.38, vol: 0.035, from: 500, to: 3200, q: 0.7 }); },
};
