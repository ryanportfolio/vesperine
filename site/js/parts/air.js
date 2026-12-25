// The air every module shares, so all pieces sit in one evening. GLSL, linear HDR radiance.
// About twenty-five minutes after sunset. Scale: sky behind the swarm ~0.01 to 0.05, the dying band at the
// horizon ~0.3 at its brightest (left), a drone light's core 20 and up, exposure 1.
// uHour: how late it is, 0 for that dusk, 1 for full night: the band dies first, then the blue; the city's own light in the damp air is what stays. Set from hour.k by every module that uses AIR.
export const hour = { k: 0 };
export const AIR = `
uniform float uHour;
const vec3 DUSK_DIR=normalize(vec3(-.42,-.09,-1.)); // the sun is already below the far shore, a little left
vec3 skyRadiance(vec3 d){
  float h=max(d.y,0.);
  float a=.5+.5*dot(normalize(d.xz+vec2(1e-5)),normalize(DUSK_DIR.xz)); float a2=a*a;
  float e1=exp(-h),e2=e1*e1,e3=e2*e1,e6=e3*e3,e7=e6*e1,e9=e6*e3,e13=e9*e3*e1,e15=e9*e6;
  vec3 c=vec3(.0024,.0050,.0150)+vec3(.0056,.0168,.0440)*e3; c*=1.-.62*uHour;                  // night coming down from above
  c+=vec3(.016,.050,.076)*e7*(.25+.75*a2)*(1.-.86*uHour);                                     // the last blue
  float late=1.-uHour;
  if(late>.001){
    float a4=a2*a2; c*=1.-.80*e15*a4*late;                                                    // the long path near the ground keeps no blue
    float eB=uHour<.001?e15*e3*e1:exp(-h*(19.+15.*uHour));
    c+=(vec3(.042,.029,.029)*e9*a4*a+vec3(.370,.150,.042)*eB*a4*a2)*late*(.03+.97*late);      // the band that is dying
  }
  if(uHour>.001) c+=vec3(.026,.019,.015)*e13*uHour;                                           // the city's glow in the haze
  return c;
}
// Damp air: light from distance t (metres) toward direction d is absorbed and replaced by a little horizon light.
// Looking down, less of that light is the horizon's and more of it is the blue from overhead.
vec3 hazeColor(vec3 d){ return skyRadiance(normalize(vec3(d.x,.055+max(-d.y,0.)*.9,d.z)))*.58; }
float hazeAmount(float t){ return 1.-exp(-t*.00036); }
vec3 haze(vec3 c,float t,vec3 d){ return mix(c,hazeColor(d),hazeAmount(t)); }
`;
