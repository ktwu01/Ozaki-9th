import {
  MeshBuilder,
  Scene,
  FreeCamera,
  ShaderMaterial,
} from "@babylonjs/core";

// Heated air seen from the helmet, after the Starship onboard views and the
// Orion window footage (reentry-00/03/06, orion-02): a white-pink bow shock
// just below the frame where the body meets the flow, translucent lavender
// sheets streaming back from it, and a violet wash over the whole sky. The
// horizon stays readable through it; it is not a wall of flame.
const fragmentSource = `precision highp float;varying vec2 v;
uniform float time,strength,aspect,shock;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.07+3.1)*.28+noise(p*4.13+7.7)*.17;}
void main(){
  vec2 p=v*2.-1.;p.x*=aspect;
  // Leading edge of the body: just below the frame, slightly off centre.
  vec2 hot=vec2(.18*aspect,-1.22+.03*sin(time*7.));
  vec2 d=p-hot;float r=length(d);float ang=atan(d.x,d.y);
  float flicker=.92+.08*noise(vec2(time*9.,1.));
  float core=exp(-r*r*3.2)*flicker;
  float halo=exp(-r*1.25);
  // Sheets flow outward from the shock, stretched along the flow.
  float flow=r*1.6-time*2.6;
  float sheets=fbm(vec2(ang*9.,flow));
  sheets=smoothstep(.45,.85,sheets)*smoothstep(2.8,.4,r);
  float fine=noise(vec2(ang*38.,r*.9-time*5.5));
  float streaks=pow(fine,8.)*smoothstep(1.8,.3,r)*1.2;
  // Edges of the view: flow wraps past the shoulders and is brighter there.
  float sides=smoothstep(.55,1.,abs(v.x*2.-1.))*smoothstep(1.,-.2,v.y*2.-1.);
  float sideFlow=smoothstep(.5,.9,fbm(vec2((v.x*2.-1.)*3.,v.y*5.-time*3.)))*sides;
  vec3 white=vec3(1.,.95,.97),pink=vec3(1.,.5,.68),lavender=vec3(.72,.55,1.),violet=vec3(.42,.24,.85),amber=vec3(1.,.62,.32);
  vec3 color=violet*.55;
  color=mix(color,lavender,clamp(sheets+sideFlow,0.,1.));
  color=mix(color,pink,clamp(halo*1.4,0.,1.));
  color=mix(color,amber,clamp(streaks*halo*2.,0.,1.));
  color=mix(color,white,clamp(core*1.2+shock*.4,0.,1.));
  float alpha=.16+.55*halo+core+.35*sheets*(.4+halo)+.3*sideFlow+.4*streaks+shock*.35;
  gl_FragColor=vec4(color,clamp(alpha*strength,0.,.94));
}`;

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
      fragmentSource,
    },
    {
      attributes: ["position", "uv"],
      uniforms: ["worldViewProjection", "time", "strength", "aspect", "shock"],
      needAlphaBlending: true,
    },
  );
  material.disableDepthWrite = true;
  mesh.material = material;
  return {
    update(time: number, strength: number, shock = 0) {
      mesh.setEnabled(strength > 0.005);
      const aspect = scene.getEngine().getAspectRatio(camera),
        height = Math.tan(camera.fov / 2) * 1.5;
      mesh.scaling.set(height * aspect, height, 1);
      material.setFloat("time", time);
      material.setFloat("strength", strength);
      material.setFloat("aspect", aspect);
      material.setFloat("shock", shock);
    },
  };
}
