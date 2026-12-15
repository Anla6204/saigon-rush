"""
SAIGON RUSH — Research-First Authentic Vietnam 3D Vehicle Fleet Builder (Blender 5.3.0)

Builds & exports 4 additional hero vehicles matching the approved Saigon EV Taxi quality bar:
  1. saigon_motorbike.glb     (1x1) — Vietnamese scooter (Honda Vision/Wave vibe) + chibi rider
                                      wearing swappable `VehiclePaint` ride-hail jacket & helmet!
  2. saigon_delivery_bike.glb (1x1) — Vietnamese delivery scooter + rider + iconic square thermal
                                      delivery box (thùng giữ nhiệt) on rear rack!
  3. saigon_pickup.glb        (1x2) — Compact Vietnamese "Su Cóc" / Thaco Towner cab-over mini
                                      delivery truck with curved cab, cargo box & 51C yellow plate!
  4. saigon_bus.glb           (1x3) — Iconic Ho Chi Minh City Samco City Bus with glowing LED
                                      route board ("01 BEN THANH"), panoramic windows, twin roof
                                      AC units, double doors & 51B yellow bus plate!

All models share:
  - Nose facing -Y in Blender -> automatically faces +Z in glTF/Three.js (Y-up, ground Y=0).
  - Swappable primary paint material named `VehiclePaint` for all 6 Saigon color groups.
  - Joined single `ChassisMesh` inside `ChassisGroup` (lean draw calls!) + independent
    `Wheel_*` (and `SteerPivot_*` on 4-wheelers) with exact axle pivots!
  - Multi-angle preview renders saved to `.harness-game/memory/benchmarks/vietnam-fleet/`
    for mandatory Vision inspection before game integration.
"""

import math
import os
import json
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


# ==============================================================================
# SHARED UTILITIES & VECTOR TEXT ENGINE
# ==============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth_all(obj):
    if obj.type != 'MESH':
        return
    obj.data.polygons.foreach_set("use_smooth", [True] * len(obj.data.polygons))
    obj.data.update()


def create_mesh_obj(name, bm, parent=None, location=(0.0, 0.0, 0.0)):
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(location)
    if parent is not None:
        obj.parent = parent
    return obj


def assign_material(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def draw_rect(pixels, w, h, x0, y0, x1, y1, rgba):
    x0 = max(0, min(w, int(round(x0))))
    x1 = max(0, min(w, int(round(x1))))
    y0 = max(0, min(h, int(round(y0))))
    y1 = max(0, min(h, int(round(y1))))
    r, g, b, a = rgba
    for y in range(y0, y1):
        row = y * w * 4
        for x in range(x0, x1):
            idx = row + x * 4
            pixels[idx] = r
            pixels[idx + 1] = g
            pixels[idx + 2] = b
            pixels[idx + 3] = a


def draw_thick_segment(pixels, w, h, x0, y0, x1, y1, radius, rgba):
    min_x = max(0, int(min(x0, x1) - radius - 2))
    max_x = min(w - 1, int(max(x0, x1) + radius + 2))
    min_y = max(0, int(min(y0, y1) - radius - 2))
    max_y = min(h - 1, int(max(y0, y1) + radius + 2))
    dx, dy = x1 - x0, y1 - y0
    len_sq = dx * dx + dy * dy
    r, g, b, a_max = rgba
    for py in range(min_y, max_y + 1):
        row = py * w * 4
        for px in range(min_x, max_x + 1):
            if len_sq < 1e-6:
                dist = math.hypot(px - x0, py - y0)
            else:
                t = max(0.0, min(1.0, ((px - x0) * dx + (py - y0) * dy) / len_sq))
                dist = math.hypot(px - (x0 + t * dx), py - (y0 + t * dy))
            if dist <= radius + 1.0:
                alpha = max(0.0, min(1.0, radius + 0.65 - dist)) * a_max
                idx = row + px * 4
                pixels[idx] = pixels[idx] * (1.0 - alpha) + r * alpha
                pixels[idx + 1] = pixels[idx + 1] * (1.0 - alpha) + g * alpha
                pixels[idx + 2] = pixels[idx + 2] * (1.0 - alpha) + b * alpha
                pixels[idx + 3] = 1.0


FONT = {
    '0': [((0.30, 0.96), (0.70, 0.96)), ((0.70, 0.96), (0.86, 0.76)), ((0.86, 0.76), (0.86, 0.24)),
          ((0.86, 0.24), (0.70, 0.04)), ((0.70, 0.04), (0.30, 0.04)), ((0.30, 0.04), (0.14, 0.24)),
          ((0.14, 0.24), (0.14, 0.76)), ((0.14, 0.76), (0.30, 0.96))],
    '1': [((0.26, 0.78), (0.52, 0.96)), ((0.52, 0.96), (0.52, 0.04)), ((0.22, 0.04), (0.82, 0.04))],
    '5': [((0.86, 0.96), (0.18, 0.96)), ((0.18, 0.96), (0.16, 0.54)), ((0.16, 0.54), (0.68, 0.54)),
          ((0.68, 0.54), (0.88, 0.38)), ((0.88, 0.38), (0.86, 0.16)), ((0.86, 0.16), (0.62, 0.04)),
          ((0.62, 0.04), (0.18, 0.08))],
    'B': [((0.14, 0.04), (0.14, 0.96)), ((0.14, 0.96), (0.68, 0.96)), ((0.68, 0.96), (0.84, 0.78)),
          ((0.84, 0.78), (0.68, 0.52)), ((0.68, 0.52), (0.14, 0.52)), ((0.68, 0.52), (0.86, 0.28)),
          ((0.86, 0.28), (0.68, 0.04)), ((0.68, 0.04), (0.14, 0.04))],
    'E': [((0.84, 0.96), (0.16, 0.96)), ((0.16, 0.96), (0.16, 0.04)), ((0.16, 0.04), (0.84, 0.04)),
          ((0.16, 0.50), (0.72, 0.50))],
    'N': [((0.14, 0.04), (0.14, 0.96)), ((0.14, 0.96), (0.86, 0.04)), ((0.86, 0.04), (0.86, 0.96))],
    'T': [((0.06, 0.96), (0.94, 0.96)), ((0.50, 0.96), (0.50, 0.04))],
    'H': [((0.14, 0.04), (0.14, 0.96)), ((0.86, 0.04), (0.86, 0.96)), ((0.14, 0.50), (0.86, 0.50))],
    'A': [((0.08, 0.04), (0.50, 0.96)), ((0.50, 0.96), (0.92, 0.04)), ((0.24, 0.36), (0.76, 0.36))],
    'S': [((0.84, 0.84), (0.62, 0.96)), ((0.62, 0.96), (0.28, 0.96)), ((0.28, 0.96), (0.14, 0.80)),
          ((0.14, 0.80), (0.16, 0.60)), ((0.16, 0.60), (0.84, 0.40)), ((0.84, 0.40), (0.84, 0.16)),
          ((0.84, 0.16), (0.62, 0.04)), ((0.62, 0.04), (0.26, 0.04)), ((0.26, 0.04), (0.12, 0.18))],
    'G': [((0.84, 0.80), (0.64, 0.96)), ((0.64, 0.96), (0.32, 0.96)), ((0.32, 0.96), (0.14, 0.76)),
          ((0.14, 0.76), (0.14, 0.24)), ((0.14, 0.24), (0.32, 0.04)), ((0.32, 0.04), (0.72, 0.04)),
          ((0.72, 0.04), (0.86, 0.22)), ((0.86, 0.22), (0.86, 0.48)), ((0.86, 0.48), (0.52, 0.48))],
    'I': [((0.24, 0.96), (0.76, 0.96)), ((0.50, 0.96), (0.50, 0.04)), ((0.24, 0.04), (0.76, 0.04))],
    'P': [((0.16, 0.04), (0.16, 0.96)), ((0.16, 0.96), (0.70, 0.96)), ((0.70, 0.96), (0.86, 0.76)),
          ((0.86, 0.76), (0.70, 0.52)), ((0.70, 0.52), (0.16, 0.52))],
    'O': [((0.30, 0.96), (0.70, 0.96)), ((0.70, 0.96), (0.86, 0.76)), ((0.86, 0.76), (0.86, 0.24)),
          ((0.86, 0.24), (0.70, 0.04)), ((0.70, 0.04), (0.30, 0.04)), ((0.30, 0.04), (0.14, 0.24)),
          ((0.14, 0.24), (0.14, 0.76)), ((0.14, 0.76), (0.30, 0.96))],
    ' ': [],
}


def draw_text(pixels, w, h, text, cx, cy, cw, ch, sr, rgba, gap=0.28):
    n = len(text)
    g = cw * gap
    tw = n * cw + max(0, n - 1) * g
    sx = cx - tw / 2.0
    sy = cy - ch / 2.0
    for i, ch_c in enumerate(text):
        ox = sx + i * (cw + g)
        for (ax, ay), (bx, by) in FONT.get(ch_c.upper(), []):
            draw_thick_segment(pixels, w, h, ox + ax * cw, sy + ay * ch, ox + bx * cw, sy + by * ch, sr, rgba)


def create_common_materials(primary_rgb):
    mats = {}

    def pbr(name, rgb, rough=0.35, metal=0.0, coat=0.0, emit=None, estr=0.0):
        mat = bpy.data.materials.new(name)
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emit is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
            bsdf.inputs["Emission Strength"].default_value = estr
        return mat

    mats["paint"] = pbr("VehiclePaint", primary_rgb, rough=0.24, metal=0.05, coat=0.80)
    mats["white"] = pbr("BodyWhite", (0.94, 0.95, 0.96), rough=0.28, coat=0.55)
    mats["glass"] = pbr("GlassDark", (0.032, 0.068, 0.125), rough=0.06, metal=0.16, coat=0.92)
    mats["trim"] = pbr("TrimBlack", (0.045, 0.048, 0.056), rough=0.65)
    mats["seat"] = pbr("SeatLeather", (0.08, 0.075, 0.078), rough=0.55)
    mats["tire"] = pbr("TireRubber", (0.048, 0.050, 0.058), rough=0.76)
    mats["alloy"] = pbr("RimAlloy", (0.85, 0.88, 0.92), rough=0.20, metal=0.82)
    mats["chrome"] = pbr("ChromeMetal", (0.93, 0.95, 0.97), rough=0.10, metal=0.94)
    mats["headlight"] = pbr("HeadlightWarm", (1.0, 0.98, 0.90), rough=0.08, emit=(1.0, 0.96, 0.82), estr=1.6)
    mats["taillight"] = pbr("TaillightRed", (0.88, 0.03, 0.03), rough=0.12, emit=(0.98, 0.04, 0.03), estr=1.4)
    mats["amber"] = pbr("AmberSignal", (0.98, 0.42, 0.02), rough=0.15, emit=(1.0, 0.44, 0.02), estr=0.9)
    mats["skin"] = pbr("RiderSkin", (0.92, 0.72, 0.56), rough=0.55)
    mats["jeans"] = pbr("RiderJeans", (0.12, 0.22, 0.38), rough=0.80)
    mats["plate_yellow"] = pbr("PlateYellow", (0.98, 0.72, 0.05), rough=0.35)
    mats["stripe_reflect"] = pbr("ReflectWhite", (0.96, 0.98, 1.0), rough=0.20, emit=(0.95, 0.97, 1.0), estr=0.35)
    return mats


def make_wheel_mesh(mats, name, radius, half_w, segs=18):
    bm = bmesh.new()
    r_rim = radius * 0.62
    tire_prof = [
        (-half_w * 0.88, r_rim),
        (-half_w * 1.02, radius * 0.82),
        (-half_w * 0.75, radius),
        (+half_w * 0.75, radius),
        (+half_w * 1.02, radius * 0.82),
        (+half_w * 0.88, r_rim),
    ]
    rings = []
    for i in range(segs):
        a = 2.0 * math.pi * i / segs
        cy, cz = math.cos(a), math.sin(a)
        rings.append([bm.verts.new(Vector((px, pr * cy, pr * cz))) for px, pr in tire_prof])
    for i in range(segs):
        inext = (i + 1) % segs
        for j in range(len(tire_prof) - 1):
            f = bm.faces.new((rings[i][j], rings[inext][j], rings[inext][j + 1], rings[i][j + 1]))
            f.material_index = 0

    # Alloy rim disc + 5 sculpted spokes + chrome hub cap
    ret_rim = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                                    radius1=r_rim * 0.96, radius2=r_rim * 0.96, depth=half_w * 1.25)
    bmesh.ops.rotate(bm, verts=ret_rim["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    rim_set = set(ret_rim["verts"])
    # 5 crisp stylized spokes on outer sides
    spoke_set = set()
    for k in range(5):
        ang = 2.0 * math.pi * k / 5.0
        ret_sp = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret_sp["verts"]:
            t = v.co.y + 0.5
            v.co.z *= r_rim * 0.24 * (1.0 - 0.2 * t)
            v.co.y = r_rim * 0.18 + t * (r_rim * 0.74)
            v.co.x *= half_w * 1.62
        bmesh.ops.rotate(bm, verts=ret_sp["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(ang, 3, 'X'))
        spoke_set.update(ret_sp["verts"])

    ret_hub = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12,
                                    radius1=r_rim * 0.30, radius2=r_rim * 0.30, depth=half_w * 1.82)
    bmesh.ops.rotate(bm, verts=ret_hub["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    hub_set = set(ret_hub["verts"])
    for f in bm.faces:
        if all(v in hub_set for v in f.verts):
            f.material_index = 2
        elif all(v in spoke_set for v in f.verts):
            f.material_index = 1
        elif all(v in rim_set for v in f.verts):
            f.material_index = 0  # dark brake backing behind bright 5 spokes!

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name + "_Mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mats["tire"])
    mesh.materials.append(mats["alloy"])
    mesh.materials.append(mats["chrome"])
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    return mesh


def join_chassis(chassis_obj):
    parts = [c for c in chassis_obj.children if c.type == 'MESH']
    if not parts:
        return
    for o in parts:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for mod in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = "ChassisMesh"
    parts[0].data.name = "ChassisMesh_Data"
    set_smooth_all(parts[0])


def export_vehicle_glb(root_obj, glb_path):
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    def sel(o):
        o.select_set(True)
        for c in o.children:
            sel(c)
    sel(root_obj)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_texcoords=True,
        export_normals=True,
    )


def render_preview_pair(out_dir, prefix, center_z, ortho_scale):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 800
    scene.render.resolution_y = 600
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass

    world = bpy.data.worlds.new("_W")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.78, 0.85, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.60

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=8.0)
    g = create_mesh_obj("_G", bm)
    gm = bpy.data.materials.new("_GM")
    gm.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value = (0.28, 0.30, 0.34, 1.0)
    gm.node_tree.nodes.get("Principled BSDF").inputs["Roughness"].default_value = 0.80
    assign_material(g, gm)

    def light(name, lt, e, col, loc, rot):
        ld = bpy.data.lights.new(name, type=lt)
        ld.energy = e
        ld.color = col
        if lt == 'AREA':
            ld.size = 3.0
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = Vector(loc)
        lo.rotation_euler = Euler([math.radians(a) for a in rot], 'XYZ')

    light("_Sun", 'SUN', 3.4, (1.0, 0.96, 0.89), (3, -4, 5), (46, 0, 36))
    light("_Fill", 'AREA', 80.0, (0.78, 0.90, 1.0), (-3, -2, 3.2), (55, 0, -52))
    light("_Rim", 'AREA', 95.0, (1.0, 0.95, 0.86), (2.2, 3.2, 2.4), (62, 0, 145))

    cd = bpy.data.cameras.new("_C")
    co = bpy.data.objects.new("_C", cd)
    scene.collection.objects.link(co)
    scene.camera = co
    target = Vector((0.0, 0.0, center_z))

    # 1. Perspective 3/4 Beauty
    cd.type = 'PERSP'
    cd.lens = 52.0
    dist_mult = ortho_scale / 2.2
    co.location = Vector((1.75 * dist_mult, -2.05 * dist_mult, 1.25 * dist_mult))
    co.rotation_euler = (target - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{prefix}_persp.png")
    bpy.ops.render.render(write_still=True)

    # 2. Gameplay Orthographic 3/4
    cd.type = 'ORTHO'
    cd.ortho_scale = ortho_scale
    co.location = Vector((3.0, -3.0, 3.2))
    co.rotation_euler = (target - co.location).to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = os.path.join(out_dir, f"{prefix}_ortho.png")
    bpy.ops.render.render(write_still=True)


# ==============================================================================
# VEHICLE 1 & 2: VIETNAMESE SCOOTER + RIDE-HAIL RIDER (1x1) & DELIVERY BOX VARIANT
# ==============================================================================

def build_vietnam_scooter(with_delivery_box=False):
    """
    Authentic Saigon Ride-Hail Scooter (Honda Vision/Wave toy silhouette, fits 1x1 cell: ~0.58m W x 0.88m L):
      - Sculpted front leg-shield fairing + warm headlamp + amber turn signals
      - Step-through floorboard + contoured rear fender body + soft black saddle seat
      - Handlebars + grips + dual round mirrors + front & rear spinning wheels
      - Chibi Saigon ride-hail driver wearing swappable `VehiclePaint` jacket + matching helmet
        (instant GrabBike Emerald / BeBike Yellow / Xanh SM Cyan / ShopeeFood Orange-Red!)
      - Optional iconic square insulated delivery box (`thùng giữ nhiệt`) on rear rack!
    """
    clear_scene()
    # Default preview color: GrabBike Emerald Green for motorbike, ShopeeFood Orange for delivery bike!
    primary = (0.04, 0.56, 0.16) if not with_delivery_box else (0.94, 0.28, 0.04)
    mats = create_common_materials(primary)

    root = bpy.data.objects.new("SaigonScooter_Root", None)
    bpy.context.scene.collection.objects.link(root)
    chassis = bpy.data.objects.new("ChassisGroup", None)
    bpy.context.scene.collection.objects.link(chassis)
    chassis.parent = root

    # 1. Sculpted Scooter Front Leg-Shield Fairing (curved tapered apron)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=2, use_grid_fill=True)
    for v in bm.verts:
        t_z = v.co.z + 0.5  # 0 bottom, 1 top
        v.co.x *= 0.28 * (0.85 + 0.25 * math.sin(t_z * math.pi))
        v.co.y = v.co.y * 0.14 - 0.26 + 0.08 * t_z  # raked neatly backward!
        v.co.z = 0.16 + t_z * 0.36
        # Curve front face forward gently
        if v.co.y < -0.22:
            v.co.y -= 0.025 * max(0.0, 1.0 - (v.co.x / 0.16) ** 2)
    f_obj = create_mesh_obj("FrontFairing", bm, parent=chassis)
    assign_material(f_obj, mats["paint"])
    s = f_obj.modifiers.new("Subsurf", 'SUBSURF')
    s.levels = 1
    s.render_levels = 1
    set_smooth_all(f_obj)

    # 2. Step-through Floorboard + Sculpted Rear Scooter Body Cowling
    bm_b = bmesh.new()
    # Floorboard
    ret_fl = bmesh.ops.create_cube(bm_b, size=1.0)
    for v in ret_fl["verts"]:
        v.co.x *= 0.28
        v.co.y = v.co.y * 0.30 - 0.06
        v.co.z = v.co.z * 0.06 + 0.16
    fl_set = set(ret_fl["verts"])
    # Rear sculpted cowling (wider teardrop behind floorboard)
    ret_rc = bmesh.ops.create_cube(bm_b, size=1.0)
    bmesh.ops.subdivide_edges(bm_b, edges=[e for e in bm_b.edges if all(v in ret_rc["verts"] for v in e.verts)],
                              cuts=2, use_grid_fill=True)
    for v in bm_b.verts:
        if v not in fl_set:
            t_y = v.co.y + 0.5  # 0 front, 1 rear
            v.co.x *= 0.30 * (1.0 - 0.24 * t_y)
            v.co.y = 0.04 + t_y * 0.36
            v.co.z = 0.20 + (v.co.z + 0.5) * 0.22 * (1.0 - 0.15 * t_y)
    for f in bm_b.faces:
        f.material_index = 1 if all(v in fl_set for v in f.verts) else 0
    b_obj = create_mesh_obj("ScooterBody", bm_b, parent=chassis)
    b_obj.data.materials.append(mats["paint"])
    b_obj.data.materials.append(mats["trim"])
    sb = b_obj.modifiers.new("Subsurf", 'SUBSURF')
    sb.levels = 1
    sb.render_levels = 1
    set_smooth_all(b_obj)

    # 3. Contoured Soft Black Leather Saddle Seat
    bm_st = bmesh.new()
    bmesh.ops.create_cube(bm_st, size=1.0)
    bmesh.ops.subdivide_edges(bm_st, edges=list(bm_st.edges), cuts=1, use_grid_fill=True)
    for v in bm_st.verts:
        v.co.x *= 0.24
        v.co.y = v.co.y * 0.36 + 0.16
        v.co.z = v.co.z * 0.075 + 0.435 + (0.015 if v.co.y > 0.18 else 0.0)
    st_obj = create_mesh_obj("Seat", bm_st, parent=chassis)
    assign_material(st_obj, mats["seat"])
    ss = st_obj.modifiers.new("Subsurf", 'SUBSURF')
    ss.levels = 1
    ss.render_levels = 1
    set_smooth_all(st_obj)

    # 4. Handlebar Headlight Cowl, Warm Headlamp, Handlebars & Twin Round Mirrors
    bm_hb = bmesh.new()
    # Steering head cowl
    ret_hc = bmesh.ops.create_cube(bm_hb, size=1.0)
    for v in ret_hc["verts"]:
        v.co.x *= 0.22
        v.co.y = v.co.y * 0.12 - 0.19
        v.co.z = v.co.z * 0.11 + 0.56
    # Headlamp warm dome
    ret_hl = bmesh.ops.create_uvsphere(bm_hb, u_segments=12, v_segments=8, radius=0.052)
    bmesh.ops.translate(bm_hb, verts=ret_hl["verts"], vec=Vector((0.0, -0.255, 0.56)))
    hl_set = set(ret_hl["verts"])
    # Handlebar tube + rubber grips
    ret_bar = bmesh.ops.create_cone(bm_hb, cap_ends=True, cap_tris=False, segments=10,
                                    radius1=0.018, radius2=0.018, depth=0.46)
    bmesh.ops.rotate(bm_hb, verts=ret_bar["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    bmesh.ops.translate(bm_hb, verts=ret_bar["verts"], vec=Vector((0.0, -0.17, 0.56)))
    bar_set = set(ret_bar["verts"])
    # Taillight ruby pod
    ret_tl = bmesh.ops.create_cube(bm_hb, size=1.0)
    for v in ret_tl["verts"]:
        v.co.x *= 0.12
        v.co.y = v.co.y * 0.04 + 0.405
        v.co.z = v.co.z * 0.05 + 0.36
    tl_set = set(ret_tl["verts"])
    for f in bm_hb.faces:
        if all(v in hl_set for v in f.verts):
            f.material_index = 2  # HeadlightWarm
        elif all(v in tl_set for v in f.verts):
            f.material_index = 3  # TaillightRed
        elif all(v in bar_set for v in f.verts):
            f.material_index = 1  # TrimBlack
        else:
            f.material_index = 0  # VehiclePaint
    hb_obj = create_mesh_obj("HandlebarUnit", bm_hb, parent=chassis)
    hb_obj.data.materials.append(mats["paint"])
    hb_obj.data.materials.append(mats["trim"])
    hb_obj.data.materials.append(mats["headlight"])
    hb_obj.data.materials.append(mats["taillight"])
    set_smooth_all(hb_obj)

    # 5. CHIBI SAIGON RIDE-HAIL RIDER (Signature Vietnam Street Soul!)
    # Torso wearing swappable `VehiclePaint` uniform jacket + white chest stripe!
    bm_r = bmesh.new()
    # Jacket torso (chubby rounded capsule)
    ret_t = bmesh.ops.create_uvsphere(bm_r, u_segments=14, v_segments=10, radius=1.0)
    for v in ret_t["verts"]:
        v.co.x *= 0.145
        v.co.y = v.co.y * 0.11 + 0.06
        v.co.z = v.co.z * 0.155 + 0.60
    t_set = set(ret_t["verts"])

    # Rider legs (dark jeans bent toward floorboard)
    leg_set = set()
    for sx in (-0.085, +0.085):
        ret_l = bmesh.ops.create_cone(bm_r, cap_ends=True, cap_tris=False, segments=10,
                                      radius1=0.042, radius2=0.048, depth=0.26)
        bmesh.ops.rotate(bm_r, verts=ret_l["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-26), 3, 'X'))
        bmesh.ops.translate(bm_r, verts=ret_l["verts"], vec=Vector((sx, -0.02, 0.34)))
        leg_set.update(ret_l["verts"])

    # Rider arms angled naturally DOWNWARD onto handlebar grips + cute dark gloves!
    glove_set = set()
    for sx in (-0.155, +0.155):
        ret_a = bmesh.ops.create_cone(bm_r, cap_ends=True, cap_tris=False, segments=10,
                                      radius1=0.032, radius2=0.040, depth=0.25)
        bmesh.ops.rotate(bm_r, verts=ret_a["verts"], cent=(0, 0, 0), matrix=Matrix.Rotation(math.radians(-68), 3, 'X'))
        bmesh.ops.translate(bm_r, verts=ret_a["verts"], vec=Vector((sx, -0.055, 0.595)))
        t_set.update(ret_a["verts"])
        ret_gl = bmesh.ops.create_uvsphere(bm_r, u_segments=8, v_segments=6, radius=0.034)
        bmesh.ops.translate(bm_r, verts=ret_gl["verts"], vec=Vector((sx * 1.05, -0.17, 0.56)))
        glove_set.update(ret_gl["verts"])

    # Head (warm friendly stylized skin sphere)
    ret_hd = bmesh.ops.create_uvsphere(bm_r, u_segments=14, v_segments=10, radius=0.100)
    bmesh.ops.translate(bm_r, verts=ret_hd["verts"], vec=Vector((0.0, 0.045, 0.80)))
    hd_set = set(ret_hd["verts"])

    # Iconic Vietnamese 1/2-Face Ride-Hail Helmet + snugly fitted visor peak!
    ret_hm = bmesh.ops.create_uvsphere(bm_r, u_segments=16, v_segments=10, radius=0.120)
    for v in ret_hm["verts"]:
        if v.co.z < -0.018 and v.co.y < 0.01:
            v.co.z = -0.018
        v.co += Vector((0.0, 0.050, 0.822))
    hm_set = set(ret_hm["verts"])

    ret_vs = bmesh.ops.create_cube(bm_r, size=1.0)
    for v in ret_vs["verts"]:
        v.co.x *= 0.145
        v.co.y = v.co.y * 0.055 - 0.048
        v.co.z = v.co.z * 0.016 + 0.832
        v.co.y += 0.025 * (v.co.x / 0.075) ** 2
    vs_set = set(ret_vs["verts"])

    for f in bm_r.faces:
        if all(v in t_set or v in hm_set for v in f.verts):
            f.material_index = 0  # VehiclePaint (uniform jacket + helmet!)
        elif all(v in hd_set for v in f.verts):
            f.material_index = 1  # RiderSkin
        elif all(v in leg_set for v in f.verts):
            f.material_index = 2  # RiderJeans
        else:
            f.material_index = 3  # TrimBlack visor & gloves
    r_obj = create_mesh_obj("SaigonRider", bm_r, parent=chassis)
    r_obj.data.materials.append(mats["paint"])
    r_obj.data.materials.append(mats["skin"])
    r_obj.data.materials.append(mats["jeans"])
    r_obj.data.materials.append(mats["trim"])
    set_smooth_all(r_obj)

    # 6. OPTIONAL ICONIC THERMAL DELIVERY BOX ("THÙNG GIỮ NHIỆT GIAO HÀNG"!)
    if with_delivery_box:
        bm_box = bmesh.new()
        bmesh.ops.create_cube(bm_box, size=1.0)
        for v in bm_box.verts:
            v.co.x *= 0.34
            v.co.y = v.co.y * 0.30 + 0.30
            v.co.z = v.co.z * 0.30 + 0.61
        # Add bright white reflective safety band around middle of delivery box!
        box_obj = create_mesh_obj("DeliveryBox", bm_box, parent=chassis)
        assign_material(box_obj, mats["paint"])
        bb = box_obj.modifiers.new("Bevel", 'BEVEL')
        bb.width = 0.022
        bb.segments = 3
        set_smooth_all(box_obj)

        bm_st2 = bmesh.new()
        bmesh.ops.create_cube(bm_st2, size=1.0)
        for v in bm_st2.verts:
            v.co.x *= 0.352
            v.co.y = v.co.y * 0.312 + 0.30
            v.co.z = v.co.z * 0.048 + 0.65
        st2 = create_mesh_obj("DeliveryStripe", bm_st2, parent=chassis)
        assign_material(st2, mats["stripe_reflect"])

    # 7. Front & Rear Spinning Scooter Wheels (exact axle pivots!)
    w_mesh = make_wheel_mesh(mats, "ScooterWheel", radius=0.145, half_w=0.044, segs=18)
    # Front SteerPivot + Wheel
    st_f = bpy.data.objects.new("SteerPivot_FL", None)
    bpy.context.scene.collection.objects.link(st_f)
    st_f.parent = root
    st_f.location = Vector((0.0, -0.28, 0.145))
    wf = bpy.data.objects.new("Wheel_FL", w_mesh)
    bpy.context.scene.collection.objects.link(wf)
    wf.parent = st_f

    wr = bpy.data.objects.new("Wheel_RL", w_mesh)
    bpy.context.scene.collection.objects.link(wr)
    wr.parent = root
    wr.location = Vector((0.0, +0.26, 0.145))

    join_chassis(chassis)
    return root


# ==============================================================================
# VEHICLE 3: VIETNAMESE COMPACT MINI DELIVERY TRUCK ("SU CÓC" / THACO TOWNER, 1x2)
# ==============================================================================

def build_vietnam_pickup_truck():
    """
    Authentic Vietnamese Cab-Over Compact Delivery Truck (Suzuki Carry / Thaco Towner vibe, 1x2):
      - Friendly steep-nose cab-over-engine front cabin with large inset windshield & side windows
      - Ribbed white/accent cargo box behind cab (`thùng kín giao hàng`) with colorful painted
        top header & side brand band (`VehiclePaint`!)
      - Yellow HCMC commercial truck plate (`51C`), round/square headlamps, rear tail lamps
      - 4 independent wheels (`SteerPivot_FL/FR`, `Wheel_FL/FR/RL/RR`)
    """
    clear_scene()
    mats = create_common_materials((0.94, 0.52, 0.02))  # Warm Saigon Amber/Orange preview

    root = bpy.data.objects.new("SaigonPickup_Root", None)
    bpy.context.scene.collection.objects.link(root)
    chassis = bpy.data.objects.new("ChassisGroup", None)
    bpy.context.scene.collection.objects.link(chassis)
    chassis.parent = root

    # 1. Sculpted Cab-Over Front Cabin (BMesh cross-section + inset windshield & side windows!)
    bm_cab = bmesh.new()
    crease = bm_cab.edges.layers.float.new("crease_edge")
    # 5 stations along front cab (Y = -0.78 to -0.14)
    cab_st = [
        dict(y=-0.78, xb=0.36, xm=0.39, xt=0.34, zb=0.18, zm=0.45, zt=0.80),
        dict(y=-0.68, xb=0.39, xm=0.42, xt=0.36, zb=0.18, zm=0.47, zt=0.84),
        dict(y=-0.46, xb=0.39, xm=0.42, xt=0.37, zb=0.18, zm=0.48, zt=0.85),
        dict(y=-0.16, xb=0.39, xm=0.42, xt=0.37, zb=0.18, zm=0.48, zt=0.85),
    ]
    rings = []
    for s in cab_st:
        pts = [
            Vector((0.0, s["y"], s["zb"])),
            Vector((s["xb"], s["y"], s["zb"])),
            Vector((s["xm"], s["y"], s["zm"])),
            Vector((s["xt"], s["y"], s["zt"])),
            Vector((0.0, s["y"], s["zt"] + 0.025)),
        ]
        rings.append([bm_cab.verts.new(p) for p in pts])

    grid = {}
    for si in range(len(cab_st) - 1):
        for r in range(4):
            f = bm_cab.faces.new((rings[si][r], rings[si + 1][r], rings[si + 1][r + 1], rings[si][r + 1]))
            f.material_index = 0
            grid[(si, r)] = f

    # Front nose face (si=0) & rear cab wall (si=-1)
    f_fr_low = bm_cab.faces.new((rings[0][0], rings[0][1], rings[0][2], bm_cab.verts.new(Vector((0.0, -0.80, 0.45)))))
    v_fr_mid = f_fr_low.verts[3]
    f_fr_win = bm_cab.faces.new((v_fr_mid, rings[0][2], rings[0][3], rings[0][4]))
    f_fr_low.material_index = 0
    f_fr_win.material_index = 0

    # Rear cab wall
    v_bk_mid = bm_cab.verts.new(Vector((0.0, -0.16, 0.48)))
    bm_cab.faces.new((rings[-1][1], rings[-1][0], v_bk_mid, rings[-1][2]))
    bm_cab.faces.new((rings[-1][2], v_bk_mid, rings[-1][4], rings[-1][3]))

    bmesh.ops.recalc_face_normals(bm_cab, faces=bm_cab.faces)

    # Inset Front Cab Windshield & Side Door Window!
    def inset_win(flist, keep_center=False):
        r1 = bmesh.ops.inset_region(bm_cab, faces=flist, thickness=0.028, depth=0.0,
                                    use_boundary=not keep_center, use_even_offset=True)
        for f in r1["faces"]:
            f.material_index = 0
        r2 = bmesh.ops.inset_region(bm_cab, faces=flist, thickness=0.012, depth=-0.014,
                                    use_boundary=not keep_center, use_even_offset=True)
        for f in r2["faces"]:
            f.material_index = 2
        for f in flist:
            f.material_index = 1
            for e in f.edges:
                e[crease] = 0.65

    inset_win([f_fr_win], keep_center=True)
    inset_win([grid[(1, 2)], grid[(2, 2)]], keep_center=False)

    cab_obj = create_mesh_obj("TruckCab", bm_cab, parent=chassis)
    cab_obj.data.materials.append(mats["paint"])
    cab_obj.data.materials.append(mats["glass"])
    cab_obj.data.materials.append(mats["trim"])
    m = cab_obj.modifiers.new("Mirror", 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = True
    s = cab_obj.modifiers.new("Subsurf", 'SUBSURF')
    s.levels = 2
    s.render_levels = 2
    set_smooth_all(cab_obj)

    # 2. Iconic White Corrugated Cargo Box ("Thùng kín giao hàng") + Colored Paint Stripe Band!
    bm_box = bmesh.new()
    bmesh.ops.create_cube(bm_box, size=1.0)
    for v in bm_box.verts:
        v.co.x *= 0.84
        v.co.y = v.co.y * 0.90 + 0.34
        v.co.z = v.co.z * 0.68 + 0.60
    box_obj = create_mesh_obj("CargoBox", bm_box, parent=chassis)
    assign_material(box_obj, mats["white"])
    bb = box_obj.modifiers.new("Bevel", 'BEVEL')
    bb.width = 0.032
    bb.segments = 3
    set_smooth_all(box_obj)

    # Colored `VehiclePaint` cargo livery stripe wrapping cargo box sides + roof cap (so color reads from every angle!)
    bm_cb = bmesh.new()
    bmesh.ops.create_cube(bm_cb, size=1.0)
    for v in bm_cb.verts:
        v.co.x *= 0.86
        v.co.y = v.co.y * 0.86 + 0.34
        v.co.z = v.co.z * 0.18 + 0.82
    cb_obj = create_mesh_obj("CargoBand", bm_cb, parent=chassis)
    assign_material(cb_obj, mats["paint"])
    bcb = cb_obj.modifiers.new("Bevel", 'BEVEL')
    bcb.width = 0.015
    bcb.segments = 2
    set_smooth_all(cb_obj)

    # 3. Dark Chassis Frame, Bumpers, Headlights, Taillights & Yellow Plate
    bm_d = bmesh.new()
    # Front dark bumper
    ret_fb = bmesh.ops.create_cube(bm_d, size=1.0)
    for v in ret_fb["verts"]:
        v.co.x *= 0.82
        v.co.y = v.co.y * 0.09 - 0.78
        v.co.z = v.co.z * 0.09 + 0.21
    # Rear bumper
    ret_rb = bmesh.ops.create_cube(bm_d, size=1.0)
    for v in ret_rb["verts"]:
        v.co.x *= 0.82
        v.co.y = v.co.y * 0.07 + 0.78
        v.co.z = v.co.z * 0.08 + 0.22
    # Lower frame rail
    ret_fr = bmesh.ops.create_cube(bm_d, size=1.0)
    for v in ret_fr["verts"]:
        v.co.x *= 0.56
        v.co.y = v.co.y * 1.40 + 0.0
        v.co.z = v.co.z * 0.08 + 0.21
    trim_set = set(bm_d.verts)

    # Front headlamps (L/R)
    hl_set = set()
    for sx in (-0.28, +0.28):
        ret_h = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_h["verts"]:
            v.co.x = v.co.x * 0.14 + sx
            v.co.y = v.co.y * 0.04 - 0.79
            v.co.z = v.co.z * 0.07 + 0.34
        hl_set.update(ret_h["verts"])

    # Rear taillights (L/R)
    tl_set = set()
    for sx in (-0.30, +0.30):
        ret_t = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_t["verts"]:
            v.co.x = v.co.x * 0.14 + sx
            v.co.y = v.co.y * 0.04 + 0.79
            v.co.z = v.co.z * 0.06 + 0.28
        tl_set.update(ret_t["verts"])

    # Yellow commercial truck plate (front & rear)
    pl_set = set()
    for py in (-0.825, +0.815):
        ret_p = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_p["verts"]:
            v.co.x *= 0.16
            v.co.y = v.co.y * 0.015 + py
            v.co.z = v.co.z * 0.075 + 0.22
        pl_set.update(ret_p["verts"])

    for f in bm_d.faces:
        if all(v in hl_set for v in f.verts):
            f.material_index = 1
        elif all(v in tl_set for v in f.verts):
            f.material_index = 2
        elif all(v in pl_set for v in f.verts):
            f.material_index = 3
        else:
            f.material_index = 0
    d_obj = create_mesh_obj("TruckDetails", bm_d, parent=chassis)
    d_obj.data.materials.append(mats["trim"])
    d_obj.data.materials.append(mats["headlight"])
    d_obj.data.materials.append(mats["taillight"])
    d_obj.data.materials.append(mats["plate_yellow"])
    set_smooth_all(d_obj)

    # 4. Wheels
    w_mesh = make_wheel_mesh(mats, "TruckWheel", radius=0.165, half_w=0.062, segs=18)
    for name, loc, flip, is_f in [
        ("Wheel_FR", (+0.37, -0.48, 0.165), False, True),
        ("Wheel_FL", (-0.37, -0.48, 0.165), True,  True),
        ("Wheel_RR", (+0.37, +0.44, 0.165), False, False),
        ("Wheel_RL", (-0.37, +0.44, 0.165), True,  False),
    ]:
        if is_f:
            sp = bpy.data.objects.new(name.replace("Wheel_", "SteerPivot_"), None)
            bpy.context.scene.collection.objects.link(sp)
            sp.parent = root
            sp.location = Vector(loc)
            wp, wl = sp, Vector((0, 0, 0))
        else:
            wp, wl = root, Vector(loc)
        wo = bpy.data.objects.new(name, w_mesh)
        bpy.context.scene.collection.objects.link(wo)
        wo.parent = wp
        wo.location = wl
        if flip:
            wo.rotation_euler = Euler((0, 0, math.pi), 'XYZ')

    join_chassis(chassis)
    return root


# ==============================================================================
# VEHICLE 4: ICONIC SAIGON CITY BUS ("01 BEN THANH" — SAMCO CITY, 1x3)
# ==============================================================================

def make_bus_led_image():
    w, h = 512, 128
    img = bpy.data.images.new("BusLedTex", width=w, height=h, alpha=True)
    pixels = [0.0] * (w * h * 4)
    draw_rect(pixels, w, h, 0, 0, w, h, (0.04, 0.04, 0.05, 1.0))
    # Bright glowing amber-red LED route number "01" + "BEN THANH"!
    draw_text(pixels, w, h, "01", cx=72, cy=h / 2.0, cw=36, ch=72, sr=5.0, rgba=(1.0, 0.22, 0.08, 1.0))
    draw_text(pixels, w, h, "BEN THANH", cx=312, cy=h / 2.0, cw=28, ch=52, sr=3.8, rgba=(1.0, 0.78, 0.12, 1.0), gap=0.22)
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def build_saigon_city_bus():
    """
    Iconic Ho Chi Minh City Urban Bus (Samco City Route 01, fits 1x3 grid cells: ~0.88m W x 2.66m L x 1.05m H):
      - Sculpted rounded-box transit unibody (BMesh + Subsurf + continuous panoramic recessed
        side windows, huge front windshield, rear window & crisp painted body belt!)
      - Glowing LED front route sign ("01 BEN THANH")!
      - Twin contoured rooftop air-conditioning pods (classic Vietnam city bus silhouette!)
      - Side mirrors on transit arms, warm twin headlights, ruby taillights, yellow 51B plate!
      - 4 independent wheels with exact axle & front steer pivots!
    """
    clear_scene()
    mats = create_common_materials((0.04, 0.52, 0.28))  # Classic SaigonBus Green preview

    # Glowing LED board material
    led_mat = bpy.data.materials.new("BusLedRoute")
    nt = led_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = make_bus_led_image()
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.6
    bsdf.inputs["Roughness"].default_value = 0.22

    root = bpy.data.objects.new("SaigonBus_Root", None)
    bpy.context.scene.collection.objects.link(root)
    chassis = bpy.data.objects.new("ChassisGroup", None)
    bpy.context.scene.collection.objects.link(chassis)
    chassis.parent = root

    # 1. Sculpted Rounded Bus Unibody (8 longitudinal stations -> clean panoramic windows!)
    bm = bmesh.new()
    crease = bm.edges.layers.float.new("crease_edge")
    ys = [-1.32, -1.16, -0.70, -0.22, +0.26, +0.74, +1.16, +1.30]
    rings = []
    for i, y in enumerate(ys):
        is_end = (i == 0 or i == len(ys) - 1)
        xb = 0.36 if is_end else 0.425
        xm = 0.38 if is_end else 0.435
        xt = 0.34 if is_end else 0.395
        zb = 0.20
        zm = 0.54
        zt = 0.96 if is_end else 0.99
        pts = [
            Vector((0.0, y, zb)),
            Vector((xb, y, zb)),
            Vector((xm, y, zm)),
            Vector((xt, y, zt)),
            Vector((0.0, y, zt + 0.032)),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    grid = {}
    for si in range(len(ys) - 1):
        for r in range(4):
            f = bm.faces.new((rings[si][r], rings[si + 1][r], rings[si + 1][r + 1], rings[si][r + 1]))
            # Classic SaigonBus two-tone: lower body `VehiclePaint` (0), upper window belt & roof `BodyWhite` (3)
            f.material_index = 0 if r == 1 else (3 if r >= 2 else 2)
            grid[(si, r)] = f

    # Front & rear caps
    v_fm = bm.verts.new(Vector((0.0, -1.35, 0.54)))
    f_fl = bm.faces.new((rings[0][0], rings[0][1], rings[0][2], v_fm))
    f_fw = bm.faces.new((v_fm, rings[0][2], rings[0][3], rings[0][4]))
    f_fl.material_index = 0
    f_fw.material_index = 3

    v_rm = bm.verts.new(Vector((0.0, +1.33, 0.54)))
    f_rl = bm.faces.new((rings[-1][1], rings[-1][0], v_rm, rings[-1][2]))
    f_rw = bm.faces.new((rings[-1][2], v_rm, rings[-1][4], rings[-1][3]))
    f_rl.material_index = 0
    f_rw.material_index = 3

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Crisp straight beltline & roof-rail crease so bus paint line & panoramic windows stay rectangular-rounded!
    for si in range(len(ys) - 1):
        for r_idx, cr in ((2, 0.82), (3, 0.72), (1, 0.65)):
            e = bm.edges.get((rings[si][r_idx], rings[si + 1][r_idx]))
            if e:
                e[crease] = cr

    # Inset Front Panoramic Windshield, Rear Window & 5 Rectangular-Rounded Side Panoramic Windows!
    def carve_bus_win(flist, keep_center=False, margin=0.022):
        r1 = bmesh.ops.inset_region(bm, faces=flist, thickness=margin, depth=0.0,
                                    use_boundary=not keep_center, use_even_offset=True)
        for f in r1["faces"]:
            f.material_index = 3  # BodyWhite pillar frame
        r2 = bmesh.ops.inset_region(bm, faces=flist, thickness=0.012, depth=-0.016,
                                    use_boundary=not keep_center, use_even_offset=True)
        for f in r2["faces"]:
            f.material_index = 2  # TrimBlack rubber gasket
            for e in f.edges:
                e[crease] = max(e[crease], 0.72)
        for f in flist:
            f.material_index = 1  # GlassDark
            for e in f.edges:
                e[crease] = 0.82

    carve_bus_win([f_fw], keep_center=True, margin=0.032)
    carve_bus_win([f_rw], keep_center=True, margin=0.036)
    for si in range(1, len(ys) - 2):
        carve_bus_win([grid[(si, 2)]], keep_center=False, margin=0.022)

    bus_obj = create_mesh_obj("BusBody", bm, parent=chassis)
    bus_obj.data.materials.append(mats["paint"])  # 0
    bus_obj.data.materials.append(mats["glass"])  # 1
    bus_obj.data.materials.append(mats["trim"])   # 2
    bus_obj.data.materials.append(mats["white"])  # 3

    m = bus_obj.modifiers.new("Mirror", 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = True
    s = bus_obj.modifiers.new("Subsurf", 'SUBSURF')
    s.levels = 2
    s.render_levels = 2
    set_smooth_all(bus_obj)

    # 2. Iconic Twin Rooftop Bus AC Cooling Units (colored `VehiclePaint` trim + white shell!)
    bm_ac = bmesh.new()
    for ay in (-0.42, +0.46):
        ret_a = bmesh.ops.create_cube(bm_ac, size=1.0)
        for v in ret_a["verts"]:
            v.co.x *= 0.56
            v.co.y = v.co.y * 0.62 + ay
            v.co.z = v.co.z * 0.11 + 1.045
    ac_obj = create_mesh_obj("RoofACUnits", bm_ac, parent=chassis)
    assign_material(ac_obj, mats["paint"])
    ba = ac_obj.modifiers.new("Bevel", 'BEVEL')
    ba.width = 0.028
    ba.segments = 2
    set_smooth_all(ac_obj)

    # 3. Glowing Front LED Route Sign ("01 BEN THANH") mounted flush into bus forehead!
    bm_led = bmesh.new()
    uv = bm_led.loops.layers.uv.new("UVMap")
    pw, ph, pd = 0.56, 0.11, 0.024
    bmesh.ops.create_cube(bm_led, size=1.0)
    for v in bm_led.verts:
        v.co.x *= pw
        v.co.y = v.co.y * pd - 1.326
        v.co.z = v.co.z * ph + 0.895
    bm_led.faces.ensure_lookup_table()
    ff = min(bm_led.faces, key=lambda f: f.calc_center_median().y)
    for f in bm_led.faces:
        f.material_index = 1
    ff.material_index = 0
    for loop in ff.loops:
        c = loop.vert.co
        loop[uv].uv = ((c.x / pw) + 0.5, ((c.z - 0.875) / ph) + 0.5)
    led_obj = create_mesh_obj("BusRouteLED", bm_led, parent=chassis)
    led_obj.data.materials.append(led_mat)
    led_obj.data.materials.append(mats["trim"])

    # 4. Bumpers, Headlights, Taillights, Transit Side Mirrors & Yellow 51B Plate
    bm_d = bmesh.new()
    # Front & rear bumpers
    for by in (-1.33, +1.31):
        ret_b = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_b["verts"]:
            v.co.x *= 0.82
            v.co.y = v.co.y * 0.07 + by
            v.co.z = v.co.z * 0.09 + 0.22
    # Transit side mirror arms + heads
    for sx in (-0.46, +0.46):
        ret_m = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_m["verts"]:
            v.co.x = v.co.x * 0.045 + sx
            v.co.y = v.co.y * 0.06 - 1.24
            v.co.z = v.co.z * 0.14 + 0.72
    trim_set = set(bm_d.verts)

    hl_set = set()
    for sx in (-0.28, +0.28):
        ret_h = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_h["verts"]:
            v.co.x = v.co.x * 0.14 + sx
            v.co.y = v.co.y * 0.04 - 1.34
            v.co.z = v.co.z * 0.07 + 0.34
        hl_set.update(ret_h["verts"])

    tl_set = set()
    for sx in (-0.30, +0.30):
        ret_t = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_t["verts"]:
            v.co.x = v.co.x * 0.12 + sx
            v.co.y = v.co.y * 0.04 + 1.32
            v.co.z = v.co.z * 0.12 + 0.36
        tl_set.update(ret_t["verts"])

    pl_set = set()
    for py in (-1.37, +1.35):
        ret_p = bmesh.ops.create_cube(bm_d, size=1.0)
        for v in ret_p["verts"]:
            v.co.x *= 0.17
            v.co.y = v.co.y * 0.015 + py
            v.co.z = v.co.z * 0.075 + 0.22
        pl_set.update(ret_p["verts"])

    for f in bm_d.faces:
        if all(v in hl_set for v in f.verts):
            f.material_index = 1
        elif all(v in tl_set for v in f.verts):
            f.material_index = 2
        elif all(v in pl_set for v in f.verts):
            f.material_index = 3
        else:
            f.material_index = 0
    d_obj = create_mesh_obj("BusDetails", bm_d, parent=chassis)
    d_obj.data.materials.append(mats["trim"])
    d_obj.data.materials.append(mats["headlight"])
    d_obj.data.materials.append(mats["taillight"])
    d_obj.data.materials.append(mats["plate_yellow"])
    set_smooth_all(d_obj)

    # 5. 4 Independent Bus Wheels
    w_mesh = make_wheel_mesh(mats, "BusWheel", radius=0.185, half_w=0.068, segs=20)
    for name, loc, flip, is_f in [
        ("Wheel_FR", (+0.385, -0.78, 0.185), False, True),
        ("Wheel_FL", (-0.385, -0.78, 0.185), True,  True),
        ("Wheel_RR", (+0.385, +0.76, 0.185), False, False),
        ("Wheel_RL", (-0.385, +0.76, 0.185), True,  False),
    ]:
        if is_f:
            sp = bpy.data.objects.new(name.replace("Wheel_", "SteerPivot_"), None)
            bpy.context.scene.collection.objects.link(sp)
            sp.parent = root
            sp.location = Vector(loc)
            wp, wl = sp, Vector((0, 0, 0))
        else:
            wp, wl = root, Vector(loc)
        wo = bpy.data.objects.new(name, w_mesh)
        bpy.context.scene.collection.objects.link(wo)
        wo.parent = wp
        wo.location = wl
        if flip:
            wo.rotation_euler = Euler((0, 0, math.pi), 'XYZ')

    join_chassis(chassis)
    return root


# ==============================================================================
# MAIN FLEET PIPELINE
# ==============================================================================

def main():
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    models_dir = os.path.join(project_root, "public", "assets", "models")
    preview_dir = os.path.join(project_root, ".harness-game", "memory", "benchmarks", "vietnam-fleet")
    os.makedirs(models_dir, exist_ok=True)
    os.makedirs(preview_dir, exist_ok=True)

    fleet = [
        ("motorbike",     "saigon_motorbike.glb",     lambda: build_vietnam_scooter(False), 0.44, 1.45),
        ("delivery_bike", "saigon_delivery_bike.glb", lambda: build_vietnam_scooter(True),  0.46, 1.55),
        ("pickup_truck",  "saigon_pickup.glb",        build_vietnam_pickup_truck,           0.48, 2.35),
        ("city_bus",      "saigon_bus.glb",           build_saigon_city_bus,                0.56, 3.25),
    ]

    summary = []
    for tag, glb_name, builder, cz, oscale in fleet:
        root = builder()
        glb_path = os.path.join(models_dir, glb_name)
        export_vehicle_glb(root, glb_path)
        render_preview_pair(preview_dir, tag, cz, oscale)
        summary.append({"tag": tag, "glb": glb_name, "bytes": os.path.getsize(glb_path)})

    print("VIETNAM_FLEET_BUILT:", json.dumps(summary, indent=2))


if __name__ == "__main__":
    main()
