import { Scene, ShaderMaterial, Texture } from "@babylonjs/core";
export function mountainMaterial(scene: Scene, imagery: Texture) {
  const m = new ShaderMaterial(
    "snow-rock-strata",
    scene,
    {
      vertexSource: `precision highp float;attribute vec3 position,normal;uniform mat4 world,worldViewProjection;varying vec3 p,n;void main(){p=(world*vec4(position,1.)).xyz;n=normalize(mat3(world)*normal);gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float;varying vec3 p,n;uniform vec3 eye;uniform sampler2D imagery;
 float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 void main(){vec3 normal=normalize(n);float large=noise(p.xz*.008);float grain=noise(p.xz*.25);float strata=sin(p.y*.055+noise(p.xz*.025)*12.);float snow=smoothstep(.42,.79,normal.y+(large-.5)*.3+max(0.,p.y-6500.)*.00012);vec3 rock=mix(vec3(.18,.20,.22),vec3(.34,.35,.34),large*.7+strata*.1+.2);vec3 ice=vec3(.78,.86,.91)*( .9+grain*.1);vec3 color=mix(rock,ice,snow);
 vec2 coordinates=vec2((86.925+p.x/98370.-82.125)/11.25,(33.75-27.9-p.z/111320.)/14.625);
 vec3 satellite=texture2D(imagery,coordinates).rgb;
 color=mix(color,satellite,smoothstep(500.,1600.,abs(p.x))*.55);float sun=max(0.,dot(normal,normalize(vec3(.5,.9,-.35))));color*=.36+sun*.72;float fog=1.-exp(-pow(length(p-eye)*.00013,2.));gl_FragColor=vec4(mix(color,vec3(.56,.68,.76),fog),1.);}`,
    },
    {
      attributes: ["position", "normal"],
      uniforms: ["world", "worldViewProjection", "eye"],
      samplers:["imagery"],
    },
  );
  m.setTexture("imagery",imagery);
  m.onBindObservable.add(() =>
    m.setVector3("eye", scene.activeCamera!.globalPosition),
  );
  return m;
}
