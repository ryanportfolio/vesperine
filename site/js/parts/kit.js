// What drone.js and ground.js share: the prefiltered sky, the number atlas, and the few numbers both must agree on.
import { program, FULL_VS } from './gl.js';
import { AIR } from './air.js';

export const FIELD_Y = 1.2;      // top of the field
export const PARK_H = 0.038;     // lamp centre above the ground when the machine stands on its legs
export const LAMP_I = 2.1;       // radiant intensity of a lamp at colour 1, in the page's radiance units * m2
export const PITCH = 2.0;        // pad spacing
export const FILL = 3.6;           // dusk on solid things is lifted this much: the page's sky is graded darker than the light it gives

const FACE_DIR = `vec3 faceDir(int f,vec2 s){ return normalize(f==0?vec3(1.,-s.y,-s.x):f==1?vec3(-1.,-s.y,s.x):f==2?vec3(s.x,1.,s.y):f==3?vec3(s.x,-1.,-s.y):f==4?vec3(s.x,-s.y,1.):vec3(-s.x,-s.y,-1.)); }`;

// The evening as the machine sees it: air.js above the horizon, dark wet ground that mirrors a little sky below.
const ENV_FS = `#version 300 es
precision highp float; in vec2 vUv; uniform int uFace; uniform float uRough; uniform float uDiffuse; uniform int uN; out vec4 o; // loop ends that arrive as a uniform: a fixed one is unrolled by the D3D compiler, which costs a quarter of a second
${AIR}${FACE_DIR}
vec3 scene(vec3 d){
  if(d.y>=0.) return skyRadiance(d);
  float c=-d.y; vec3 s=skyRadiance(vec3(d.x,c,d.z)); return s*(.05+.6*pow(1.-c,4.))+vec3(.0012,.0016,.0024);
}
// Hammersley points, after Holger Dammertz (CC BY 3.0), bits reversed as in Hacker's Delight
vec2 ham(uint i,float n){ uint b=(i<<16u)|(i>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return vec2((float(i)+.5)/n,float(b)*2.3283064365386963e-10); }
void main(){
  vec3 N=faceDir(uFace,vUv*2.-1.); vec3 T=normalize(abs(N.y)<.95?cross(vec3(0,1,0),N):cross(vec3(1,0,0),N)),B=cross(N,T);
  if(uDiffuse<.5&&uRough<.01){ o=vec4(scene(N),1.); return; }
  vec3 c=vec3(0); float w=0.; float a=uRough*uRough;
  for(int i=0;i<uN;i++){ vec2 x=ham(uint(i),384.); float ph=6.2831853*x.x;
    float ct=mix(sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)),sqrt(1.-x.y),uDiffuse),st=sqrt(1.-ct*ct); vec3 H=T*st*cos(ph)+B*st*sin(ph)+N*ct,L=mix(2.*dot(N,H)*H-N,H,uDiffuse); float nl=mix(max(dot(N,L),0.),1.,uDiffuse); c+=scene(L)*nl; w+=nl;
  }
  o=vec4(c/w,1.);
}`;

export const ENV_LODS = 5;
// GLSL side: envSpec(direction, roughness) = blurred radiance, envDiff(normal) = irradiance / pi
// The cube is baked for dusk; later in the evening it is dimmed and cooled, enough left to read an airframe against the night.
export const ENV = `uniform samplerCube uEnvS,uEnvD;
vec3 envSpec(vec3 d,float r){ return textureLod(uEnvS,d,r*${(ENV_LODS - 1).toFixed(1)}).rgb*mix(vec3(1.),vec3(.52,.62,.80),uHour); }
vec3 envDiff(vec3 n){ return textureLod(uEnvD,n,0.).rgb*mix(vec3(1.),vec3(.42,.54,.72),uHour); }
`;

const cache = new WeakMap();
// One prefiltered sky and one number atlas per context, however many modules ask.
export function kit(gl, opts = {}) {
  if (!cache.has(gl)) cache.set(gl, build(gl, opts));
  return cache.get(gl);
}

async function build(gl, { font = '600 100px "Barlow Condensed","Arial Narrow",Arial,sans-serif', word = 'VESPERINE' } = {}) {
  gl.getExtension('EXT_color_buffer_float');
  const { p, u } = await program(gl, FULL_VS, ENV_FS, 'env');
  const vao = gl.createVertexArray(), fbo = gl.createFramebuffer();
  const cube = (size, levels) => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_CUBE_MAP, t); gl.texStorage2D(gl.TEXTURE_CUBE_MAP, levels, gl.RGBA16F, size, size);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, levels > 1 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_CUBE_MAP, k, gl.CLAMP_TO_EDGE);
    return t;
  };
  const envS = cube(64, ENV_LODS), envD = cube(8, 1), was = gl.getParameter(gl.FRAMEBUFFER_BINDING);
  gl.useProgram(p); gl.bindVertexArray(vao); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const pass = (tex, size, level, rough, diffuse) => {
    gl.viewport(0, 0, size, size); gl.uniform1f(u.uRough, rough); gl.uniform1f(u.uDiffuse, diffuse); gl.uniform1i(u.uN, 384);
    for (let f = 0; f < 6; f++) { gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + f, tex, level); gl.uniform1i(u.uFace, f); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  };
  for (let l = 0; l < ENV_LODS; l++) pass(envS, 64 >> l, l, l / (ENV_LODS - 1), 0);
  pass(envD, 8, 0, 1, 1);
  gl.bindFramebuffer(gl.FRAMEBUFFER, was); gl.deleteFramebuffer(fbo); gl.deleteVertexArray(vao); gl.deleteProgram(p); gl.bindVertexArray(null);

  // Atlas: digits 0-9 in cells of 96 x 128 px on the first row, the wordmark on the second.
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
  const x = c.getContext('2d', { willReadFrequently: false }); x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 256); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.font = font;
  const m = x.measureText('0'), cap = m.actualBoundingBoxAscent || 72, k = 100 / cap, kx = Math.min(k, 84 / Math.max(m.width, 1));
  for (let d = 0; d < 10; d++) { x.save(); x.translate(d * 96 + 48, 114); x.scale(kx, k); x.fillText(String(d), 0, 0); x.restore(); }
  const tw = x.measureText(word).width, spread = 1.0; x.save(); x.translate(480, 236); x.scale(Math.min(k * 0.86, (900 * spread) / tw), k * 0.86); x.fillText(word, 0, 0); x.restore();
  const atlas = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, atlas);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  // 32x32x32 RGBA8 3D noise texture for smooth value noise and droplet jitter on close machines (own integer hash, < 1 ms CPU).
  const N3 = 32, n3 = new Uint8Array(N3 * N3 * N3 * 4);
  for (let z = 0, o = 0; z < N3; z++) for (let y = 0; y < N3; y++) for (let x = 0; x < N3; x++, o += 4) {
    let a = (Math.imul(x, 0x9E3779B1) + Math.imul(y, 0x6C62272F) + Math.imul(z, 0x3D4D51CB)) >>> 0;
    a ^= a >>> 15; a = Math.imul(a, 0x7FB5D329) >>> 0; a ^= a >>> 13; a = Math.imul(a, 0x4B1D8E67) >>> 0; a ^= a >>> 16;
    const b = (Math.imul(a, 0x5851F42D) >>> 0) ^ ((Math.imul(a, 0x5851F42D) >>> 0) >>> 14);
    n3[o] = (a >>> 16) & 255; n3[o + 1] = (a >>> 8) & 255; n3[o + 2] = (b >>> 16) & 255; n3[o + 3] = (b >>> 8) & 255;
  }
  const noise3 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_3D, noise3); gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, N3, N3, N3);
  gl.texSubImage3D(gl.TEXTURE_3D, 0, 0, 0, 0, N3, N3, N3, gl.RGBA, gl.UNSIGNED_BYTE, n3);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
  return { envS, envD, atlas, noise3, aniso: an };
}

// q = position inside the number's box, 0..1 left to right and top to bottom. Four digits, tabular.
// The gradient is passed in so the cell jumps between digits do not pick a tiny mip.
export const NUMBER = `uniform sampler2D uAtlas;
const float P10[4]=float[4](1000.,100.,10.,1.);
float numberMask(vec2 q,float n,vec2 gx,vec2 gy){
  if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,vec2(1)))) return 0.;
  int i=int(floor(q.x*4.)); float d=mod(floor(n/P10[clamp(i,0,3)]+.0001),10.); vec2 c=vec2(fract(q.x*4.),q.y);
  vec2 s=vec2(96./1024.,.5); return textureGrad(uAtlas,(vec2(d,0.)+c)*s,gx*vec2(4.,1.)*s,gy*vec2(4.,1.)*s).r;
}
float wordMask(vec2 q,vec2 gx,vec2 gy){
  if(any(lessThan(q,vec2(0)))||any(greaterThanEqual(q,vec2(1)))) return 0.;
  vec2 s=vec2(960./1024.,.5); return textureGrad(uAtlas,vec2(0.,.5)+q*s,gx*s,gy*s).r;
}
`;

export const BRDF = `
float D_ggx(float nh,float a){ float a2=a*a,d=nh*nh*(a2-1.)+1.; return a2/(3.14159265*d*d); }
float V_smith(float nv,float nl,float a){ float k=a*.5; return .25/((nv*(1.-k)+k)*(nl*(1.-k)+k)); }
vec3 F_schlick(vec3 f0,float u){ float x=1.-u,x2=x*x; return f0+(1.-f0)*x2*x2*x; }
// split-sum second term, polynomial fit after Karis 2014
vec3 envBrdf(vec3 f0,float r,float nv){ vec4 q=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04); float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y; vec2 ab=vec2(-1.04,1.04)*a+q.zw; return f0*ab.x+ab.y; }
float ign(vec2 p){ return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))); }
`;

// Two random numbers 0..1 from an integer cell: multiply by odd constants, fold the high bits down, twice.
export const HASH = `
vec2 hash2(ivec2 c,uint seed){ uint a=uint(c.x)*0x9E3779B1u+uint(c.y)*0x6C62272Fu+seed*0x3D4D51CBu; a^=a>>15u; a*=0x7FB5D329u; a^=a>>13u; a*=0x4B1D8E67u; a^=a>>16u; uint b=a*0x5851F42Du; b^=b>>14u; return vec2(float(a&0xFFFFFFu),float(b&0xFFFFFFu))/16777216.; }`;
export const forget = (gl) => cache.delete(gl); // after a lost context
