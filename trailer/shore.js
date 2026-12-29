// The ground beside and before the launch floor. The site leaves it black, for nobody looks there; from our higher and longer
// views it reads as a hole. Here it gets what little a night gives: wet grass and gravel in a few dark strokes, the sky's blue on it,
// the city's warmth along the edge of the quay, and the light of the lamps when they stand on the field.
import { program, FULL_VS } from '/site/js/parts/gl.js';
import { hour } from '/site/js/parts/air.js';
const Y = 1.15, X = 90, Z0 = 6, Z1 = 175; // the field and the land round it (ground.js, city.js)
const FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE} uniform sampler2D uSite,uRaw; uniform vec2 uRes; uniform mat3 uRay; uniform vec3 uEye,uLamps; uniform float uDusk,uK;
void main(){ vec3 d=normalize(uRay*vec3(vUv*2.-1.,1.)); if(d.y>-1e-4) discard; float t=(uEye.y-${Y})/-d.y; vec3 P=uEye+d*t; float ax=abs(P.x), aa=max(t*2./uRes.y,.02), out1=max(ax-${X}.,P.z-${Z1}.);
  float in0=smoothstep(-aa,aa,out1)*smoothstep(${Z0}.-aa,${Z0}.+aa*4.,P.z); if(in0<=0.) discard; vec3 raw=texture(uRaw,vUv).rgb,site=texture(uSite,vUv).rgb; in0*=smoothstep(.075,.035,max(raw.r,max(raw.g,raw.b))); if(in0<=0.) discard;
  float far=smoothstep(20.,260.,t), big=vn(P.xz*vec2(.035,.09)), mid=vn(P.xz*vec2(.16,.55)+7.), fine=mix(vn(P.xz*vec2(1.1,3.6)),.5,smoothstep(20.,90.,t)), n=big*.45+mid*.35+fine*.2;
  vec3 c=mix(vec3(.010,.014,.034),vec3(.020,.028,.060),smoothstep(.40,.50,n)); c=mix(c,vec3(.034,.048,.094),smoothstep(.56,.62,n)); c=mix(c,c*vec3(1.55,1.15,1.05)+vec3(.012,.006,.004),uDusk*far); // three flat tones, warmer toward the last of the dusk
  float edge=P.z-${Z0}.; c+=vec3(.070,.060,.075)*exp(-edge/max(1.2,aa*2.))*(.5+.8*smoothstep(.35,.65,vn(vec2(P.x*.12,3.)))); // the quay's edge against the water
  c+=uLamps*exp(-max(out1,0.)/9.)*(.45+.9*smoothstep(.42,.6,n)); vec3 li=max(site-raw,0.); float body=smoothstep(.016,.045,max(raw.r-site.r,max(raw.g-site.g,raw.b-site.b))); float a=in0*uK*(1.-body);
  o=vec4((1.-(1.-c)*(1.-li))*a,a); }`;
export async function create(gl, { w, h, site, noise }) {
  const p = await program(gl, FULL_VS, FS(noise), 'ground beside the floor'), vao = gl.createVertexArray(), lamps = [0, 0, 0];
  return ({ k = 1, raw, to = null }) => {
    const f = site.f, I = site.inst, v = f.view, x = 1 / f.proj[0], y = 1 / f.proj[5], U = p.u; if (k <= 0 || f.eye[1] < Y + .1) return;
    lamps.fill(0); for (let i = 0, o = 0; i < site.n; i++, o += 16) if (I[o + 1] < 6) { const q = Math.min(1.5, I[o + 3]) / site.n; lamps[0] += .16 * q; lamps[1] += .115 * q; lamps[2] += .062 * q; }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.useProgram(p.p); gl.bindVertexArray(vao);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, site.tex); gl.uniform1i(U.uSite, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, raw); gl.uniform1i(U.uRaw, 1);
    gl.uniform2f(U.uRes, w, h); gl.uniform3fv(U.uEye, f.eye); gl.uniform3fv(U.uLamps, lamps); gl.uniform1f(U.uDusk, 1 - Math.min(1, hour.k * 2)); gl.uniform1f(U.uK, k); gl.uniformMatrix3fv(U.uRay, false, [v[0] * x, v[4] * x, v[8] * x, v[1] * y, v[5] * y, v[9] * y, -v[2], -v[6], -v[10]]);
    gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null); gl.activeTexture(gl.TEXTURE0);
  };
}
