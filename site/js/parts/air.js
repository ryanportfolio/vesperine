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
  vec3 c=vec3(.0024,.0050,.0150)+vec3(.0056,.0168,.0440)*exp(-h*3.); c*=1.-.62*uHour;            // night coming down from above
  c+=vec3(.016,.050,.076)*exp(-h*7.)*(.25+.75*a2)*(1.-.86*uHour);                               // the last blue
  c*=1.-.80*exp(-h*15.)*a2*a2*(1.-uHour);                                                   // the long path near the ground keeps no blue
  float late=1.-uHour; c+=(vec3(.042,.029,.029)*exp(-h*9.)*a2*a2*a*late+vec3(.370,.150,.042)*exp(-h*mix(19.,34.,uHour))*a2*a2*a2*late)*(.03+.97*late); // the band that is dying
  c+=vec3(.026,.019,.015)*exp(-h*13.)*uHour; // the city's glow in the haze
  return c;
}
// Damp air: light from distance t (metres) toward direction d is absorbed and replaced by a little horizon light.
// Looking down, less of that light is the horizon's and more of it is the blue from overhead.
vec3 hazeColor(vec3 d){ return skyRadiance(normalize(vec3(d.x,.055+max(-d.y,0.)*.9,d.z)))*.58; }
float hazeAmount(float t){ return 1.-exp(-t*.00036); }
vec3 haze(vec3 c,float t,vec3 d){ return mix(c,hazeColor(d),hazeAmount(t)); }
`;
