"""Build an editable seated-pose skeleton, weighted skin and idle for all 3 original cats.
Run after build_visual_v05_cats.py: blender -b --python godot/tools/rig_visual_v05_cats.py
This is an idle rig, not a production quadruped locomotion mesh.
"""
import bpy, math
from mathutils import Vector, Matrix
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT.parent/'art_source/visual_v05'
OUT=ROOT/'assets/visual_v05'
bpy.ops.wm.open_mainfile(filepath=str(ART/'cat_sculpt.blend'))
variants={
 'van':((1.05,.1*10,.95),.94,[(.08,.31,.23),(.22,.45,.25),(.43,.49,.38),(.54,.45,.66),(.51,.33,.91),(.38,.24,1.01),(.30,.20,.98)]),
 'tuxedo':((.98,1.02,1.06),1.10,[(.10,.32,.21),(.27,.43,.16),(.47,.39,.14),(.62,.25,.135),(.64,.06,.15),(.54,-.06,.16),(.43,-.08,.15)]),
 'ginger':((1.11,1.06,.91),.93,[(.08,.32,.20),(.25,.44,.16),(.43,.43,.137),(.61,.33,.15),(.70,.16,.20),(.65,-.027,.21),(.52,-.09,.19)])}
def select(*items):
    bpy.ops.object.select_all(action='DESELECT')
    for o in items:o.select_set(True)
    bpy.context.view_layer.objects.active=items[0]
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def seg_dist(p,a,b):
    a,b=Vector(a),Vector(b);q=b-a
    return (p-a-q*max(0,min(1,(p-a).dot(q)/q.length_squared))).length
for kind,(shape,scale,tail) in variants.items():
    mesh=bpy.data.objects[kind+'_cat_v05']
    sc=Vector([x*scale for x in shape])
    def unscale(v):return Vector([v[i]/sc[i] for i in range(3)])
    def scaled(v):return Vector([v[i]*sc[i] for i in range(3)])
    world=mesh.matrix_world.copy()
    # Reduce globe protrusion without changing iris painting.
    eyes=set()
    for p in mesh.data.polygons:
        if 'iris painted globe' in mesh.data.materials[p.material_index].name:eyes.update(p.vertices)
    for i in eyes:
        v=mesh.data.vertices[i];p=unscale(v.co);side=1 if p.x>0 else -1
        c=Vector((side*.137,-.337,1.184));n=Vector((side*.19,-.966,.165)).normalized()
        d=(p-c).dot(n);p-=n*(d*.21+.016);v.co=scaled(p)
    arm=bpy.data.armatures.new(kind+'_skeleton')
    rig=bpy.data.objects.new(kind+'_rig',arm);bpy.context.collection.objects.link(rig);rig.matrix_world=world
    select(rig);bpy.ops.object.mode_set(mode='EDIT')
    spec={}
    def bone(name,a,b,parent=None):
        eb=arm.edit_bones.new(name);eb.head=scaled(a);eb.tail=scaled(b)
        if parent:eb.parent=arm.edit_bones[parent]
        spec[name]=(a,b);return name
    bone('root',(0,.1,0),(0,.1,.18))
    bone('pelvis',(0,.19,.25),(0,.14,.48),'root')
    bone('spine',(0,.14,.48),(0,-.07,.69),'pelvis')
    bone('chest',(0,-.07,.69),(0,-.12,.88),'spine')
    bone('neck',(0,-.12,.88),(0,-.10,1.07),'chest')
    bone('head',(0,-.10,1.07),(0,-.09,1.34),'neck')
    for s,suffix in [(-1,'R'),(1,'L')]:
        bone('ear.'+suffix,(s*.20,-.08,1.30),(s*.29,-.06,1.53),'head')
        for prefix,points,parent in [
           ('fore',[(s*.145,-.105,.62),(s*.143,-.19,.34),(s*.144,-.23,.12),(s*.144,-.33,.07)],'chest'),
           ('hind',[(s*.218,.188,.38),(s*.235,.10,.18),(s*.233,.04,.085),(s*.233,-.12,.063)],'pelvis')]:
            for j,label in enumerate(['upper','lower','paw']):
                parent=bone(prefix+'.'+suffix+'.'+label,points[j],points[j+1],parent)
    parent='pelvis'
    tn=[]
    for j in range(len(tail)-1):
        parent=bone('tail.%02d'%j,tail[j],tail[j+1],parent);tn.append(parent)
    bpy.ops.object.mode_set(mode='OBJECT')
    groups={n:mesh.vertex_groups.new(name=n) for n in spec}
    def weights(p):
        x,y,z=p;side='L' if x>0 else 'R'
        # Tail membership blends into pelvis at the attachment.
        tds=[seg_dist(p,*spec[n]) for n in tn];td=min(tds);ti=tds.index(td)
        if x>.31 and td<.155:
            ns=sorted(tn,key=lambda n:seg_dist(p,*spec[n]))[:2]
            w={n:1/max(.015,seg_dist(p,*spec[n]))**3 for n in ns}
            fade=smooth(.28,.39,x)
            total=sum(w.values());return {**{n:v/total*fade for n,v in w.items()},'pelvis':1-fade}
        if z>1.22:
            ear=smooth(1.28,1.42,z)*smooth(.11,.21,abs(x))
            return {'head':1-ear,'ear.'+side:ear}
        if z>.94:
            h=smooth(.94,1.065,z);return {'head':h,'neck':1-h}
        # Limb ownership below shoulders, with a soft transition to torso.
        if z<.62 and abs(x)>.065:
            pref='fore' if y<-.08 else 'hind'
            ns=[pref+'.'+side+'.'+l for l in ['upper','lower','paw']]
            ws={n:1/max(.025,seg_dist(p,*spec[n]))**3 for n in ns}
            fade=(1-smooth(.35,.61,z)) if pref=='fore' else (1-smooth(.27,.48,z))
            fade*=smooth(.065,.13,abs(x));total=sum(ws.values())
            return {**{n:v/total*fade for n,v in ws.items()},('chest' if pref=='fore' else 'pelvis'):1-fade}
        centers={'pelvis':.28,'spine':.49,'chest':.70,'neck':.89}
        a=sorted(centers,key=lambda n:abs(z-centers[n]))[:2]
        return {n:1/max(.025,abs(z-centers[n]))**2 for n in a}
    for v in mesh.data.vertices:
        w={'head':1} if v.index in eyes else weights(unscale(v.co))
        w={n:x for n,x in w.items() if x>1e-5};total=sum(w.values())
        for n,x in w.items():groups[n].add([v.index],x/total,'REPLACE')
    # Retain color, UVs, and vertex groups through triangulation reduction.
    select(mesh);dec=mesh.modifiers.new('Mobile mesh reduction','DECIMATE');dec.ratio=.48
    bpy.ops.object.modifier_apply(modifier=dec.name)
    mesh.parent=rig;mesh.matrix_parent_inverse=Matrix.Identity(4);mesh.matrix_basis=Matrix.Identity(4)
    mod=mesh.modifiers.new('Skeleton skin','ARMATURE');mod.object=rig
    rig.animation_data_create()
    for p in rig.pose.bones:p.rotation_mode='XYZ'
    # 2-second loop: breath, ears, head and curved tail. Neutral feet remain planted.
    for frame in (1,13,25,37,49):
        a=(frame-1)*math.tau/48
        for n in ['head','neck','ear.L','ear.R']+tn:
            p=rig.pose.bones[n];p.rotation_euler=(0,0,0)
            if n=='head':p.rotation_euler=(math.sin(a)*.025,math.sin(a)*.045,math.sin(a)*.035)
            elif n=='neck':p.rotation_euler=(math.sin(a)*.012,0,0)
            elif n.startswith('ear'):p.rotation_euler=(math.sin(a*2+(0 if n.endswith('L') else 1.5))*.04,0,math.sin(a)*.032)
            else:p.rotation_euler=(math.sin(a+int(n[-2:])*.45)*.022,0,math.sin(a+int(n[-2:])*.45)*.028)
            p.keyframe_insert(data_path='rotation_euler',frame=frame,group=n)
        p=rig.pose.bones['chest'];p.scale=(1+.007*math.sin(a),1,1+.008*math.sin(a));p.keyframe_insert(data_path='scale',frame=frame,group='chest')
    rig.animation_data.action.name='Idle_'+kind
    bpy.context.scene.frame_set(1)
    # Export each character in its own local coordinate system.
    rig.matrix_world=Matrix.Identity(4)
    select(rig,mesh)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(kind+'.glb')),use_selection=True,export_format='GLB',export_apply=False,export_vertex_color='ACTIVE',export_animations=True,export_animation_mode='ACTIVE_ACTIONS')
    rig.matrix_world=world
    print('RIG_OK',kind,len(arm.bones),len(mesh.data.vertices),flush=True)
bpy.context.scene.render.fps=24
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=49;bpy.context.scene.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'cat_rigged.blend'),compress=True)
