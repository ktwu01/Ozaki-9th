import { FreeCamera, MeshBuilder, Scene, ShaderMaterial } from "@babylonjs/core";
import { atmosphereGlsl } from "./atmosphere-glsl";

export function createSky(scene: Scene, camera: FreeCamera) {
  const sky = MeshBuilder.CreateSphere(
    "high-altitude-sky",
    { diameter: 2 * camera.maxZ * 0.9, segments: 32 },
    scene,
  );
  sky.parent = camera;
  sky.isPickable = false;
  sky.infiniteDistance = false;
  const material = new ShaderMaterial(
    "mountain-sky",
    scene,
    {
      vertexSource: `precision highp float;attribute vec3 position;uniform mat4 world,worldViewProjection;varying vec3 direction;void main(){direction=mat3(world)*position;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float;varying vec3 direction;${atmosphereGlsl}
void main(){vec3 d=normalize(direction);vec3 c=skyColor(d);
float mu=max(0.,dot(d,SUN));c+=SUN_COLOR*smoothstep(.99996,.99999,mu)*12.;
gl_FragColor=vec4(tonemap(c),1.);}`,
    },
    { attributes: ["position"], uniforms: ["world", "worldViewProjection"] },
  );
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  sky.material = material;
  return sky;
}
