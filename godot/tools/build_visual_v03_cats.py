"""Sculpt-like original cats for the visual preview, using voxel fusion and painted vertex coats."""
import bpy, math, random
from mathutils import Vector, noise
from pathlib import Path
from math import sin, cos, pi, exp, sqrt
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/visual_v03'; ART=ROOT.parent/'art_source/visual_v03'; REVIEW=ROOT.parent/'docs/visual_v03'
for p in (OUT,ART,REVIEW):p.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(ROOT.parent/'art_source/visual_v02/harbor_source.blend'))
# Remove the earlier cats, keeping the original authored harbor and its lighting.
for o in list(bpy.data.objects):
    if o.name.startswith('Cat_'):
        for ch in list(o.children_recursive):bpy.data.objects.remove(ch,do_unlink=True)
        bpy.data.objects.remove(o,do_unlink=True)
def mat(name,color,rough=.75,vertex=False):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough
    if vertex:
        a=m.node_tree.nodes.new('ShaderNodeVertexColor');a.layer_name='Coat';m.node_tree.links.new(a.outputs['Color'],p.inputs['Base Color'])
    return m
def mesh(name,v,f,m=None):
    me=bpy.data.meshes.new(name);me.from_pydata(v,[],f);me.update()
    o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o)
    if m:me.materials.append(m)
    for p in me.polygons:p.use_smooth=True
    return o
def ell(name,loc,scale,rotation=(0,0,0),m=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=loc);o=bpy.context.object;o.name=name
    o.scale=scale;o.rotation_euler=rotation
    if m:o.data.materials.append(m)
    for p in o.data.polygons:p.use_smooth=True
    return o
def select(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
def apply(obj,mod):
    select([obj]);bpy.ops.object.modifier_apply(modifier=mod.name)
def tube(name,pts,radii,m=None,steps=12):
    verts=[];faces=[]
    for i,p in enumerate(pts):
        p=Vector(p);axis=Vector(pts[min(i+1,len(pts)-1)])-Vector(pts[max(0,i-1)])
        axis.normalize()
        ref=Vector((0,1,0)) if abs(axis.dot(Vector((0,1,0))))<.9 else Vector((1,0,0))
        u=axis.cross(ref).normalized();v=axis.cross(u).normalized()
        for k in range(steps):verts.append(tuple(p+radii[i]*(u*cos(k*2*pi/steps)+v*sin(k*2*pi/steps))))
        if i>0:
            for k in range(steps):a=(i-1)*steps+k;b=(i-1)*steps+(k+1)%steps;c=i*steps+(k+1)%steps;d=i*steps+k;faces.append((a,b,c,d))
    faces+=[tuple(reversed(range(steps))),tuple(range((len(pts)-1)*steps,len(pts)*steps))]
    return mesh(name,verts,faces,m)
def ear(s):
    # Elliptical cross-section tapers to softly shaped tip, unioned into skull.
    rings=[(.195,-.105,1.165,.145,.086),(.226,-.105,1.245,.124,.081),(.258,-.092,1.351,.080,.052),(.285,-.075,1.435,.031,.022),(.294,-.07,1.461,.007,.007)]
    v=[];f=[];n=20
    for i,(cx,cy,z,rx,ry) in enumerate(rings):
        for k in range(n):
            a=k*2*pi/n;v.append((s*(cx+rx*cos(a)),cy+ry*sin(a),z+.018*cos(a)))
        if i:
            for k in range(n):f.append(((i-1)*n+k,(i-1)*n+(k+1)%n,i*n+(k+1)%n,i*n+k))
    f+=[tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))]
    if s<0:f=[tuple(reversed(x)) for x in f]
    return mesh('sculpt ear',v,f)
def smooth(a,b,x):
    t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def mix(a,b,t):return tuple(x*(1-t)+y*t for x,y in zip(a,b))
def spot(p,center,scale):
    d=sqrt(sum(((p[i]-center[i])/scale[i])**2 for i in range(3)))
    return 1-smooth(.76,1.1,d)
def paint(kind,p,n):
    x,y,z=p;a=abs(x)
    ivory=(.82,.75,.63); cream=(.94,.85,.70); orange=(.62,.23,.045); dark=(.042,.036,.034)
    front=1-smooth(-.12,.08,y)
    muzzle=spot(p,(0,-.353,.928),(.216,.17,.142))
    chin=spot(p,(0,-.27,.846),(.17,.15,.12))
    chest=spot(p,(0,-.206,.54),(.185,.21,.42))
    if kind=='tuxedo':
        col=mix(dark,(.09,.078,.064),smooth(.3,1.45,z)*.4)
        blaze=(1-smooth(.025,.075,a+.018*sin(z*20)))*smooth(.90,1.02,z)*front
        bib=max(muzzle,chin,chest,blaze,1-smooth(.095,.145,z))
        col=mix(col,ivory,bib)
    elif kind=='van':
        col=cream
        cap=spot(p,(.21,-.10,1.25),(.23,.32,.25))
        cap=max(cap,spot(p,(-.22,-.10,1.26),(.21,.30,.24)))
        patch=spot(p,(.26,.24,.42),(.18,.31,.25))
        tail=smooth(.40,.52,a)*smooth(.15,.21,y)
        col=mix(col,(.65,.27,.065),max(cap,patch,tail))
    else:
        col=mix(orange,(.82,.43,.11),smooth(.25,1.4,z)*.38)
        # Painted tabby stripes wrap the body; no floating stripe meshes.
        body_pattern=(1-smooth(.18,.47,abs(sin((y*13+z*14+a*7)+sin(z*9)*.5))))*smooth(.115,.28,a)*(1-smooth(.73,.87,z))
        brow=(1-smooth(.13,.45,abs(sin(x*36+sin(z*19)*.28))))*smooth(1.10,1.17,z)*(1-smooth(1.31,1.39,z))*front
        cheek=(1-smooth(.15,.43,abs(sin(z*39+a*9))))*smooth(.15,.25,a)*smooth(.83,.93,z)*(1-smooth(1.03,1.13,z))*front
        tail_band=(1-smooth(.15,.48,abs(sin(z*27+y*12))))*smooth(.40,.49,a)
        col=mix(col,(.31,.075,.016),max(body_pattern*.70,brow*.82,cheek*.65,tail_band*.48))
        col=mix(col,ivory,max(muzzle,chin,chest*.72))
    # Warm inner ear fur follows authored outer surface, with dark edge and no disconnected geometry.
    eye_ear=(1-smooth(.055,.082,abs(a-(.245+(z-1.25)*.30))))*smooth(1.205,1.275,z)*(1-smooth(1.40,1.445,z))*(1-smooth(-.08,-.025,y))
    col=mix(col,(.49,.23,.19),eye_ear*.8)
    # Fine controlled fur color variation, kept on mesh vertices for WebGL.
    wav=noise.noise_vector(Vector((x*33,y*33,z*23)))[0]
    broad=noise.noise_vector(Vector((x*6,y*6,z*6)))[1]
    scale=1+wav*.042+broad*.048
    return tuple(max(0,min(1,c*scale)) for c in col)
def eye_shell(name,side,center,rx,rz,bulge,matx,tilt=.16):
    # Convex almond with curved eyelids, tangent plane normal follows cheek.
    c=Vector(center);N=Vector((side*.25,-.966,.04)).normalized();U=Vector((.966,side*.25,0)).normalized();V=N.cross(U).normalized()
    if V.z<0:V=-V
    v=[tuple(c+N*bulge)];f=[];n=40;rings=5
    for r in range(1,rings+1):
        t=r/rings
        for k in range(n):
            ang=2*pi*k/n;xx=rx*cos(ang)*t;zz=rz*(sin(ang)*abs(sin(ang))**.42)*t+tilt*side*xx
            v.append(tuple(c+U*xx+V*zz+N*bulge*(1-t*t)))
    for k in range(n):f.append((0,1+k,1+(k+1)%n))
    for r in range(1,rings):
        a=1+(r-1)*n;b=1+r*n
        for k in range(n):f.append((a+k,b+k,b+(k+1)%n,a+(k+1)%n))
    o=mesh(name,v,f,matx)
    return o,N,U,V,c
def eye(kind,side,iris_col):
    c=(side*.145,-.356,1.073)
    liner=mat(kind+' lid',(.055,.038,.028),.68)
    iris_mat=mat(kind+' iris radial', (1,1,1),.37,True)
    pupil_mat=mat(kind+' pupil',(.007,.012,.008),.3)
    shine=mat(kind+' eye glint',(.99,.97,.9),.25)
    a,N,U,V,C=eye_shell('Almond eyelid',side,c,.115,.088,.036,liner)
    b,*_=eye_shell('Iris field',side,tuple(C+N*.006),.102,.077,.038,iris_mat)
    color=b.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    for vert in b.data.vertices:
        q=vert.co-C;xx=q.dot(U)/.102;zz=q.dot(V)/.077;rad=sqrt(xx*xx+zz*zz);ang=math.atan2(zz,xx)
        base=mix(iris_col,tuple(c*.24 for c in iris_col),smooth(.62,1.02,rad)*.7)
        fleck=.84+.16*sin(ang*28+rad*13)+.10*sin(ang*41)
        color.data[vert.index].color=(*tuple(max(0,min(1,c*fleck)) for c in base),1)
    # Pupils follow the same local tangent and do not protrude like buttons.
    p,*_=eye_shell('Vertical pupil',side,tuple(C+N*.046),.030,.067,.008,pupil_mat,0)
    glint=ell('Eye sparkle',tuple(C+N*.058+U*(-.026)+V*.034),(.018,.012,.020),m=shine)
    glint2=ell('Eye secondary light',tuple(C+N*.057+U*.021-V*.026),(.008,.007,.009),m=shine)
    return [a,b,p,glint,glint2]
def cat(kind,iris,scale):
    old=set(bpy.data.objects)
    parts=[]
    specs=[
      ('pelvis',(0,.165,.38),(.29,.33,.34),(0,0,0)),
      ('belly',(0,.068,.53),(.252,.28,.36),(-.25,0,0)),
      ('chest',(0,-.125,.69),(.211,.225,.302),(-.12,0,0)),
      ('neck',(0,-.10,.82),(.207,.215,.27),(0,0,0)),
      ('skull',(0,-.113,1.067),(.31,.273,.286),(0,0,0)),
      ('jaw',(0,-.139,.935),(.239,.232,.18),(0,0,0)),
      ('muzzle left',(-.084,-.32,.935),(.115,.115,.093),(0,0,0)),
      ('muzzle right',(.084,-.32,.935),(.115,.115,.093),(0,0,0)),
      ('chin',(0,-.287,.872),(.124,.104,.072),(0,0,0)),
    ]
    for side in [-1,1]:
        specs += [('haunch',(side*.215,.153,.265),(.165,.245,.235),(-.25,0,0)),
                  ('rear foot',(side*.245,-.012,.080),(.116,.166,.079),(0,0,0)),
                  ('shoulder',(side*.137,-.13,.53),(.11,.135,.255),(-.18,side*.08,0)),
                  ('front leg',(side*.141,-.21,.29),(.088,.094,.232),(-.15,0,0)),
                  ('front paw',(side*.145,-.263,.083),(.107,.147,.081),(0,0,0))]
    for name,loc,sc,rot in specs:parts.append(ell(name,loc,sc,rot))
    parts.extend([ear(-1),ear(1)])
    pts=[(.12,.34,.22),(.25,.43,.18),(.40,.46,.17),(.52,.40,.22),(.60,.28,.32),(.62,.15,.44),(.57,.08,.54),(.50,.045,.583),(.45,.032,.586),(.424,.03,.578)]
    parts.append(tube('tail continuous',pts,[.112,.108,.102,.094,.085,.074,.062,.049,.029,.012],steps=16))
    select(parts)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bpy.ops.object.join();body=bpy.context.object;body.name=kind+'_sculpt'
    # Use world-origin local coordinates for deterministic coat painting.
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR');body.data.remesh_voxel_size=.016
    bpy.ops.object.voxel_remesh()
    mod=body.modifiers.new('Organic smoothing','SMOOTH');mod.factor=.65;mod.iterations=6;apply(body,mod)
    mod=body.modifiers.new('Mobile sculpt budget','DECIMATE');mod.ratio=.47;apply(body,mod)
    for p in body.data.polygons:p.use_smooth=True
    fur=mat(kind+' vertex painted fur',(1,1,1),.88,True)
    body.data.materials.clear();body.data.materials.append(fur)
    col=body.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    for v in body.data.vertices:col.data[v.index].color=(*paint(kind,v.co,v.normal),1)
    extras=[]
    for side in [-1,1]:extras.extend(eye(kind,side,iris))
    pink=mat(kind+' nose leather',(.38,.14,.12),.59)
    # Soft upside-down triangular nose, small bridge, and philtrum.
    nose=mesh('Nose leather',[(-.052,-.423,.968),(.052,-.423,.968),(.034,-.438,.938),(0,-.445,.923),(-.034,-.438,.938),(0,-.448,.966)],[(0,1,5),(1,2,5),(2,3,5),(3,4,5),(4,0,5)],pink)
    mod=nose.modifiers.new('nose bevel','SOLIDIFY');mod.thickness=.012;apply(nose,mod)
    mouthmat=mat(kind+' mouth',(.10,.045,.036),.9)
    whisk=mat(kind+' whiskers',(.64,.57,.44),.9)
    extras.extend([nose,tube('Philtrum',[(0,-.435,.924),(0,-.43,.894)], [.006,.004],mouthmat,6)])
    for side in [-1,1]:
        extras.append(tube('Mouth curve',[(0,-.43,.895),(side*.048,-.426,.887),(side*.093,-.411,.894)],[.005,.0045,.002],mouthmat,7))
        for k in range(3):
            z=.941-k*.025
            extras.append(tube('Whisker',[(side*.107,-.42,z),(side*.206,-.43,z+.011),(side*.304,-.415,z+.026*(1-k)),(side*.37,-.39,z+.036*(1-k))],[.004,.0032,.0025,.0012],whisk,6))
        # Separate toe grooves only as subtle short marks, not segmented paws.
        grooves=mat(kind+' toe line',(.32,.23,.16) if kind!='tuxedo' else (.28,.26,.23),.94)
        for xx in [side*.145-.036,side*.145+.036]:
            extras.append(tube('Paw fold',[(xx,-.39,.086),(xx,-.39,.105),(xx,-.382,.121)],[.0025,.003,.001],grooves,5))
    new=[o for o in bpy.data.objects if o not in old and o.type=='MESH']
    for o in new:
        # Ensure all vertex-color layers exist with white fallback when joining.
        if o.data.color_attributes.get('Coat') is None:
            ca=o.data.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
            for item in ca.data:item.color=(1,1,1,1)
    select([body]+[x for x in new if x!=body]);bpy.ops.object.join();o=bpy.context.object;o.name=kind+'_cat_v03'
    o.scale=(scale,)*3;select([o]);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(kind+'.glb')),use_selection=True,export_format='GLB',export_apply=True,export_vertex_color='ACTIVE')
    print('CAT_RESULT',kind,len(o.data.vertices),len(o.data.polygons),flush=True)
    return o
for kind,x,y,scale,iris,rot in [
 ('van',-1.65,-1.8,.98,(.43,.65,.12),-.08),
 ('tuxedo',0,-2,1.12,(.52,.68,.12),.03),
 ('ginger',1.65,-1.75,.96,(.18,.50,.33),.12)]:
    o=cat(kind,iris,scale);o.location=(x,y,.08);o.rotation_euler.z=rot
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=48;scene.cycles.use_denoising=False
cam=scene.camera;cam.data.ortho_scale=6.5;cam.location=(3.5,-11,3.8);cam.rotation_euler=(Vector((0,-1.8,1.0))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=1200;scene.render.resolution_y=800;scene.render.resolution_percentage=100
# Softer golden sun and broader fill, still using the same diorama.
for o in scene.objects:
    if o.type=='LIGHT' and o.data.type=='SUN':o.data.energy=2.45;o.data.angle=.23;o.data.color=(1,.86,.68)
    if o.type=='LIGHT' and o.data.type=='AREA':o.data.energy=1100;o.data.shape='DISK';o.data.size=9
scene.render.filepath=str(REVIEW/'cats-review.png')
bpy.ops.wm.save_as_mainfile(filepath=str(ART/'cat_sculpt_review.blend'))
bpy.ops.render.render(write_still=True)
