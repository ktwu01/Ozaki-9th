import { Scene, ShaderMaterial } from "@babylonjs/core";
import { atmosphereGlsl } from "./atmosphere-glsl";

const vertexSource = `precision highp float;
attribute vec3 position,normal;attribute vec4 color;
uniform mat4 world,worldViewProjection;
varying vec3 p,n;varying vec4 baked;
void main(){p=(world*vec4(position,1.)).xyz;n=normalize(mat3(world)*normal);baked=color;gl_Position=worldViewProjection*vec4(position,1.);}`;

// Snow, fluted ice and exposed strata lit by a low sun. Large forms come from
// geometry and baked shadows; this adds metre-scale relief and material.
const fragmentSource = `precision highp float;
varying vec3 p,n;varying vec4 baked;uniform vec3 eye;
${atmosphereGlsl}
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fbm(vec2 q){float s=0.,a=.5;for(int i=0;i<4;i++){s+=noise(q)*a;q=q*2.03+17.1;a*=.5;}return s;}
float ridge(vec2 q){float s=0.,a=.5;for(int i=0;i<4;i++){float r=1.-abs(noise(q)*2.-1.);s+=r*r*a;q=q*2.07+5.3;a*=.5;}return s;}
float bump(vec2 q,float rocky){vec2 w=vec2(q.x*.8+q.y*.6,q.y*.8-q.x*.6);return ridge(q*.035)*9.*rocky+fbm(q*.08)*2.2+fbm(vec2(w.x*.7,w.y*.3))*.35+fbm(q*1.3)*.12;}
void main(){
  vec3 N0=normalize(n);
  vec3 toEye=eye-p;float dist=length(toEye);vec3 V=toEye/dist;
  vec2 q=p.xz;
  // Alpha carries the groomed-run mask from the bake (it follows the ski line).
  float run=max(baked.a,0.);
  // Negative alpha marks boulders: never groomed, never serac ice.
  float boulder=step(baked.a,-.5);
  float large=fbm(q*.0016);
  // Snow holds on gentler faces; steep DEM faces and crests shed to rock.
  float snowLine=N0.y+(baked.b-.5)*.5+(large-.5)*.22+(fbm(q*.012)-.5)*.12+clamp((p.y-5600.)*.00005,-.05,.08);
  float rocky=1.-max(smoothstep(.66,.84,snowLine),run);
  float detail=clamp(1.-dist/4500.,0.,1.);
  float e=.9+dist*.002;
  float h0=bump(q,rocky+.15),hx=bump(q+vec2(e,0.),rocky+.15),hz=bump(q+vec2(0.,e),rocky+.15);
  vec3 N=normalize(N0-vec3(hx-h0,0.,hz-h0)/e*(.55+.45*detail)*(1.1+rocky*.3));
  // Snow edges follow metre-scale relief: it fills gullies, crests stay bare.
  float gully=ridge(q*.035)-.42;
  snowLine+=(N.y-N0.y)*.8-gully*.16+(fbm(q*.07)-.5)*.10;
  float snow=max(smoothstep(.73,.77,snowLine),run);
  rocky=1.-snow;
  // Spine flutes: streaks running straight down steep snow faces.
  vec2 down=normalize(N0.xz+1e-4);
  float flute=noise(vec2(dot(q,vec2(-down.y,down.x))*.11,dot(q,down)*.006));
  float steepSnow=snow*smoothstep(.97,.80,N0.y)*(1.-run);
  vec3 snowAlbedo=vec3(.86,.89,.93)*(.94+.06*fbm(q*.4));
  snowAlbedo*=1.-steepSnow*(.18*flute);
  snowAlbedo=mix(snowAlbedo,vec3(.62,.76,.86),steepSnow*.25*(1.-flute));
  float band=smoothstep(.6,1.,sin(p.y*.021+fbm(q*.003)*9.+fbm(q*.03)*2.)*.5+.5);
  float tone=fbm(q*.011+fbm(q*.05)*1.5);
  vec3 rock=mix(vec3(.035,.034,.036),vec3(.13,.11,.09),tone);
  rock=mix(rock,vec3(.22,.18,.12),band*.2*fbm(q*.006));
  rock*=.65+.7*fbm(q*.25);
  vec3 albedo=mix(rock,snowAlbedo,snow);
  // Serac walls beside the ski run: blue glacier ice with vertical melt
  // streaks and pale horizontal strata where rock would otherwise show.
  float iceZone=smoothstep(4200.,4320.,p.z)*smoothstep(5080.,4980.,p.z)*smoothstep(330.,190.,abs(p.x));
  float ice=iceZone*smoothstep(.66,.38,N0.y)*(1.-run)*(1.-boulder);
  if(ice>.001){
    float streak=fbm(vec2(dot(q,vec2(-N0.z,N0.x))*.12,p.y*.02+fbm(q*.03)));
    float strata=smoothstep(.6,.95,sin(p.y*.35+fbm(q*.04)*9.)*.5+.5)*fbm(q*.08);
    vec3 iceAlbedo=mix(vec3(.16,.43,.58),vec3(.52,.78,.88),streak)*(.9+.25*strata);
    albedo=mix(albedo,iceAlbedo,ice);
  }
  float sun=baked.r,sky=baked.g;
  float ndl=max(0.,dot(N,SUN));
  vec3 skyLight=vec3(.30,.46,.80)*(.45+.35*N.y+.25*dot(N,normalize(vec3(SUN.x,0.,SUN.z))))*sky;
  vec3 bounce=vec3(.55,.55,.58)*.12*(1.-N.y)*sky;
  vec3 color=albedo*(SUN_COLOR*ndl*sun+skyLight+bounce);
  vec3 H=normalize(SUN+V);
  color+=SUN_COLOR*snow*sun*(.05*pow(max(0.,dot(N,H)),60.)+step(.9985,hash(floor(q*7.)+floor(V.xz*40.)))*.6*detail*ndl);
  color+=SUN_COLOR*ice*sun*.18*pow(max(0.,dot(N,H)),40.);
  // Light transmitted through thin ice keeps shaded seracs luminous blue.
  color+=vec3(.05,.20,.30)*ice*sky*.35;
  color=haze(color,eye,p);
  gl_FragColor=vec4(tonemap(color),1.);
}`;

export function mountainMaterial(scene: Scene) {
  const m = new ShaderMaterial(
    "snow-rock-strata",
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position", "normal", "color"],
      uniforms: ["world", "worldViewProjection", "eye"],
    },
  );
  m.onBindObservable.add(() =>
    m.setVector3("eye", scene.activeCamera!.globalPosition),
  );
  return m;
}
