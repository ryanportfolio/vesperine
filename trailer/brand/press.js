import { liveFragment, offlineFragment } from './plate.js';

const ROW_COUNT = 19;
const VERTEX = `#version 300 es
uniform vec2 uVP;out vec2 vP;void main(){vec2 u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vP=vec2(u.x*uVP.x,(1.-u.y)*uVP.y);gl_Position=vec4(u*2.-1.,0.,1.);}`;

const S = (a, b, x) => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

export const layout = (film, out = {}) => {
  const w = film.clientWidth,
    h = film.clientHeight,
    phone = w <= 820 && h > w;
  const margin = phone ? (w < 420 ? 15 : 25) : w * (w > 2100 ? 0.06 : 0.05),
    mast = Math.min(w - 2 * margin, h * 2.5);
  const pitch = (mast * 14) / 1296,
    x = (w - mast) / 2 + (8 * pitch) / 14,
    y = phone ? (w * 22) / 390 : Math.min((w * 80) / 1440, h * 0.15);
  const top = Math.max(
    y + pitch * (ROW_COUNT + 1),
    phone ? (w * 105.64) / 390 : Math.min((w * 373.94) / 1440, h * 0.6),
  );
  const available = Math.max(
    1,
    h - top - (phone ? Math.min(75, (h * 45) / 844) : Math.min(50, (h * 50) / 810)),
  );
  const ratio = phone ? 540 / 1040 : 2592 / 772;
  const height = Math.min(available, mast / (phone ? 0.519 : 2.3)),
    width = phone ? Math.min(mast, height * 0.8) : mast;
  const native = Math.abs(width / height / ratio - 1) < 0.0002;
  const artH = native ? height : phone ? Math.max(height, width / ratio) : height,
    artW = native ? width : artH * ratio;
  const side = Math.max(artW * 0.16, (width - artW * 0.68) / 2),
    artTop = (height - artH) * 0.54;
  const source = phone ? [360, 693.36] : [1296, 386.06],
    markScale = Math.max(0.68, Math.min(1.15, width / source[0]));
  out.w = w;
  out.h = h;
  out.phone = phone;
  out.pitch = pitch;
  out.x = x;
  out.y = y;
  out.left = (w - width) / 2;
  out.top = top;
  out.width = width;
  out.height = height;
  out.artW = artW;
  out.artH = artH;
  out.artTop = artTop;
  out.side = side;
  out.source = source;
  out.markScale = markScale;
  return out;
};

function startProgram(gl, fragSrc) {
  const vs = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vs, VERTEX);
  gl.compileShader(vs);
  const fs = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(fs, fragSrc);
  gl.compileShader(fs);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  return { program, vs, fs };
}

function finishProgram(gl, pending, uniformNames) {
  const { program, vs, fs } = pending;
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const msg = gl.getProgramInfoLog(program) || gl.getShaderInfoLog(fs) || gl.getShaderInfoLog(vs) || 'WebGL link failed';
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    gl.deleteProgram(program);
    throw Error(msg);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  gl.useProgram(program);
  const loc = {};
  for (const name of uniformNames) loc[name] = gl.getUniformLocation(program, name);
  return { program, loc };
}

function uploadGrain(gl, textures, unit) {
  let seed = 19491;
  const grain = new Uint8Array(128 * 128);
  for (let i = 0; i < grain.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    grain[i] = seed >>> 24;
  }
  gl.activeTexture(gl.TEXTURE0 + unit);
  const tex = gl.createTexture();
  textures.push(tex);
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 128, 128, 0, gl.RED, gl.UNSIGNED_BYTE, grain);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  gl.generateMipmap(gl.TEXTURE_2D);
}

function uploadTimeUniforms(gl, loc, g, time) {
  const align = S(3.54, 5.59, time),
    loose = 1 - align;
  const sweep = S(-1, 3.8, time);
  const c0 = Math.max(0, Math.min(1, (time - 0.68) / 0.64));
  const clock = time - 0.65 * (Math.max(time - 1.32, 0) + 0.64 * c0 * c0 * 0.5);
  const nearFilm = 1 - S(-0.7, 3.38, time);
  const rotA = -0.51 + 0.13 * sweep;
  const travel = S(1.45, 4.04, time);
  const bendSum = travel > 0 ? travel * (0.19 * Math.sin(-0.53 * clock) + 0.08 * Math.sin(0.17 * clock)) : 0;
  const winding = S(2.04, 3.52, time) * (1 - S(3.52, 4.92, time));
  const printIn = S(1.72, 2.83, time),
    settle = S(3.68, 5.59, time);
  const emergScale = 1 - S(2.4, 3.12, time);

  gl.uniform4f(loc.uT0, time, clock, loose, printIn);
  gl.uniform4f(loc.uT1, settle, travel, nearFilm, emergScale);
  gl.uniform4f(loc.uT2, Math.cos(rotA), Math.sin(rotA), bendSum, 4.2 + 7.6 * loose + 2.8 * winding);
  gl.uniform4f(loc.uT3, -0.29 * clock + 1.27 * winding, g.w * (0.49 + 0.055 * sweep), g.h * (0.49 - 0.092 * sweep), 0.12 - 0.13 * sweep);
  gl.uniform4f(loc.uT4, 0.032 + 0.06 * sweep, 0.22 * clock, -0.13 * clock, 1 - 0.53 * printIn);

  if (time > 3.68) {
    const openL = S(4.94, 6.38, time + 0.16);
    const openR = S(4.94, 6.38, time);
    const shineEnv = S(4.15, 4.86, time);
    const seat = S(3.72, 4.95, time);
    const gapEnv = S(3.69, 4.18, time) * (1 - S(4.77, 5.12, time));
    gl.uniform4f(loc.uImp0, openL, openR, (1 - S(0.78, 1, openL)) * shineEnv, (1 - S(0.78, 1, openR)) * shineEnv);
    gl.uniform4f(loc.uImp1, S(5.15, 5.6, time), S(5, 5.62, time), seat, gapEnv);
  }
}

// Live homepage entry: zero offline plate/masthead samplers or textures (tree-shaken cleanly).
// Overlaps grain upload with parallel GPU shader compilation and polls KHR_parallel_shader_compile.
export function createLivePress(film, gl) {
  const textures = [];
  const uniformNames = [
    'uVP', 'uOrigin', 'uPanel', 'uPanelInv', 'uEye', 'uLens', 'uLensBox',
    'uT0', 'uT1', 'uT2', 'uT3', 'uT4', 'uImp0', 'uImp1', 'pigment',
  ];
  const pending = startProgram(gl, liveFragment());
  gl.flush();
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  uploadGrain(gl, textures, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.flush();
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  let program = null;
  let loc = null;
  let disposed = false;

  function finalize() {
    if (loc) return true;
    const res = finishProgram(gl, pending, uniformNames);
    program = res.program;
    loc = res.loc;
    gl.uniform1i(loc.pigment, 0);
    return true;
  }

  let layoutKey = '';
  let scissored = false;

  function render(g, time, scale) {
    if (!loc) finalize();
    const dpr = Math.min(devicePixelRatio, 2) * (time >= 5.62 ? 1 : scale);
    const w = Math.max(1, Math.round(g.w * dpr)),
      h = Math.max(1, Math.round(g.h * dpr));
    if (film.width !== w || film.height !== h) {
      film.width = w;
      film.height = h;
      gl.viewport(0, 0, w, h);
      layoutKey = '';
    }
    const lens = g.lens;
    const nextKey = `${w}:${h}:${g.w}:${g.h}:${g.x}:${g.y}:${g.pitch}:${g.left}:${g.top}:${g.width}:${g.height}:${lens ? `${lens[0]},${lens[1]},${lens[2]},${lens[3]}` : ''}`;
    if (nextKey !== layoutKey) {
      layoutKey = nextKey;
      const unit = Math.min(g.h, Math.max(g.h * 0.85, g.w * 1.38));
      const stride = 2 - S(6, 10, g.pitch);
      const portrait = g.width < g.height;
      gl.uniform2f(loc.uVP, g.w, g.h);
      gl.uniform4f(loc.uOrigin, g.x, g.y, 1 / g.pitch, 1 / stride);
      gl.uniform4f(loc.uPanel, g.left, g.top, g.width, g.height);
      gl.uniform4f(loc.uPanelInv, 1 / g.width, 1 / g.height, 1 / unit, portrait ? 10 : 20);
      if (lens) {
        const lx = lens[0], ly = lens[1], lw = lens[2], lh = lens[3];
        gl.uniform4f(loc.uLens, 0.5 * g.width - lx, ly, 1 / lw, 1 / lh);
        gl.uniform4f(loc.uLensBox, 0.5 * lw, 0.5 * lh, 0.2 * Math.min(lw, lh), 0);
        gl.uniform4f(loc.uEye, g.left + lx, g.top + ly, 2 / lw, 0);
      } else {
        const ex = g.left + 0.5 * g.width - g.artW * (portrait ? 0.2415 : 0.1594);
        const ey = g.top + g.artTop + g.artH * (portrait ? 0.56 : 0.54);
        gl.uniform4f(loc.uLens, 0, 0, 1, 1);
        gl.uniform4f(loc.uLensBox, 0, 0, 0, 0);
        gl.uniform4f(loc.uEye, ex, ey, 1 / (g.artW * (portrait ? 0.2235 : 0.1494)), 0);
      }
    }

    // Once the masthead strip has cleared (t >= 5.08), scissor-clip it out to skip shading the top band.
    if (time >= 5.08) {
      if (scissored) gl.disable(gl.SCISSOR_TEST);
      gl.clear(gl.COLOR_BUFFER_BIT);
      const bottomPx = Math.min(h, Math.max(0, Math.ceil(((g.h - g.top) * h) / g.h) + 2));
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, w, bottomPx);
      scissored = true;
    } else if (scissored) {
      gl.disable(gl.SCISSOR_TEST);
      scissored = false;
    }

    if (time >= 5.62) {
      const openL = S(4.94, 6.38, time + 0.16);
      const openR = S(4.94, 6.38, time);
      const shineEnv = S(4.15, 4.86, time);
      gl.uniform4f(loc.uT0, time, 0, 0, 0);
      gl.uniform4f(loc.uImp0, openL, openR, (1 - S(0.78, 1, openL)) * shineEnv, (1 - S(0.78, 1, openR)) * shineEnv);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    uploadTimeUniforms(gl, loc, g, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render.ready = () => {
    if (loc) return true;
    if (parallel && !gl.getProgramParameter(pending.program, parallel.COMPLETION_STATUS_KHR)) return false;
    return finalize();
  };
  render.dispose = () => {
    if (disposed) return;
    disposed = true;
    gl.useProgram(null);
    if (program) gl.deleteProgram(program);
    else {
      gl.deleteShader(pending.vs);
      gl.deleteShader(pending.fs);
      gl.deleteProgram(pending.program);
    }
    for (const tex of textures) gl.deleteTexture(tex);
  };
  return render;
}

// Offline player entry (with captured hero plates, header marks and masthead rows texture).
export function createPress(film, gl, images = [], rowsData = null) {
  if (!images.length) return createLivePress(film, gl);
  const textures = [];
  const pending = startProgram(gl, offlineFragment());
  const filter = (min, mag, wrap) => {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mag);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  };
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  if (rowsData) {
    if (rowsData.length !== ROW_COUNT) throw Error(`Expected ${ROW_COUNT} masthead rows, got ${rowsData.length}`);
    const cols = rowsData[0].length, count = rowsData.length;
    const bytes = new Uint8Array(cols * count);
    for (let r = 0, k = 0; r < count; r++) {
      const row = rowsData[r];
      for (let c = 0; c < cols; c++) bytes[k++] = parseInt(row[c], 16) * 17;
    }
    gl.activeTexture(gl.TEXTURE0);
    const tex = gl.createTexture();
    textures.push(tex);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, cols, count, 0, gl.RED, gl.UNSIGNED_BYTE, bytes);
    filter(gl.NEAREST, gl.NEAREST, gl.CLAMP_TO_EDGE);
  }
  uploadGrain(gl, textures, 1);
  images.forEach((image, i) => {
    gl.activeTexture(gl.TEXTURE0 + i + 2);
    const tex = gl.createTexture();
    textures.push(tex);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    filter(gl.LINEAR_MIPMAP_LINEAR, gl.LINEAR, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
  });
  const { program, loc } = finishProgram(gl, pending, [
    'uVP', 'uOrigin', 'uPanel', 'uPanelInv', 'uEye', 'uHand', 'uPixel', 'artBox', 'markBox', 'uGlyph',
    'uT0', 'uT1', 'uT2', 'uT3', 'uT4', 'uImp0', 'uImp1', 'rows', 'pigment', 'hero', 'marks',
  ]);
  if (rowsData) gl.uniform1i(loc.rows, 0);
  gl.uniform1i(loc.pigment, 1);

  let layoutKey = '';
  let lastPhone = null;

  function render(g, time, scale, gesture) {
    const dpr = Math.min(devicePixelRatio, 2) * (time >= 5.62 ? 1 : scale);
    const w = Math.max(1, Math.round(g.w * dpr)),
      h = Math.max(1, Math.round(g.h * dpr));
    if (film.width !== w || film.height !== h) {
      film.width = w;
      film.height = h;
      gl.viewport(0, 0, w, h);
      layoutKey = '';
    }
    const nextKey = `${w}:${h}:${g.w}:${g.h}:${g.x}:${g.y}:${g.pitch}:${g.left}:${g.top}:${g.width}:${g.height}:${g.artW}:${g.artH}:${g.artTop}:${g.side}:${g.markScale}:${g.phone}`;
    if (nextKey !== layoutKey) {
      layoutKey = nextKey;
      const unit = Math.min(g.h, Math.max(g.h * 0.85, g.w * 1.38));
      const stride = 2 - S(6, 10, g.pitch);
      const ex = g.left + 0.5 * g.width - g.artW * (g.phone ? 0.2415 : 0.1594);
      const ey = g.top + g.artTop + g.artH * (g.phone ? 0.56 : 0.54);
      gl.uniform2f(loc.uVP, g.w, g.h);
      gl.uniform4f(loc.uOrigin, g.x, g.y, 1 / g.pitch, 1 / stride);
      gl.uniform4f(loc.uPanel, g.left, g.top, g.width, g.height);
      gl.uniform4f(loc.uPanelInv, 1 / g.width, 1 / g.height, 1 / unit, g.phone ? 10 : 20);
      gl.uniform4f(loc.uEye, ex, ey, 1 / (g.artW * (g.phone ? 0.2235 : 0.1494)), 0);
      gl.uniform2f(loc.uPixel, g.w / w, g.h / h);
      gl.uniform4f(loc.artBox, g.artW, g.artH, g.artTop, g.side);
      gl.uniform2f(loc.markBox, g.source[0] * g.markScale, g.source[1] * g.markScale);
      if (lastPhone !== g.phone) {
        lastPhone = g.phone;
        gl.uniform1i(loc.hero, g.phone ? 3 : 2);
        gl.uniform1i(loc.marks, g.phone ? 5 : 4);
      }
    }
    if (time >= 5.62) {
      const openL = S(4.94, 6.38, time + 0.16);
      const openR = S(4.94, 6.38, time);
      const shineEnv = S(4.15, 4.86, time);
      gl.uniform4f(loc.uT0, time, 0, 0, 0);
      gl.uniform4f(loc.uImp0, openL, openR, (1 - S(0.78, 1, openL)) * shineEnv, (1 - S(0.78, 1, openR)) * shineEnv);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      return;
    }
    gl.uniform2f(loc.uHand, gesture[0], gesture[1]);
    if (time > 3.41) {
      gl.uniform4f(loc.uGlyph, S(3.36, 4.91, time), S(4.16, 5.51, time), S(3.41, 4.6, time), 0);
    }
    uploadTimeUniforms(gl, loc, g, time);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  render.dispose = () => {
    gl.useProgram(null);
    gl.deleteProgram(program);
    for (const tex of textures) gl.deleteTexture(tex);
  };
  return render;
}
