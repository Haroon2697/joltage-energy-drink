let ctx;
// short synthesised cue per flavour; only plays after the visitor turns sound on
export function chime(freq) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  const t = ctx.currentTime;
  [1, 1.5, 2].forEach((m, i) => {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = i ? 'sine' : 'triangle';
    o.frequency.setValueAtTime(freq * m * 0.5, t);
    o.frequency.exponentialRampToValueAtTime(freq * m, t + 0.14);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.09 / (i + 1), t + 0.03 + i * 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + 0.75);
  });
}
