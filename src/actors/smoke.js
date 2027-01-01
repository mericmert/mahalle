import * as THREE from 'three';

/** Cigarette smoke: a fixed number of soft puffs in one draw call. */
const N = 90;
export class Smoke {
  constructor(scene) {
    this.p = new Float32Array(N * 3).fill(-999);
    this.look = new Float32Array(N * 2); // size in metres, opacity
    this.list = Array.from({ length: N }, () => ({ t: 1, life: 1, v: [0, 0, 0], big: 0, dark: 0 }));
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 2));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { tone: { value: 0.6 }, height: { value: 900 } },
      vertexShader: `attribute vec2 look; varying float a; uniform float height;
        void main(){ a=look.y; vec4 m=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m;
        gl_PointSize=min(400.,look.x*height*projectionMatrix[1][1]*.5/max(.2,-m.z)); }`,
      fragmentShader: `varying float a; uniform float tone;
        void main(){ vec2 q=gl_PointCoord-.5; float d=1.-smoothstep(0.,.5,length(q)); gl_FragColor=vec4(vec3(tone),a*d*d); }`,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 20;
    scene.add(this.points);
  }
  /** One puff at x, y, z that drifts with v (m/s), grows to `big` metres and is gone after `life` seconds. */
  puff(x, y, z, v, big, dark, life) {
    const i = this.next++ % N;
    this.p.set([x, y, z], i * 3);
    Object.assign(this.list[i], { t: 0, life, v, big, dark });
  }
  /** night: 0 by day to 1. */
  update(dt, night, height) {
    this.mat.uniforms.tone.value = 0.62 - night * 0.3;
    this.mat.uniforms.height.value = height;
    let any = false;
    this.list.forEach((q, i) => {
      if (q.t >= q.life) return (this.look[i * 2 + 1] = 0);
      any = true;
      q.t += dt;
      const k = Math.min(1, q.t / q.life),
        slow = Math.exp(-1.6 * q.t);
      this.p[i * 3] += (q.v[0] * slow + Math.sin(q.t * 2.3 + i) * 0.03) * dt;
      this.p[i * 3 + 1] += (q.v[1] * slow + 0.13) * dt;
      this.p[i * 3 + 2] += (q.v[2] * slow + Math.cos(q.t * 1.9 + i) * 0.03) * dt;
      this.look[i * 2] = q.big * (0.18 + 0.82 * Math.sqrt(k));
      this.look[i * 2 + 1] = q.dark * Math.min(1, k * 8) * (1 - k) * (1 - k);
    });
    this.points.visible = any;
    if (!any) return;
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.look.needsUpdate = true;
  }
}
