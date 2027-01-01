"""Mobile low-poly derivative of the preserved v0.11 sculpt.
Run with Blender source: blender -b art_source/visual_v11/tuxedo_rigged.blend --python godot/tools/build_visual_v12_lowpoly.py
QEM simplification, new UVs, high-to-low albedo and tangent normal bake,
analytical eye texture, re-evaluated skin weights, <=4 influences.
"""
import bpy,math,ast
from pathlib import Path
from mathutils import Vector
from math import sin,cos,sqrt,pi
ROOT=Path(__file__).resolve().parents[1]; ART=ROOT.parent/'art_source/visual_v12'; OUT=ROOT/'assets/visual_v12'; DOC=ROOT.parent/'docs/visual_v12'
for p in (ART,OUT,DOC):p.mkdir(parents=True,exist_ok=True)
rig=bpy.data.objects['Tuxedo_Rig']; source=bpy.data.objects['Tuxedo_v11_skin']; scene=bpy.context.scene
rig.data.pose_position='REST'
def sel(*obs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]
def apply(o,m):
    sel(o);bpy.ops.object.modifier_apply(modifier=m.name)
def triangles(o):return sum(len(f.vertices)-2 for f in o.data.polygons)
def simplify(o,n):
    m=o.modifiers.new('Low-poly triangle budget','DECIMATE');m.ratio=min(1,n/triangles(o))
    if o.modifiers.find(m.name)>0:
        sel(o);bpy.ops.object.modifier_move_to_index(modifier=m.name,index=0)
    apply(o,m)
    for f in o.data.polygons:f.use_smooth=True
def copy_mesh(o,name):
    n=o.copy();n.data=o.data.copy();n.name=name;bpy.context.collection.objects.link(n);return n
# Separate source by material without touching the original saved file.
sel(source);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
parts=[o for o in scene.objects if o.type=='MESH' and o.parent==rig]
by={o.data.materials[0].name:o for o in parts}
high=next(o for name,o in by.items() if 'short fur painted' in name)
low=copy_mesh(high,'Lowpoly body');simplify(low,1950)
# Use a new UV atlas rather than preserve 90k-triangle sculpt islands.
sel(low)
while low.data.uv_layers:low.data.uv_layers.remove(low.data.uv_layers[0])
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.42,island_margin=.025);bpy.ops.object.mode_set(mode='OBJECT')
# Bake only high/low body; other surfaces are separate materials.
highmat=bpy.data.materials.new('High source vertex emission');highmat.use_nodes=True
nodes=highmat.node_tree.nodes;nodes.clear();out=nodes.new('ShaderNodeOutputMaterial');emit=nodes.new('ShaderNodeEmission');vc=nodes.new('ShaderNodeVertexColor');vc.layer_name='Coat';highmat.node_tree.links.new(vc.outputs['Color'],emit.inputs['Color']);highmat.node_tree.links.new(emit.outputs[0],out.inputs['Surface'])
high.data.materials[0]=highmat
mat=bpy.data.materials.new('Mobile baked coat');mat.use_nodes=True;low.data.materials[0]=mat
nodes=mat.node_tree.nodes;bsdf=nodes.get('Principled BSDF');bsdf.inputs['Roughness'].default_value=.87;bsdf.inputs['Specular IOR Level'].default_value=.20
bsdf.inputs['Sheen Weight'].default_value=.14
def bake_image(name,typ,size,space):
    img=bpy.data.images.new(name,width=size,height=size,alpha=False)
    img.colorspace_settings.name=space
    tex=nodes.new('ShaderNodeTexImage');tex.image=img;nodes.active=tex
    for n in nodes:n.select=False
    tex.select=True
    scene.render.engine='CYCLES';scene.cycles.samples=1
    sel(low,high)
    bpy.ops.object.bake(type=typ,use_selected_to_active=True,cage_extrusion=.026,max_ray_distance=.075,margin=6,use_clear=True)
    img.pack()
    return tex
tex=bake_image('v12_coat_albedo','EMIT',512,'sRGB');mat.node_tree.links.new(tex.outputs['Color'],bsdf.inputs['Base Color'])
normal=bake_image('v12_coat_normal','NORMAL',512,'Non-Color');norm=nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.8
mat.node_tree.links.new(normal.outputs['Color'],norm.inputs['Color']);mat.node_tree.links.new(norm.outputs['Normal'],bsdf.inputs['Normal'])
# Remove sculpt vertex colors; material is now truly texture-based.
for c in list(low.data.color_attributes):low.data.color_attributes.remove(c)
# Recompute body weights from retained source skeleton, not inherited
# decimation weights. This preserves the fix at medial free limbs.
spec={b.name:(b.head_local.copy(),b.tail_local.copy()) for b in rig.data.bones}
tn=[b.name for b in rig.data.bones if b.name.startswith('tail.')]
src=ROOT/'tools/build_visual_v11_tuxedo.py';env={'spec':spec,'tn':tn,'sqrt':sqrt};tree=ast.parse(src.read_text())
for name in ('smooth','dist','pair','blend','weights'):
    f=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name==name)
    exec(compile(ast.Module(body=[f],type_ignores=[]),str(src),'exec'),env)
def setweights(o,f):
    groups={g.name:g for g in o.vertex_groups}
    for n in spec:
        if n not in groups:groups[n]=o.vertex_groups.new(name=n)
    for v in o.data.vertices:
        p=v.co
        for g in list(v.groups):o.vertex_groups[g.group].remove([v.index])
        w={n:a for n,a in sorted(f(p).items(),key=lambda q:-q[1])[:4] if a>1e-6}
        total=sum(w.values())
        if total<=0:raise RuntimeError('unweighted '+o.name)
        for n,a in w.items():groups[n].add([v.index],a/total,'REPLACE')
setweights(low,env['weights'])
# Build a low-poly globe with a painted iris texture independent of vertex density.
def material(name,col,rough):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough;return m
eye_mat=material('Mobile iris texture',(.2,.3,.08),.25)
# Generate colors in linear light, then encode for the byte sRGB image.
import numpy as np
n=128;g=(np.arange(n,dtype=np.float32)+.5)/n*2-1;X,Z=np.meshgrid(g,g);rad=np.sqrt(X*X+Z*Z);a=np.arctan2(Z,X)
def smooth(a,b,v):
    t=np.clip((v-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(A,B,t):return np.array(A)[None,None,:]*(1-t[...,None])+np.array(B)[None,None,:]*t[...,None]
rgb=mix((.092,.18,.052),(.27,.37,.103),smooth(.05,.78,rad))
rgb*= (.87+.095*np.sin(a*63+rad*13)+.048*np.sin(a*117-rad*8))[...,None]
t=smooth(.70,.85,rad);rgb=rgb*(1-t[...,None])+np.array((.008,.019,.008))*t[...,None]
pup=1-smooth(.91,1.07,np.sqrt((X/.165)**2+(Z/.43)**2))
rgb=rgb*(1-pup[...,None])+np.array((.003,.004,.005))*pup[...,None]
rgb*= (1-.18*smooth(.25,.57,Z))[...,None]
# Encode sRGB explicitly before packing the byte image.
img=bpy.data.images.new('v12_iris_albedo',width=n,height=n,alpha=False)
img.colorspace_settings.name='sRGB'
rgb=np.clip(rgb,0,1)
rgb=np.where(rgb<=.0031308,12.92*rgb,1.055*np.power(rgb,1/2.4)-.055)
rgba=np.concatenate([rgb,np.ones((n,n,1))],axis=-1).astype(np.float32)
img.pixels.foreach_set(rgba.ravel());img.pack()
en=eye_mat.node_tree.nodes.new('ShaderNodeTexImage');en.image=img;eye_mat.node_tree.links.new(en.outputs['Color'],eye_mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
def globe(lr):
    C=spec['eye.'+lr][0];N=(spec['eye.'+lr][1]-C).normalized()
    ss=1 if lr=='L' else -1;U=Vector((.995,ss*.095,0)).normalized();V=N.cross(U).normalized()
    if V.z<0:V=-V
    r=.096;segments=16;angles=[.20,.42,.66,.92,1.24,1.57,2.18,2.72]
    v=[C+N*r]; dirs=[N.copy()];faces=[]
    for th in angles:
        for i in range(segments):
            a=2*pi*i/segments;d=N*cos(th)+(U*cos(a)+V*sin(a))*sin(th);dirs.append(d);v.append(C+r*d)
    v.append(C-N*r);dirs.append(-N)
    for i in range(segments):faces.append((0,1+i,1+(i+1)%segments))
    for j in range(len(angles)-1):
        a=1+j*segments;b=a+segments
        for i in range(segments):faces.append((a+i,b+i,b+(i+1)%segments,a+(i+1)%segments))
    for i in range(segments):faces.append((len(v)-1,1+(len(angles)-1)*segments+(i+1)%segments,1+(len(angles)-1)*segments+i))
    me=bpy.data.meshes.new('Low eye.'+lr);me.from_pydata(v,[],faces);me.update()
    o=bpy.data.objects.new('Low eye.'+lr,me);bpy.context.collection.objects.link(o);me.materials.append(eye_mat)
    uv=me.uv_layers.new(name='Iris projection')
    for l in me.loops:
        d=dirs[l.vertex_index];uv.data[l.index].uv=(.5+.5*d.dot(U),.5+.5*d.dot(V))
    for f in me.polygons:f.use_smooth=True
    sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
    o.parent=rig;m=o.modifiers.new('Weighted rig','ARMATURE');m.object=rig
    setweights(o,lambda p:{'eye.'+lr:1})
    return o
runtime=[low,globe('L'),globe('R')]
# Low triangle accessories: geometric nose, tiny neutral mouth creases and thin whiskers.
for name,o in by.items():
    if o==high or 'iris painted' in name:continue
    budget=84 if 'nose' in name.lower() else 96 if 'crease' in name.lower() else 192
    simplify(o,budget)
    setweights(o,lambda p:{'head':1})
    for c in list(o.data.color_attributes):o.data.color_attributes.remove(c)
    runtime.append(o)
# No sculpt meshes in exported or saved low-poly file.
for o in parts:
    if o not in runtime:bpy.data.objects.remove(o,do_unlink=True)
# Join into one skinned mesh, retain material slots.
sel(*runtime);bpy.ops.object.join();o=bpy.context.object;o.name='Tuxedo_v12_lowpoly'
rig.data.pose_position='POSE';scene.frame_set(1)
sel(rig,o)
bpy.ops.export_scene.gltf(filepath=str(OUT/'tuxedo.glb'),use_selection=True,export_format='GLB',export_apply=False,export_animations=True,export_animation_mode='ACTIVE_ACTIONS')
print('LOWPOLY',len(o.data.vertices),triangles(o), 'bones',len(rig.data.bones),flush=True)
scene.cycles.samples=24;scene.cycles.use_denoising=False
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(ART/'tuxedo_lowpoly.blend'),compress=True)
