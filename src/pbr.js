import * as THREE from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import hdri from '@pmndrs/assets/hdri/studio.exr'; // Poly Haven studio, CC0
import { cv, tex } from './textures.js';

// seeded value noise, tileable
export function noise(size, cells, octaves = 4) {
  const out = new Float32Array(size * size);
  let amp = 1, total = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o, g = Float32Array.from({ length: n * n }, Math.random);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = (x / size) * n, fy = (y / size) * n, x0 = fx | 0, y0 = fy | 0;
      let tx = fx - x0, ty = fy - y0; tx *= tx * (3 - 2 * tx); ty *= ty * (3 - 2 * ty);
      const a = g[y0 * n + x0], b = g[y0 * n + ((x0 + 1) % n)], c = g[((y0 + 1) % n) * n + x0], d = g[((y0 + 1) % n) * n + ((x0 + 1) % n)];
      out[y * size + x] += amp * (a + (b - a) * tx + (c - a) * ty + (a - b - c + d) * tx * ty);
    }
    total += amp; amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= total;
  return out;
}

export function fromValues(size, fn) {
  const [c, g] = cv(size, size), img = g.createImageData(size, size);
  for (let i = 0; i < size * size; i++) { const v = fn(i); img.data.set(Array.isArray(v) ? [...v, 255] : [v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0); return c;
}

export function normalFromHeight(h, size, strength) {
  const at = (x, y) => h[((y + size) % size) * size + ((x + size) % size)];
  return tex(fromValues(size, (i) => {
    const x = i % size, y = (i / size) | 0, dx = (at(x - 1, y) - at(x + 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * -strength, l = Math.hypot(dx, dy, 1);
    return [128 + (dx / l) * 127, 128 + (dy / l) * 127, 128 + (1 / l) * 127];
  }), false);
}

export function heightFromCanvas(c, size) {
  const [s, g] = cv(size, size); g.drawImage(c, 0, 0, size, size);
  const d = g.getImageData(0, 0, size, size).data;
  return Float32Array.from({ length: size * size }, (_, i) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765);
}

// approximate subsurface scattering for skin-like things (fruit flesh): light bleeds through thin edges
export function translucent(mat, color, strength) {
  mat.onBeforeCompile = (s) => {
    s.uniforms.uSss = { value: new THREE.Color(color).multiplyScalar(strength) };
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uSss;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{ float edge = 1.0 - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += uSss * (0.25 + edge * edge); }');
  };
  mat.customProgramCacheKey = () => 'sss' + color + strength;
  return mat;
}

// HDRI plus a few soft boxes, prefiltered for reflections
export function environment(renderer) {
  const bin = atob(hdri.slice(hdri.indexOf(',') + 1)), buf = Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer;
  const d = new EXRLoader().parse(buf);
  const eq = new THREE.DataTexture(d.data, d.width, d.height, d.format, d.type);
  eq.mapping = THREE.EquirectangularReflectionMapping; eq.colorSpace = THREE.LinearSRGBColorSpace; eq.minFilter = eq.magFilter = THREE.LinearFilter; eq.flipY = true; eq.needsUpdate = true;
  const s = new THREE.Scene(); s.background = eq; s.backgroundIntensity = 0.32;
  const box = (w, h, x, y, z, power) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(1.6, 10, -6, 1, 3, 2.6); box(0.6, 10, 6, 0, 1, 3.2); box(6, 2.4, 0, 7, 2, 1.1);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(s, 0.01).texture; pm.dispose(); eq.dispose(); return env;
}
