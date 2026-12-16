"""Saigon scooter. Stations in thousandths of a world unit, forward = -Blender Y."""
from math import cos, sin, tau, copysign
import bmesh
from mathutils import Vector


def sculpt(chassis, mats, delivery, create_mesh_obj):
    bm = bmesh.new()
    keys = []
    for mat, rgb, rough in [
        ('skin', (.76,.34,.155), .68), ('jeans', (.034,.085,.16), .83),
        ('trim', (.014,.019,.029), .58), ('seat', (.075,.043,.038), .67),
        ('alloy', (.48,.55,.61), .33)
    ]:
        shader = mats[mat].node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = (*rgb, 1)
        shader.inputs['Roughness'].default_value = rough

    def face(v, mat):
        if mat not in keys:
            keys.append(mat)
        bm.faces.new(v).material_index = keys.index(mat)

    def sweep(mat, rings):
        prev = None
        for i, coords in enumerate(rings):
            row = [bm.verts.new((x*.001,-y*.001,z*.001)) for x,y,z in coords]
            if prev is None:
                face(row,mat)
            else:
                for j in range(len(row)):
                    face((prev[j-1],prev[j],row[j],row[j-1]),mat)
            prev = row
        face(prev,mat)

    def profile(mat, sections, vertical=False, n=16, power=.8, x=0):
        # Each section specifies station, centre and two radii.
        def curve(v):
            return copysign(abs(v)**power,v)
        ring = [(curve(cos(tau*i/n)),curve(sin(tau*i/n))) for i in range(n)]
        sweep(mat, [[(x+a*w,c+b*r,t) if vertical else (x+a*w,t,c+b*r)
                      for a,b in ring] for t,c,w,r in sections])

    def path(mat, points, n=8):
        # Transport cross sections along each bend without twisting.
        coords = [Vector(p[:3]) for p in points]
        rings = []
        side = Vector((1,0,0))
        for i, p in enumerate(coords):
            tangent = (coords[min(i+1,len(coords)-1)]-coords[max(i-1,0)]).normalized()
            if abs(side.dot(tangent))>.99:
                side = tangent.orthogonal()
            up = tangent.cross(side).normalized()
            side = up.cross(tangent)
            w,r = points[i][3],points[i][-1]
            rings.append([p+side*(w*cos(tau*j/n))+up*(r*sin(tau*j/n)) for j in range(n)])
        sweep(mat,rings)

    # One continuous step-through body. The keel climbs over the front wheel.
    profile('paint',[(-423,389,30,14),(-392,380,89,42),(-327,362,134,66),
        (-230,347,148,80),(-145,316,143,94),(-87,291,126,102),(-51,242,111,77),
        (-22,196,110,39),(7,181,112,27),(114,181,113,27),(150,208,114,47),
        (174,263,116,89),(198,331,119,110),(228,405,122,100),(270,437,114,111),
        (313,437,100,107),(355,422,69,78),(375,415,23,39)])
    profile('trim',[(-71,257,89,32),(-29,209,108,16),(0,204,116,11),(134,204,117,11),
        (163,247,105,37),(203,392,100,102),(240,499,82,49),(266,535,55,24)])
    profile('seat',[(-392,424,50,11),(-361,437,99,22),(-295,445,129,32),
        (-215,441,133,32),(-141,421,121,30),(-69,401,103,23),(-38,393,60,13)])
    profile('taillight',[(-427,381,55,15),(-405,381,95,24),(-374,380,99,12)])
    profile('trim',[(-407,240,55,9),(-390,272,62,28),(-346,329,75,18),(-282,330,68,14)])
    profile('alloy',[(-409,440,62,9),(-391,444,96,9),(-368,443,85,8)])
    # Mudguard with a constant tyre clearance.
    path('paint',[(0,142,213,53,8),(0,172,266,60,17),(0,221,300,66,20),
        (0,283,314,70,19),(0,346,302,64,16),(0,391,273,55,13),(0,424,240,25,5)],12)
    profile('paint',[(484,261,60,34),(539,260,62,41),(568,261,105,60),
        (606,267,121,70),(637,261,101,56),(653,244,47,26)],True)
    profile('trim',[(305,603,99,41),(332,604,82,45),(348,605,66,34)])
    profile('headlight',[(336,605,75,34),(352,605,61,28),(359,605,43,20)])
    profile('glass',[(626,219,76,35),(646,218,67,32),(651,218,44,17)],True)
    profile('trim',[(353,454,59,28),(374,455,45,21),(380,455,23,10)])
    # Transmission case and muffler are on opposite sides.
    profile('trim',[(-336,148,22,23),(-299,147,32,58),(-240,149,32,61),
        (-121,173,35,55),(-71,193,22,36)],x=-73)
    profile('alloy',[(-376,194,22,26),(-351,192,33,37),(-206,153,34,36),
        (-139,151,19,19),(-100,179,13,11)],x=90)
    profile('trim',[(-386,196,17,20),(-364,194,23,25)],x=90)
    for s in (-1,1):
        def line(mat, *points, n=8):
            path(mat,[(s*x,*rest) for x,*rest in points],n)
        line('alloy',(52,280,138,14),(55,280,153,21),(58,246,303,16),(55,229,377,13))
        line('trim',(52,-263,143,18),(63,-182,168,22),(70,-89,224,24))
        line('alloy',(62,-274,152,11),(77,-299,290,15),(78,-304,344,10))
        line('stripe_reflect',(107,-383,392,3),(141,-307,370,7),(151,-225,337,9),(139,-152,300,3))
        line('amber',(94,335,474,6),(85,349,447,14),(65,359,402,6))
        line('trim',(81,248,597,17),(143,227,598,14),(220,199,594,12))
        line('alloy',(126,237,600,5),(168,246,599,4),(207,232,595,4))
        line('trim',(114,245,611,6),(133,252,668,5),(168,251,701,5))
        profile('trim',[(237,711,32,22),(251,711,38,26),(269,710,26,18),(274,709,13,10)],x=s*171,n=12)
        profile('alloy',[(234,711,25,16),(240,711,31,18)],x=s*171,n=12)

        # Denim follows the thigh, kneecap and calf in a single loop flow.
        line('jeans',(46,-146,480,54,51),(74,-89,473,63,57),(109,-28,454,54,55),
             (135,47,447,45,49),(138,77,438,44,46),(138,93,413,42,41),
             (135,88,379,40,38),(126,60,335,39,38),(119,41,289,29,29),
             (118,38,262,30,27),n=12)
        profile('trim',[(1,245,23,20),(15,250,35,27),(44,251,37,32),
            (74,242,35,22),(119,234,36,15),(136,231,24,9)],x=s*117,n=12)
        profile('white',[(1,219,25,5),(21,218,36,6),(107,218,38,6),(136,222,23,5)],x=s*117,n=10)
        line('trim',(79,56,204,10),(152,56,204,10))
        # Shoulder seam to wrist, slightly dropped elbow.
        line('paint',(75,-80,690,46,48),(104,-68,683,46,43),
            (120,-44,654,40,40),(138,0,607,35,36),(145,27,592,35,35),
            (151,58,591,34,34),(162,112,599,30,30),(168,169,600,24,24),n=12)
        line('white',(163,127,600,32),(166,141,600,30))
        line('trim',(167,161,600,25),(170,179,600,22))
        line('skin',(170,175,601,18),(175,192,606,27,20),(180,213,605,26,22),
            (182,225,596,23,16),(182,220,583,19,10),n=10)
        line('skin',(164,187,601,11),(150,203,589,10),(150,212,586,7))

    profile('jeans',[(430,-106,61,47),(467,-109,111,73),(514,-110,98,69)],True)
    profile('paint',[(479,-106,103,77),(504,-112,114,84),(527,-111,110,85),
        (550,-106,104,78),(601,-98,102,79),(655,-85,115,85),(687,-78,120,82),
        (710,-77,103,71),(732,-69,59,54),(738,-67,42,41)],True)
    profile('skin',[(709,-67,43,40),(761,-54,42,43),(797,-45,50,48)],True)
    profile('paint',[(711,-68,64,62),(729,-70,61,59),(746,-70,58,54)],True)
    path('trim',[(0,-29,491,4),(0,-31,550,4),(0,-18,601,4),(0,1,655,4),(0,5,687,4),(0,-4,713,4)])
    # Jaw and cheeks narrow independently below the brow.
    profile('skin',[(752,0,29,31),(761,-3,46,43),(780,-15,64,59),
        (810,-30,80,79),(842,-37,83,87),(881,-42,76,79),(903,-46,50,52)],True)
    profile('skin',[(43,806,11,16),(56,802,10,7),(59,801,5,4)],n=8)
    path('seat',[(-15,43,781,2),(0,45,778,2),(15,43,781,2)],6)
    profile('trim',[(752,-93,42,25),(782,-93,71,45),(825,-86,86,55),(870,-68,87,65)],True)
    for s in (-1,1):
        profile('trim',[(43,821,7,11),(51,821,7,11),(54,821,4,7)],x=s*35,n=10)
        path('trim',[(s*22,50,839,3),(s*37,49,842,4),(s*50,44,838,2)],6)
        path('trim',[(s*82,-31,857,9),(s*77,-18,809,8),(s*61,-7,771,7),(s*30,1,752,7),(0,1,750,6)])
        profile('skin',[(783,-41,8,9),(802,-41,13,15),(817,-42,7,10)],True,x=s*79,n=10)
    # Open helmet, cut high at forehead and low across nape.
    def shell(mat, rows):
        sweep(mat,[[(w*cos(a),-43+r*sin(a),z+pitch*sin(a))
                    for a in [tau*i/24 for i in range(24)]] for z,w,r,pitch in rows])
    shell('trim',[(818,93,100,34),(826,101,106,34),(842,102,108,31)])
    shell('paint',[(831,102,109,33),(861,105,112,25),(892,101,107,15),
                   (924,85,92,8),(946,60,65,4),(957,33,37,1),(960,12,14,0)])
    profile('trim',[(14,860,96,7),(60,862,86,8),(97,857,65,6),(111,853,33,4)])
    path('white',[(0,-153,805,11,3),(0,-155,837,11,3),(0,-150,877,11,3),
         (0,-135,916,11,3),(0,-108,942,11,3),(0,-80,956,11,3),
         (0,-43,961,11,3),(0,-6,958,11,3),(0,22,950,11,3),(0,49,932,11,3),
         (0,64,907,11,3),(0,69,886,11,3),(0,66,865,11,3)])
    if delivery:
        profile('trim',[(462,-323,118,100),(476,-323,147,122),(490,-323,145,117)],True,power=.32)
        profile('paint',[(486,-326,133,106),(505,-326,149,120),(695,-326,153,125),
            (722,-326,154,125),(735,-326,139,113)],True,power=.32)
        for z,mat,h in [(550,'white',19),(686,'trim',8)]:
            profile(mat,[(z-h,-326,154,126),(z+h,-326,155,127)],True,power=.32)
        for s in (-1,1):
            path('trim',[(s*76,-451,493,7),(s*76,-452,703,7),(s*76,-434,735,7),
                  (s*76,-218,735,7),(s*76,-202,708,7),(s*76,-204,495,7)])
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    obj = create_mesh_obj('Coachwork',bm,parent=chassis)
    for key in keys:
        obj.data.materials.append(mats[key])

def wheel(mats):
    """Closed tyre and turned rim, five swept spokes around the X axle."""
    import bpy
    bm = bmesh.new()

    def bridge(a,b,slot):
        for j in range(len(a)):
            bm.faces.new((a[j-1],a[j],b[j],b[j-1])).material_index = slot

    def lathe(section,slot):
        rings = [[bm.verts.new((x*.001,r*.001*cos(tau*i/28),r*.001*sin(tau*i/28)))
                  for i in range(28)] for x,r in section]
        for i,row in enumerate(rings):
            bridge(rings[i-1],row,slot)

    lathe([(-30,95),(-39,110),(-37,130),(-23,142),(0,145),
           (23,142),(37,130),(39,110),(30,95)],0)
    lathe([(-32,97),(-34,89),(-28,84),(28,84),(34,89),(32,97)],1)
    lathe([(-54,9),(-44,24),(-24,29),(24,29),(44,24),(54,9)],1)
    for i in range(5):
        rings=[]
        for r,offset,w,d in [(20,0,.49,21),(52,.13,.17,14),(86,.18,.118,20)]:
            rings.append([bm.verts.new((x*.001,r*.001*cos(a),r*.001*sin(a)))
                          for x,da in [(-d,-w),(d,-w),(d,w),(-d,w)]
                          for a in [tau*i/5+offset+da]])
        bridge(rings[0],rings[1],1)
        bridge(rings[1],rings[2],1)
        for row in rings[::2]:
            bm.faces.new(row).material_index = 1
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    for f in bm.faces:
        f.smooth=True
    mesh=bpy.data.meshes.new('ScooterWheel')
    bm.to_mesh(mesh)
    bm.free()
    for key in ('tire','alloy'):
        mesh.materials.append(mats[key])
    return mesh
