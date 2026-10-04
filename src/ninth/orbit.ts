import {
  MeshBuilder,
  Scene,
  ShaderMaterial,
  Texture,
  TransformNode,
  Vector3,
} from "@babylonjs/core";

const vertex = `precision highp float;
attribute vec3 position;
uniform mat4 world, worldViewProjection;
varying vec3 point;
void main(){point=(world*vec4(position,1.)).xyz;gl_Position=worldViewProjection*vec4(position,1.);}`;

export function createOrbit(scene: Scene, parent: TransformNode) {
  // Orbital distances use one scene unit per four kilometres.
  const radius = 6371 / 4;
  const center = new Vector3(
    0,
    -(radius + 143.2 / 4) * Math.cos(0.25),
    -8 + (radius + 143.2 / 4) * Math.sin(0.25),
  );
  const pending: Promise<void>[] = [];
  function texture(path: string) {
    let resolve!: () => void, reject!: (error: Error) => void;
    const promise = new Promise<void>((ok, fail) => {
      resolve = ok;
      reject = fail;
    });
    pending.push(promise);
    void promise.catch(() => {});
    const map = new Texture(
      path,
      scene,
      false,
      false,
      Texture.TRILINEAR_SAMPLINGMODE,
      resolve,
      () => reject(new Error(`Could not load ${path}`)),
    );
    map.anisotropicFilteringLevel = 8;
    return map;
  }
  const ground = texture("textures/earth-surface.jpg");
  const clouds = texture("textures/earth-clouds.jpg");
  const region = texture("textures/nepal-approach.jpg");
  const earth = MeshBuilder.CreateSphere(
    "Earth",
    { diameter: radius * 2, segments: 192 },
    scene,
  );
  earth.parent = parent;
  earth.position.copyFrom(center);
  const surface = new ShaderMaterial(
    "satellite-surface",
    scene,
    {
      vertexSource: vertex,
      fragmentSource: `precision highp float;
  varying vec3 point;
  uniform vec3 center, eye;
  uniform sampler2D surfaceMap, cloudMap, regionMap;
  uniform float originLatitude, deck;
  float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
  float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
  float fbm(vec2 q){float s=0.,a=.5;mat2 m=mat2(1.6,1.2,-1.2,1.6);for(int i=0;i<6;i++){s+=noise(q)*a;q=m*q+vec2(4.1,1.7);a*=.5;}return s;}
  // Stratocumulus over the approach (km around Everest). It hides the
  // satellite mosaic going soft at low altitude and matches the cloud sea
  // the valley scene opens on.
  float cloudDeck(vec2 km){
    vec2 w=vec2(fbm(km/90.),fbm(km/90.+7.3));
    float body=fbm(km/16.+w*2.2)+.35*(fbm(km/2.2)-.5);
    float dist=length(km);
    float clear=smoothstep(10.,38.,dist)*smoothstep(1400.,500.,dist);
    return smoothstep(.4,.66,body)*clear;
  }
  void main(){
    vec3 n=normalize(point-center);
    float a=dot(n,vec3(0.,.9689124,-.247404));
    float b=dot(n,vec3(0.,.247404,.9689124));
    float latitude=asin(clamp(a*sin(originLatitude)+b*cos(originLatitude),-1.,1.));
    float longitude=1.518436+atan(n.x,a*cos(originLatitude)-b*sin(originLatitude));
    vec2 uv=vec2(fract(longitude/6.2831853+.5),.5-latitude/3.14159265);
    vec3 land=texture2D(surfaceMap,uv).rgb;
    vec2 regional=vec2((longitude*57.2957795-82.125)/11.25,(33.75-latitude*57.2957795)/14.625);
    float border=min(min(regional.x,1.-regional.x),min(regional.y,1.-regional.y));
    float coverage=smoothstep(0.,.035,border);
    land=mix(land,texture2D(regionMap,clamp(regional,0.,1.)).rgb,coverage);
    vec2 km=vec2((longitude-1.51705)*cos(latitude),latitude-.48852)*6371.;
    float puffs=deck>0.?cloudDeck(km)*deck:0.;
    float puffShade=deck>0.?cloudDeck(km+vec2(.9,-.7))*deck:0.;
    float luminance=dot(land,vec3(.2126,.7152,.0722));
    land=mix(vec3(luminance),land,.78);
    float cloud=texture2D(cloudMap,uv).r*(1.-coverage);
    float shadow=texture2D(cloudMap,uv+vec2(.00025,-.0002)).r*(1.-coverage);
    land*=1.-shadow*.22;
    vec3 color=mix(land,vec3(.95,.975,1.),smoothstep(.12,.9,cloud));
    // Cloud tops: lit where the field rises toward the sun, with ground shadow.
    color*=1.-puffShade*.35*(1.-puffs);
    vec3 top=vec3(.97,.98,1.)*(.86+.14*clamp((puffs-puffShade)*2.+.5,0.,1.));
    color=mix(color,top,puffs);
    float sun=.4+.6*max(0.,dot(n,normalize(vec3(-.35,1.,-.45))));
    float mu=max(.08,dot(n,normalize(eye-point)));
    float haze=min(.68,1.-exp(-.065/mu));
    gl_FragColor=vec4(mix(color*sun,vec3(.28,.47,.68),haze),1.);
  }`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "center", "originLatitude", "eye", "deck"],
      samplers: ["surfaceMap", "cloudMap", "regionMap"],
    },
  );
  surface.setVector3("center", center);
  surface.setTexture("surfaceMap", ground);
  surface.setTexture("cloudMap", clouds);
  surface.setTexture("regionMap", region);
  surface.setFloat("originLatitude", (20 * Math.PI) / 180);
  surface.setFloat("deck", 0);
  surface.onBindObservable.add(()=>surface.setVector3("eye",scene.activeCamera!.globalPosition));
  earth.material = surface;
  const atmosphere = MeshBuilder.CreateSphere(
    "atmospheric-scattering",
    { diameter: (radius + 20) * 2, segments: 192 },
    scene,
  );
  atmosphere.parent = parent;
  atmosphere.position.copyFrom(center);
  const air = new ShaderMaterial(
    "atmospheric-scattering",
    scene,
    {
      vertexSource: vertex,
      fragmentSource: `precision highp float;
  varying vec3 point;
  uniform vec3 center, eye;
  void main(){
    vec3 origin=eye-center, ray=normalize(point-eye);
    float b=dot(origin,ray), c=dot(origin,origin);
    float outer=1612.75;
    float root=sqrt(max(0.,b*b-c+outer*outer));
    float entry=max(0.,-b-root), exit=-b+root;
    float ground=b*b-c+1592.75*1592.75;
    if(ground>0.) exit=min(exit,-b-sqrt(ground));
    float stepSize=max(0.,exit-entry)/16.;
    float density=0.;
    for(int i=0;i<16;i++){
      vec3 p=origin+ray*(entry+(float(i)+.5)*stepSize);
      float height=max(0.,(length(p)-1592.75)*4.);
      density+=exp(-height/6.5)*stepSize*4.;
    }
    // Thin layered limb (earth-05, earth-10): long dense paths near the
    // surface glow pale, the thin upper air is a deep saturated blue.
    float opacity=1.-exp(-density*.02);
    vec3 color=mix(vec3(.06,.2,.78),vec3(.66,.84,1.),smoothstep(.35,.95,opacity));
    gl_FragColor=vec4(color,opacity*.92);
  }`,
    },
    {
      attributes: ["position"],
      uniforms: ["world", "worldViewProjection", "center", "eye"],
      needAlphaBlending: true,
    },
  );
  air.setVector3("center", center);
  air.disableDepthWrite = true;
  air.backFaceCulling = false;
  air.onBindObservable.add(() =>
    air.setVector3("eye", scene.activeCamera!.globalPosition),
  );
  atmosphere.material = air;
  return {
    region,
    ready: Promise.all(pending).then(() => {}),
    update(altitude: number, cloudDeck = 0) {
      surface.setFloat("deck", cloudDeck);
      const distance = radius + Math.max(altitude, 6000) / 4000;
      const approach = Math.max(0, Math.min(1, (143200 - altitude) / 137100));
      surface.setFloat(
        "originLatitude",
        ((20 + 7.9 * approach) * Math.PI) / 180,
      );
      center.set(0, -distance * Math.cos(0.25), -8 + distance * Math.sin(0.25));
      earth.position.copyFrom(center);
      atmosphere.position.copyFrom(center);
      surface.setVector3("center", center);
      air.setVector3("center", center);
    },
  };
}
