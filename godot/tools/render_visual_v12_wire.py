import bpy
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[2]
scene=bpy.context.scene;ob=bpy.data.objects['Tuxedo_v12_lowpoly'];cam=scene.camera
clay=bpy.data.materials.new('Neutral sculpt');clay.diffuse_color=(.48,.41,.32,1)
clay.use_nodes=True;clay.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.48,.41,.32,1)
for i in range(len(ob.data.materials)):ob.data.materials[i]=clay
wire=ob.copy();wire.data=ob.data.copy();bpy.context.collection.objects.link(wire);wire.name='Diagnostic wire only'
dark=bpy.data.materials.new('Wire lines');dark.use_nodes=True;dark.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.035,.045,.045,1)
for i in range(len(wire.data.materials)):wire.data.materials[i]=dark
m=wire.modifiers.new('Wire overlay','WIREFRAME');m.thickness=.0018;m.use_replace=True;m.offset=1.0
cam.location=(3.5,-5,2.0);cam.rotation_euler=(Vector((.12,.12,.93))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=2.95
scene.cycles.samples=24;scene.cycles.use_denoising=False
scene.render.filepath=str(root/'docs/visual_v12/wire.png');bpy.ops.render.render(write_still=True)
