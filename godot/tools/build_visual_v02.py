"""Original modular harbor diorama generator. Blender 4.3+. Run in background."""
import bpy, math, random, sys
from pathlib import Path
from mathutils import Vector, Matrix
from math import sin, cos, pi
R=random.Random(413)
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/visual_v02'
OUT.mkdir(exist_ok=True)
SOURCE=ROOT.parent/'art_source/visual_v02'
REVIEW=ROOT.parent/'docs/visual_v02'
SOURCE.mkdir(parents=True,exist_ok=True); REVIEW.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
palette={}
def material(name, rgb):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*rgb,1); p.inputs['Roughness'].default_value=.88
    palette[name]=m; return m
def colors(name,rgb,n=4,spread=.08):
    return [material(name+str(i),tuple(max(0,min(1,c*(1+R.uniform(-spread,spread)))) for c in rgb)) for i in range(n)]
stone=colors('Limestone',(.51,.43,.32),5,.12)
paving=colors('Paving',(.67,.57,.43),7,.085)
mortar=material('Mortar',(.39,.34,.26))
trim=material('Warm limestone trim',(.82,.70,.51))
wood=colors('Cedar',(.36,.20,.095),5,.14)
darkwood=material('Deep oak',(.145,.085,.045))
glass=material('Muted blue window',(.09,.16,.18))
metal=material('Patinated iron',(.09,.12,.105))
leaf=colors('Olive leaves',(.18,.29,.095),5,.19)
red=colors('Terracotta roof',(.52,.19,.095),5,.16)
blue=colors('Blue glazed roof',(.095,.25,.38),5,.15)
green=colors('Sage roof',(.19,.32,.20),5,.16)
ochre=colors('Amber roof',(.64,.35,.105),5,.12)
walls=[material('Plaster '+name,c) for name,c in [('Melon',(.72,.33,.24)),('Ochre',(.77,.57,.25)),('Sage',(.43,.53,.33)),('Blue',(.30,.46,.53)),('Ivory',(.76,.68,.51)),('Rose',(.60,.32,.27))]]
canvas1=material('Cafe teal',(.08,.39,.46)); canvas2=material('Cafe canvas',(.91,.83,.63))
water=material('Bosphorus',(.035,.32,.39)); water.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.34
foam=material('Wake',(.39,.70,.68))
# Batched box mesh with a single bevel modifier per spatial chunk. No hundreds of draw calls.
class Batch:
    def __init__(self,name): self.name=name; self.v=[]; self.f=[]; self.indices=[]; self.mats=[]
    def add(self,vs,fs,m):
        off=len(self.v); self.v.extend(vs); self.f.extend(tuple(off+i for i in f) for f in fs)
        if m not in self.mats:self.mats.append(m)
        self.indices.extend([self.mats.index(m)]*len(fs))
    def box(self,x,y,z,w,d,h,m,rx=0,rz=0):
        rot=Matrix.Rotation(rz,3,'Z') @ Matrix.Rotation(rx,3,'X')
        v=[tuple(rot@Vector((a*w/2,b*d/2,c*h/2))+Vector((x,y,z))) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        self.add(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],m)
    def build(self,bevel=.025):
        me=bpy.data.meshes.new(self.name); me.from_pydata(self.v,[],self.f);me.update()
        o=bpy.data.objects.new(self.name,me);bpy.context.collection.objects.link(o)
        for m in self.mats:me.materials.append(m)
        for p,i in zip(me.polygons,self.indices):p.material_index=i
        if bevel:
            mod=o.modifiers.new('Soft edges','BEVEL');mod.width=bevel;mod.segments=1
            mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');mod.keep_sharp=True
        return o
def box(b,x,y,z,w,d,h,m,rx=0,rz=0):b.box(x,y,z,w,d,h,m,rx,rz)
def sphere(name,loc,scale,mat,sub=2):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def cylinder(name,loc,r,depth,mat,verts=20,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts,radius1=r,radius2=r if r2 is None else r2,depth=depth,location=loc)
    o=bpy.context.object;o.name=name;o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
    return o
# Terrace retaining wall and pale broad plaza grid, with deliberate space for cats.
ground=Batch('Terraces')
box(ground,0,3.5,-.52,26,15,1.04,mortar)
box(ground,0,7.4,.75,26,6.8,1.5,mortar)
for row in range(3):
    for j in range(9):
        yy=4.3+j*.72
        for sign in [-1,1]:box(ground,sign*13,yy,.25+row*.5,.24,.70,.47,R.choice(stone))
for row in range(3):
    for i in range(33):
        x=-12.6+i*.78+(row%2)*.26
        box(ground,x,4.02,.24+row*.5,.75,.24,.48,R.choice(stone))
for row in range(2):
    for i in range(33):
        x=-12.6+i*.78+(row%2)*.26
        box(ground,x,-4.05,-.77+row*.49,.75,.27,.47,R.choice(stone))
for i in range(27):
    for j in range(13):
        x=-12.5+i*.95; y=-3.65+j*.61
        if y>=3.8:continue
        box(ground,x,y,.035,.925,.585,.07,R.choice(paving))
for i in range(27):
    for j in range(11):
        box(ground,-12.5+i*.95,4.35+j*.61,1.535,.925,.585,.07,R.choice(paving))
for i in range(9):
    box(ground,-1.0,3.95-i*.36,1.44-i*.16,2.35,.58,.18,R.choice(stone))
for x in [-2.33,.33]:
    for i in range(8):box(ground,x,3.95-i*.36,1.58-i*.16,.30,.38,.35,trim)
ground.build(.025)
# Modular house shell, individual clay tiles, window recesses and bands.
def house(x,y,z,w,d,h,wall,roof,shop=False):
    b=Batch('House_%s_%s'%(x,y)); front=y-d/2; top=z+h
    box(b,x,y,z+h/2,w,d,h,wall)
    for side in [-1,1]:
        for k in range(5):
            box(b,x+side*(w/2-.15),front-.055,z+.27+k*(h-.55)/4,.29,.13,.24,trim)
    box(b,x,y,z+.13,w+.07,d+.07,.26,stone[1])
    box(b,x,y,top-.06,w+.17,d+.16,.22,trim)
    rise=.75; slope=math.atan2(rise,d/2); span=math.hypot(d/2,rise)
    # Gable wedge fills end triangles.
    for side in [-1,1]:
        xx=x+side*w/2
        b.add([(xx,front,top),(xx,y+d/2,top),(xx,y,top+rise)],[(0,1,2) if side>0 else (2,1,0)],wall)
        sg=1 if side<0 else -1
    for side in [-1,1]:
        angle=-side*slope
        for r in range(6):
            t=(r+.5)/6; yy=y+side*(d/2+.14)*(1-t); zz=top+.10+rise*t
            for i in range(math.ceil(w/.42)):
                xx=x-w/2+.19+i*.42+(r%2)*.08
                box(b,xx,yy,zz,.40,span/6+.075,.11,R.choice(roof),angle)
    box(b,x,y,top+rise+.12,w+.22,.18,.16,roof[0])
    box(b,x+w*.29,y+.28,top+rise*.72,.37,.42,.98,stone[2])
    box(b,x+w*.29,y+.28,top+rise*.72+.52,.47,.52,.12,trim)
    def window(xx,yy,zz,width=.68,height=.94,side=False):
        if not side:
            box(b,xx,yy,zz,width+.19,.13,height+.18,trim)
            box(b,xx,yy-.079,zz,width,.045,height,glass)
            box(b,xx,yy-.105,zz,.054,.055,height,darkwood)
            box(b,xx,yy-.105,zz,width,.055,.052,darkwood)
            box(b,xx,yy-.09,zz-height/2-.075,width+.26,.28,.12,trim)
        else:
            box(b,xx,yy,zz,.13,width+.19,height+.18,trim)
            box(b,xx+.08,yy,zz,.05,width,height,glass)
            box(b,xx+.117,yy,zz,.06,.055,height,darkwood)
            box(b,xx+.1,yy,zz-height/2-.065,.24,width+.25,.12,trim)
    levels=2 if h>3.4 else 1
    for lev in range(levels):
        zz=top-.92-lev*1.48
        for dx in [-w*.25,w*.25]:window(x+dx,front-.06,zz)
        for dy in [-d*.25,d*.25]:window(x+w/2+.055,y+dy,zz,side=True)
    box(b,x,front-.10,z+.70,.97,.12,1.4,trim)
    box(b,x,front-.19,z+.66,.76,.08,1.25,darkwood)
    for dx in [-.22,0,.22]:box(b,x+dx,front-.235,z+.66,.025,.025,1.16,wood[2])
    if shop:
        for i in range(10):
            xx=x-w*.46+i*w*.092
            box(b,xx,front-.65,z+1.75,w*.092,1.18,.065,canvas1 if i%2==0 else canvas2,.24)
            box(b,xx,front-1.24,z+1.56,w*.092,.07,.22,canvas1 if i%2==0 else canvas2)
        for dx in [-w*.43,w*.43]:box(b,x+dx,front-1.21,z+.76,.055,.055,1.52,darkwood)
        box(b,x,front-.09,z+2.17,w*.64,.13,.40,canvas1)
    b.build(.025)
house(-7.8,8.4,1.57,3.35,3.1,4.7,walls[2],green)
house(-3.7,8.4,1.57,3.6,3.3,4.05,walls[1],red)
house(3.7,7.2,1.57,3.55,3.25,4.8,walls[4],ochre)
house(8.5,7.5,1.57,3.8,3.5,4.1,walls[5],red)
house(-7.5,1.4,.08,3.5,3.1,3.25,walls[3],blue,True)
house(4.4,1.8,.08,3.65,3.15,3.5,walls[0],red,True)
house(9.4,1.9,.08,3.65,3.2,3.15,walls[2],green,True)
# Galata landmark, cylindrical masonry and conical roof.
tx,ty=-11,6.7
cylinder('Galata tower shaft',(tx,ty,4.6),1.24,6.0,stone[3],32,1.04)
for k in range(7):
    cylinder('Masonry course',(tx,ty,2.0+k*.68),1.25-k*.023,.055,trim,32)
cylinder('Gallery',(tx,ty,7.68),1.39,.25,trim,32)
cylinder('Upper tower',(tx,ty,8.12),1.04,.75,stone[0],32)
cylinder('Roof eaves',(tx,ty,8.54),1.4,.18,green[0],32)
cylinder('Conical roof',(tx,ty,9.51),1.39,1.9,green[2],32,.08)
cylinder('Spire',(tx,ty,10.6),.055,.43,metal,12)
# Docks and posts, board seams and crates.
dock=Batch('Timber piers')
for x,y,w,d in [(-8.0,-5.2,7.6,2.35),(6.4,-5.3,8.4,2.5),(7.3,-8,2.45,5.5)]:
    rows=math.ceil(d/.32)
    for k in range(rows):box(dock,x,y-d/2+(k+.5)*d/rows,-.02,w,d/rows-.018,.19,R.choice(wood))
    for xx in [x-w/2+.22,x+w/2-.22]:
        for j in range(max(2,math.ceil(d/1.55))):
            yy=y-d/2+.22+j*(d-.44)/(max(2,math.ceil(d/1.55))-1)
            box(dock,xx,yy,-.40,.26,.26,1.55,darkwood)
            box(dock,xx,yy,.40,.32,.32,.13,trim)
for x,y in [(-9,-5.2),(-7.8,-5.5),(8,-6.2),(6.4,-6.7),(10,-4.8),(-4,-3.3)]:
    box(dock,x,y,.35,.7,.65,.7,R.choice(wood))
    for dx in [-.30,.30]:box(dock,x+dx,y,.35,.08,.71,.72,darkwood)
    for dy in [-.28,.28]:box(dock,x,y+dy,.35,.72,.08,.72,darkwood)
dock.build(.018)
# Small fishing boats with shaped hulls and seats
def boat(x,y,angle):
    b=Batch('Fishing boat')
    def v(a,c,z):return (x+a*cos(angle)-c*sin(angle),y+a*sin(angle)+c*cos(angle),z)
    profile=[(-.85,0),(-.61,-.39),(.43,-.45),(.95,0),(.43,.45),(-.61,.39)]
    n=len(profile)
    vs=[v(a*.78,c*.63,-.82) for a,c in profile]+[v(a,c,-.39) for a,c in profile]
    b.add(vs,[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],canvas2)
    b.add([v(a*.9,c*.9,-.47) for a,c in profile],[tuple(range(n))],wood[1])
    for a in [-.35,.38]:box(b,x+a*cos(angle),y+a*sin(angle),-.35,.19,.75,.09,darkwood,0,angle)
    b.build(.018)
boat(-3.8,-5.9,.35);boat(4.65,-8.8,-.45);boat(-9.5,-7.4,.15)
# Pots, shop greenery, trees and flower accents.
pots=Batch('Garden details')
for x,y,z in [(-9.1,-.65,.1),(-5.8,-.7,.1),(2.3,.1,.1),(6.4,.15,.1),(11,0,.1),(-6.8,4.5,1.6),(6.2,4.6,1.6)]:
    cylinder('Terracotta pot',(x,y,z+.17),.22,.34,red[1],12,.28)
    for i in range(4):sphere('Plant',(x+R.uniform(-.22,.22),y+R.uniform(-.18,.18),z+.43+R.random()*.13),(.18,.17,.18),R.choice(leaf),1)
    for i in range(3):sphere('Flower',(x+R.uniform(-.18,.18),y+R.uniform(-.15,.15),z+.65),(.075,.075,.07),walls[0],1)
for x,y,z in [(-11.2,1,0),(-3.2,6.3,1.56),(11.6,4.6,1.56),(1.5,6.1,1.56)]:
    cylinder('Tree trunk',(x,y,z+.75),.12,1.5,darkwood,12,.065)
    for i in range(7):sphere('Olive crown',(x+R.uniform(-.72,.72),y+R.uniform(-.62,.62),z+1.6+R.uniform(-.1,.6)),(.65,.57,.58),R.choice(leaf),2)
# Sea plane exported separately for Godot animated water shader.
waterbatch=Batch('Sea');box(waterbatch,0,-7,-.91,240,240,.10,water); waterobj=waterbatch.build(0)
# Original stylized cat model family, rounded silhouette, explicit face features.
def ellipsoid(name,loc,scale,mat):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20,ring_count=12,radius=1,location=loc)
    o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat)
    for p in o.data.polygons:p.use_smooth=True
    return o
def ear(name,x,z,mat,inner):
    b=Batch(name)
    sg=1 if x>0 else -1
    vs=[(x-.116,-.09,z-.13),(x+.116,-.09,z-.13),(x+sg*.057,-.04,z+.22),(x,-.21,z-.075),(x,.075,z-.075)]
    b.add(vs,[(0,3,2),(3,1,2),(1,4,2),(4,0,2),(0,4,1,3)],mat);b.build(.035)
    b=Batch(name+' lining');b.add([(x-.072,-.151,z-.085),(x+.072,-.151,z-.085),(x+sg*.042,-.106,z+.139)],[(0,2,1)],inner);b.build(.012)
def tail(name,pts,mat):
    curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.resolution_u=10;curve.bevel_depth=.088;curve.bevel_resolution=3;curve.use_fill_caps=True
    spline=curve.splines.new('BEZIER');spline.bezier_points.add(len(pts)-1)
    for i,(bp,p) in enumerate(zip(spline.bezier_points,pts)):
        bp.co=p;bp.handle_left_type='AUTO';bp.handle_right_type='AUTO';bp.radius=1-i*.07
    ob=bpy.data.objects.new(name,curve);bpy.context.collection.objects.link(ob);curve.materials.append(mat)
    bpy.context.view_layer.objects.active=ob;ob.select_set(True);bpy.ops.object.convert(target='MESH');ob.select_set(False)
def cat_asset(name,coat_rgb,white_chest,eye_rgb,ginger=False):
    old=set(bpy.data.objects)
    coat=material(name+' coat',coat_rgb); ivory=material(name+' ivory',(.83,.78,.66)); pink=material(name+' ear pink',(.48,.22,.20))
    eye=material(name+' iris',eye_rgb); pupil=material(name+' pupil',(.012,.018,.012)); glint=material(name+' eye glint',(.97,.95,.83)); stripe=material(name+' stripe',tuple(c*.55 for c in coat_rgb))
    ellipsoid('Body',(0,.09,.43),(.31,.36,.43),coat)
    ellipsoid('Chest',(0,-.12,.46),(.255,.22,.35),ivory if white_chest else coat)
    for sg in [-1,1]:
        ellipsoid('Haunch',(sg*.23,.16,.24),(.18,.25,.22),coat)
        ellipsoid('Foreleg',(sg*.135,-.18,.22),(.095,.115,.23),coat)
        ellipsoid('Paw',(sg*.15,-.225,.089),(.126,.18,.091),ivory if white_chest else coat)
    ellipsoid('Head',(0,-.045,.91),(.365,.30,.32),coat)
    ear('Ear L',-.249,1.22,coat,pink);ear('Ear R',.249,1.22,coat,pink)
    if white_chest:ellipsoid('Blaze',(0,-.305,.91),(.11,.055,.23),ivory)
    for sg in [-1,1]:
        ellipsoid('Cheek',(sg*.105,-.292,.82),(.165,.105,.115),ivory)
        ellipsoid('Eye surround',(sg*.163,-.292,.99),(.096,.047,.112),pupil)
        ellipsoid('Iris',(sg*.163,-.344,.99),(.079,.026,.097),eye)
        ellipsoid('Pupil',(sg*.163,-.37,.99),(.032,.014,.075),pupil)
        ellipsoid('Eye highlight',(sg*.163-.025,-.389,1.035),(.021,.009,.023),glint)
    ellipsoid('Nose',(0,-.389,.854),(.061,.035,.037),pink)
    ellipsoid('Chin',(0,-.299,.76),(.105,.081,.062),ivory)
    if ginger:
        for xx in [-.10,0,.10]:
            # A shallow stripe follows the actual ellipsoid, not a floating bump.
            b=Batch('Forehead stripe'); vs=[]
            for k in range(9):
                zz=1.045+k*.018; width=.018*(1-k/12)
                for sign in [-1,1]:
                    xx2=xx*(1+k*.035)+sign*width
                    yy=-.045-.302*math.sqrt(max(.01,1-(xx2/.365)**2-((zz-.91)/.32)**2))
                    vs.append((xx2,yy,zz))
            b.add(vs,[(k*2,k*2+2,k*2+3,k*2+1) for k in range(8)],stripe); b.build(0)
    tail('Curved tail',[(.12,.32,.23),(.42,.43,.22),(.57,.40,.32),(.61,.28,.52),(.53,.18,.64)],coat)
    new=[o for o in bpy.data.objects if o not in old]
    bpy.ops.object.select_all(action='DESELECT')
    for o in new:o.select_set(True)
    bpy.context.view_layer.objects.active=next(o for o in new if o.type=='MESH')
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join()
    new=[bpy.context.object]
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),use_selection=True,export_format='GLB',export_apply=True)
    return new
cat_objects=[]
for name,x,y,rgb,white,eye,ginger in [
    ('van',-2,-1.8,(.91,.77,.55),True,(.35,.56,.10),True),
    ('tuxedo',0,-2,(.045,.044,.045),True,(.38,.57,.12),False),
    ('ginger',2,-1.75,(.64,.28,.055),False,(.22,.53,.36),True)]:
    new=cat_asset(name,rgb,white,eye,ginger)
    root=bpy.data.objects.new('Cat_'+name,None);bpy.context.collection.objects.link(root)
    for o in new:
        if o.parent is None:o.parent=root
    root.location=(x,y,.08);root.scale=(1.13,)*3
    cat_objects.extend(new+[root])
# Export geometry, no lights/camera, with material data.
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o not in cat_objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'harbor.glb'),use_selection=True,export_format='GLB',export_apply=True)
# Render offline art review with same world geometry, not a Godot screenshot.
bpy.ops.object.select_all(action='DESELECT')
scene=bpy.context.scene
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.world.color=(.30,.37,.48)
scene.view_settings.view_transform='AgX'
def light(name,typ,loc,power,angle=0):
    d=bpy.data.lights.new(name,typ);d.energy=power; o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
    if typ=='SUN':d.angle=angle;d.color=(1,.82,.60)
light('Sun','SUN',(-12,-18,25),2.8,.18)
light('Sky fill','AREA',(4,-8,18),750)
camdata=bpy.data.cameras.new('Orthographic');cam=bpy.data.objects.new('Orthographic',camdata);bpy.context.collection.objects.link(cam);scene.camera=cam
camdata.type='ORTHO';camdata.ortho_scale=37
cam.location=(25,-34,27);cam.rotation_euler=(Vector((0,1,3.0))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1100;scene.render.resolution_y=780;scene.render.resolution_percentage=100
scene.render.filepath=str(REVIEW/'harbor-review.png')
bpy.ops.wm.save_as_mainfile(filepath=str(SOURCE/'harbor_source.blend'))
bpy.ops.render.render(write_still=True)
camdata.ortho_scale=7.1
cam.location=(4,-10,4.1);cam.rotation_euler=(Vector((0,-1.8,1.0))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.filepath=str(REVIEW/'cats-review.png')
bpy.ops.render.render(write_still=True)
