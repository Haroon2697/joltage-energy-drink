import * as THREE from 'three';
import { FLAVOURS } from './flavours.js';
import { cv, tex, drawLabel, labelMaps, dropletNormal, frostCanvas, glowTexture } from './textures.js';
import { environment } from './pbr.js';
import { makeSet, FLOOR, PLINTH } from './set.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { makeSets } from './ingredients.js';

const R = 0.95, LH = 1.38; // can radius, half label height
export const thumbs = [];

// vignette with warm highlights and cool, controlled shadows
const Grade = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 vUv; void main(){ vec3 c = texture2D(tDiffuse, vUv).rgb; float l = dot(c, vec3(0.299,0.587,0.114)); c *= mix(vec3(0.95,0.98,1.06), vec3(1.04,1.0,0.95), smoothstep(0.1,0.8,l)); vec2 q = vUv - 0.5; c *= 1.0 - smoothstep(0.25, 0.85, length(q*vec2(1.05,1.0))) * 0.55; c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898,78.233)))*43758.5453) - 0.5) / 255.0; gl_FragColor = vec4(c,1.0); }',
};

const lathe = (pts, mat) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 128, -Math.PI, Math.PI * 2); return new THREE.Mesh(g, mat); };

function buildCan(labelMat, alu) {
  const parts = {};
  // body wall with printed label (uv.y follows height)
  const body = lathe([[R, -LH], [R, -LH / 2], [R, 0], [R, LH / 2], [R, LH]], labelMat);
  const p = body.geometry.attributes.position, uv = body.geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) + LH) / (2 * LH));
  parts.body = body;
  parts.shoulder = lathe([[R, LH], [0.945, 1.44], [0.915, 1.52], [0.86, 1.6], [0.805, 1.665], [0.785, 1.7]], alu);
  const lid = new THREE.Group();
  lid.add(lathe([[0.785, 1.7], [0.805, 1.73], [0.825, 1.765], [0.812, 1.792], [0.785, 1.788], [0.765, 1.755], [0.75, 1.69], [0.72, 1.675], [0.66, 1.695], [0.4, 1.705], [0.001, 1.705]].slice().reverse(), alu));
  const tab = new THREE.Shape(); tab.absellipse(0, 0, 0.17, 0.29, 0, Math.PI * 2);
  const hole = new THREE.Path(); hole.absellipse(0, -0.11, 0.095, 0.11, 0, Math.PI * 2, true); tab.holes.push(hole);
  const tm = new THREE.Mesh(new THREE.ExtrudeGeometry(tab, { depth: 0.022, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 40 }), alu);
  tm.rotation.x = -Math.PI / 2; tm.position.set(0, 1.725, 0.12); lid.add(tm);
  const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.055, 20, 10, 0, 7, 0, 1.6), alu); rivet.position.set(0, 1.735, -0.03); lid.add(rivet);
  parts.lid = lid;
  parts.chime = lathe([[0.77, -1.72], [0.835, -1.68], [0.905, -1.57], [0.945, -1.46], [R, -LH]], alu);
  parts.dome = lathe([[0.001, -1.55], [0.4, -1.58], [0.62, -1.66], [0.69, -1.74], [0.72, -1.755], [0.77, -1.72]], alu);
  return parts;
}

// label-textured, lit particles: the can assembles from these when the flavour changes
const pVert = /* glsl */`
attribute vec3 aNormal; attribute vec2 aUv; attribute vec4 seed;
uniform float uBurst, uSize, uTime; uniform sampler2D uLabel;
varying vec3 vColor; varying float vA;
void main(){
  float b = uBurst * uBurst;
  vec3 p = position + aNormal * b * (0.3 + seed.x * 1.9);
  float a = b * (seed.y - 0.5) * 5.0; p.xz = mat2(cos(a),-sin(a),sin(a),cos(a)) * p.xz;
  p.y += b * (seed.z - 0.5) * 2.4;
  vec3 n = normalize(normalMatrix * aNormal);
  vec3 L = normalize(vec3(-0.6,0.45,0.65));
  float diff = max(dot(n,L),0.0), spec = pow(max(dot(reflect(-L,n), vec3(0,0,1)),0.0), 24.0);
  float rim = pow(1.0 - abs(n.z), 3.0);
  vColor = texture2D(uLabel, aUv).rgb * (0.3 + diff*0.6) + spec*0.2 + rim*0.08;
  vA = smoothstep(0.0, 0.2, uBurst);
  vec4 mv = modelViewMatrix * vec4(p,1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * (0.6 + seed.w) * (10.0 / -mv.z);
}`;
const pFrag = /* glsl */`
varying vec3 vColor; varying float vA;
void main(){
  vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
  gl_FragColor = vec4(vColor * (1.0 - d*0.5), vA);
  #include <colorspace_fragment>
}`;

const bVert = 'attribute float side; varying float vS; void main(){ vS = side; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }';
const bFrag = 'uniform float uOpacity; uniform vec3 uColor; varying float vS; void main(){ float d = abs(vS); float core = smoothstep(0.16,0.0,d); float halo = pow(1.0-d, 3.0); vec3 c = mix(uColor, vec3(1.0), core); gl_FragColor = vec4(c, (core + halo*0.55)*uOpacity); }';

export function createScene(canvas, { still }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const small = Math.min(innerWidth, innerHeight) < 700;
  const dpr = Math.min(devicePixelRatio, small ? 1.75 : 2);
  renderer.setPixelRatio(dpr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.86;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.environment = environment(renderer);
  scene.background = new THREE.Color('#08090b');
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); camera.position.z = 10;

  const key = new THREE.DirectionalLight('#fff4e6', 0.8); key.position.set(-4, 3, 5); scene.add(key);
  const rimL = new THREE.DirectionalLight(FLAVOURS[0].color, 2.6); rimL.position.set(5, 1, -3); scene.add(rimL);
  const fx = new THREE.PointLight('#E9FF9A', 0, 9, 1.6); scene.add(fx);
  // motivated lights: the lamp over the plinth, a dim fill, coloured bounce off the stone
  const lamp = new THREE.SpotLight('#ffe2bd', 28, 20, 0.55, 0.75, 1.6); lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small ? 1024 : 2048); lamp.shadow.radius = 7; lamp.shadow.bias = -0.0004; lamp.shadow.normalBias = 0.02;
  scene.add(lamp, lamp.target);
  scene.add(new THREE.HemisphereLight('#6d7b99', '#1a130e', 0.35));
  const bounce = new THREE.PointLight(FLAVOURS[0].color, 1.3, 6, 1.5); scene.add(bounce);
  const wallWash = new THREE.PointLight(FLAVOURS[0].color, 9, 14, 1.5); scene.add(wallWash);

  const labels = FLAVOURS.map((f) => tex(drawLabel(f)));
  const beads = dropletNormal(); beads.wrapS = beads.wrapT = THREE.RepeatWrapping; beads.repeat.set(3, 1.45);

  const maps = labelMaps();
  const env3d = makeSet(scene, small);
  // dissolve lets the solid can hand over to the particles and back
  const dissolve = { value: 0 };
  const dissolvable = (mat) => {
    mat.onBeforeCompile = (s) => {
      s.uniforms.uDissolve = dissolve;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal; uniform float uDissolve;')
        .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uDissolve > 0.001 && fract(sin(dot(floor(vLocal*38.0), vec3(12.9898,78.233,37.719)))*43758.5453) < uDissolve) discard;');
    };
    return mat;
  };
  const labelMat = dissolvable(new THREE.MeshPhysicalMaterial({ map: labels[0], metalness: 1, metalnessMap: maps.metal, roughness: 1, roughnessMap: maps.rough, aoMap: maps.ao, clearcoat: 1, clearcoatRoughness: 0.14, clearcoatNormalMap: beads, clearcoatNormalScale: new THREE.Vector2(0.85, 0.85), normalMap: beads, normalScale: new THREE.Vector2(0.16, 0.16), envMapIntensity: 0.55, side: THREE.DoubleSide }));
  const alu = dissolvable(new THREE.MeshPhysicalMaterial({ color: '#D6D9DE', metalness: 1, roughness: 0.24, clearcoat: 0.35, side: THREE.DoubleSide }));
  const parts = buildCan(labelMat, alu);
  const group = new THREE.Group(); const can = new THREE.Group(); Object.values(parts).forEach((m) => can.add(m)); group.add(can); scene.add(group);

  Object.values(parts).forEach((m) => m.traverse((c) => { if (c.isMesh) { c.castShadow = true; c.receiveShadow = true; } }));

  // raised water beads that catch the light
  const DROPS = small ? 180 : 380;
  const water = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transparent: true, opacity: 0.3, clearcoat: 1, envMapIntensity: 3.2, depthWrite: false });
  const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), water, DROPS);
  const dm = new THREE.Object3D();
  for (let i = 0; i < DROPS; i++) {
    const a = Math.random() * Math.PI * 2, y = (Math.random() - 0.5) * LH * 1.96, s = 0.008 + Math.pow(Math.random(), 3) * 0.032;
    dm.position.set(Math.sin(a) * R, y, Math.cos(a) * R); dm.lookAt(Math.sin(a) * 3, y, Math.cos(a) * 3); dm.scale.set(s, s * (1 + Math.random() * 0.5), s * 0.55); dm.updateMatrix(); drops.setMatrixAt(i, dm.matrix);
  }
  parts.body.add(drops);

  // frost shell, wiped in the label's own uv space
  const frostBase = frostCanvas(), [frost, fg] = cv(1024, 512); fg.drawImage(frostBase, 0, 0);
  const frostTex = tex(frost);
  const frostMat = new THREE.MeshStandardMaterial({ color: '#9fb6d6', envMapIntensity: 0.4, map: frostTex, transparent: true, opacity: 0, roughness: 0.75, metalness: 0.1, depthWrite: false });
  const shell = new THREE.Mesh(parts.body.geometry, frostMat); shell.scale.set(1.035, 1, 1.035); shell.renderOrder = 2; parts.body.add(shell);

  // particle twin of the label surface
  const PN = small ? 9000 : 24000;
  const pp = new Float32Array(PN * 3), pn = new Float32Array(PN * 3), pu = new Float32Array(PN * 2), ps = new Float32Array(PN * 4);
  for (let i = 0; i < PN; i++) {
    const u = Math.random(), v = Math.random(), a = -Math.PI + u * Math.PI * 2;
    pp.set([Math.sin(a) * R, (v - 0.5) * 2 * LH, Math.cos(a) * R], i * 3); pn.set([Math.sin(a), 0, Math.cos(a)], i * 3); pu.set([u, v], i * 2); ps.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  }
  const pg = new THREE.BufferGeometry();
  [['position', pp, 3], ['aNormal', pn, 3], ['aUv', pu, 2], ['seed', ps, 4]].forEach(([n, d, k]) => pg.setAttribute(n, new THREE.BufferAttribute(d, k)));
  const PU = { uBurst: { value: 0 }, uSize: { value: 4 }, uTime: { value: 0 }, uLabel: { value: labels[0] } };
  const burst = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: pVert, fragmentShader: pFrag, transparent: true }));
  burst.frustumCulled = false; can.add(burst);

  const sets = makeSets(FLOOR, env3d.contact); sets.forEach((s) => { s.visible = false; scene.add(s); });

  // electric current: glowing branched ribbons
  const MAXV = 3000, bp = new Float32Array(MAXV * 3), bs = new Float32Array(MAXV);
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('side', new THREE.BufferAttribute(bs, 1));
  const bu = { uOpacity: { value: 0 }, uColor: { value: new THREE.Color('#C6F432') } };
  const bolts = new THREE.Mesh(bg, new THREE.ShaderMaterial({ uniforms: bu, vertexShader: bVert, fragmentShader: bFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  bolts.frustumCulled = false; scene.add(bolts);
  let nv = 0;
  const jag = (a, b, rough, depth) => { if (!depth) return [a, b]; const m = a.clone().add(b).multiplyScalar(0.5); const len = a.distanceTo(b); m.x += (Math.random() - 0.5) * len * rough; m.y += (Math.random() - 0.5) * len * rough; return [...jag(a, m, rough, depth - 1).slice(0, -1), ...jag(m, b, rough, depth - 1)]; };
  const ribbon = (pts, w) => {
    for (let i = 0; i < pts.length - 1 && nv + 6 <= MAXV; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, t0 = 1 - (i / pts.length) * 0.75, t1 = 1 - ((i + 1) / pts.length) * 0.75;
      const nx = (-dy / l) * w, ny = (dx / l) * w;
      for (const [p, s, t] of [[a, 1, t0], [a, -1, t0], [b, 1, t1], [b, 1, t1], [a, -1, t0], [b, -1, t1]]) { bp.set([p.x + nx * s * t, p.y + ny * s * t, p.z], nv * 3); bs[nv++] = s; }
    }
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // embers / mist / dust, and liquid droplets for splashes
  const glow = glowTexture();
  const M = small ? 110 : 260, mp = new Float32Array(M * 3), ms = Array.from({ length: M }, () => [Math.random(), Math.random(), Math.random()]);
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
  const mm = new THREE.PointsMaterial({ map: glow, size: 0.07, color: FLAVOURS[0].color, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending });
  const motes = new THREE.Points(mg, mm); motes.frustumCulled = false; scene.add(motes);
  const SN = 500, liquid = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshPhysicalMaterial({ color: '#FF5E72', roughness: 0.03, clearcoat: 1, transparent: true, opacity: 0.85, envMapIntensity: 2 }), SN);
  const flying = Array.from({ length: SN }, () => ({ p: V(0, -99, 0), v: V(0, 0, 0), life: 0, s: 0 })); liquid.frustumCulled = false; scene.add(liquid);
  let si = 0;
  const splash = (from, n, power) => {
    if (still) return;
    for (let i = 0; i < n; i++) { const d = flying[si++ % SN], a = Math.random() * 6.283, e = Math.random(); d.p.copy(from); d.v.set(Math.cos(a) * power * e, Math.sin(a) * power * e + 1.2, (Math.random() * 0.9) * power); d.life = 0.7 + Math.random() * 0.7; d.s = 0.012 + Math.pow(Math.random(), 2.5) * 0.065; }
  };

  // post: restrained bloom, ACES output, grade
  const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new OutputPass()); composer.addPass(new ShaderPass(Grade));

  let index = 0, visible = true, W = 1, Hh = 1, raf = 0, last = performance.now(), clock = 0, arcClock = 0, b = still ? 0 : 1, wob = 0, hold = 0, spin = 0, flick = 0;
  const layout = { x: 0, y: 0, s: 1 }, target = { x: 0, y: 0, s: 1, explode: 0 };
  let switched = performance.now(), explode = 0, drop = 0, slow = 0, frames = 0, lite = false;
  const weights = [1, 0, 0, 0, 0];
  const pointer = { x: 99, y: 99, nx: 0, ny: 0, on: 0, down: false, px: 0, vel: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = (cx, cy, obj) => { ndc.set((cx / W) * 2 - 1, 1 - (cy / Hh) * 2); ray.setFromCamera(ndc, camera); return ray.intersectObject(obj, false)[0]; };

  const unit = () => (2 * 10 * Math.tan(THREE.MathUtils.degToRad(17.5))) / Hh;
  const size = () => {
    W = canvas.clientWidth; Hh = canvas.clientHeight; renderer.setSize(W, Hh, false); camera.aspect = W / Hh; camera.updateProjectionMatrix();
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(W, Hh);
    PU.uSize.value = (Hh / 900) * 4.6 * dpr;
  };

  // render each can once for the pack builder
  const shoot = () => {
    renderer.setPixelRatio(1); renderer.setSize(300, 540, false);
    const cam = new THREE.PerspectiveCamera(22, 300 / 540, 0.1, 40); cam.position.set(0, 0.55, 10); cam.lookAt(0, 0, 0);
    lamp.position.set(-2, 6, 4); const hidden = [burst, bolts, motes, liquid, env3d.set, env3d.wall, env3d.sign, ...sets]; const bg0 = scene.background; scene.background = null; const was = hidden.map((o) => o.visible); hidden.forEach((o) => (o.visible = false));
    FLAVOURS.forEach((f, i) => { labelMat.map = labels[i]; rimL.color.set(f.color); renderer.render(scene, cam); thumbs[i] = renderer.domElement.toDataURL('image/png'); });
    hidden.forEach((o, i) => (o.visible = was[i])); scene.background = bg0; labelMat.map = labels[index]; rimL.color.set(FLAVOURS[index].color); renderer.setPixelRatio(dpr);
    dispatchEvent(new Event('jolt-thumbs'));
  };
  shoot(); size(); addEventListener('resize', size);

  const api = {
    setFlavour(i, instant) {
      if (i === index && !instant) return;
      index = i;
      labelMat.map = labels[i]; PU.uLabel.value = labels[i];
      rimL.color.set(FLAVOURS[i].color); bounce.color.set(FLAVOURS[i].color); wallWash.color.set(FLAVOURS[i].color); mm.color.set(FLAVOURS[i].color); liquid.material.color.set(FLAVOURS[i].color);
      fg.clearRect(0, 0, 1024, 512); fg.drawImage(frostBase, 0, 0); frostTex.needsUpdate = true;
      if (!still) { b = 1; if (i === 3) spin += 6.283; drop = 1; switched = performance.now(); if (i === 4) splash(group.position.clone().setZ(0.9), 180, 3.6); }
    },
    setLayout(t) { Object.assign(target, t); },
    setVisible(v) { visible = v; canvas.style.opacity = v ? 1 : 0; },
    move(cx, cy) {
      const u = unit();
      if (pointer.down && index === 3) pointer.vel = (cx - pointer.px) * 0.012;
      pointer.px = cx; pointer.x = (cx - W / 2) * u; pointer.y = (Hh / 2 - cy) * u; pointer.nx = (cx / W) * 2 - 1; pointer.ny = 1 - (cy / Hh) * 2; pointer.on = 1;
      if (index === 1) {
        const h = hit(cx, cy, shell);
        if (h?.uv) {
          fg.save(); fg.globalCompositeOperation = 'destination-out';
          for (const off of [-1024, 0, 1024]) { const x = h.uv.x * 1024 + off, y = (1 - h.uv.y) * 512; const gr = fg.createRadialGradient(x, y, 0, x, y, 70); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.6, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); fg.fillStyle = gr; fg.fillRect(x - 70, y - 70, 140, 140); }
          fg.restore(); frostTex.needsUpdate = true;
        }
      }
    },
    down(cx, cy) {
      api.move(cx, cy); pointer.down = true;
      if (index === 4) { const h = hit(cx, cy, parts.body); if (h) { splash(h.point, 90, 2.6); wob = 1; } }
    },
    up() { pointer.down = false; },
    leave() { pointer.on = 0; pointer.down = false; },
    project(localY) { return Hh / 2 - (group.position.y + localY * layout.s) / unit(); },
    dispose() { cancelAnimationFrame(raf); removeEventListener('resize', size); composer.dispose(); env3d.mirror.dispose(); renderer.dispose(); },
  };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    if (!visible || document.hidden) return;
    if (!still) clock += dt;
    const t = clock, k = still ? 1 : 1 - Math.pow(0.003, dt);
    for (const n of ['x', 'y', 's']) layout[n] += (target[n] - layout[n]) * k;
    explode += (target.explode - explode) * k;
    weights.forEach((w, i) => (weights[i] += ((i === index ? 1 : 0) - w) * k));
    b = Math.max(0, 1 - (now - switched) / 850);
    PU.uBurst.value = b; dissolve.value = Math.min(1, b * 1.5); burst.visible = b > 0.01;
    drops.visible = b < 0.25 && weights[1] < 0.5;
    wob *= Math.pow(0.05, dt);

    const u = unit(), x = layout.x * W * u, y = layout.y * Hh * u, s = layout.s;
    group.position.set(x, y, 0);
    group.scale.setScalar(s);
    group.rotation.set(explode * 0.17, 0, Math.sin(t * 38) * wob * 0.015);
    can.scale.set(1 + Math.sin(t * 30) * wob * 0.03, 1 - Math.sin(t * 30) * wob * 0.02, 1 + Math.sin(t * 30) * wob * 0.03);
    spin += pointer.vel * (still ? 0.3 : 1); pointer.vel *= Math.pow(0.08, dt);
    if (index !== 3) spin += (Math.round(spin / 6.283) * 6.283 - spin) * k;
    can.rotation.y = spin + (still ? -0.12 : Math.sin(t * 0.5) * 0.26);
    parts.lid.position.y = explode * 1.0; parts.shoulder.position.y = explode * 0.42; parts.chime.position.y = -explode * 0.4; parts.dome.position.y = -explode * 1.05;

    frostMat.opacity = weights[1] * (1 - b); shell.visible = frostMat.opacity > 0.02;

    // the key light follows the visitor so highlights slide across the metal
    key.position.set(-4 + (pointer.on ? pointer.nx * 5 : 0), 3 + (pointer.on ? pointer.ny * 3 : 0), 5);

    // plinth follows the can and sinks away when the can is taken apart
    env3d.set.position.set(x, y - explode * 3.2 * s + FLOOR * s - FLOOR * s, 0); env3d.set.scale.setScalar(s);
    env3d.set.position.y = y - explode * 3.2 * s; env3d.set.visible = explode < 0.85;
    env3d.canContact.material.opacity = 1 - explode;
    env3d.sign.position.x = x * 0.5; env3d.beamMat.uniforms.uTime.value = t;
    env3d.mist.forEach((m, i) => { m.position.x = m.userData.x + Math.sin(t * 0.12 + i * 2) * 0.8; });
    lamp.position.set(x - 1.6 * s, y + 5.5 * s, 3.2 * s); lamp.target.position.set(x, y - 1.2 * s, 0); lamp.intensity = 28 * Math.pow(s, 1.6);
    bounce.position.set(x + 1.2 * s, y + (FLOOR + 0.35) * s, 1.4 * s);
    wallWash.position.set(x, y - 0.3, -3.6);
    drop = Math.max(0, drop - dt * 1.3);

    sets.forEach((set, i) => {
      const amt = weights[i] * (1 - explode);
      set.visible = amt > 0.02; if (!set.visible) return;
      set.position.set(x, y, 0); set.scale.setScalar(s);
      // narrow screens pull the props in toward the can
      const pull = W < 900 ? 0.78 : 1;
      set.userData.items.forEach((o, n) => {
        const d = o.userData;
        const grow = Math.min(1, amt * 1.5);
        o.scale.setScalar(d.size * grow);
        if (d.orbit) {
          const a = d.phase + t * 0.42 + spin, rr = 1.7 * pull + (n % 3) * 0.2;
          o.position.set(Math.cos(a) * rr, 0.1 - Math.sin(a) * 1.2, Math.sin(a) * rr);
        } else {
          // dropped onto the stone, one after another
          const fall = Math.max(0, Math.min(1, drop * 1.6 - (n % 6) * 0.1));
          o.position.set(d.x * pull, d.rest + fall * fall * 3.5, d.z);
          d.shadow.position.x = d.x * pull; d.shadow.material.opacity = grow * (1 - fall);
        }
      });
    });

    // embers, mist and dust
    hold += ((pointer.down && index === 2 && Math.abs(pointer.x - x) < R * s * 1.4 ? 1 : 0) - hold) * k;
    const heat = weights[2], spanX = W * u, spanY = Hh * u;
    for (let i = 0; i < M; i++) {
      const [a, c, d] = ms[i];
      const rise = t * (0.012 + d * 0.025 + heat * 0.16 * d);
      let px = (a - 0.5) * spanX + Math.sin(t * 0.5 + i) * 0.2, py = (((c + rise) % 1) - 0.5) * spanY;
      if (hold > 0.05 && i % 2 === 0) { px = x + (a - 0.5) * 2.6 * s + Math.sin(t * 3 + i) * 0.1; py = y - 1.9 * s + ((c + t * (0.35 + d * 0.5)) % 1) * 4.4 * s; }
      mp.set([px, py, (d - 0.5) * 3], i * 3);
    }
    mg.attributes.position.needsUpdate = true; mm.size = 0.06 + heat * 0.05 + hold * 0.08; mm.opacity = 0.35 + heat * 0.5;

    for (let i = 0; i < SN; i++) {
      const d = flying[i];
      if (d.life > 0) { d.life -= dt; d.v.y -= 4.5 * dt; d.p.addScaledVector(d.v, dt); const ground = y + FLOOR * s + 0.01; if (d.p.y < ground && Math.hypot(d.p.x - x, d.p.z) < PLINTH * s) { d.p.y = ground; d.v.set(0, 0, 0); } dm.position.copy(d.p); dm.lookAt(d.p.x + d.v.x, d.p.y + d.v.y, d.p.z + d.v.z); const q = d.s * Math.min(1, d.life * 3); dm.scale.set(q, q, q * (1 + d.v.length() * 0.28)); }
      else { dm.position.set(0, -99, 0); dm.scale.setScalar(0); }
      dm.updateMatrix(); liquid.setMatrixAt(i, dm.matrix);
    }
    liquid.instanceMatrix.needsUpdate = true;

    // electric current
    const storm = weights[0] * (1 - explode);
    bu.uOpacity.value = storm * (0.65 + flick * 0.35);
    bolts.visible = storm > 0.02;
    arcClock += dt; flick *= Math.pow(0.02, dt);
    if (bolts.visible && arcClock > (still ? 1e9 : 0.11) || nv === 0) {
      arcClock = 0; nv = 0; bp.fill(0); flick = 0.5 + Math.random() * 0.5;
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 1 : -1, z = i < 2 ? 0.9 : -0.9;
        const from = V(x + side * R * s * 1.02, y + (Math.random() - 0.5) * 2.8 * s, z * 0.4);
        const grab = pointer.on && i < 2 && Math.hypot(pointer.x - x, pointer.y - y) < 4.2;
        const to = grab ? V(pointer.x, pointer.y, 0.6) : V(from.x + side * (0.5 + Math.random() * 1.2) * s, from.y + (Math.random() - 0.5) * 2 * s, z);
        const pts = jag(from, to, 0.42, 5);
        ribbon(pts, 0.075);
        for (let q = 0; q < 2; q++) { const p0 = pts[4 + ((Math.random() * 22) | 0)]; ribbon(jag(p0, V(p0.x + side * Math.random() * 0.8, p0.y + (Math.random() - 0.5) * 1.1, p0.z), 0.5, 3), 0.038); }
      }
      bg.attributes.position.needsUpdate = true; bg.attributes.side.needsUpdate = true;
    }
    // coloured light cast back onto the can
    if (storm > 0.05) { fx.color.set('#DFFF6A'); fx.position.set(x + Math.sin(t * 7) * 1.6, y + Math.cos(t * 5), 1.4); fx.intensity = storm * (3 + flick * 9); }
    else { fx.color.set('#FF7A1A'); fx.position.set(x, y - 2 * s, 1.6); fx.intensity = heat * (7 + hold * 30 + Math.sin(t * 9) * 1.5); }

    composer.render();
    // drop the expensive passes on devices that cannot keep up
    if (!lite && ++frames > 40) { slow = slow * 0.95 + dt * 0.05; if (slow > 0.042) { lite = true; env3d.mirror.visible = false; lamp.shadow.autoUpdate = false; renderer.setPixelRatio(1); size(); } }
  }
  raf = requestAnimationFrame(frame);
  return api;
}
