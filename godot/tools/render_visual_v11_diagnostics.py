"""Static diagnostic renders of source rig using the same linear blend as GLTF."""
import bpy
from mathutils import Vector,Quaternion
from pathlib import Path
root=Path(__file__).resolve().parents[2]
s=bpy.context.scene;rig=bpy.data.objects['Tuxedo_Rig'];cam=s.camera
rig.animation_data_clear()
for mod in bpy.data.objects['Tuxedo_v11_skin'].modifiers:
    if mod.type=='ARMATURE':mod.use_deform_preserve_volume=False
s.cycles.samples=24;s.cycles.use_denoising=False
s.render.resolution_x=840;s.render.resolution_y=850
poses=[
 ('elbow-pose',[('fore.L.upper',.20),('fore.L.lower',-.55),('fore.L.paw',.35)],(4.8,-4,1.7)),
 ('hind-pose',[('hind.L.upper',-.20),('hind.L.lower',.40),('hind.L.paw',-.20)],(5.5,-3,1.9)),
 ('head-tail-pose',[('head',.17),('neck',-.10),('ear.L',.12),('ear.R',-.12)]+[(f'tail.{i:02d}',.18) for i in range(6)],(4.8,-4,1.7))
]
for name,pose,loc in poses:
    for p in rig.pose.bones:
        p.rotation_mode='QUATERNION';p.rotation_quaternion=(1,0,0,0);p.location=(0,0,0);p.scale=(1,1,1)
    for n,angle in pose:
        p=rig.pose.bones[n];axis=p.bone.matrix_local.to_3x3().inverted()@Vector((1,0,0));p.rotation_quaternion=Quaternion(axis.normalized(),angle)
    bpy.context.view_layer.update()
    cam.location=loc;target=Vector((.10,.07,.93));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=3.0
    s.render.filepath=str(root/'docs/visual_v11'/f'{name}.png');bpy.ops.render.render(write_still=True)
