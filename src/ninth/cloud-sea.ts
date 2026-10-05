import { MeshBuilder, Scene, ShaderMaterial, TransformNode } from "@babylonjs/core";
import { atmosphereGlsl } from "./atmosphere-glsl";

// A broken cloud layer pooled in the lower valleys, seen from above as in
// summit photographs. Terrain above the layer pokes through by depth test.
export function createCloudSea(scene: Scene, parent: TransformNode) {
  const layer = MeshBuilder.CreateGround(
    "valley-cloud-sea",
    { width: 360000, height: 360000, subdivisions: 2 },
    scene,
  );
  layer.parent = parent;
  layer.position.set(0, 5900, 3000);
  layer.isPickable = false;
  const material = new ShaderMaterial(
    "valley-cloud-sea",
    scene,
    {
      vertexSource: `precision highp float;attribute vec3 position;uniform mat4 world,worldViewProjection;varying vec3 p;void main(){p=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float;varying vec3 p;uniform vec3 eye;uniform float time;
${atmosphereGlsl}
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fbm(vec2 q){float s=0.,a=.5;for(int i=0;i<6;i++){s+=noise(q)*a;q=q*2.02+3.7;a*=.5;}return s;}
void main(){
  vec2 q=p.xz/2600.+vec2(time*.004,0.);
  vec2 warp=vec2(fbm(q*.5),fbm(q*.5+9.2));
  float body=fbm(q+warp*1.4);
  // The valley around the run stays open; beyond it the cloud sea fills.
  float clear=smoothstep(3300.,6500.,length((p.xz-vec2(0.,2700.))*vec2(1.6,.8)));
  float density=smoothstep(.38,.56,body)*clear;
  if(density<.01)discard;
  // Puffy tops: brighter where the density field rises toward the sun.
  float lit=clamp(.55+(fbm(q+warp*1.4+vec2(.02,.015))-body)*-18.,.25,1.);
  vec3 color=vec3(.95,.97,1.)*(SUN_COLOR*.26*lit+vec3(.30,.46,.80)*.55);
  color=haze(color,eye,p);
  gl_FragColor=vec4(tonemap(color),density*.92);
}`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "eye", "time"],
      needAlphaBlending: true,
    },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  let time = 0;
  material.onBindObservable.add(() => {
    material.setVector3("eye", scene.activeCamera!.globalPosition);
    material.setFloat("time", time);
  });
  layer.material = material;
  return {
    /** `height` lets the layer sink as the diver drops into the valley. */
    update(dt: number, height = 5900) {
      time += dt;
      layer.position.y = height;
    },
  };
}
