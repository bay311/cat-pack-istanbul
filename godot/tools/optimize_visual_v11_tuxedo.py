import bpy,sys
import math
from pathlib import Path
root=Path(__file__).resolve().parents[1]
rig=bpy.data.objects['Tuxedo_Rig'];ob=bpy.data.objects['Tuxedo_v11_skin']
bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
# Separate by materials; protect face/whiskers from sculpture reduction.
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.separate(type='MATERIAL');bpy.ops.object.mode_set(mode='OBJECT')
parts=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==rig]
for o in parts:
    label=o.data.materials[0].name if o.data.materials else ''
    if 'short fur painted' in label or 'iris painted globe' in label:
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        m=o.modifiers.new('Runtime triangle budget','DECIMATE');m.ratio=.27 if "fur" in label else .42
        # Place decimation before armature to preserve unposed rest shape.
        bpy.ops.object.modifier_move_up(modifier=m.name)
        bpy.ops.object.modifier_apply(modifier=m.name)
# Decimation can interpolate more than four weights. Explicitly retain
# the four strongest influences and normalize *after* simplification.
for o in parts:
    groups=list(o.vertex_groups)
    for v in o.data.vertices:
        weights=[(g.group,g.weight) for g in v.groups if g.weight>1e-6]
        # Enforce the disjoint free-limb regions again after decimation, which
        # can move a blended vertex across the .48 boundary.
        if 'short fur painted' in o.data.materials[0].name and v.co.z<.48:
            prefix=('fore.' if v.co.y<0 else 'hind.')+('L.' if v.co.x>0 else 'R.')
            weights=[(i,w) for i,w in weights if groups[i].name.startswith(prefix)]
        weights=sorted(weights,key=lambda q:-q[1])[:4]
        if not weights: raise RuntimeError(f"Unweighted vertex: {o.name}/{v.index}")
        for g in list(v.groups):groups[g.group].remove([v.index])
        total=sum(w for _,w in weights)
        for group,w in weights:groups[group].add([v.index],w/total,'REPLACE')
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join()
o=bpy.context.object;o.name='Tuxedo_v11_skin';rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/'assets/visual_v11/tuxedo.glb'),use_selection=True,export_format='GLB',export_apply=False,export_vertex_color='ACTIVE',export_animations=True,export_animation_mode='ACTIVE_ACTIONS')
print('OPTIMIZED',len(o.data.vertices),len(o.data.polygons))
