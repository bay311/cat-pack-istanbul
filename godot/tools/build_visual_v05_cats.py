"""Original seated cat sculpts with carved eye sockets, cupped ears, painted fur, and layered eyes.
Run with Blender 4.3+: blender -b --python godot/tools/build_visual_v05_cats.py
"""
import bpy, math, os
import numpy as np
from pathlib import Path
from mathutils import Vector, noise
from math import sin, cos, pi, sqrt
ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT/'assets/visual_v05'
ART = ROOT.parent/'art_source/visual_v05'
DOC = ROOT.parent/'docs/visual_v05'
for p in (OUT,ART,DOC): p.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT.parent/'art_source/visual_v03/harbor_v03_source.blend'))
for o in list(bpy.data.objects):
    if '_cat_v03' in o.name or o.name.startswith('Cat_'):
        bpy.data.objects.remove(o,do_unlink=True)

def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
def apply(o,m):
    select([o]); bpy.ops.object.modifier_apply(modifier=m.name)
def mesh(name,v,f,material=None):
    me=bpy.data.meshes.new(name); me.from_pydata(v,[],f); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    if material: me.materials.append(material)
    for p in me.polygons: p.use_smooth=True
    return o
def ell(name,p,s,rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=24,location=p)
    o=bpy.context.object; o.name=name; o.scale=s; o.rotation_euler=rot
    for q in o.data.polygons:q.use_smooth=True
    return o
def tube(name,pts,rs,material=None,n=12):
    v=[]; f=[]
    for i,p in enumerate(pts):
        p=Vector(p); a=Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)])
        a.normalize(); ref=Vector((0,1,0)) if abs(a.y)<.88 else Vector((1,0,0))
        u=a.cross(ref).normalized(); w=a.cross(u).normalized()
        for k in range(n):v.append(p+(u*cos(k*2*pi/n)+w*sin(k*2*pi/n))*rs[i])
        if i:
            for k in range(n):f.append(((i-1)*n+k,(i-1)*n+(k+1)%n,i*n+(k+1)%n,i*n+k))
    f += [tuple(reversed(range(n))),tuple(range((len(pts)-1)*n,len(pts)*n))]
    return mesh(name,v,f,material)
def curve_tail(pts,rs):
    ps=[Vector(p) for p in pts]; result=[]; radii=[]
    for i in range(len(pts)-1):
        a,b,c,d=ps[max(0,i-1)],ps[i],ps[i+1],ps[min(i+2,len(ps)-1)]
        for j in range(12):
            t=j/12
            result.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
            radii.append(rs[i]*(1-t)+rs[i+1]*t)
    return result+[ps[-1]],radii+[rs[-1]]
def material(name,col,rough=.8,paint=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.diffuse_color=(*col,1)
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*col,1);p.inputs['Roughness'].default_value=rough
    if paint:
        attr=m.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='Coat';m.node_tree.links.new(attr.outputs['Color'],p.inputs['Base Color'])
    return m
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def mix(a,b,t):return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def patch(p,c,s):
    return 1-smooth(.77,1.04,sqrt(sum(((p[i]-c[i])/s[i])**2 for i in range(3))))
# Small repeating tangent normal microstructure (not particles, so usable in GL Compatibility).
rng=np.random.default_rng(51); n=256
noise0=rng.random((n,n)); fft=np.fft.fft2(noise0); fx=np.fft.fftfreq(n)[None,:];fy=np.fft.fftfreq(n)[:,None]
h=np.fft.ifft2(fft*np.exp(-((fx/.33)**2+(fy/.054)**2))).real
h=(h-h.mean())/(h.std()+1e-8)
dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*.078;dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*.055
normal=np.stack((-dx,-dy,np.ones_like(dx)),axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
rgba=np.concatenate((normal*.5+.5,np.ones((n,n,1))),axis=-1).astype(np.float32)
img=bpy.data.images.new('Short coat micro normal',width=n,height=n,alpha=False)
img.colorspace_settings.name='Non-Color';img.pixels.foreach_set(rgba.ravel());img.pack()
def coat_mat(kind):
    m=material(kind+' short fur painted',(1,1,1),.94,True)
    nodes=m.node_tree.nodes;p=nodes.get('Principled BSDF')
    # Broad grazing-light response, plus a fine baked micro normal.
    p.inputs['Sheen Weight'].default_value=.24;p.inputs['Sheen Roughness'].default_value=.8
    tex=nodes.new('ShaderNodeTexImage');tex.image=img
    norm=nodes.new('ShaderNodeNormalMap');norm.inputs['Strength'].default_value=.5
    m.node_tree.links.new(tex.outputs['Color'],norm.inputs['Color']);m.node_tree.links.new(norm.outputs['Normal'],p.inputs['Normal'])
    return m
def ear_outer(s):
    # Smooth rounded outer triangular ear. The inner bowl is cut after fusion.
    rings=[(.202,-.084,1.245,.155,.105),(.233,-.085,1.320,.133,.090),(.260,-.084,1.402,.093,.069),(.284,-.071,1.493,.055,.043),(.290,-.062,1.535,.025,.023),(.288,-.059,1.550,.007,.007)]
    v=[];f=[];n=24
    for i,(x,y,z,rx,ry) in enumerate(rings):
        for k in range(n):
            a=k*2*pi/n;v.append((s*(x+rx*cos(a)),y+ry*sin(a),z+.016*cos(a)))
        if i:
            for k in range(n):f.append(((i-1)*n+k,(i-1)*n+(k+1)%n,i*n+(k+1)%n,i*n+k))
    f += [tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
    if s<0:f=[tuple(reversed(x)) for x in f]
    return mesh('Outer ear cartilage',v,f)
def sculpt(kind):
    old=set(bpy.data.objects)
    specs=[
      ('pelvis',(0,.197,.335),(.30,.33,.315),(0,0,0)),
      ('belly',(0,.09,.49),(.263,.295,.345),(-.30,0,0)),
      ('rib cage',(0,-.075,.68),(.246,.245,.35),(-.19,0,0)),
      ('neck',(0,-.115,.87),(.214,.23,.252),(-.13,0,0)),
      ('cranium',(0,-.103,1.157),(.300,.273,.275),(0,0,0)),
      ('back of head',(0,.015,1.165),(.268,.235,.255),(0,0,0)),
      ('jaw',(0,-.161,1.045),(.265,.237,.17),(0,0,0)),
      ('chin',(0,-.283,.977),(.156,.132,.085),(0,0,0)),
      ('nose bridge',(0,-.338,1.114),(.071,.088,.12),(0,0,0)),
    ]
    for side in [-1,1]:
        specs += [
        ('cheek',(side*.205,-.170,1.065),(.125,.187,.145),(0,side*.25,0)),
        ('whisker pad',(side*.076,-.335,1.045),(.126,.119,.087),(0,side*.12,0)),
        ('brow',(side*.137,-.268,1.257),(.131,.095,.072),(0,side*.12,0)),
        ('haunch',(side*.218,.188,.267),(.167,.24,.232),(-.23,0,0)),
        ('rear foot',(side*.233,-.023,.079),(.114,.17,.078),(0,0,0)),
        ('shoulder',(side*.145,-.107,.515),(.123,.147,.24),(-.15,side*.075,0)),
        ('foreleg',(side*.143,-.19,.286),(.088,.097,.229),(-.095,0,0)),
        ('forepaw',(side*.144,-.246,.080),(.114,.143,.080),(0,0,0)),
        # Small connected contour changes for toes and fur at the cheek.
        ('outer toe',(side*.195,-.330,.061),(.042,.052,.058),(0,0,0)),
        ('inner toe',(side*.103,-.335,.061),(.040,.05,.057),(0,0,0)),
        ]
    parts=[ell(*spec) for spec in specs]+[ear_outer(-1),ear_outer(1)]
    if kind=='van': pts=[(.08,.31,.23),(.22,.45,.25),(.43,.49,.38),(.54,.45,.66),(.51,.33,.91),(.38,.24,1.01),(.30,.20,.98)];rs=[.12,.116,.105,.095,.080,.056,.010]
    elif kind=='ginger':pts=[(.08,.32,.20),(.25,.44,.16),(.43,.43,.137),(.61,.33,.15),(.70,.16,.20),(.65,-.027,.21),(.52,-.09,.19)];rs=[.13,.128,.114,.096,.08,.055,.012]
    else:pts=[(.10,.32,.21),(.27,.43,.16),(.47,.39,.14),(.62,.25,.135),(.64,.06,.15),(.54,-.06,.16),(.43,-.08,.15)];rs=[.099,.097,.086,.075,.06,.04,.011]
    p,r=curve_tail(pts,rs);parts.append(tube('Tail sculpt',p,r,n=24))
    select(parts);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);bpy.ops.object.join()
    body=bpy.context.object;body.name=kind+' unified anatomy'
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR');body.data.remesh_voxel_size=.010
    bpy.ops.object.voxel_remesh()
    sm=body.modifiers.new('Body and head continuous blend','SMOOTH');sm.factor=.65;sm.iterations=12;apply(body,sm)
    # Model the eyes and the inside of both ears as actual concavities, not stickers.
    for side in [-1,1]:
        for name,cl,sz,rot in [
            ('socket',(side*.137,-.337,1.184),(.109,.151,.095),(0,side*.12,side*.12)),
            ('ear bowl',(side*.255,-.172,1.403),(.093,.105,.129),(0,side*.26,0)),
        ]:
            cutter=ell(name,cl,sz,rot);select([cutter]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
            mod=body.modifiers.new(name,'BOOLEAN');mod.operation='DIFFERENCE';mod.solver='EXACT';mod.object=cutter;apply(body,mod);bpy.data.objects.remove(cutter,do_unlink=True)
    # Resample to smooth the lip of the cutouts, retain their full concavity.
    select([body]);body.data.remesh_voxel_size=.009;bpy.ops.object.voxel_remesh()
    sm=body.modifiers.new('Soft eye and ear rims','SMOOTH');sm.factor=.55;sm.iterations=4;apply(body,sm)
    dec=body.modifiers.new('Review mesh budget','DECIMATE');dec.ratio=.42;apply(body,dec)
    for p in body.data.polygons:p.use_smooth=True
    body.data.materials.clear();body.data.materials.append(coat_mat(kind))
    # Auto UV only for repeating tangent-fur normal map: painted color stays in 3D.
    select([body]);bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.012);bpy.ops.object.mode_set(mode='OBJECT')
    for loop in body.data.uv_layers.active.data:loop.uv *= 7
    attr=body.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    for v in body.data.vertices:attr.data[v.index].color=(*paint(kind,v.co),1)
    return body,old
def paint(kind,p):
    x,y,z=p; a=abs(x);front=1-smooth(-.13,.04,y)
    white=(.90,.88,.82); orange=(.66,.247,.047); dark=(.021,.028,.039)
    muzzle=patch(p,(0,-.354,1.026),(.224,.173,.146)); chin=patch(p,(0,-.25,.956),(.22,.19,.13))
    bib=patch(p,(0,-.19,.729),(.24,.27,.43)); toes=1-smooth(.10,.147,z)
    # Coat edges use local noise, not rectangular color segments.
    wav=noise.noise_vector(Vector((x*31,y*31,z*14)))[0]
    if kind=='tuxedo':
        blaze=(1-smooth(.026,.078,a+.011*sin(z*24)+wav*.009))*smooth(1.04,1.15,z)*front
        col=mix(dark,(.048,.047,.050),smooth(.6,1.42,z)*.6)
        col=mix(col,white,max(muzzle,chin,bib,blaze,toes))
    elif kind=='van':
        cap=patch(p,(.22,-.065,1.395),(.205,.34,.31))
        sidepatch=patch(p,(-.26,-.07,1.18),(.17,.28,.23))
        hip=patch(p,(.25,.22,.43),(.18,.32,.27))
        tail=smooth(.30,.44,a)*smooth(.11,.25,y)
        band=.57+.43*smooth(.20,.65,abs(sin(z*21+y*9)))
        col=mix(white,orange,max(cap,sidepatch,hip,tail*band))
    else:
        col=mix(orange,(.94,.48,.125),smooth(.33,1.5,z)*.35)
        stripe=(1-smooth(.18,.50,abs(sin(z*22+y*11+a*8+.7*sin(y*12)))))*smooth(.12,.27,a)*(1-smooth(.76,.9,z))
        forehead=(1-smooth(.16,.47,abs(sin(x*36+sin(z*16)*.44))))*smooth(1.20,1.28,z)*(1-smooth(1.43,1.5,z))*front
        cheek=(1-smooth(.19,.48,abs(sin(z*35+a*11))))*smooth(.14,.24,a)*smooth(.96,1.04,z)*(1-smooth(1.15,1.24,z))*front
        col=mix(col,(.31,.082,.018),max(stripe*.65,forehead*.8,cheek*.7))
        col=mix(col,white,max(muzzle,chin,bib*.9))
    # Cupped ear cartilage pink only inside the recessed bowl.
    ear=patch(p,(.254,-.11,1.407),(.092,.105,.128))*smooth(1.29,1.34,z)
    ear=max(ear,patch(p,(-.254,-.11,1.407),(.092,.105,.128))*smooth(1.29,1.34,z))
    col=mix(col,(.49,.205,.18),ear*.92)
    # Shade along the carved socket rim, subtle on white cats, not black eyeliner.
    mask=patch(p,(.137 if x>0 else -.137,-.355,1.182),(.135,.11,.113))
    col=mix(col,tuple(c*.68 for c in col),mask*.42)
    broad=noise.noise_vector(Vector((x*7,y*7,z*7)))[1]
    grain=noise.noise_vector(Vector((x*73,y*73,z*18)))[2]
    return tuple(max(0,min(1,c*(1+wav*.052+broad*.074+grain*.045))) for c in col)
def eyeball(kind,side,eye_color):
    # A single convex globe with iris, limbal ring and pupil painted directly on it.
    C=Vector((side*.137,-.337,1.184));N=Vector((side*.19,-.966,.165)).normalized()
    U=Vector((.98,side*.194,0)).normalized();V=N.cross(U).normalized()
    if V.z<0:V=-V
    # Sphere coordinates across the face; pinching vertical axis co-locates globe to cut socket.
    v=[C+N*.137];f=[];n=72;rings=48
    for j in range(1,rings+1):
        theta=pi*j/(rings+1)
        for k in range(n):
            a=k*2*pi/n
            v.append(C+N*(.137*cos(theta))+U*(.106*sin(theta)*cos(a))+V*(.092*sin(theta)*sin(a)))
    v.append(C-N*.137)
    for k in range(n):f.append((0,1+k,1+(k+1)%n))
    for j in range(rings-1):
        a=1+j*n;b=a+n
        for k in range(n):f.append((a+k,b+k,b+(k+1)%n,a+(k+1)%n))
    for k in range(n):f.append((len(v)-1,1+(rings-1)*n+(k+1)%n,1+(rings-1)*n+k))
    m=material(kind+' iris painted globe',(1,1,1),.24,True);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Specular IOR Level'].default_value=.34
    o=mesh('Convex eye globe',v,f,m);attr=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    for vert in o.data.vertices:
        q=vert.co-C;xx=q.dot(U)/.106;zz=q.dot(V)/.092;r=sqrt(xx*xx+zz*zz);ang=math.atan2(zz,xx);front=q.dot(N)>0
        base=mix(eye_color,tuple(c*.24 for c in eye_color),smooth(.64,.93,r))
        radial=.89+.09*sin(ang*33+11*r)+.07*sin(ang*57-r*7)
        base=tuple(max(0,min(1,c*radial)) for c in base)
        pupil=1-smooth(.87,1.08,sqrt((xx/.29)**2+(zz/.64)**2))
        base=mix(base,(.006,.009,.013),pupil)
        if not front:base=(.03,.035,.035)
        attr.data[vert.index].color=(*base,1)
    return o
def cat(kind,eye_color,shape,scale):
    body,old=sculpt(kind)
    extras=[eyeball(kind,-1,eye_color),eyeball(kind,1,eye_color)]
    nose_mat=material(kind+' rose nose',(.40,.135,.11),.72)
    # Rounded three-lobed nose, low bridge and small nostrils.
    nose=mesh('Soft triangular nose',[(-.048,-.445,1.105),(.048,-.445,1.105),(.031,-.457,1.078),(0,-.469,1.062),(-.031,-.457,1.078),(0,-.470,1.099)],[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)],nose_mat)
    so=nose.modifiers.new('Nose thickness','SOLIDIFY');so.thickness=.009;apply(nose,so)
    bevel=nose.modifiers.new('Soft edge','BEVEL');bevel.width=.006;bevel.segments=3;apply(nose,bevel)
    extras.append(nose)
    mouth=material(kind+' muzzle line',(.088,.039,.033),.94)
    whisk=material(kind+' cream whiskers',(.83,.79,.68),.92)
    extras.append(tube('Philtrum',[(0,-.466,1.061),(0,-.46,1.037),(0,-.451,1.023)],[.004,.004,.0025],mouth,8))
    for side in [-1,1]:
        extras.append(tube('Mouth corner',[(0,-.451,1.024),(side*.039,-.45,1.011),(side*.082,-.434,1.010),(side*.105,-.413,1.020)],[.0038,.0034,.0028,.001],mouth,8))
        for j in range(5):
            z=1.075-j*.018
            p=[(side*.104,-.442,z),(side*.179,-.445,z+.007),(side*.289,-.428,z+.02*(2-j)),(side*.405,-.368,z+.032*(2-j))]
            extras.append(tube('Curved whisker',p,[.0022,.0018,.0012,.00065],whisk,7))
        for j in range(2):
            extras.append(tube('Brow whisker',[(side*.147,-.346,1.30+j*.015),(side*.18,-.355,1.36+j*.01),(side*.23,-.30,1.42+j*.01)],[.0019,.0013,.0006],whisk,6))
    # Separate eye and coat geometry maintain their distinct material and UV channels.
    for o in extras:
        o.parent=body
    select([body]+extras)
    # Join with white vertex colors on non-painted surfaces, common uv fallback.
    for o in extras:
        if o.data.color_attributes.get('Coat') is None:
            a=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
            for v in a.data:v.color=(1,1,1,1)
        o.parent=None
    bpy.ops.object.join();o=bpy.context.object;o.name=kind+'_cat_v05'
    o.scale=tuple(scale*h for h in shape);select([o]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(kind+'.glb')),use_selection=True,export_format='GLB',export_apply=True,export_vertex_color='ACTIVE')
    print('CAT_V05',kind,len(o.data.vertices),len(o.data.polygons),flush=True)
    return o
for kind,x,y,eye_color,shape,scale,rot in [
    ('van',-1.58,-1.8,(.43,.60,.14),(1.05,1.00,.95),.94,-.15),
    ('tuxedo',0,-2,(.53,.67,.18),(.98,1.02,1.06),1.10,.015),
    ('ginger',1.58,-1.77,(.20,.55,.35),(1.11,1.06,.91),.93,.14)
]:
    o=cat(kind,eye_color,shape,scale);o.location=(x,y,.08);o.rotation_euler.z=rot
    if os.getenv('CAT_REVIEW_ONE')=='1' and kind=='van': pass
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
cam=scene.camera;cam.data.ortho_scale=5.4;cam.location=(1.4,-10.5,3.2);cam.rotation_euler=(Vector((0,-1.8,1.0))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1080;scene.render.resolution_y=720;scene.render.resolution_percentage=100
for o in scene.objects:
    if o.type=='LIGHT' and o.data.type=='SUN':o.data.energy=2.7;o.data.angle=.20;o.data.color=(1,.88,.73)
    if o.type=='LIGHT' and o.data.type=='AREA':o.data.energy=1050;o.data.shape='DISK';o.data.size=8
scene.render.filepath=str(DOC/'cats-review.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'cat_sculpt.blend'),compress=True)
bpy.ops.render.render(write_still=True)
