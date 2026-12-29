// Inverse mapping keeps the two physical screens continuous, right through registration.
// Shared core shader builder; live homepage and offline player import separate entry points
// so esbuild tree-shakes offline plate/masthead samplers out of print-intro.js.
const COMMON_PRELUDE = `#version 300 es
precision highp float;
in vec2 vP;
uniform vec4 uOrigin,uPanel,uPanelInv,uEye,uT0,uT1,uT2,uT3,uT4,uImp0,uImp1;
uniform sampler2D pigment;`;

const COMMON_HELPERS = `float clearArea=0.;
out vec4 outColor;
const float TAU=6.2831853;
const vec3 ink=vec3(.161,.157,.141),paper=vec3(.9412,.9451,.9804);
float S(float a,float b,float x){return smoothstep(a,b,x);}
float noise(vec2 p){return texture(pigment,p*(1./128.)).r;}
float line(float phase){float fw=fwidth(phase);return .5+.5*cos(TAU*phase)*(1.-S(.18,.75,fw));}
float spot(vec2 grid,float radius){float d=length(fract(grid+.5)-.5);vec2 f=fwidth(grid);float mf=max(f.x,f.y);float w=clamp(.52*mf,.003,.49);return mix(1.-S(radius-w,radius+w,d),3.14159*radius*radius,S(.45,.98,mf));}`;

const MAIN_MIDDLE = `float clock=uT0.y,loose=uT0.z,printIn=uT0.w;
float settle=uT1.x,travel=uT1.y,nearFilm=uT1.z,emergScale=uT1.w;
mat2 rot=mat2(uT2.x,uT2.y,-uT2.y,uT2.x);
vec2 m=vec2(0.);
if(travel<1.){m=rot*(q*vec2(1.,1.03));m=mix(m,m*.75+vec2(.07,-.075),nearFilm);m+=vec2(uT3.w,uT4.x);}
if(travel>0.){vec2 lens=rot*((p-uEye.xy)*uPanelInv.z*vec2(1.,1.03));m=travel>=1.?lens:mix(m,lens,travel);m.y-=uT2.z;}
m.y+=.19*sin(3.25*m.x-.53*clock)+.08*sin(5.3*m.x+1.6*m.y+.17*clock);
m*=vec2(.82,1.78);
float ell=length(m);vec2 dir=m/max(.0002,ell);
float flow=ell+.064*dir.x*dir.y+.027*sin(6.4*m.x-2.7*m.y-t*.4)+.009*noise(m*17.+t*.12);
vec2 bearing=vec2(dir.x*dir.x-dir.y*dir.y,2.*dir.x*dir.y);
float curl=flow*uT2.w+uT3.x+1.05*exp(-2.5*ell);
float crest=dot(bearing,vec2(cos(curl),sin(curl)))*S(.0,.10,ell);
vec2 drift=uT4.yz;
float wall=0.,shoulder=0.,patina=0.,broken=0.,grain=0.;vec3 oil=vec3(0.);
if(t<3.18){
patina=noise(m*11.+drift);
grain=noise(m*162.+drift);
broken=S(.20,.78,patina+.15*sin(7.*m.y+clock*.58));
float B_port=step(uPanelInv.w,15.),B_is=1.+.6667*B_port;
vec2 A_s=m*vec2(1.2195,.5618)*B_is;float B_r=length(A_s);
float warp=.044*sin(5.*m.x+2.4*m.y-clock*.65)+.018*sin(11.*m.x-4.*m.y+.4*clock);
float depth=ell+warp+.026*dir.x*dir.y-.288-.06*dir.x;
float pool=exp(-5.7*abs(depth-.07));
float skim=.10+.90*S(-.64,.83,dot(dir,vec2(-.27,-.96))+.24*sin(5.*m.x-clock*.4));
float bed=depth+.046*sin(6.*m.x-3.*m.y+.45*clock)+.027*patina;
float seam=bed*(4.25+1.6*dir.x)+.27*sin(2.4*m.x+1.8*m.y-clock*.44)+.11*crest;
float folds=line(seam*1.78);
float wisps=seam*6.4+.19*noise(m*21.+drift);
float wfw=fwidth(wisps);
float B_aa=1.-S(.18,.75,wfw),B_ab=1.-S(.07,.34,wfw);
float hairs=(.5+.5*cos(TAU*wisps)*B_aa)*B_ab;
float B_fk=.08*S(.78,.97,grain)*skim*broken*(.35+.65*clamp(B_r*2.2-.5,0.,1.));
oil=vec3(.095,.085,.063)+vec3(.13,.083,.032)*patina+vec3(.21,.118,.051)*exp(-8.*abs(bed-.19))*(1.-skim)*(.42+.58*patina)+(grain-.5)*.037+B_fk;
oil+=skim*(.18+.82*pool)*(vec3(.35,.229,.098)*folds*folds*(.22+.78*broken)+vec3(.115,.106,.083)*hairs*hairs*broken);
float A_k=S(.0,1.2,t),A_sh=0.;
if(t<1.6){
vec2 A_b=(A_s-vec2(mix(-.06+.3*B_port,-.01+.12*B_port,A_k),mix(.13,.03,A_k)+.035*sin(4.*A_s.x-clock*.6)))/(vec2(mix(.78,.42,A_k),mix(.17,.10,A_k))*(1.+.5*B_port));
A_sh=exp(-dot(A_b,A_b))*(1.-S(1.2,1.6,t));
float A_f2=folds*folds,A_st=(.35+.65*A_f2*(.5+.5*broken)+.35*hairs*hairs*broken)*S(.03,.16,ell);
oil+=A_sh*(vec3(.20,.115,.045)*(.5+.9*patina)+A_st*(.45+.55*skim)*vec3(.55,.39,.19)*(.75+.5*A_k));
oil+=vec3(.73,.659,.502)*A_sh*A_sh*A_f2*(.3+.7*broken)*(.4+.6*skim)*S(.03,.16,ell)*1.5;
}
wall=S(.0,.3,B_r);
shoulder=0.;
if(t<1.65){
float B_u=S(.0,1.05,t),B_v=1.-B_u,B_dk=S(.8,1.3,t),B_N=1.+2.*B_port;
float B_q=B_r;
vec2 B_e=(p-uOrigin.xy)*uOrigin.z;
float B_px=abs(dFdx(B_e.x))/B_N,B_a=.26*B_v;
if(patina>.26&&B_q>B_a&&A_sh>.12){
float B_gl=B_N*B_is*(1.-.25*nearFilm)*uPanelInv.z/uOrigin.z;
vec2 B_n=vec2(1.,1.03)*((A_s/max(B_q,1e-4))*rot),B_gg=B_gl*B_n;
float B_cl=curl-uT2.w*ell*B_a/max(B_q,1e-3);
float B_str=abs(dot(bearing,vec2(cos(B_cl),sin(B_cl))));
float B_pg=(2.2*uT2.w+3.4/max(B_q,.05))*B_gl,B_x=2.-2.*B_str;
if(B_x<B_pg*B_pg){
float B_pd=sqrt(max(0.,B_x))/B_pg;
vec2 B_gs=B_e;
if(t>.5)B_gs+=clamp(t*2.-1.,0.,1.)*loose*uT4.w*vec2(.59*crest+.28*dir.y*S(.0,.12,ell),.42*sin(flow*5.-.3*clock));
B_gs/=B_N;
float A_sc=B_a/B_gl;vec2 A_T=B_e/B_N-B_n*(B_q/B_gl);
vec2 B_id=floor(B_gs-B_n*A_sc+.5),A_dc=B_id-A_T;
vec2 B_o=B_gs-B_id-A_dc*(A_sc/max(length(A_dc),1e-3));
float B_h=fract(52.98292*fract(dot(B_id,vec2(.06711056,.00583715))));
float B_rs=B_q-B_a-dot(B_o,B_gg);
float A_lt=S(.12,.55,A_sh);
float B_sp=step(B_h,.42+.3*B_u+.3*A_lt),A_op=clamp((1.-B_pd)*3.,0.,1.)*clamp((patina-.26)*6.,0.,1.)*clamp(B_rs*20.,0.,1.);
float A_j=1.-S(.95,1.2,t),A_h1=fract(B_h*7.13),A_h2=fract(B_h*3.31);
float B_rad=(.13+.15*A_h1*A_h1)*(.75+.25*B_u)*B_sp;
if(B_dk>0.){float B_rid=S(.08,.91,.5+.5*cos(TAU*loose*(.49*(1.-crest)+.065*sin(.55*clock+flow*4.))*.5039));B_rad=mix(B_rad,mix(.54,.19,B_rid)*.62/B_N*S(.0,.06,B_rad),B_dk);}
vec2 B_d=B_o-vec2(fract(B_h*13.7)-.5,fract(B_h*91.3)-.5)*(.44-.18*B_rad*2.)*A_j;
float B_dl=length(B_d);
float B_w=1.2*B_px+.05*A_j;
float B_bd=clamp((B_rad-B_dl)/(2.*B_w)+.5,0.,1.)*clamp((.5-max(abs(B_o.x),abs(B_o.y)))/B_w,0.,1.)*step(.004,B_rad)*(1.-S(1.2,1.65,t));
B_bd*=A_op;
float B_lit=(.25+.75*A_lt)*(.35+.65*A_h2*A_h2);
oil=mix(oil,mix(vec3(.95,.82,.58)*(.55+.6*A_lt),vec3(.075,.068,.054),B_dk),B_bd*mix(B_lit,.87,B_dk));
shoulder=B_bd*B_dk*.5;
}
}
}
if(t<=.50){outColor=vec4(oil,1.);return;}
}
vec2 exact=(p-uOrigin.xy)*uOrigin.z;
float phase=.49*(1.-crest)+.065*sin(.55*clock+flow*4.);`;

const MAIN_DOTS = `float corr=.5+.5*cos(TAU*loose*phase*(.61*.81+.49*.02));
float ridge=S(.08,.91,corr);
vec2 field=vec2(0.),b=vec2(0.);float room=0.,gain=0.;
if(printIn>0.){
field=grid*uOrigin.w;
vec2 tilt=vec2(-q.y+.38*q.x,q.x+.24*q.y);
vec2 shift=vec2(.61,.49)*phase+printIn*(tilt*vec2(1.65,1.25)*(.35+.65*(1.-ridge))+vec2(.19,-.13)*sin(flow*8.-.68*t));
b=field+loose*shift;
vec2 registry=.5+.5*cos(TAU*(b-field));
room=dot(registry,vec2(.56,.44));
gain=1.-S(.08,.94,.46*ridge+.54*room);
}
float aDot=0.,bDot=0.;
if(t<5.42){
float release=t<=3.67?0.:S(3.85,5.24,t+.18*(room-.5)+.18*(ridge-.5));
float keep=1.-release;
if(printIn<=0.){aDot=spot(grid,mix(.54,.19,ridge));bDot=spot(grid+loose*vec2(.61,.49)*phase,mix(.46,.16,ridge));}
else if(printIn>=1.){aDot=spot(field,(.179+.328*gain)*keep)*keep;bDot=spot(b,(.184+.313*gain)*keep)*keep;}
else{float ra=mix(mix(.54,.19,ridge),.179+.328*gain,printIn),rb=mix(mix(.46,.16,ridge),.184+.313*gain,printIn);aDot=mix(spot(grid,mix(.54,.19,ridge)),spot(field,ra*keep)*keep,printIn);bDot=mix(spot(grid+loose*vec2(.61,.49)*phase,mix(.46,.16,ridge)),spot(b,rb*keep)*keep,printIn);}
}
vec3 c;
if(t>=3.18){
if(settle>=1.)c=paper;
else{patina=noise(m*11.+drift);grain=noise(m*162.+drift);vec3 stock=mix(vec3(.40,.319,.225),vec3(.875,.853,.766),ridge);vec3 fiber=vec3(.889,.855,.759)+(.023*(grain-.5)+.019*(patina-.5));c=mix(mix(stock,fiber,.93),paper,settle);}
if(t<5.42){broken=S(.20,.78,patina+.15*sin(7.*m.y+clock*.58));float grit=S(.67,.91,grain)*(.3+.7*broken);c*=mix(vec3(1.),vec3(.423,.32,.176)+vec3(.27,.22,.135)*grit,bDot);vec3 black=mix(vec3(.075,.068,.054),ink,settle);c*=mix(vec3(1.),black+.025,aDot);}
}else{
float emergence=S(.92,3.18,t+(.33*ridge+.28*wall+.22*broken-.41)*emergScale);
vec3 stock=mix(vec3(.40,.319,.225),vec3(.875,.853,.766),ridge);
vec3 fiber=vec3(.889,.855,.759)+(.023*(grain-.5)+.019*(patina-.5));
stock=mix(stock,fiber,printIn*.93);
vec3 press=mix(stock,paper,settle);
float drain=emergence*emergence*(3.-2.*emergence),pull=emergence*(1.-emergence);
drain=clamp(drain+pull*(1.5*ridge+1.2*shoulder-1.1),0.,1.);
c=mix(oil,press,drain);
float bead=emergence*(2.-emergence),grit=S(.67,.91,grain)*(.3+.7*broken);
vec3 brass=mix(vec3(.235,.172,.103),vec3(.423,.32,.176)+vec3(.27,.22,.135)*grit,printIn);
c=mix(mix(c,vec3(.235,.172,.103),bead*bDot*.87),c*mix(vec3(1.),brass,bead*bDot),printIn);
vec3 black=mix(vec3(.075,.068,.054),ink,settle);
c=mix(mix(c,black,bead*aDot),c*mix(vec3(1.),black+.025,bead*aDot),printIn);
}`;

const MAIN_GLIMMER = `if(uImp1.w>0.){
float seat=uImp1.z;vec2 d=(p-uEye.xy)*uEye.z;
float edge=d.y-(1.-seat)*(.65*sin(3.8*d.x+.3)-.31);
float waist=1.-S(.45,1.1,abs(d.x+.12*(1.-seat)));
float gap=exp(-abs(edge)/mix(.21,.026,seat))*waist*uImp1.w;
vec3 glimmer=mix(vec3(.85,.53,.19),vec3(1.,.91,.66),exp(-abs(edge)*33.));
c=mix(c,glimmer*(1.-clearArea),gap*(.62+.32*spot(field,.46)));
}`;

export const liveFragment = () => `${COMMON_PRELUDE}
uniform vec4 uLens,uLensBox;
${COMMON_HELPERS}
vec3 imprint(vec2 p,vec3 base,float coverage){
vec2 q=p-uPanel.xy,uv=q*uPanelInv.xy;
if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.){
float dx=q.x-uPanel.z*.5;
vec2 local=vec2(abs(dx)-uLens.x,q.y-uLens.y);
vec2 delta=abs(local)-uLensBox.xy+uLensBox.z;
float inside=1.-S(-2.,2.,length(max(delta,0.))-uLensBox.z);
float lid=0.;vec3 plate=vec3(0.);
if(inside>0.){
bool leftEye=dx<0.;
float open=leftEye?uImp0.x:uImp0.y;
float b=min(1.,2.*abs(local.x)*uLens.z),bow=b*b;
float aperture=mix(.009,.59,open)*(1.-.10*bow);
float ly=local.y*uLens.w;
float contact=abs(ly-.014*(1.-open)*bow)-aperture;
lid=S(-.009,.01,contact)*inside;
float shine=inside*(leftEye?uImp0.z:uImp0.w);
vec3 col=vec3(.078,.076,.091);
if(shine>0.){
float along=dx*uLens.z,g=along+.68-1.55*open;
float glint=exp(-2.8*g*g),upper=1.-S(-.025,.025,ly);
vec3 rim=vec3(.64,.43,.205)*exp(-24.*abs(contact))+vec3(.73,.659,.502)*exp(-135.*abs(contact-.008));
col=min(vec3(1.),col+rim*shine*(.22+.78*upper)*(.16+.76*glint));
}
plate=lid*col;
}
float corner=uPanelInv.w;
vec2 edge=abs(q-.5*uPanel.zw)-.5*uPanel.zw+corner;
float sd=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-corner;
float mask=coverage*(1.-smoothstep(-.5,.5,sd));
clearArea=mask*(1.-lid);
base=mix(base,plate,mask);
}
return base;
}
void main(){
vec2 p=vP;float t=uT0.x;
if(t>=5.62){if(p.y<uPanel.y){outColor=vec4(0.);return;}outColor=vec4(imprint(p,paper,1.),1.-clearArea);return;}
vec2 q=(p-uT3.yz)*uPanelInv.z;
${MAIN_MIDDLE}
vec2 grid=exact+loose*uT4.w*vec2(.59*crest+.28*dir.y*S(.0,.12,ell),.42*sin(flow*5.-.3*clock));
${MAIN_DOTS}
if(t>3.68){
float cover=uImp1.x;
if(cover<1.){float delay=.36*length((p-uEye.xy)*uPanelInv.xy);float birth=S(3.68,5.5,t-delay+.37*gain);cover=mix(spot(field,.85*birth)*S(0.,.20,birth),1.,cover);}
c=imprint(p,uImp1.y>0.?mix(c,paper,uImp1.y):c,cover);
${MAIN_GLIMMER}
}
outColor=vec4(c,1.-clearArea);
if(t>3.555&&p.y<uPanel.y){float lift=S(3.68,4.95,t+.25*(ridge-.5));outColor=vec4(c,1.)*(1.-lift);}
}`;

export const offlineFragment = () => `${COMMON_PRELUDE}
uniform vec2 uHand,uPixel,markBox;
uniform vec4 artBox,uGlyph;
uniform sampler2D rows,hero,marks;
${COMMON_HELPERS}
float letter(vec2 uv){ivec2 id=ivec2(floor(uv+.5)),ts=textureSize(rows,0);float r=texelFetch(rows,clamp(id,ivec2(0),ts-1),0).r;return(all(greaterThanEqual(id,ivec2(0)))&&all(lessThan(id,ts)))?r:0.;}
vec3 imprint(vec2 p,vec3 base,float coverage){
vec2 q=p-uPanel.xy,uv=q*uPanelInv.xy;
if(uv.x>=0.&&uv.x<=1.&&uv.y>=0.&&uv.y<=1.){
float dx=q.x-uPanel.z*.5,seam=.34*artBox.x;
vec2 ray=vec2(.5+sign(dx)*(min(abs(dx),seam)/artBox.x+max(abs(dx)-seam,0.)*.16/artBox.w),(q.y-artBox.z)/artBox.y);
if(abs(artBox.x-uPanel.z)<.001&&abs(artBox.y-uPanel.w)<.001)ray=uv;
float slope=abs(dx)>seam?.16/artBox.w:1./artBox.x;
vec3 plate=textureGrad(hero,ray,vec2(uPixel.x*slope,0.),vec2(0.,uPixel.y/artBox.y)).rgb;
vec2 size=vec2(textureSize(hero,0));
bool portrait=size.x<size.y;
float bridge=size.x*(portrait?.036:.02);
float lensW=portrait?(.93*size.x-bridge)*.5:1.32*.76*size.y;
float lensH=portrait?min(2.2*lensW,.64*size.y):.76*size.y;
vec2 local=vec2(abs(ray.x-.5)*size.x-.5*(lensW+bridge),(ray.y-(portrait?.56:.54))*size.y);
float rounding=.2*min(lensW,lensH);
vec2 delta=abs(local)-.5*vec2(lensW,lensH)+rounding;
float inside=1.-S(-2.,2.,length(max(delta,0.))-rounding);
if(inside>0.){
bool leftEye=ray.x<.5;
float open=leftEye?uImp0.x:uImp0.y;
float b=min(1.,2.*abs(local.x)/lensW),bow=b*b;
float aperture=mix(.009,.59,open)*(1.-.10*bow);
float ly=local.y/lensH;
float contact=abs(ly-.014*(1.-open)*bow)-aperture;
float lid=S(-.009,.01,contact)*inside;
plate=mix(plate,vec3(.078,.076,.091),lid);
float shine=inside*(leftEye?uImp0.z:uImp0.w);
if(shine>0.){
float along=(ray.x-.5)*size.x/lensW,g=along+.68-1.55*open;
float glint=exp(-2.8*g*g),upper=1.-S(-.025,.025,ly);
vec3 rim=vec3(.64,.43,.205)*exp(-24.*abs(contact))+vec3(.73,.659,.502)*exp(-135.*abs(contact-.008));
plate+=rim*shine*(.22+.78*upper)*(.16+.76*glint)*(1.-plate);
}
}
vec2 mu=vec2((q.x-(uv.x<.5?0.:uPanel.z-markBox.x))/markBox.x,q.y/markBox.y);
vec4 mark=textureGrad(marks,mu,vec2(uPixel.x/markBox.x,0.),vec2(0.,uPixel.y/markBox.y));
plate=mix(plate,mark.rgb,mark.a*float((uv.x<.5)==(mu.x<.5)));
float corner=portrait?10.:20.;
vec2 edge=abs(q-.5*uPanel.zw)-.5*uPanel.zw+corner;
float sd=length(max(edge,0.))+min(max(edge.x,edge.y),0.)-corner;
float mask=coverage*(1.-smoothstep(-.5,.5,sd));
base=mix(base,plate,mask);
}
return base;
}
void main(){
vec2 p=vP;float t=uT0.x;
if(t>=5.62){vec2 exact=(p-uOrigin.xy)*uOrigin.z;float r=letter(exact);vec3 base=mix(paper,ink,spot(exact,r*(3./14.))*step(.001,r));outColor=vec4(imprint(p,base,1.),1.);return;}
vec2 q=(p-uT3.yz)*uPanelInv.z-uHand*.018*uT0.z;
${MAIN_MIDDLE}
vec2 grid=exact+loose*(uT4.w*vec2(.59*crest+.28*dir.y*S(.0,.12,ell),.42*sin(flow*5.-.3*clock))+.17*uHand);
${MAIN_DOTS}
float radius=0.,target=0.;
if(t>3.41){radius=letter(exact);target=radius*(3./14.);vec2 seated=mix(grid,exact,uGlyph.x);c=mix(c,ink,spot(seated,mix(.34,target,uGlyph.y))*step(.001,radius)*uGlyph.z);}
if(t>3.68){
float cover=uImp1.x;
if(cover<1.){float delay=.36*length((p-uEye.xy)*uPanelInv.xy);float birth=S(3.68,5.5,t-delay+.37*gain);cover=mix(spot(field,.85*birth)*S(0.,.20,birth),1.,cover);}
vec3 src=uImp1.y>0.?mix(c,mix(paper,ink,spot(exact,target)*step(.001,radius)),uImp1.y):c;
c=imprint(p,src,cover);
${MAIN_GLIMMER}
}
outColor=vec4(c,1.);
}`;
