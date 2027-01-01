import * as THREE from 'three';
import { cv, tex, glowTexture } from './textures.js';
import { noise, fromValues, normalFromHeight } from './pbr.js';
import { BRAND } from './flavours.js';

export const FLOOR = -1.76, PLINTH = 2.45;

function stone(size, tone) {
  const big = noise(size, 4, 6), fine = noise(size, 64, 3), wet = noise(size, 3, 4);
  const h = Float32Array.from(big, (v, i) => v * 0.7 + fine[i] * 0.3);
  const map = tex(fromValues(size, (i) => { const v = tone * (0.84 + big[i] * 0.32) + (fine[i] > 0.66 ? 5 : 0); return [v, v * 1.02, v * 1.08]; }));
  const rough = tex(fromValues(size, (i) => (wet[i] > 0.52 ? 70 : 160 + fine[i] * 70)), false);
  const ao = tex(fromValues(size, (i) => 170 + Math.min(85, h[i] * 150)), false);
  const alpha = tex(fromValues(size, (i) => 255 - Math.max(0, Math.min(1, (wet[i] - 0.45) * 9)) * 105), false);
  return { map, normalMap: normalFromHeight(h, size, 6), roughnessMap: rough, aoMap: ao, alpha };
}

export function makeSet(scene, small) {
  const size = 256;
  // back wall: lighting is baked into the texture, so it costs one lookup per pixel
  const n = noise(size, 4, 5);
  const [wc, wg] = cv(512, 320);
  wg.drawImage(fromValues(size, (i) => { const v = 30 * (0.8 + n[i] * 0.4); return [v, v * 1.03, v * 1.1]; }), 0, 0, 512, 320);
  const lg = wg.createRadialGradient(256, 130, 20, 256, 170, 300); lg.addColorStop(0, 'rgba(255,255,255,.07)'); lg.addColorStop(1, 'rgba(0,0,0,.72)'); wg.fillStyle = lg; wg.fillRect(0, 0, 512, 320);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(34, 21), new THREE.MeshBasicMaterial({ map: tex(wc) }));
  wall.position.z = -6; scene.add(wall);

  // soft-focus wordmark on the wall, behind the can
  const [sc, sg] = cv(2048, 512); sg.filter = 'blur(6px)'; sg.fillStyle = '#fff'; sg.textAlign = 'center'; sg.textBaseline = 'middle'; sg.font = '900 440px "Big Shoulders Display", Impact, sans-serif'; sg.fillText(BRAND, 1024, 270, 1900);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: tex(sc), transparent: true, opacity: 0.022, depthWrite: false }));
  sign.position.set(0, 1.0, -5.9); scene.add(sign);

  // stone plinth: glossy top that picks up the studio reflections
  const set = new THREE.Group(); scene.add(set);
  const top = stone(size, 40);
  const slab = new THREE.Mesh(new THREE.CircleGeometry(PLINTH, 48), new THREE.MeshStandardMaterial({ map: top.map, normalMap: top.normalMap, roughnessMap: top.roughnessMap, roughness: 0.75, metalness: 0.15, normalScale: new THREE.Vector2(0.4, 0.4) }));
  slab.rotation.x = -Math.PI / 2; slab.position.y = FLOOR - 0.004; set.add(slab);
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(PLINTH, PLINTH * 0.985, 6, 48, 1, true), new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.55, envMapIntensity: 0.6 }));
  drum.position.y = FLOOR - 3.012; set.add(drum);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(PLINTH - 0.015, 0.022, 6, 72), new THREE.MeshStandardMaterial({ color: '#8a8f99', metalness: 1, roughness: 0.3 }));
  lip.rotation.x = Math.PI / 2; lip.position.y = FLOOR - 0.022; set.add(lip);

  // contact occlusion (ambient occlusion baked as a decal)
  const [ac, ag] = cv(128, 128); const gr = ag.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.55, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); ag.fillStyle = gr; ag.fillRect(0, 0, 128, 128);
  const aoTex = tex(ac);
  const contact = (parent, sx, sz) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.scale.set(sx, sz, 1); m.position.y = FLOOR + 0.002; m.renderOrder = -1; parent.add(m); return m; };
  const canContact = contact(set, 2.5, 2.3);

  // volumetric shaft from the overhead lamp
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide, uniforms: { uColor: { value: new THREE.Color('#ffe9cc') }, uTime: { value: 0 } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ vUv = uv; vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.0); vP = mv.xyz; gl_Position = projectionMatrix*mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vP; void main(){ float soft = pow(abs(dot(normalize(vN), normalize(-vP))), 2.5); float fade = smoothstep(0.0, 0.6, vUv.y) * smoothstep(1.0, 0.75, vUv.y); float drift = 0.85 + 0.15*sin(vUv.x*31.0 + uTime*0.4)*sin(vUv.x*13.0 - uTime*0.27); gl_FragColor = vec4(uColor, soft*fade*drift*0.035); }' });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.9, 9, 24, 1, true), beamMat); beam.position.set(0, FLOOR + 4.5, -2.4); beam.renderOrder = 3; set.add(beam);

  // low mist rolling behind the can
  const fog = noise(128, 4, 4);
  const [fc, fx] = cv(128, 128), img = fx.createImageData(128, 128);
  for (let i = 0; i < 16384; i++) { const x = (i % 128) / 64 - 1, y = ((i / 128) | 0) / 64 - 1, m = Math.max(0, 1 - Math.hypot(x, y)); img.data.set([255, 255, 255, Math.max(0, fog[i] - 0.35) * 500 * m * m], i * 4); }
  fx.putImageData(img, 0, 0);
  const mistTex = tex(fc);
  const mist = Array.from({ length: 2 }, (_, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.7), new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.13, depthWrite: false })); m.position.set((i - 0.5) * 2.4, FLOOR + 0.55, -1.7 - (i % 2) * 0.7); m.userData.x = m.position.x; set.add(m); return m; });

  return { set, wall, sign, slab, drum, lip, beam, beamMat, mist, contact, canContact };
}
