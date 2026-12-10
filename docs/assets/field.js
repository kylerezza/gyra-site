/* gyra field. A Kalahari grass field at nightfall, printed like a screen print.
   Raw WebGL2: one fullscreen sky pass, one instanced draw for the grass, one sprite for her silhouette.
   No libraries. Scroll sets time of day (0 dusk, 1 night); the pointer leaves a fading trail that parts the grass. */
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = t => t * t * (3 - 2 * t);

/* ---------- colour: art-directed keys, blended in OKLab ---------- */
const KEYS = [
  { p: 0,   top: '#e0461f', hor: '#f2d48a', tip: '#9a3413', rim: '#f2d48a', far: '#e0461f', mid: '#9a3413', gnd: '#5e1d0a', rimK: .95, night: 0,   sunEl: 5.5 },
  { p: .25, top: '#9a3413', hor: '#e0461f', tip: '#5e1d0a', rim: '#f2d48a', far: '#c2531f', mid: '#5e1d0a', gnd: '#41180c', rimK: .8,  night: .1,  sunEl: -1.5 },
  { p: .5,  top: '#2b1f6e', hor: '#c2531f', tip: '#2b1f6e', rim: '#e0461f', far: '#6e2a5c', mid: '#2b1f6e', gnd: '#1c1450', rimK: .55, night: .55, sunEl: -9 },
  { p: .75, top: '#1c1450', hor: '#2b1f6e', tip: '#2b1f6e', rim: '#cbdee7', far: '#2b1f6e', mid: '#1c1450', gnd: '#140f38', rimK: .45, night: .9,  sunEl: -16 },
  { p: 1,   top: '#16110f', hor: '#1c1450', tip: '#2b1f6e', rim: '#cbdee7', far: '#1c1450', mid: '#16110f', gnd: '#0e0b26', rimK: .45, night: 1,   sunEl: -20 },
];
const hx = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const toL = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, toS = c => c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055;
function ok([r, g, b]) { r = toL(r); g = toL(g); b = toL(b); const l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s] }
function unok([L, A, B]) { const l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, s = (L - .0894841775 * A - 1.291485548 * B) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(v => clamp(toS(clamp(v)))) }
export const mixOK = (a, b, t) => { const A = ok(a), B = ok(b); return unok(A.map((v, i) => lerp(v, B[i], t))) };
export function keyAt(p) {
  let i = 0; while (i < KEYS.length - 2 && p > KEYS[i + 1].p) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = ss(clamp((p - a.p) / (b.p - a.p))), o = {};
  for (const k of ['top', 'hor', 'tip', 'rim', 'far', 'mid', 'gnd']) o[k] = mixOK(hx(a[k]), hx(b[k]), t);
  for (const k of ['rimK', 'night', 'sunEl']) o[k] = lerp(a[k], b[k], t); return o;
}

/* ---------- shaders ---------- */
const SKY_VS = `#version 300 es
out vec2 vN; void main(){ vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vN = p * 2.0 - 1.0; gl_Position = vec4(vN, 0.0, 1.0); }`;
const SKY_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o;
uniform vec3 uR, uU, uF, uBands[8], uGnd, uSun, uMoon; uniform vec2 uTan; uniform float uNight, uMoonV, uSunV, uTime, uSunHover, uCloud, uFlash, uBoltX, uMeteor; uniform vec4 uTorch; uniform sampler2D uGrain, uNoise;
float hash(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main(){
  vec3 d = normalize(uF + vN.x * uTan.x * uR + vN.y * uTan.y * uU); float y = d.y;
  float g = clamp(pow(max(y + .01, 0.0) / .55, .62), 0.0, .999) * 8.0;
  int bi = int(floor(g)); vec3 c = uBands[0]; for (int i = 1; i < 8; i++) if (i == bi) c = uBands[i];
  float sd = length(d - uSun), R = .13;
  c = mix(c, mix(c, vec3(.949, .831, .541), .2), step(sd, R * (1.9 + .25 * uSunHover)) * uSunV * uSunHover);
  c = mix(c, mix(c, vec3(.949, .831, .541), .32 + .12 * uSunHover), step(sd, R * (1.45 + .12 * uSunHover)) * uSunV);
  c = mix(c, vec3(.949, .831, .541), step(sd, R) * uSunV);
  c = mix(c, vec3(.984, .945, .863), step(sd, R * .4) * uSunV);
  float md = length(d - uMoon), mR = .085;
  c = mix(c, mix(c, vec3(.796, .871, .906), .22), step(md, mR * 2.5) * uMoonV);
  float seas = step(length(d - uMoon - vec3(.02, .025, 0)), mR * .38) + step(length(d - uMoon + vec3(.03, -.01, 0)), mR * .3) + step(length(d - uMoon - vec3(-.01, -.035, 0)), mR * .25);
  c = mix(c, mix(vec3(.984, .945, .863), vec3(.973, .906, .788), clamp(seas, 0.0, 1.0) * .6), step(md, mR) * uMoonV);
  float h = hash(floor(d * 300.0));
  c = mix(c, vec3(.984, .945, .863), step(.9972, h) * smoothstep(.03, .3, y) * uNight * (.6 + .4 * sin(uTime * (1.0 + h * 3.0) + h * 40.0)) * (1.0 - step(md, mR * 2.5) * uMoonV));
  // shooting stars: one every few seconds at night, a short printed streak
  float per = mix(4.7, 1.1, uMeteor), slot = floor(uTime / per), ph = fract(uTime / per);
  vec2 s0 = vec2(hash(vec3(slot, 1.0, 2.0)) * 1.6 - .8, .28 + hash(vec3(slot, 3.0, 4.0)) * .3);
  vec2 sv = normalize(vec2(-.8 + hash(vec3(slot, 5.0, 6.0)) * .4, -.45)) * .55;
  vec2 head = s0 + sv * ph, tail = head - sv * .22; vec2 pa = d.xy - tail, ba = head - tail;
  float hh = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); float sdist = length(pa - ba * hh);
  float on = step(ph, .16 + uMeteor * .2) * smoothstep(.55, .85, uNight) * step(.5 - uMeteor * .5, hash(vec3(slot, 7.0, 8.0))) * step(.05, y) * (1.0 - uCloud);
  c = mix(c, vec3(.984, .945, .863), (1.0 - smoothstep(.0012, .0035, sdist)) * hh * on);
  // printed storm clouds: two flat inks, lit along the edge by the sun, the moon, or lightning
  if (uCloud > .01 && y > -.02) {
    vec2 cp = d.xz / max(y + .06, .06) * .055;
    float v = texture(uNoise, cp + vec2(uTime * .006, uTime * .002)).r * .7 + texture(uNoise, cp * 2.3 - vec2(uTime * .011, 0)).r * .3;
    float thr = 1.02 - uCloud * .62, body = step(thr, v), edge = body * (1.0 - step(thr + .05, v));
    vec3 cd = mix(uBands[5] * .42, vec3(.086, .067, .059), .35 + uNight * .25), ce = mix(uBands[1], vec3(.949, .831, .541), .35 * (1.0 - uNight));
    c = mix(c, cd, body * smoothstep(-.02, .04, y)); c = mix(c, ce, edge * .85 * smoothstep(-.02, .04, y));
    c = mix(c, vec3(.82, .80, .98), body * uFlash * .65);
  }
  // lightning: a jagged printed bolt from the cloud base to the horizon
  { float sx = vN.x, sy = d.y, yy = clamp((.36 - sy) / .36, 0.0, 1.0) * 7.0, i0 = floor(yy), f = fract(yy);
    float x0 = uBoltX + (hash(vec3(i0, uBoltX * 13.0, 1.0)) - .5) * .11 * min(i0, 1.0), x1 = uBoltX + (hash(vec3(i0 + 1.0, uBoltX * 13.0, 1.0)) - .5) * .11;
    float dx = abs(sx - mix(x0, x1, f)), on = step(0.0, sy) * step(sy, .36) * step(.5, uFlash);
    c = mix(c, mix(c, vec3(.86, .84, 1.0), .6), (1.0 - smoothstep(.004, .03, dx)) * on);
    c = mix(c, vec3(.984, .945, .863), (1.0 - smoothstep(.003, .006, dx)) * on); }
  c = mix(c, mix(c, vec3(.86, .84, 1.0), .5), uFlash * .45 * step(0.0, y));
  if (y < 0.0) c = mix(uGnd, uGnd * .72, step(y, -.1));
  { float tl = length(gl_FragCoord.xy - uTorch.xy); float L = (step(tl, uTorch.z * .55) * .55 + step(tl, uTorch.z) * .45) * uTorch.w * step(y, 0.0);
    c = mix(c, c * 2.6 + vec3(.16, .12, .05), L * .7); }
  c *= .94 + .12 * texture(uGrain, gl_FragCoord.xy / 64.0 + vec2(floor(uTime * 12.0) * .37, 0)).r;
  o = vec4(c, 1.0);
}`;
const GRASS_VS = `#version 300 es
layout(location = 0) in vec2 aV; layout(location = 1) in vec4 aA; layout(location = 2) in vec4 aB;
uniform mat4 uVP; uniform float uTime, uWind; uniform sampler2D uNoise; uniform vec4 uTrail[8]; uniform vec3 uCam; uniform vec2 uLight; uniform vec4 uRipple;
out float vH, vShade, vSide, vDist;
void main(){
  float t = aV.y, h = aA.w, w = aB.x;
  vec3 root = vec3(aA.x, 0.0, aA.y); float camD = length(root.xz - uCam.xz);
  float fade = smoothstep(1.0, 3.2, camD); h *= fade; w *= fade;
  float c = cos(aA.z), s = sin(aA.z);
  vec3 p = vec3(aV.x * w * pow(1.0 - t, 0.85), t * h, 0.0); p = vec3(p.x * c, p.y, p.x * s);
  float gust = texture(uNoise, root.xz * .035 + vec2(uTime * .045, uTime * .018)).r;
  float sway = sin(uTime * 1.6 + aB.y) * .06 + sin(uTime * 3.1 + aB.y * 1.7) * .025;
  vec2 bend = normalize(vec2(.85, -.35)) * ((gust - .35) * .55 * uWind + sway * uWind + aB.w);
  { vec2 rd = root.xz - uRipple.xy; float age = uTime - uRipple.z; float ring = smoothstep(1.1, 0.0, abs(length(rd) - age * 5.0)) * exp(-age * 1.1) * uRipple.w; bend += normalize(rd + 1e-4) * ring * .9; }
  for (int i = 0; i < 8; i++) { vec2 dd = root.xz - uTrail[i].xy; bend += normalize(dd + 1e-4) * smoothstep(1.25, 0.0, length(dd)) * uTrail[i].w * .95; }
  float ang = clamp(length(bend), 0.0, 1.3) * t * t; vec2 bd = length(bend) > 1e-4 ? normalize(bend) : vec2(0);
  vec3 wp = root + vec3(p.x, 0.0, p.z) + vec3(bd.x * sin(ang) * p.y, cos(ang) * p.y, bd.y * sin(ang) * p.y);
  vH = t; vShade = aB.z; vDist = camD; vSide = aV.x * sign(dot(vec2(c, s), uLight) + 1e-3);
  gl_Position = uVP * vec4(wp, 1.0);
}`;
const GRASS_FS = `#version 300 es
precision highp float; in float vH, vShade, vSide, vDist; out vec4 o;
uniform vec3 uInk, uTip, uRim, uFar, uMid; uniform float uRimK, uTime, uFlash; uniform vec4 uTorch; uniform sampler2D uGrain;
void main(){
  vec3 c = uInk;
  c = mix(c, uMid, step(14.0, vDist + (vShade - .5) * 3.0));
  c = mix(c, uFar, step(28.0, vDist + (vShade - .5) * 5.0));
  c = mix(c, uTip, step(.78 + vShade * .12, vH) * (1.0 - step(14.0, vDist)) * .85);
  float fw = fwidth(vSide);
  float rim = smoothstep(.5 - fw * 1.8, .5 - fw * .7, vSide) * step(.35, vH) * (1.0 - step(18.0, vDist));
  c = mix(c, uRim, rim * uRimK);
  { float tl = length(gl_FragCoord.xy - uTorch.xy); float L = (step(tl, uTorch.z * .55) * .55 + step(tl, uTorch.z) * .45) * uTorch.w;
    vec3 lit = mix(vec3(.55, .42, .22), vec3(.95, .82, .55), step(.7, vH)); c = mix(c, mix(c, lit, .75), L * (.35 + .65 * vH)); }
  c = mix(c, mix(c, vec3(.75, .74, .95), .55), uFlash * .6 * step(.6, vH));
  c *= .94 + .12 * texture(uGrain, gl_FragCoord.xy / 64.0 + vec2(floor(uTime * 12.0) * .37, 0)).r;
  o = vec4(c, 1.0);
}`;
const FG_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform float uTime, uAspect, uH; uniform vec3 uInk;
float h1(float x){ return fract(sin(x * 91.17) * 43758.5453); }
void main(){
  vec2 uv = vN * .5 + .5; float x = uv.x * uAspect;
  float base = uH + .018 * sin(x * 2.3 + 1.0) + .012 * sin(x * 5.7);
  float top = base;
  for (int k = 0; k < 3; k++) { float N = 26.0 + float(k) * 17.0; float cx = x * N + float(k) * 3.7; float id = floor(cx); float f = fract(cx);
    float sway = sin(uTime * 1.3 + id * .7) * .18 * (1.0 - f);
    float tri = 1.0 - abs((f + sway * .3) * 2.0 - 1.0); float hgt = (.035 + .07 * h1(id + float(k) * 13.0)) * (1.0 - float(k) * .25);
    top = max(top, base + pow(clamp(tri, 0.0, 1.0), 2.4) * hgt); }
  if (uv.y > top) discard; o = vec4(uInk, 1.0);
}`;
const RAIN_FS = `#version 300 es
precision highp float; in vec2 vN; out vec4 o; uniform float uTime, uAspect, uRain;
float h1(float x){ return fract(sin(x * 91.17) * 43758.5453); }
float layer(vec2 uv, float n, float sp, float len){ vec2 q = vec2(uv.x * uAspect + uv.y * .22, uv.y); float col = floor(q.x * n), fx = fract(q.x * n);
  float hh = h1(col); float yy = fract(q.y * (1.2 + hh) + uTime * sp * (.8 + hh * .5) + hh * 7.0);
  return step(fx, .09) * step(yy, len) * step(hh, uRain * 1.1); }
void main(){ vec2 uv = vN * .5 + .5; float a = layer(uv, 70.0, 1.6, .16) * .5 + layer(uv + .37, 140.0, 1.1, .1) * .3;
  float k = a * uRain; o = vec4(vec3(.86, .84, .95) * k + vec3(.03, .025, .06) * .0, k + uRain * .12) * vec4(1, 1, 1, 1); o.rgb += vec3(0) ; }`;
const PT_VS = `#version 300 es
layout(location = 0) in vec4 aP; uniform mat4 uVP; uniform float uTime, uNight, uDpr; out float vA; out float vN;
void main(){ gl_Position = uVP * vec4(aP.xyz, 1.0); float dist = max(gl_Position.w, .3);
  float flick = uNight > .5 ? .45 + .55 * pow(.5 + .5 * sin(uTime * (1.3 + aP.w * 2.0) + aP.w * 40.0), 3.0) : .7 + .3 * sin(uTime * .8 + aP.w * 9.0);
  vA = flick; vN = uNight; gl_PointSize = (uNight > .5 ? 9.0 : 4.5) * (2.2 / dist + .25) * uDpr; }`;
const PT_FS = `#version 300 es
precision highp float; in float vA; in float vN; out vec4 o;
void main(){ vec2 q = gl_PointCoord - .5; float r = length(q); float core = smoothstep(.5, .0, r);
  vec3 c = mix(vec3(.98, .86, .55), vec3(.85, 1.0, .23), step(.5, vN));
  float a = (vN > .5 ? core * core + smoothstep(.2, .0, r) : smoothstep(.5, .3, r)) * vA * (vN > .5 ? 1.0 : .55);
  o = vec4(c * a, a); }`;
const SPR_VS = `#version 300 es
layout(location = 0) in vec2 aQ; uniform mat4 uVP; uniform vec3 uPos, uR; uniform vec2 uSize; uniform float uFlip, uRot; out vec2 vUv; out float vY;
void main(){ vec2 q = vec2(aQ.x - .5, aQ.y - .5) * uSize; float cr = cos(uRot), sr = sin(uRot); q = vec2(q.x * cr - q.y * sr, q.x * sr + q.y * cr);
  vec3 wp = uPos + uR * q.x + vec3(0, 1, 0) * (q.y + uSize.y * .5); vY = wp.y;
  vUv = vec2(uFlip > .5 ? 1.0 - aQ.x : aQ.x, 1.0 - aQ.y); gl_Position = uVP * vec4(wp, 1.0); }`;
const SPR_FS = `#version 300 es
precision highp float; in vec2 vUv; in float vY; out vec4 o; uniform sampler2D uTex; uniform float uA, uLit, uClip, uEyeK, uFlash; uniform vec3 uAmb; uniform vec4 uTorch, uEyes; uniform vec2 uSize;
void main(){ vec4 t = texture(uTex, vUv); if (t.a * uA < .5 || (uClip > .5 && vY < 0.0)) discard; vec3 c = t.rgb / max(t.a, 1e-3);
  if (uLit > .5) {
    float tl = length(gl_FragCoord.xy - uTorch.xy); float L = (step(tl, uTorch.z * .55) * .55 + step(tl, uTorch.z) * .45) * uTorch.w;
    c = c * (uAmb + (1.0 - uAmb) * L) + c * uFlash * .6;
    vec2 ar = vec2(uSize.x / uSize.y, 1.0); float e = min(length((vUv - uEyes.xy) * ar), length((vUv - uEyes.zw) * ar));
    float g = (1.0 - smoothstep(.012, .026, e)) * uEyeK; c = mix(c, vec3(.85, 1.0, .35), g);
    c = mix(c, vec3(.98, 1.0, .85), (1.0 - smoothstep(.0, .008, e)) * uEyeK);
  }
  o = vec4(c, 1.0); }`;

/* ---------- tiny math ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l) }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function viewProj(eye, target, fovY, aspect, near, far) {
  const F = norm(sub(target, eye)), R = norm(cross(F, [0, 1, 0])), U = cross(R, F);
  const f = 1 / Math.tan(fovY / 2), nf = 1 / (near - far);
  const P = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
  const V = [R[0], U[0], -F[0], 0, R[1], U[1], -F[1], 0, R[2], U[2], -F[2], 0, -dot(R, eye), -dot(U, eye), dot(F, eye), 1];
  const M = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += P[k * 4 + r] * V[c * 4 + k]; M[c * 4 + r] = s }
  return { M, F, R, U, tanY: Math.tan(fovY / 2), tanX: Math.tan(fovY / 2) * aspect };
}
function tex(gl, w, h, data) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, data); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return t }
function valueNoise(n) { const d = new Uint8Array(n * n), R = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let v = 0, a = .5, fr = 1 / 32; for (let o = 0; o < 4; o++) { const per = n * fr, fx = x * fr, fy = y * fr, ix = Math.floor(fx), iy = Math.floor(fy), tx = ss(fx - ix), ty = ss(fy - iy), c = (a2, b2) => R(((a2 % per) + per) % per, ((b2 % per) + per) % per); v += a * lerp(lerp(c(ix, iy), c(ix + 1, iy), tx), lerp(c(ix, iy + 1), c(ix + 1, iy + 1), tx), ty); a *= .5; fr *= 2 } d[y * n + x] = v * 255 } return d }
function grainNoise(n) { const d = new Uint8Array(n * n); let s = 9; for (let i = 0; i < d.length; i++) { s = (s * 16807) % 2147483647; d[i] = s % 256 } return d }

export function createField(canvas, opts = {}) {
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches, mobile = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  const gl = canvas.getContext('webgl2', { antialias: !mobile, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const prog = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); return null } gl.attachShader(p, s) } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(p)); return null } const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i); u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name) } return { p, u } };
  const sky = prog(SKY_VS, SKY_FS), grass = prog(GRASS_VS, GRASS_FS), spr = prog(SPR_VS, SPR_FS), fg = prog(SKY_VS, FG_FS), pts = prog(PT_VS, PT_FS), rain = prog(SKY_VS, RAIN_FS);
  if (!sky || !grass || !spr || !fg) return null;
  const noiseT = tex(gl, 128, 128, valueNoise(128)), grainT = tex(gl, 64, 64, grainNoise(64));

  // one blade, many instances
  const MAX = opts.count || (mobile ? 13000 : (navigator.hardwareConcurrency || 4) >= 8 ? 52000 : 30000);
  const SEG = 6, bv = [], bi = [];
  for (let i = 0; i <= SEG; i++) { const t = i / SEG; bv.push(-.5, t, .5, t); if (i < SEG) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  const inst = new Float32Array(MAX * 8); let sd0 = 7; const rnd = () => (sd0 = (sd0 * 16807) % 2147483647) / 2147483647;
  const Z0 = opts.near ?? 7, Z1 = opts.far ?? -46, X0 = opts.width || 26;
  for (let i = 0; i < MAX; i++) { const z = lerp(Z0, Z1, Math.pow(rnd(), .85)), spread = X0 * (.35 + .65 * (Z0 - z) / (Z0 - Z1)) + 4, x = (rnd() - .5) * 2 * spread; const cl = (v => v - Math.floor(v))(Math.sin(Math.floor(x * .5) * 12.9 + Math.floor(z * .5) * 78.2) * 43758.5);
    inst.set([x, z, rnd() * Math.PI, (.42 + rnd() * .5) * (.8 + cl * .5), .045 + rnd() * .035, rnd() * 6.283, rnd(), (cl - .5) * .25], i * 8) }
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(bv), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, inst, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0); gl.vertexAttribDivisor(1, 1);
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16); gl.vertexAttribDivisor(2, 1);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(bi), gl.STATIC_DRAW);
  const svao = gl.createVertexArray(); gl.bindVertexArray(svao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const emptyVao = gl.createVertexArray(); gl.bindVertexArray(null);
  // pollen and fireflies: a small CPU-moved swarm, uploaded each frame
  const NP = opts.particles ?? (mobile ? 70 : 150), PP = new Float32Array(NP * 4), PV = new Float32Array(NP * 3);
  const pvao = gl.createVertexArray(); gl.bindVertexArray(pvao); const pbuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferData(gl.ARRAY_BUFFER, PP.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
  let pInit = false; const ripple = [0, 0, -99, 0];

  // sprites: her silhouette, rasterised from SVG, standing in the world so grass can hide her feet
  const sprites = [];
  function sprite(svg, pos, size, o = {}) {
    const s = { pos, size, a: 1, t: null, ready: false, flip: 0, rot: 0, lit: !!o.lit, clip: !!o.clip, eyes: o.eyes || [0, 0, 0, 0], eyeK: 0 }, img = new Image();
    img.onload = () => { s.t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); s.ready = true };
    img.src = svg.startsWith('<') ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg) : svg; sprites.push(s); return s;
  }

  const state = { p: 0, pc: 0, mx: 0, my: 0, hover: false, look: [0, 0], t: 0, count: MAX, active: true, cam: null, pOn: true, cloud: 0, rain: 0, wind: 1, flash: 0, boltX: 0, meteor: 0, torch: [0, 0, 0, 0], amb: [.16, .15, .3], up: null };
  const trail = new Float32Array(32); let trI = 0, trLast = 0, px = null, py = null;
  function ground(nx, ny) { const c = state.cam; if (!c) return null; const d = norm([0, 1, 2].map(i => c.F[i] + nx * c.tanX * c.R[i] + ny * c.tanY * c.U[i])); if (d[1] >= -1e-3) return null; const t = -c.eye[1] / d[1]; return [c.eye[0] + d[0] * t, c.eye[2] + d[2] * t] }
  function pointer(x, y) {
    const r = canvas.getBoundingClientRect(); state.mx = (x - r.left) / r.width * 2 - 1; state.my = -((y - r.top) / r.height * 2 - 1); state.hover = true;
    const sp = Math.min(1, Math.hypot(x - (px ?? x), y - (py ?? y)) / 40); px = x; py = y;
    if (sp > .05 && state.t - trLast > .03) { const g = ground(state.mx, state.my); if (g) { trLast = state.t; trail.set([g[0], g[1], 0, .35 + sp * .65], (trI++ % 8) * 4) } }
  }
  addEventListener('pointermove', e => pointer(e.clientX, e.clientY), { passive: true });
  addEventListener('pointerdown', e => { pointer(e.clientX, e.clientY); const g = ground(state.mx, state.my); if (g && !RM && !(e.target && e.target.closest && e.target.closest('a,button,input,label'))) { ripple[0] = g[0]; ripple[1] = g[1]; ripple[2] = state.t; ripple[3] = 1 } if (g) trail.set([g[0], g[1], 0, 1], (trI++ % 8) * 4) }, { passive: true });

  let W = 1, H = 1; const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5);
  function resize() { W = canvas.clientWidth || innerWidth; H = canvas.clientHeight || innerHeight; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr) }
  let rT = 0; new ResizeObserver(() => { clearTimeout(rT); rT = setTimeout(resize, 120) }).observe(canvas); resize();
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; canvas.parentElement && canvas.parentElement.classList.remove('live') });
  function project(x, y, z) { const M = state.cam.M; const cx = M[0] * x + M[4] * y + M[8] * z + M[12], cy = M[1] * x + M[5] * y + M[9] * z + M[13], cw = M[3] * x + M[7] * y + M[11] * z + M[15]; return { x: (cx / cw * .5 + .5) * W, y: (-cy / cw * .5 + .5) * H, behind: cw <= 0 } }

  let frameCb = null, last = performance.now(), slowT = 0, fastT = 0, firstCb = opts.onFirstFrame;
  const sunD = [0, 0, -1], moonD = [0, 0, -1], bands = new Float32Array(24);
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || !state.active || lost) { last = now; return }
    const dtRaw = (now - last) / 1000; if (mobile && dtRaw < 1 / 32) return; // phones: 30fps is plenty for grass
    const dt = Math.min(.05, dtRaw); last = now; state.t += dt;
    // governor: drop blades first, recover slowly (hysteresis)
    const budget = mobile ? 1 / 22 : 1 / 40;
    if (dtRaw > budget) { slowT += dtRaw; fastT = 0 } else { fastT += dtRaw; slowT = Math.max(0, slowT - dtRaw * .3) }
    if (slowT > 1) { state.count = Math.max(3000, Math.round(state.count * .72)); slowT = 0 }
    if (fastT > 4 && state.count < MAX) { state.count = Math.min(MAX, Math.round(state.count * 1.12)); fastT = 0 }
    state.pc = RM ? state.p : lerp(state.pc, state.p, 1 - Math.pow(.0009, dt));
    const p = state.pc, K = keyAt(p);
    const tx = state.hover ? state.mx : 0, ty = state.hover ? state.my : 0; state.look[0] = lerp(state.look[0], tx, RM ? 1 : .04); state.look[1] = lerp(state.look[1], ty, RM ? 1 : .04);
    const sink = ss(clamp((p - .2) / .2)) * .22, up = opts.up ? opts.up(p) : ss(clamp((p - .5) / .15)) - ss(clamp((p - .72) / .12)) * .6;
    const eye = [state.look[0] * .25, .66 - sink + up * .05, 6 - p * 9];
    const target = [state.look[0] * 1.2, (opts.lookY ?? 2.9) - sink * .5 + state.look[1] * .25 + up * 2.2, eye[2] - 20];
    const portrait = W < H, C = viewProj(eye, target, (portrait ? 62 : 42) * Math.PI / 180, W / H, .05, 200); C.eye = eye; state.cam = C;
    const el = K.sunEl * Math.PI / 180; sunD.splice(0, 3, ...norm([opts.sunX ?? (portrait ? .1 : .3), Math.sin(el), -Math.cos(el)]));
    const moonV = ss(clamp((p - .44) / .14)), mel = lerp(-6, portrait ? 30 : 13, moonV) * Math.PI / 180; moonD.splice(0, 3, ...norm([opts.moonX ?? (portrait ? .34 : .4), Math.sin(mel), -Math.cos(mel)]));
    for (let i = 0; i < 8; i++) trail[i * 4 + 3] = Math.max(0, trail[i * 4 + 3] - dt * 1.6);
    state.flash = Math.max(0, state.flash - dt * 2.4);
    const TX = state.torch[0] * dpr, TY = (H - state.torch[1]) * dpr, TR = state.torch[2] * dpr, TW = RM ? Math.min(1, state.torch[3]) : state.torch[3];
    { const sp = project(eye[0] + sunD[0] * 100, eye[1] + sunD[1] * 100, eye[2] + sunD[2] * 100); const px2 = (state.mx * .5 + .5) * W, py2 = (-state.my * .5 + .5) * H;
      const over = state.hover && !sp.behind && Math.hypot(px2 - sp.x, py2 - sp.y) < Math.min(W, H) * .16 ? 1 : 0; state.sunHover = lerp(state.sunHover || 0, over, .08); state.sunScreen = sp; }
    frameCb && frameCb(state, K, dt);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // sky
    gl.disable(gl.DEPTH_TEST); gl.useProgram(sky.p); gl.bindVertexArray(emptyVao); const U = sky.u;
    gl.uniform3fv(U.uR, C.R); gl.uniform3fv(U.uU, C.U); gl.uniform3fv(U.uF, C.F); gl.uniform2f(U.uTan, C.tanX, C.tanY);
    for (let i = 0; i < 8; i++) bands.set(mixOK(K.hor, K.top, i / 7), i * 3); gl.uniform3fv(U.uBands, bands);
    gl.uniform3fv(U.uGnd, K.gnd); gl.uniform3fv(U.uSun, sunD); gl.uniform3fv(U.uMoon, moonD); gl.uniform1f(U.uNight, K.night); gl.uniform1f(U.uMoonV, moonV); gl.uniform1f(U.uSunV, 1 - ss(clamp((p - .22) / .1))); gl.uniform1f(U.uTime, RM ? 0 : state.t); gl.uniform1f(U.uSunHover, state.sunHover || 0); gl.uniform1f(U.uCloud, state.cloud); gl.uniform1f(U.uFlash, state.flash); gl.uniform1f(U.uBoltX, state.boltX); gl.uniform1f(U.uMeteor, state.meteor); gl.uniform4f(U.uTorch, TX, TY, TR, TW);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, grainT); gl.uniform1i(U.uGrain, 1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noiseT); gl.uniform1i(U.uNoise, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    // grass
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(grass.p); gl.bindVertexArray(vao); const G = grass.u;
    gl.uniformMatrix4fv(G.uVP, false, C.M); gl.uniform1f(G.uTime, RM ? 0 : state.t); gl.uniform4f(G.uRipple, ripple[0], ripple[1], ripple[2], ripple[3]); gl.uniform1f(G.uWind, RM ? 0 : state.wind); gl.uniform1f(G.uFlash, state.flash); gl.uniform4f(G.uTorch, TX, TY, TR, TW); gl.uniform3fv(G.uCam, eye); gl.uniform4fv(G.uTrail, trail);
    const lv = K.night > .5 ? moonD : sunD, ll = Math.hypot(lv[0], lv[2]) || 1; gl.uniform2f(G.uLight, lv[0] / ll, lv[2] / ll);
    gl.uniform3f(G.uInk, .086, .067, .059); gl.uniform3fv(G.uTip, K.tip); gl.uniform3fv(G.uRim, K.rim); gl.uniform3fv(G.uFar, K.far); gl.uniform3fv(G.uMid, K.mid); gl.uniform1f(G.uRimK, K.rimK);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, noiseT); gl.uniform1i(G.uNoise, 0); gl.uniform1i(G.uGrain, 1);
    gl.drawElementsInstanced(gl.TRIANGLES, bi.length, gl.UNSIGNED_SHORT, 0, state.count);
    // sprites
    if (!RM && NP && state.pOn) {
      const night = K.night > .5, mxp = (state.mx * .5 + .5) * W, myp = (-state.my * .5 + .5) * H;
      const spawn = i => { PP[i * 4] = eye[0] + (Math.random() - .5) * 12; PP[i * 4 + 1] = .15 + Math.random() * 1.6; PP[i * 4 + 2] = eye[2] - 1.5 - Math.random() * 11; PP[i * 4 + 3] = Math.random(); PV.fill(0, i * 3, i * 3 + 3) };
      if (!pInit) { for (let i = 0; i < NP; i++) spawn(i); pInit = true }
      for (let i = 0; i < NP; i++) {
        const o = i * 4, v = i * 3, sd2 = PP[o + 3] * 40;
        PV[v] += Math.sin(state.t * .7 + sd2) * .0009 + (night ? 0 : .0012); PV[v + 1] += Math.sin(state.t * .9 + sd2 * 1.3) * .0007; PV[v + 2] += Math.cos(state.t * .5 + sd2) * .0007;
        if (state.hover) { const sp = project(PP[o], PP[o + 1], PP[o + 2]); const dx = mxp - sp.x, dy = myp - sp.y, d = Math.hypot(dx, dy);
          if (!sp.behind && d < 170) { const k = (1 - d / 170) * .004, tx = -dy / (d + 1), ty = dx / (d + 1);
            const ax = night ? (dx / (d + 1) * .5 + tx) : (-dx / (d + 1) + tx * .6), ay = night ? (dy / (d + 1) * .5 + ty) : (-dy / (d + 1) + ty * .6);
            for (let j = 0; j < 3; j++) PV[v + j] += (C.R[j] * ax - C.U[j] * ay) * k } }
        for (let j = 0; j < 3; j++) { PV[v + j] *= .965; PP[o + j] += PV[v + j] }
        if (PP[o + 1] < .05 || PP[o + 1] > 2.4 || Math.abs(PP[o] - eye[0]) > 8 || PP[o + 2] > eye[2] - .8 || PP[o + 2] < eye[2] - 14) spawn(i);
      }
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      gl.useProgram(pts.p); gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER, pbuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, PP);
      gl.uniformMatrix4fv(pts.u.uVP, false, C.M); gl.uniform1f(pts.u.uTime, state.t); gl.uniform1f(pts.u.uNight, K.night); gl.uniform1f(pts.u.uDpr, dpr);
      gl.drawArrays(gl.POINTS, 0, NP); gl.depthMask(true); gl.disable(gl.BLEND);
    }
    if (sprites.length) { gl.useProgram(spr.p); gl.bindVertexArray(svao); const S = spr.u; gl.uniformMatrix4fv(S.uVP, false, C.M); gl.uniform3fv(S.uR, C.R);
      gl.uniform4f(S.uTorch, TX, TY, TR, TW); gl.uniform3fv(S.uAmb, state.amb); gl.uniform1f(S.uFlash, state.flash);
      for (const s of sprites) { if (!s.ready || s.a <= 0) continue; gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, s.t); gl.uniform1i(S.uTex, 2); gl.uniform3fv(S.uPos, s.pos); gl.uniform2fv(S.uSize, s.size); gl.uniform1f(S.uA, s.a);
        gl.uniform1f(S.uFlip, s.flip ? 1 : 0); gl.uniform1f(S.uRot, s.rot); gl.uniform1f(S.uLit, s.lit ? 1 : 0); gl.uniform1f(S.uClip, s.clip ? 1 : 0); gl.uniform4fv(S.uEyes, s.eyes); gl.uniform1f(S.uEyeK, s.eyeK); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) } }
    if (state.rain > .01 && rain) { gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(rain.p); gl.bindVertexArray(emptyVao);
      gl.uniform1f(rain.u.uTime, RM ? 0 : state.t); gl.uniform1f(rain.u.uAspect, W / H); gl.uniform1f(rain.u.uRain, state.rain); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND) }
    gl.disable(gl.DEPTH_TEST); gl.useProgram(fg.p); gl.bindVertexArray(emptyVao); gl.uniform1f(fg.u.uTime, RM ? 0 : state.t); gl.uniform1f(fg.u.uAspect, W / H); gl.uniform1f(fg.u.uH, opts.fgH ?? (portrait ? .05 : .07)); gl.uniform3f(fg.u.uInk, .086, .067, .059); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    if (firstCb) { firstCb(); firstCb = null }
  }
  requestAnimationFrame(frame);
  return { state, project, sprite, ground, setProgress(p) { state.p = clamp(p) }, jump(p) { state.p = state.pc = clamp(p) }, onFrame(cb) { frameCb = cb }, keyAt, sunDir: sunD, moonDir: moonD, max: MAX, setActive(a) { state.active = a }, strike(nx) { state.flash = 1; state.boltX = nx } };
}
