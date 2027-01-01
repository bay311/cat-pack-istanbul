"""Refine the white muzzle-to-bib transition in the existing v0.11 sculpt."""
import bpy,math
from mathutils import Vector,noise
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def patch(p,c,s):
    return 1-smooth(.70,1.03,math.sqrt(sum(((p[i]-c[i])/s[i])**2 for i in range(3))))
def throat(p):
    x,y,z=p
    # The reference's white chin flows continuously into the bib;
    # preserve the black side cheeks, with a gently irregular border.
    n=noise.noise_vector(Vector((x*28,y*28,z*27)))[0]
    return patch((x+.004*n,y,z),(0,-.795,1.218),(.178,.244,.151))
def refine():
    ob=bpy.data.objects['Tuxedo_v11_skin'];a=ob.data.color_attributes['Coat']
    inds=set()
    for f in ob.data.polygons:
        if 'short fur painted' in ob.data.materials[f.material_index].name:inds.update(f.vertices)
    for i in inds:
        p=ob.data.vertices[i].co;k=throat(p)
        c=tuple(a.data[i].color);a.data[i].color=tuple(c[j]*(1-k)+(.87,.843,.79)[j]*k for j in range(3))+(1,)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=bpy.data.filepath,compress=True)
if __name__=='__main__':refine()
