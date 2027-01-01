import * as THREE from 'three';
import { clamp } from '../core/mathx.js';

const MARKS = 700,
  PUFFS = 70;
/** Black lines and tyre smoke behind a sliding car. Both are fixed-size pools, one draw call each. */
export class Skid {
  constructor() {
    this.root = new THREE.Group();
    this.n = 0;
    this.p = 0;
    this.last = [null, null];
    this.wait = 0;
    const g = (this.g = new THREE.BufferGeometry()),
      idx = [];
    this.pos = new Float32Array(MARKS * 12);
    this.col = new Float32Array(MARKS * 16);
    for (let i = 0; i < MARKS; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.Mesh(
      g,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -9,
        polygonOffsetUnits: -36,
        side: THREE.DoubleSide,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = 9;
    m.visible = false;
    this.marks = m;
    const q = (this.q = new THREE.BufferGeometry());
    this.pp = new Float32Array(PUFFS * 3).fill(-99);
    this.pa = new Float32Array(PUFFS * 2);
    q.setAttribute('position', new THREE.BufferAttribute(this.pp, 3).setUsage(THREE.DynamicDrawUsage));
    q.setAttribute('a', new THREE.BufferAttribute(this.pa, 2).setUsage(THREE.DynamicDrawUsage));
    this.v = Array.from({ length: PUFFS }, () => ({ t: 9, x: 0, z: 0 }));
    this.u = { light: { value: 0.5 }, h: { value: 800 } };
    const s = new THREE.Points(
      q,
      new THREE.ShaderMaterial({
        uniforms: this.u,
        transparent: true,
        depthWrite: false,
        vertexShader:
          'attribute vec2 a; varying float o; uniform float h; void main(){ o = a.y; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = min(a.x * h / -p.z, 420.); }',
        fragmentShader:
          'varying float o; uniform float light; void main(){ vec2 q = gl_PointCoord - .5; float d = smoothstep(.5, .05, length(q)); if (o * d < .004) discard; gl_FragColor = vec4(vec3(light), d * d * o); }',
      }),
    );
    s.frustumCulled = false;
    s.renderOrder = 15;
    s.visible = false;
    this.smoke = s;
    this.root.add(m, s);
  }
  update(dt, car, night, height) {
    const k = car.skid > 0.12 ? clamp(car.skid * 1.15, 0, 1) : car.hand && Math.abs(car.v) > 3 ? 0.35 : 0;
    if (k) {
      this.marks.visible = this.smoke.visible = true;
      for (const i of [0, 1]) {
        const a = car.local(i ? 0.66 : -0.66, -1.3),
          b = car.local(i ? 0.83 : -0.83, -1.3),
          y = car.floor + 0.1,
          L = this.last[i];
        if (L && Math.hypot(a.x - L.a.x, a.z - L.a.z) < 0.16) continue;
        if (L && Math.hypot(a.x - L.a.x, a.z - L.a.z) < 3) {
          const n = this.n++ % MARKS;
          this.pos.set([L.a.x, L.y, L.a.z, L.b.x, L.y, L.b.z, a.x, y, a.z, b.x, y, b.z], n * 12);
          for (let j = 0; j < 4; j++) this.col.set([0.01, 0.01, 0.011, (j < 2 ? L.k : k) * 0.62], n * 16 + j * 4);
          this.g.attributes.position.needsUpdate = this.g.attributes.color.needsUpdate = true;
        }
        this.last[i] = { a, b, y, k };
      }
      if ((this.wait -= dt) <= 0 && car.skid > 0.3) {
        this.wait = 0.035;
        const i = this.p++ % PUFFS,
          w = car.local(this.p % 2 ? 0.75 : -0.75, -1.45),
          v = this.v[i];
        v.t = 0;
        v.k = car.skid;
        v.x = (Math.random() - 0.5) * 1.2;
        v.z = (Math.random() - 0.5) * 1.2;
        this.pp.set([w.x, car.floor + 0.25, w.z], i * 3);
      }
    } else this.last = [null, null];
    if (!this.smoke.visible) return;
    let alive = false;
    for (let i = 0; i < PUFFS; i++) {
      const v = this.v[i];
      if (v.t > 1.6) {
        this.pa[i * 2 + 1] = 0;
        continue;
      }
      alive = true;
      v.t += dt;
      this.pp[i * 3] += v.x * dt;
      this.pp[i * 3 + 1] += 0.75 * dt;
      this.pp[i * 3 + 2] += v.z * dt;
      this.pa[i * 2] = 0.7 + v.t * 2.1;
      this.pa[i * 2 + 1] = 0.3 * v.k * Math.min(1, v.t * 9) * (1 - v.t / 1.6) ** 1.5;
    }
    this.q.attributes.position.needsUpdate = this.q.attributes.a.needsUpdate = true;
    this.u.light.value = 0.62 - 0.56 * night;
    this.u.h.value = height;
    if (!alive && !k) this.smoke.visible = false;
  }
}
