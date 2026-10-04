import bpy, math, pathlib, os
from mathutils import Vector
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUTPUT=pathlib.Path(os.environ.get('NINTH_ASSET_OUTPUT',ROOT/'public/ninth/models'));OUTPUT.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,color,metal=0,rough=.5):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough
 return m
cloth=material('Ivory pressure weave',(.66,.69,.68),0,.84)
carbon=material('Carbon heat tiles',(.015,.025,.035),.1,.75)
steel=material('Brushed steel',(.32,.37,.4),.35,.36)
seam=material('Copper suit seams',(.63,.19,.05),.4,.55)
visor=material('Gold visor',(.26,.18,.055),.9,.12)
ice=material('Blue glacier ice',(.3,.55,.68),0,.32)
rock=material('Dark metamorphic rock',(.12,.17,.2),0,.94)
snow=material('Wind packed snow',(.77,.85,.91),0,.82)
panel=material('Insulated wall panels',(.46,.49,.48),.12,.8)
yellow=material('Safety ochre',(.8,.48,.065),.15,.55)
light=material('White light strips',(.72,.86,1),0,.25)
light.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.72,.86,1,1)
light.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=3
signal=material('Airlock green lamps',(.02,.4,.17),0,.4)
signal.node_tree.nodes.get('Principled BSDF').inputs['Emission Color'].default_value=(.02,.8,.25,1)
signal.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=2
def empty(name,parent=None,location=(0,0,0)):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.parent=parent;o.location=location;return o
def cube(name,size,position,mat,parent,bevel=.035):
 bpy.ops.mesh.primitive_cube_add(size=1);o=bpy.context.object;o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.location=position;o.parent=parent;o.data.materials.append(mat)
 if bevel:
  mod=o.modifiers.new('Rounded manufactured edges','BEVEL');mod.width=bevel;mod.segments=3
  mod=o.modifiers.new('Weighted face normals','WEIGHTED_NORMAL')
 return o
def sphere(name,size,position,mat,parent):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=8 if name in ['PanelScrew','Fastener'] else 24,ring_count=6 if name in ['PanelScrew','Fastener'] else 16);o=bpy.context.object;o.name=name;o.scale=size;o.location=position;o.parent=parent;o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 return o
def tube(name,a,b,radius,mat,parent):
 a,b=Vector(a),Vector(b);d=b-a;bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=radius,depth=d.length);o=bpy.context.object;o.name=name;o.location=(a+b)/2;o.rotation_euler=d.to_track_quat('Z','Y').to_euler();o.parent=parent;o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 mod=o.modifiers.new('Soft joint edges','BEVEL');mod.width=.012;mod.segments=2
 return o
def mesh(name,verts,faces,mat,parent):
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update();o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.parent=parent;o.data.materials.append(mat);return o
def export(root,name):
 groups={}
 for obj in list(root.children_recursive):
  if obj.type=='MESH':groups.setdefault((obj.parent,obj.active_material),[]).append(obj)
 for objects in groups.values():
  if len(objects)<2:continue
  bpy.ops.object.select_all(action='DESELECT')
  for obj in objects:
   obj.select_set(True);bpy.context.view_layer.objects.active=obj
   for mod in list(obj.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
  bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
 bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
 for child in root.children_recursive:child.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(OUTPUT/name),export_format='GLB',use_selection=True,export_yup=True,export_apply=True)
suit=empty('Suit')
cube('PressureTorso',(.58,.35,.75),(0,0,.18),cloth,suit,.12)
cube('ChestController',(.3,.08,.24),(0,-.22,.3),steel,suit,.025)
for x in [-.12,0,.12]:cube('StatusLight',(.04,.012,.014),(x,-.27,.33),seam,suit,.004)
cube('WaistSeal',(.6,.4,.09),(0,0,-.17),carbon,suit,.025)
shell=empty('Shell',suit)
cube('LiftingBack',(.69,.28,.82),(0,.24,.2),carbon,shell,.1)
for row in range(5):
 for col in range(4):
  x=(col-1.5)*.145;z=-.1+row*.14
  cube('HeatTile',(.138,.035,.13),(x,.405,z),carbon,shell,.01)
helmet=empty('Helmet',suit,(0,0,.82));sphere('HelmetDome',(.3,.28,.32),(0,0,0),cloth,helmet);sphere('Visor',(.255,.16,.2),(0,-.185,.02),visor,helmet)
for side in [-1,1]:
 sphere('HelmetLock',(.045,.055,.07),(side*.28,0,-.07),steel,helmet)
 arm=empty('ArmLeft' if side<0 else 'ArmRight',suit,(side*.37,0,.45))
 tube('UpperSleeve',(0,0,0),(side*.15,0,-.34),.125,cloth,arm);sphere('ElbowSeal',(.125,.125,.1),(side*.15,0,-.34),carbon,arm)
 tube('Forearm',(side*.15,0,-.36),(side*.23,-.04,-.65),.11,cloth,arm);sphere('Glove',(.13,.15,.16),(side*.25,-.04,-.72),cloth,arm)
 cube('GloveBack',(.18,.06,.17),(side*.25,.065,-.7),steel,arm,.025)
 leg=empty('LegLeft' if side<0 else 'LegRight',suit,(side*.17,0,-.22));tube('Thigh',(0,0,0),(side*.025,0,-.38),.14,cloth,leg);sphere('KneeGuard',(.15,.13,.14),(side*.025,-.04,-.4),carbon,leg);tube('Shin',(side*.025,0,-.43),(side*.035,0,-.78),.125,cloth,leg);cube('Boot',(.28,.4,.22),(side*.035,-.08,-.88),carbon,leg,.05)
 wing=empty('WingLeft' if side<0 else 'WingRight',suit)
 mesh('TensionPanel',[(side*.3,.08,.45),(side*1.2,.08,.3),(side*.36,.08,-.5)],[(0,1,2),(2,1,0)],cloth,wing)
 for n in range(3):tube('WingRib',(side*.33,.1,.3-n*.19),(side*(1.03-n*.2),.1,.27-n*.13),.012,seam,wing)
 ski=empty('SkiLeft' if side<0 else 'SkiRight',suit,(side*.21,-.2,-1.17));cube('SkiBase',(.15,1.9,.045),(0,0,0),carbon,ski,.035);tip=cube('SkiTip',(.15,.32,.045),(0,-.98,.075),seam,ski,.03);tip.rotation_euler.x=-.4
for side in [-1,1]:
 arm=bpy.data.objects['ArmLeft' if side<0 else 'ArmRight']
 for i in range(7):
  f=i/6;z=-.06-f*.23
  sphere('SleeveFold',(.13+.008*math.sin(i*3),.131,.035),(side*(.025+f*.1),0,z),cloth,arm)
 leg=bpy.data.objects['LegLeft' if side<0 else 'LegRight']
 for i in range(6):sphere('TrouserFold',(.145,.143,.025),(side*.013,0,-.08-i*.045),cloth,leg)
 cube('ShoulderHarness',(.075,.43,.13),(side*.245,0,.48),carbon,suit,.02)
 cube('BackHarness',(.065,.07,.65),(side*.27,.397,.18),cloth,shell,.014)
 cube('BootHeel',(.285,.075,.15),(side*.205,.12,-1.14),steel,suit,.012)
 for i in range(3):cube('SoleTread',(.28,.035,.025),(side*.205,-.22+i*.11,-1.22),steel,suit,.006)
 tube('HelmetRim',(side*.19,.16,.68),(side*.23,.07,.63),.035,steel,suit)
 cube('HelmetRearVent',(.09,.025,.09),(side*.13,.252,.82),carbon,suit,.012)
 for i in range(3):cube('VentFin',(.1,.035,.008),(side*.13,.265,.79+i*.025),steel,suit,.002)
for i in range(10):
 a=i/9*math.pi
 sphere('OxygenHose',(.038,.038,.045),(.31+math.sin(a)*.14,-.04,-.13+math.cos(a)*.22),seam,suit)
export(suit,'suit.glb')
airlock=empty('Airlock')
for side in [-1,1]:
 cube('SteelJamb',(.55,1.4,5.2),(side*2.55,0,0),steel,airlock,.14)
 cube('DoorSeal',(.1,.1,4.7),(side*2.23,-.74,0),carbon,airlock,.035)
 for row in range(9):sphere('Fastener',(.035,.022,.035),(side*2.52,-.715,-2.15+row*.53),carbon,airlock)
 for z in [-1.1,-.6]:tube('RailMount',(side*2.18,-.6,z),(side*2.18,-.92,z),.035,steel,airlock)
 tube('HandRail',(side*2.18,-.92,-1.1),(side*2.18,-.92,-.6),.045,cloth,airlock)
 cube('SteelInteriorWall',(.13,12,5.4),(side*2.9,5.6,0),steel,airlock,.04)
 for row in range(4):cube('WeldSeam',(.02,5.4,.015),(side*2.82,2.6,-2+row*1.3),carbon,airlock,.003)
cube('Header',(5.8,1.4,.5),(0,0,2.75),steel,airlock,.1);cube('Threshold',(5.8,1.6,.45),(0,0,-2.75),steel,airlock,.08);cube('Floor',(5.8,12,.12),(0,5.6,-2.95),steel,airlock,.02)
for col in range(12):cube('FloorGrip',(.15,4.4,.025),(-2.5+col*.45,2.3,-2.87),carbon,airlock,.003)
cube('Ceiling',(6,12,.2),(0,5.6,2.9),carbon,airlock,.015)
for side in [-1,1]:
 for row in range(3):
  for col in range(9):
   y=.65+col*1.35;z=-1.8+row*1.62
   cube('RecessedPanel',(.08,1.25,1.5),(side*2.8,y,z),panel,airlock,.045)
   for yy in [-.51,.51]:
    for zz in [-.63,.63]:sphere('PanelScrew',(.022,.028,.028),(side*2.75,y+yy,z+zz),steel,airlock)
 for y in [.05,1.4,2.75,4.1,5.45,6.8,8.15,9.5,10.85]:
  cube('StructuralRib',(.19,.12,5.6),(side*2.7,y,0),steel,airlock,.02)
  cube('CeilingRib',(5.4,.12,.16),(0,y,2.68),steel,airlock,.02)
 for z in [-2.6,2.42]:
  tube('ServiceConduit',(side*2.65,.1,z),(side*2.65,5.5,z),.045,carbon,airlock)
  tube('ConduitBand',(side*2.65,2,z-.01),(side*2.65,2.04,z-.01),.055,steel,airlock)
 tube('GrabRail',(side*2.45,.8,-.7),(side*2.45,4.6,-.7),.055,yellow,airlock)
 for y in [1,2.7,4.4]:tube('RailBracket',(side*2.45,y,-.7),(side*2.8,y,-.7),.035,steel,airlock)
 cube('CeilingLight',( .14,4.8,.035),(side*2.3,2.5,2.66),light,airlock,.006)
 cube('LatchConsole',(.09,.48,.7),(side*2.62,.1,.75),carbon,airlock,.03)
 for i in range(3):cube('LatchLamp',(.1,.08,.035),(side*2.55,-.05+i*.14,.94),signal,airlock,.009)
 for z in [-1.8,-.8,.2,1.2,2.2]:
  cube('DoorLatch',(.23,.12,.3),(side*2.34,-.78,z),steel,airlock,.025)
 for col in range(10):
  cube('ThresholdCaution',(.17,.35,.015),(side*(.27+col*.22),-.64,-2.51),yellow,airlock,.002)
for row in range(16):cube('FloorCrossGrip',(5.3,.045,.025),(0,.25+row*.3,-2.84),carbon,airlock,.002)
export(airlock,'airlock.glb')
for name,mat in [('icewall',ice),('rock',rock),('cornice',snow)]:
 root=empty(name)
 verts=[]
 for layer in range(3):
  for n in range(9):
   a=n/9*math.tau;r=(1-.2*layer)*(1+.14*math.sin(n*5+layer))
   verts.append((math.cos(a)*r,math.sin(a)*r,.8*layer))
 faces=[]
 for layer in range(2):
  for n in range(9):
   a=layer*9+n;b=layer*9+(n+1)%9;c=a+9;d=b+9;faces.extend([(a,b,c),(b,d,c)])
 faces.append(tuple(range(18,27)));mesh(name+'Mesh',verts,faces,mat,root);export(root,name+'.glb')
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/ninth/ninth.blend'))
