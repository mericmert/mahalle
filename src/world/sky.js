import * as THREE from 'three';
import { smooth, lerp } from '../core/mathx.js';
import { HANDHELD } from '../core/device.js';
import { skyTex, info } from './photos.js';

const C = (h) => new THREE.Color(h),
  mix = (out, a, b, t) => out.copy(a).lerp(b, t);
const LIGHT = { day: 0.4, gold: 0.34 }; // brightness of the two sky photos in the scene
const K = {
  day: [C(0x1f5fb4), C(0xb9d3ea), C(0xfff0da)],
  gold: [C(0x3f6bae), C(0xf4bd85), C(0xffab5c)],
  night: [C(0x060c1e), C(0x1c2743), C(0x8fa9dd)],
};

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.sunDir = new THREE.Vector3();
    this.night = 0;
    this.base = 0; // height of the ground the shadows are made for
    this.under = 0; // 1 in the car park below the square
    for (const k of ['day', 'gold']) {
      K[k][0].setRGB(...info.sky[k].zenith).multiplyScalar(LIGHT[k]);
      K[k][1].setRGB(...info.sky[k].horizon).multiplyScalar(LIGHT[k]);
    }
    this.u = {
      tDay: { value: skyTex('day') },
      tGold: { value: skyTex('gold') },
      dayK: { value: 1 },
      top: { value: C(0) },
      hor: { value: C(0) },
      sun: { value: this.sunDir },
      sunCol: { value: C(0) },
      night: { value: 0 },
      time: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.u,
      vertexShader:
        'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position,1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top,hor,sun,sunCol; uniform float night,time,dayK; uniform sampler2D tDay,tGold;
        // A photographed sky, turned so that its sun sits where the game's sun is
        vec3 photo(vec3 v){ float el=asin(clamp(v.y,-1.,1.)), az=atan(v.x,v.z)-atan(sun.x,sun.z); vec2 q=vec2(.5-az/6.2831853, min((.5-el/3.14159265)*${(2048 / 1032).toFixed(5)}, .992)); return mix(texture2D(tGold,q).rgb*${LIGHT.gold},texture2D(tDay,q).rgb*vec3(.93,1.02,.94)*${LIGHT.day},dayK); }
        float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
        float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<7;i++){ s+=a*n(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.1; a*=.5; } return s; }
        float cum(vec2 q){ float b=fbm(q*.55+3.1), c=fbm(q*1.9); return smoothstep(.5,.78,b*.72+c*.42); }
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.), s=max(dot(v,normalize(sun)),0.); vec3 c=mix(hor,top,1.-exp(-y*3.4)); c=mix(c,hor*1.08,exp(-y*11.)*.55);
          if(night<.999) c=mix(photo(v),c,night);
          c+=sunCol*(pow(s,64.)*.12+pow(s,900.)*2.+smoothstep(.99988,.99995,s)*40.)*(1.-night);
          if(v.y>.01 && night>.01){ vec3 c0=c; vec2 q=v.xz/(v.y+.16)*1.15+vec2(time*.003,time*.0012), L=normalize(sun.xz+1e-4)*.16; float k=cum(q); if(k>0.){ float sh=clamp((cum(q+L)*.7+cum(q+L*2.2)*.5)*.75,0.,1.), ed=1.-k; vec3 lit=mix(sunCol,vec3(1.),.55)*1.5, dark=mix(hor,top,.45)*.72; vec3 cc=mix(lit,dark,sh*(.35+.5*k))+sunCol*pow(s,14.)*ed*1.3; cc*=mix(1.,.1,night); c=mix(c,cc,k*.93*smoothstep(.01,.16,v.y)); }
            float ci=smoothstep(.45,.85,fbm(vec2(q.x*.35,q.y*2.1)+9.))*.22*smoothstep(.1,.5,v.y)*(1.-night*.85); c=mix(c,vec3(1.)*(1.-night*.9),ci);
            vec2 sp=v.xz/(v.y+.55)*150., g=floor(sp), o=fract(sp)-.5; float st=h(g); o-=(vec2(h(g+7.),h(g+13.))-.5)*.6; c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),h(g+3.))*step(.988,st)*pow(h(g+21.),4.)*smoothstep(.16,.04,length(o))*smoothstep(.55,1.,night)*(1.-k)*1.1; c=mix(c0,c,night); }
          gl_FragColor=vec4(c,1.);
        }`,
    });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = 150; // last: only where nothing else is
    scene.add(this.dome);
    this.envScene = new THREE.Scene();
    this.envScene.add(new THREE.Mesh(this.dome.geometry, mat));
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x77736a }),
    );
    floor.position.y = -2;
    this.floor = floor;
    this.envScene.add(floor);
    // A rough city outline so glass and paint reflect rooftops and trees, not only sky.
    this.blocks = [0xa79c8e, 0x8d8478, 0x6f7f52, 0xb4aca0, 0x7c8890].map((color) => new THREE.MeshBasicMaterial({ color }));
    this.blockBase = this.blocks.map((m) => m.color.clone());
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * 6.283,
        t = i % 3 === 1,
        H = t ? 2.2 : 3 + ((i * 7919) % 13) * 0.55,
        b = new THREE.Mesh(new THREE.BoxGeometry(t ? 3.2 : 3.8, H, 1), this.blocks[t ? 2 : [0, 1, 3, 4][i % 4]]);
      b.position.set(Math.cos(a) * 26, H / 2 - 2, Math.sin(a) * 26);
      b.lookAt(0, b.position.y, 0);
      this.envScene.add(b);
    }

    this.sun = new THREE.DirectionalLight(0xffffff, 3);
    this.wide = new THREE.DirectionalLight(0xffffff, 0); // wide: shadow map only, see patchSunShadows
    for (const [l, span, size, bias] of [
      [this.sun, 17, HANDHELD ? 1024 : 2048, 0.018],
      [this.wide, 120, HANDHELD ? 2048 : 4096, 0.07],
    ]) {
      const S = l.shadow;
      l.castShadow = true;
      l.span = span;
      S.mapSize.set(size, size);
      S.camera.near = 1;
      S.camera.far = 520;
      S.bias = -0.00025;
      S.normalBias = bias;
      S.radius = span < 50 ? 2.2 : 1.2;
      Object.assign(S.camera, { left: -span, right: span, top: span, bottom: -span });
      scene.add(l, l.target);
    }
    this.wide.shadow.autoUpdate = false;
    this.tick = 0;
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7f6c, 1);
    scene.add(this.hemi);
    scene.fog = new THREE.Fog(0xffffff, 90, 1250);
    this.envHour = -99;
  }

  update(hour, focus, t) {
    // Stylised sun: rises 06:00 in the east (+x), sets 19:00 in the west.
    const a = ((hour - 6) / 13) * Math.PI,
      e = Math.sin(a),
      day = smooth(-0.04, 0.58, e),
      night = 1 - smooth(-0.16, 0.06, e);
    this.night = night;
    this.sunDir.set(Math.cos(a), Math.max(e, -0.3) * 0.95, 0.42).normalize();
    const u = this.u;
    for (const [k, i] of [
      ['top', 0],
      ['hor', 1],
      ['sunCol', 2],
    ]) {
      mix(u[k].value, K.gold[i], K.day[i], day);
      u[k].value.lerp(K.night[i], night);
    }
    u.night.value = night;
    u.time.value = t;
    u.dayK.value = smooth(0.18, 0.55, e);
    const dir = night > 0.5 ? new THREE.Vector3(-0.35, 0.8, 0.45).normalize() : this.sunDir.clone();
    if (night <= 0.5) dir.y = Math.max(dir.y, 0.12);
    this.sun.color.copy(u.sunCol.value);
    this.sun.intensity = night > 0.5 ? 1.5 * smooth(0.5, 1, night) : lerp(3.4, 5.4, day) * (1 - night * 2);
    this.hemi.intensity = lerp(0.42, 0.3, day) * lerp(1, 2.6, night);
    this.hemi.color
      .copy(u.hor.value)
      .lerp(new THREE.Color(0xfff0dc), 0.55 * (1 - night))
      .lerp(new THREE.Color(0x7388bd), night * 0.75);
    this.scene.fog.color.copy(u.hor.value).lerp(u.top.value, 0.12);
    this.scene.environmentIntensity = lerp(0.95, 1.05, day) * lerp(1, 1.3, night);
    this.hemi.intensity = lerp(this.hemi.intensity, 0.5, this.under);
    this.hemi.color.lerp(new THREE.Color(0xfff6e6), this.under);
    this.scene.environmentIntensity = lerp(this.scene.environmentIntensity, lerp(0.32, 1, night), this.under);
    // Snap each shadow box to whole texels so shadows do not shimmer while walking.
    for (const l of [this.sun, this.wide]) {
      const q = ((l.span * 2) / l.shadow.mapSize.x) * 8,
        fx = Math.round(focus.x / q) * q,
        fz = Math.round(focus.z / q) * q;
      l.target.position.set(fx, this.base, fz);
      l.position.set(fx, this.base, fz).addScaledVector(dir, 240);
    }
    if (this.tick++ % 4 === 0) this.wide.shadow.needsUpdate = true;
    if (Math.abs(hour - this.envHour) > 0.35) {
      this.envHour = hour;
      this.floor.material.color.set(0x77736a).multiplyScalar(lerp(1, 0.12, night));
      this.blocks.forEach((m, i) => m.color.copy(this.blockBase[i]).multiplyScalar(lerp(1, 0.1, night)));
      const old = this.env;
      this.env = this.pmrem.fromScene(this.envScene, 0.02, 0.1, 100);
      this.scene.environment = this.env.texture;
      old?.dispose();
    }
  }
}
