import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { FLAVOURS, BRAND } from './flavours.js';
import { thumbs } from './thumbs.js';

const fine = () => matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Magnetic({ children, onClick }) {
  const b = useRef(null), t = useRef(null);
  const move = (e) => {
    if (!fine()) return;
    const r = b.current.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    gsap.to(b.current, { x: x * 0.3, y: y * 0.3, duration: 0.3 }); gsap.to(t.current, { x: x * 0.2, y: y * 0.2, duration: 0.3 });
  };
  const leave = () => gsap.to([b.current, t.current], { x: 0, y: 0, duration: 0.6, ease: 'elastic.out(1,0.5)' });
  return <span className="inline-block p-3 -m-3" onPointerMove={move} onPointerLeave={leave}><button ref={b} className="btn-solid btn-big" onClick={onClick}><span ref={t} className="inline-block">{children}</span></button></span>;
}

export function CanThumb({ i, className = '' }) {
  const [url, setUrl] = useState(thumbs[i]);
  useEffect(() => { const set = () => setUrl(thumbs[i]); set(); addEventListener('jolt-thumbs', set); return () => removeEventListener('jolt-thumbs', set); }, [i]);
  return url ? <img className={`can ${className}`} src={url} alt="" draggable="false" /> : <span className={`can ${className}`} style={{ background: FLAVOURS[i].color }} />;
}

const LAYERS = [
  { y: 2.75, side: 'left', name: 'Caffeine', text: 'Source: [YOUR SOURCE]', val: '[YOUR MG]' },
  { y: 1.95, side: 'right', name: 'B vitamins', text: 'Which ones: [YOUR LIST]', val: '[YOUR AMOUNT]' },
  { y: 0, side: 'left', name: 'Flavour', text: null, val: '' },
  { y: -1.95, side: 'right', name: 'Sugar', text: 'Sweetener: [YOUR SWEETENER]', val: '[YOUR GRAMS]' },
  { y: -2.75, side: 'left', name: 'Can size', text: 'Sparkling water base', val: '[YOUR ML]' },
];

export function Inside({ f }) {
  return (
    <section id="inside" className="inside">
      <div className="inside-sticky">
        <h2 className="display inside-title">What's inside</h2>
        {LAYERS.map((l) => (
          <div key={l.name} data-layer={l.y} className={`callout ${l.side}`}>
            <div className="callout-body">
              <h3 className="display text-2xl md:text-4xl">{l.name}</h3>
              <p className="text-mute text-sm">{l.text ?? f.taste}</p>
              <p className="mono text-accent">{l.val || f.name}</p>
            </div>
            <i aria-hidden="true" />
          </div>
        ))}
      </div>
    </section>
  );
}

const QUESTIONS = [
  { q: 'What are you about to do?', a: [['Train hard', [2, 0, 1, 0, 0]], ['Study late', [0, 1, 0, 2, 0]], ['Game all night', [1, 0, 0, 2, 0]], ['Be outside', [0, 0, 1, 0, 2]]] },
  { q: 'Pick a temperature.', a: [['Ice cold', [0, 2, 0, 0, 1]], ['Blazing', [0, 0, 2, 0, 0]], ['Electric', [2, 0, 0, 0, 0]], ['After dark', [0, 0, 0, 2, 0]]] },
  { q: 'And your taste?', a: [['Sour', [2, 0, 0, 0, 0]], ['Fresh', [0, 2, 0, 0, 1]], ['Spicy', [0, 0, 2, 0, 0]], ['Sweet', [0, 0, 0, 1, 2]]] },
];

export function Finder({ onResult, onAdd, full }) {
  const [answers, setAnswers] = useState([]);
  const step = answers.length;
  const result = useMemo(() => {
    if (step < 3) return null;
    const total = FLAVOURS.map((_, i) => answers.reduce((s, w, q) => s + w[i] * (1 + q * 0.01), 0));
    return total.indexOf(Math.max(...total));
  }, [answers, step]);
  useEffect(() => { if (result !== null) onResult(result); }, [result, onResult]);
  return (
    <section id="finder" className="finder">
      <div className="finder-box" data-nodrag>
        <h2 className="display text-[clamp(48px,7vw,96px)] leading-[0.9]" data-rise>Find yours</h2>
        <div className="steps" role="progressbar" aria-label="Quiz progress" aria-valuemin={0} aria-valuemax={3} aria-valuenow={step}>{[0, 1, 2].map((n) => <i key={n} className={n < step ? 'on' : ''} />)}</div>
        <div aria-live="polite">
          {result === null ? (
            <div key={step} className="swap">
              <p className="text-xl font-semibold mb-4">{QUESTIONS[step].q}</p>
              <div className="grid grid-cols-2 gap-2">
                {QUESTIONS[step].a.map(([label, w]) => <button key={label} className="choice" onClick={() => setAnswers([...answers, w])}>{label}</button>)}
              </div>
            </div>
          ) : (
            <div className="swap">
              <p className="mono text-mute">Your charge is</p>
              <p className="display text-6xl text-accent leading-none my-2">{FLAVOURS[result].name}</p>
              <p className="text-mute mb-5">{FLAVOURS[result].line}</p>
              <div className="flex gap-2 flex-wrap">
                <button className="btn-solid" disabled={full} onClick={() => onAdd(result)}>{full ? 'Pack is full' : 'Add to pack'}</button>
                <button className="btn-line" onClick={() => setAnswers([])}>Start again</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export function Pack({ pack, setPack, add }) {
  const tray = useRef(null), ghost = useRef(null), drag = useRef(null);
  const [dragging, setDragging] = useState(null);
  const [save, setSave] = useState('idle');
  useEffect(() => setSave('idle'), [pack]);
  const counts = FLAVOURS.map((_, i) => pack.filter((n) => n === i).length);

  const start = (e, i) => {
    if (e.button !== 0 || e.pointerType === 'touch') return; // touch adds with a tap
    drag.current = { i, x: e.clientX, y: e.clientY, lx: e.clientX, tilt: 0, moved: false };
    const move = (ev) => {
      const d = drag.current;
      if (!d.moved && Math.hypot(ev.clientX - d.x, ev.clientY - d.y) < 6) return;
      if (!d.moved) { d.moved = true; setDragging(i); }
      d.tilt = d.tilt * 0.7 + Math.max(-14, Math.min(14, (ev.clientX - d.lx) * 1.4)) * 0.3; d.lx = ev.clientX;
      requestAnimationFrame(() => ghost.current && (ghost.current.style.transform = `translate(${ev.clientX - 40}px, ${ev.clientY - 70}px) rotate(${d.tilt}deg)`));
    };
    const end = (ev) => {
      removeEventListener('pointermove', move); removeEventListener('pointerup', end);
      const r = tray.current.getBoundingClientRect();
      if (drag.current.moved && ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom) add(i);
      setDragging(null); setTimeout(() => (drag.current = null), 0);
    };
    addEventListener('pointermove', move); addEventListener('pointerup', end);
  };

  const doSave = () => { setSave('busy'); setTimeout(() => setSave('done'), 900); };

  return (
    <section id="pack" className="pack" data-nodrag>
      <div className="wrap">
        <h2 className="display text-[clamp(48px,8vw,112px)] leading-[0.9]" data-rise>Build your 12</h2>
        <p className="text-mute mt-3 mb-10">Tap a can to add it, or drag it into the tray. Tap a can in the tray to take it out.</p>
        <div className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="shelf">
            {FLAVOURS.map((f, i) => (
              <button key={f.id} className="shelf-item" disabled={pack.length >= 12} onPointerDown={(e) => start(e, i)} onClick={() => { if (!drag.current?.moved) add(i); }} aria-label={`Add ${f.name}, ${counts[i]} in pack`}>
                <CanThumb i={i} className="w-full" />
                <span className="font-semibold text-sm">{f.name}</span>
                <span className="mono text-mute">{counts[i]} in pack</span>
              </button>
            ))}
          </div>
          <div>
            <div ref={tray} className={`tray ${dragging !== null ? 'ready' : ''}`}>
              {Array.from({ length: 12 }, (_, s) => (pack[s] === undefined
                ? <span key={s} className="slot" />
                : <button key={s + '-' + pack[s]} className="slot filled" aria-label={`Remove ${FLAVOURS[pack[s]].name}`} onClick={() => setPack((p) => p.filter((_, k) => k !== s))}><CanThumb i={pack[s]} className="h-full pop" /></button>))}
            </div>
            <div className="mix" role="img" aria-label={`${pack.length} of 12 cans chosen`}>
              {counts.map((c, i) => <i key={i} style={{ width: `${(c / 12) * 100}%`, background: FLAVOURS[i].color }} />)}
            </div>
            <div className="flex justify-between items-center mt-2 mono text-mute"><span>{pack.length} of 12</span><span>Price [YOUR PRICE]</span></div>
            <div className="flex flex-wrap gap-3 mt-6">
              <button className={`save ${save}`} disabled={!pack.length || save === 'busy'} onClick={doSave}>
                <span>{save === 'busy' ? 'Saving' : save === 'done' ? 'Saved on this device' : 'Save my pack'}</span>
              </button>
              <button className="btn-line" disabled={pack.length >= 12} onClick={() => setPack((p) => [...p, ...Array.from({ length: 12 - p.length }, (_, k) => (p.length + k) % 5)])}>Fill with a mix</button>
              <HoldButton disabled={!pack.length} onDone={() => setPack([])}>Hold to empty</HoldButton>
            </div>
            <p className="text-mute text-sm mt-3" aria-live="polite">{save === 'done' ? 'Your pack is kept in this browser. No order was placed and nothing was charged.' : 'Ordering is not connected yet.'}</p>
          </div>
        </div>
      </div>
      {dragging !== null && <div ref={ghost} className="ghost"><CanThumb i={dragging} className="w-20" /></div>}
    </section>
  );
}

function HoldButton({ children, onDone, disabled }) {
  const timer = useRef(0);
  const [on, setOn] = useState(false);
  const begin = () => { if (disabled || timer.current) return; setOn(true); timer.current = setTimeout(() => { timer.current = 0; setOn(false); onDone(); }, 1200); };
  const cancel = () => { clearTimeout(timer.current); timer.current = 0; setOn(false); };
  const key = (e) => e.key === ' ' || e.key === 'Enter';
  return (
    <button className={`btn-line hold ${on ? 'on' : ''}`} disabled={disabled} onPointerDown={begin} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onBlur={cancel}
      onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) begin(); } }} onKeyUp={(e) => { if (key(e)) cancel(); }} onContextMenu={(e) => e.preventDefault()}>
      <i aria-hidden="true" /><span>{children}</span>
    </button>
  );
}

// footer wordmark made of dots that break apart under the cursor
function DustWord() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d');
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let dots = [], raf = 0, seen = false, m = { x: -999, y: -999 };
    const build = () => {
      const w = c.clientWidth, h = c.clientHeight; c.width = w; c.height = h;
      const o = document.createElement('canvas'); o.width = w; o.height = h;
      const og = o.getContext('2d'); og.font = `900 ${h}px "Big Shoulders Display", Impact, sans-serif`; og.textAlign = 'center'; og.textBaseline = 'middle'; og.fillText(BRAND, w / 2, h * 0.54, w);
      const d = og.getImageData(0, 0, w, h).data, step = w < 700 ? 4 : 6; dots = [];
      for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) if (d[(y * w + x) * 4 + 3] > 128) dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, s: step * 0.62 });
      draw();
    };
    const draw = () => {
      g.clearRect(0, 0, c.width, c.height);
      g.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--accent') || '#C6F432';
      for (const p of dots) {
        const dx = p.x - m.x, dy = p.y - m.y, r = Math.hypot(dx, dy);
        if (r < 80 && !still) { p.vx += (dx / (r || 1)) * (80 - r) * 0.06; p.vy += (dy / (r || 1)) * (80 - r) * 0.06; }
        p.vx = (p.vx + (p.hx - p.x) * 0.04) * 0.86; p.vy = (p.vy + (p.hy - p.y) * 0.04) * 0.86; p.x += p.vx; p.y += p.vy;
        g.fillRect(p.x, p.y, p.s, p.s);
      }
    };
    const loop = () => { if (seen) draw(); raf = requestAnimationFrame(loop); };
    const move = (e) => { const r = c.getBoundingClientRect(); m = { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const leave = () => (m = { x: -999, y: -999 });
    const io = new IntersectionObserver(([e]) => (seen = e.isIntersecting)); io.observe(c);
    c.addEventListener('pointermove', move); c.addEventListener('pointerleave', leave); c.addEventListener('pointerup', leave); addEventListener('resize', build);
    document.fonts.ready.then(build); loop();
    return () => { cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', build); };
  }, []);
  return <canvas ref={ref} className="dustword" role="img" aria-label={BRAND} />;
}

export function Footer({ go, rideTo }) {
  return (
    <footer className="footer" data-nodrag>
      <div className="wrap">
        <DustWord />
        <ul className="list">
          {FLAVOURS.map((f, i) => (
            <li key={f.id}><button onClick={() => rideTo(i)}><span className="dot" style={{ background: f.color }} /><span className="display text-3xl">{f.name}</span><span className="text-mute">{f.taste}</span></button></li>
          ))}
        </ul>
        <div className="flex flex-wrap justify-between gap-4 mt-8 text-sm text-mute">
          <p>Concept site. Energy drinks contain caffeine. [YOUR HEALTH WARNING AND LEGAL TEXT]</p>
          <button className="link" onClick={() => go(0)}>Back to top</button>
        </div>
      </div>
    </footer>
  );
}
