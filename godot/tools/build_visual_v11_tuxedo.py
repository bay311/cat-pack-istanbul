"""Tuxedo continuous implicit-form sculpt, profile-driven anatomy and weighted quadruped.
Blender 4.3+. One shared 26-bone body hierarchy extended with face controls.
Run: blender -b --python godot/tools/build_visual_v11_tuxedo.py
"""
import bpy, math, os, json, struct
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, sqrt, exp
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/visual_v11'; ART=ROOT.parent/'art_source/visual_v11'; DOC=ROOT.parent/'docs/visual_v11'
for p in (OUT,ART,DOC): p.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)

def sel(*items):
    bpy.ops.object.select_all(action='DESELECT')
    for o in items:o.select_set(True)
    bpy.context.view_layer.objects.active=items[0]
def apply(o,m):
    sel(o);bpy.ops.object.modifier_apply(modifier=m.name)
def mesh(name,v,f,mat=None):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    if mat:me.materials.append(mat)
    for p in me.polygons:p.use_smooth=True
    return ob
def ell(name,center,r,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=24,location=center)
    o=bpy.context.object;o.name=name;o.scale=r;o.rotation_euler=rot
    for p in o.data.polygons:p.use_smooth=True
    return o
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def mix(a,b,t):return tuple(a[i]*(1-t)+b[i]*t for i in range(3))
def patch(p,c,s):return 1-smooth(.70,1.03,sqrt(sum(((p[i]-c[i])/s[i])**2 for i in range(3))))
def mat(name,col,rough=.85,paint=False):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*col,1)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough
    if paint:
        a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Coat';m.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color'])
    return m
def colorize(o,func):
    a=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    for v in o.data.vertices:a.data[v.index].color=(*func(v.co),1)
def tube(name,pts,rs,mat=None,n=16):
    v=[]; f=[]
    for i,p in enumerate(pts):
        p=Vector(p);a=Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)]);a.normalize()
        ref=Vector((0,1,0)) if abs(a.y)<.88 else Vector((1,0,0))
        u=a.cross(ref).normalized();w=a.cross(u).normalized()
        for k in range(n):v.append(p+(u*cos(k*2*pi/n)+w*sin(k*2*pi/n))*rs[i])
        if i:
            for k in range(n):f.append(((i-1)*n+k,(i-1)*n+(k+1)%n,i*n+(k+1)%n,i*n+k))
    f += [tuple(reversed(range(n))),tuple(range((len(pts)-1)*n,len(pts)*n))]
    return mesh(name,v,f,mat)
def spline(pts,rs,n=10):
    ps=[Vector(p) for p in pts];v=[];rr=[]
    for i in range(len(ps)-1):
        a,b,c,d=ps[max(0,i-1)],ps[i],ps[i+1],ps[min(i+2,len(ps)-1)]
        for j in range(n):
            t=j/n;v.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t));rr.append(rs[i]*(1-t)+rs[i+1]*t)
    return v+[ps[-1]],rr+[rs[-1]]
def curved(name,pts,rs,mt,n=12):
    p,r=spline(pts,rs);return tube(name,p,r,mt,n)
def recalc(o):
    sel(o);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')

# Sculpt an implicit field instead of assembling ellipsoids. Every longitudinal
# section is a spline-controlled silhouette with independent transverse profile.
# Smooth-min joins are finite-width blends; surfaces have no primitive seams.
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import gaussian_filter
step=.009
axes=[np.arange(a,b+step,step,dtype=np.float32) for a,b in [(-.79,.84),(-1.18,1.64),(-.07,1.96)]]
X,Y,Z=np.meshgrid(*axes,indexing='ij',sparse=True)
def curve(t,knots,vals):
    return PchipInterpolator(knots,vals,extrapolate=True)(np.clip(t,knots[0],knots[-1])).astype(np.float32)
def smin(a,b,k):
    h=np.maximum(k-np.abs(a-b),0)/k
    return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k):return -smin(-a,-b,k)
def cap(field,t,lo,hi):
    return np.maximum(field,np.maximum(lo-t,t-hi))
def body_loft(t,u,v,rows,power=2.0,shift=None):
    # Each row = longitudinal coordinate, transverse center, vertical center, half width, half height.
    k=[r[0] for r in rows]
    cu=curve(t,k,[r[1] for r in rows]);cv=curve(t,k,[r[2] for r in rows])
    a=np.maximum(.006,curve(t,k,[r[3] for r in rows]));b=np.maximum(.006,curve(t,k,[r[4] for r in rows]))
    q=(np.abs((u-cu)/a)**power+np.abs((v-cv)/b)**power)**(1/power)
    d=(q-1)*np.minimum(a,b)
    return cap(d,t,k[0],k[-1])
# Shoulder, soft ribcage, abdominal tuck, sloping croup from one continuous profile.
body_rows=[
 (-.624,0,.886,.008,.018),(-.582,0,.900,.111,.143),(-.485,0,.910,.190,.233),
 (-.335,0,.909,.222,.262),(-.13,0,.883,.235,.276),(.12,0,.875,.207,.237),
 (.29,0,.888,.205,.216),(.47,0,.868,.232,.247),(.61,0,.855,.211,.239),
 (.72,0,.867,.130,.157),(.785,0,.884,.006,.012)]
D=body_loft(Y,X,Z,body_rows,2.08)
# Neck is swept through the shoulder into the jaw without a sphere intersection.
neck_rows=[(.755,0,-.39,.100,.103),(.86,0,-.435,.169,.172),(.985,0,-.50,.184,.186),
 (1.10,0,-.59,.182,.194),(1.23,0,-.66,.179,.184),(1.36,0,-.69,.172,.163),(1.45,0,-.68,.03,.04)]
D=smin(D,body_loft(Z,X,Y,neck_rows,2.1),.100)
# Skull built from measured frontal & side profiles. Lower cheeks taper into
# the jaw. The jaw, nasal bridge and muzzle are surface shaping,
# not extra primitives.
head_rows=[
 (1.178,.006,-.71,-.69),(1.215,.122,-.858,-.555),(1.255,.196,-.932,-.497),
 (1.300,.254,-.963,-.456),(1.345,.288,-.971,-.431),(1.393,.302,-.956,-.420),
 (1.440,.297,-.944,-.420),(1.485,.284,-.936,-.430),(1.530,.266,-.917,-.442),
 (1.575,.242,-.880,-.460),(1.619,.201,-.834,-.492),(1.653,.143,-.778,-.535),(1.676,.006,-.660,-.650)]
k=[r[0] for r in head_rows]
w=np.maximum(.005,curve(Z,k,[r[1] for r in head_rows]))
fr=curve(Z,k,[r[2] for r in head_rows]);bk=curve(Z,k,[r[3] for r in head_rows])
# Smooth sculpt displacement: cheek arch and paired whisker pads with subtle midline indentation.
pad=.086*np.exp(-((np.abs(X)-.058)/.049)**2-((Z-1.332)/.041)**2)
bridge=.053*np.exp(-(X/.047)**2-((Z-1.412)/.078)**2)
chin=.020*np.exp(-(X/.071)**2-((Z-1.273)/.028)**2)
orbit=.022*np.exp(-((np.abs(X)-.117)/.070)**2-((Z-1.450)/.060)**2)
# The face surface is a sculpted front half of a superellipse, continuous with cranium.
mid=(fr+bk)*.5
rfront=(bk-fr)*.5+pad+bridge+chin-orbit+.040*np.exp(-((np.abs(X)-.120)/.079)**2-((Z-1.507)/.037)**2)
rback=(bk-fr)*.5
depth=np.where(Y<mid,rfront,rback)
h=(((np.abs(X)/w)**2.06+(np.abs(Y-mid)/np.maximum(depth,.006))**2.06)**(1/2.06)-1)*np.minimum(w,np.maximum(depth,.006))
h=cap(h,Z,k[0],k[-1])
D=smin(D,h,.057)
# Subtle sculpted central philtrum and the mouth crease, not just a painted line.
mz=1.320-.020*(1-np.exp(-(np.abs(X)/.034)**2))
D+=.011*np.exp(-((Z-mz)/.010)**2-(X/.065)**4-((Y+.992)/.075)**2)
D+=.010*np.exp(-(X/.013)**2-((Z-1.342)/.019)**2-((Y+.998)/.065)**2)
limbs={}
for s,lr in [(1,'L'),(-1,'R')]:
    # Entire foreleg including shoulder / elbow / wrist / foot is ONE varying-section sweep.
    # Humerus slopes rearward; radius and ulna return forward to carpus. Skin and rest bones share the landmarks.
    fore=[
      (-.002,s*.151,-.508,.057,.095),(.032,s*.151,-.510,.090,.137),(.076,s*.151,-.500,.095,.137),
      (.135,s*.151,-.441,.069,.083),(.235,s*.150,-.402,.061,.071),
      (.340,s*.147,-.356,.065,.075),(.420,s*.145,-.310,.070,.081),
      # Curved forearm, compact elbow and gradual triceps/shoulder transition.
      (.482,s*.145,-.278,.075,.091),(.540,s*.145,-.253,.080,.097),
      (.590,s*.147,-.268,.084,.104),(.660,s*.150,-.303,.087,.110),
      (.76,s*.150,-.352,.095,.122),(.85,s*.145,-.378,.105,.128),
      (.93,s*.136,-.353,.095,.125),(1.015,s*.105,-.32,.016,.025)]
    hind=[
      (-.002,s*.167,.451,.056,.090),(.032,s*.167,.445,.086,.120),(.075,s*.167,.451,.090,.123),
      (.135,s*.167,.509,.065,.083),(.213,s*.165,.527,.061,.077),(.302,s*.162,.463,.073,.093),
      (.418,s*.160,.345,.087,.128),(.526,s*.158,.327,.104,.148),
      (.655,s*.155,.406,.126,.187),(.78,s*.139,.474,.142,.199),
      (.91,s*.106,.503,.115,.157),(.993,s*.075,.50,.012,.021)]
    D=smin(D,body_loft(Z,X,Y,fore,2.05),.094)
    D=smin(D,body_loft(Z,X,Y,hind,2.05),.128)
    limbs['fore.'+lr]=[(s*.145,-.378,.85),(s*.145,-.253,.540),(s*.151,-.441,.135),(s*.151,-.57,.050)]
    limbs['hind.'+lr]=[(s*.145,.48,.86),(s*.160,.34,.45),(s*.167,.509,.135),(s*.167,.39,.055)]
# Subtle local sculpt fairing at the axilla: shape the front chest between
# the two forelimb attachments without separating the leg or exposing a seam.
# Raises the central sternum and softens the broad, bovine-looking lower chest.
sternum=.027*np.exp(-(X/.125)**2-((Y+.48)/.16)**2-((Z-.645)/.10)**2)
D=D+sternum
# Small lateral relief behind the upper foreleg, blending into the rib cage.
axilla=.011*np.exp(-((np.abs(X)-.18)/.088)**2-((Y+.213)/.105)**2-((Z-.755)/.10)**2)
D=D+axilla
# Long, clean tail with a spline radius taper. Arc-length local field avoids lumpy joints.
tail=[(0,.688,.947),(.06,.886,.975),(.181,1.078,1.012),(.334,1.208,1.069),(.47,1.246,1.178),(.536,1.185,1.33),(.54,1.064,1.40)]
pts,rr=spline(tail,[.102,.096,.088,.079,.065,.048,.006],12)
# Tail sampled continuous tapered capsules, narrow bounding box per segment.
T=np.full(tuple(len(a) for a in axes),10,dtype=np.float32)
for i in range(len(pts)-1):
    a=np.array(pts[i],np.float32);b=np.array(pts[i+1],np.float32);dv=b-a
    lo=np.minimum(a,b)-.16;hi=np.maximum(a,b)+.16
    ix=[slice(np.searchsorted(axes[j],lo[j]),np.searchsorted(axes[j],hi[j],side='right')) for j in range(3)]
    x,y,z=np.meshgrid(*[axes[j][ix[j]] for j in range(3)],indexing='ij',sparse=True)
    t=np.clip(((x-a[0])*dv[0]+(y-a[1])*dv[1]+(z-a[2])*dv[2])/np.dot(dv,dv),0,1)
    f=np.sqrt((x-a[0]-t*dv[0])**2+(y-a[1]-t*dv[1])**2+(z-a[2]-t*dv[2])**2)-(rr[i]+t*(rr[i+1]-rr[i]))
    key=tuple(ix);T[key]=np.minimum(T[key],f)
D=smin(D,T,.105);del T
# Ear bases merge smoothly with the crown, extend into soft rounded tips, and
# have a recessed tapered cartilage shell (smooth difference).
for s in [-1,1]:
    rows=[(1.535,s*.185,-.655,.076,.060),(1.590,s*.195,-.652,.091,.060),
          (1.650,s*.207,-.641,.083,.047),(1.722,s*.224,-.635,.060,.032),
          (1.798,s*.242,-.622,.034,.016),(1.858,s*.251,-.609,.011,.007),(1.874,s*.251,-.606,.002,.003)]
    ear=body_loft(Z,X,Y,rows,2.0)
    D=smin(D,ear,.029)
    k=[1.57,1.61,1.68,1.75,1.79,1.807]
    cup=body_loft(Z,X,Y,[(1.586,s*.195,-.712,.008,.012),(1.624,s*.201,-.704,.069,.045),
       (1.68,s*.214,-.681,.061,.033),(1.75,s*.230,-.657,.041,.023),(1.810,s*.243,-.639,.019,.012),(1.850,s*.251,-.621,.002,.003)])
    D=smax(D,-cup,.013)
# Sculpt orbital apertures, not eye-shaped decals. Real full convex globes occupy the sockets.
eyes=[]
for s in [-1,1]:
    C=Vector((s*.116,-.832,1.454));N=Vector((s*.095,-.994,.045)).normalized();U=Vector((.995,s*.095,0)).normalized();V=N.cross(U).normalized()
    if V.z<0:V=-V
    u=(X-C.x)*U.x+(Y-C.y)*U.y+(Z-C.z)*U.z
    v=(X-C.x)*V.x+(Y-C.y)*V.y+(Z-C.z)*V.z
    n=(X-C.x)*N.x+(Y-C.y)*N.y+(Z-C.z)*N.z
    vv=v-s*.105*u
    # Rounded upper arc and softly flattened lower lid, actual recessed socket.
    half=np.where(vv>0,.051,.045)
    rho=(np.abs(u/.061)**1.9+np.abs(vv/half)**1.9)**(1/1.9)
    ellipse=(rho-1)*.054
    # Cartilage/lid rim follows the globe's projection, merges into the sculpt.
    # Continuous orbital tissue covers the globe beyond the eyelid opening.
    # A narrow conforming shell avoids the previous bulging exposed globe rim.
    orbital=np.sqrt(u*u+v*v+(n+.002)**2)-.102
    D=smin(D,orbital,.023)
    socket=np.maximum(ellipse,np.maximum(-.020-n,n-.18))
    D=smax(D,-socket,.004)
    # A real upper-lid shoulder and lower-lid rim intersect the continuous
    # orbital skin. They follow the aperture rather than exposing a sphere.
    rn=np.sqrt(np.maximum(.001,.096**2-u*u-v*v))+.006
    ridge=(np.sqrt(((rho-1.07)*.055)**2+(n-rn)**2)-np.where(vv>0,.0055,.0035))
    D=smin(D,ridge,.009)
    D=smax(D,-socket,.003)
    eyes.append((s,C,N,U,V))
# Shallow toe clefts on the front of each paw, fade above the toes.
for ss in (-1,1):
    for xx in (ss*.151-.032,ss*.151+.032):
        toe = (np.sqrt(((X-xx)/.010)**2+((Y+.633)/.034)**2+((Z-.049)/.046)**2)-1)*.010
        D=smax(D,-toe,.003)
    for xx in (ss*.167-.030,ss*.167+.030):
        toe = (np.sqrt(((X-xx)/.009)**2+((Y-.334)/.029)**2+((Z-.046)/.041)**2)-1)*.009
        D=smax(D,-toe,.003)
D=smax(D,-(Z-.004),.004)
# Gaussian sculpt polish (one scalar field, all anatomical joins rounded).
D=gaussian_filter(D,sigma=.75)
print('FIELD_READY',D.shape,float(np.nanmin(D)),float(np.nanmax(D)),int(np.isnan(D).sum()),flush=True)
# Marching tetrahedra: triangulate the continuous zero-isosurface with consistent
# deduplicated edge intersections; then remesh/polish in Blender.
o=np.array([(0,0,0),(1,0,0),(1,1,0),(0,1,0),(0,0,1),(1,0,1),(1,1,1),(0,1,1)],dtype=np.int32)
dims=np.array(D.shape)-1
corn=[D[a:a+dims[0],b:b+dims[1],c:c+dims[2]] for a,b,c in o]
mn=np.minimum.reduce(corn);mx=np.maximum.reduce(corn);idx=np.argwhere((mn<=0)&(mx>0))
del mn,mx,corn
values=np.stack([D[tuple((idx+p).T)] for p in o],axis=1)
verts=(idx[:,None,:]+o[None,:,:])*step+np.array([a[0] for a in axes],dtype=np.float32)
tris=[]
for tetra in [(0,5,1,6),(0,1,2,6),(0,2,3,6),(0,3,7,6),(0,7,4,6),(0,4,5,6)]:
    p=verts[:,tetra,:];v=values[:,tetra];mask=(v<0).astype(np.uint8)@np.array([1,2,4,8],np.uint8)
    for case in range(1,15):
        ii=[j for j in range(4) if case&(1<<j)];oo=[j for j in range(4) if not case&(1<<j)]
        take=mask==case
        if not take.any():continue
        q=p[take];a=v[take]
        def edge(i,j):
            t=(a[:,i]/(a[:,i]-a[:,j]))[:,None];return q[:,i,:]+t*(q[:,j,:]-q[:,i,:])
        if len(ii)==1:tris.append(np.stack([edge(ii[0],j) for j in oo],axis=1))
        elif len(oo)==1:tris.append(np.stack([edge(i,oo[0]) for i in ii],axis=1))
        else:
            A,B,C,E=edge(ii[0],oo[0]),edge(ii[0],oo[1]),edge(ii[1],oo[0]),edge(ii[1],oo[1])
            tris.extend([np.stack([A,B,C],1),np.stack([B,E,C],1)])
p=np.concatenate(tris).reshape(-1,3)
_,first,inv=np.unique(np.round(p*1e6).astype(np.int32),axis=0,return_index=True,return_inverse=True)
v=p[first];f=inv.reshape(-1,3);f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]
body=mesh('Tuxedo seamless sculpt',v.tolist(),f.tolist());recalc(body)
# Editable Blender sculpt mesh, then a controlled remesh. This also removes
# numerical microtriangles. No separate limb or cheek geometry remains.
sel(body);body.data.remesh_voxel_size=.0085;bpy.ops.object.voxel_remesh()
sm=body.modifiers.new('Sculpt surface polish','SMOOTH');sm.factor=.50;sm.iterations=5;apply(body,sm)
dec=body.modifiers.new('Sculpt review density','DECIMATE');dec.ratio=.40;apply(body,dec)
for poly in body.data.polygons:poly.use_smooth=True
print('SCULPT_READY',len(body.data.vertices),flush=True)
bvh=BVHTree.FromPolygons([v.co.copy() for v in body.data.vertices],[p.vertices[:] for p in body.data.polygons])
def front_y(x,z):
    p=Vector((x,-1.50,z));hit,_,_,_=bvh.ray_cast(p,Vector((0,1,0)),1.5)
    return hit.y if hit is not None else -.99
# Matte, soft tuxedo coat. Asymmetrical small markings and darker finish.
white=(.87,.843,.79);black=(.012,.015,.019)
def coat(p):
    x,y,z=p;a=abs(x);n=noise.noise_vector(Vector((x*28,y*28,z*27)))[0]
    frontal=1-smooth(-.73,-.60,y)
    blaze_width=.019+.015*np.exp(-((z-1.55)/.07)**2)
    blaze=(1-smooth(blaze_width*.44,blaze_width+ .013,abs(x-.009*sin((z-1.38)*20)-.004)+.007*sin(z*38)+.007*n))*smooth(1.32,1.43,z)*frontal
    muzzle=max(patch(p,(-.054,-1.025,1.333),(.095,.168,.070)),
               patch(p,(.059,-1.025,1.331),(.096,.169,.071)),patch(p,(0,-.942,1.280),(.142,.180,.061)))
    bib=max(patch(p,(0,-.63,1.04),(.190,.318,.347)),patch(p,(0,-.48,.82),(.096,.218,.235))*.96)
    feet=1-smooth(.094,.145,z+.009*n)
    c=mix(black,white,max(blaze,muzzle,bib,feet))
    if z>1.595:
        interior=patch(p,((.235 if x>0 else -.235),-.667,1.704),(.077,.088,.115))*smooth(1.595,1.65,z)
        c=mix(c,(.21,.073,.061),interior*.84)
    # Subtle dark lash line on the actual eyelid surface, not on the eyeball.
    if 1.38<z<1.53 and y<-.84:
        for _,C,N,U,V in eyes:
            d=Vector(p)-C; u=d.dot(U);v=d.dot(V)
            rho=sqrt((u/.061)**2+(v/(.051 if v>0 else .045))**2)
            line=(1-smooth(.07,.21,abs(rho-1.04)))*smooth(.02,.07,d.dot(N))
            c=mix(c,(.0015,.0019,.0018),line*.98)
    broad=noise.noise_vector(Vector((x*7,y*7,z*6)))[2]
    return tuple(max(0,min(1,q*(1+n*.045+broad*.09))) for q in c)
fur=mat('tuxedo short fur painted',(1,1,1),.91,True)
pr=fur.node_tree.nodes.get('Principled BSDF');pr.inputs['Sheen Weight'].default_value=.19;pr.inputs['Sheen Roughness'].default_value=.75;pr.inputs['Specular IOR Level'].default_value=.18
rng=np.random.default_rng(29);n=256;raw=rng.random((n,n));fx=np.fft.fftfreq(n)[None,:];fy=np.fft.fftfreq(n)[:,None]
h=np.fft.ifft2(np.fft.fft2(raw)*np.exp(-((fx/.27)**2+(fy/.075)**2))).real;h=(h-h.mean())/(h.std()+1e-8)
dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.095;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.07
nor=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1);nor/=np.linalg.norm(nor,axis=-1,keepdims=True)
rgba=np.concatenate((nor*.5+.5,np.ones((n,n,1))),axis=-1).astype(np.float32)
im=bpy.data.images.new('V11 short coat normal',width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(rgba.ravel());im.pack()
tex=fur.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;norm=fur.node_tree.nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.28;fur.node_tree.links.new(tex.outputs['Color'],norm.inputs['Color']);fur.node_tree.links.new(norm.outputs['Normal'],pr.inputs['Normal'])
body.data.materials.append(fur);colorize(body,coat)
sel(body);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.012);bpy.ops.object.mode_set(mode='OBJECT')
for loop in body.data.uv_layers.active.data:loop.uv*=8.0
extras=[]
eye_mat=mat('tuxedo iris painted globe',(1,1,1),.23,True);pr=eye_mat.node_tree.nodes.get('Principled BSDF');pr.inputs['Specular IOR Level'].default_value=.48
# Complete 3D eyeballs. Radial iris pigment and pupil follow the globe; no
# flat iris patch floating over the skull. Each globe binds to its own bone.
for s,C,N,U,V in eyes:
    lr='L' if s>0 else 'R'
    n=96;rings=64;r=.096
    # aligned to the intended gaze direction, with slight natural outward angle
    v=[C+N*r];f=[]
    for j in range(1,rings+1):
        th=pi*j/(rings+1)
        for i in range(n):
            a=2*pi*i/n
            v.append(C+r*(N*cos(th)+(U*cos(a)+V*sin(a))*sin(th)))
    v.append(C-N*r)
    for i in range(n):f.append((0,1+i,1+(i+1)%n))
    for j in range(rings-1):
        a=1+j*n;b=a+n
        for i in range(n):f.append((a+i,b+i,b+(i+1)%n,a+(i+1)%n))
    for i in range(n):f.append((len(v)-1,1+(rings-1)*n+(i+1)%n,1+(rings-1)*n+i))
    eye=mesh('True globe.'+lr,v,f,eye_mat);recalc(eye)
    def iris(p):
        d=(p-C).normalized();x=d.dot(U);z=d.dot(V);rad=sqrt(x*x+z*z);a=math.atan2(z,x)
        # Woodland green iris with warm radial fibres, black limbal ring and dark vertical pupil.
        col=mix((.092,.18,.052),(.27,.37,.103),smooth(.05,.66,rad))
        fibres=.87+.095*sin(a*63+rad*13)+.048*sin(a*117-rad*8)
        col=tuple(c*fibres for c in col)
        col=mix(col,(.008,.019,.008),smooth(.56,.70,rad))
        # Slight pupil dilation keeps the expression relaxed instead of predatory.
        pupil=1-smooth(.91,1.07,sqrt((x/.165)**2+(z/.43)**2))
        col=mix(col,(.003,.004,.005),pupil)
        if d.dot(N)<0:col=(.012,.017,.012)
        return tuple(q*(1-.18*smooth(.25,.57,z)) for q in col)
    colorize(eye,iris);extras.append((eye,'eye.'+lr))
# Nose conforms to the carved face. Shape is softly rounded, not a flat triangle.
nosemat=mat('Muted cat nose',(.32,.108,.088),.47)
outline=[(-.043,1.353),(-.031,1.369),(-.013,1.371),(.013,1.371),(.031,1.369),(.043,1.353),(.025,1.334),(0,1.323),(-.025,1.334)]
v=[];f=[]
cx,cz=0,1.369
for j,scale in enumerate((1,.76,.38)):
    for x,z in outline:
        x*=scale*.75;z=cz+(z-1.35)*scale*.84
        v.append((x,front_y(x,z)-[.002,.014,.020][j],z))
    if j:
        for k in range(len(outline)):
            a=(j-1)*len(outline)+k;b=a+len(outline);c=(j-1)*len(outline)+(k+1)%len(outline);f.append((a,c,c+len(outline),b))
v.append((0,front_y(0,cz)-.022,cz))
for k in range(len(outline)):f.append((2*len(outline)+k,2*len(outline)+(k+1)%len(outline),len(v)-1))
nose=mesh('Contoured nose',v,f,nosemat);recalc(nose)
mo=nose.modifiers.new('Soft nose','SUBSURF');mo.levels=2;apply(nose,mo);extras.append((nose,'head'))
mouth=mat('Soft muzzle crease',(.11,.065,.052),.95);whisk=mat('Warm pale whiskers',(.60,.60,.54),.9)
def crease(name,xz,rs):
    p=[(x,front_y(x,z)-.0011,z) for x,z in xz];return curved(name,p,rs,mouth,6)
extras.append((crease('Subtle philtrum',[(0,1.346),(0,1.331),(0,1.320)],[.0011,.0010,.0007]),'head'))
for s in (-1,1):
    extras.append((crease('Mouth corner',[(0,1.320),(s*.023,1.306),(s*.043,1.301),(s*.054,1.300)],[.00095,.0009,.0006,.0002]),'head'))
    for j in range(4):
        z=1.340-j*.016+.003*sin(j*2+s);x=s*(.083+.004*j);y=front_y(x,z)-.0006
        ps=[(x,y,z),(s*.181,y-.019,z+.009),(s*(.276+.012*sin(j+s)),y+.005,z+.019*(1.5-j)),(s*(.374+.018*cos(j*2+s)),y+.071,z+.046*(1.5-j)+.009*sin(j+s))]
        extras.append((curved('Fine curved whisker',ps,[.00095,.00078,.00046,.00013],whisk,6),'head'))
    for j in range(2):
        x=s*(.137+j*.022);z=1.520+j*.013;y=front_y(x,z)
        extras.append((curved('Soft brow whisker',[(x,y,z),(s*.184,y-.007,z+.04),(s*.232,y+.015,z+.10)],[.0007,.0005,.0002],whisk,6),'head'))
# Shared body skeleton + eyes, lid controls, jaw. The rest pose stands on four paws.
arm=bpy.data.armatures.new('CatPack quadruped skeleton');rig=bpy.data.objects.new('Tuxedo_Rig',arm);bpy.context.collection.objects.link(rig)
sel(rig);bpy.ops.object.mode_set(mode='EDIT')
spec={}
def bone(n,a,b,parent=None):
    eb=arm.edit_bones.new(n);eb.head=a;eb.tail=b
    if parent:eb.parent=arm.edit_bones[parent]
    spec[n]=(Vector(a),Vector(b));return n
bone('root',(0,0,.02),(0,0,.2))
bone('pelvis',(0,.50,.84),(0,.24,.87),'root')
bone('spine',(0,.24,.87),(0,-.06,.89),'pelvis')
bone('chest',(0,-.06,.89),(0,-.40,.91),'spine')
bone('neck',(0,-.40,.91),(0,-.61,1.25),'chest')
bone('head',(0,-.61,1.25),(0,-.68,1.53),'neck')
for s,lr in [(1,'L'),(-1,'R')]:
    bone('ear.'+lr,(s*.19,-.625,1.56),(s*.251,-.606,1.874),'head')
    for prefix,parent in [('fore','chest'),('hind','pelvis')]:
        p=limbs[prefix+'.'+lr]
        for j,label in enumerate(['upper','lower','paw']):parent=bone(prefix+'.'+lr+'.'+label,p[j],p[j+1],parent)
par='pelvis';tn=[]
for j in range(6):
    par=bone('tail.%02d'%j,tail[j],tail[j+1],par);tn.append(par)
for s,C,N,U,V in eyes:
    lr='L' if s>0 else 'R'
    bone('eye.'+lr,C,C+N*.07,'head')
    bone('lid.upper.'+lr,C+V*.025,C+V*.025+N*.052,'head')
    bone('lid.lower.'+lr,C-V*.025,C-V*.025+N*.052,'head')
bone('jaw',(0,-.78,1.28),(0,-.96,1.23),'head')
bpy.ops.object.mode_set(mode='OBJECT')
def dist(p,n):
    a,b=spec[n];d=b-a;return (p-a-d*max(0,min(1,(p-a).dot(d)/d.length_squared))).length
def pair(p,names,power=3):
    # Smooth distance weights, no nearest-two discontinuity when the second
    # closest joint changes. The final four-influence cap is applied later.
    w={n:1/max(.035,dist(p,n))**power for n in names}
    total=sum(w.values());return {k:v/total for k,v in w.items()}
def blend(a,b,t):
    return {k:a.get(k,0)*(1-t)+b.get(k,0)*t for k in a.keys()|b.keys()}
def weights(p):
    x,y,z=p;lr='L' if x>0 else 'R'
    # Continuous trunk -> neck -> head blend (no height-based step).
    base=pair(p,['pelvis','spine','chest'])
    neck=smooth(.85,1.23,z)*smooth(.30,.52,-y)
    head=smooth(1.15,1.32,z)*smooth(.28,.40,-y)
    base=blend(base,{'neck':1},neck)
    base=blend(base,{'head':1},head)
    if z>1.50 and y<-.40:
        e=smooth(1.56,1.76,z)*smooth(.12,.20,abs(x))
        return blend(base,{'ear.'+lr:1},e)
    if y<-.65 and z>1.16:
        jaw=(1-smooth(1.265,1.318,z))*smooth(.76,.94,-y)*.65
        base=blend(base,{'jaw':1},jaw*head)
        if 1.37<z<1.54:
            cx=.116 if x>0 else -.116
            rad=sqrt(((x-cx)/.061)**2+((z-1.454)/.048)**2)
            t=smooth(.70,.93,rad)*(1-smooth(1.08,1.38,rad))*.36*smooth(.83,.92,-y)
            lid=('lid.upper.' if z>1.454 else 'lid.lower.')+lr
            return blend(base,{lid:1},t)
        return base
    # Tail merges continuously at the pelvis, with no hard root boundary.
    if y>.60:
        nearest=[]
        for j,n in enumerate(tn):
            a,b=spec[n];v=b-a
            t=max(0,min(1,(p-a).dot(v)/v.length_squared))
            nearest.append(((p-a-v*t).length,j,t))
        d,j,t=min(nearest)
        proximity=1-smooth(.095,.185,d)*(1-smooth(.76,.84,y))
        amount=smooth(.60,.84,y)*proximity
        if amount>0:
            tail_weights={tn[j]:1}
            if t<.5 and j>0:
                q=.5*(1-smooth(0,.5,t));tail_weights={tn[j]:1-q,tn[j-1]:q}
            elif t>.5 and j<len(tn)-1:
                q=.5*smooth(.5,1,t);tail_weights={tn[j]:1-q,tn[j+1]:q}
            base=blend(base,tail_weights,amount)
        # The rump ends around y=.78. Beyond this is tail, never thigh.
        if y>.84:return base
    if z<.98:
        pref='fore' if y<-.045 else 'hind'
        ns=[pref+'.'+lr+'.'+n for n in ('upper','lower','paw')]
        upper=smooth(.46,.62,z) if pref=='fore' else smooth(.37,.56,z)
        paw=1-smooth(.10,.215,z)
        leg={ns[0]:upper,ns[1]:(1-upper)*(1-paw),ns[2]:(1-upper)*paw}
        # Below .48 the limbs are separate; all medial vertices follow their leg.
        # Above .48 eliminate cross-midline discontinuity at the crotch/axilla.
        free=(1-smooth(.48,.60,z))*(1-smooth(.48,.53,z)+smooth(.48,.53,z)*smooth(.018,.073,abs(x)))
        side=smooth(.045,.145,abs(x))
        longitudinal=(1-smooth(-.20,-.02,y)) if pref=='fore' else smooth(.12,.33,y)
        attached=(1-smooth(.60,.93,z))*side*longitudinal
        w=free+(1-free)*attached
        anchor={'chest' if pref=='fore' else 'pelvis':1}
        trunk=blend(base,anchor,side*longitudinal*.82*(1-smooth(.66,.96,z))*(1-smooth(.62,.84,y)))
        return blend(trunk,leg,w)
    return base
groups={n:body.vertex_groups.new(name=n) for n in spec}
for v in body.data.vertices:
    w=weights(v.co);w=dict(sorted(w.items(),key=lambda i:-i[1])[:4]);w={n:a for n,a in w.items() if a>1e-6};den=sum(w.values())
    for n,a in w.items():groups[n].add([v.index],a/den,'REPLACE')
# Attach accessory geometry with named bones, combine into one skinned mesh.
for o,n in extras:
    o.vertex_groups.new(name=n).add(list(range(len(o.data.vertices))),1,'REPLACE')
    if o.data.color_attributes.get('Coat') is None:colorize(o,lambda p:(1,1,1))
sel(body,*[o for o,n in extras]);bpy.ops.object.join();body=bpy.context.object;body.name='Tuxedo_v11_skin'
body.parent=rig;mod=body.modifiers.new('Deform with weighted skeleton','ARMATURE');mod.object=rig;mod.use_deform_preserve_volume=True
rig.animation_data_create()
for p in rig.pose.bones:p.rotation_mode='XYZ'
# Idle only - a genuine skeletal animation, jaw and eye/lid bones reserved for later clips.
for frame in (1,13,25,37,49):
    a=(frame-1)*math.tau/48
    for name in ['head','neck','ear.L','ear.R']+tn:
        p=rig.pose.bones[name]
        if name=='head':p.rotation_euler=(.018*sin(a),.025*sin(a),.018*sin(a))
        elif name=='neck':p.rotation_euler=(.008*sin(a),0,0)
        elif name.startswith('ear'):p.rotation_euler=(.022*sin(a*2+(0 if name.endswith('L') else 1.3)),0,.018*sin(a))
        else:p.rotation_euler=(.022*sin(a+int(name[-2:])*.4),0,.022*sin(a+int(name[-2:])*.3))
        p.keyframe_insert(data_path='rotation_euler',frame=frame,group=name)
    p=rig.pose.bones['chest'];p.scale=(1+.006*sin(a),1,1+.006*sin(a));p.keyframe_insert(data_path='scale',frame=frame,group='chest')
rig.animation_data.action.name='Idle'
scene=bpy.context.scene;scene.render.fps=24;scene.frame_start=1;scene.frame_end=49;scene.frame_set(1)
sel(rig,body)
bpy.ops.export_scene.gltf(filepath=str(OUT/'tuxedo.glb'),use_selection=True,export_format='GLB',export_apply=False,export_vertex_color='ACTIVE',export_animations=True,export_animation_mode='ACTIVE_ACTIONS')
print('V11_MESH',len(body.data.vertices),len(body.data.polygons),'BONES',len(arm.bones),flush=True)

# Studio lookdev: no town assets obscure the silhouette. Warm key, cool fill and subtle rim.
def light(name,loc,energy,color,size,target=(0,0,.95)):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.color=color;data.shape='DISK';data.size=size
    ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
light('Warm window key',(-3,-4,5),360,(1,.86,.72),3.7)
light('Cool sky fill',(3,-3,2.7),150,(.75,.85,1),3)
light('Soft sunset rim',(2,3,4),310,(1,.80,.59),2.8)
world=bpy.data.worlds.new('Studio ambient');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.37,.42,.49,1);world.node_tree.nodes['Background'].inputs[1].default_value=.22;scene.world=world
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.012));floor=bpy.context.object;floor.name='Warm limestone studio';floor.data.materials.append(mat('Studio sand',(.31,.262,.205),.94))
data=bpy.data.cameras.new('Lookdev camera');cam=bpy.data.objects.new('Lookdev camera',data);bpy.context.collection.objects.link(cam);scene.camera=cam;data.type='ORTHO'
scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.render.resolution_x=720;scene.render.resolution_y=850;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
def camera(pos,target,scale):
    cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
camera((3,-5,2.3),(0,-.12,.91),2.55)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(ART/'tuxedo_rigged.blend'),compress=True)
for name,pos,target,scale in [
    ('face',(0,-5,1.49),(0,-.72,1.48),1.06),
    ('front',(0,-6,1.72),(0,-.04,.94),2.36),
    ('three-quarter',(3.5,-5,2.0),(.12,.12,.93),2.95),
    ('side',(6,-.06,1.65),(0,.12,.92),3.15)]:
    if os.environ.get('CAT_RENDER_FACE_ONLY') and name!='face':continue
    camera(pos,target,scale);scene.render.filepath=str(DOC/(name+'.png'))
    bpy.ops.render.render(write_still=True)
