"""Render a controlled one-leg elbow flexion in Blender; the saved rig is unchanged."""
import bpy,math
from mathutils import Vector,Quaternion
from pathlib import Path
root=Path(__file__).resolve().parents[2]
s=bpy.context.scene;rig=bpy.data.objects['Tuxedo_Rig'];cam=s.camera
rig.animation_data_clear()
for mod in bpy.data.objects['Tuxedo_v11_skin'].modifiers:
    if mod.type=='ARMATURE':mod.use_deform_preserve_volume=False
for p in rig.pose.bones:
    p.rotation_mode='QUATERNION';p.rotation_quaternion=(1,0,0,0);p.location=(0,0,0);p.scale=(1,1,1)
# The near leg flexes visibly at the new elbow and stays attached to the torso.
for name,angle in [('fore.L.upper',.20),('fore.L.lower',-.55),('fore.L.paw',.35)]:
    p=rig.pose.bones[name];axis=p.bone.matrix_local.to_3x3().inverted()@Vector((1,0,0));p.rotation_quaternion=Quaternion(axis.normalized(),angle)
bpy.context.view_layer.update()
cam.location=(4.8,-4.0,1.7);target=Vector((.10,.07,.93));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=3.0
s.cycles.samples=20;s.cycles.use_denoising=False
s.render.resolution_x=840;s.render.resolution_y=850
s.render.filepath=str(root/'docs/visual_v11/elbow-pose.png');bpy.ops.render.render(write_still=True)
