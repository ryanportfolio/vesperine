// Small WebGL2 kit shared by every module. Column-major Float32Array(16) matrices, right-handed, +Y up, metres.
export const FULL_VS = `#version 300 es
out vec2 vUv; void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); vUv=p; gl_Position=vec4(p*2.-1.,0.,1.); }`;

// Compiles without blocking where KHR_parallel_shader_compile exists. await program(...) -> {p, u}; u.name is a location.
// Without it (Firefox) a link holds up everything queued behind it, the page's other canvases and its frames too. So there they go
// one at a time (small ones a few together), each behind a fence, and nothing is asked before the fence has passed.
export const parallel = (gl) => !!gl.getExtension('KHR_parallel_shader_compile');
const queue = []; let linking = false;
export function program(gl, vs, fs, name = 'program') { if (parallel(gl)) return finish(gl, start(gl, vs, fs), name); return new Promise((ok, no) => { queue.push({ gl, vs, fs: strict(fs), name, ok, no }); if (!linking) { linking = true; Promise.resolve().then(pump); } }); }
// isnan() anywhere in a shader makes ANGLE ask the D3D compiler for strict maths. That skips its slowest optimisations: a quarter to 40 percent off the link of the large programs.
const strict = (fs) => { const out = fs.match(/out vec4 (\w+);/), end = fs.lastIndexOf('}'); return out ? `${fs.slice(0, end)} if(isnan(gl_FragCoord.x)) ${out[1]}=vec4(0.); }` : fs; };
async function pump() {
  while (queue.length) {
    const gl = queue[0].gl, jobs = []; let size = 0; while (queue.length && queue[0].gl === gl && (!jobs.length || size + queue[0].fs.length < 2600)) { size += queue[0].fs.length; jobs.push(queue.shift()); }
    const made = jobs.map((j) => start(gl, j.vs, j.fs)), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); do await new Promise((r) => setTimeout(r, 4)); while (f && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) === gl.UNSIGNALED); gl.deleteSync(f);
    jobs.forEach((j, i) => finish(gl, made[i], j.name).then(j.ok, j.no)); await new Promise((r) => setTimeout(r, 0)); // whoever waited sets its program up first: a question asked during the next link would stand still until that is done
  }
  linking = false;
}
function start(gl, vs, fs) {
  const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s.trim()); gl.compileShader(o); return o; };
  const v = mk(gl.VERTEX_SHADER, vs), f = mk(gl.FRAGMENT_SHADER, fs), p = gl.createProgram();
  gl.attachShader(p, v); gl.attachShader(p, f); gl.linkProgram(p); return { p, v, f };
}
async function finish(gl, { p, v, f }, name) {
  const ext = gl.getExtension('KHR_parallel_shader_compile');
  if (ext) while (!gl.isContextLost() && !gl.getProgramParameter(p, ext.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 4));
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
    throw new Error(`${name}: ${gl.getShaderInfoLog(v) || ''}${gl.getShaderInfoLog(f) || ''}${gl.getProgramInfoLog(p) || ''}`);
  gl.deleteShader(v); gl.deleteShader(f);
  const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) || 0;
  for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a.replace(/\[0\]$/, '')] = gl.getUniformLocation(p, a); }
  return { p, u };
}

// HDR colour target. depth: true adds a depth buffer; samples > 0 makes it multisampled, resolve() blits into .tex.
export function target(gl, w, h, { depth = false, samples = 0, format = gl.RGBA16F, filter = gl.LINEAR } = {}) {
  const t = { w, h, samples, tex: gl.createTexture(), fbo: gl.createFramebuffer(), ms: null, rbs: [] };
  gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texStorage2D(gl.TEXTURE_2D, 1, format, w, h);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
  const rb = (fmt, at) => { const r = gl.createRenderbuffer(); t.rbs.push(r); gl.bindRenderbuffer(gl.RENDERBUFFER, r); samples ? gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, fmt, w, h) : gl.renderbufferStorage(gl.RENDERBUFFER, fmt, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, at, gl.RENDERBUFFER, r); };
  if (samples) { t.ms = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms); rb(format, gl.COLOR_ATTACHMENT0); }
  if (depth) rb(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT);
  t.bind = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.ms || t.fbo); gl.viewport(0, 0, w, h); };
  t.resolve = () => { if (!t.ms) return; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, t.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, t.fbo); gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT, gl.NEAREST); };
  t.dispose = () => { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fbo); if (t.ms) gl.deleteFramebuffer(t.ms); t.rbs.forEach((r) => gl.deleteRenderbuffer(r)); };
  return t;
}

export const v3 = {
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix: (a, b, t) => a.map((x, i) => x + (b[i] - x) * t),
};
export const m4 = {
  perspective(fovY, aspect, near, far) { const f = 1 / Math.tan(fovY / 2), d = 1 / (near - far); return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * d, -1, 0, 0, 2 * far * near * d, 0]); },
  lookAt(eye, at, up = [0, 1, 0], roll = 0) {
    const z = v3.norm(v3.sub(eye, at)); let x = v3.norm(v3.cross(up, z)), y = v3.cross(z, x);
    if (roll) { const c = Math.cos(roll), s = Math.sin(roll), X = v3.add(v3.mul(x, c), v3.mul(y, s)); y = v3.add(v3.mul(y, c), v3.mul(x, -s)); x = X; }
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -v3.dot(x, eye), -v3.dot(y, eye), -v3.dot(z, eye), 1]);
  },
  mul(a, b, o = new Float32Array(16)) { for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3]; return o; },
  // view matrix of the scene mirrored in the water plane y = 0 (flips winding: swap cull face)
  mirrorY(view) { const o = new Float32Array(view); for (let r = 0; r < 4; r++) o[4 + r] = -o[4 + r]; return o; },
};

// mulberry32: every module seeds its own so builds are repeatable
export const rng = (s) => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// Even frame pacing: matches native display refresh up to 150 Hz (60 -> 60, 100 -> 100, 120 -> 120, 144 -> 144, 240 -> 120).
// Calling tick.setHalf(true) on >= 85 Hz panels halves the cadence cleanly (100 -> 50, 120 -> 60, 144 -> 72, 240 -> 60) before lowering resolution.
export function pacer() {
  let last = 0, n = 0, div = 1, lower = 0; const gaps = [];
  const update = () => {
    const hz = tick.hz, fullDiv = Math.max(1, Math.ceil(hz / 154));
    div = tick.half && hz >= 85 ? Math.max(2, Math.ceil(hz / 77)) : fullDiv;
    tick.aim = div > 1 ? (div * 1000) / hz : 0;
    tick.full = (fullDiv * 1000) / hz;
    tick.target = div > 1 ? Math.min(24, (div * 1000) / hz) : hz >= 55 ? 1000 / hz : 16.7;
  };
  const tick = (now) => {
    if (last) { gaps.push(now - last); if (gaps.length > 24) gaps.shift(); }
    last = now;
    if (gaps.length >= 12 && n % 12 === 0) {
      // Lower quartile tracks true display refresh even when ~50% of callbacks miss vsync under load.
      // A browser that rounds its clock against fingerprinting gives gaps of nothing and of whole steps: there the mean counts.
      const low = [...gaps].sort((a, b) => a - b)[gaps.length >> 2], gap = low >= 3 ? low : gaps.reduce((a, b) => a + b) / gaps.length;
      // A slower reading has to last: under load every frame comes late, and the screen would pass for one of half the rate before the engine can answer.
      lower = gap > 0 && 1000 / gap < tick.hz * 0.92 ? lower + 1 : 0;
      if (gap > 0 && (!lower || lower > 4)) { tick.hz = 1000 / gap; lower = 0; update(); }
    }
    return n++ % div === 0;
  };
  tick.aim = 0; tick.hz = 60; tick.full = 16.7; tick.target = 16.7; tick.half = false;
  tick.setHalf = (on) => { tick.half = !!on; update(); };
  return tick; // aim: milliseconds between drawn frames when display frames are skipped, 0 at native rate
}
