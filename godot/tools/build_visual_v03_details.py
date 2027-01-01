"""Harbor dressing pass for v0.3. Add original small-scale architectural details."""
import bpy, math, random
from pathlib import Path
from mathutils import Vector, Matrix
from math import pi,sin,cos
ROOT=Path(__file__).resolve().parents[1]; ART=ROOT.parent/'art_source/visual_v03'; OUT=ROOT/'assets/visual_v03'; REVIEW=ROOT.parent/'docs/visual_v03'
bpy.ops.wm.open_mainfile(filepath=str(ART/'cat_sculpt_review.blend'))
old=set(bpy.data.objects);R=random.Random(61)
def mat(n,c):
    m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.86;return m
iron=mat('Detail bronze',(0.072,.115,.108));warm=mat('Warm lantern glass',(.77,.62,.32));wood=mat('Marked wood',(.39,.21,.10));honey=mat('Wood highlight',(.53,.32,.15));rope=mat('Woven rope',(.58,.43,.24))
cream=mat('Cafe enamel',(.78,.73,.55));red=mat('Geranium',(.67,.16,.11));leaf=mat('Vine foliage',(.18,.31,.075));dark=mat('Recess',(.10,.16,.16));stone=mat('Sandstone frame',(.69,.56,.39));teal=mat('Turquoise painted sign',(.12,.36,.35))
class Batch:
    def __init__(self):self.v=[];self.f=[];self.i=[];self.m=[]
    def add(self,v,f,ma):
        off=len(self.v);self.v.extend(v);self.f.extend(tuple(i+off for i in x) for x in f)
        if ma not in self.m:self.m.append(ma)
        self.i.extend([self.m.index(ma)]*len(f))
    def box(self,x,y,z,w,d,h,m,rz=0):
        rot=Matrix.Rotation(rz,3,'Z')
        v=[tuple(rot@Vector((a*w/2,b*d/2,c*h/2))+Vector((x,y,z))) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        self.add(v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],m)
    def tube(self,p,q,r,m,n=10):
        p=Vector(p);q=Vector(q);axis=(q-p).normalized();ref=Vector((0,1,0)) if abs(axis.y)<.9 else Vector((1,0,0))
        u=axis.cross(ref).normalized();v=axis.cross(u).normalized()
        verts=[tuple(c+r*(u*cos(k*2*pi/n)+v*sin(k*2*pi/n))) for c in [p,q] for k in range(n)]
        faces=[(k,(k+1)%n,(k+1)%n+n,k+n) for k in range(n)]+[tuple(reversed(range(n))),tuple(range(n,2*n))]
        self.add(verts,faces,m)
    def build(self,name,bevel=.009):
        me=bpy.data.meshes.new(name);me.from_pydata(self.v,[],self.f);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
        for m in self.m:me.materials.append(m)
        for p,i in zip(me.polygons,self.i):p.material_index=i
        if bevel:
            d=o.modifiers.new('Soft edges','BEVEL');d.width=bevel;d.segments=1
            d=o.modifiers.new('Normals','WEIGHTED_NORMAL')
        return o
b=Batch()
# Tower gallery rail, tall arched windows represented by recessed dark panes + surrounds.
tx,ty=-11,6.7
for k in range(12):
    a=k*2*pi/12; x=tx+1.24*cos(a); y=ty+1.24*sin(a)
    b.tube((x,y,7.8),(x,y,8.16),.035,iron)
    a2=(k+1)*2*pi/12;b.tube((x,y,8.16),(tx+1.24*cos(a2),ty+1.24*sin(a2),8.16),.035,iron)
for k in range(8):
    a=k*2*pi/8
    b.box(tx+1.015*cos(a),ty+1.015*sin(a),8.12,.35,.10,.51,stone,a-pi/2)
    b.box(tx+1.078*cos(a),ty+1.078*sin(a),8.12,.24,.035,.40,dark,a-pi/2)
for k in range(6):
    a=k*2*pi/6
    b.box(tx+1.145*cos(a),ty+1.145*sin(a),5.4,.25,.08,.67,stone,a-pi/2)
    b.box(tx+1.20*cos(a),ty+1.20*sin(a),5.4,.15,.04,.50,dark,a-pi/2)
# Traditional lanterns, compact cafe tables, chair backs and stools, kept off cat path.
for x,y,z in [(-5.0,-1.9,.08),(3.5,-2.0,.08),(10,-3.0,.08),(-1.9,4.65,1.59),(-10.2,-3.15,.08)]:
    b.tube((x,y,z),(x,y,z+1.46),.045,iron)
    b.tube((x,y,z),(x,y,z+.22),.085,iron)
    b.box(x,y,z+1.57,.23,.23,.27,warm)
    b.box(x,y,z+1.73,.30,.30,.06,iron)
    b.box(x,y,z+1.43,.27,.27,.045,iron)
    for dx in [-.12,.12]:
        for dy in [-.12,.12]:b.tube((x+dx,y+dy,z+1.42),(x+dx,y+dy,z+1.72),.015,iron,7)
for x,y in [(-6.4,-1.8),(5.1,-1.1),(8.5,-1.1)]:
    b.tube((x,y,.08),(x,y,.66),.05,iron)
    b.tube((x,y,.66),(x,y,.72),.34,wood,22)
    for dx in [-.5,.5]:
        xx=x+dx;b.box(xx,y,.34,.28,.30,.05,wood)
        b.box(xx+dx*.21,y,.57,.055,.30,.43,wood)
        for ox in [-.11,.11]:
            for oy in [-.12,.12]:b.tube((xx+ox,y+oy,.08),(xx+ox,y+oy,.32),.024,iron,6)
    b.tube((x-.06,y,.72),(x-.06,y,.85),.055,cream,12)
    b.tube((x+.10,y+.07,.72),(x+.10,y+.07,.80),.045,cream,12)
# Dock mooring ropes, planks and barrel staves.
for x1,x2,y in [(-11.5,-8.1,-6.1),(-8.1,-4.6,-6.1),(2.5,5.0,-6.1),(8.4,10.35,-6.1)]:
    for x in (x1,x2):
        b.box(x,y,.38,.18,.18,.75,wood)
    pts=[(x1+(x2-x1)*k/10,y,.62-.18*sin(pi*k/10)) for k in range(11)]
    for p,q in zip(pts,pts[1:]):b.tube(p,q,.028,rope,7)
for x,y in [(-9.0,-4.8),(-8.4,-4.7),(6.2,-5.4),(9.0,-5.0),(7.8,-9.5)]:
    # barrel with twelve panel lines and two dark metal bands
    for k in range(12):
        a=k*2*pi/12;b.box(x+.232*cos(a),y+.232*sin(a),.27,.124,.07,.48,wood,a+pi/2)
    for zz in [.12,.43]:b.tube((x,y,zz),(x,y,zz+.055),.264,iron,20)
    b.tube((x,y,.48),(x,y,.52),.249,honey,20)
# Wooden painted shop signs, recessed framing.
for x,y,z in [(-7.5,-.21,2.23),(4.4,.11,2.25),(9.4,.22,2.20)]:
    b.box(x,y-.12,z,1.58,.11,.34,wood)
    b.box(x,y-.19,z,1.43,.035,.24,teal)
    b.box(x,y-.223,z,.82,.015,.045,cream)
# Small planters and foliage clusters.
for x,y,z in [(-9.15,-.25,.22),(-6.0,-.40,.22),(2.65,.12,.22),(10.9,.22,.22),(-6.9,6.5,2.8),(5.0,5.56,3.3)]:
    b.box(x,y,z,.58,.27,.26,wood)
    for k in range(8):
        a=k*2*pi/8;px=x+.23*cos(a);py=y+.11*sin(a)
        b.tube((px,py,z+.12),(px,py,z+.27+.13*R.random()),.045,leaf,6)
        b.tube((px,py,z+.30),(px,py,z+.36),.065,red,6)
b.build('Harbor detail set')
# Use separate export so old geometry stays untouched.
new=[o for o in bpy.data.objects if o not in old]
bpy.ops.object.select_all(action='DESELECT')
for o in new:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'harbor_details.glb'),use_selection=True,export_format='GLB',export_apply=True)
s=bpy.context.scene;cam=s.camera;cam.data.ortho_scale=34.5;cam.location=(25,-34,27);cam.rotation_euler=(Vector((0,1,3.0))-cam.location).to_track_quat('-Z','Y').to_euler()
s.cycles.samples=32;s.render.filepath=str(REVIEW/'harbor-review.png');bpy.ops.wm.save_as_mainfile(filepath=str(ART/'harbor_v03_source.blend'));bpy.ops.render.render(write_still=True)
