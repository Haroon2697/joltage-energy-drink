import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cv, tex, paintFruit, speckle } from './textures.js';
import { noise, normalFromHeight, heightFromCanvas, translucent } from './pbr.js';

let pores, pulp;
const detail = () => { pores ||= normalFromHeight(noise(128, 32, 2), 128, 5); pulp ||= normalFromHeight(noise(128, 16, 3), 128, 7); };

// standard shading: far cheaper than the layered physical material and close to it at this size
const phys = ({ clearcoat, clearcoatRoughness, sheen, sheenColor, sheenRoughness, ...o }) => new THREE.MeshStandardMaterial({ roughness: 0.35, envMapIntensity: 1.2, ...o });
const mesh = (g, m) => new THREE.Mesh(g, m);

function limeSlice() {
  const [c, g] = cv(256, 256); paintFruit(g, 'lime', 128, 128, 128);
  const face = translucent(phys({ map: tex(c), normalMap: normalFromHeight(heightFromCanvas(c, 256), 256, 5), roughness: 0.18, clearcoat: 1 }), '#C9F04A', 0.22);
  const rind = phys({ map: speckle('#6FA114', ['#3F6108', '#A5CF3A']), normalMap: pores, roughness: 0.4 });
  const m = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.11, 56), [rind, face, face]);
  m.rotation.x = Math.PI / 2; return new THREE.Group().add(m);
}
function blueberry() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(0.19, 20, 14), phys({ map: speckle('#2B3A7A', ['#8FA4DE', '#141B45'], 2600), normalMap: pores, normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.6, clearcoat: 0.15, sheen: 0.7, sheenColor: new THREE.Color('#93A8E8'), sheenRoughness: 0.5 })));
  const crown = mesh(new THREE.TorusGeometry(0.05, 0.016, 6, 9), phys({ color: '#141836' })); crown.position.y = 0.182; crown.rotation.x = Math.PI / 2; g.add(crown);
  return g;
}
function leaf() {
  const geo = new THREE.PlaneGeometry(0.42, 0.66, 14, 22), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 0.21, v = p.getY(i) / 0.33, w = Math.sqrt(Math.max(0, 1 - v * v)) * (1 - v * 0.15);
    p.setX(i, u * 0.21 * w); p.setZ(i, u * u * 0.08 - v * v * 0.07);
  }
  geo.computeVertexNormals();
  const [c, g] = cv(256, 384); g.fillStyle = '#2F8F4A'; g.fillRect(0, 0, 256, 384);
  g.strokeStyle = 'rgba(190,240,180,.6)'; g.lineWidth = 4; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 384); for (let y = 60; y < 360; y += 45) { g.moveTo(128, y + 30); g.lineTo(20, y - 20); g.moveTo(128, y + 30); g.lineTo(236, y - 20); } g.stroke();
  return new THREE.Group().add(mesh(geo, phys({ map: tex(c), side: THREE.DoubleSide, roughness: 0.5 })));
}
function ice() {
  const m = mesh(new RoundedBoxGeometry(0.42, 0.42, 0.42, 4, 0.09), new THREE.MeshStandardMaterial({ color: '#CFE6FF', roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.38, envMapIntensity: 2.4, depthWrite: false }));
  return new THREE.Group().add(m);
}
function mangoCube() {
  const g = new THREE.Group();
  g.add(mesh(new RoundedBoxGeometry(0.36, 0.36, 0.36, 4, 0.06), translucent(phys({ map: speckle('#FFA312', ['#FFD24A', '#F07A00'], 900, 7), normalMap: pulp, roughness: 0.26, clearcoat: 1 }), '#FF8A00', 0.2)));
  return g;
}
function chilli() {
  const curve = new THREE.CatmullRomCurve3([[-0.42, 0.1, 0], [-0.15, -0.03, 0], [0.18, -0.02, 0], [0.45, 0.16, 0]].map((v) => new THREE.Vector3(...v)));
  const geo = new THREE.TubeGeometry(curve, 40, 0.085, 18), p = geo.attributes.position, q = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 19) / 40, c = curve.getPointAt(t); q.fromBufferAttribute(p, i).sub(c).multiplyScalar(Math.max(0.05, Math.sin(Math.min(1, t * 1.6 + 0.35) * Math.PI / 2) * (1 - t * t * 0.92))).add(c); p.setXYZ(i, q.x, q.y, q.z);
  }
  geo.computeVertexNormals();
  const g = new THREE.Group(); g.add(mesh(geo, phys({ color: '#C81E0E', roughness: 0.2, clearcoat: 1 })));
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.05, 0.14, 10), phys({ color: '#3E6B1C' })); stem.position.set(-0.47, 0.13, 0); stem.rotation.z = 1.0; g.add(stem);
  return g;
}
function grape(mat) {
  const m = mesh(new THREE.SphereGeometry(0.17, 18, 12), mat); m.scale.y = 1.18; return new THREE.Group().add(m);
}
function melonWedge() {
  const shape = new THREE.Shape(); shape.moveTo(0, 0.34); shape.lineTo(-0.42, -0.2); shape.quadraticCurveTo(0, -0.46, 0.42, -0.2); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, curveSegments: 24 });
  geo.translate(0, 0, -0.07);
  const [c, g] = cv(256, 256); // uv = shape coordinates
  g.setTransform(256, 0, 0, -256, 128, 128);
  g.fillStyle = '#F03048'; g.fillRect(-0.5, -0.5, 1, 1);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,${120 + Math.random() * 80},${120 + Math.random() * 60},.25)`; g.beginPath(); g.arc(Math.random() - 0.5, Math.random() - 0.5, 0.012, 0, 7); g.fill(); }
  const arc = (col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(-0.46, -0.2); g.quadraticCurveTo(0, -0.48, 0.46, -0.2); g.stroke(); };
  arc('#F6EFD0', 0.16); arc('#2E7D32', 0.07);
  g.fillStyle = '#1B0B08'; for (const [x, y] of [[-0.18, -0.12], [0, -0.17], [0.18, -0.12], [-0.08, 0.02], [0.1, 0.03], [0, 0.14]]) { g.beginPath(); g.ellipse(x, y, 0.016, 0.032, x * 2, 0, 7); g.fill(); }
  const t = tex(c); t.offset.set(0.5, 0.5);
  return new THREE.Group().add(mesh(geo, [translucent(phys({ map: t, normalMap: pulp, roughness: 0.22, clearcoat: 1 }), '#FF2A44', 0.18), phys({ color: '#2E7D32', normalMap: pores })]));
}
function salt() { return new THREE.Group().add(mesh(new THREE.OctahedronGeometry(0.06), phys({ color: '#FFFFFF', roughness: 0.15, transparent: true, opacity: 0.85 }))); }

// a bunch built from overlapping grapes on a woody stem
function bunch(mat) {
  const g = new THREE.Group(), geo = new THREE.SphereGeometry(0.15, 14, 10);
  // tapering, irregular cluster lying on its side
  for (let n = 0; n < 18; n++) {
    const t = Math.random(), r = (1 - t * 0.8) * 0.27, a = Math.random() * 6.283, d = Math.sqrt(Math.random());
    const m = mesh(geo, mat);
    m.position.set(-0.3 + t * 0.8 + (Math.random() - 0.5) * 0.06, Math.abs(Math.sin(a)) * r * d * 1.1, Math.cos(a) * r * d * 1.2);
    m.scale.setScalar(0.72 + Math.random() * 0.28); m.scale.y *= 1.15; m.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3); g.add(m);
  }
  const stem = mesh(new THREE.CylinderGeometry(0.018, 0.028, 0.34, 8), phys({ color: '#5A4A22', roughness: 0.8, clearcoat: 0 })); stem.position.set(-0.3, 0.27, 0); stem.rotation.z = 1.0; g.add(stem);
  return g;
}

export function makeSets(floor, contact) {
  detail();
  const grapeMat = phys({ map: speckle('#45207A', ['#9B7AD8', '#1C0B3A', '#B9A3E8'], 1400, 6), normalMap: pores, normalScale: new THREE.Vector2(0.2, 0.2), roughness: 0.34, clearcoat: 0.7, sheen: 0.5, sheenColor: new THREE.Color('#A98CF0'), sheenRoughness: 0.45 });
  // [maker, count, resting tilt about x]
  const recipes = [
    [[limeSlice, 4, -0.15], [limeSlice, 3, -1.57]],
    [[blueberry, 10, 0], [ice, 4, 0], [leaf, 3, -1.45]],
    [[mangoCube, 7, 0], [chilli, 3, -1.57]],
    [[() => bunch(grapeMat), 3, 0], [() => grape(grapeMat), 8, 0, true]],
    [[melonWedge, 5, -0.05], [salt, 12, 0]],
  ];
  // places on the plinth: beside and behind the can, never in front of the label
  const spots = [[-1.4, 0.55], [1.45, 0.45], [-1.85, -0.35], [1.9, -0.45], [-1.2, -1.15], [1.15, -1.25], [-2.0, 0.55], [2.05, 0.5], [-1.15, 1.25], [1.2, 1.3], [-0.55, -1.75], [0.7, -1.7], [-1.7, 1.2], [1.75, 1.15], [-2.2, 0.05], [2.22, 0.0], [-1.7, -1.2], [1.65, -1.3], [-0.95, 1.7], [0.95, 1.75]];
  const box = new THREE.Box3();
  return recipes.map((r) => {
    const set = new THREE.Group(), items = [];
    let spot = 0;
    r.forEach(([make, n, tilt, orbit]) => {
      const proto = make();
      for (let i = 0; i < n; i++) {
        const o = proto.clone(true);
        const size = 0.85 + Math.random() * 0.3;
        o.rotation.set(tilt, tilt < -1 ? 0 : (Math.random() - 0.5) * 0.9, tilt < -1 ? Math.random() * 6.28 : 0);
        o.scale.setScalar(size); o.updateMatrixWorld(true); box.setFromObject(o, true);
                const u = { size, orbit, phase: (i / n) * 6.283, rest: floor - box.min.y - 0.006, shadow: null, x: 0, z: 0 };
        if (!orbit) {
          [u.x, u.z] = spots[spot++ % spots.length]; u.x += (Math.random() - 0.5) * 0.14; u.z += (Math.random() - 0.5) * 0.14;
          u.shadow = contact(set, (box.max.x - box.min.x) * 1.25, (box.max.z - box.min.z) * 1.25 + 0.08); u.shadow.position.set(u.x, floor + 0.003, u.z);
        }
        o.userData = u; items.push(o); set.add(o);
      }
    });
    set.userData.items = items; return set;
  });
}
