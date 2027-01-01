"""Render the editable v0.10 sculpture in a neutral clay material, independent of fur paint.
blender -b art_source/visual_v10/tuxedo_rigged.blend --python godot/tools/render_visual_v10_clay.py
"""
import bpy
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[2]
s=bpy.context.scene;obj=bpy.data.objects['Tuxedo_v10_skin'];cam=s.camera
clay=bpy.data.materials.new('Warm neutral sculpt clay');clay.use_nodes=True
p=clay.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.43,.36,.295,1);p.inputs['Roughness'].default_value=.85
eye=bpy.data.materials.new('Neutral globe');eye.use_nodes=True
p=eye.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(.27,.24,.20,1);p.inputs['Roughness'].default_value=.65
for i,m in enumerate(obj.data.materials):
    obj.data.materials[i]=eye if 'iris' in m.name else clay
s.render.engine='CYCLES';s.cycles.samples=22;s.cycles.use_denoising=False
s.render.resolution_x=840;s.render.resolution_y=850
cam.location=(3.6,-5.2,1.95);target=Vector((.10,.07,.94));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=3.0
s.render.filepath=str(root/'docs/visual_v10/clay.png');bpy.ops.render.render(write_still=True)
