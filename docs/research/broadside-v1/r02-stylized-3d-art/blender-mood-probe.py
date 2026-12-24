"""
Broadside Bay (broadside-v1) — R02 Blender 5.3.0 Stylized 3D Ocean & Toy-Armada Lighting Probe (v2)

Reproducibly sculpts 100% original Broadside Bay miniature toy-fleet prototypes with tapered
nautical hulls (Skydeck Monarch, Suncrest Ironclad, Reef Runner, Galehound, Skipjack), striped
harbor lighthouse island, stylized Gerstner-displaced ocean with noise-warped Wind Waker caustics
and shoreline foam, and renders 4 calibrated Super Bowl-grade visual proofs:
  1. screenshots/blender-diorama-day.png
  2. screenshots/blender-diorama-golden-hour.png
  3. screenshots/blender-diorama-storm.png
  4. screenshots/blender-fleet-silhouette-lineup.png

Run with:
  /Applications/Blender.app/Contents/MacOS/Blender --background --python \
    docs/research/broadside-v1/r02-stylized-3d-art/blender-mood-probe.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector

OUT_DIR = os.path.abspath("docs/research/broadside-v1/r02-stylized-3d-art/screenshots")
os.makedirs(OUT_DIR, exist_ok=True)


def hex_to_linear_rgba(hex_str, alpha=1.0):
    hex_str = hex_str.lstrip("#")
    r = int(hex_str[0:2], 16) / 255.0
    g = int(hex_str[2:4], 16) / 255.0
    b = int(hex_str[4:6], 16) / 255.0

    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_toy_material(name, hex_color, roughness=0.32, metallic=0.0, coat=0.30, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.16
    if emission_hex and emission_strength > 0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_ocean_material(name, deep_hex, shallow_hex, caustic_hex, foam_hex, island_xy=(-5.6, 3.8), fresnel_roughness=0.14):
    """Stylized Broadside Bay ocean: deep sapphire-to-turquoise gradient, organic warped caustics,
    crisp shoreline ring around the harbor island, and subtle stylized whitecap glints."""
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = fresnel_roughness
    bsdf.inputs["IOR"].default_value = 1.333
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.55
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.09
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.62

    geom = nodes.new("ShaderNodeNewGeometry")
    sep_xyz = nodes.new("ShaderNodeSeparateXYZ")
    links.new(geom.outputs["Position"], sep_xyz.inputs["Vector"])

    # Distance from bay center (0, 0) for tropical turquoise lagoon grading to deep sapphire
    center_dist = nodes.new("ShaderNodeVectorMath")
    center_dist.operation = "DISTANCE"
    center_dist.inputs[1].default_value = (-1.5, 0.8, 0.0)
    links.new(geom.outputs["Position"], center_dist.inputs[0])

    depth_range = nodes.new("ShaderNodeMapRange")
    depth_range.inputs["From Min"].default_value = 3.2
    depth_range.inputs["From Max"].default_value = 16.5
    depth_range.inputs["To Min"].default_value = 1.0
    depth_range.inputs["To Max"].default_value = 0.0
    depth_range.clamp = True
    links.new(center_dist.outputs["Value"], depth_range.inputs["Value"])

    # Distance from harbor island for crisp Wind Waker-inspired shoreline foam ring
    isl_dist = nodes.new("ShaderNodeVectorMath")
    isl_dist.operation = "DISTANCE"
    isl_dist.inputs[1].default_value = (island_xy[0], island_xy[1], 0.0)
    links.new(geom.outputs["Position"], isl_dist.inputs[0])

    # Noise warp so shoreline foam and caustics look organically hand-painted
    warp_noise = nodes.new("ShaderNodeTexNoise")
    warp_noise.inputs["Scale"].default_value = 1.65
    warp_noise.inputs["Detail"].default_value = 3.0
    links.new(geom.outputs["Position"], warp_noise.inputs["Vector"])

    warp_scale = nodes.new("ShaderNodeMath")
    warp_scale.operation = "MULTIPLY"
    warp_scale.inputs[1].default_value = 0.42
    links.new(warp_noise.outputs["Fac"], warp_scale.inputs[0])

    isl_warped = nodes.new("ShaderNodeMath")
    isl_warped.operation = "ADD"
    links.new(isl_dist.outputs["Value"], isl_warped.inputs[0])
    links.new(warp_scale.outputs["Value"], isl_warped.inputs[1])

    shore_ring = nodes.new("ShaderNodeValToRGB")
    shore_ring.color_ramp.elements[0].position = 0.0
    shore_ring.color_ramp.elements[0].color = (1, 1, 1, 1)
    e1 = shore_ring.color_ramp.elements.new(0.45)
    e1.color = (1, 1, 1, 1)
    shore_ring.color_ramp.elements[2].position = 0.56
    shore_ring.color_ramp.elements[2].color = (0, 0, 0, 1)

    shore_map = nodes.new("ShaderNodeMapRange")
    shore_map.inputs["From Min"].default_value = 3.15
    shore_map.inputs["From Max"].default_value = 4.25
    shore_map.clamp = True
    links.new(isl_warped.outputs["Value"], shore_map.inputs["Value"])
    links.new(shore_map.outputs["Result"], shore_ring.inputs["Fac"])

    # Organic warped Voronoi caustics (subtle underwater shimmer, not uniform tiles)
    vec_add = nodes.new("ShaderNodeVectorMath")
    vec_add.operation = "ADD"
    links.new(geom.outputs["Position"], vec_add.inputs[0])

    warp_vec = nodes.new("ShaderNodeVectorMath")
    warp_vec.operation = "SCALE"
    warp_vec.inputs["Scale"].default_value = 0.55
    links.new(warp_noise.outputs["Color"], warp_vec.inputs[0])
    links.new(warp_vec.outputs["Vector"], vec_add.inputs[1])

    voronoi = nodes.new("ShaderNodeTexVoronoi")
    voronoi.feature = "DISTANCE_TO_EDGE"
    voronoi.inputs["Scale"].default_value = 0.72
    links.new(vec_add.outputs["Vector"], voronoi.inputs["Vector"])

    caustic_ramp = nodes.new("ShaderNodeValToRGB")
    caustic_ramp.color_ramp.elements[0].position = 0.0
    caustic_ramp.color_ramp.elements[0].color = (1, 1, 1, 1)
    caustic_ramp.color_ramp.elements[1].position = 0.08
    caustic_ramp.color_ramp.elements[1].color = (0, 0, 0, 1)
    links.new(voronoi.outputs["Distance"], caustic_ramp.inputs["Fac"])

    # Multiply caustics by shallow factor so deep water stays rich velvety sapphire
    caustic_shallow = nodes.new("ShaderNodeMath")
    caustic_shallow.operation = "MULTIPLY"
    links.new(caustic_ramp.outputs["Color"], caustic_shallow.inputs[0])
    links.new(depth_range.outputs["Result"], caustic_shallow.inputs[1])

    caustic_weight = nodes.new("ShaderNodeMath")
    caustic_weight.operation = "MULTIPLY"
    caustic_weight.inputs[1].default_value = 0.24
    links.new(caustic_shallow.outputs["Value"], caustic_weight.inputs[0])

    # Crisp stylized crest whitecaps: wave height * high-frequency noise, hard stepped!
    crest_noise = nodes.new("ShaderNodeTexNoise")
    crest_noise.inputs["Scale"].default_value = 2.6
    crest_noise.inputs["Detail"].default_value = 4.0
    links.new(geom.outputs["Position"], crest_noise.inputs["Vector"])

    crest_height = nodes.new("ShaderNodeMapRange")
    crest_height.inputs["From Min"].default_value = 0.14
    crest_height.inputs["From Max"].default_value = 0.26
    crest_height.clamp = True
    links.new(sep_xyz.outputs["Z"], crest_height.inputs["Value"])

    crest_mul = nodes.new("ShaderNodeMath")
    crest_mul.operation = "MULTIPLY"
    links.new(crest_height.outputs["Result"], crest_mul.inputs[0])
    links.new(crest_noise.outputs["Fac"], crest_mul.inputs[1])

    crest_step = nodes.new("ShaderNodeMapRange")
    crest_step.inputs["From Min"].default_value = 0.44
    crest_step.inputs["From Max"].default_value = 0.54
    crest_step.clamp = True
    links.new(crest_mul.outputs["Value"], crest_step.inputs["Value"])

    # Combine shoreline ring + crest flecks
    foam_max = nodes.new("ShaderNodeMath")
    foam_max.operation = "MAXIMUM"
    links.new(shore_ring.outputs["Color"], foam_max.inputs[0])
    links.new(crest_step.outputs["Result"], foam_max.inputs[1])

    # Layer colors cleanly: deep sapphire -> shallow turquoise -> subtle caustics -> crisp foam
    mix_water = nodes.new("ShaderNodeMix")
    mix_water.data_type = "RGBA"
    mix_water.inputs[6].default_value = hex_to_linear_rgba(deep_hex)
    mix_water.inputs[7].default_value = hex_to_linear_rgba(shallow_hex)
    links.new(depth_range.outputs["Result"], mix_water.inputs[0])

    mix_caustic = nodes.new("ShaderNodeMix")
    mix_caustic.data_type = "RGBA"
    mix_caustic.inputs[7].default_value = hex_to_linear_rgba(caustic_hex)
    links.new(caustic_weight.outputs["Value"], mix_caustic.inputs[0])
    links.new(mix_water.outputs[2], mix_caustic.inputs[6])

    mix_foam = nodes.new("ShaderNodeMix")
    mix_foam.data_type = "RGBA"
    mix_foam.inputs[7].default_value = hex_to_linear_rgba(foam_hex)
    links.new(foam_max.outputs["Value"], mix_foam.inputs[0])
    links.new(mix_caustic.outputs[2], mix_foam.inputs[6])

    # Gentle stylized normal ripple
    ripple_noise = nodes.new("ShaderNodeTexNoise")
    ripple_noise.inputs["Scale"].default_value = 2.4
    ripple_noise.inputs["Detail"].default_value = 2.5
    ripple_noise.inputs["Roughness"].default_value = 0.4
    links.new(geom.outputs["Position"], ripple_noise.inputs["Vector"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.12
    bump.inputs["Distance"].default_value = 0.06
    links.new(ripple_noise.outputs["Fac"], bump.inputs["Height"])

    links.new(mix_foam.outputs[2], bsdf.inputs["Base Color"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def add_bevel(obj, width=0.05, segments=3):
    mod = obj.modifiers.new(name="Bevel", type="BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()


def make_tapered_hull(name, length, width, height, bow_taper, stern_taper, z_base, mat, parent=None, bevel=0.08):
    """Build a chunky, toy-like tapered boat hull with flared upper deck and curved prow."""
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)

    bm = bmesh.new()
    hl = length * 0.5
    hw = width * 0.5
    bow_x = hl
    shoulder_x = hl * (1.0 - bow_taper)
    stern_x = -hl
    quarter_x = -hl * (1.0 - stern_taper)

    # Bottom profile (slightly narrower for playful toy-boat tumblehome/flare)
    k = 0.78
    bot_pts = [
        (bow_x * 0.94, 0.0, z_base),
        (shoulder_x, hw * k, z_base),
        (quarter_x, hw * k, z_base),
        (stern_x * 0.96, hw * 0.58 * k, z_base),
        (stern_x * 0.96, -hw * 0.58 * k, z_base),
        (quarter_x, -hw * k, z_base),
        (shoulder_x, -hw * k, z_base),
    ]
    top_pts = [
        (bow_x, 0.0, z_base + height),
        (shoulder_x, hw, z_base + height),
        (quarter_x, hw, z_base + height),
        (stern_x, hw * 0.68, z_base + height),
        (stern_x, -hw * 0.68, z_base + height),
        (quarter_x, -hw, z_base + height),
        (shoulder_x, -hw, z_base + height),
    ]

    bot_v = [bm.verts.new(p) for p in bot_pts]
    top_v = [bm.verts.new(p) for p in top_pts]
    bm.faces.new(list(reversed(bot_v)))
    bm.faces.new(top_v)
    n = len(bot_v)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bot_v[i], bot_v[j], top_v[j], top_v[i]])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()

    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=3)
    if parent:
        obj.parent = parent
    return obj


def make_box(name, size, location, mat, parent=None, rot=(0, 0, 0), bevel=0.05):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=3)
    if parent:
        obj.parent = parent
    return obj


def make_cyl(name, radius, depth, location, mat, parent=None, rot=(0, 0, 0), verts=24, bevel=0.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=location, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if bevel > 0:
        add_bevel(obj, width=bevel, segments=2)
    if parent:
        obj.parent = parent
    return obj


def make_cone(name, r1, r2, depth, location, mat, parent=None, rot=(0, 0, 0), verts=28):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=location, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    if parent:
        obj.parent = parent
    return obj


def make_sphere(name, radius, location, mat, parent=None, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=radius, location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    if parent:
        obj.parent = parent
    return obj


def make_torus(name, major_r, minor_r, location, mat, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r, location=location, rotation=rot, major_segments=28, minor_segments=12
    )
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    if parent:
        obj.parent = parent
    return obj


def create_materials():
    return {
        "hull_navy": make_toy_material("HullNavy", "#153A63", roughness=0.30, coat=0.38),
        "hull_teal": make_toy_material("HullTeal", "#0D8799", roughness=0.28, coat=0.40),
        "hull_cream": make_toy_material("HullCream", "#FFF6E6", roughness=0.34, coat=0.30),
        "hull_coral": make_toy_material("HullCoral", "#E8553A", roughness=0.26, coat=0.44),
        "hull_amber": make_toy_material("HullAmber", "#F4A636", roughness=0.26, coat=0.45),
        "deck_teak": make_toy_material("DeckTeak", "#CC8E55", roughness=0.44, coat=0.14),
        "deck_slate": make_toy_material("DeckSlate", "#294666", roughness=0.38, coat=0.22),
        "brass": make_toy_material("WarmBrass", "#EAB84B", roughness=0.22, metallic=0.84, coat=0.28),
        "gold_glow": make_toy_material(
            "LanternGold", "#FFD166", roughness=0.16, emission_hex="#FFD166", emission_strength=4.5
        ),
        "foam": make_toy_material("FoamCream", "#F2FDFF", roughness=0.45, coat=0.12),
        "sand": make_toy_material("SunSand", "#F2D49C", roughness=0.62, coat=0.0),
        "cliff": make_toy_material("HarborCliff", "#8C7868", roughness=0.70, coat=0.0),
        "palm_leaf": make_toy_material("PalmEmerald", "#2CA36E", roughness=0.40, coat=0.18),
        "palm_trunk": make_toy_material("PalmTrunk", "#9E6A40", roughness=0.62, coat=0.0),
        "grid_line": make_toy_material(
            "GridGlow", "#D2FCFA", roughness=0.22, emission_hex="#9AF7F2", emission_strength=0.55
        ),
    }


def build_foam_collar(parent, length, width, mats):
    ring = make_torus(
        f"{parent.name}_Foam", major_r=1.0, minor_r=0.062, location=(0, 0, 0.03), mat=mats["foam"], parent=parent
    )
    ring.scale = (length * 0.54, width * 0.58, 0.28)
    bpy.ops.object.transform_apply(scale=True)


def build_skydeck_monarch(location, rot_z, mats):
    """5-cell Flagship Carrier: tapered sapphire hull, broad flight deck, painted stripes, twin bridge, mini aircraft."""
    root = bpy.data.objects.new("Skydeck_Monarch", None)
    bpy.context.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0, 0, rot_z)

    make_tapered_hull("Monarch_Hull", 4.35, 1.06, 0.42, 0.22, 0.14, 0.02, mats["hull_navy"], root, bevel=0.07)
    make_tapered_hull("Monarch_Stripe", 4.42, 1.10, 0.11, 0.21, 0.13, 0.34, mats["hull_cream"], root, bevel=0.03)
    make_box("Monarch_FlightDeck", (4.48, 1.24, 0.15), (-0.06, 0, 0.51), mats["deck_slate"], root, bevel=0.06)
    for x in (-1.65, -0.78, 0.08, 0.94, 1.72):
        make_box(f"Monarch_Dash_{x:.1f}", (0.46, 0.10, 0.03), (x, -0.10, 0.60), mats["brass"], root, bevel=0.01)
    make_box("Monarch_IslandBase", (1.22, 0.38, 0.56), (0.35, 0.40, 0.85), mats["hull_cream"], root, bevel=0.06)
    make_box("Monarch_BridgeTop", (0.84, 0.34, 0.26), (0.42, 0.40, 1.20), mats["hull_coral"], root, bevel=0.05)
    make_box("Monarch_Window", (0.72, 0.37, 0.12), (0.42, 0.40, 1.18), mats["gold_glow"], root, bevel=0.02)
    make_cyl("Monarch_Mast", 0.045, 0.72, (0.42, 0.40, 1.62), mats["brass"], root)
    make_box("Monarch_Radar", (0.38, 0.08, 0.12), (0.42, 0.40, 1.94), mats["brass"], root, bevel=0.02)
    for px in (-1.35, -0.45):
        make_box(f"Monarch_JetBody_{px:.1f}", (0.40, 0.14, 0.10), (px, -0.18, 0.65), mats["hull_coral"], root, bevel=0.03)
        make_box(f"Monarch_JetWing_{px:.1f}", (0.16, 0.42, 0.04), (px - 0.02, -0.18, 0.66), mats["hull_amber"], root, bevel=0.01)
    make_box("Monarch_Flag1", (0.30, 0.04, 0.18), (0.20, 0.40, 1.72), mats["hull_amber"], root, bevel=0.01)
    build_foam_collar(root, 4.55, 1.22, mats)
    return root


def build_suncrest_ironclad(location, rot_z, mats):
    """4-cell Dreadnought Cruiser: tapered teal hull, warm brass trim, dual rounded turrets, coral funnel."""
    root = bpy.data.objects.new("Suncrest_Ironclad", None)
    bpy.context.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0, 0, rot_z)

    make_tapered_hull("Ironclad_Hull", 3.55, 0.98, 0.44, 0.30, 0.18, 0.02, mats["hull_teal"], root, bevel=0.08)
    make_tapered_hull("Ironclad_Trim", 3.60, 1.02, 0.09, 0.30, 0.18, 0.38, mats["brass"], root, bevel=0.02)
    make_tapered_hull("Ironclad_Deck", 3.25, 0.84, 0.07, 0.28, 0.18, 0.46, mats["deck_teak"], root, bevel=0.02)
    make_box("Ironclad_Citadel", (1.16, 0.64, 0.46), (-0.05, 0, 0.74), mats["hull_cream"], root, bevel=0.08)
    make_box("Ironclad_Bridge", (0.60, 0.52, 0.28), (0.14, 0, 1.06), mats["hull_navy"], root, bevel=0.05)
    make_box("Ironclad_BridgeWin", (0.50, 0.54, 0.09), (0.14, 0, 1.08), mats["gold_glow"], root, bevel=0.01)
    make_cyl("Ironclad_Funnel", 0.19, 0.56, (-0.42, 0, 1.14), mats["hull_coral"], root)
    make_cyl("Ironclad_FunnelCap", 0.21, 0.12, (-0.42, 0, 1.42), mats["brass"], root)
    for tx, dir_sign in ((0.96, 1), (-1.04, -1)):
        make_sphere(f"Ironclad_Turret_{tx:.1f}", 0.22, (tx, 0, 0.63), mats["hull_cream"], root, scale=(1.1, 1.0, 0.78))
        for by in (-0.065, 0.065):
            make_cyl(
                f"Ironclad_Barrel_{tx:.1f}_{by:.2f}",
                0.038,
                0.42,
                (tx + dir_sign * 0.24, by, 0.67),
                mats["brass"],
                root,
                rot=(0, math.radians(82 * dir_sign), 0),
                bevel=0.01,
            )
    build_foam_collar(root, 3.62, 1.02, mats)
    return root


def build_reef_runner(location, rot_z, mats):
    """3-cell Deep Explorer Submarine: sunlit golden-amber teardrop hull, coral sail, glowing dome, brass periscope."""
    root = bpy.data.objects.new("Reef_Runner", None)
    bpy.context.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0, 0, rot_z)

    make_sphere("Sub_Hull", 0.44, (0, 0, 0.24), mats["hull_amber"], root, scale=(2.85, 0.90, 0.76))
    make_cyl("Sub_Band", 0.41, 0.16, (0.34, 0, 0.24), mats["hull_coral"], root, rot=(0, math.radians(90), 0))
    make_cyl("Sub_Tower", 0.25, 0.50, (0.16, 0, 0.64), mats["hull_coral"], root)
    make_sphere("Sub_Dome", 0.20, (0.16, 0, 0.90), mats["gold_glow"], root, scale=(1.0, 1.0, 0.72))
    make_cyl("Sub_ScopeV", 0.042, 0.36, (0.16, 0, 1.16), mats["brass"], root)
    make_cyl("Sub_ScopeH", 0.042, 0.20, (0.26, 0, 1.30), mats["brass"], root, rot=(0, math.radians(90), 0))
    make_box("Sub_DivePlane", (0.22, 0.92, 0.07), (0.16, 0, 0.62), mats["brass"], root, bevel=0.02)
    make_box("Sub_TailFin", (0.34, 0.08, 0.44), (-1.12, 0, 0.34), mats["hull_coral"], root, bevel=0.03)
    build_foam_collar(root, 2.75, 0.88, mats)
    return root


def build_galehound(location, rot_z, mats):
    """3-cell Swift Frigate: tapered cream-and-navy hull, tall brass mast, crisp sail, billowing coral pennant."""
    root = bpy.data.objects.new("Galehound", None)
    bpy.context.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0, 0, rot_z)

    make_tapered_hull("Gale_Keel", 2.72, 0.80, 0.17, 0.34, 0.18, 0.02, mats["hull_navy"], root, bevel=0.04)
    make_tapered_hull("Gale_Hull", 2.76, 0.82, 0.26, 0.34, 0.18, 0.18, mats["hull_cream"], root, bevel=0.06)
    make_tapered_hull("Gale_Deck", 2.48, 0.68, 0.06, 0.32, 0.18, 0.43, mats["deck_teak"], root, bevel=0.02)
    make_box("Gale_Cabin", (0.84, 0.52, 0.40), (-0.30, 0, 0.66), mats["hull_teal"], root, bevel=0.07)
    make_cyl("Gale_Mast", 0.042, 1.24, (0.04, 0, 1.08), mats["brass"], root)
    make_box("Gale_Sail", (0.09, 0.70, 0.60), (0.10, 0, 1.12), mats["hull_cream"], root, bevel=0.03)
    make_box("Gale_Pennant", (0.44, 0.05, 0.16), (-0.16, 0, 1.64), mats["hull_coral"], root, bevel=0.02)
    make_sphere("Gale_Turret", 0.17, (0.72, 0, 0.56), mats["brass"], root, scale=(1.0, 1.0, 0.8))
    make_cyl("Gale_Barrel", 0.038, 0.34, (0.92, 0, 0.60), mats["hull_navy"], root, rot=(0, math.radians(82), 0))
    build_foam_collar(root, 2.78, 0.84, mats)
    return root


def build_skipjack(location, rot_z, mats):
    """2-cell Patrol Gunboat: chunky tapered coral harbor skiff, cream cabin, amber life-ring, brass bow launcher."""
    root = bpy.data.objects.new("Skipjack", None)
    bpy.context.collection.objects.link(root)
    root.location = location
    root.rotation_euler = (0, 0, rot_z)

    make_tapered_hull("Skip_Hull", 1.86, 0.78, 0.36, 0.34, 0.16, 0.02, mats["hull_coral"], root, bevel=0.07)
    make_tapered_hull("Skip_Deck", 1.64, 0.64, 0.06, 0.32, 0.16, 0.37, mats["deck_teak"], root, bevel=0.02)
    make_box("Skip_Cabin", (0.68, 0.48, 0.38), (-0.24, 0, 0.60), mats["hull_cream"], root, bevel=0.07)
    make_box("Skip_Roof", (0.74, 0.54, 0.08), (-0.24, 0, 0.81), mats["hull_navy"], root, bevel=0.03)
    make_torus("Skip_LifeRing", 0.12, 0.042, (-0.24, 0.27, 0.56), mats["hull_amber"], root, rot=(math.radians(90), 0, 0))
    make_cyl("Skip_Launcher", 0.065, 0.32, (0.48, 0, 0.54), mats["brass"], root, rot=(0, math.radians(72), 0))
    build_foam_collar(root, 1.92, 0.82, mats)
    return root


def build_harbor_island(location, mats):
    """Terraced coastal harbor cliff with full Broadside Bay striped lighthouse, pier, palms, and buoy."""
    root = bpy.data.objects.new("Harbor_Island", None)
    bpy.context.collection.objects.link(root)
    root.location = location

    make_cyl("Island_Sandbar", 3.3, 0.36, (0, 0, 0.05), mats["sand"], root, verts=36, bevel=0.14)
    make_cyl("Island_Cliff1", 2.2, 0.96, (-0.15, 0.1, 0.50), mats["cliff"], root, verts=18, bevel=0.16)
    make_cyl("Island_Grass", 2.06, 0.22, (-0.15, 0.1, 0.98), mats["palm_leaf"], root, verts=24, bevel=0.08)

    lh_x, lh_y, lh_z = -0.25, 0.1, 1.08
    make_cone("LH_BaseCream", 0.66, 0.58, 0.60, (lh_x, lh_y, lh_z + 0.30), mats["hull_cream"], root)
    make_cone("LH_Stripe1", 0.58, 0.50, 0.54, (lh_x, lh_y, lh_z + 0.87), mats["hull_coral"], root)
    make_cone("LH_MidCream", 0.50, 0.43, 0.54, (lh_x, lh_y, lh_z + 1.41), mats["hull_cream"], root)
    make_cone("LH_Stripe2", 0.43, 0.37, 0.46, (lh_x, lh_y, lh_z + 1.91), mats["hull_coral"], root)
    make_cyl("LH_Gallery", 0.50, 0.15, (lh_x, lh_y, lh_z + 2.20), mats["hull_navy"], root)
    make_cyl("LH_Lantern", 0.34, 0.44, (lh_x, lh_y, lh_z + 2.49), mats["gold_glow"], root)
    make_cone("LH_Roof", 0.46, 0.04, 0.48, (lh_x, lh_y, lh_z + 2.94), mats["hull_coral"], root)

    make_box("Harbor_Pier", (2.0, 0.62, 0.14), (2.0, -0.55, 0.32), mats["deck_teak"], root, bevel=0.03)
    for px in (1.3, 2.0, 2.7):
        for py in (-0.78, -0.32):
            make_cyl(f"Pier_Post_{px}_{py}", 0.055, 0.72, (px, py, 0.10), mats["palm_trunk"], root, bevel=0.01)

    for idx, (px, py, pz, tilt) in enumerate(((1.12, 0.68, 1.08, 0.22), (-1.45, -0.78, 0.88, -0.24))):
        make_cyl(f"Palm_Trunk_{idx}", 0.10, 1.32, (px, py, pz + 0.60), mats["palm_trunk"], root, rot=(0, tilt, 0))
        top = (px + math.sin(tilt) * 0.62, py, pz + 1.26)
        for a in range(5):
            ang = a * (2 * math.pi / 5)
            make_box(
                f"Palm_Frond_{idx}_{a}",
                (0.88, 0.24, 0.07),
                (top[0] + math.cos(ang) * 0.42, top[1] + math.sin(ang) * 0.42, top[2] - 0.04),
                mats["palm_leaf"],
                root,
                rot=(0, 0.26, ang),
                bevel=0.03,
            )

    make_cyl("Buoy_Body", 0.20, 0.36, (3.45, 1.15, 0.18), mats["hull_coral"], root)
    make_sphere("Buoy_Glow", 0.095, (3.45, 1.15, 0.44), mats["gold_glow"], root)
    return root


def build_ocean_plane(ocean_mat):
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=128, y_subdivisions=128, size=140.0, location=(0, 0, 0))
    ocean = bpy.context.active_object
    ocean.name = "Stylized_Ocean"
    mesh = ocean.data
    for v in mesh.vertices:
        x, y = v.co.x, v.co.y
        dist = math.hypot(x, y)
        # Taper wave displacement gently toward far horizon for a crisp, cinematic ocean horizon
        atten = max(0.0, min(1.0, 1.0 - max(0.0, dist - 14.0) / 22.0))
        w1 = 0.14 * math.sin(x * 0.52 + y * 0.30)
        w2 = 0.08 * math.cos(x * 0.36 - y * 0.62 + 1.1)
        w3 = 0.05 * math.sin((x + y) * 1.05)
        v.co.z = (w1 + w2 + w3) * atten
    mesh.update()
    bpy.ops.object.shade_smooth()
    ocean.data.materials.append(ocean_mat)
    return ocean


def build_tactical_grid_markers(mats):
    root = bpy.data.objects.new("Tactical_Grid", None)
    bpy.context.collection.objects.link(root)
    size = 9.2
    step = size / 10.0
    half = size / 2.0
    for i in range(11):
        offset = -half + i * step
        thickness = 0.045 if i in (0, 10) else 0.016
        make_box(f"GridX_{i}", (size, thickness, 0.010), (0.6, offset - 0.3, 0.16), mats["grid_line"], root, bevel=0.0)
        make_box(f"GridY_{i}", (thickness, size, 0.010), (offset + 0.6, -0.3, 0.16), mats["grid_line"], root, bevel=0.0)
    return root


def configure_atmosphere(scene, mode, ocean_obj, island_xy=(-5.6, 3.8)):
    for obj in list(bpy.data.objects):
        if obj.type == "LIGHT":
            bpy.data.objects.remove(obj, do_unlink=True)

    world = scene.world or bpy.data.worlds.new("BroadsideWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    nt.links.new(tex_coord.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    if mode == "day":
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = hex_to_linear_rgba("#A8F0F7")
        ramp.color_ramp.elements[1].position = 0.45
        ramp.color_ramp.elements[1].color = hex_to_linear_rgba("#1E88D8")
        bg.inputs["Strength"].default_value = 1.0
        sun_rot = (math.radians(52), math.radians(14), math.radians(-38))
        sun_color = hex_to_linear_rgba("#FFF7E4")[:3]
        sun_energy = 4.6
        fill_color = hex_to_linear_rgba("#6FE8EE")[:3]
        fill_energy = 95.0
        ocean_mat = make_ocean_material(
            "Ocean_Day", "#0A568C", "#16C2C2", "#9CF8F8", "#F4FEFF", island_xy=island_xy, fresnel_roughness=0.14
        )
        scene.view_settings.exposure = 0.08

    elif mode == "golden-hour":
        # Keep zenith cool sapphire-teal so water stays vibrantly turquoise-sapphire,
        # while the low horizon glows honey-gold and warm sunlight gilds the toy fleet!
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = hex_to_linear_rgba("#FFD07A")
        mid = ramp.color_ramp.elements.new(0.16)
        mid.color = hex_to_linear_rgba("#52B8D8")
        ramp.color_ramp.elements[2].position = 0.50
        ramp.color_ramp.elements[2].color = hex_to_linear_rgba("#165A8E")
        bg.inputs["Strength"].default_value = 0.95
        sun_rot = (math.radians(64), math.radians(12), math.radians(-50))
        sun_color = hex_to_linear_rgba("#FFBA5A")[:3]
        sun_energy = 5.8
        fill_color = hex_to_linear_rgba("#38D6D4")[:3]
        fill_energy = 110.0
        ocean_mat = make_ocean_material(
            "Ocean_Golden", "#0A4A7C", "#12A8B2", "#FFE69C", "#FFF6DC", island_xy=island_xy, fresnel_roughness=0.13
        )
        scene.view_settings.exposure = 0.14

    else:  # storm
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = hex_to_linear_rgba("#4C829E")
        ramp.color_ramp.elements[1].position = 0.52
        ramp.color_ramp.elements[1].color = hex_to_linear_rgba("#0E2640")
        bg.inputs["Strength"].default_value = 0.78
        sun_rot = (math.radians(56), math.radians(-16), math.radians(-26))
        sun_color = hex_to_linear_rgba("#CBEAFF")[:3]
        sun_energy = 3.2
        fill_color = hex_to_linear_rgba("#38E4DE")[:3]
        fill_energy = 125.0
        ocean_mat = make_ocean_material(
            "Ocean_Storm", "#092948", "#13718A", "#7CF0F0", "#EBFCFF", island_xy=island_xy, fresnel_roughness=0.11
        )
        scene.view_settings.exposure = 0.22

    ocean_obj.data.materials.clear()
    ocean_obj.data.materials.append(ocean_mat)

    sun_data = bpy.data.lights.new(name=f"Sun_{mode}", type="SUN")
    sun_data.energy = sun_energy
    sun_data.color = sun_color
    sun_data.angle = math.radians(3.5)
    sun_obj = bpy.data.objects.new(name=f"Sun_{mode}", object_data=sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = sun_rot

    fill_data = bpy.data.lights.new(name=f"Fill_{mode}", type="AREA")
    fill_data.energy = fill_energy
    fill_data.color = fill_color
    fill_data.size = 11.0
    fill_obj = bpy.data.objects.new(name=f"Fill_{mode}", object_data=fill_data)
    bpy.context.collection.objects.link(fill_obj)
    fill_obj.location = (-7.5, -9.0, 6.5)
    direction = Vector((0.2, 0.0, 0.5)) - fill_obj.location
    fill_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

    beacon_data = bpy.data.lights.new(name=f"Beacon_{mode}", type="POINT")
    beacon_data.energy = 240.0 if mode == "storm" else (120.0 if mode == "golden-hour" else 40.0)
    beacon_data.color = hex_to_linear_rgba("#FFD166")[:3]
    beacon_data.shadow_soft_size = 0.55
    beacon_obj = bpy.data.objects.new(name=f"Beacon_{mode}", object_data=beacon_data)
    bpy.context.collection.objects.link(beacon_obj)
    beacon_obj.location = (island_xy[0] - 0.25, island_xy[1] + 0.1, 3.6)


def setup_camera(scene, location, target, lens=34.0, dof_fstop=None):
    for obj in list(bpy.data.objects):
        if obj.type == "CAMERA":
            bpy.data.objects.remove(obj, do_unlink=True)
    cam_data = bpy.data.cameras.new("DioramaCam")
    cam_data.lens = lens
    cam_obj = bpy.data.objects.new("DioramaCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(location)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    if dof_fstop is not None:
        cam_data.dof.use_dof = True
        cam_data.dof.focus_distance = direction.length
        cam_data.dof.aperture_fstop = dof_fstop
    scene.camera = cam_obj
    return cam_obj


def configure_render(scene, width=1024, height=576):
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 32
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass


def render_diorama_modes():
    clear_scene()
    scene = bpy.context.scene
    configure_render(scene, 1024, 576)
    mats = create_materials()

    island_xy = (-5.2, 4.4)
    ocean_mat = make_ocean_material("Ocean_Init", "#0A568C", "#16C2C2", "#9CF8F8", "#F4FEFF", island_xy=island_xy)
    ocean_obj = build_ocean_plane(ocean_mat)
    build_tactical_grid_markers(mats)
    build_harbor_island((island_xy[0], island_xy[1], 0.0), mats)

    # Cleanly separated 5-ship fleet across the 10x10 battle bay (zero collisions!)
    build_skydeck_monarch((2.3, 1.8, 0.02), math.radians(-16), mats)
    build_suncrest_ironclad((-1.6, -1.7, 0.02), math.radians(14), mats)
    build_reef_runner((3.2, -1.6, 0.02), math.radians(-28), mats)
    build_galehound((-2.4, 0.7, 0.02), math.radians(18), mats)
    build_skipjack((0.9, -3.5, 0.02), math.radians(8), mats)

    # Wider, elevated framing capturing full lighthouse roof + lantern + entire bay fleet!
    setup_camera(scene, location=(8.8, -11.6, 7.6), target=(-0.6, 0.9, 0.95), lens=32.0, dof_fstop=4.2)

    for mode in ("day", "golden-hour", "storm"):
        configure_atmosphere(scene, mode, ocean_obj, island_xy=island_xy)
        out_path = os.path.join(OUT_DIR, f"blender-diorama-{mode}.png")
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"[BLENDER-OK] Rendered {out_path}")


def render_silhouette_lineup():
    clear_scene()
    scene = bpy.context.scene
    configure_render(scene, 1120, 520)
    mats = create_materials()

    ocean_mat = make_ocean_material(
        "Ocean_Lineup", "#0A5C8F", "#1AC5C3", "#9BF7F7", "#F5FEFF", island_xy=(-30.0, 30.0), fresnel_roughness=0.15
    )
    ocean_obj = build_ocean_plane(ocean_mat)

    # Spacious two-tier showcase: back row large capital ships, front row nimble vessels (zero overlap!)
    build_skydeck_monarch((-2.8, 1.5, 0.04), math.radians(12), mats)
    build_suncrest_ironclad((2.9, 1.5, 0.04), math.radians(12), mats)
    build_reef_runner((-4.0, -1.4, 0.04), math.radians(12), mats)
    build_galehound((0.2, -1.4, 0.04), math.radians(12), mats)
    build_skipjack((3.9, -1.4, 0.04), math.radians(12), mats)

    configure_atmosphere(scene, "day", ocean_obj, island_xy=(-30.0, 30.0))
    setup_camera(scene, location=(0.2, -12.6, 7.0), target=(0.1, 0.0, 0.45), lens=38.0, dof_fstop=6.4)

    out_path = os.path.join(OUT_DIR, "blender-fleet-silhouette-lineup.png")
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    print(f"[BLENDER-OK] Rendered {out_path}")


if __name__ == "__main__":
    render_diorama_modes()
    render_silhouette_lineup()
    print("[BLENDER-DONE] All 4 R02 v2 lighting & silhouette proofs rendered.")
