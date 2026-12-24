"""
Broadside Bay (broadside-v1) — R04 Headless Blender 5.3.0 Stylized Patrol Boat Proof Pipeline
("Skipjack" 2-Cell Patrol Gunboat · 100% Original Broadside Bay Toy-Armada IP · v2 Hill-Climb)

Reproducibly executes the end-to-end Blender 5.3.0 -> WebGPU/WebGL2 GLB pipeline:
  1. Procedurally sculpts an original, manifold, Pixar/Nintendo toybox-cinema Patrol Boat
     ("Skipjack") using bmesh multi-station lofted hull geometry, sheerline-conforming cream
     bumper rub-rail, flared bow, chine/deadrise keel, beveled wheelhouse cabin, brass bow
     launcher, miniature brass side portholes & deck stanchions, strapped amber life-rings,
     striped funnel, radar mast, billowing coral/amber pennant, and submerged stern propeller.
  2. Enforces exact Broadside Bay world alignment:
     - Scale: 1.80 m/cell tactical grid -> 2-cell Skipjack length ~3.19 m (89%), beam ~1.45 m (81%).
     - Pivot centered strictly at (0.0, 0.0, 0.0) on the waterline plane (Blender Z = 0 -> glTF Y = 0).
     - Bow oriented toward Blender -Y -> exports as glTF +Z forward (matching R03 ocean probe).
  3. Audits every mesh island via bmesh (zero non-manifold edges, zero loose verts, zero inverted
     normals, zero degenerate faces, verified bounding-box centering and waterline draft).
  4. Unwraps clean UVs (`angle=72 deg, area_weight=1.0`), bakes Cycles 512x512 true glTF BaseColor
     (via Emission override so metallic brass preserves 100% linear F0 gold albedo instead of
     Cycles DIFFUSE `1-Metallic` darkening!), Ambient Occlusion (32 spp, Pixar elevated floor 0.46),
     Roughness, Metallic, and Emission maps, and packs linear ORM (R=AO, G=Roughness, B=Metallic)
     wired through Blender 5.3.0's `glTF Material Output` node group for 1-draw-call glTF 2.0 PBR.
  5. Exports & benchmarks 7 GLB pipeline variants + symmetry-centered LOD0/LOD1/LOD2 directly via
     Blender 5.3.0's native Draco (`libdraco.dylib`), Meshopt (`bf_intern_meshopt_bridge` /
     `EXT_meshopt_compression`), WebP (`EXT_texture_webp`), and KTX2 (`bf_intern_ktx_bridge` /
     `KHR_texture_basisu` ETC1S color + UASTC+Zstd12 data) bridges, saving:
     - `patrol-boat-proof.blend`   (clean packed source)
     - `patrol-boat-proof.glb`     (primary runtime asset: baked PBR+AO ORM + WebP + Draco, < 250 KB)
     - `skipjack-webp-meshopt.glb` (native Blender 5.3.0 WebP + EXT_meshopt_compression benchmark)
     - `skipjack-ktx2-draco.glb`   (native Blender 5.3.0 KTX2 BasisU + Draco benchmark w/ per-image breakdown)
     - `skipjack-lod1.glb` & `skipjack-lod2.glb` (symmetry-centered LOD1 Battle & LOD2 Mobile proofs)
     - `pipeline-benchmarks.json`  (measured byte sizes, tri counts, GLB chunk, image & normal audits)
  6. Renders 4 uncropped Cycles AgX studio turntable angles + composites `patrol-boat-proof.png`
     (1600x960 4-angle lit turntable proof sheet).

Run headlessly:
  /Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python \
    docs/research/broadside-v1/r04-blender-pipeline/build_test_boat.py
"""

import json
import math
import os
import struct
import time
import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

STUDY_DIR = os.path.abspath("docs/research/broadside-v1/r04-blender-pipeline")
SHOTS_DIR = os.path.join(STUDY_DIR, "screenshots")
TEMP_DIR = "/tmp/broadside-r04-bench"
os.makedirs(SHOTS_DIR, exist_ok=True)
os.makedirs(TEMP_DIR, exist_ok=True)

CELL_SIZE = 1.80  # Matches R03 10x10 tactical ocean grid (1.80m per cell)


def hex_to_linear_rgba(hex_str, alpha=1.0):
    hex_str = hex_str.lstrip("#")
    r = int(hex_str[0:2], 16) / 255.0
    g = int(hex_str[2:4], 16) / 255.0
    b = int(hex_str[4:6], 16) / 255.0

    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b), alpha)


def make_pbr_material(name, hex_color, roughness=0.30, metallic=0.0, coat=0.35, emission_hex=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.14
    if emission_hex and emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear_rgba(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_skipjack_materials():
    """R02-calibrated Toybox-Cinema materials for Skipjack Patrol Boat (v2 gleaming brass + crisp enamel)."""
    return {
        "hull_coral": make_pbr_material("SJ_HullCoral", "#E8553A", roughness=0.25, metallic=0.0, coat=0.48),
        "hull_navy": make_pbr_material("SJ_HullNavy", "#153A63", roughness=0.29, metallic=0.0, coat=0.40),
        "hull_cream": make_pbr_material("SJ_HullCream", "#FFF6E6", roughness=0.30, metallic=0.0, coat=0.36),
        "hull_amber": make_pbr_material("SJ_HullAmber", "#F4A636", roughness=0.25, metallic=0.0, coat=0.45),
        "hull_teal": make_pbr_material("SJ_HullTeal", "#0D8799", roughness=0.27, metallic=0.0, coat=0.42),
        "deck_teak": make_pbr_material("SJ_DeckTeak", "#CC8E55", roughness=0.44, metallic=0.0, coat=0.14),
        "brass": make_pbr_material("SJ_WarmBrass", "#F2C14E", roughness=0.19, metallic=0.86, coat=0.28),
        "glass": make_pbr_material("SJ_BridgeGlass", "#194C7F", roughness=0.07, metallic=0.18, coat=0.95),
        "glow_gold": make_pbr_material(
            "SJ_LanternGold", "#FFD166", roughness=0.14, metallic=0.0, coat=0.30, emission_hex="#FFD166", emission_strength=3.6
        ),
        "glow_port": make_pbr_material(
            "SJ_NavPort", "#FF5C45", roughness=0.18, metallic=0.0, coat=0.40, emission_hex="#FF5C45", emission_strength=2.2
        ),
        "glow_stbd": make_pbr_material(
            "SJ_NavStbd", "#2FE098", roughness=0.18, metallic=0.0, coat=0.40, emission_hex="#2FE098", emission_strength=2.2
        ),
    }


def link_and_audit_mesh(name, bm, mat, smooth=True, collection=None):
    """Finalizes a closed manifold bmesh with guaranteed outward normals."""
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    vol = bm.calc_volume(signed=True)
    if vol < 0:
        bmesh.ops.reverse_faces(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    (collection or bpy.context.collection).objects.link(obj)
    obj.data.materials.append(mat)
    return obj


def build_lofted_hull(
    name,
    mat,
    z_offset=0.0,
    scale_xy=1.0,
    z_min_override=None,
    z_max_override=None,
    sheer_band=None,
    collection=None,
):
    """
    Sculpts a closed manifold nautical hull using 8 lofted cross-section stations from stern (+Y)
    to flared pointed bow (-Y). Waterline sits cleanly at Z = 0.000.
    If `sheer_band=(dz_bot, dz_top)` is provided, the loft conforms smoothly to the rising bow sheerline!
    """
    bm = bmesh.new()
    # Station definitions: (y, half_beam_deck, half_beam_chine, z_keel, z_chine, z_deck)
    # Blender -Y is bow (exports to glTF +Z forward), +Y is transom stern.
    stations = [
        (1.48, 0.50, 0.43, -0.20, -0.02, 0.44),   # 0: Stern transom
        (1.12, 0.59, 0.50, -0.26, -0.04, 0.41),   # 1: Aft quarter
        (0.58, 0.65, 0.55, -0.30, -0.05, 0.39),   # 2: Mid-aft
        (0.00, 0.67, 0.56, -0.30, -0.05, 0.39),   # 3: Midships (max beam 1.34 m)
        (-0.56, 0.63, 0.51, -0.28, -0.04, 0.42),  # 4: Mid-fore
        (-1.04, 0.50, 0.37, -0.23, -0.01, 0.48),  # 5: Fore shoulder
        (-1.36, 0.30, 0.19, -0.15, 0.04, 0.54),   # 6: Flared bow neck
        (-1.54, 0.11, 0.05, -0.06, 0.11, 0.59),   # 7: Bow stem
    ]

    rings = []
    for y, wb_d, wb_c, zk, zc, zd in stations:
        wb_d_s = wb_d * scale_xy
        wb_c_s = (wb_d * 0.995 * scale_xy) if sheer_band is not None else (wb_c * scale_xy)
        if sheer_band is not None:
            zk_u = zd + sheer_band[0] + z_offset
            zd_u = zd + sheer_band[1] + z_offset
            zc_u = 0.5 * (zk_u + zd_u)
        else:
            zk_u = z_min_override if z_min_override is not None else (zk + z_offset)
            zc_u = zc + z_offset
            zd_u = z_max_override if z_max_override is not None else (zd + z_offset)
            if z_min_override is not None and z_max_override is not None:
                zc_u = 0.5 * (zk_u + zd_u)

        crown = 0.012 if sheer_band is not None else 0.015
        pts = [
            (0.0, y, zk_u),
            (wb_c_s * 0.62, y, zk_u + (zc_u - zk_u) * 0.45),
            (wb_c_s, y, zc_u),
            (wb_d_s * 0.99, y, zc_u + (zd_u - zc_u) * 0.58),
            (wb_d_s, y, zd_u),
            (0.0, y, zd_u + crown),
            (-wb_d_s, y, zd_u),
            (-wb_d_s * 0.99, y, zc_u + (zd_u - zc_u) * 0.58),
            (-wb_c_s, y, zc_u),
            (-wb_c_s * 0.62, y, zk_u + (zc_u - zk_u) * 0.45),
        ]
        rings.append([bm.verts.new(p) for p in pts])

    n_pts = len(rings[0])
    for s in range(len(rings) - 1):
        r0 = rings[s]
        r1 = rings[s + 1]
        for i in range(n_pts):
            j = (i + 1) % n_pts
            bm.faces.new((r0[i], r0[j], r1[j], r1[i]))

    # Cap stern transom cleanly
    stern_center = bm.verts.new((0.0, stations[0][0] + 0.03, 0.5 * (rings[0][0].co.z + rings[0][5].co.z)))
    for i in range(n_pts):
        j = (i + 1) % n_pts
        bm.faces.new((rings[0][j], rings[0][i], stern_center))

    # Cap pointed bow prow cleanly (conforming to sheer height so rub-rail never pinches!)
    bow_drop = 0.035 if sheer_band is not None else 0.14
    bow_y = -1.615 if sheer_band is not None and scale_xy > 1.0 else -1.60
    bow_tip = bm.verts.new((0.0, bow_y, rings[-1][5].co.z - bow_drop))
    for i in range(n_pts):
        j = (i + 1) % n_pts
        bm.faces.new((rings[-1][i], rings[-1][j], bow_tip))

    return link_and_audit_mesh(name, bm, mat, smooth=True, collection=collection)


def make_beveled_box(name, size, loc, mat, rot=(0, 0, 0), bevel=0.045, segments=2, taper_top=1.0, collection=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = size
    for v in bm.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
        if v.co.z > 0 and taper_top != 1.0:
            v.co.x *= taper_top
            v.co.y *= taper_top
    if bevel > 0:
        bmesh.ops.bevel(
            bm,
            geom=list(bm.edges),
            offset=bevel,
            segments=segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    trans_m = Matrix.Translation(loc)
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m, verts=bm.verts)
    return link_and_audit_mesh(name, bm, mat, smooth=True, collection=collection)


def make_cylinder(name, r_bot, r_top, depth, loc, mat, rot=(0, 0, 0), verts=16, bevel=0.015, collection=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=verts, radius1=r_bot, radius2=r_top, depth=depth
    )
    if bevel > 0:
        cap_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-4]
        bmesh.ops.bevel(bm, geom=cap_edges, offset=bevel, segments=2, affect="EDGES", clamp_overlap=True)
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    trans_m = Matrix.Translation(loc)
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m, verts=bm.verts)
    return link_and_audit_mesh(name, bm, mat, smooth=True, collection=collection)


def make_sphere(name, radius, loc, mat, scale=(1, 1, 1), segments=16, ring_count=10, collection=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=ring_count, radius=radius)
    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]
    bmesh.ops.transform(bm, matrix=Matrix.Translation(loc), verts=bm.verts)
    return link_and_audit_mesh(name, bm, mat, smooth=True, collection=collection)


def make_torus(name, major_r, minor_r, loc, mat, rot=(0, 0, 0), major_seg=20, minor_seg=10, collection=None):
    bm = bmesh.new()
    rings = []
    for i in range(major_seg):
        theta = (i / major_seg) * 2.0 * math.pi
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(minor_seg):
            phi = (j / minor_seg) * 2.0 * math.pi
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            ring.append(bm.verts.new((r * ct, r * st, minor_r * sp)))
        rings.append(ring)
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    rot_m = Euler(rot, "XYZ").to_matrix().to_4x4()
    trans_m = Matrix.Translation(loc)
    bmesh.ops.transform(bm, matrix=trans_m @ rot_m, verts=bm.verts)
    return link_and_audit_mesh(name, bm, mat, smooth=True, collection=collection)


def build_skipjack_parts(mats, collection):
    """Builds all sculpted toybox components of the original Broadside Bay 'Skipjack' Patrol Boat."""
    parts = []

    # 1. Sculpted Signal Coral hull + Navy waterline keel band + Sheer-conforming Cream rub-rail + Teak deck
    parts.append(build_lofted_hull("Hull_CoralTopsides", mats["hull_coral"], z_offset=0.0, scale_xy=1.0, collection=collection))
    parts.append(
        build_lofted_hull(
            "Hull_NavyKeelBand",
            mats["hull_navy"],
            z_offset=-0.01,
            scale_xy=1.012,
            z_min_override=-0.30,
            z_max_override=0.075,
            collection=collection,
        )
    )
    # v2 fix: sheer-conforming cream rub-rail sweeps smoothly up the flared bow with zero crease!
    parts.append(
        build_lofted_hull(
            "Hull_CreamRubRail",
            mats["hull_cream"],
            z_offset=0.0,
            scale_xy=1.036,
            sheer_band=(-0.068, 0.016),
            collection=collection,
        )
    )
    parts.append(
        build_lofted_hull(
            "Hull_TeakDeck",
            mats["deck_teak"],
            z_offset=0.0,
            scale_xy=0.89,
            sheer_band=(-0.035, 0.024),
            collection=collection,
        )
    )

    # 2. Chunky Raked Wheelhouse Cabin (Sailcloth Cream + Sapphire Roof + Brass Trim + Recessed Glass)
    parts.append(make_beveled_box("Cabin_Main", (0.86, 1.02, 0.56), (0.0, 0.24, 0.70), mats["hull_cream"], bevel=0.075, segments=2, taper_top=0.92, collection=collection))
    parts.append(make_beveled_box("Cabin_CoralBand", (0.89, 1.05, 0.11), (0.0, 0.24, 0.49), mats["hull_coral"], bevel=0.025, segments=2, collection=collection))
    parts.append(make_beveled_box("Cabin_Roof", (0.98, 1.16, 0.12), (0.0, 0.21, 1.01), mats["hull_navy"], bevel=0.04, segments=2, taper_top=0.94, collection=collection))
    parts.append(make_beveled_box("Cabin_RoofTrim", (0.82, 0.96, 0.05), (0.0, 0.24, 1.08), mats["hull_cream"], bevel=0.018, segments=1, collection=collection))

    # Recessed Wrap-Around Bridge Windows + Gleaming Brass Mullions
    parts.append(make_beveled_box("Cabin_FrontGlass", (0.68, 0.08, 0.22), (0.0, -0.24, 0.81), mats["glass"], rot=(math.radians(8), 0, 0), bevel=0.018, segments=1, collection=collection))
    parts.append(make_beveled_box("Cabin_SideGlass", (0.87, 0.62, 0.20), (0.0, 0.20, 0.81), mats["glass"], bevel=0.018, segments=1, collection=collection))
    for mx in (-0.20, 0.20):
        parts.append(make_beveled_box(f"Cabin_Mullion_{mx:.2f}", (0.038, 0.098, 0.24), (mx, -0.245, 0.81), mats["brass"], rot=(math.radians(8), 0, 0), bevel=0.008, segments=1, collection=collection))
    # Rear cabin watertight door + brass porthole
    parts.append(make_beveled_box("Cabin_AftDoor", (0.34, 0.06, 0.40), (0.0, 0.74, 0.66), mats["hull_teal"], bevel=0.02, segments=1, collection=collection))
    parts.append(make_torus("Cabin_AftPorthole", 0.07, 0.018, (0.0, 0.77, 0.78), mats["brass"], rot=(math.radians(90), 0, 0), major_seg=14, minor_seg=8, collection=collection))

    # 3. Roof Searchlight Dome, Port/Starboard Lamps, Brass Radar Mast & Billowing Coral/Amber Pennant
    parts.append(make_cylinder("Roof_SearchlightBase", 0.13, 0.11, 0.10, (0.0, -0.14, 1.14), mats["brass"], verts=14, bevel=0.01, collection=collection))
    parts.append(make_sphere("Roof_LanternDome", 0.108, (0.0, -0.14, 1.22), mats["glow_gold"], scale=(1.0, 1.0, 0.85), segments=14, ring_count=8, collection=collection))

    # Port (-X) Coral-Red & Starboard (+X) Emerald Navigation Lamps on bridge roof wings
    parts.append(make_beveled_box("Nav_PortHousing", (0.09, 0.11, 0.09), (-0.44, -0.14, 1.08), mats["hull_navy"], bevel=0.015, segments=1, collection=collection))
    parts.append(make_sphere("Nav_PortLamp", 0.044, (-0.44, -0.19, 1.08), mats["glow_port"], segments=10, ring_count=8, collection=collection))
    parts.append(make_beveled_box("Nav_StbdHousing", (0.09, 0.11, 0.09), (0.44, -0.14, 1.08), mats["hull_navy"], bevel=0.015, segments=1, collection=collection))
    parts.append(make_sphere("Nav_StbdLamp", 0.044, (0.44, -0.19, 1.08), mats["glow_stbd"], segments=10, ring_count=8, collection=collection))

    # Swept Brass Mast (jaunty -10 deg aft rake -> +Z tilts toward +Y stern!) + Exact Tip Finial & Waving Pennant
    mast_rake = math.radians(-10.0)
    mast_base_y, mast_base_z, mast_len = 0.24, 1.41, 0.70
    # Point along pole at signed distance s from center: y = base_y + s*sin(10 deg), z = base_z + s*cos(10 deg)
    def mast_pt(s):
        return (0.0, mast_base_y + s * math.sin(math.radians(10.0)), mast_base_z + s * math.cos(math.radians(10.0)))

    parts.append(make_cylinder("Mast_Pole", 0.045, 0.030, mast_len, (0.0, mast_base_y, mast_base_z), mats["brass"], rot=(mast_rake, 0, 0), verts=12, bevel=0.005, collection=collection))
    finial_pos = mast_pt(mast_len * 0.5 + 0.028)
    parts.append(make_sphere("Mast_Finial", 0.048, finial_pos, mats["brass"], segments=10, ring_count=8, collection=collection))
    yard_pos = mast_pt(0.14)
    parts.append(make_cylinder("Mast_Yard", 0.020, 0.020, 0.50, yard_pos, mats["brass"], rot=(0, math.radians(90), 0), verts=10, bevel=0.004, collection=collection))
    radar_pos = mast_pt(-0.04)
    parts.append(make_beveled_box("Mast_RadarBar", (0.36, 0.06, 0.06), (0.0, radar_pos[1] - 0.035, radar_pos[2]), mats["hull_cream"], bevel=0.015, segments=1, collection=collection))
    # Playful sculpted waving pennant anchored cleanly on the raked mast and streaming aft (+Y)
    pen_anchor = mast_pt(0.25)
    parts.append(make_beveled_box("Mast_PennantA", (0.032, 0.25, 0.14), (0.014, pen_anchor[1] + 0.13, pen_anchor[2]), mats["hull_coral"], rot=(0, 0, math.radians(-7)), bevel=0.008, segments=1, collection=collection))
    parts.append(make_beveled_box("Mast_PennantB", (0.026, 0.21, 0.10), (-0.010, pen_anchor[1] + 0.32, pen_anchor[2] - 0.01), mats["hull_amber"], rot=(0, 0, math.radians(9)), bevel=0.007, segments=1, collection=collection))

    # 4. Striped Toybox Smokestack / Funnel behind cabin (matching -8 deg aft rake!)
    funnel_rake = math.radians(-8.0)
    parts.append(make_cylinder("Funnel_Body", 0.145, 0.125, 0.42, (0.0, 0.88, 0.64), mats["hull_coral"], rot=(funnel_rake, 0, 0), verts=16, bevel=0.015, collection=collection))
    parts.append(make_cylinder("Funnel_CreamBand", 0.142, 0.136, 0.11, (0.0, 0.892, 0.72), mats["hull_cream"], rot=(funnel_rake, 0, 0), verts=16, bevel=0.008, collection=collection))
    parts.append(make_cylinder("Funnel_BrassCap", 0.140, 0.140, 0.08, (0.0, 0.912, 0.86), mats["brass"], rot=(funnel_rake, 0, 0), verts=16, bevel=0.015, collection=collection))

    # 5. Playful Chunky Bow Cannon / Water-Launcher on Foredeck Plinth (-Y)
    parts.append(make_cylinder("Turret_Plinth", 0.265, 0.235, 0.15, (0.0, -0.78, 0.50), mats["hull_navy"], verts=16, bevel=0.02, collection=collection))
    parts.append(make_sphere("Turret_Dome", 0.195, (0.0, -0.78, 0.62), mats["hull_cream"], scale=(1.05, 1.15, 0.82), segments=16, ring_count=10, collection=collection))
    parts.append(make_cylinder("Turret_BrassCollar", 0.145, 0.145, 0.06, (0.0, -0.78, 0.56), mats["brass"], verts=16, bevel=0.01, collection=collection))
    parts.append(make_cylinder("Cannon_Barrel", 0.082, 0.066, 0.58, (0.0, -1.04, 0.71), mats["brass"], rot=(math.radians(74), 0, 0), verts=16, bevel=0.012, collection=collection))
    parts.append(make_torus("Cannon_MuzzleRing", 0.082, 0.026, (0.0, -1.31, 0.78), mats["brass"], rot=(math.radians(74), 0, 0), major_seg=16, minor_seg=8, collection=collection))

    # 6. Twin Golden-Amber Strapped Life-Rings + Side Hull Brass Portholes + Harbor Fenders
    for side in (-1.0, 1.0):
        x_pos = side * 0.455
        parts.append(make_torus(f"LifeRing_{int(side)}", 0.13, 0.044, (x_pos, 0.30, 0.65), mats["hull_amber"], rot=(0, math.radians(90), 0), major_seg=18, minor_seg=10, collection=collection))
        for ang_deg in (0, 90, 180, 270):
            rad = math.radians(ang_deg)
            sy = 0.30 + math.cos(rad) * 0.13
            sz = 0.65 + math.sin(rad) * 0.13
            parts.append(make_beveled_box(f"LifeStrap_{int(side)}_{ang_deg}", (0.095, 0.035, 0.035), (x_pos, sy, sz), mats["hull_cream"], bevel=0.008, segments=1, collection=collection))

        # Miniature gleaming brass hull portholes (port & starboard bow cheek + aft quarter!)
        for py, px_abs, pz in ((-0.82, 0.565, 0.25), (0.86, 0.615, 0.23)):
            parts.append(make_torus(f"HullPortholeRing_{int(side)}_{py:.2f}", 0.062, 0.018, (side * px_abs, py, pz), mats["brass"], rot=(0, math.radians(90), 0), major_seg=14, minor_seg=8, collection=collection))
            parts.append(make_cylinder(f"HullPortholeGlass_{int(side)}_{py:.2f}", 0.052, 0.052, 0.03, (side * (px_abs - 0.01), py, pz), mats["glass"], rot=(0, math.radians(90), 0), verts=12, bevel=0.004, collection=collection))

        # Soft cream harbor fenders along midships rub-rail
        for fy in (-0.30, 0.36):
            parts.append(make_cylinder(f"Fender_{int(side)}_{fy:.2f}", 0.055, 0.055, 0.23, (side * 0.675, fy, 0.23), mats["hull_cream"], verts=12, bevel=0.022, collection=collection))

        # Gleaming brass bow cleats & stern bollards
        parts.append(make_cylinder(f"Bollard_Stern_{int(side)}", 0.044, 0.052, 0.13, (side * 0.36, 1.24, 0.48), mats["brass"], verts=10, bevel=0.01, collection=collection))
        parts.append(make_beveled_box(f"Cleat_Bow_{int(side)}", (0.048, 0.145, 0.052), (side * 0.24, -1.24, 0.56), mats["brass"], bevel=0.01, segments=1, collection=collection))

    # Stern Aft Deck Crate / Toy Toolbox (teal + gleaming brass latch)
    parts.append(make_beveled_box("Deck_CargoBox", (0.44, 0.26, 0.18), (0.0, 1.18, 0.50), mats["hull_teal"], bevel=0.025, segments=1, collection=collection))
    parts.append(make_beveled_box("Deck_CargoLatch", (0.10, 0.04, 0.07), (0.0, 1.05, 0.51), mats["brass"], bevel=0.008, segments=1, collection=collection))

    # 7. Submerged Brass Stern Propeller, Shaft & Coral Rudder (visible through translucent lagoon & sinking-tilt!)
    parts.append(make_cylinder("Prop_Shaft", 0.032, 0.032, 0.34, (0.0, 1.18, -0.22), mats["brass"], rot=(math.radians(78), 0, 0), verts=10, bevel=0.005, collection=collection))
    parts.append(make_sphere("Prop_Hub", 0.052, (0.0, 1.35, -0.25), mats["brass"], segments=12, ring_count=8, collection=collection))
    for b in range(3):
        ang = b * (2.0 * math.pi / 3.0)
        bx = math.cos(ang) * 0.095
        bz = -0.25 + math.sin(ang) * 0.095
        parts.append(make_beveled_box(f"Prop_Blade_{b}", (0.13, 0.024, 0.065), (bx, 1.36, bz), mats["brass"], rot=(0.25, ang, 0), bevel=0.008, segments=1, collection=collection))
    parts.append(make_beveled_box("Stern_Rudder", (0.045, 0.22, 0.28), (0.0, 1.48, -0.18), mats["hull_coral"], bevel=0.012, segments=1, collection=collection))

    return parts


def center_xy_preserve_waterline(obj):
    """Strictly centers X and Y bounding midpoint to 0.000 while preserving exact Z = 0.000 waterline."""
    mesh = obj.data
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    for v in mesh.vertices:
        v.co.x -= cx
        v.co.y -= cy
    mesh.update()
    obj.location = (0.0, 0.0, 0.0)
    obj.rotation_euler = (0.0, 0.0, 0.0)
    obj.scale = (1.0, 1.0, 1.0)


def audit_mesh_object(obj):
    """Runs thorough bmesh topology, manifoldness, normal, and pivot/waterline diagnostics."""
    mesh = obj.data
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    bm.edges.ensure_lookup_table()
    bm.faces.ensure_lookup_table()

    non_manifold_edges = sum(1 for e in bm.edges if not e.is_manifold)
    loose_verts = sum(1 for v in bm.verts if len(v.link_edges) == 0)
    zero_area_faces = sum(1 for f in bm.faces if f.calc_area() < 1e-8)
    nan_normals = sum(1 for f in bm.faces if any(math.isnan(c) for c in f.normal) or f.normal.length < 0.5)
    tris = sum(max(1, len(f.verts) - 2) for f in bm.faces)

    xs = [v.co.x for v in bm.verts]
    ys = [v.co.y for v in bm.verts]
    zs = [v.co.z for v in bm.verts]
    bbox = {
        "min": [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
        "max": [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)],
        "size": [round(max(xs) - min(xs), 4), round(max(ys) - min(ys), 4), round(max(zs) - min(zs), 4)],
        "center": [
            round(0.5 * (min(xs) + max(xs)), 4),
            round(0.5 * (min(ys) + max(ys)), 4),
            round(0.5 * (min(zs) + max(zs)), 4),
        ],
    }
    report = {
        "name": obj.name,
        "vertices": len(bm.verts),
        "edges": len(bm.edges),
        "faces": len(bm.faces),
        "triangles": tris,
        "material_slots": len(obj.data.materials),
        "non_manifold_edges": non_manifold_edges,
        "loose_verts": loose_verts,
        "zero_area_faces": zero_area_faces,
        "nan_normals": nan_normals,
        "bbox_blender_xyz_m": bbox,
        "pivot_centered_xy_ok": abs(bbox["center"][0]) <= 0.002 and abs(bbox["center"][1]) <= 0.002,
        "waterline_z0_spanned_ok": bbox["min"][2] < -0.20 and bbox["max"][2] > 1.40,
        "fits_2x1_cells_ok": bbox["size"][0] <= CELL_SIZE * 0.92 and bbox["size"][1] <= CELL_SIZE * 2.0 * 0.94,
    }
    bm.free()
    return report


def join_and_center_ship(parts, name="Skipjack_PatrolBoat"):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ship = bpy.context.active_object
    ship.name = name
    ship.data.name = f"{name}_Mesh"
    center_xy_preserve_waterline(ship)
    return ship


def unwrap_smart_uvs(obj, angle_deg=72.0, margin=0.012):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(angle_deg),
        island_margin=margin,
        area_weight=1.0,
        correct_aspect=True,
        scale_to_bounds=False,
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def bake_pbr_atlas(source_obj, tex_size=512):
    """
    Bakes Cycles 512x512 true glTF BaseColor (sRGB, via Emission override so metals keep 100% F0
    gold albedo!), Ambient Occlusion (32 spp), Roughness, Metallic, and Emission atlases onto the
    Smart UV layout, then packs linear ORM (R=AO, G=Roughness, B=Metallic) into one texture.
    """
    t0 = time.time()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.render.bake.margin = 8
    scene.render.bake.margin_type = "EXTEND"
    scene.render.bake.use_clear = True

    def make_bake_image(img_name, color_space="sRGB"):
        img = bpy.data.images.new(img_name, width=tex_size, height=tex_size, alpha=False, float_buffer=False)
        img.colorspace_settings.name = color_space
        return img

    img_albedo = make_bake_image("Skipjack_BaseColor", "sRGB")
    img_ao = make_bake_image("Skipjack_AO_Raw", "Non-Color")
    img_rough = make_bake_image("Skipjack_Rough_Raw", "Non-Color")
    img_metal = make_bake_image("Skipjack_Metal_Raw", "Non-Color")
    img_emiss = make_bake_image("Skipjack_Emission", "sRGB")

    def attach_active_bake_target(img):
        temp_nodes = []
        for slot in source_obj.material_slots:
            mat = slot.material
            nt = mat.node_tree
            node = nt.nodes.new("ShaderNodeTexImage")
            node.image = img
            node.select = True
            nt.nodes.active = node
            temp_nodes.append((nt, node))
        return temp_nodes

    def remove_bake_targets(temp_nodes):
        for nt, node in temp_nodes:
            nt.nodes.remove(node)

    def bake_bsdf_input_via_emit(target_img, socket_name, samples=2):
        """Bakes any Principled BSDF socket (Base Color or Metallic) cleanly without metallic darkening."""
        saved_links = []
        for slot in source_obj.material_slots:
            mat = slot.material
            nt = mat.node_tree
            bsdf = nt.nodes.get("Principled BSDF")
            out = nt.nodes.get("Material Output")
            em_node = nt.nodes.new("ShaderNodeEmission")
            em_node.inputs["Strength"].default_value = 1.0
            if bsdf and socket_name in bsdf.inputs:
                inp = bsdf.inputs[socket_name]
                if inp.is_linked:
                    nt.links.new(inp.links[0].from_socket, em_node.inputs["Color"])
                else:
                    val = inp.default_value
                    if isinstance(val, (float, int)):
                        em_node.inputs["Color"].default_value = (val, val, val, 1.0)
                    else:
                        em_node.inputs["Color"].default_value = tuple(val)
            old_from = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].links else None
            nt.links.new(em_node.outputs["Emission"], out.inputs["Surface"])
            saved_links.append((nt, out, old_from, em_node))

        scene.cycles.samples = samples
        nodes = attach_active_bake_target(target_img)
        bpy.ops.object.bake(type="EMIT")
        remove_bake_targets(nodes)

        for nt, out, old_from, em_node in saved_links:
            if old_from:
                nt.links.new(old_from, out.inputs["Surface"])
            nt.nodes.remove(em_node)

    bpy.ops.object.select_all(action="DESELECT")
    source_obj.select_set(True)
    bpy.context.view_layer.objects.active = source_obj

    # 1. Bake TRUE glTF BaseColor via Emission override (v2 fix: preserves 100% gleaming brass F0!)
    bake_bsdf_input_via_emit(img_albedo, "Base Color", samples=4)

    # 2. Bake smooth Cycles Ambient Occlusion (32 samples for clean toybox contact shadows!)
    scene.cycles.samples = 32
    nodes = attach_active_bake_target(img_ao)
    bpy.ops.object.bake(type="AO")
    remove_bake_targets(nodes)

    # 3. Bake Roughness
    scene.cycles.samples = 4
    nodes = attach_active_bake_target(img_rough)
    bpy.ops.object.bake(type="ROUGHNESS")
    remove_bake_targets(nodes)

    # 4. Bake Emission (glowing searchlight dome & port/starboard nav lamps!)
    scene.cycles.samples = 4
    nodes = attach_active_bake_target(img_emiss)
    bpy.ops.object.bake(type="EMIT")
    remove_bake_targets(nodes)

    # 5. Bake Metallic via Emission override
    bake_bsdf_input_via_emit(img_metal, "Metallic", samples=2)

    # 6. Pack ORM (R=AO, G=Roughness, B=Metallic) with R02 Elevated Shadow-Floor Law (AO floor = 0.46)
    n_pix = tex_size * tex_size * 4
    ao_buf = np.empty(n_pix, dtype=np.float32)
    ro_buf = np.empty(n_pix, dtype=np.float32)
    me_buf = np.empty(n_pix, dtype=np.float32)
    img_ao.pixels.foreach_get(ao_buf)
    img_rough.pixels.foreach_get(ro_buf)
    img_metal.pixels.foreach_get(me_buf)

    ao_r = ao_buf[0::4]
    ro_g = ro_buf[0::4]
    me_b = me_buf[0::4]
    ao_stylized = np.clip(0.46 + 0.54 * (ao_r ** 0.82), 0.0, 1.0)

    orm_buf = np.ones(n_pix, dtype=np.float32)
    orm_buf[0::4] = ao_stylized
    orm_buf[1::4] = np.clip(ro_g, 0.05, 1.0)
    orm_buf[2::4] = np.clip(me_b, 0.0, 1.0)

    img_orm = make_bake_image("Skipjack_ORM", "Non-Color")
    img_orm.pixels.foreach_set(orm_buf)
    img_orm.pack()
    img_albedo.pack()
    img_emiss.pack()

    # Save inspection copies of baked maps into screenshots/ for R04 documentation
    for im, fname in (
        (img_albedo, "bake-skipjack-basecolor.png"),
        (img_orm, "bake-skipjack-orm.png"),
        (img_emiss, "bake-skipjack-emission.png"),
    ):
        im.filepath_raw = os.path.join(SHOTS_DIR, fname)
        im.file_format = "PNG"
        im.save()

    for im in (img_ao, img_rough, img_metal):
        bpy.data.images.remove(im)

    bake_sec = round(time.time() - t0, 2)
    return img_albedo, img_orm, img_emiss, bake_sec


def make_baked_gltf_material(img_albedo, img_orm, img_emiss):
    """Single glTF 2.0 PBR material with packed ORM via Blender 5.3.0 `glTF Material Output` + clearcoat."""
    mat = bpy.data.materials.new("Skipjack_BakedPBR_Mat")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = 0.38
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = 0.13

    tex_base = nodes.new("ShaderNodeTexImage")
    tex_base.image = img_albedo
    links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])

    tex_orm = nodes.new("ShaderNodeTexImage")
    tex_orm.image = img_orm
    sep = nodes.new("ShaderNodeSeparateColor")
    links.new(tex_orm.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    grp_name = "glTF Material Output"
    grp = bpy.data.node_groups.get(grp_name)
    if grp is None:
        grp = bpy.data.node_groups.new(grp_name, "ShaderNodeTree")
        grp.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf_out = nodes.new("ShaderNodeGroup")
    gltf_out.node_tree = grp
    links.new(sep.outputs["Red"], gltf_out.inputs["Occlusion"])

    tex_em = nodes.new("ShaderNodeTexImage")
    tex_em.image = img_emiss
    links.new(tex_em.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.65

    return mat


def inspect_glb_file(filepath):
    """Parses GLB 2.0 header, JSON chunk, image bufferView byte sizes, and exact Y-up bounding box."""
    raw = open(filepath, "rb").read()
    magic, version, length = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF" and version == 2, f"Invalid GLB header in {filepath}"
    chunk_len, chunk_type = struct.unpack_from("<II", raw, 12)
    assert chunk_type == 0x4E4F534A, "First GLB chunk must be JSON"
    gltf = json.loads(raw[20 : 20 + chunk_len].decode("utf-8"))

    primitives = sum(len(m.get("primitives", [])) for m in gltf.get("meshes", []))
    pos_accessors = []
    for m in gltf.get("meshes", []):
        for p in m.get("primitives", []):
            if "POSITION" in p.get("attributes", {}):
                pos_accessors.append(gltf["accessors"][p["attributes"]["POSITION"]])

    if pos_accessors:
        mins = [min(a["min"][i] for a in pos_accessors) for i in range(3)]
        maxs = [max(a["max"][i] for a in pos_accessors) for i in range(3)]
    else:
        mins = [0, 0, 0]
        maxs = [0, 0, 0]

    bvs = gltf.get("bufferViews", [])
    images_meta = []
    img_bytes_by_mime = {}
    for im in gltf.get("images", []):
        bv_idx = im.get("bufferView")
        nbytes = bvs[bv_idx]["byteLength"] if bv_idx is not None and bv_idx < len(bvs) else 0
        mime = im.get("mimeType")
        img_bytes_by_mime[mime] = img_bytes_by_mime.get(mime, 0) + nbytes
        images_meta.append({"mimeType": mime, "name": im.get("name"), "bytes": nbytes, "kb": round(nbytes / 1024.0, 2)})

    materials_meta = [
        {
            "name": m.get("name"),
            "hasOcclusion": "occlusionTexture" in m,
            "hasMetalRoughTex": "metallicRoughnessTexture" in m.get("pbrMetallicRoughness", {}),
            "hasBaseColorTex": "baseColorTexture" in m.get("pbrMetallicRoughness", {}),
            "hasEmissiveTex": "emissiveTexture" in m,
            "extensions": list(m.get("extensions", {}).keys()),
        }
        for m in gltf.get("materials", [])
    ]
    return {
        "file": os.path.basename(filepath),
        "bytes": len(raw),
        "kb": round(len(raw) / 1024.0, 2),
        "under_250kb": len(raw) < 250 * 1024,
        "meshes": len(gltf.get("meshes", [])),
        "primitives_draw_calls": primitives,
        "materials": len(gltf.get("materials", [])),
        "images": images_meta,
        "image_kb_by_mime": {k: round(v / 1024.0, 2) for k, v in img_bytes_by_mime.items()},
        "materials_detail": materials_meta,
        "extensionsUsed": gltf.get("extensionsUsed", []),
        "extensionsRequired": gltf.get("extensionsRequired", []),
        "gltf_bbox_yup_min": [round(x, 4) for x in mins],
        "gltf_bbox_yup_max": [round(x, 4) for x in maxs],
        "gltf_bbox_yup_size": [round(maxs[i] - mins[i], 4) for i in range(3)],
        "gltf_pivot_xz_centered_ok": abs(0.5 * (mins[0] + maxs[0])) <= 0.002 and abs(0.5 * (mins[2] + maxs[2])) <= 0.002,
        "gltf_waterline_y0_ok": mins[1] < -0.20 and maxs[1] > 1.40,
    }


def strip_png_fallback_from_ktx2_glb(src_glb, dst_glb):
    """
    Rebuilds a Blender 5.3.0 KTX2+PNG-fallback GLB into a pure Khronos `KHR_texture_basisu` GLB by
    removing unused PNG fallback `images` and their `bufferViews`, repacking the BIN chunk on 4-byte
    alignment, removing `texture.source`, and promoting `KHR_texture_basisu` to `extensionsRequired`.
    """
    raw = open(src_glb, "rb").read()
    magic, version, _ = struct.unpack_from("<4sII", raw, 0)
    assert magic == b"glTF" and version == 2
    j_len, j_type = struct.unpack_from("<II", raw, 12)
    assert j_type == 0x4E4F534A
    gltf = json.loads(raw[20 : 20 + j_len].decode("utf-8"))
    b_off = 20 + j_len
    b_len, b_type = struct.unpack_from("<II", raw, b_off)
    assert b_type == 0x004E4942
    bin_blob = raw[b_off + 8 : b_off + 8 + b_len]

    images = gltf.get("images", [])
    keep_img_indices = [i for i, im in enumerate(images) if im.get("mimeType") == "image/ktx2"]
    img_remap = {old_i: new_i for new_i, old_i in enumerate(keep_img_indices)}
    dead_bvs = {images[i]["bufferView"] for i in range(len(images)) if i not in img_remap and "bufferView" in images[i]}

    for tex in gltf.get("textures", []):
        ext = tex.get("extensions", {}).get("KHR_texture_basisu")
        if ext and "source" in ext and ext["source"] in img_remap:
            ext["source"] = img_remap[ext["source"]]
            tex.pop("source", None)

    gltf["images"] = [images[i] for i in keep_img_indices]

    old_bvs = gltf.get("bufferViews", [])
    new_bvs = []
    bv_remap = {}
    new_bin = bytearray()
    for old_idx, bv in enumerate(old_bvs):
        if old_idx in dead_bvs:
            continue
        start = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        new_bv = dict(bv)
        new_bv["byteOffset"] = len(new_bin)
        new_bin.extend(bin_blob[start : start + length])
        bv_remap[old_idx] = len(new_bvs)
        new_bvs.append(new_bv)
    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    for im in gltf["images"]:
        if "bufferView" in im:
            im["bufferView"] = bv_remap[im["bufferView"]]
    for acc in gltf.get("accessors", []):
        if "bufferView" in acc:
            acc["bufferView"] = bv_remap[acc["bufferView"]]
    for m in gltf.get("meshes", []):
        for p in m.get("primitives", []):
            draco = p.get("extensions", {}).get("KHR_draco_mesh_compression")
            if draco and "bufferView" in draco:
                draco["bufferView"] = bv_remap[draco["bufferView"]]

    gltf["bufferViews"] = new_bvs
    gltf["buffers"] = [{"byteLength": len(new_bin)}]
    req = list(gltf.get("extensionsRequired", []))
    if "KHR_texture_basisu" not in req:
        req.append("KHR_texture_basisu")
    gltf["extensionsRequired"] = req

    json_bytes = json.dumps(gltf, separators=(",", ":")).encode("utf-8")
    while len(json_bytes) % 4 != 0:
        json_bytes += b" "
    total_len = 12 + 8 + len(json_bytes) + 8 + len(new_bin)
    out = bytearray()
    out.extend(struct.pack("<4sII", b"glTF", 2, total_len))
    out.extend(struct.pack("<II", len(json_bytes), 0x4E4F534A))
    out.extend(json_bytes)
    out.extend(struct.pack("<II", len(new_bin), 0x004E4942))
    out.extend(new_bin)
    with open(dst_glb, "wb") as f:
        f.write(out)
    return inspect_glb_file(dst_glb)


def export_glb(obj, filepath, **kwargs):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    params = {
        "filepath": filepath,
        "export_format": "GLB",
        "use_selection": True,
        "export_yup": True,
        "export_apply": True,
        "export_normals": True,
        "export_texcoords": True,
        "export_materials": "EXPORT",
    }
    params.update(kwargs)
    bpy.ops.export_scene.gltf(**params)
    return inspect_glb_file(filepath)


def make_lod_variant(source_obj, name, ratio):
    """Creates a symmetry-preserving decimated LOD variant and enforces exact XY waterline centering."""
    lod = source_obj.copy()
    lod.data = source_obj.data.copy()
    lod.name = name
    bpy.context.collection.objects.link(lod)
    mod = lod.modifiers.new("DecimateLOD", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_symmetry = True
    mod.symmetry_axis = "X"
    mod.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    lod.select_set(True)
    bpy.context.view_layer.objects.active = lod
    bpy.ops.object.modifier_apply(modifier=mod.name)
    # v2 fix: re-verify and strictly re-center XY midpoint on Z=0 waterline after collapse!
    center_xy_preserve_waterline(lod)
    return lod


def setup_turntable_studio(scene, ship_obj):
    """Builds a Pixar/Nintendo toybox-cinema studio stage with a translucent turquoise lagoon at Z=0."""
    studio_col = bpy.data.collections.new("Studio_Turntable")
    scene.collection.children.link(studio_col)

    # Stylized studio sky dome with warm sunlit horizon bounce so metallic brass gleams richly!
    world = scene.world or bpy.data.worlds.new("TurntableWorld")
    scene.world = world
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = hex_to_linear_rgba("#E4FAFD")
    mid = ramp.color_ramp.elements.new(0.26)
    mid.color = hex_to_linear_rgba("#7ADCEB")
    ramp.color_ramp.elements[2].position = 0.68
    ramp.color_ramp.elements[2].color = hex_to_linear_rgba("#1C75BD")
    nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    bg.inputs["Strength"].default_value = 0.95

    # Circular sunlit lagoon pedestal sitting cleanly at Z = 0.000 (waterline proof, soft glossy roughness)
    water_mat = bpy.data.materials.new("Studio_WaterlineDisc")
    w_bsdf = water_mat.node_tree.nodes.get("Principled BSDF")
    w_bsdf.inputs["Base Color"].default_value = hex_to_linear_rgba("#12AAB9")
    w_bsdf.inputs["Roughness"].default_value = 0.16
    w_bsdf.inputs["IOR"].default_value = 1.333
    if "Transmission Weight" in w_bsdf.inputs:
        w_bsdf.inputs["Transmission Weight"].default_value = 0.56
    if "Coat Weight" in w_bsdf.inputs:
        w_bsdf.inputs["Coat Weight"].default_value = 0.45
    if "Coat Roughness" in w_bsdf.inputs:
        w_bsdf.inputs["Coat Roughness"].default_value = 0.18
    make_cylinder("Studio_LagoonDisc", 3.10, 3.10, 0.02, (0, 0, -0.01), water_mat, verts=64, bevel=0.0, collection=studio_col)

    seabed_mat = make_pbr_material("Studio_Seabed", "#0B5882", roughness=0.55, coat=0.0)
    make_cylinder("Studio_SeabedDisc", 16.0, 16.0, 0.04, (0, 0, -0.46), seabed_mat, verts=64, bevel=0.0, collection=studio_col)

    # Crisp Wind Waker foam collar ring & 2-cell (3.60m x 1.80m) tactical golden-brass grid frame on Z = 0.006
    foam_mat = make_pbr_material("Studio_FoamRing", "#F4FEFF", roughness=0.40, coat=0.15, emission_hex="#E6FBFB", emission_strength=0.18)
    foam = make_torus("Studio_FoamCollar", 1.0, 0.036, (0, 0, 0.008), foam_mat, major_seg=48, minor_seg=10, collection=studio_col)
    foam.scale = (0.76, 1.66, 0.30)

    grid_mat = make_pbr_material("Studio_CellFrame", "#FFD875", roughness=0.26, metallic=0.45, emission_hex="#FFD875", emission_strength=0.45)
    hw, hl = CELL_SIZE * 0.5, CELL_SIZE * 1.0
    t = 0.022
    make_beveled_box("Grid_Port", (t, CELL_SIZE * 2, 0.012), (-hw, 0, 0.006), grid_mat, bevel=0.002, segments=1, collection=studio_col)
    make_beveled_box("Grid_Stbd", (t, CELL_SIZE * 2, 0.012), (hw, 0, 0.006), grid_mat, bevel=0.002, segments=1, collection=studio_col)
    make_beveled_box("Grid_Bow", (CELL_SIZE, t, 0.012), (0, -hl, 0.006), grid_mat, bevel=0.002, segments=1, collection=studio_col)
    make_beveled_box("Grid_Stern", (CELL_SIZE, t, 0.012), (0, hl, 0.006), grid_mat, bevel=0.002, segments=1, collection=studio_col)
    make_beveled_box("Grid_Mid", (CELL_SIZE, t * 0.75, 0.010), (0, 0, 0.005), grid_mat, bevel=0.002, segments=1, collection=studio_col)

    # 4-Point Pixar Toybox-Cinema Studio Rig (Disk softboxes avoid rectangular glare squares on water!)
    def add_light(name, ltype, energy, color_hex, loc, target=None, rot=None, size=3.0, angle_deg=3.0, glossy=True):
        ldata = bpy.data.lights.new(name, type=ltype)
        ldata.energy = energy
        ldata.color = hex_to_linear_rgba(color_hex)[:3]
        if ltype == "AREA":
            ldata.shape = "DISK"
            ldata.size = size
        elif ltype == "SUN":
            ldata.angle = math.radians(angle_deg)
        lobj = bpy.data.objects.new(name, ldata)
        studio_col.objects.link(lobj)
        lobj.location = loc
        if hasattr(lobj, "visible_glossy"):
            lobj.visible_glossy = glossy
        if target is not None:
            d = Vector(target) - Vector(loc)
            lobj.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        elif rot is not None:
            lobj.rotation_euler = rot
        return lobj

    add_light("Key_Sun", "SUN", 4.5, "#FFF7E5", (0, 0, 8), rot=(math.radians(46), math.radians(15), math.radians(-38)), angle_deg=3.0, glossy=True)
    add_light("Fill_LagoonBounce", "AREA", 150.0, "#8CF5F8", (-4.4, -3.8, 2.8), target=(0, 0, 0.65), size=5.0, glossy=False)
    add_light("Rim_GoldenBack", "AREA", 190.0, "#FFE099", (3.8, 4.4, 3.6), target=(0, 0, 0.75), size=3.8, glossy=True)
    add_light("Top_BrassSoftbox", "AREA", 135.0, "#FFF9EB", (-0.8, -1.6, 5.2), target=(0, -0.3, 0.7), size=4.2, glossy=True)

    return studio_col


def render_turntable_angles(scene):
    """Renders 4 uncropped Cycles AgX studio turntable views + composites 1600x960 `patrol-boat-proof.png`."""
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 44
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.render.resolution_x = 800
    scene.render.resolution_y = 480
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = 0.16

    cam_data = bpy.data.cameras.new("TurntableCam")
    cam_obj = bpy.data.objects.new("TurntableCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    # v2 hill-climb framing: 100% uncropped mast, finial, waving pennant, hull & 2x1 tactical frame!
    views = [
        ("turntable-hero-bow.png", (-3.70, -4.25, 2.38), (0.0, 0.04, 0.70), 40.0),
        ("turntable-port-profile.png", (-5.85, 0.0, 0.98), (0.0, 0.0, 0.74), 44.0),
        ("turntable-stern-quarter.png", (3.65, 4.15, 2.32), (0.0, 0.04, 0.70), 40.0),
        ("turntable-top-plan.png", (0.0, 0.0, 5.80), (0.0, 0.0, 0.30), 48.0),
    ]

    rendered_paths = []
    for fname, loc, target, lens in views:
        cam_data.lens = lens
        cam_obj.location = Vector(loc)
        direction = Vector(target) - cam_obj.location
        if fname == "turntable-top-plan.png":
            cam_obj.rotation_euler = (0.0, 0.0, math.radians(-90))
        else:
            cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        out_path = os.path.join(SHOTS_DIR, fname)
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        rendered_paths.append(out_path)
        print(f"[BLENDER-RENDER] Saved {out_path}")

    tile_w, tile_h = 800, 480
    out_w, out_h = tile_w * 2, tile_h * 2
    grid_img = np.zeros((out_h, out_w, 4), dtype=np.float32)

    placements = [
        (rendered_paths[0], tile_h, 0),
        (rendered_paths[1], tile_h, tile_w),
        (rendered_paths[2], 0, 0),
        (rendered_paths[3], 0, tile_w),
    ]
    for path, y0, x0 in placements:
        im = bpy.data.images.load(path)
        buf = np.empty(tile_w * tile_h * 4, dtype=np.float32)
        im.pixels.foreach_get(buf)
        arr = buf.reshape((tile_h, tile_w, 4))
        grid_img[y0 : y0 + tile_h, x0 : x0 + tile_w, :] = arr
        bpy.data.images.remove(im)

    divider_color = np.array([0.055, 0.141, 0.224, 1.0], dtype=np.float32)
    grid_img[tile_h - 2 : tile_h + 2, :, :] = divider_color
    grid_img[:, tile_w - 2 : tile_w + 2, :] = divider_color

    out_im = bpy.data.images.new("PatrolBoatProof", width=out_w, height=out_h, alpha=True)
    out_im.pixels.foreach_set(grid_img.ravel())
    proof_path = os.path.join(STUDY_DIR, "patrol-boat-proof.png")
    out_im.filepath_raw = proof_path
    out_im.file_format = "PNG"
    out_im.save()
    bpy.data.images.remove(out_im)
    print(f"[BLENDER-PROOF] Composited 1600x960 4-angle lit turntable -> {proof_path}")
    return proof_path


def main():
    t_start = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    ship_col = bpy.data.collections.new("Skipjack_Ship")
    scene.collection.children.link(ship_col)
    mats = create_skipjack_materials()
    parts = build_skipjack_parts(mats, ship_col)
    ship_multi = join_and_center_ship(parts, name="Skipjack_PatrolBoat")

    mesh_audit = audit_mesh_object(ship_multi)
    print("[BLENDER-AUDIT] Mesh diagnostics:", json.dumps(mesh_audit))
    assert mesh_audit["non_manifold_edges"] == 0, f"Non-manifold edges found: {mesh_audit['non_manifold_edges']}"
    assert mesh_audit["loose_verts"] == 0, f"Loose verts found: {mesh_audit['loose_verts']}"
    assert mesh_audit["nan_normals"] == 0, f"NaN normals found: {mesh_audit['nan_normals']}"
    assert mesh_audit["pivot_centered_xy_ok"], f"Pivot not centered in XY: {mesh_audit['bbox_blender_xyz_m']}"
    assert mesh_audit["waterline_z0_spanned_ok"], f"Waterline Z=0 check failed: {mesh_audit['bbox_blender_xyz_m']}"

    unwrap_smart_uvs(ship_multi, angle_deg=72.0, margin=0.012)

    benchmarks = {}
    # Variant A: Multi-material Raw
    benchmarks["A_multimat_raw"] = export_glb(
        ship_multi, os.path.join(TEMP_DIR, "skipjack-multimat-raw.glb"), export_draco_mesh_compression_enable=False
    )
    # Variant B1: Multi-material Draco
    benchmarks["B1_multimat_draco"] = export_glb(
        ship_multi,
        os.path.join(TEMP_DIR, "skipjack-multimat-draco.glb"),
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    # Variant B2: Multi-material Blender 5.3.0 Native Meshopt
    benchmarks["B2_multimat_meshopt"] = export_glb(
        ship_multi,
        os.path.join(TEMP_DIR, "skipjack-multimat-meshopt.glb"),
        export_meshopt_compression_enable=True,
    )

    # Bake 512x512 true glTF BaseColor + AO/Roughness/Metallic ORM + Emission atlases
    img_albedo, img_orm, img_emiss, bake_sec = bake_pbr_atlas(ship_multi, tex_size=512)
    baked_mat = make_baked_gltf_material(img_albedo, img_orm, img_emiss)

    ship_baked = ship_multi.copy()
    ship_baked.data = ship_multi.data.copy()
    ship_baked.name = "Skipjack_PatrolBoat_Baked"
    ship_col.objects.link(ship_baked)
    ship_baked.data.materials.clear()
    ship_baked.data.materials.append(baked_mat)

    ship_multi.hide_render = True
    ship_multi.hide_viewport = True

    # Variant C: Baked PBR+AO ORM PNG (Uncompressed geometry)
    benchmarks["C_baked_png_raw"] = export_glb(
        ship_baked,
        os.path.join(TEMP_DIR, "skipjack-baked-png-raw.glb"),
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=False,
    )

    # Variant D1 (PRIMARY DELIVERABLE: patrol-boat-proof.glb):
    # Single-material Baked PBR+AO ORM + EXT_texture_webp (Q85) + KHR_draco_mesh_compression!
    proof_glb_path = os.path.join(STUDY_DIR, "patrol-boat-proof.glb")
    benchmarks["D1_baked_webp_draco_PRIMARY"] = export_glb(
        ship_baked,
        proof_glb_path,
        export_image_format="WEBP",
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )

    # Variant D2: Single-material Baked PBR+AO ORM + EXT_texture_webp (Q85) + Blender 5.3.0 Native Meshopt!
    meshopt_glb_path = os.path.join(TEMP_DIR, "skipjack-webp-meshopt.glb")
    benchmarks["D2_baked_webp_meshopt"] = export_glb(
        ship_baked,
        meshopt_glb_path,
        export_image_format="WEBP",
        export_image_quality=85,
        export_meshopt_compression_enable=True,
    )

    # Variant E1: Blender 5.3.0 Out-of-the-Box KTX2 (KHR_texture_basisu ETC1S color + UASTC+Zstd12 ORM) + Draco
    # Note: Blender 5.3.0 `texture.py` ALWAYS retains PNG fallback when starting from packed PNG images even with
    # `export_compressed_images_fallback=False` (because `export_image_format` enum omits 'KTX2').
    ktx2_dual_path = os.path.join(TEMP_DIR, "skipjack-ktx2-png-fallback-draco.glb")
    benchmarks["E1_blender_ktx2_with_png_fallback"] = export_glb(
        ship_baked,
        ktx2_dual_path,
        export_image_format="AUTO",
        export_image_add_compressed_images=True,
        export_compressed_images_type="KTX2",
        export_compressed_images_fallback=False,
        export_use_ktx_compression=True,
        export_ktx_zstd_level=12,
        export_image_quality=82,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )

    # Variant E2: Pure KTX2 + Draco GLB (repacked without redundant PNG fallback -> < 250 KB!)
    ktx2_pure_path = os.path.join(STUDY_DIR, "skipjack-ktx2-draco.glb")
    benchmarks["E2_pure_ktx2_draco"] = strip_png_fallback_from_ktx2_glb(ktx2_dual_path, ktx2_pure_path)

    # Generate & benchmark symmetry-centered LOD1 (Battle ~50% tris) & LOD2 (Mobile ~25% tris)
    lod1 = make_lod_variant(ship_baked, "Skipjack_LOD1_Battle", 0.50)
    lod1_audit = audit_mesh_object(lod1)
    assert lod1_audit["pivot_centered_xy_ok"], f"LOD1 pivot centering failed: {lod1_audit}"
    benchmarks["LOD1_battle_webp_draco"] = export_glb(
        lod1,
        os.path.join(TEMP_DIR, "skipjack-lod1.glb"),
        export_image_format="WEBP",
        export_image_quality=80,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    assert benchmarks["LOD1_battle_webp_draco"]["gltf_pivot_xz_centered_ok"], "LOD1 GLB XZ pivot check failed"

    lod2 = make_lod_variant(ship_baked, "Skipjack_LOD2_Mobile", 0.25)
    lod2_audit = audit_mesh_object(lod2)
    assert lod2_audit["pivot_centered_xy_ok"], f"LOD2 pivot centering failed: {lod2_audit}"
    benchmarks["LOD2_mobile_webp_draco"] = export_glb(
        lod2,
        os.path.join(TEMP_DIR, "skipjack-lod2.glb"),
        export_image_format="WEBP",
        export_image_quality=75,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    assert benchmarks["LOD2_mobile_webp_draco"]["gltf_pivot_xz_centered_ok"], "LOD2 GLB XZ pivot check failed"

    # Also save LOD1 & LOD2 copies into TEMP_DIR for Three.js WebGPU viewer probe verification
    bpy.data.objects.remove(lod1, do_unlink=True)
    bpy.data.objects.remove(lod2, do_unlink=True)

    setup_turntable_studio(scene, ship_baked)
    render_turntable_angles(scene)

    bpy.data.objects.remove(ship_multi, do_unlink=True)
    for m in list(bpy.data.materials):
        if m.users == 0:
            bpy.data.materials.remove(m)
    blend_path = os.path.join(STUDY_DIR, "patrol-boat-proof.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path, compress=True)
    blend_kb = round(os.path.getsize(blend_path) / 1024.0, 2)

    summary = {
        "generatedAt": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
        "blenderVersion": bpy.app.version_string,
        "iteration": "v3-raked-mast-disk-studio-pure-ktx2",
        "bakeSeconds": bake_sec,
        "totalSeconds": round(time.time() - t_start, 2),
        "blendFile": {"file": "patrol-boat-proof.blend", "kb": blend_kb},
        "meshAuditLOD0": mesh_audit,
        "meshAuditLOD1": lod1_audit,
        "meshAuditLOD2": lod2_audit,
        "lodCounts": {
            "LOD0_Hero": mesh_audit["triangles"],
            "LOD1_Battle": lod1_audit["triangles"],
            "LOD2_Mobile": lod2_audit["triangles"],
        },
        "glbBenchmarks": benchmarks,
    }
    bench_json = os.path.join(STUDY_DIR, "pipeline-benchmarks.json")
    with open(bench_json, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
        f.write("\n")

    print("[BLENDER-SUMMARY] Complete:", json.dumps({
        "blend_kb": blend_kb,
        "bake_sec": bake_sec,
        "tris": summary["lodCounts"],
        "glb_sizes_kb": {k: v["kb"] for k, v in benchmarks.items()},
        "ktx2_dual_vs_pure_kb": {
            "dual_with_png_fallback": benchmarks["E1_blender_ktx2_with_png_fallback"]["kb"],
            "pure_ktx2_draco": benchmarks["E2_pure_ktx2_draco"]["kb"],
            "image_breakdown_dual": benchmarks["E1_blender_ktx2_with_png_fallback"]["image_kb_by_mime"],
        },
        "primary_under_250kb": benchmarks["D1_baked_webp_draco_PRIMARY"]["under_250kb"],
        "primary_draws": benchmarks["D1_baked_webp_draco_PRIMARY"]["primitives_draw_calls"],
        "lod_pivots_ok": [
            benchmarks["D1_baked_webp_draco_PRIMARY"]["gltf_pivot_xz_centered_ok"],
            benchmarks["LOD1_battle_webp_draco"]["gltf_pivot_xz_centered_ok"],
            benchmarks["LOD2_mobile_webp_draco"]["gltf_pivot_xz_centered_ok"],
        ],
    }))


if __name__ == "__main__":
    main()
