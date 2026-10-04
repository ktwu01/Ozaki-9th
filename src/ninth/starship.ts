import {
  Mesh,
  Vector3,
  MeshBuilder,
  Scene,
  ShaderMaterial,
  TransformNode,
  VertexData,
} from "@babylonjs/core";

/** Hull radius (9 m Starship) and the axis it shares with the airlock door. */
export const hull = { radius: 4.6, axisZ: -2.32 - 4.6, door: 2.08 };
// Shared with the airlock lighting: sunlight falls on the door side.
export const orbitSun = [0.55, 0.65, 0.52] as const;

const vertexSource = `precision highp float;
attribute vec3 position,normal;attribute vec2 uv;
uniform mat4 world,worldViewProjection;
varying vec3 p,n,local;varying vec2 surf;
void main(){local=position;p=(world*vec4(position,1.)).xyz;n=normalize(mat3(world)*normal);surf=uv;gl_Position=worldViewProjection*vec4(position,1.);}`;

// Brushed 304L rings with weld seams on the lee side; black hexagonal heat
// tiles with a jagged, staggered border on the windward (Earth-facing) side,
// following ship-02, ship-04 and ship-10.
const fragmentSource = `precision highp float;
varying vec3 p,n,local;varying vec2 surf;
uniform vec3 eye,sun;uniform float doorCut,tileOnly;
float hash(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);}
// Hex cell: xy = centre, z = distance to the cell edge.
vec3 hex(vec2 q){
  const vec2 s=vec2(1.,1.7320508);
  vec4 c=floor(vec4(q,q-vec2(.5,1.))/s.xyxy)+.5;
  vec4 h=vec4(q-c.xy*s,q-(c.zw+.5)*s);
  vec2 d=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw;
  vec2 centre=q-d;
  vec2 a=abs(d);float edge=.5-max(dot(a,s*.5),a.x);
  return vec3(centre,edge);
}
void main(){
  if(doorCut>.5&&abs(local.x)<${hull.door.toFixed(2)}&&abs(local.y)<${hull.door.toFixed(2)}&&local.z>-4.)discard;
  vec3 N=normalize(n),V=normalize(eye-p),L=normalize(sun);
  // Flaps are boxes: tile them in their own plane instead of box UVs.
  vec2 q0=tileOnly>.5?local.xz:surf;
  float along=q0.x,arc=q0.y;
  vec3 cell=hex(vec2(along,arc)/.31);
  vec2 id=cell.xy;
  float theta=id.y*.31/${hull.radius.toFixed(2)};
  // Border steps cell by cell, so it zigzags along tile edges.
  float border=-.53+.05*sin(id.x*.21)+.035*(hash(floor(id*vec2(.5,1.)))-.5);
  float tile=max(tileOnly,step(theta,border)*step(-3.14159+.53,theta));
  // Steel: streaks along the ring direction, rings every 1.83 m, staggered seams.
  float ring=abs(fract(along/1.83)-.5);
  float weld=smoothstep(.012,.0,ring-.488);
  float seam=smoothstep(.01,.0,abs(fract(arc/2.9+floor(along/1.83)*.37)-.5)-.497);
  float brushed=noise(vec2(along*.6,arc*55.))*.6+noise(vec2(along*2.,arc*160.))*.4;
  vec3 steel=vec3(.52,.55,.58)*(.82+.25*brushed)*(1.-.45*weld)*(1.-.35*seam);
  // Reentry heat tint and soot near the tile line.
  float scorch=smoothstep(.45,0.,arc/${hull.radius.toFixed(2)}-border)*(.6+.4*noise(vec2(along*.8,arc*3.)));
  steel=mix(steel,vec3(.33,.27,.22),scorch*.5);
  vec3 tileColor=vec3(.028,.031,.036)*(.75+.6*hash(id));
  float grout=smoothstep(.035,.0,cell.z);
  tileColor=mix(tileColor,vec3(.16,.17,.18),grout*.8);
  // Missing and replaced tiles show the white felt beneath, as on ship-06.
  float missing=step(.996,hash(id+7.3))*(1.-tileOnly);
  tileColor=mix(tileColor,vec3(.72,.72,.68),missing*step(.04,cell.z));
  vec3 albedo=mix(steel,tileColor,tile);
  float metal=1.-tile;
  vec3 H=normalize(L+V);
  float ndl=max(0.,dot(N,L)),ndh=max(0.,dot(N,H));
  vec3 R=reflect(-V,N);
  // Space is black above, the sunlit Earth is a broad blue-white source below.
  vec3 env=mix(vec3(.004,.006,.01),vec3(.36,.52,.72),smoothstep(.05,-.35,R.y));
  vec3 earthshine=vec3(.25,.34,.46)*max(0.,-N.y*.7+.3);
  vec3 sunColor=vec3(1.,.97,.92)*2.4;
  vec3 diffuse=albedo*(sunColor*ndl*(1.-metal*.75)+earthshine);
  vec3 spec=sunColor*(metal*(pow(ndh,70.)*1.6+pow(ndh,9.)*.18)+(1.-metal)*pow(ndh,28.)*.12)*ndl;
  vec3 color=diffuse+spec+env*mix(.05,.62,metal)*albedo*1.4;
  color=color/(1.+color*.55);
  gl_FragColor=vec4(pow(color,vec3(1./2.2)),1.);
}`;

function material(scene: Scene, name: string, doorCut: boolean, tileOnly: boolean) {
  const m = new ShaderMaterial(
    name,
    scene,
    { vertexSource, fragmentSource },
    {
      attributes: ["position", "normal", "uv"],
      uniforms: ["world", "worldViewProjection", "eye", "sun", "doorCut", "tileOnly"],
    },
  );
  m.setFloat("doorCut", doorCut ? 1 : 0);
  m.setFloat("tileOnly", tileOnly ? 1 : 0);
  m.setVector3("sun", new Vector3(...orbitSun));
  m.onBindObservable.add(() =>
    m.setVector3("eye", scene.activeCamera!.globalPosition),
  );
  return m;
}

/**
 * Starship around the airlock: a 9 m stainless cylinder lying across the
 * view with the door cut into it, an ogive nose and four flaps.
 */
export function createStarship(scene: Scene, parent: TransformNode) {
  const R = hull.radius,
    positions: number[] = [],
    normals: number[] = [],
    uvs: number[] = [],
    indices: number[] = [];
  const segments = 160,
    stations: number[] = [];
  for (let x = -48; x < 10; x += 0.5) stations.push(x);
  for (let t = 0; t <= 1.0001; t += 1 / 28) stations.push(10 + t * 15);
  // Radius along the axis: barrel, then an ogive nose.
  const radius = (x: number) =>
    x <= 10 ? R : R * Math.pow(Math.max(0, 1 - Math.pow((x - 10) / 15, 2)), 0.62);
  for (const x of stations) {
    const r = Math.max(radius(x), 0.05),
      dr = (radius(x + 0.05) - radius(x - 0.05)) / 0.1;
    for (let j = 0; j <= segments; j++) {
      const theta = -Math.PI + (j / segments) * Math.PI * 2,
        cy = Math.sin(theta),
        cz = Math.cos(theta);
      positions.push(x, cy * r, hull.axisZ + cz * r);
      const len = Math.hypot(1, dr);
      normals.push(-dr / len, cy / len, cz / len);
      uvs.push(x, theta * R);
    }
  }
  const ring = segments + 1;
  for (let i = 0; i < stations.length - 1; i++)
    for (let j = 0; j < segments; j++) {
      const a = i * ring + j,
        b = a + 1,
        c = a + ring,
        d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  const data = new VertexData();
  Object.assign(data, { positions, normals, uvs, indices });
  const body = new Mesh("starship-hull", scene);
  data.applyToMesh(body);
  body.parent = parent;
  body.material = material(scene, "starship-steel-and-tiles", true, false);
  body.isPickable = false;
  const flapMaterial = material(scene, "starship-flap-tiles", false, true);
  for (const [x0, length, span] of [
    [13, 6.5, 2.4],
    [-46, 9, 3.6],
  ])
    for (const side of [-1, 1]) {
      const flap = MeshBuilder.CreateBox(
        "starship-flap",
        { width: length, height: 0.32, depth: span },
        scene,
      );
      flap.parent = parent;
      flap.position.set(x0 + length / 2, -1.9, hull.axisZ + side * (R * 0.92 + span / 2));
      flap.rotation.x = side * 0.28;
      flap.material = flapMaterial;
      flap.isPickable = false;
    }
  return body;
}
