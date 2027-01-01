import * as THREE from 'three';

/**
 * Filmic image pipeline: HDR multisampled scene, ambient occlusion from depth, bloom,
 * then exposure, tone curve, grading and grain in one last pass.
 */
const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const pass = (frag, uniforms, defines = {}) =>
  new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: frag,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
const rt = (o = {}) =>
  new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    ...o,
  });

const AO = `varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 inv, proj; uniform vec2 px; uniform float radius;
vec3 at(vec2 uv){ float d = texture2D(tDepth, uv).x; vec4 p = inv * vec4(vec3(uv, d) * 2. - 1., 1.); return p.xyz / p.w; }
void main(){
  vec2 uvc = (floor(vUv / px + .25) + .5) * px; float d0 = texture2D(tDepth, uvc).x; if (d0 >= 1.) { gl_FragColor = vec4(1.); return; }
  vec3 p = at(uvc); if (-p.z > 110.) { gl_FragColor = vec4(1.); return; }
  vec3 l = at(uvc - vec2(px.x, 0.)), r = at(uvc + vec2(px.x, 0.)), b = at(uvc - vec2(0., px.y)), t = at(uvc + vec2(0., px.y));
  vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(b.z - p.z) < abs(t.z - p.z) ? p - b : t - p, n = normalize(cross(dx, dy));
  float a0 = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(.06711056, .00583715)))) * 6.2831853, occ = 0., wide = 0.;
  for (int i = 0; i < 12; i++) {
    float k = (float(i) + .5) / 12., a = a0 + float(i) * 2.39996, big = i % 2 == 0 ? 1. : .22, R = radius * big * sqrt(k);
    vec2 uv = uvc + vec2(cos(a), sin(a)) * R * vec2(proj[0][0], proj[1][1]) * .5 / max(-p.z, .3);
    vec3 v = at(uv) - p; float q = length(v), R2 = radius * big; occ += max(0., dot(n, v) / (q + 1e-4) - .1 - .002 * -p.z) * smoothstep(R2 * 1.6, R2 * .5, q);
  }
  gl_FragColor = vec4(vec3(pow(clamp(1. - occ / 12. * 1.9, 0., 1.), 1.25)), 1.);
}`;
const BLUR = `varying vec2 vUv; uniform sampler2D tMap, tDepth; uniform vec2 px; uniform mat4 inv;
float z(vec2 uv){ float d = texture2D(tDepth, uv).x * 2. - 1.; return -1. / (inv[2][3] * d + inv[3][3]); }
void main(){ float c = z(vUv), s = 0., w = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 uv = vUv + vec2(i, j) * px; float q = exp(-abs(z(uv) - c) / (.04 * abs(c) + .05) * 3.); s += texture2D(tMap, uv).r * q; w += q; } gl_FragColor = vec4(vec3(s / w), 1.); }`;
const DOWN = `varying vec2 vUv; uniform sampler2D tMap; uniform vec2 px; uniform float knee;
vec3 s(float x, float y){ vec3 c = texture2D(tMap, vUv + vec2(x, y) * px).rgb; if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); c = min(c, vec3(24.)); float l = max(c.r, max(c.g, c.b)); return knee > 0. ? c * max(0., l - knee) / max(l, 1e-3) : c; }
void main(){ vec3 c = s(0., 0.) * .25 + (s(-1., -1.) + s(1., -1.) + s(-1., 1.) + s(1., 1.)) * .125 + (s(-2., 0.) + s(2., 0.) + s(0., 2.) + s(0., -2.)) * .0625; gl_FragColor = vec4(c, 1.); }`;
const UP = `varying vec2 vUv; uniform sampler2D tMap, tLow; uniform vec2 px; uniform float mixv;
void main(){ vec3 l = vec3(0.); for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) l += texture2D(tLow, vUv + vec2(i, j) * px).rgb * (i == 0 ? 2. : 1.) * (j == 0 ? 2. : 1.) / 16.; gl_FragColor = vec4(texture2D(tMap, vUv).rgb + l * mixv, 1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D tMap, tAO, tBloom; uniform vec2 px; uniform float exposure, time, bloom, night;
vec3 agx(vec3 v){ // AgX by Troy Sobotka, polynomial fit by Benjamin Wrensch
  v = mat3(.842479062253094, .0423282422610123, .0423756549057051, .0784335999999992, .878468636469772, .0784336, .0792237451477643, .0791661274605434, .879142973793104) * v;
  v = clamp((log2(max(v, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 a = v * v, b = a * a;
  return 15.5 * b * a - 40.14 * b * v + 31.96 * b - 6.868 * a * v + .4298 * a + .1191 * v - .00232; }
vec3 agxEnd(vec3 v){ return mat3(1.19687900512017, -.0528968517574562, -.0529716355144438, -.0980208811401368, 1.15190312990417, -.0980434501171241, -.0990297440797205, -.0989611768448433, 1.15107367264116) * v; }
void main(){
  vec3 c = texture2D(tMap, vUv).rgb, n = texture2D(tMap, vUv + vec2(px.x, 0.)).rgb + texture2D(tMap, vUv - vec2(px.x, 0.)).rgb + texture2D(tMap, vUv + vec2(0., px.y)).rgb + texture2D(tMap, vUv - vec2(0., px.y)).rgb;
  if (!(c.r + c.g + c.b >= 0.)) c = vec3(0.); if (!(n.r + n.g + n.b >= 0.)) n = c * 4.;
  vec3 hi = max(c, n * .25) * 1.25 + .02; c = clamp(c + (c - n * .25) * .28, vec3(0.), hi); // light sharpening
  float ao = texture2D(tAO, vUv).r; c *= mix(vec3(ao), vec3(1.), clamp(c * .18, 0., .6)); c += texture2D(tBloom, vUv).rgb * bloom;
  c = agx(c * exposure * 1.75); float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(1.34)); c = mix(vec3(dot(c, vec3(.2126, .7152, .0722))), c, mix(1.26, 1.12, night)); c *= vec3(1.015, 1., .985);
  c = agxEnd(c); vec2 q = vUv - .5; c *= 1. - dot(q, q) * .34; float g = fract(sin(dot(gl_FragCoord.xy + time * 61., vec2(12.9898, 78.233))) * 43758.5453); c += (g - .5) * .018;
  gl_FragColor = vec4(clamp(c, 0., 1.), 1.);
}`;

/** Brightest value any surface may have before tone mapping; white is about 5. */
const MAX_LIGHT = 14;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    renderer.toneMapping = THREE.NoToneMapping;
    this.exposure = 1;
    this.night = 0;
    this.time = 0;
    this.main = rt({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.ao = [rt({ type: THREE.UnsignedByteType }), rt({ type: THREE.UnsignedByteType })];
    this.down = Array.from({ length: 6 }, () => rt());
    this.up = Array.from({ length: 5 }, () => rt());
    const u = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])),
      px = () => new THREE.Vector2(),
      D = this.main.depthTexture;
    this.mAO = pass(AO, u({ tDepth: D, inv: new THREE.Matrix4(), proj: new THREE.Matrix4(), px: px(), radius: 1.1 }));
    this.mBlur = pass(BLUR, u({ tMap: this.ao[0].texture, tDepth: D, px: px(), inv: new THREE.Matrix4() }));
    this.mDown = pass(DOWN, u({ tMap: null, px: px(), knee: 0 }));
    this.mUp = pass(UP, u({ tMap: null, tLow: null, px: px(), mixv: 0.85 }));
    this.mEnd = pass(
      FINAL,
      u({
        tMap: this.main.texture,
        tAO: this.ao[1].texture,
        tBloom: this.up[0].texture,
        px: px(),
        exposure: 1,
        time: 0,
        bloom: 0.05,
        night: 0,
      }),
    );
    this.tri = new THREE.Mesh(
      new THREE.BufferGeometry()
        .setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
        .setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)),
      null,
    );
    this.tri.frustumCulled = false;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.scene = new THREE.Scene();
    this.scene.add(this.tri);
  }
  /** Samples per pixel for smooth edges. */
  smooth(n) {
    if (this.main.samples === n) return;
    this.main.samples = n;
    this.main.dispose();
  }
  resize() {
    const s = this.r.getDrawingBufferSize(new THREE.Vector2()),
      w = s.x,
      h = s.y,
      half = (k) => [Math.max(2, w >> k), Math.max(2, h >> k)];
    this.main.setSize(w, h);
    for (const a of this.ao) a.setSize(...half(1));
    this.down.forEach((t, i) => t.setSize(...half(i + 1)));
    this.up.forEach((t, i) => t.setSize(...half(i + 1)));
    this.mAO.uniforms.px.value.set(1 / w, 1 / h);
    this.mBlur.uniforms.px.value.set(2 / w, 2 / h);
    this.mEnd.uniforms.px.value.set(1 / w, 1 / h);
  }
  draw(mat, target) {
    this.tri.material = mat;
    this.r.setRenderTarget(target);
    this.r.render(this.scene, this.cam);
  }
  render(scene, camera) {
    const r = this.r,
      auto = r.shadowMap.autoUpdate;
    r.info.autoReset = false;
    r.info.reset();
    r.setRenderTarget(this.main);
    r.render(scene, camera);
    this.stats = { calls: r.info.render.calls, triangles: r.info.render.triangles };
    r.shadowMap.autoUpdate = false;
    const a = this.mAO.uniforms,
      b = this.mBlur.uniforms;
    a.inv.value.copy(camera.projectionMatrixInverse);
    a.proj.value.copy(camera.projectionMatrix);
    b.inv.value.copy(camera.projectionMatrixInverse);
    this.draw(this.mAO, this.ao[0]);
    this.draw(this.mBlur, this.ao[1]);
    let src = this.main;
    this.down.forEach((t, i) => {
      const q = this.mDown.uniforms;
      q.tMap.value = src.texture;
      q.px.value.set(1 / src.width, 1 / src.height);
      q.knee.value = i ? 0 : 1.1;
      this.draw(this.mDown, t);
      src = t;
    });
    for (let i = this.up.length - 1; i >= 0; i--) {
      const q = this.mUp.uniforms,
        low = i === this.up.length - 1 ? this.down[i + 1] : this.up[i + 1];
      q.tMap.value = this.down[i].texture;
      q.tLow.value = low.texture;
      q.px.value.set(1 / low.width, 1 / low.height);
      this.draw(this.mUp, this.up[i]);
    }
    const e = this.mEnd.uniforms;
    e.exposure.value = this.exposure;
    e.time.value = this.time % 10;
    e.night.value = this.night;
    e.bloom.value = 0.035 + 0.06 * this.night;
    this.draw(this.mEnd, null);
    r.shadowMap.autoUpdate = auto;
  }
}

/** Leave an instanced mesh that is always far from the player out of the sharp, close shadow map. */
export function farOnly(m) {
  m.onBeforeShadow = (r, o, c, sc) => {
    m.userData.n = m.count;
    if (sc.right < 50) m.count = 0;
  };
  m.onAfterShadow = () => {
    m.count = m.userData.n;
  };
  return m;
}

/**
 * Two shadow maps for one sun: a sharp one around the player, a wide one for the street.
 * Light 0 is the sun, light 1 only carries the wide map and adds no light itself.
 */
export function patchSunShadows() {
  const C = THREE.ShaderChunk,
    a = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'),
    b = C.lights_fragment_begin.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )', a);
  if (a < 0 || b < 0) return;
  C.lights_fragment_begin =
    C.lights_fragment_begin.slice(0, a) +
    `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. ) {
    vec3 q0 = vDirectionalShadowCoord[ 0 ].xyz / vDirectionalShadowCoord[ 0 ].w, q1 = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w;
    vec2 e0 = abs( q0.xy - .5 ), e1 = abs( q1.xy - .5 ); float near = smoothstep( .5, .44, max( e0.x, e0.y ) ), far = smoothstep( .5, .42, max( e1.x, e1.y ) ), s0 = 1., s1 = 1.;
    DirectionalLightShadow d0 = directionalLightShadows[ 0 ], d1 = directionalLightShadows[ 1 ];
    if ( near > 0. ) s0 = getShadow( directionalShadowMap[ 0 ], d0.shadowMapSize, d0.shadowIntensity, d0.shadowBias, d0.shadowRadius, vDirectionalShadowCoord[ 0 ] );
    if ( near < 1. && far > 0. ) s1 = mix( 1., getShadow( directionalShadowMap[ 1 ], d1.shadowMapSize, d1.shadowIntensity, d1.shadowBias, d1.shadowRadius, vDirectionalShadowCoord[ 1 ] ), far );
    directLight.color *= mix( s1, s0, near );
  }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
` +
    C.lights_fragment_begin.slice(b);
  // Glass is almost a perfect mirror, and a sun or lamp seen in one came out thousands of times brighter than white:
  // one such pixel flashed white with a black rim. So lamps see a slightly rougher surface, and no pixel may exceed MAX_LIGHT.
  const soften = `#if defined( RE_Direct ) && defined( STANDARD )
  float trueRoughness = material.roughness; material.roughness = max( trueRoughness, .2 );
  #ifdef USE_CLEARCOAT
  float trueCoat = material.clearcoatRoughness; material.clearcoatRoughness = max( trueCoat, .16 );
  #endif
#endif
`,
    restore = `#if defined( RE_Direct ) && defined( STANDARD )
  material.roughness = trueRoughness;
  #ifdef USE_CLEARCOAT
  material.clearcoatRoughness = trueCoat;
  #endif
#endif
`;
  C.opaque_fragment += `\n#ifdef STANDARD
  gl_FragColor.rgb = mix( vec3( 0. ), min( gl_FragColor.rgb, vec3( ${MAX_LIGHT.toFixed(1)} ) ), greaterThanEqual( gl_FragColor.rgb, vec3( 0. ) ) ); // a value that is not a number becomes black
#endif`;
  // Lamps that do not reach a pixel cost it nothing.
  const c = C.lights_fragment_begin.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'),
    rest = (q) => q.replaceAll('\t\tRE_Direct( directLight', '\t\tif ( directLight.visible ) RE_Direct( directLight');
  const body = C.lights_fragment_begin,
    start = body.indexOf('IncidentLight directLight;');
  const indirect = body.indexOf('#if defined( RE_IndirectDiffuse )');
  if (start < 0 || indirect < 0) throw new Error('three.js changed its light code: see patchSunShadows');
  C.lights_fragment_begin =
    body.slice(0, start) + soften + rest(body.slice(start, c)) + body.slice(c, indirect) + restore + body.slice(indirect);
}
