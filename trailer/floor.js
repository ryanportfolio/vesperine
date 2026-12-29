// The launch floor round the one drone, painted: its lamp lies on the concrete as pools of gouache, its reflection as dabs,
// the pad's cross and corners as pen lines. When the rotors turn, their wind takes the paint with it: strokes whirl round
// the machine, faster and wider, and burst outward as it leaves the ground. Everything is in metres on the real floor.
import { program, target, FULL_VS } from '/site/js/parts/gl.js';
const Y = 1.2; // the field's surface (TOP in show.js)
const FS = (NOISE) => `#version 300 es
precision highp float; in vec2 vUv; out vec4 o; ${NOISE}
uniform sampler2D uSite,uRaw; uniform mat4 uInv,uVP; uniform vec3 uEye,uHero; uniform vec2 uPad,uFeet[4]; uniform float uK,uSeed,uLamp,uSpin,uTurn,uBurst,uWash,uRim; 
float edge(float d,float w){ return smoothstep(-w,w,d); }
// tapering strokes in a grid of (along, across): each cell holds one, of its own length, place, weight and life
float strokes(vec2 q,float fill,float life,out float who){ float best=0.; who=0.; for(int j=-1;j<=1;j++){ float row=floor(q.y)+float(j); float sh=h1(vec2(row,3.))*7.; float c=floor(q.x+sh); float a=h1(vec2(c,row)),b=h1(vec2(c+17.,row+5.)),l=h1(vec2(c+9.,row+31.));
  float ph=fract(life+l), on=smoothstep(0.,.18,ph)*smoothstep(1.,.72,ph); if(a>fill) continue; float t=fract(q.x+sh), t0=.04+.2*b, t1=t0+(.45+.45*l); float u=(t-t0)/(t1-t0); if(u<0.||u>1.) continue; float w=.21*pow(sin(3.14159*pow(u,.6)),.9)*(.45+.55*b)*on; float y=q.y-row-.5-(a-.5)*.5-(u-.5)*(l-.5)*.5; float f=max(fwidth(q.y),1e-3); float v=clamp((w-abs(y))/f+.5,0.,1.)*step(.002,w); if(v>best){ best=v; who=l; } } return best; }
void main(){
  vec4 far=uInv*vec4(vUv*2.-1.,1.,1.); vec3 dir=normalize(far.xyz/far.w-uEye); if(dir.y>-1e-4) discard; float T=(${Y.toFixed(1)}-uEye.y)/dir.y; vec3 P=uEye+dir*T; vec2 p=P.xz-uHero.xz; float r=length(p); if(r>7.) discard;
  float f=length(vec2(dFdx(p.x)+dFdy(p.x),dFdx(p.y)+dFdy(p.y)))+1e-5, H=max(.036,uHero.y-${Y.toFixed(1)}), an=atan(p.y,p.x);
  // what stands on the floor in front of it stays: the neighbours, the machine
  vec3 site=texture(uSite,vUv).rgb,raw=texture(uRaw,vUv).rgb; float behind=smoothstep(1.62,1.38,r), open=max(behind,smoothstep(.1,.7,p.y)*smoothstep(1.7,1.4,abs(p.x)-max(0.,p.y-.5)*.1)*smoothstep(3.6,1.6,r)); 
  // the pool: light falls off with height and distance, laid down in four tones with a dry, dragged edge
  float drag=vn(vec2(an*9.,r*2.2+uSeed*.03))*.5+vn(vec2(an*31.,r*3.1))*.32+vn(p*26.)*.18, d2=r*r+H*H, E=uLamp*(H+.09)/pow(d2+.012,1.5)*.028; E=E/(1.+E*.35); float t=log2(1.+E*26.)*.95+(drag-.5)*1.15;
  vec2 e=normalize(uEye.xz-uHero.xz), q=vec2(dot(p,vec2(-e.y,e.x)),dot(p,e)); { float wd=.050+.085*smoothstep(0.,.7,q.y)+(vn(vec2(q.y*13.,2.+step(0.,q.x)*20.))-.5)*.05*smoothstep(.05,.4,q.y); float col=exp(-pow(abs(q.x)/wd,2.4))*smoothstep(-.02,.12,q.y)*smoothstep(2.0,.3,q.y)*smoothstep(1.4,.2,H)*uLamp; float rowy=vn(vec2(q.x*9.,q.y*38.))-.5; t=max(t,mix(t,2.75+rowy*1.5-q.y*.75,col)); }
  vec3 night=vec3(.026,.030,.072),wine=vec3(.150,.040,.062),rust=vec3(.470,.135,.040),amber=vec3(.930,.430,.070),gold=vec3(1.,.760,.260),pale=vec3(1.,.940,.700); float w=.05+f*2.;
  vec3 c=mix(night,vec3(.050,.050,.115),edge(vn(p*vec2(1.3,5.)+4.)-.56,.03)); c=mix(c,wine,edge(t-.42,w)); c=mix(c,rust,edge(t-1.02,w)); c=mix(c,amber,edge(t-1.80,w)); c=mix(c,gold,edge(t-2.75,w)); c=mix(c,pale,edge(t-3.70,w));
  // hatching along rings, only where one tone turns into the next
  { float ring=r*46.+vn(vec2(an*6.,floor(r*46.)))*.7, g=abs(fract(ring)-.5)*2., z=1.-min(abs(t-.72),abs(t-1.42))/.26; c=mix(c,c*.45+vec3(.004,.004,.02),clamp(z,0.,1.)*smoothstep(.45,.62,g)*smoothstep(.36,.50,vn(vec2(an*14.,floor(ring))))*.8*smoothstep(.013,.004,f)); }
  // the reflection toward the eye, as separate flat dabs that get shorter and rarer
  if(q.y>-.04){ float soft=smoothstep(1.4,.2,H)*uLamp, base=.020+.050*smoothstep(0.,.6,q.y); 
    for(int L=0;L<2;L++){ float z=17.*log(1.+max(q.y+.04,0.)*3.2)+float(L)*.5, row=floor(z), a=h1(vec2(row,7.+float(L)*50.)),b=h1(vec2(row,19.+float(L)*50.)); if(a<(L==0?.10:.45)+.3*smoothstep(.8,1.8,q.y)) continue; float ww=base*(L==0?.45+.75*a:.2+.35*b), x=(q.x-(b-.5)*base*(L==0?.9:2.1)-.004*sin(uTurn*.8+row))/ww; if(abs(x)>1.) continue; float bend=(b-.5)*.5*x+(vn(vec2(x*3.+row*5.,row))-.5)*.35, body=pow(1.-x*x,.6)*(.16+.30*b)*(.6+.4*vn(vec2(x*5.,row*3.))); float fz=max(fwidth(z),.01), v=clamp((body-abs(fract(z)-.5+bend*.5))/fz+.5,0.,1.);  c=mix(c,L==0?mix(gold,pale,step(.35,b)*step(q.y,1.)):pale,v*soft); } }
  // pen: cross, corner ticks
  { vec2 a=abs(P.xz-uPad); float wob=(vn(P.xz*22.+uSeed*.31)-.5)*.004, lw=.0075; float l=max(clamp((lw-abs(a.x+wob))/f+.5,0.,1.)*step(.062,a.y)*step(a.y,.31),clamp((lw-abs(a.y+wob))/f+.5,0.,1.)*step(.062,a.x)*step(a.x,.31)); l=max(l,max(clamp((lw*.8-abs(a.x-.40+wob))/f+.5,0.,1.)*step(.33,a.y)*step(a.y,.405),clamp((lw*.8-abs(a.y-.40+wob))/f+.5,0.,1.)*step(.33,a.x)*step(a.x,.405))); c=mix(c,mix(vec3(.30,.33,.50),vec3(1.,.90,.62),smoothstep(.6,2.2,t)),l*step(.18,vn(P.xz*60.))); }
  // legs' shadows: one brush pull each, away from the lamp
  for(int i=0;i<4;i++){ vec2 s=uFeet[i]-uHero.xz; float l=length(s); vec2 n=s/max(l,1e-4); float al=dot(p,n)-l, ac=abs(dot(p,vec2(-n.y,n.x))); float sw=(.009+.012*al)*smoothstep(.80,.1,al)*(.7+.6*vn(vec2(al*14.,float(i))))*step(-.005,al); c=mix(c,night*.6,clamp((sw-ac)/max(f,.002)+.5,0.,1.)*step(-.005,al)*step(.001,sw)*smoothstep(.16,.02,H-.036)*uLamp*.8); }
  // the wash: paint taken round by the rotors' wind
  float a2=0.; if(uWash>.001){ float lr=log(max(r,.05)), sp=an/6.2831853; float who; vec2 g=vec2(sp*11.+lr*2.1-uTurn*.62,lr*15.-uTurn*.30); float s=strokes(g,.62*uWash,uTurn*.35,who); float band=smoothstep(.26,.42,r)*smoothstep(.55+1.35*uWash+uBurst*2.2,.35+.9*uWash+uBurst*1.6,r); s*=band; vec3 sc=who<.40?pale:who<.78?mix(gold,amber,.6):vec3(.50,.62,.95); sc*=mix(.55,1.,smoothstep(.2,1.6,t+uLamp*.7)); c=mix(c,sc,s); a2=s; }
  // the burst: one crown of long strokes running outward along the floor
  if(uBurst>0.&&uBurst<1.){ float R=.35+uBurst*2.6, wd=.95*(1.-.45*uBurst); float k=floor(an*17.2), n=h1(vec2(k,41.)), m=h1(vec2(k,77.)); float cx=abs(fract(an*17.2)-.5-(h1(vec2(k,5.))-.5)*.5), u=(r-(R-wd*(.25+.95*n)-.35*m))/(wd*(.25+.95*n)); if(u>0.&&u<1.){ float th=.20*step(.28,h1(vec2(k,13.)))*sin(3.14159*pow(u,1.7))*(.4+.6*m)*(1.-uBurst*uBurst); float s=clamp((th-cx)*r/17.2/max(f,.001)+.5,0.,1.)*step(.003,th); c=mix(c,m<.4?pale:m<.8?gold:vec3(.62,.74,1.),s); a2=max(a2,s); } }
  float k=uK*1.5-.25, come=smoothstep(-.06,.06,k-r*.55*(1.-uK)-.35*drag*(1.-uK*.999)); float al=come*max(open*smoothstep(.02,.35,open),a2*smoothstep(1.75,1.5,min(r,abs(p.x)+step(.4,p.y)*0.)));
  if(uRim>0.) al*=mix(1.,smoothstep(.30,.95,t+(drag-.5)*1.1),uRim*smoothstep(.9,1.7,r)); float rag=smoothstep(.30,.55,open+(drag-.5)*.9); al*=max(rag,a2); if(al<.003) discard;
  // the machine and whatever else covers the floor is darker or other than the empty floor: leave it
  o=vec4(c*al,al); }`;
export async function create(gl, { w, h, site, noise }) {
  const lay = target(gl, w * 2, h * 2, { format: gl.RGBA8 }), put = await program(gl, FULL_VS, `#version 300 es
precision highp float; in vec2 vUv; uniform sampler2D uLay; out vec4 o; void main(){ o=texture(uLay,vUv); if(o.a<.002) discard; }`, 'floor on picture'), p = await program(gl, FULL_VS, FS(noise), 'painted floor'), /* painted at twice the size: far off its strokes are thinner than a pixel */ vao = gl.createVertexArray(), feet = new Float32Array(8), pad = [((site.hero % 64) - 31.5) * 2, 14 + 2 * ((site.hero / 64) | 0)];
  const inv = (m) => { const a = Float64Array.from(m), o = new Float64Array(16); for (let i = 0; i < 4; i++) o[i * 5] = 1; for (let c = 0; c < 4; c++) { let q = c; for (let r = c + 1; r < 4; r++) if (Math.abs(a[c * 4 + r]) > Math.abs(a[c * 4 + q])) q = r; for (let k = 0; k < 4; k++) { [a[k * 4 + c], a[k * 4 + q]] = [a[k * 4 + q], a[k * 4 + c]]; [o[k * 4 + c], o[k * 4 + q]] = [o[k * 4 + q], o[k * 4 + c]]; } const d = a[c * 4 + c]; for (let k = 0; k < 4; k++) { a[k * 4 + c] /= d; o[k * 4 + c] /= d; } for (let r = 0; r < 4; r++) if (r !== c) { const g = a[c * 4 + r]; for (let k = 0; k < 4; k++) { a[k * 4 + r] -= g * a[k * 4 + c]; o[k * 4 + r] -= g * o[k * 4 + c]; } } } return new Float32Array(o); };
  // turn: the rotors' time in seconds since they began; burst 0..1: the crown of strokes at lift-off
  return ({ k = 1, seed = 0, raw, to = null, turn = 0, wash = 0, burst = 0, rim = 0 }) => {
    if (k <= 0) return; const I = site.inst, o = site.hero * 16, y = I[o + 6]; for (let i = 0; i < 4; i++) { const a = y + Math.PI / 4 + (i * Math.PI) / 2; feet[i * 2] = I[o] + Math.cos(a) * 0.21; feet[i * 2 + 1] = I[o + 2] - Math.sin(a) * 0.21; }
    gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); lay.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(p.p); gl.bindVertexArray(vao); const U = p.u;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, site.tex); gl.uniform1i(U.uSite, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, raw); gl.uniform1i(U.uRaw, 1);
    gl.uniformMatrix4fv(U.uInv, false, inv(site.f.viewProj)); gl.uniform3fv(U.uEye, site.f.eye); gl.uniform3f(U.uHero, I[o], I[o + 1], I[o + 2]); gl.uniform2fv(U.uPad, pad); gl.uniform2fv(U.uFeet, feet);
    for (const [n, v] of Object.entries({ uK: k, uSeed: seed, uLamp: Math.min(1, I[o + 3]), uTurn: turn, uWash: wash, uBurst: burst, uRim: rim })) if (U[n]) gl.uniform1f(U[n], v); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(put.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lay.tex); gl.uniform1i(put.u.uLay, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.bindVertexArray(null);
  };
}
