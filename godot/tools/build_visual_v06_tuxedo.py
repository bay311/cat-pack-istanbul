"""Tuxedo hero character art study, original geometry and weighted standing quadruped.
Blender 4.3+. One shared 26-bone body hierarchy extended with face controls.
Run: blender -b --python godot/tools/build_visual_v06_tuxedo.py
"""
import bpy, math, os, json, struct
import numpy as np
from pathlib import Path
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree
from math import sin, cos, pi, sqrt, exp
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/visual_v06'; ART=ROOT.parent/'art_source/visual_v06'; DOC=ROOT.parent/'docs/visual_v06'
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

# The separate anatomical masses form a continuous standing quadruped, not a stretched seated sculpture.
# z up, -y forward. Head proportions: .64 wide, eyes .145 wide, skull .51 high.
parts=[]
def mass(name,p,r,rot=(0,0,0)):parts.append(ell(name,p,r,rot))
mass('ribcage',(0,-.225,.83),(.252,.46,.346),(.04,0,0))
mass('abdominal taper',(0,.19,.855),(.205,.40,.269),(-.04,0,0))
mass('pelvis',(0,.49,.83),(.231,.28,.284))
mass('sternum',(0,-.44,.79),(.218,.250,.285),(-.12,0,0))
mass('neck lower',(0,-.50,1.04),(.218,.244,.29),(.30,0,0))
mass('neck upper',(0,-.65,1.20),(.197,.224,.27),(.32,0,0))
mass('skull',(0,-.67,1.405),(.292,.26,.265))
mass('occiput',(0,-.545,1.377),(.245,.204,.24))
mass('jaw',(0,-.777,1.275),(.232,.195,.153))
mass('chin',(0,-.902,1.228),(.144,.114,.083))
mass('nasal bridge',(0,-.883,1.394),(.074,.110,.137))
# Bones and vertices will use the same landmarks.
limbs={}
for s,lr in ((1,'L'),(-1,'R')):
    mass('zygomatic cheek',(s*.170,-.765,1.313),(.112,.155,.137),(0,s*.18,0))
    mass('whisker pad',(s*.081,-.940,1.296),(.108,.108,.085),(0,s*.15,0))
    mass('brow',(s*.136,-.786,1.500),(.113,.088,.057),(0,s*.09,0))
    # The foreleg is straight at stance with shoulder, elbow, carpus, paw.
    x=s*.146
    mass('scapula',(x,-.334,.803),(.116,.147,.245),(-.22,s*.085,0))
    mass('upper fore',(x,-.33,.551),(.079,.093,.219),(.12,0,0))
    mass('forearm',(x,-.416,.304),(.063,.076,.247),(-.04,0,0))
    mass('carpus',(x,-.433,.115),(.073,.083,.112))
    mass('forepaw',(x,-.495,.068),(.095,.134,.075))
    for d in [-.044,0,.044]:mass('fore toe',(x+d,-.582,.055),(.046,.063,.056))
    limbs['fore.'+lr]=[(x,-.32,.92),(x,-.33,.52),(x,-.43,.13),(x,-.56,.055)]
    # Rear digitigrade limb: haunch, forward knee, rear hock, foot.
    x=s*.161
    mass('haunch',(x,.463,.725),(.142,.202,.266),(-.52,0,0))
    mass('thigh',(x,.332,.538),(.100,.143,.216),(-.50,0,0))
    mass('shin',(x,.442,.329),(.075,.085,.210),(.50,0,0))
    mass('hock',(x,.526,.169),(.064,.071,.135),(-.09,0,0))
    mass('rear paw',(x,.456,.065),(.085,.121,.07))
    for d in [-.04,0,.04]:mass('rear toe',(x+d,.385,.050),(.043,.055,.05))
    limbs['hind.'+lr]=[(x,.49,.88),(x,.295,.49),(x,.535,.18),(x,.405,.055)]
tail=[(0,.67,.94),(.04,.89,.99),(.15,1.08,1.04),(.32,1.22,1.13),(.48,1.27,1.25),(.58,1.20,1.36),(.59,1.07,1.40)]
r=[.103,.095,.087,.076,.065,.047,.006]
ps,rs=spline(tail,r);parts.append(tube('tapered tail',ps,rs,n=24))
# Ear tips are long and narrow, the shell is triangular in silhouette.
for s in [-1,1]:
    rings=[(.196,-.625,1.542,.130,.094),(.213,-.624,1.615,.112,.080),(.224,-.612,1.688,.086,.061),(.236,-.594,1.758,.055,.039),(.247,-.577,1.815,.027,.021),(.253,-.573,1.844,.007,.006)]
    vs=[];fs=[];n=32
    for j,(x,y,z,rx,ry) in enumerate(rings):
        for k in range(n):
            a=k*2*pi/n;vs.append((s*(x+rx*cos(a)), y+ry*sin(a),z+.017*cos(a)))
        if j:
            for k in range(n):fs.append(((j-1)*n+k,(j-1)*n+(k+1)%n,j*n+(k+1)%n,j*n+k))
    fs += [tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
    ear=mesh('pointed outer ear',vs,fs);recalc(ear);parts.append(ear)
sel(*parts);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);bpy.ops.object.join()
body=bpy.context.object;body.name='Tuxedo continuous sculpt';bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
body.data.remesh_voxel_size=.009;bpy.ops.object.voxel_remesh()
sm=body.modifiers.new('Unify anatomy','SMOOTH');sm.factor=.70;sm.iterations=26;apply(body,sm)
for s in [-1,1]:
    # Cut ear cups tapering to the apex, leaving a thin lip. Angled forward.
    specs=[(s*.224,-.699,1.680,(.081,.081,.131),(0,s*.13,0))]
    for x,y,z,r,rot in specs:
        cutter=ell('ear shell interior',(x,y,z),r,rot);sel(cutter);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        m=body.modifiers.new('Carved cartilage','BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=cutter;apply(body,m);bpy.data.objects.remove(cutter,do_unlink=True)
sel(body);body.data.remesh_voxel_size=.0075;bpy.ops.object.voxel_remesh()
sm=body.modifiers.new('Smooth cartilage','SMOOTH');sm.factor=.5;sm.iterations=5;apply(body,sm)
dec=body.modifiers.new('Mobile sculpt density','DECIMATE');dec.ratio=.38;apply(body,dec)
for p in body.data.polygons:p.use_smooth=True
# Record anatomy surface depths before carving the almond eye openings.
bvh=BVHTree.FromPolygons([v.co.copy() for v in body.data.vertices],[p.vertices[:] for p in body.data.polygons])
eyes=[]
for s in [-1,1]:
    C=Vector((s*.136,-.864,1.420));N=Vector((s*.15,-.989,.035)).normalized();U=Vector((.989,s*.15,0)).normalized();V=U.cross(N).normalized()
    if V.z<0:V=-V
    n=80
    def outline(a):
        x=.076*cos(a)
        z=(.053 if sin(a)>0 else .047)*sin(a)*(0.84+.16*abs(sin(a)))+s*.003*cos(a)
        return x,z
    def depth(x,z):
        p=C+U*x+V*z
        hit,_,_,_=bvh.ray_cast(p+N*.35,-N, .65)
        return (hit-p).dot(N) if hit is not None else 0.0
    border=[(outline(i*2*pi/n),depth(*outline(i*2*pi/n))) for i in range(n)]
    # Closed cutout follows exact eye boundary, actual socket recessed into skull.
    v=[];f=[]
    for j,t in enumerate((.12,-.080)):
        for (x,z),d in border:v.append(C+U*x+V*z+N*(d+t))
        if j:
            for k in range(n):f.append((k,(k+1)%n,n+(k+1)%n,n+k))
    f += [tuple(reversed(range(n))),tuple(range(n,2*n))]
    cutter=mesh('Almond socket cutter',v,f);recalc(cutter)
    mo=body.modifiers.new('Almond socket','BOOLEAN');mo.operation='DIFFERENCE';mo.solver='EXACT';mo.object=cutter;apply(body,mo);bpy.data.objects.remove(cutter,do_unlink=True)
    eyes.append((s,C,N,U,V,border,depth))
# Fur palette: charcoal rather than pure black; diffuse painted transitions and short micro-fur.
white=(.90,.872,.802);black=(.009,.013,.017)
def coat(p):
    x,y,z=p; a=abs(x);w=noise.noise_vector(Vector((x*28,y*28,z*27)))[0]
    # Thin natural blaze widens toward nose and cream muzzle. Large bib wraps chest.
    front=1-smooth(-.69,-.54,y)
    blaze=(1-smooth(.023,.073,a+.008*sin(z*34)+.008*w))*smooth(1.32,1.48,z)*front
    muzzle=max(patch(p,(0,-.948,1.27),(.218,.19,.135)),patch(p,(0,-.873,1.225),(.217,.23,.10)))
    bib=patch(p,(0,-.59,1.015),(.246,.355,.365));bib=max(bib,patch(p,(0,-.454,.83),(.146,.24,.29))*.95)
    feet=1-smooth(.085,.137,z+.014*w)
    amount=max(blaze,muzzle,bib,feet)
    c=mix(black,white,amount)
    # Dark thin ears, softly translucent-looking interior with burgundy hue, not pink plastic.
    if z>1.59:
        interior=patch(p,((.232 if x>0 else -.232),-.655,1.718),(.094,.10,.157))*smooth(1.59,1.66,z)
        c=mix(c,(.26,.107,.093),interior*.9)
    broad=noise.noise_vector(Vector((x*6,y*6,z*5)))[2]
    fine=noise.noise_vector(Vector((x*85,y*85,z*32)))[0]
    return tuple(max(0,min(1,c0*(1+w*.047+broad*.14+fine*.045))) for c0 in c)
fur=mat('tuxedo short fur painted',(1,1,1),.91,True)
pr=fur.node_tree.nodes.get('Principled BSDF');pr.inputs['Sheen Weight'].default_value=.14;pr.inputs['Sheen Roughness'].default_value=.75;pr.inputs['Specular IOR Level'].default_value=.18
rng=np.random.default_rng(29);n=256;raw=rng.random((n,n));fx=np.fft.fftfreq(n)[None,:];fy=np.fft.fftfreq(n)[:,None]
h=np.fft.ifft2(np.fft.fft2(raw)*np.exp(-((fx/.27)**2+(fy/.075)**2))).real;h=(h-h.mean())/(h.std()+1e-8)
dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.095;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*.07
nor=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1);nor/=np.linalg.norm(nor,axis=-1,keepdims=True)
rgba=np.concatenate((nor*.5+.5,np.ones((n,n,1))),axis=-1).astype(np.float32)
im=bpy.data.images.new('V06 short coat normal',width=n,height=n,alpha=False);im.colorspace_settings.name='Non-Color';im.pixels.foreach_set(rgba.ravel());im.pack()
tex=fur.node_tree.nodes.new('ShaderNodeTexImage');tex.image=im;norm=fur.node_tree.nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.40;fur.node_tree.links.new(tex.outputs['Color'],norm.inputs['Color']);fur.node_tree.links.new(norm.outputs['Normal'],pr.inputs['Normal'])
body.data.materials.append(fur);colorize(body,coat)
sel(body);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.012);bpy.ops.object.mode_set(mode='OBJECT')
for loop in body.data.uv_layers.active.data:loop.uv*=8.0
# Geometry over the socket is an inset iris/cornea with a soft upper lid rim that conforms to the skull.
extras=[]
eye_mat=mat('tuxedo iris painted globe',(1,1,1),.24,True);p=eye_mat.node_tree.nodes.get('Principled BSDF');p.inputs['Specular IOR Level'].default_value=.38
lid_mat=mat('tuxedo fur eyelid',(1,1,1),.91,True)
for s,C,N,U,V,border,depth in eyes:
    lr='L' if s>0 else 'R';n=len(border);mean=sum(d for _,d in border)/n
    v=[C+N*(mean+.014)];f=[];rings=22
    for j in range(1,rings+1):
        rr=j/rings
        for (x,z),d in border:
            # Slightly bulged cornea is behind the rim. Natural asymmetrical almond, not a globe on the face.
            v.append(C+U*(x*rr*1.065)+V*(z*rr*1.065)+N*(mean*(1-rr)+depth(x*1.065,z*1.065)*rr+.013*(1-rr*rr)+.005))
    for k in range(n):f.append((0,1+k,1+(k+1)%n))
    for j in range(rings-1):
        a=1+j*n;b=a+n
        for k in range(n):f.append((a+k,b+k,b+(k+1)%n,a+(k+1)%n))
    eye=mesh('Eye.'+lr,v,f,eye_mat);recalc(eye)
    def iris(p):
        q=p-C;x=q.x;z=q.z;rad=sqrt((x/.062)**2+(z/.056)**2);a=math.atan2(z,x)
        col=mix((.17,.32,.10),(.44,.53,.18),smooth(.05,.75,rad))
        shade=.89+.085*sin(a*49+rad*8)+.05*sin(a*79-rad*10)
        col=tuple(c*shade for c in col)
        col=mix(col,(.063,.091,.035),smooth(.83,1.03,rad))
        col=mix(col,(.007,.011,.013),1-smooth(.85,1.03,sqrt((x/.019)**2+((z-.003)/.044)**2)))
        # upper lid casts a subtler shade, lower rim remains warm.
        return tuple(c*(1-.22*smooth(.020,.040,z)) for c in col)
    colorize(eye,iris);extras.append((eye,'eye.'+lr))
    # Lid wraps the orbital rim; outer band merges into painted fur. Sculpted inner lip.
    for half in [0,1]:
        start=0 if half==0 else n//2;end=n//2 if half==0 else n
        v=[];f=[];steps=end-start+1
        for j,r in enumerate((1.01,1.03,1.07,1.13)):
            for k in range(start,end+1):
                (x,z),d=border[k%n];x*=r;z*=r
                h=depth(x,z);offset=[-.012,-.009,-.008,-.009][j]
                v.append(C+U*x+V*z+N*(h+offset))
            if j:
                for k in range(steps-1):a=(j-1)*steps+k;b=a+steps;f.append((a,a+1,b+1,b))
        lid=mesh(('Upper' if half==0 else 'Lower')+' lid.'+lr,v,f,lid_mat);recalc(lid)
        def lidcolor(p):
            return mix(coat(p),(.017,.015,.014),.12)
        colorize(lid,lidcolor);extras.append((lid,('lid.upper.' if half==0 else 'lid.lower.')+lr))
# Nose, soft mouth contour & thin whiskers.
nosemat=mat('Tuxedo muted rose nose',(.30,.115,.095),.74)
nose=mesh('nose leather',[(-.049,-1.027,1.351),(-.028,-1.047,1.361),(.027,-1.047,1.361),(.049,-1.027,1.351),(.029,-1.050,1.326),(0,-1.061,1.315),(-.029,-1.050,1.326),(0,-1.063,1.343)],[(0,1,7),(1,2,7),(2,3,7),(3,4,7),(4,5,7),(5,6,7),(6,0,7)],nosemat)
mo=nose.modifiers.new('Leather volume','SOLIDIFY');mo.thickness=.012;apply(nose,mo);mo=nose.modifiers.new('Soft nose edge','BEVEL');mo.width=.008;mo.segments=4;apply(nose,mo);extras.append((nose,'head'))
mouth=mat('Muzzle subtle contour',(.105,.055,.046),.95);whisk=mat('Warm pale whiskers',(.75,.74,.66),.91)
extras.append((curved('Philtrum',[(0,-1.060,1.315),(0,-1.047,1.296),(0,-1.039,1.281)],[.0019,.0019,.0012],mouth,8),'head'))
for s in [-1,1]:
    extras.append((curved('Friendly relaxed mouth',[(0,-1.039,1.281),(s*.042,-1.035,1.268),(s*.083,-1.020,1.263),(s*.116,-.991,1.276)],[.0018,.0018,.0015,.0006],mouth,8),'head'))
    for j in range(4):
        z=1.304-j*.017
        ps=[(s*.100,-1.028,z),(s*.195,-1.025,z+.008),(s*.297,-.981,z+.020*(1.5-j)),(s*.39,-.909,z+.046*(1.5-j))]
        extras.append((curved('Tapered muzzle whisker',ps,[.0014,.0011,.0007,.0003],whisk,6),'head'))
    for j in range(2):
        extras.append((curved('Sparse brow whisker',[(s*.135,-.91,1.52),(s*.183,-.879,1.57),(s*.238,-.814,1.634+j*.021)],[.0009,.0006,.0003],whisk,6),'head'))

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
    bone('ear.'+lr,(s*.19,-.625,1.56),(s*.26,-.575,1.89),'head')
    for prefix,parent in [('fore','chest'),('hind','pelvis')]:
        p=limbs[prefix+'.'+lr]
        for j,label in enumerate(['upper','lower','paw']):parent=bone(prefix+'.'+lr+'.'+label,p[j],p[j+1],parent)
par='pelvis';tn=[]
for j in range(6):
    par=bone('tail.%02d'%j,tail[j],tail[j+1],par);tn.append(par)
for s,C,N,U,V,_,_ in eyes:
    lr='L' if s>0 else 'R'
    bone('eye.'+lr,C,C+N*.07,'head')
    bone('lid.upper.'+lr,C+V*.025,C+V*.025+N*.052,'head')
    bone('lid.lower.'+lr,C-V*.025,C-V*.025+N*.052,'head')
bone('jaw',(0,-.78,1.28),(0,-.96,1.23),'head')
bpy.ops.object.mode_set(mode='OBJECT')
def dist(p,n):
    a,b=spec[n];d=b-a;return (p-a-d*max(0,min(1,(p-a).dot(d)/d.length_squared))).length
def pair(p,names,power=3):
    closest=sorted(names,key=lambda n:dist(p,n))[:2];w={n:1/max(.023,dist(p,n))**power for n in closest};total=sum(w.values());return {k:v/total for k,v in w.items()}
def blend(a,b,t):
    return {k:a.get(k,0)*(1-t)+b.get(k,0)*t for k in a.keys()|b.keys()}
def weights(p):
    x,y,z=p;lr='L' if x>0 else 'R'
    if y>.69 and min(dist(p,n) for n in tn)<.15:
        return blend({'pelvis':1},pair(p,tn),smooth(.65,.87,y))
    if z>1.52 and y<-.40:
        e=smooth(1.56,1.73,z)*smooth(.12,.21,abs(x));return {'head':1-e,'ear.'+lr:e}
    if y<-.65 and z>1.16:
        return {'head':smooth(1.16,1.25,z),'neck':1-smooth(1.16,1.25,z)}
    if z>.98 and y<-.35:
        h=smooth(1.12,1.31,z);return blend(pair(p,['neck','chest']),{'head':1},h)
    base=pair(p,['pelvis','spine','chest'])
    if z<.88 and abs(x)>.055:
        pref='fore' if y<-.09 else 'hind';ns=[pref+'.'+lr+'.'+n for n in ('upper','lower','paw')]
        w=(1-smooth(.54,.86,z))*smooth(.055,.12,abs(x))
        return blend(base,pair(p,ns),w)
    return base
groups={n:body.vertex_groups.new(name=n) for n in spec}
for v in body.data.vertices:
    w=weights(v.co);w=dict(sorted(w.items(),key=lambda i:-i[1])[:4]);w={n:a for n,a in w.items() if a>1e-6};den=sum(w.values())
    for n,a in w.items():groups[n].add([v.index],a/den,'REPLACE')
# Attach accessory geometry with named bones, combine into one skinned mesh.
for o,n in extras:
    o.vertex_groups.new(name=n).add(list(range(len(o.data.vertices))),1,'REPLACE')
    if o.data.color_attributes.get('Coat') is None:colorize(o,lambda p:(1,1,1))
sel(body,*[o for o,n in extras]);bpy.ops.object.join();body=bpy.context.object;body.name='Tuxedo_v06_skin'
body.parent=rig;mod=body.modifiers.new('Deform with weighted skeleton','ARMATURE');mod.object=rig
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
print('V06_MESH',len(body.data.vertices),len(body.data.polygons),'BONES',len(arm.bones),flush=True)

# Studio lookdev: no town assets obscure the silhouette. Warm key, cool fill and subtle rim.
def light(name,loc,energy,color,size,target=(0,0,.95)):
    data=bpy.data.lights.new(name,'AREA');data.energy=energy;data.color=color;data.shape='DISK';data.size=size
    ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob);ob.location=loc;ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
light('Warm window key',(-3,-4,5),480,(1,.83,.65),3.7)
light('Cool sky fill',(3,-3,2.7),250,(.70,.82,1),3)
light('Soft sunset rim',(2,3,4),540,(1,.77,.49),2.8)
world=bpy.data.worlds.new('Studio ambient');world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.37,.42,.49,1);world.node_tree.nodes['Background'].inputs[1].default_value=.30;scene.world=world
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.012));floor=bpy.context.object;floor.name='Warm limestone studio';floor.data.materials.append(mat('Studio sand',(.31,.262,.205),.94))
data=bpy.data.cameras.new('Lookdev camera');cam=bpy.data.objects.new('Lookdev camera',data);bpy.context.collection.objects.link(cam);scene.camera=cam;data.type='ORTHO'
scene.render.engine='CYCLES';scene.cycles.samples=22;scene.cycles.use_denoising=False
scene.render.resolution_x=720;scene.render.resolution_y=850;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
def camera(pos,target,scale):
    cam.location=pos;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.ortho_scale=scale
camera((3,-5,2.3),(0,-.12,.91),2.55)
bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=str(ART/'tuxedo_rigged.blend'),compress=True)
for name,pos,target,scale in [
    ('face',(0,-5,1.5),(0,-.72,1.48),1.05),
    ('front',(0,-6,1.72),(0,-.04,.94),2.36),
    ('three-quarter',(3.5,-5,2.0),(.12,.12,.93),2.95),
    ('side',(6,-.06,1.65),(0,.12,.92),3.15)]:
    camera(pos,target,scale);scene.render.filepath=str(DOC/(name+'.png'))
    bpy.ops.render.render(write_still=True)
