"""Reapply the generator's continuous anatomy weight field to the saved sculpt.
Accessory eye/nose/whisker weights are preserved. No remesh or rig alteration.
"""
import bpy, ast, math
from mathutils import Vector
from pathlib import Path
source=Path(__file__).with_name('build_visual_v11_tuxedo.py')
rig=bpy.data.objects['Tuxedo_Rig'];ob=bpy.data.objects['Tuxedo_v11_skin']
spec={b.name:(b.head_local.copy(),b.tail_local.copy()) for b in rig.data.bones}
tn=[b.name for b in rig.data.bones if b.name.startswith('tail.')]
env={'spec':spec,'tn':tn,'sqrt':math.sqrt}
tree=ast.parse(source.read_text())
for name in ('smooth','dist','pair','blend','weights'):
    f=next(n for n in tree.body if isinstance(n,ast.FunctionDef) and n.name==name)
    exec(compile(ast.Module(body=[f],type_ignores=[]),str(source),'exec'),env)
indices=set()
for f in ob.data.polygons:
    if 'short fur painted' in ob.data.materials[f.material_index].name:indices.update(f.vertices)
groups={g.name:g for g in ob.vertex_groups}
for i in indices:
    v=ob.data.vertices[i]
    for g in list(v.groups):ob.vertex_groups[g.group].remove([i])
    w=dict(sorted(env['weights'](v.co).items(),key=lambda q:-q[1])[:4])
    w={n:a for n,a in w.items() if a>1e-6};total=sum(w.values())
    for n,a in w.items():groups[n].add([i],a/total,'REPLACE')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
print('REWEIGHTED',len(indices))
