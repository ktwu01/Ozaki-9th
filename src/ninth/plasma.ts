import {
  MeshBuilder,
  Scene,
  FreeCamera,
  ShaderMaterial,
} from "@babylonjs/core";
export function createPlasma(scene: Scene, camera: FreeCamera) {
  const mesh = MeshBuilder.CreatePlane(
    "heated-air",
    { width: 2, height: 2 },
    scene,
  );
  mesh.parent = camera;
  mesh.position.z = 1.5;
  mesh.isPickable = false;
  const material = new ShaderMaterial(
    "heated-air",
    scene,
    {
      vertexSource: `precision highp float;attribute vec3 position;attribute vec2 uv;uniform mat4 worldViewProjection;varying vec2 v;void main(){v=uv;gl_Position=worldViewProjection*vec4(position,1.);}`,
      fragmentSource: `precision highp float;varying vec2 v;uniform float time, strength;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
 float fbm(vec2 p){return noise(p)*.57+noise(p*2.03)*.28+noise(p*4.01)*.15;}
 void main(){vec2 p=v*2.-1.;float edge=pow(abs(p.x),3.)+pow(abs(p.y),5.)*.6;float turbulence=fbm(vec2(p.x*7.,p.y*3.-time*1.8));float wake=smoothstep(.40,.95,edge+turbulence*.25);float wisps=fbm(vec2(p.x*19.+time*.3,p.y*5.-time*4.));vec3 color=mix(vec3(.65,.07,.015),vec3(1.,.66,.24),wisps);gl_FragColor=vec4(color,wake*(.14+wisps*.45)*strength);}`,
    },
    {
      attributes: ["position", "uv"],
      uniforms: ["worldViewProjection", "time", "strength"],
      needAlphaBlending: true,
    },
  );
  material.disableDepthWrite = true;
  mesh.material = material;
  return {
    update(time: number, strength: number) {
      mesh.setEnabled(strength > 0.005);
      const height = Math.tan(camera.fov / 2) * 1.5;
      mesh.scaling.set(
        height * scene.getEngine().getAspectRatio(camera),
        height,
        1,
      );
      material.setFloat("time", time);
      material.setFloat("strength", strength);
    },
  };
}
