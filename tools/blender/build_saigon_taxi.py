"""
SAIGON RUSH — Asset Quality Benchmark v2: Modern Vietnamese EV Taxi ("XANH SG")
Inspired by authentic Ho Chi Minh City streets (VinFast VF 5 / VF e34 Xanh SM EV Taxi,
Mai Linh, Vinasun, modern Vietnam commercial 51H yellow plates — original fictional branding).

Engine: Blender 5.3.0 Python (BMesh Cross-Section + Mirror + Subsurf + Inset/Extrude + Crease Weights)

Key Vietnam-Authentic Design Upgrades over v1:
  1. Modern Compact Crossover / A-SUV Hatchback Silhouette (VF 5 / VF e34 inspired):
     - Flush integrated modern front & rear fascias (NO protruding retro NYC sausage bumpers!)
     - Subtle sporty dark SUV lower rocker & flared wheel-arch cladding
     - Continuous sleek greenhouse with blacked-out B-pillar, roof rear spoiler & shark-fin antenna
  2. Signature Modern Vietnamese EV Lighting & Grille:
     - Chrome & glowing LED V-wing front DRL bar across nose + modern swept bumper headlamp pods
     - Matching full-width glowing ruby LED V-wing rear taillight bar + crisp reverse/turn lamps
  3. Authentic Saigon Taxi Livery (Zero NYC Yellow Checkerboard!):
     - Signature vibrant Saigon EV Cyan (#00B8B0) paint slot (`VehiclePaint` — swappable in Three.js!)
     - Clean modern white door decal: stylized eco-leaf emblem + "XANH SG" + hotline "1900 8868"
     - Sleek low-profile curved WHITE Vietnamese "TAXI" roof lightbox (with cyan/emerald accent)
     - Windshield legal commercial badge + glowing green vacancy LED inside front corner
     - Authentic HCMC yellow commercial license plate ("51H 888.88")
  4. Production-Ready Mobile Optimization:
     - All static chassis sub-parts are cleanly merged into ONE `ChassisMesh` for GLB export
       (cutting draw calls ~3x while keeping `ChassisGroup`, `SteerPivot_FL/FR`, and 4 `Wheel_*`
       nodes completely independent for rolling, steering, corner roll, and suspension bounce!).
"""

import math
import os
import json
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


# ==============================================================================
# 0. CLEANUP & SCENE UTILITIES
# ==============================================================================

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def set_smooth_all(obj):
    if obj.type != 'MESH':
        return
    mesh = obj.data
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()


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


# ==============================================================================
# 1. ANTI-ALIASED VECTOR PROCEDURAL TEXTURES (XANH SG DOOR DECAL, TAXI CAP, 51H PLATE)
# ==============================================================================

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
            if a >= 0.999:
                pixels[idx] = r
                pixels[idx + 1] = g
                pixels[idx + 2] = b
                pixels[idx + 3] = 1.0
            else:
                pixels[idx] = pixels[idx] * (1.0 - a) + r * a
                pixels[idx + 1] = pixels[idx + 1] * (1.0 - a) + g * a
                pixels[idx + 2] = pixels[idx + 2] * (1.0 - a) + b * a
                pixels[idx + 3] = max(pixels[idx + 3], a)


def draw_thick_segment(pixels, w, h, x0, y0, x1, y1, radius, rgba):
    min_x = max(0, int(min(x0, x1) - radius - 2))
    max_x = min(w - 1, int(max(x0, x1) + radius + 2))
    min_y = max(0, int(min(y0, y1) - radius - 2))
    max_y = min(h - 1, int(max(y0, y1) + radius + 2))
    dx = x1 - x0
    dy = y1 - y0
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
                # Alpha composite over existing pixel
                old_a = pixels[idx + 3]
                out_a = alpha + old_a * (1.0 - alpha)
                if out_a > 1e-5:
                    pixels[idx] = (r * alpha + pixels[idx] * old_a * (1.0 - alpha)) / out_a
                    pixels[idx + 1] = (g * alpha + pixels[idx + 1] * old_a * (1.0 - alpha)) / out_a
                    pixels[idx + 2] = (b * alpha + pixels[idx + 2] * old_a * (1.0 - alpha)) / out_a
                    pixels[idx + 3] = out_a


VECTOR_FONT = {
    'T': [((0.06, 0.96), (0.94, 0.96)), ((0.50, 0.96), (0.50, 0.04))],
    'A': [((0.08, 0.04), (0.50, 0.96)), ((0.50, 0.96), (0.92, 0.04)), ((0.24, 0.36), (0.76, 0.36))],
    'X': [((0.10, 0.96), (0.90, 0.04)), ((0.10, 0.04), (0.90, 0.96))],
    'I': [((0.22, 0.96), (0.78, 0.96)), ((0.50, 0.96), (0.50, 0.04)), ((0.22, 0.04), (0.78, 0.04))],
    'N': [((0.12, 0.04), (0.12, 0.96)), ((0.12, 0.96), (0.88, 0.04)), ((0.88, 0.04), (0.88, 0.96))],
    'H': [((0.14, 0.04), (0.14, 0.96)), ((0.86, 0.04), (0.86, 0.96)), ((0.14, 0.50), (0.86, 0.50))],
    'S': [((0.86, 0.84), (0.64, 0.96)), ((0.64, 0.96), (0.30, 0.96)), ((0.30, 0.96), (0.14, 0.80)),
          ((0.14, 0.80), (0.16, 0.62)), ((0.16, 0.62), (0.46, 0.52)), ((0.46, 0.52), (0.84, 0.40)),
          ((0.84, 0.40), (0.86, 0.18)), ((0.86, 0.18), (0.66, 0.04)), ((0.66, 0.04), (0.30, 0.04)),
          ((0.30, 0.04), (0.12, 0.18))],
    'G': [((0.86, 0.80), (0.66, 0.96)), ((0.66, 0.96), (0.34, 0.96)), ((0.34, 0.96), (0.12, 0.76)),
          ((0.12, 0.76), (0.12, 0.24)), ((0.12, 0.24), (0.34, 0.04)), ((0.34, 0.04), (0.72, 0.04)),
          ((0.72, 0.04), (0.88, 0.22)), ((0.88, 0.22), (0.88, 0.48)), ((0.88, 0.48), (0.52, 0.48))],
    '5': [((0.86, 0.96), (0.18, 0.96)), ((0.18, 0.96), (0.16, 0.54)), ((0.16, 0.54), (0.68, 0.54)),
          ((0.68, 0.54), (0.88, 0.38)), ((0.88, 0.38), (0.86, 0.16)), ((0.86, 0.16), (0.62, 0.04)),
          ((0.62, 0.04), (0.18, 0.08))],
    '1': [((0.26, 0.78), (0.52, 0.96)), ((0.52, 0.96), (0.52, 0.04)), ((0.22, 0.04), (0.82, 0.04))],
    '9': [((0.84, 0.56), (0.52, 0.46)), ((0.52, 0.46), (0.20, 0.56)), ((0.20, 0.56), (0.14, 0.78)),
          ((0.14, 0.78), (0.34, 0.96)), ((0.34, 0.96), (0.68, 0.96)), ((0.68, 0.96), (0.86, 0.76)),
          ((0.86, 0.76), (0.86, 0.26)), ((0.86, 0.26), (0.66, 0.04)), ((0.66, 0.04), (0.24, 0.06))],
    '0': [((0.32, 0.96), (0.68, 0.96)), ((0.68, 0.96), (0.86, 0.76)), ((0.86, 0.76), (0.86, 0.24)),
          ((0.86, 0.24), (0.68, 0.04)), ((0.68, 0.04), (0.32, 0.04)), ((0.32, 0.04), (0.14, 0.24)),
          ((0.14, 0.24), (0.14, 0.76)), ((0.14, 0.76), (0.32, 0.96))],
    '6': [((0.78, 0.92), (0.42, 0.96)), ((0.42, 0.96), (0.16, 0.72)), ((0.16, 0.72), (0.14, 0.26)),
          ((0.14, 0.26), (0.36, 0.04)), ((0.36, 0.04), (0.68, 0.04)), ((0.68, 0.04), (0.86, 0.24)),
          ((0.86, 0.24), (0.84, 0.48)), ((0.84, 0.48), (0.58, 0.56)), ((0.58, 0.56), (0.16, 0.48))],
    '8': [((0.26, 0.96), (0.74, 0.96)), ((0.74, 0.96), (0.86, 0.76)), ((0.86, 0.76), (0.74, 0.52)),
          ((0.74, 0.52), (0.26, 0.52)), ((0.26, 0.52), (0.14, 0.76)), ((0.14, 0.76), (0.26, 0.96)),
          ((0.26, 0.52), (0.12, 0.26)), ((0.12, 0.26), (0.26, 0.04)), ((0.26, 0.04), (0.74, 0.04)),
          ((0.74, 0.04), (0.88, 0.26)), ((0.88, 0.26), (0.74, 0.52))],
    '-': [((0.20, 0.50), (0.80, 0.50))],
    '.': [((0.46, 0.08), (0.54, 0.08))],
    ' ': [],
}


def draw_vector_text(pixels, w, h, text, cx, cy, char_w, char_h, stroke_r, rgba, gap_ratio=0.28):
    n = len(text)
    gap = char_w * gap_ratio
    total_w = n * char_w + max(0, n - 1) * gap
    start_x = cx - total_w / 2.0
    start_y = cy - char_h / 2.0
    for i, ch in enumerate(text):
        ox = start_x + i * (char_w + gap)
        for (ax, ay), (bx, by) in VECTOR_FONT.get(ch.upper(), []):
            draw_thick_segment(
                pixels, w, h,
                ox + ax * char_w, start_y + ay * char_h,
                ox + bx * char_w, start_y + by * char_h,
                stroke_r, rgba
            )


def make_saigon_door_livery_image():
    """
    Transparent-background modern Vietnamese Taxi door graphic!
    Because the background is transparent (alpha=0), this crisp white Saigon EV taxi
    livery works cleanly over ANY VehiclePaint color swap (Xanh SM Cyan, Mai Linh Green,
    Be Yellow, Ship Orange, Coral Red)!
    Includes:
      - Sleek dynamic eco-wave swoosh line along lower door
      - Stylized eco-leaf / V-spark icon + bold "XANH SG" brand title
      - Iconic Vietnamese taxi door hotline "1900 8868" (instantly recognizable Vietnam detail!)
    """
    w, h = 512, 128
    img = bpy.data.images.new("SaigonDoorLiveryTex", width=w, height=h, alpha=True)
    pixels = [0.0] * (w * h * 4)  # Fully transparent base!

    white = (0.98, 0.99, 1.0, 1.0)
    soft_white = (0.96, 0.99, 1.0, 0.92)
    gold_accent = (1.0, 0.86, 0.22, 1.0)

    # 1. Dynamic Vietnamese modern swoosh stripe along bottom edge
    draw_thick_segment(pixels, w, h, 18, 18, 494, 28, 3.8, white)
    draw_thick_segment(pixels, w, h, 70, 11, 494, 18, 2.2, gold_accent)

    # 2. Stylized Eco-Leaf / Lightning EV Emblem on left side of door
    leaf_pts = [
        ((36, 59), (59, 99)),
        ((59, 99), (88, 89)),
        ((88, 89), (69, 54)),
        ((69, 54), (36, 59)),
        ((43, 63), (78, 85)),
    ]
    for (ax, ay), (bx, by) in leaf_pts:
        draw_thick_segment(pixels, w, h, ax, ay, bx, by, 4.0, white)
    draw_thick_segment(pixels, w, h, 88, 89, 92, 93, 4.8, gold_accent)

    # 3. Bold modern "XANH SG" on upper door
    draw_vector_text(pixels, w, h, "XANH SG", cx=282, cy=83,
                     char_w=35, char_h=44, stroke_r=4.8, rgba=white, gap_ratio=0.28)

    # 4. Iconic Vietnamese Taxi Hotline "1900 8868" right underneath!
    draw_vector_text(pixels, w, h, "1900 8868", cx=287, cy=43,
                     char_w=19, char_h=22, stroke_r=2.6, rgba=soft_white, gap_ratio=0.25)

    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def make_vietnam_taxi_cap_image():
    """
    Modern Vietnamese aerodynamic WHITE taxi roof lightbox (like Xanh SM / Vinasun):
    Clean crisp white backlit face with bold deep-teal/cyan "TAXI" + thin emerald accent bar!
    """
    w, h = 512, 256
    img = bpy.data.images.new("VnTaxiCapTex", width=w, height=h, alpha=True)
    pixels = [1.0] * (w * h * 4)
    # Bright clean backlit milk-white face
    draw_rect(pixels, w, h, 0, 0, w, h, (0.98, 0.99, 1.0, 1.0))
    # Vibrant Saigon Cyan-Emerald top & bottom accent bands
    draw_rect(pixels, w, h, 0, h - 28, w, h, (0.00, 0.66, 0.62, 1.0))
    draw_rect(pixels, w, h, 0, 0, w, 24, (0.00, 0.52, 0.50, 1.0))
    # Bold deep-navy/teal "TAXI" lettering centered
    draw_vector_text(pixels, w, h, "TAXI", cx=w / 2.0, cy=h / 2.0 + 2,
                     char_w=76, char_h=118, stroke_r=12.0,
                     rgba=(0.02, 0.24, 0.28, 1.0), gap_ratio=0.30)
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


def make_plate_image():
    """Authentic Ho Chi Minh City commercial yellow license plate: 51H-888.88"""
    w, h = 512, 256
    img = bpy.data.images.new("VnPlate51HTex", width=w, height=h, alpha=True)
    pixels = [1.0] * (w * h * 4)
    draw_rect(pixels, w, h, 0, 0, w, h, (0.98, 0.72, 0.05, 1.0))
    b = 14
    draw_rect(pixels, w, h, 0, 0, w, b, (0.05, 0.05, 0.07, 1.0))
    draw_rect(pixels, w, h, 0, h - b, w, h, (0.05, 0.05, 0.07, 1.0))
    draw_rect(pixels, w, h, 0, 0, b, h, (0.05, 0.05, 0.07, 1.0))
    draw_rect(pixels, w, h, w - b, 0, w, h, (0.05, 0.05, 0.07, 1.0))
    draw_vector_text(pixels, w, h, "51H", cx=w / 2.0, cy=h * 0.71,
                     char_w=64, char_h=78, stroke_r=8.5,
                     rgba=(0.05, 0.05, 0.07, 1.0), gap_ratio=0.35)
    draw_vector_text(pixels, w, h, "888.88", cx=w / 2.0, cy=h * 0.28,
                     char_w=54, char_h=74, stroke_r=7.8,
                     rgba=(0.05, 0.05, 0.07, 1.0), gap_ratio=0.26)
    img.pixels.foreach_set(pixels)
    img.pack()
    return img


# ==============================================================================
# 2. MODERN VIETNAM EV TAXI PBR MATERIALS
# ==============================================================================

def create_materials():
    mats = {}

    def make_pbr(name, color, roughness=0.4, metallic=0.0, coat=0.0, emission=None, emission_strength=0.0):
        mat = bpy.data.materials.new(name)
        bsdf = mat.node_tree.nodes.get("Principled BSDF")
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        return mat

    # ICONIC XANH SM INSPIRED SAIGON EV CYAN (linear RGB tuned so AgX & Three.js render vibrant turquoise-cyan!)
    mats["paint"] = make_pbr("VehiclePaint", (0.008, 0.56, 0.54), roughness=0.22, metallic=0.08, coat=0.88)
    # Sleek modern dark-tinted cabin glass
    mats["glass"] = make_pbr("GlassDark", (0.028, 0.062, 0.115), roughness=0.05, metallic=0.18, coat=0.95)
    # Glossy black floating-roof pillar & cladding trim
    mats["trim"] = make_pbr("TrimBlack", (0.038, 0.042, 0.050), roughness=0.58, metallic=0.05)
    # Deep matte underbody / wheel well interior
    mats["underbody"] = make_pbr("UnderbodyDark", (0.022, 0.024, 0.030), roughness=0.92, metallic=0.0)
    # Rich dark tire rubber
    mats["tire"] = make_pbr("TireRubber", (0.045, 0.048, 0.056), roughness=0.74, metallic=0.0)
    # Bright 2-tone machined alloy rim
    mats["alloy"] = make_pbr("RimAlloy", (0.86, 0.89, 0.93), roughness=0.18, metallic=0.84)
    # Mirror-bright chrome (V-wing front emblem & trim)
    mats["chrome"] = make_pbr("ChromeMetal", (0.94, 0.96, 0.98), roughness=0.09, metallic=0.96)
    # Bright modern cool-white LED DRL / V-wing lightbar & headlights
    mats["led_white"] = make_pbr("LedWhite", (0.96, 0.99, 1.0), roughness=0.08, coat=0.9,
                                 emission=(0.92, 0.98, 1.0), emission_strength=1.8)
    # Crisp amber corner turn signal
    mats["amber"] = make_pbr("AmberSignal", (0.98, 0.40, 0.01), roughness=0.14, coat=0.6,
                             emission=(1.0, 0.42, 0.01), emission_strength=0.9)
    # Modern ruby LED rear lightbar
    mats["led_red"] = make_pbr("TaillightRed", (0.88, 0.03, 0.03), roughness=0.10, coat=0.8,
                               emission=(0.98, 0.04, 0.03), emission_strength=1.6)
    # Glowing green Saigon taxi vacancy indicator on windshield corner
    mats["vacancy_green"] = make_pbr("VacancyGreen", (0.05, 0.95, 0.35), roughness=0.15,
                                     emission=(0.06, 1.0, 0.38), emission_strength=2.2)
    # Brake disc steel
    mats["brake"] = make_pbr("BrakeDisc", (0.38, 0.40, 0.44), roughness=0.42, metallic=0.84)
    # Mirror reflective glass
    mats["mirror"] = make_pbr("MirrorGlass", (0.76, 0.85, 0.94), roughness=0.04, metallic=0.96)

    # Textured alpha-blended Saigon Door Livery ("XANH SG / 1900 8868")
    def make_alpha_decal(name, img):
        mat = bpy.data.materials.new(name)
        mat.blend_method = 'BLEND' if hasattr(mat, 'blend_method') else 'HASHED'
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = 'CLIP'
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
        bsdf.inputs["Roughness"].default_value = 0.25
        return mat

    def make_textured(name, img, roughness=0.26, emission_strength=0.0):
        mat = bpy.data.materials.new(name)
        nt = mat.node_tree
        bsdf = nt.nodes.get("Principled BSDF")
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = img
        tex.extension = 'CLIP'
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = roughness
        if emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
            nt.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emission_strength
        return mat

    mats["door_livery"] = make_alpha_decal("SaigonDoorLivery", make_saigon_door_livery_image())
    mats["taxi_cap_face"] = make_textured("VnTaxiCapFace", make_vietnam_taxi_cap_image(),
                                          roughness=0.18, emission_strength=0.75)
    mats["taxi_cap_body"] = make_pbr("VnTaxiCapBody", (0.95, 0.97, 0.99), roughness=0.18, coat=0.6,
                                     emission=(0.90, 0.96, 0.98), emission_strength=0.25)
    mats["plate"] = make_textured("VnLicensePlate", make_plate_image(), roughness=0.32)

    return mats


# ==============================================================================
# 3. MODERN COMPACT CROSSOVER / A-SUV UNIBODY (VF 5 / VF e34 INSPIRED PROPORTIONS)
# ==============================================================================

def build_modern_ev_crossover_body(parent, mats):
    """
    Sculpts a sleek modern Vietnamese compact EV crossover-hatchback unibody (VF 5 / VF e34 feel!):
      - Short modern sloping hood & flush integrated front nose (NO protruding retro bumper!)
      - Generous bright modern greenhouse extending all the way back to a perky hatchback tail
        (with built-in upper hatch roof overhang / spoiler flow!)
      - Sporty SUV dark lower sill & flared wheel-arch cladding integrated right into the body loops!
      - Clean painted A-pillars, sleek blacked-out B-pillar + C-pillar visual flow, thin gaskets!
      - Balanced Subsurf Level 2 on clean 15-station quad topology for buttery curves & lean polycount.
    """
    bm = bmesh.new()
    crease_layer = bm.edges.layers.float.new("crease_edge")

    # 15 stations from front nose (-Y) to modern hatchback tail (+Y):
    # Notice: NO separate stubby sedan trunk! Roofline flows back to Y=+0.54, then crisp
    # sporty hatchback rear window rakes down to Y=+0.78! Instant modern VF 5 / VF e34 silhouette!
    stations = [
        # 0: Flush integrated front fascia lower/nose tip
        dict(y=-0.84, z_bot=0.165, x_bot=0.28, z_mid=0.29, x_mid=0.355, z_belt=0.41, x_belt=0.325,
             z_re=0.422, x_re=0.25, z_c=0.434),
        # 1: Front corner wrap / LED corner intake
        dict(y=-0.75, z_bot=0.155, x_bot=0.375, z_mid=0.305, x_mid=0.425, z_belt=0.435, x_belt=0.400,
             z_re=0.448, x_re=0.315, z_c=0.462),
        # 2: Front wheel arch FRONT edge
        dict(y=-0.68, z_bot=0.150, x_bot=0.398, z_mid=0.315, x_mid=0.440, z_belt=0.450, x_belt=0.415,
             z_re=0.460, x_re=0.340, z_c=0.474),
        # 3: Front wheel arch FRONT-TOP
        dict(y=-0.59, z_bot=0.150, x_bot=0.402, z_mid=0.335, x_mid=0.444, z_belt=0.460, x_belt=0.418,
             z_re=0.470, x_re=0.355, z_c=0.484),
        # 4: Front wheel arch APEX (Y = -0.50)
        dict(y=-0.50, z_bot=0.150, x_bot=0.402, z_mid=0.348, x_mid=0.444, z_belt=0.468, x_belt=0.418,
             z_re=0.478, x_re=0.365, z_c=0.492),
        # 5: Front wheel arch REAR-TOP / Cowl base of raked windshield!
        dict(y=-0.39, z_bot=0.150, x_bot=0.402, z_mid=0.330, x_mid=0.442, z_belt=0.476, x_belt=0.418,
             z_re=0.492, x_re=0.374, z_c=0.504),
        # 6: Windshield MID / Sleek raked A-pillar
        dict(y=-0.24, z_bot=0.150, x_bot=0.400, z_mid=0.315, x_mid=0.440, z_belt=0.480, x_belt=0.416,
             z_re=0.635, x_re=0.352, z_c=0.658),
        # 7: Roof FRONT header (A-pillar top)
        dict(y=-0.08, z_bot=0.150, x_bot=0.400, z_mid=0.316, x_mid=0.440, z_belt=0.484, x_belt=0.416,
             z_re=0.752, x_re=0.332, z_c=0.784),
        # 8: B-pillar / Cabin midpoint
        dict(y=+0.16, z_bot=0.150, x_bot=0.400, z_mid=0.320, x_mid=0.440, z_belt=0.492, x_belt=0.416,
             z_re=0.762, x_re=0.330, z_c=0.794),
        # 9: Rear wheel arch FRONT-TOP / Rear door end
        dict(y=+0.40, z_bot=0.150, x_bot=0.402, z_mid=0.340, x_mid=0.444, z_belt=0.502, x_belt=0.415,
             z_re=0.748, x_re=0.328, z_c=0.778),
        # 10: Rear wheel arch APEX (Y=+0.50) / Roof rear spoiler lip!
        dict(y=+0.52, z_bot=0.150, x_bot=0.402, z_mid=0.352, x_mid=0.444, z_belt=0.508, x_belt=0.412,
             z_re=0.730, x_re=0.322, z_c=0.755),
        # 11: Rear wheel arch REAR-TOP / Hatchback rear glass mid
        dict(y=+0.63, z_bot=0.155, x_bot=0.398, z_mid=0.336, x_mid=0.438, z_belt=0.504, x_belt=0.404,
             z_re=0.625, x_re=0.342, z_c=0.648),
        # 12: Rear hatch glass base / Rear taillight shoulder
        dict(y=+0.73, z_bot=0.162, x_bot=0.376, z_mid=0.322, x_mid=0.420, z_belt=0.490, x_belt=0.382,
             z_re=0.505, x_re=0.348, z_c=0.520),
        # 13: Rear corner wrap
        dict(y=+0.80, z_bot=0.172, x_bot=0.330, z_mid=0.312, x_mid=0.378, z_belt=0.468, x_belt=0.342,
             z_re=0.480, x_re=0.285, z_c=0.492),
        # 14: Flush integrated rear tailgate back
        dict(y=+0.84, z_bot=0.180, x_bot=0.250, z_mid=0.305, x_mid=0.300, z_belt=0.450, x_belt=0.275,
             z_re=0.460, x_re=0.215, z_c=0.472),
    ]

    rings = []
    for si, s in enumerate(stations):
        y = s["y"]
        z_bot = s["z_bot"]
        x_bot = s["x_bot"]
        z_mid = s["z_mid"]
        x_mid = s["x_mid"]

        is_front_arch = si in (3, 4, 5)
        is_rear_arch = si in (9, 10, 11)
        if is_front_arch or is_rear_arch:
            yc = -0.50 if is_front_arch else +0.52
            r_arch = 0.216
            dy = y - yc
            arch_z = 0.178 + math.sqrt(max(0.01, r_arch * r_arch - dy * dy))
            z_arch_lip = arch_z
            x_arch_lip = x_mid + 0.016  # crisp crossover fender flare!
            z_mid = max(z_mid, arch_z + 0.040)
            x_mid = x_mid + 0.010
        else:
            z_arch_lip = z_bot
            x_arch_lip = x_bot

        is_cabin = (6 <= si <= 11)
        x_up = s["x_belt"] * 0.46 + s["x_re"] * 0.54 + (0.014 if is_cabin else 0.0)
        z_up = s["z_belt"] * 0.46 + s["z_re"] * 0.54

        pts = [
            Vector((0.0, y, z_bot)),
            Vector((x_arch_lip, y, z_arch_lip)),
            Vector((x_mid, y, z_mid)),
            Vector((s["x_belt"], y, s["z_belt"])),
            Vector((x_up, y, z_up)),
            Vector((s["x_re"], y, s["z_re"])),
            Vector((0.0, y, s["z_c"])),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    n_st = len(stations)
    n_r = 7
    quad_grid = {}
    for si in range(n_st - 1):
        for r in range(n_r - 1):
            v0 = rings[si][r]
            v1 = rings[si + 1][r]
            v2 = rings[si + 1][r + 1]
            v3 = rings[si][r + 1]
            f = bm.faces.new((v0, v1, v2, v3))
            f.material_index = 0  # VehiclePaint
            quad_grid[(si, r)] = f

    # Close flush front fascia cap (si=0) cleanly
    front_y_tip = -0.875
    fmv = [
        rings[0][0],
        bm.verts.new(Vector((0.0, front_y_tip, 0.220))),
        bm.verts.new(Vector((0.0, front_y_tip - 0.008, 0.315))),
        bm.verts.new(Vector((0.0, front_y_tip + 0.014, 0.415))),
        rings[0][6],
    ]
    f_fr0 = bm.faces.new((rings[0][0], rings[0][1], fmv[1]))
    f_fr1 = bm.faces.new((rings[0][1], rings[0][2], fmv[2], fmv[1]))
    f_fr2 = bm.faces.new((rings[0][2], rings[0][3], fmv[3], fmv[2]))
    f_fr3 = bm.faces.new((rings[0][3], rings[0][4], rings[0][5], fmv[3]))
    f_fr4 = bm.faces.new((rings[0][5], rings[0][6], fmv[3]))
    f_fr0.material_index = 2  # Dark lower front bumper skid-cladding!

    # Close flush rear tailgate cap (si=-1) cleanly
    rear_y_tip = +0.868
    rmv = [
        rings[-1][0],
        bm.verts.new(Vector((0.0, rear_y_tip, 0.230))),
        bm.verts.new(Vector((0.0, rear_y_tip + 0.006, 0.335))),
        bm.verts.new(Vector((0.0, rear_y_tip - 0.008, 0.452))),
        rings[-1][6],
    ]
    f_rr0 = bm.faces.new((rings[-1][1], rings[-1][0], rmv[1]))
    f_rr1 = bm.faces.new((rings[-1][2], rings[-1][1], rmv[1], rmv[2]))
    f_rr2 = bm.faces.new((rings[-1][3], rings[-1][2], rmv[2], rmv[3]))
    f_rr3 = bm.faces.new((rings[-1][5], rings[-1][4], rings[-1][3], rmv[3]))
    f_rr4 = bm.faces.new((rings[-1][6], rings[-1][5], rmv[3]))
    f_rr0.material_index = 2  # Dark lower rear bumper diffuser!

    bm.faces.ensure_lookup_table()
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Dark underbody & recessed wheel well pockets
    for si in range(n_st - 1):
        f0 = quad_grid.get((si, 0))
        if f0 and f0.is_valid:
            f0.material_index = 3  # UnderbodyDark

    for arch_range in ((2, 3, 4, 5), (8, 9, 10, 11)):
        afaces = [quad_grid[(si, 0)] for si in arch_range if (si, 0) in quad_grid]
        res = bmesh.ops.inset_region(bm, faces=afaces, thickness=0.022, depth=-0.115,
                                     use_boundary=False, use_even_offset=True)
        for f in afaces:
            f.material_index = 3
        for f in res["faces"]:
            f.material_index = 3

    # Sporty SUV dark cladding on lower rocker & wheel-arch eyebrow strip!
    # Inset a sleek thin dark lower cladding band along the bottom edge of r=1 faces
    cladding_faces = [quad_grid[(si, 1)] for si in (2, 3, 4, 5, 8, 9, 10, 11) if (si, 1) in quad_grid]
    # Keep cyan paint on upper fender; instead add dark crease on lower rocker sill (si 5..8, r=0 edge)
    # and add dedicated crisp sculpted dark wheel-arch eyebrow molding!

    # Crisp modern character creases (rising beltline, sporty shoulder, wheel arches, hatch roof edge)
    for si in range(n_st - 1):
        e_belt = bm.edges.get((rings[si][3], rings[si + 1][3]))
        if e_belt:
            e_belt[crease_layer] = 0.56
        if 7 <= si <= 10:
            e_roof = bm.edges.get((rings[si][5], rings[si + 1][5]))
            if e_roof:
                e_roof[crease_layer] = 0.50
        if si in (2, 3, 4, 5, 8, 9, 10, 11):
            e_arch = bm.edges.get((rings[si][1], rings[si + 1][1]))
            if e_arch:
                e_arch[crease_layer] = 0.74
    # Crisp hatchback roof spoiler trailing edge (station 10 across r=5->6)
    e_spoil = bm.edges.get((rings[10][5], rings[10][6]))
    if e_spoil:
        e_spoil[crease_layer] = 0.65

    # ------------------------------------------------------------------
    # MODERN FLUSH-FRAMED WINDOWS (PAINTED A/C PILLARS + SLEEK DARK GASKETS)
    # Material indices: 0=VehiclePaint, 1=GlassDark, 2=TrimBlack, 3=UnderbodyDark
    # ------------------------------------------------------------------
    def carve_framed_window(face_list, pillar_margin=0.022, rubber_thick=0.010, glass_depth=-0.015,
                            keep_center_boundary=False, pillar_mat=0):
        valid = [f for f in face_list if f is not None and f.is_valid]
        if not valid:
            return
        if pillar_margin > 0.0:
            res_p = bmesh.ops.inset_region(
                bm, faces=valid, thickness=pillar_margin, depth=0.0,
                use_boundary=not keep_center_boundary, use_even_offset=True, use_relative_offset=False
            )
            for f in res_p["faces"]:
                f.material_index = pillar_mat
        res_r = bmesh.ops.inset_region(
            bm, faces=valid, thickness=rubber_thick, depth=-0.004,
            use_boundary=not keep_center_boundary, use_even_offset=True, use_relative_offset=False
        )
        for f in res_r["faces"]:
            f.material_index = 2  # TrimBlack gasket
        res_g = bmesh.ops.inset_region(
            bm, faces=valid, thickness=0.008, depth=glass_depth,
            use_boundary=not keep_center_boundary, use_even_offset=True, use_relative_offset=False
        )
        for f in res_g["faces"]:
            f.material_index = 2
        for f in valid:
            f.material_index = 1  # GlassDark
            for e in f.edges:
                e[crease_layer] = max(e[crease_layer], 0.60)

    # 1. Wide modern front windshield (stations 5->6->7, r=5->6)
    carve_framed_window(
        [quad_grid[(5, 5)], quad_grid[(6, 5)]],
        pillar_margin=0.022, rubber_thick=0.010, glass_depth=-0.015, keep_center_boundary=True
    )

    # 2. Sleek rear hatchback window (stations 10->11->12, r=5->6)
    carve_framed_window(
        [quad_grid[(10, 5)], quad_grid[(11, 5)]],
        pillar_margin=0.024, rubber_thick=0.011, glass_depth=-0.015, keep_center_boundary=True
    )

    # 3. Front Side Window (stations 6->7->8, r=3..4)
    carve_framed_window(
        [quad_grid[(6, 3)], quad_grid[(6, 4)], quad_grid[(7, 3)], quad_grid[(7, 4)]],
        pillar_margin=0.020, rubber_thick=0.010, glass_depth=-0.014, keep_center_boundary=False
    )

    # 4. Rear Side + Crossover Quarter Window (stations 8->9->10, r=3..4)
    carve_framed_window(
        [quad_grid[(8, 3)], quad_grid[(8, 4)], quad_grid[(9, 3)], quad_grid[(9, 4)]],
        pillar_margin=0.020, rubber_thick=0.010, glass_depth=-0.014, keep_center_boundary=False
    )

    obj = create_mesh_obj("TaxiBody", bm, parent=parent)
    obj.data.materials.append(mats["paint"])      # 0
    obj.data.materials.append(mats["glass"])      # 1
    obj.data.materials.append(mats["trim"])       # 2
    obj.data.materials.append(mats["underbody"])  # 3

    m = obj.modifiers.new("Mirror", 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = True
    m.merge_threshold = 0.004

    s = obj.modifiers.new("Subsurf", 'SUBSURF')
    s.levels = 2
    s.render_levels = 2
    set_smooth_all(obj)
    return obj


# ==============================================================================
# 4. MODERN EV CROSSOVER DETAILS: LOWER CLADDING, LED V-WING LIGHTBARS, SPOILER
# ==============================================================================

def build_suv_lower_cladding(parent, mats):
    """
    Sleek matte-black modern A-SUV lower skid valance (front, rear, side rockers,
    and contoured wheel-arch eyebrows — signature VF 5 / VF e34 crossover look!).
    Replaces vintage protruding bumpers completely!
    """
    # 1. Flush Front Lower Splitter & Air Dam
    bm_f = bmesh.new()
    pts_f = [
        Vector((0.00, -0.870, 0.192)),
        Vector((0.18, -0.862, 0.192)),
        Vector((0.32, -0.822, 0.190)),
        Vector((0.395, -0.748, 0.184)),
        Vector((0.415, -0.688, 0.178)),
    ]
    prof = [(-0.04, -0.042), (0.018, -0.038), (0.028, 0.008), (0.010, 0.038), (-0.04, 0.034)]
    rings = []
    for i, p in enumerate(pts_f):
        t = (pts_f[min(i + 1, len(pts_f) - 1)] - pts_f[max(i - 1, 0)]).normalized()
        out = Vector((t.y, -t.x, 0.0)).normalized()
        ring = []
        for dn, dz in prof:
            pos = p + out * dn + Vector((0.0, 0.0, dz))
            if i == 0:
                pos.x = 0.0
            ring.append(bm_f.verts.new(pos))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for j in range(len(prof)):
            jn = (j + 1) % len(prof)
            bm_f.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
    bm_f.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm_f, faces=bm_f.faces)
    o_f = create_mesh_obj("FrontLowerCladding", bm_f, parent=parent)
    assign_material(o_f, mats["trim"])
    m = o_f.modifiers.new("Mirror", 'MIRROR')
    m.use_axis = (True, False, False)
    m.use_clip = True
    s = o_f.modifiers.new("Subsurf", 'SUBSURF')
    s.levels = 1
    s.render_levels = 1
    set_smooth_all(o_f)

    # 2. Flush Rear Lower Diffuser Cladding (with silver skid accent plate)
    bm_r = bmesh.new()
    pts_r = [
        Vector((0.00, +0.862, 0.205)),
        Vector((0.18, +0.855, 0.205)),
        Vector((0.32, +0.818, 0.202)),
        Vector((0.388, +0.752, 0.195)),
        Vector((0.408, +0.695, 0.188)),
    ]
    r_rings = []
    for i, p in enumerate(pts_r):
        t = (pts_r[min(i + 1, len(pts_r) - 1)] - pts_r[max(i - 1, 0)]).normalized()
        out = Vector((-t.y, t.x, 0.0)).normalized()
        ring = []
        for dn, dz in prof:
            pos = p + out * dn + Vector((0.0, 0.0, dz))
            if i == 0:
                pos.x = 0.0
            ring.append(bm_r.verts.new(pos))
        r_rings.append(ring)
    for i in range(len(r_rings) - 1):
        for j in range(len(prof)):
            jn = (j + 1) % len(prof)
            bm_r.faces.new((r_rings[i][jn], r_rings[i + 1][jn], r_rings[i + 1][j], r_rings[i][j]))
    bm_r.faces.new(list(reversed(r_rings[-1])))
    bmesh.ops.recalc_face_normals(bm_r, faces=bm_r.faces)
    o_r = create_mesh_obj("RearLowerCladding", bm_r, parent=parent)
    assign_material(o_r, mats["trim"])
    mr = o_r.modifiers.new("Mirror", 'MIRROR')
    mr.use_axis = (True, False, False)
    mr.use_clip = True
    sr = o_r.modifiers.new("Subsurf", 'SUBSURF')
    sr.levels = 1
    sr.render_levels = 1
    set_smooth_all(o_r)

    # 3. Side Rocker Dark Trim Strip between front & rear arches
    bm_s = bmesh.new()
    bmesh.ops.create_cube(bm_s, size=1.0)
    for v in bm_s.verts:
        v.co.x = v.co.x * 0.036 + 0.415
        v.co.y = v.co.y * 0.62 + 0.01
        v.co.z = v.co.z * 0.048 + 0.168
    o_s = create_mesh_obj("SideRockerTrim", bm_s, parent=parent)
    assign_material(o_s, mats["trim"])
    ms = o_s.modifiers.new("Mirror", 'MIRROR')
    ms.use_axis = (True, False, False)
    ms.mirror_object = parent
    bs = o_s.modifiers.new("Bevel", 'BEVEL')
    bs.width = 0.008
    bs.segments = 2
    set_smooth_all(o_s)

    # 4. Crisp Contoured Black SUV Wheel-Arch Eyebrow Moldings (flush with rocker & fenders!)
    bm_a = bmesh.new()
    for yc in (-0.50, +0.52):
        segs = 12
        r_in = 0.202
        r_out = 0.226
        x_in = 0.408
        x_out = 0.448
        arch_rings = []
        for i in range(segs + 1):
            ang = math.radians(2.0 + 176.0 * i / segs)
            cy, cz = math.cos(ang), math.sin(ang)
            y_in = yc + r_in * cy
            z_in = 0.178 + r_in * cz
            y_out = yc + r_out * cy
            z_out = 0.178 + r_out * cz
            arch_rings.append([
                bm_a.verts.new(Vector((x_in, y_in, z_in))),
                bm_a.verts.new(Vector((x_out, y_in, z_in))),
                bm_a.verts.new(Vector((x_out - 0.008, y_out, z_out))),
                bm_a.verts.new(Vector((x_in, y_out, z_out))),
            ])
        for i in range(segs):
            for j in range(4):
                jn = (j + 1) % 4
                bm_a.faces.new((arch_rings[i][j], arch_rings[i + 1][j], arch_rings[i + 1][jn], arch_rings[i][jn]))
        bm_a.faces.new(arch_rings[0])
        bm_a.faces.new(list(reversed(arch_rings[-1])))
    bmesh.ops.recalc_face_normals(bm_a, faces=bm_a.faces)
    o_a = create_mesh_obj("WheelArchCladding", bm_a, parent=parent)
    assign_material(o_a, mats["trim"])
    ma = o_a.modifiers.new("Mirror", 'MIRROR')
    ma.use_axis = (True, False, False)
    ma.mirror_object = parent
    set_smooth_all(o_a)


def build_vietnam_ev_front_signature(parent, mats):
    """
    Signature Modern Vietnamese EV Front Fascia (VF 5 / VF e34 inspired!):
      - Sweeping Chrome & Glowing White LED V-Wing DRL Bar spanning nose width
      - Center stylized geometric V/Lotus chrome badge
      - Sleek dark lower front EV intake mesh
      - Modern split lower LED headlamp pods + amber turn accent nestled into bumper corners
    """
    # 1. Sweeping V-Wing Glowing LED Bar — curves tightly around rounded nose (zero overhang!)
    bm_v = bmesh.new()
    v_path = [
        Vector((0.000, -0.878, 0.348)),
        Vector((0.075, -0.868, 0.368)),
        Vector((0.185, -0.848, 0.384)),
        Vector((0.295, -0.808, 0.394)),
        Vector((0.368, -0.752, 0.394)),
    ]
    v_prof = [(-0.018, -0.011), (0.012, -0.009), (0.012, 0.009), (-0.018, 0.011)]
    rings = []
    for i, p in enumerate(v_path):
        t = (v_path[min(i + 1, len(v_path) - 1)] - v_path[max(i - 1, 0)]).normalized()
        out = Vector((t.y, -t.x, 0.0)).normalized()
        ring = []
        for dn, dz in v_prof:
            pos = p + out * dn + Vector((0.0, 0.0, dz))
            if i == 0:
                pos.x = 0.0
            ring.append(bm_v.verts.new(pos))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for j in range(4):
            jn = (j + 1) % 4
            f = bm_v.faces.new((rings[i][j], rings[i + 1][j], rings[i + 1][jn], rings[i][jn]))
            f.material_index = 0 if j == 1 else 1
    bm_v.faces.new(rings[-1]).material_index = 1
    bmesh.ops.recalc_face_normals(bm_v, faces=bm_v.faces)

    v_obj = create_mesh_obj("FrontLedWing", bm_v, parent=parent)
    v_obj.data.materials.append(mats["led_white"])
    v_obj.data.materials.append(mats["chrome"])
    mv = v_obj.modifiers.new("Mirror", 'MIRROR')
    mv.use_axis = (True, False, False)
    mv.use_clip = True
    set_smooth_all(v_obj)

    # 2. Modern Center Chrome Diamond/Shield Emblem flush at V apex
    bm_e = bmesh.new()
    ret_e = bmesh.ops.create_cone(bm_e, cap_ends=True, cap_tris=False, segments=6,
                                  radius1=0.032, radius2=0.026, depth=0.018)
    bmesh.ops.rotate(bm_e, verts=ret_e["verts"], cent=(0, 0, 0),
                     matrix=Matrix.Rotation(math.radians(90), 3, 'X'))
    bmesh.ops.translate(bm_e, verts=ret_e["verts"], vec=Vector((0.0, -0.885, 0.352)))
    e_obj = create_mesh_obj("FrontEmblem", bm_e, parent=parent)
    assign_material(e_obj, mats["chrome"])
    set_smooth_all(e_obj)

    # 3. Sleek Lower EV Air-Intake Trapezoid (dark honeycomb recess in lower bumper)
    bm_g = bmesh.new()
    bmesh.ops.create_cube(bm_g, size=1.0)
    for v in bm_g.verts:
        v.co.x *= 0.38 * (1.08 if v.co.z < 0 else 0.92)
        v.co.y *= 0.032
        v.co.z *= 0.064
        v.co.y += 0.028 * (v.co.x / 0.20) ** 2
        v.co += Vector((0.0, -0.875, 0.258))
    g_obj = create_mesh_obj("FrontLowerGrille", bm_g, parent=parent)
    assign_material(g_obj, mats["underbody"])
    bg = g_obj.modifiers.new("Bevel", 'BEVEL')
    bg.width = 0.008
    bg.segments = 2
    set_smooth_all(g_obj)

    # 4. Sleek Bright White LED Main Headlamp Pods with thin amber outer corner signal
    bm_hl = bmesh.new()
    bmesh.ops.create_cube(bm_hl, size=1.0)
    bmesh.ops.subdivide_edges(bm_hl, edges=list(bm_hl.edges), cuts=2, use_grid_fill=True)
    for v in bm_hl.verts:
        v.co.x *= 0.145
        v.co.y *= 0.034
        v.co.z *= 0.062
        t = max(0.0, v.co.x / 0.072)
        v.co.y += 0.034 * (t ** 1.5)
    bm_hl.faces.ensure_lookup_table()
    for f in bm_hl.faces:
        if f.normal.y < -0.35:
            # Bright LED white across 75% of lamp, crisp amber tip only on outer 25%!
            f.material_index = 1 if f.calc_center_median().x > 0.044 else 0
        else:
            f.material_index = 2
    hl_obj = create_mesh_obj("Headlamps", bm_hl, parent=parent, location=(0.278, -0.824, 0.304))
    hl_obj.rotation_euler = Euler((math.radians(-4), 0.0, math.radians(-20)), 'XYZ')
    hl_obj.data.materials.append(mats["led_white"])
    hl_obj.data.materials.append(mats["amber"])
    hl_obj.data.materials.append(mats["trim"])
    mhl = hl_obj.modifiers.new("Mirror", 'MIRROR')
    mhl.use_axis = (True, False, False)
    mhl.mirror_object = parent
    shl = hl_obj.modifiers.new("Subsurf", 'SUBSURF')
    shl.levels = 1
    shl.render_levels = 1
    set_smooth_all(hl_obj)


def build_vietnam_ev_rear_signature(parent, mats):
    """
    Signature Modern Vietnamese EV Rear Tailgate:
      - Full-width glowing ruby LED V-Wing lightbar sweeping across the hatch!
      - Corner taillight pods with dark housing
      - Sleek roof rear hatch spoiler & shark-fin antenna
    """
    # 1. Full-Width Glowing Ruby LED Rear V-Wing Lightbar — hugs curved tailgate flush!
    bm_r = bmesh.new()
    r_path = [
        Vector((0.000, +0.858, 0.402)),
        Vector((0.080, +0.850, 0.420)),
        Vector((0.195, +0.828, 0.432)),
        Vector((0.300, +0.788, 0.434)),
        Vector((0.362, +0.735, 0.430)),
    ]
    r_prof = [(-0.018, -0.015), (0.013, -0.014), (0.013, 0.014), (-0.018, 0.015)]
    rings = []
    for i, p in enumerate(r_path):
        t = (r_path[min(i + 1, len(r_path) - 1)] - r_path[max(i - 1, 0)]).normalized()
        out = Vector((-t.y, t.x, 0.0)).normalized()
        ring = []
        for dn, dz in r_prof:
            pos = p + out * dn + Vector((0.0, 0.0, dz))
            if i == 0:
                pos.x = 0.0
            ring.append(bm_r.verts.new(pos))
        rings.append(ring)
    for i in range(len(rings) - 1):
        for j in range(4):
            jn = (j + 1) % 4
            f = bm_r.faces.new((rings[i][jn], rings[i + 1][jn], rings[i + 1][j], rings[i][j]))
            f.material_index = 0 if j == 1 else 1  # Glowing ruby rear face, dark housing rim
    bm_r.faces.new(list(reversed(rings[-1]))).material_index = 1
    bmesh.ops.recalc_face_normals(bm_r, faces=bm_r.faces)

    r_obj = create_mesh_obj("RearLedWing", bm_r, parent=parent)
    r_obj.data.materials.append(mats["led_red"])
    r_obj.data.materials.append(mats["trim"])
    mr = r_obj.modifiers.new("Mirror", 'MIRROR')
    mr.use_axis = (True, False, False)
    mr.use_clip = True
    set_smooth_all(r_obj)

    # 2. Rear Hatch Roof Spoiler Lip (sporty crossover silhouette!)
    bm_sp = bmesh.new()
    bmesh.ops.create_cube(bm_sp, size=1.0)
    for v in bm_sp.verts:
        v.co.x *= 0.62 * (0.94 if v.co.y > 0 else 1.0)
        v.co.y *= 0.11
        v.co.z *= 0.032
        v.co.z -= 0.018 * (v.co.x / 0.31) ** 2
        if v.co.y > 0:
            v.co.z += 0.008
        v.co += Vector((0.0, +0.525, 0.738))
    sp_obj = create_mesh_obj("RearSpoiler", bm_sp, parent=parent)
    assign_material(sp_obj, mats["trim"])
    bsp = sp_obj.modifiers.new("Bevel", 'BEVEL')
    bsp.width = 0.008
    bsp.segments = 2
    set_smooth_all(sp_obj)

    # 3. Modern Roof Shark-Fin Antenna!
    bm_sf = bmesh.new()
    # Tapered aerodynamic fin profile
    v0 = bm_sf.verts.new(Vector((-0.014, -0.045, 0.0)))
    v1 = bm_sf.verts.new(Vector((+0.014, -0.045, 0.0)))
    v2 = bm_sf.verts.new(Vector((+0.018, +0.045, 0.0)))
    v3 = bm_sf.verts.new(Vector((-0.018, +0.045, 0.0)))
    v4 = bm_sf.verts.new(Vector((-0.005, +0.018, 0.048)))
    v5 = bm_sf.verts.new(Vector((+0.005, +0.018, 0.048)))
    v6 = bm_sf.verts.new(Vector((+0.007, +0.052, 0.045)))
    v7 = bm_sf.verts.new(Vector((-0.007, +0.052, 0.045)))
    bm_sf.faces.new((v0, v1, v5, v4))
    bm_sf.faces.new((v1, v2, v6, v5))
    bm_sf.faces.new((v2, v3, v7, v6))
    bm_sf.faces.new((v3, v0, v4, v7))
    bm_sf.faces.new((v4, v5, v6, v7))
    bm_sf.faces.new((v3, v2, v1, v0))
    bmesh.ops.recalc_face_normals(bm_sf, faces=bm_sf.faces)
    sf_obj = create_mesh_obj("SharkFinAntenna", bm_sf, parent=parent, location=(0.0, +0.40, 0.768))
    assign_material(sf_obj, mats["trim"])
    bsf = sf_obj.modifiers.new("Bevel", 'BEVEL')
    bsf.width = 0.004
    bsf.segments = 2
    set_smooth_all(sf_obj)


def build_side_mirrors_handles_wipers(parent, mats):
    """Modern aerodynamic side mirrors, sleek flush door handles, wipers & green taxi vacancy LED."""
    # 1. Side Mirrors
    bm = bmesh.new()
    ret = bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=1.0)
    for v in ret["verts"]:
        v.co.x *= 0.056
        v.co.y *= 0.034
        v.co.z *= 0.032
        if v.co.y > 0.011:
            v.co.y = 0.011
    bm.faces.ensure_lookup_table()
    for f in bm.faces:
        c = f.calc_center_median()
        f.material_index = 1 if (c.y > 0.009 and abs(c.x) < 0.042 and abs(c.z) < 0.022) else 0
    cap = create_mesh_obj("SideMirrors", bm, parent=parent, location=(0.458, -0.205, 0.514))
    cap.rotation_euler = Euler((0.0, 0.0, math.radians(-14)), 'XYZ')
    cap.data.materials.append(mats["paint"])
    cap.data.materials.append(mats["mirror"])
    m = cap.modifiers.new("Mirror", 'MIRROR')
    m.use_axis = (True, False, False)
    m.mirror_object = parent
    set_smooth_all(cap)

    bm_s = bmesh.new()
    ret_s = bmesh.ops.create_cube(bm_s, size=1.0)
    for v in ret_s["verts"]:
        v.co.x *= 0.068
        v.co.y *= 0.026
        v.co.z *= 0.020
        if v.co.x < 0:
            v.co.z -= 0.016
    stalk = create_mesh_obj("SideMirrorStalks", bm_s, parent=parent, location=(0.415, -0.205, 0.498))
    assign_material(stalk, mats["trim"])
    ms = stalk.modifiers.new("Mirror", 'MIRROR')
    ms.use_axis = (True, False, False)
    ms.mirror_object = parent
    set_smooth_all(stalk)

    # 2. Sleek Modern Door Handles (lean low-poly!)
    bm_h = bmesh.new()
    for hy in (+0.02, +0.28):
        ret_h = bmesh.ops.create_cube(bm_h, size=1.0)
        for v in ret_h["verts"]:
            v.co.x *= 0.020
            v.co.y *= 0.072
            v.co.z *= 0.016
            v.co += Vector((0.436, hy, 0.442))
    h_obj = create_mesh_obj("DoorHandles", bm_h, parent=parent)
    assign_material(h_obj, mats["chrome"])
    mh = h_obj.modifiers.new("Mirror", 'MIRROR')
    mh.use_axis = (True, False, False)
    mh.mirror_object = parent
    bh = h_obj.modifiers.new("Bevel", 'BEVEL')
    bh.width = 0.005
    bh.segments = 2
    set_smooth_all(h_obj)

    # 3. Twin Windshield Wipers
    bm_w = bmesh.new()
    for wx in (-0.11, +0.10):
        ret_w = bmesh.ops.create_cube(bm_w, size=1.0)
        for v in ret_w["verts"]:
            v.co.x *= 0.175
            v.co.y *= 0.012
            v.co.z *= 0.010
        bmesh.ops.rotate(bm_w, verts=ret_w["verts"], cent=(0, 0, 0),
                         matrix=Matrix.Rotation(math.radians(-10), 3, 'Z'))
        bmesh.ops.translate(bm_w, verts=ret_w["verts"], vec=Vector((wx, -0.365, 0.514)))
    wipers = create_mesh_obj("Wipers", bm_w, parent=parent)
    assign_material(wipers, mats["trim"])
    set_smooth_all(wipers)

    # 4. Glowing Green Saigon Taxi Vacancy Indicator Lamp tucked on passenger-side windshield corner!
    bm_v = bmesh.new()
    bmesh.ops.create_cube(bm_v, size=1.0)
    for v in bm_v.verts:
        v.co.x *= 0.056
        v.co.y *= 0.016
        v.co.z *= 0.028
    v_lamp = create_mesh_obj("VacancyLamp", bm_v, parent=parent, location=(-0.21, -0.325, 0.545))
    v_lamp.rotation_euler = Euler((math.radians(32), 0.0, 0.0), 'XYZ')
    assign_material(v_lamp, mats["vacancy_green"])


# ==============================================================================
# 5. AUTHENTIC SAIGON DOOR LIVERY ("XANH SG / 1900 8868"), 51H PLATES & WHITE TAXI CAP
# ==============================================================================

def build_saigon_door_livery(parent, mats):
    """
    Conformal transparent-alpha door livery decal on BOTH sides (left & right with
    separate non-mirrored UVs so "XANH SG" and "1900 8868" read LEFT-TO-RIGHT on BOTH doors!!).
    """
    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")

    ys = [-0.25, -0.10, +0.05, +0.20, +0.34]
    z0, z1 = 0.255, 0.422
    x_surf = 0.443

    # Right side (+X): looking at right door from +X, LEFT is +Y (rear), RIGHT is -Y (front)!
    # Wait: looking from +X toward origin, +Y is to the RIGHT (Wait: camera at +X looking -X:
    # Up is +Z, Forward is -X, so Right is +Y and Left is -Y! Let's verify: (-X) x (+Z) = +Y! YES!
    # So on +X door, -Y is LEFT (u=0) and +Y is RIGHT (u=1)!)
    cols_r = []
    for y in ys:
        cols_r.append((bm.verts.new(Vector((+x_surf, y, z0))),
                       bm.verts.new(Vector((+x_surf - 0.006, y, z1)))))
    for i in range(len(ys) - 1):
        u0 = i / (len(ys) - 1)
        u1 = (i + 1) / (len(ys) - 1)
        f = bm.faces.new((cols_r[i][0], cols_r[i + 1][0], cols_r[i + 1][1], cols_r[i][1]))
        for loop, uv in zip(f.loops, [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)]):
            loop[uv_layer].uv = uv

    # Left side (-X): looking from -X toward origin, Right is -Y and Left is +Y!
    # So on -X door, +Y is LEFT (u=0) and -Y is RIGHT (u=1) -> text reads forward on BOTH sides!
    cols_l = []
    for y in ys:
        cols_l.append((bm.verts.new(Vector((-x_surf, y, z0))),
                       bm.verts.new(Vector((-x_surf + 0.006, y, z1)))))
    for i in range(len(ys) - 1):
        u0 = 1.0 - i / (len(ys) - 1)
        u1 = 1.0 - (i + 1) / (len(ys) - 1)
        f = bm.faces.new((cols_l[i + 1][0], cols_l[i][0], cols_l[i][1], cols_l[i + 1][1]))
        for loop, uv in zip(f.loops, [(u1, 0.0), (u0, 0.0), (u0, 1.0), (u1, 1.0)]):
            loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = create_mesh_obj("SaigonDoorLivery", bm, parent=parent)
    assign_material(obj, mats["door_livery"])
    set_smooth_all(obj)


def build_license_plates(parent, mats):
    """Authentic HCMC yellow commercial license plates (51H 888.88) flush on front & rear."""
    def make_plate(name, loc, rot_z, rot_x=0.0):
        bm = bmesh.new()
        uv_layer = bm.loops.layers.uv.new("UVMap")
        pw, ph, pd = 0.150, 0.072, 0.012
        ret = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret["verts"]:
            v.co.x *= pw
            v.co.y *= pd
            v.co.z *= ph
        bm.faces.ensure_lookup_table()
        front_f = min(bm.faces, key=lambda f: f.calc_center_median().y)
        for f in bm.faces:
            f.material_index = 1
        front_f.material_index = 0
        for loop in front_f.loops:
            co = loop.vert.co
            loop[uv_layer].uv = ((co.x / pw) + 0.5, (co.z / ph) + 0.5)
        obj = create_mesh_obj(name, bm, parent=parent, location=loc)
        obj.rotation_euler = Euler((math.radians(rot_x), 0.0, math.radians(rot_z)), 'XYZ')
        obj.data.materials.append(mats["plate"])
        obj.data.materials.append(mats["trim"])
        return obj

    make_plate("LicensePlate_Front", (0.0, -0.896, 0.214), rot_z=0.0, rot_x=2.0)
    make_plate("LicensePlate_Rear", (0.0, +0.870, 0.305), rot_z=180.0, rot_x=-4.0)


def build_vietnam_taxi_roof_cap(parent, mats):
    """
    Modern sleek low-profile Vietnamese WHITE TAXI roof cap (inspired by Xanh SM & Vinasun):
    Wider, lower, more aerodynamic than an NYC yellow cube!
    """
    bm_pad = bmesh.new()
    ret_p = bmesh.ops.create_cube(bm_pad, size=1.0)
    for v in ret_p["verts"]:
        v.co.x *= 0.315
        v.co.y *= 0.115
        v.co.z *= 0.020
        v.co.z -= 0.012 * (v.co.x / 0.16) ** 2
    pad = create_mesh_obj("TaxiCapBase", bm_pad, parent=parent, location=(0.0, +0.08, 0.786))
    assign_material(pad, mats["trim"])
    bp = pad.modifiers.new("Bevel", 'BEVEL')
    bp.width = 0.007
    bp.segments = 2
    set_smooth_all(pad)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.new("UVMap")
    w_bot, w_top = 0.148, 0.122
    d_bot, d_top = 0.048, 0.024
    h = 0.084
    v_b = [
        bm.verts.new(Vector((-w_bot, -d_bot, 0.0))),
        bm.verts.new(Vector((+w_bot, -d_bot, 0.0))),
        bm.verts.new(Vector((+w_bot, +d_bot, 0.0))),
        bm.verts.new(Vector((-w_bot, +d_bot, 0.0))),
    ]
    v_t = [
        bm.verts.new(Vector((-w_top, -d_top, h))),
        bm.verts.new(Vector((+w_top, -d_top, h))),
        bm.verts.new(Vector((+w_top, +d_top, h))),
        bm.verts.new(Vector((-w_top, +d_top, h))),
    ]
    f_front = bm.faces.new((v_b[0], v_b[1], v_t[1], v_t[0]))
    f_right = bm.faces.new((v_b[1], v_b[2], v_t[2], v_t[1]))
    f_rear = bm.faces.new((v_b[2], v_b[3], v_t[3], v_t[2]))
    f_left = bm.faces.new((v_b[3], v_b[0], v_t[0], v_t[3]))
    f_top = bm.faces.new((v_t[0], v_t[1], v_t[2], v_t[3]))
    f_bot = bm.faces.new((v_b[3], v_b[2], v_b[1], v_b[0]))

    for f in (f_right, f_left, f_top, f_bot):
        f.material_index = 1  # VnTaxiCapBody
    f_front.material_index = 0  # VnTaxiCapFace
    f_rear.material_index = 0
    for f in (f_front, f_rear):
        for loop, uv in zip(f.loops, [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]):
            loop[uv_layer].uv = uv

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    sign = create_mesh_obj("TaxiCap", bm, parent=parent, location=(0.0, +0.08, 0.792))
    sign.data.materials.append(mats["taxi_cap_face"])
    sign.data.materials.append(mats["taxi_cap_body"])
    bs = sign.modifiers.new("Bevel", 'BEVEL')
    bs.width = 0.013
    bs.segments = 2
    set_smooth_all(sign)


# ==============================================================================
# 6. MODERN 2-TONE EV ALLOY WHEELS (EXACT AXLE PIVOTS + STEER PIVOTS)
# ==============================================================================

def create_wheel_mesh_data(mats):
    bm = bmesh.new()
    segs = 20
    R_outer = 0.178
    R_rim = 0.112
    half_w = 0.068

    tire_profile = [
        (-half_w * 0.90, R_rim),
        (-half_w * 1.00, R_rim + 0.024),
        (-half_w * 1.02, R_outer - 0.025),
        (-half_w * 0.80, R_outer - 0.005),
        (-half_w * 0.50, R_outer),
        (+half_w * 0.50, R_outer),
        (+half_w * 0.80, R_outer - 0.005),
        (+half_w * 1.02, R_outer - 0.025),
        (+half_w * 1.00, R_rim + 0.024),
        (+half_w * 0.90, R_rim),
    ]
    rings = []
    for i in range(segs):
        ang = 2.0 * math.pi * i / segs
        cy, cz = math.cos(ang), math.sin(ang)
        rings.append([bm.verts.new(Vector((px, pr * cy, pr * cz))) for px, pr in tire_profile])
    for i in range(segs):
        inext = (i + 1) % segs
        for j in range(len(tire_profile) - 1):
            f = bm.faces.new((rings[i][j], rings[inext][j], rings[inext][j + 1], rings[i][j + 1]))
            f.material_index = 0  # TireRubber

    # Sporty 2-tone rim barrel (dark inner pocket + bright machined outer lip!)
    rim_profile = [
        (+half_w * 0.90, R_rim),
        (+half_w * 0.96, R_rim - 0.004),
        (+half_w * 0.94, R_rim - 0.014),
        (+half_w * 0.44, R_rim - 0.022),
        (-half_w * 0.85, R_rim - 0.022),
        (-half_w * 0.90, R_rim),
    ]
    r_rings = []
    for i in range(segs):
        ang = 2.0 * math.pi * i / segs
        cy, cz = math.cos(ang), math.sin(ang)
        r_rings.append([bm.verts.new(Vector((px, pr * cy, pr * cz))) for px, pr in rim_profile])
    for i in range(segs):
        inext = (i + 1) % segs
        for j in range(len(rim_profile) - 1):
            f = bm.faces.new((r_rings[i][j], r_rings[inext][j], r_rings[inext][j + 1], r_rings[i][j + 1]))
            f.material_index = 1 if j in (0, 1) else 3

    # Dark sporty inner brake backing
    ret_disc = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16,
                                     radius1=R_rim - 0.020, radius2=R_rim - 0.020, depth=0.018)
    bmesh.ops.rotate(bm, verts=ret_disc["verts"], cent=(0, 0, 0),
                     matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    bmesh.ops.translate(bm, verts=ret_disc["verts"], vec=Vector((+0.008, 0, 0)))
    disc_set = set(ret_disc["verts"])
    for f in bm.faces:
        if all(v in disc_set for v in f.verts):
            f.material_index = 3  # BrakeDisc

    # 5 modern EV turbine-style machined spokes
    for k in range(5):
        ang = 2.0 * math.pi * k / 5.0
        ret_sp = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret_sp["verts"]:
            t = v.co.y + 0.5
            spoke_w = 0.030 * (1.0 - 0.18 * t)
            v.co.z = v.co.z * spoke_w + 0.012 * t  # slight dynamic EV turbine twist!
            v.co.y = 0.022 + t * (R_rim - 0.030)
            v.co.x = v.co.x * 0.016 + (0.050 - 0.012 * t)
        bmesh.ops.rotate(bm, verts=ret_sp["verts"], cent=(0, 0, 0),
                         matrix=Matrix.Rotation(ang, 3, 'X'))
        sp_set = set(ret_sp["verts"])
        for f in bm.faces:
            if all(v in sp_set for v in f.verts):
                f.material_index = 1  # RimAlloy

    # Center chrome cap
    ret_hub = bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14,
                                    radius1=0.033, radius2=0.025, depth=0.022)
    bmesh.ops.rotate(bm, verts=ret_hub["verts"], cent=(0, 0, 0),
                     matrix=Matrix.Rotation(math.radians(90), 3, 'Y'))
    bmesh.ops.translate(bm, verts=ret_hub["verts"], vec=Vector((+0.054, 0, 0)))
    hub_set = set(ret_hub["verts"])
    for f in bm.faces:
        if all(v in hub_set for v in f.verts):
            f.material_index = 2  # ChromeMetal

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("TaxiWheel_Mesh")
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    mesh.materials.append(mats["tire"])    # 0
    mesh.materials.append(mats["alloy"])   # 1
    mesh.materials.append(mats["chrome"])  # 2
    mesh.materials.append(mats["brake"])   # 3
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    return mesh


def build_wheels(root_parent, mats):
    wheel_mesh = create_wheel_mesh_data(mats)
    wheel_z = 0.178
    wheel_x = 0.376
    y_front = -0.50
    y_rear = +0.52

    specs = [
        ("Wheel_FR", (+wheel_x, y_front, wheel_z), False, True),
        ("Wheel_FL", (-wheel_x, y_front, wheel_z), True,  True),
        ("Wheel_RR", (+wheel_x, y_rear,  wheel_z), False, False),
        ("Wheel_RL", (-wheel_x, y_rear,  wheel_z), True,  False),
    ]

    for name, loc, flip_left, is_front in specs:
        if is_front:
            steer_empty = bpy.data.objects.new(name.replace("Wheel_", "SteerPivot_"), None)
            bpy.context.scene.collection.objects.link(steer_empty)
            steer_empty.parent = root_parent
            steer_empty.location = Vector(loc)
            w_parent = steer_empty
            w_loc = Vector((0.0, 0.0, 0.0))
        else:
            w_parent = root_parent
            w_loc = Vector(loc)

        w_obj = bpy.data.objects.new(name, wheel_mesh)
        bpy.context.scene.collection.objects.link(w_obj)
        w_obj.parent = w_parent
        w_obj.location = w_loc
        if flip_left:
            w_obj.rotation_euler = Euler((0.0, 0.0, math.pi), 'XYZ')


# ==============================================================================
# 7. ASSEMBLE & MERGE STATIC CHASSIS FOR ULTRA-LOW DRAW CALLS
# ==============================================================================

def build_saigon_ev_taxi():
    mats = create_materials()

    taxi_root = bpy.data.objects.new("SaigonTaxi_Root", None)
    bpy.context.scene.collection.objects.link(taxi_root)
    taxi_root.location = Vector((0.0, 0.0, 0.0))

    chassis = bpy.data.objects.new("ChassisGroup", None)
    bpy.context.scene.collection.objects.link(chassis)
    chassis.parent = taxi_root
    chassis.location = Vector((0.0, 0.0, 0.0))

    build_modern_ev_crossover_body(chassis, mats)
    build_suv_lower_cladding(chassis, mats)
    build_vietnam_ev_front_signature(chassis, mats)
    build_vietnam_ev_rear_signature(chassis, mats)
    build_side_mirrors_handles_wipers(chassis, mats)
    build_saigon_door_livery(chassis, mats)
    build_license_plates(chassis, mats)
    build_vietnam_taxi_roof_cap(chassis, mats)

    build_wheels(taxi_root, mats)
    return taxi_root


def join_static_chassis_for_export():
    """
    Applies modifiers and merges all static children of ChassisGroup into ONE `ChassisMesh`
    (preserving ALL material slots & UVs!) so draw calls drop dramatically in Three.js
    while keeping `ChassisGroup`, `SteerPivot_FL/FR`, and `Wheel_FL/FR/RL/RR` intact!
    """
    chassis = bpy.data.objects.get("ChassisGroup")
    static_parts = [c for c in chassis.children if c.type == 'MESH']
    if not static_parts:
        return

    # Ensure every static part has a UVMap layer before joining so UVs don't get dropped!
    for o in static_parts:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        for mod in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        if not o.data.uv_layers:
            o.data.uv_layers.new(name="UVMap")

    bpy.ops.object.select_all(action='DESELECT')
    for o in static_parts:
        o.select_set(True)
    # Put TaxiBody first as active so joined object keeps clean identity
    body = bpy.data.objects.get("TaxiBody") or static_parts[0]
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body.name = "ChassisMesh"
    body.data.name = "ChassisMesh_Data"
    set_smooth_all(body)


# ==============================================================================
# 8. STUDIO LIGHTING, 9-ANGLE RENDERS & GLB EXPORT
# ==============================================================================

def setup_studio_environment():
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 960
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass

    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.78, 0.85, 0.92, 1.0)
        bg.inputs["Strength"].default_value = 0.58

    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=8.0)
    ground = create_mesh_obj("_StudioGround", bm)
    gmat = bpy.data.materials.new("_StudioGroundMat")
    gbsdf = gmat.node_tree.nodes.get("Principled BSDF")
    gbsdf.inputs["Base Color"].default_value = (0.28, 0.30, 0.34, 1.0)
    gbsdf.inputs["Roughness"].default_value = 0.80
    assign_material(ground, gmat)

    def add_light(name, ltype, energy, color, loc, rot_deg, size=2.0):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == 'AREA':
            ldata.size = size
        elif ltype == 'SUN':
            ldata.angle = math.radians(3.5)
        lobj = bpy.data.objects.new(name, ldata)
        scene.collection.objects.link(lobj)
        lobj.location = Vector(loc)
        lobj.rotation_euler = Euler([math.radians(a) for a in rot_deg], 'XYZ')
        return lobj

    add_light("_KeySun", 'SUN', 3.4, (1.0, 0.96, 0.89), (3, -4, 5), (46, 0, 36))
    add_light("_SkyFill", 'AREA', 75.0, (0.76, 0.89, 1.0), (-3.0, -2.0, 3.2), (55, 0, -52), size=3.5)
    add_light("_RimLight", 'AREA', 95.0, (1.0, 0.95, 0.86), (2.2, 3.2, 2.4), (62, 0, 145), size=2.5)


def aim_camera(cam_obj, target_pt):
    direction = Vector(target_pt) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def render_beauty_views(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    scene = bpy.context.scene

    cam_data = bpy.data.cameras.new("_BenchCam")
    cam_obj = bpy.data.objects.new("_BenchCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    center = Vector((0.0, 0.0, 0.39))

    views = [
        ("01_front.png",          'ORTHO', ( 0.0, -4.0, 0.40), 1.48),
        ("02_rear.png",           'ORTHO', ( 0.0, +4.0, 0.40), 1.48),
        ("03_left.png",           'ORTHO', (-4.0,  0.0, 0.40), 2.25),
        ("04_right.png",          'ORTHO', (+4.0,  0.0, 0.40), 2.25),
        ("05_top.png",            'ORTHO', ( 0.0,  0.0, 4.50), 2.45),
        ("06_perspective.png",    'PERSP', ( 1.85, -2.15, 1.25), 55.0),
        ("07_gameplay_ortho.png", 'ORTHO', ( 2.80, -2.80, 3.10), 2.35),
    ]

    for fname, ctype, loc, val in views:
        cam_data.type = ctype
        if ctype == 'ORTHO':
            cam_data.ortho_scale = val
        else:
            cam_data.lens = val
        cam_obj.location = Vector(loc)
        if fname == "05_top.png":
            cam_obj.rotation_euler = Euler((0.0, 0.0, 0.0), 'XYZ')
        else:
            aim_camera(cam_obj, center)
        scene.render.filepath = os.path.join(out_dir, fname)
        bpy.ops.render.render(write_still=True)

    return cam_obj, cam_data, center


def render_clay_and_wireframe(out_dir, cam_obj, cam_data, center):
    scene = bpy.context.scene
    clay_mat = bpy.data.materials.new("_ClayMat")
    cbsdf = clay_mat.node_tree.nodes.get("Principled BSDF")
    cbsdf.inputs["Base Color"].default_value = (0.62, 0.64, 0.68, 1.0)
    cbsdf.inputs["Roughness"].default_value = 0.56

    taxi_objs = [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith("_")]
    unique_meshes = []
    seen = set()
    for o in taxi_objs:
        if o.data.name not in seen:
            seen.add(o.data.name)
            unique_meshes.append(o.data)

    for m in unique_meshes:
        m.materials.clear()
        m.materials.append(clay_mat)

    cam_data.type = 'PERSP'
    cam_data.lens = 55.0
    cam_obj.location = Vector((1.85, -2.15, 1.25))
    aim_camera(cam_obj, center)
    scene.render.filepath = os.path.join(out_dir, "08_clay.png")
    bpy.ops.render.render(write_still=True)

    wire_mat = bpy.data.materials.new("_WireMat")
    wbsdf = wire_mat.node_tree.nodes.get("Principled BSDF")
    wbsdf.inputs["Base Color"].default_value = (0.04, 0.06, 0.10, 1.0)
    wbsdf.inputs["Roughness"].default_value = 0.8

    for m in unique_meshes:
        m.materials.append(wire_mat)

    for o in taxi_objs:
        wm = o.modifiers.new("_BenchWire", 'WIREFRAME')
        wm.thickness = 0.0020
        wm.use_replace = False
        wm.material_offset = 1
        wm.use_boundary = True

    scene.render.filepath = os.path.join(out_dir, "09_wireframe.png")
    bpy.ops.render.render(write_still=True)


def collect_metrics_and_export_glb(glb_path, metrics_path):
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    taxi_root = bpy.data.objects.get("SaigonTaxi_Root")

    # Fit exact 1x2 tile clearance scale (0.86x)
    taxi_root.scale = Vector((0.86, 0.86, 0.86))
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action='DESELECT')
    def select_tree(obj):
        obj.select_set(True)
        for ch in obj.children:
            select_tree(ch)
    select_tree(taxi_root)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_verts = 0
    total_tris = 0
    min_co = Vector((1e9, 1e9, 1e9))
    max_co = Vector((-1e9, -1e9, -1e9))
    parts = []

    for o in bpy.context.selected_objects:
        if o.type == 'MESH':
            eo = o.evaluated_get(depsgraph)
            me = eo.to_mesh()
            me.calc_loop_triangles()
            nv = len(me.vertices)
            nt = len(me.loop_triangles)
            total_verts += nv
            total_tris += nt
            for v in me.vertices:
                w = o.matrix_world @ v.co
                min_co.x = min(min_co.x, w.x)
                min_co.y = min(min_co.y, w.y)
                min_co.z = min(min_co.z, w.z)
                max_co.x = max(max_co.x, w.x)
                max_co.y = max(max_co.y, w.y)
                max_co.z = max(max_co.z, w.z)
            parts.append({"name": o.name, "verts": nv, "tris": nt,
                          "materials": [m.name for m in o.data.materials if m]})
            eo.to_mesh_clear()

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

    taxi_root.scale = Vector((1.0, 1.0, 1.0))
    bpy.context.view_layer.update()

    metrics = {
        "total_vertices": total_verts,
        "total_triangles": total_tris,
        "bbox_blender_min": [round(min_co.x, 4), round(min_co.y, 4), round(min_co.z, 4)],
        "bbox_blender_max": [round(max_co.x, 4), round(max_co.y, 4), round(max_co.z, 4)],
        "dimensions_m": {
            "width_x": round(max_co.x - min_co.x, 4),
            "length_y": round(max_co.y - min_co.y, 4),
            "height_z": round(max_co.z - min_co.z, 4),
        },
        "glb_size_bytes": os.path.getsize(glb_path) if os.path.exists(glb_path) else 0,
        "parts": parts,
    }
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    print("BENCHMARK_METRICS:", json.dumps(metrics, indent=2))


def main():
    project_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    iter_tag = os.environ.get("TAXI_ITER", "v2_iter1")
    out_dir = os.path.join(project_root, ".harness-game", "memory", "benchmarks", "saigon-taxi", iter_tag)
    glb_path = os.path.join(project_root, "public", "assets", "models", "saigon_taxi_benchmark.glb")
    metrics_path = os.path.join(out_dir, "metrics.json")

    clear_scene()
    build_saigon_ev_taxi()
    # Merge static chassis children BEFORE rendering & export so both renders and GLB reflect final optimized mesh!
    join_static_chassis_for_export()
    setup_studio_environment()
    cam_obj, cam_data, center = render_beauty_views(out_dir)
    collect_metrics_and_export_glb(glb_path, metrics_path)
    render_clay_and_wireframe(out_dir, cam_obj, cam_data, center)


if __name__ == "__main__":
    main()
