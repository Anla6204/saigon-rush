"""Build with blender -b -t 2 -P tools/blender/build_market.py from the repository root."""
from math import cos, sin, pi
from pathlib import Path
import bpy
from mathutils import Vector as V

bpy.ops.wm.read_factory_settings(use_empty=True)
verts, colors, faces = [], [], []
TAU = pi * 2


def loft(rows, n, paint, point, closed=True):
    """Join contour rings. Coordinates are in game space, Y up and Z facing the player."""
    start = len(verts)
    for j, row in enumerate(rows):
        for i in range(n):
            x, y, z = point(row, TAU*i/n)
            verts.append((x, -z, y))
            colors.append(paint(j, i) if callable(paint) else paint)
            if j:
                a = start + (j-1)*n + i
                b = start + (j-1)*n + (i+1)%n
                faces.append((a, a+n, b+n, b))
    if closed:
        faces.append(tuple(start+i for i in range(n)))
        faces.append(tuple(reversed(range(len(verts)-n, len(verts)))))


def form(paint, rows, n=12):
    # Cross-section: height, centre X/Z, half width/depth.
    loft(rows, n, paint, lambda r,t: (r[1]+r[3]*cos(t), r[0], r[2]+r[4]*sin(t)))


def oval(paint, x,y,z, w,h,d, n=8):
    form(paint, [(y+h*a, x,z,w*b,d*b) for a,b in
                 [(-.94,.32),(-.5,.87),(.12,1),(.69,.73),(.96,.25)]], n)


def stroke(paint, path, n=5):
    rings = []
    for i, (*pt,r) in enumerate(path):
        axis = (V(path[min(i+1,len(path)-1)][:3])-V(path[max(i-1,0)][:3])).normalized()
        u = axis.cross(V((0,0,1))).normalized()
        if not u.length: u = V((1,0,0))
        rings.append((V(pt),r*u,r*u.cross(axis)))
    loft(rings, n, paint, lambda r,t: r[0]+r[1]*cos(t)+r[2]*sin(t))


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    mesh.polygons.foreach_set("use_smooth", [True]*len(faces))
    tint = mesh.color_attributes.new(name="Color",type="BYTE_COLOR",domain="POINT")
    for data, c in zip(tint.data, colors):
        data.color_srgb = (*[int(c[k:k+2],16)/255 for k in (0,2,4)],1)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    # A simplified variant for the side stalls and smaller background figures.
    if name == 'Ixora':
        obj.modifiers.new('Foliage', 'DECIMATE').ratio = .46
    elif name != 'DragonfruitSeller':
        lod = obj.copy()
        lod.name = name + "Far"
        bpy.context.collection.objects.link(lod)
        modifier = lod.modifiers.new("Small screen silhouette", "DECIMATE")
        modifier.ratio = .37
    verts.clear()
    faces.clear()
    colors.clear()


def tray(x, y, z, size, n):
    rim = [(0,.6,'75361b'),(.09,.7,'ac5e2c'),(.29,.88,'de9442'),
           (.39,.92,'934624'),(.43,.99,'f5bd69'),(.53,1,'ffda86'),(.56,.9,'b66c32'),(.44,.86,'71381b')]
    def paint(j, i):
        if j in (1,2,4) and i%2: return 'f4ac53'
        return rim[j][2]
    loft(rim,n,paint,lambda r,t: (x+size*r[1]*cos(t), y+size*r[0], z+size*r[1]*sin(t)*.86))


def leaf(x,y,z,a,size,paint):
    # Almond-shaped leaves with a raised midrib.
    start=len(verts)
    for u,v,h in [(0,0,0),(.43,-.28,.12),(.47,0,.25),(.46,.28,.13),(1,0,.24)]:
        verts.append((x+size*(u*cos(a)-v*sin(a)), -z-size*(u*sin(a)+v*cos(a)), y+size*h))
        colors.append('8ba92d' if v==0 and u<1 else paint)
    for tri in [(0,2,1),(0,3,2),(1,2,4),(2,3,4)]:
        faces.append(tuple(start+i for i in tri))


def produce(kind,x,y,z,a):
    if kind == 'Melons':
        def stripe(j,i):
            if j == 0: return 'efd574'
            return ['186436','8dbd3b','176535'][i%3]
        form(stripe,[(y+h*.103,x,z,.085*r,.11*r) for h,r in
                     [(-.85,.5),(-.46,.91),(.12,1),(.68,.78),(.98,.31)]],15)
    elif kind == 'Mangoes':
        # A tapered, curved beak and a red blush on one shoulder.
        def mango(j,i):
            return ['f9970a','ffbd12','ffcf22','ff9912','bd4812'][j]
        form(mango,[(y+h,x+dx*cos(a),z+dx*sin(a),r,r*.91) for h,dx,r in [
             (-.057,-.052,.009),(-.028,-.019,.053),(.016,0,.068),(.059,.023,.048),(.081,.027,.02)]],8)
    elif kind == 'Dragonfruit':
        form(lambda j,i: ['991b35','f42458','fa3752','c7163e'][j],
             [(y+h,x,z,r,r) for h,r in [(-.06,.03),(-.032,.064),(.027,.06),(.059,.023)]],8)
        for k in range(3):
            t=a+k*TAU/3
            stroke('8ead32',[(x+.046*cos(t),y,z+.046*sin(t),.015),
                  (x+.08*cos(t),y+.058,z+.08*sin(t),.001)],3)
    else:
        oval('ff7805',x,y,z,.068,.066,.071,7)
    leaf(x,y+.066,z,a,.084,'326427')


for kind in ['Melons','Mangoes','Dragonfruit','Oranges']:
    tray(0,.014,0,.239,32)
    count=4 if kind=='Melons' else 6
    for j in range(count):
        a=TAU*j/count+.23
        produce(kind,.132*cos(a),.16,.104*sin(a),a)
    if count == 4:
        produce(kind,0,.24,0,1)
    else:
        for j in range(3):
            a=TAU*j/3
            produce(kind,.073*cos(a),.24,.068*sin(a),a)
    for j in (0,1,4):
        leaf(.12*cos(j),.206,.1*sin(j),j,.137,'386725')
    finish(kind)


# Croton leaves and scarlet ixora clusters in a glazed earthenware pot.
form(lambda j,i:['7d3219','b64c2c','cd6b3d','f5ba6b','9f3a24','6a311c'][j],
     [(y,0,0,r,r) for y,r in [(.008,.106),(.044,.119),(.172,.153),(.193,.169),(.218,.163),(.22,.14)]],14)
for j in range(20):
    a=j*2.4
    reach=.28-.008*j
    height=.065+.016*j
    tone=['126449','208457','73a926','398e32'][j%4]
    def blade(r,t):
        along,wide,h=r
        return (cos(a)*along*reach-sin(a)*wide*cos(t),.199+h*height+.012*sin(t),
                sin(a)*along*reach+cos(a)*wide*cos(t))
    loft([(0,.01,0),(.42,.061,.82),(.78,.056,1),(1,.002,.76)],4,tone,blade)
for j in range(5):
    a=j*TAU/5
    x,z=.129*cos(a),.129*sin(a)
    for i in range(4):
        oval('ec2543' if i%2 else 'ff7630',x+.032*cos(i*1.57),.45+.004*i,z+.032*sin(i*1.57),.037,.021,.039,6)
    oval('ffbc26',x,.474,z,.021,.023,.019,6)
finish('Ixora')

def dragonfruit_seller():
    """West arcade, holding one fruit out towards the road."""
    blouse, skin, hair = '087e79', 'e9965e', '251929'
    for side in (-1, 1):
        x, z = .072*side, .04*side
        form('302744',[(.054,x,z,.055,.055),(.088,x,z,.063,.062),
            (.24,x*.9,z,.056,.067),(.39,x*.84,0,.067,.064),(.46,x*.7,0,.054,.06)])
        oval('ae5630',x,.039,z+.03,.05,.035,.088)
        oval('3c2830',x,.019,z+.03,.056,.014,.098)
        stroke('463441',[(x-.047,.037,z+.058,.012),(x,.069,z+.057,.016),
                         (x+.047,.037,z+.058,.012)])
    form(blouse,[(.338,0,0,.153,.107),(.39,0,0,.148,.11),(.48,0,0,.12,.084),
        (.55,0,.01,.124,.096),(.612,0,.011,.148,.108),(.661,0,0,.155,.082),
        (.69,0,0,.101,.065),(.703,0,0,.061,.05)],16)
    stroke(skin,[(0,.676,0,.054),(0,.768,.009,.052)],10)
    for side in (-1,1):
        stroke('ffc458',[(side*.056,.703,.028,.012),(side*.057,.676,.062,.014),
                          (0,.615,.119,.008)])
    for y,z in [(.57,.115),(.51,.095),(.45,.097),(.392,.11)]:
        oval('ffc55b',0,y,z,.01,.01,.006)
    stroke(blouse,[(-.101,.636,0,.052),(-.15,.62,.01,.055),(-.184,.509,.034,.043),
                   (-.175,.477,.069,.042),(-.133,.474,.149,.036)],10)
    stroke(skin,[(-.135,.474,.142,.031),(-.081,.487,.202,.039),(-.031,.5,.214,.021)],9)
    stroke(blouse,[(.105,.637,0,.052),(.145,.618,.01,.054),(.186,.528,.059,.043),
                   (.188,.527,.102,.041),(.162,.575,.181,.036)],10)
    stroke(skin,[(.164,.571,.18,.03),(.14,.587,.225,.038),(.092,.607,.244,.019)],9)
    produce('Dragonfruit',.123,.659,.233,.3)
    produce('Dragonfruit',-.066,.551,.211,2.3)
    head=len(verts)
    form(skin,[(.727,0,.054,.037,.04),(.747,0,.035,.073,.079),
         (.795,0,.017,.107,.107),(.848,0,.01,.115,.116),(.9,0,.005,.107,.106),
         (.944,0,0,.071,.067)],20)
    form(hair,[(.738,0,-.06,.063,.048),(.794,0,-.054,.114,.071),
        (.862,0,-.038,.128,.099),(.911,0,-.009,.124,.123),
        (.954,0,-.017,.101,.099),(.98,0,-.015,.052,.05)],18)
    oval(hair,-.026,.961,-.124,.079,.071,.073,14)
    for d in [-1,1]:
        stroke(hair,[(-.031,.939,.064,.048),(d*.055,.915,.088,.035),
            (d*.1,.878,.069,.027),(d*.114,.805,.033,.009)],10)
        oval(skin,d*.109,.806,.01,.019,.03,.023)
        oval('ffd05a',d*.117,.779,.02,.011,.016,.011)
        oval('291d2a',d*.048,.828,.119,.011,.016,.007)
        oval('fff6d2',d*.048,.834,.126,.004,.004,.002)
        stroke(hair,[(d*.028,.862,.122,.004),(d*.05,.866,.116,.006),(d*.071,.852,.102,.003)])
        oval('ee7755',d*.067,.797,.101,.021,.01,.005)
    oval(skin,0,.803,.123,.014,.014,.013)
    stroke('9f373a',[(-.028,.784,.12,.003),(0,.776,.121,.006),(.028,.784,.12,.003)])
    for i in range(head,len(verts)):
        x,nz,y=verts[i]
        t=.42
        verts[i]=(x,nz*cos(t)+(y-.816)*sin(t),.816+(y-.816)*cos(t)-nz*sin(t))
    finish('DragonfruitSeller')


dragonfruit_seller()
target=Path.cwd() / 'public/assets/models/market.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_vertex_color='ACTIVE',
    export_all_vertex_colors=True,export_materials='NONE',export_yup=True,export_apply=True)
print(target, target.stat().st_size)
