import bpy,sys
import math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rig=bpy.data.objects['Tuxedo_Rig'];ob=bpy.data.objects['Tuxedo_v06_skin']
# Bind the chin to jaw, with a softened transition into head. Do not influence eyes or nose.
jaw=ob.vertex_groups.get('jaw')
head=ob.vertex_groups.get('head')
for v in ob.data.vertices:
    x,y,z=v.co
    if y<-.84 and z<1.262 and z>1.13 and abs(x)<.205:
        old=next((g.weight for g in v.groups if g.group==head.index),0)
        t=min(1,max(0,(1.262-z)/.055))*min(1,max(0,(-.84-y)/.08))*min(1,max(0,(.205-abs(x))/.06))*.85
        if old>0 and t>.001:
            head.add([v.index],old*(1-t),'REPLACE');jaw.add([v.index],old*t,'REPLACE')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)

bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
# Separate by materials; protect face/whiskers from sculpture reduction.
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
parts=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==rig]
for o in parts:
    label=o.data.materials[0].name if o.data.materials else ''
    if 'short fur painted' in label:
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        m=o.modifiers.new('Runtime triangle budget','DECIMATE');m.ratio=.24
        # Place decimation before armature to preserve unposed rest shape.
        bpy.ops.object.modifier_move_up(modifier=m.name)
        bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
o=bpy.context.object;o.name='Tuxedo_v06_skin';rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'assets/visual_v06/tuxedo.glb'),use_selection=True,export_format='GLB',export_apply=False,export_vertex_color='ACTIVE',export_animations=True,export_animation_mode='ACTIVE_ACTIONS')
print('OPTIMIZED',len(o.data.vertices),len(o.data.polygons))
