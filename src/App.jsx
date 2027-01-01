import { useEffect, useRef, useState, useCallback } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { FLAVOURS, BRAND } from './flavours.js';
import { chime } from './sound.js';
import { Inside, Finder, Pack, Footer, Magnetic, CanThumb } from './sections.jsx';

gsap.registerPlugin(ScrollTrigger);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const load = () => { try { const v = JSON.parse(localStorage.getItem('jolt-pack')); return Array.isArray(v) ? v.filter((n) => FLAVOURS[n]).slice(0, 12) : []; } catch { return []; } };

export default function App() {
  const [active, setActive] = useState(0);
  const [sound, setSound] = useState(false);
  const [pack, setPack] = useState(load);
  const [loading, setLoading] = useState(() => !reduced());
  const [noGl, setNoGl] = useState(false);
  const canvas = useRef(null), scene = useRef(null), lenis = useRef(null), soundRef = useRef(false), activeRef = useRef(0);
  const still = useRef(reduced()).current;

  const pick = useCallback((i) => {
    if (i === activeRef.current) return;
    activeRef.current = i; setActive(i);
    scene.current?.setFlavour(i);
    if (soundRef.current) chime(FLAVOURS[i].note);
    if (i === 0 && !reduced()) gsap.fromTo('#flash', { opacity: 0.22 }, { opacity: 0, duration: 0.6, ease: 'power2.out' });
  }, []);

  const go = useCallback((target) => {
    const el = typeof target === 'string' ? document.querySelector(target) : target;
    const y = typeof el === 'number' ? el : el.getBoundingClientRect().top + scrollY;
    if (lenis.current) lenis.current.scrollTo(y, { duration: 1.2 }); else window.scrollTo(0, y);
  }, []);

  // the flavour ride is scroll-driven, so choosing a flavour there means scrolling to its stretch
  const rideTo = useCallback((i) => {
    const r = document.getElementById('flavours');
    const top = r.getBoundingClientRect().top + scrollY;
    go(top + ((r.offsetHeight - innerHeight) * (i + 0.5)) / FLAVOURS.length);
    pick(i);
  }, [go, pick]);

  useEffect(() => { document.documentElement.style.setProperty('--accent', FLAVOURS[active].color); }, [active]);
  useEffect(() => { try { localStorage.setItem('jolt-pack', JSON.stringify(pack)); } catch { /* storage blocked */ } }, [pack]);

  useEffect(() => {
    let dead = false, tick;
    const start = async () => {
      let createScene;
      try { ({ createScene } = await import('./scene.js')); } catch { setNoGl(true); setLoading(false); return; }
      if (dead) return;
      try { scene.current = createScene(canvas.current, { still }); } catch { setNoGl(true); setLoading(false); return; }
      scene.current.setFlavour(activeRef.current, true);
      place();
      requestAnimationFrame(() => setLoading(false));
    };
    Promise.race([document.fonts.load('900 100px "Big Shoulders Display"'), new Promise((r) => setTimeout(r, 1500))]).then(start, start);

    // where the can sits in each section
    const place = () => {
      const s = scene.current; if (!s) return;
      const narrow = innerWidth < 900, mid = innerHeight * 0.5;
      const at = (id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.top < mid && r.bottom > mid; };
      let t = narrow ? { x: 0, y: 0.1, s: 0.72, explode: 0 } : { x: 0.09, y: -0.005, s: 0.98, explode: 0 };
      if (at('flavours')) t = narrow ? { x: 0, y: 0.045, s: 0.64, explode: 0 } : { x: 0.03, y: 0.01, s: 0.96, explode: 0 };
      if (at('inside')) t = narrow ? { x: -0.23, y: -0.06, s: 0.56, explode: 1 } : { x: 0, y: -0.05, s: 0.72, explode: 1 };
      if (at('finder')) t = narrow ? { x: 0, y: 0.17, s: 0.44, explode: 0 } : { x: 0.24, y: 0, s: 0.8, explode: 0 };
      s.setLayout(t);
      s.setVisible(document.getElementById('pack').getBoundingClientRect().top > innerHeight * 0.55);
      let last = 0;
      document.querySelectorAll('[data-layer]').forEach((el) => {
        let y = s.project(Number(el.dataset.layer));
        if (narrow) y = Math.max(y, last + 104); // keep stacked labels from colliding on phones
        last = y; el.style.top = `${y}px`;
      });
      const pr = document.getElementById('pack').getBoundingClientRect();
      document.querySelector('.nav').classList.toggle('light', pr.top < 50 && pr.bottom > 50);
    };
    tick = setInterval(place, 120);

    let raf;
    if (!still) {
      lenis.current = new Lenis({ lerp: 0.16 });
      lenis.current.on('scroll', ScrollTrigger.update);
      const loop = (t) => { lenis.current?.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    }

    const ctx = gsap.context(() => {
      ScrollTrigger.create({ trigger: '#flavours', start: 'top 50%', end: 'bottom bottom', onUpdate: () => {
        const r = document.getElementById('flavours').getBoundingClientRect();
        const p = Math.min(0.999, Math.max(0, -r.top / (r.height - innerHeight)));
        pick(Math.floor(p * FLAVOURS.length));
        gsap.set('#ride-bar', { scaleX: p });
      } });
      if (still) return;
      gsap.utils.toArray('[data-rise]').forEach((el) => gsap.from(el, { y: 70, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 92%' } }));
      gsap.utils.toArray('[data-slide]').forEach((el) => gsap.fromTo(el, { xPercent: Number(el.dataset.slide) > 0 ? -25 : 0 }, { xPercent: Number(el.dataset.slide) > 0 ? 0 : -25, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } }));
    });

    const interactive = (e) => e.target.closest?.('button,a,input,[data-nodrag]');
    const move = (e) => scene.current?.move(e.clientX, e.clientY);
    const down = (e) => { if (!interactive(e)) scene.current?.down(e.clientX, e.clientY); };
    const up = (e) => { scene.current?.up(); if (e.pointerType !== 'mouse') scene.current?.leave(); };
    const leave = () => scene.current?.leave();
    addEventListener('pointermove', move, { passive: true }); addEventListener('pointerdown', down); addEventListener('pointerup', up); addEventListener('pointercancel', leave);
    document.addEventListener('pointerleave', leave);
    return () => {
      dead = true; clearInterval(tick); cancelAnimationFrame(raf); ctx.revert(); lenis.current?.destroy(); lenis.current = null; scene.current?.dispose();
      removeEventListener('pointermove', move); removeEventListener('pointerdown', down); removeEventListener('pointerup', up); removeEventListener('pointercancel', leave);
      document.removeEventListener('pointerleave', leave);
    };
  }, [pick, still]);

  const add = useCallback((i) => setPack((p) => (p.length < 12 ? [...p, i] : p)), []);
  const f = FLAVOURS[active];

  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      {loading && (
        <div className="loader" role="status">
          <div className="display text-6xl">{BRAND}</div>
          <div className="loader-bar"><i /></div>
          <button className="btn-line" onClick={() => setLoading(false)}>Skip intro</button>
        </div>
      )}
      <div id="flash" aria-hidden="true" />

      <header className="nav">
        <button className="display text-3xl" onClick={() => go(0)}>{BRAND}</button>
        <nav className="hidden md:flex gap-8" aria-label="Sections">
          <button className="link" onClick={() => go('#flavours')}>Flavours</button>
          <button className="link" onClick={() => go('#inside')}>What's inside</button>
          <button className="link" onClick={() => go('#finder')}>Find yours</button>
        </nav>
        <div className="flex gap-2 items-center">
          <button className="btn-line" aria-pressed={sound} onClick={() => { const v = !sound; soundRef.current = v; setSound(v); if (v) chime(f.note); }}>
            <span className={`eq ${sound ? 'on' : ''}`} aria-hidden="true"><i /><i /><i /></span><span className="sr-only sm:not-sr-only">Sound {sound ? 'on' : 'off'}</span>
          </button>
          <button className="btn-line" onClick={() => go('#pack')}>Pack <b key={pack.length} className="pop">{pack.length}</b></button>
        </div>
      </header>

      <canvas ref={canvas} className="stage" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      {noGl && <div className="fallback"><CanThumb i={active} className="w-44 h-80" /></div>}

      <main id="main">
        <section id="top" className="hero">
          <div className="max-w-md" data-nodrag>
            <h1 className="display text-[clamp(52px,8vw,104px)] leading-[0.9]">Five charges.<br />Pick yours.</h1>
            <p className="mt-4 mb-6 text-mute max-w-xs">Ice-cold cans, five flavours, and each one reacts differently when you touch it.</p>
            <Magnetic onClick={() => go('#pack')}>Build your 12-pack</Magnetic>
          </div>
          <div className="scroll-cue mono" aria-hidden="true">Scroll to switch flavour<i /></div>
        </section>

        <section id="flavours" className="ride" aria-label="Flavours">
          <div className="ride-sticky">
            <div className="ride-title">
              <p className="mono text-accent">{f.world} world, {active + 1} of {FLAVOURS.length}</p>
              <h2 key={f.id} className="display swap text-[clamp(56px,9vw,136px)] leading-[0.86]">{f.name.split(' ')[0]}<br /><span className="text-accent">{f.name.split(' ')[1]}</span></h2>
            </div>
            <div className="ride-info" key={f.id}>
              <p className="swap font-semibold text-xl">{f.taste}</p>
              <p className="swap text-mute mt-2 hidden sm:block">{f.line}</p>
              <p className="swap mt-3 hint">{still ? 'Motion is reduced on your device, so the can stays still.' : f.hint}</p>
              <p className="mono text-mute mt-3">Caffeine [YOUR MG] per can</p>
              <button className="btn-solid mt-4" disabled={pack.length >= 12} onClick={() => add(active)}>{pack.length >= 12 ? 'Pack is full' : 'Add to pack'}</button>
            </div>
            <div className="pills" role="group" aria-label="Choose a flavour">
              <span className="glide" style={{ left: `calc(${active} * 20% + 4px)` }} aria-hidden="true" />
              {FLAVOURS.map((x, i) => (
                <button key={x.id} aria-pressed={i === active} onClick={() => rideTo(i)}>
                  <span className="dot" style={{ background: x.color }} /><span>{x.name.split(' ')[1]}</span>
                </button>
              ))}
            </div>
            <div className="ride-progress" aria-hidden="true"><i id="ride-bar" /></div>
          </div>
        </section>

        <Marquee />
        <Inside f={f} />
        <Finder onResult={pick} onAdd={add} full={pack.length >= 12} />
        <Pack pack={pack} setPack={setPack} add={add} />
      </main>
      <Footer go={go} rideTo={rideTo} />
    </>
  );
}

function Marquee() {
  return (
    <div className="marquee-wrap" aria-hidden="true">
      {[1, -1].map((dir) => (
        <div key={dir} className={`display marquee ${dir > 0 ? 'fill' : 'outline'}`} data-slide={dir}>
          {[0, 1].map((n) => FLAVOURS.map((f) => <span key={n + f.id}>{f.name}<i style={{ background: f.color }} /></span>))}
        </div>
      ))}
    </div>
  );
}
