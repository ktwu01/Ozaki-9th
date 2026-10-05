import { sunDirection } from "./scenery";

const [sx, sy, sz] = sunDirection.map((c) => c.toFixed(4));

// Shared by the sky dome and terrain haze so distant ridges dissolve into
// exactly the sky colour behind them. Colours are linear; tonemap() at the end.
export const atmosphereGlsl = `
const vec3 SUN=vec3(${sx},${sy},${sz});
const vec3 SUN_COLOR=vec3(1.,.65,.32)*3.2;
vec3 skyColor(vec3 d){
  float h=max(d.y,0.);
  // Thin air at 5-6 km: the zenith is a deep saturated blue.
  vec3 zenith=vec3(.018,.075,.30);
  vec3 horizon=vec3(.48,.39,.46);
  vec3 color=mix(horizon,zenith,pow(h,.42));
  float below=clamp(-d.y*6.,0.,1.);
  color=mix(color,vec3(.36,.47,.62),below);
  float mu=max(0.,dot(d,SUN));
  color=mix(color,vec3(.68,.32,.15),pow(mu,8.)*exp(-h*12.)*.45);
  color+=SUN_COLOR*(.035*pow(mu,6.)+.10*pow(mu,64.))*(1.-h*.6);
  return color;
}
vec3 tonemap(vec3 c){
  c*=.6;
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  return pow(c,vec3(1./2.2));
}
// Aerial perspective with density thinning by altitude.
vec3 haze(vec3 color,vec3 eye,vec3 p){
  vec3 ray=p-eye;float d=length(ray);vec3 dir=ray/d;
  float height=(eye.y+p.y)*.5;
  float density=exp(-(height-4500.)/6500.);
  vec3 tau=d*density*vec3(4.2e-5,5.6e-5,7.4e-5);
  vec3 transmit=exp(-tau);
  vec3 air=skyColor(normalize(vec3(dir.x,max(dir.y,.015),dir.z)));
  return color*transmit+air*(1.-transmit);
}
`;
