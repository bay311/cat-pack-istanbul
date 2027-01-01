"""Render review images from saved sculpt; does not modify the source .blend."""
import bpy,os
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[2]
scene=bpy.context.scene; cam=scene.camera
scene.cycles.samples=24;scene.cycles.use_denoising=False
for name,pos,target,scale in [
 ('face',(0,-5,1.49),(0,-.72,1.48),1.06),
 ('front',(0,-6,1.72),(0,-.04,.94),2.36),
 ('three-quarter',(3.5,-5,2.0),(.12,.12,.93),2.95),
 ('side',(6,-.06,1.65),(0,.12,.92),3.15),
 ('face-three-quarter',(2.3,-5,1.78),(0,-.72,1.48),1.06)]:
    if os.environ.get("CAT_SKIP_FACE") and name=="face":continue
    cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
    scene.render.filepath=str(root/'docs/visual_v10'/f'{name}.png')
    bpy.ops.render.render(write_still=True)
