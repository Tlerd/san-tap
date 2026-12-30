"""Shared helpers for building Sân Tập 3D scenes in Blender.

All public coordinates follow Three.js conventions (+X right, +Y up, +Z toward
the viewer) so scene scripts match the layout numbers in app/src/scenes3d/.
Helpers convert positions to Blender (+Z up) internally and export with +Y up.
"""

from __future__ import annotations

import math
from pathlib import Path
from typing import Callable, Iterable, Sequence

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

REPO_ROOT = Path(__file__).resolve().parents[2]
OUT_DIR = Path(__file__).resolve().parent / "out"

# Light-theme palette copied from palette() in app/src/scenes3d/engine.ts
# and light theme in app/src/theme.tsx.
PALETTE_HEX: dict[str, str] = {
    "ink": "#46309C",
    "inkSoft": "#E7E2F8",
    "court": "#0A7055",
    "courtSoft": "#D8F0E6",
    "mark": "#F4B81C",
    "markSoft": "#FDF0C8",
    "red": "#BC2239",
    "redSoft": "#FBE1E4",
    "sheet": "#FFFFFF",
    "grid": "#B9C8DA",
    "white": "#FFFFFF",
    "base": "#DCE5F1",
    "base2": "#BFCDE0",
    "base3": "#8496B2",
    "chip": "#262244",
    "board": "#178A69",
    "leaf": "#4FB08F",
    "violet": "#9583E0",
    "mint": "#67C2A2",
}

# Material presets: (hex, metallic, roughness)
MATERIAL_PRESETS: dict[str, tuple[str, float, float]] = {
    # Standard Sân Tập palette finishes
    "ink": (PALETTE_HEX["ink"], 0.05, 0.48),
    "inkSoft": (PALETTE_HEX["inkSoft"], 0.0, 0.62),
    "court": (PALETTE_HEX["court"], 0.05, 0.48),
    "courtSoft": (PALETTE_HEX["courtSoft"], 0.0, 0.60),
    "mark": (PALETTE_HEX["mark"], 0.15, 0.40),
    "markSoft": (PALETTE_HEX["markSoft"], 0.0, 0.60),
    "red": (PALETTE_HEX["red"], 0.05, 0.45),
    "redSoft": (PALETTE_HEX["redSoft"], 0.0, 0.60),
    "sheet": (PALETTE_HEX["sheet"], 0.0, 0.85),
    "grid": (PALETTE_HEX["grid"], 0.0, 0.70),
    "white": (PALETTE_HEX["white"], 0.0, 0.55),
    "base": (PALETTE_HEX["base"], 0.10, 0.48),
    "base2": (PALETTE_HEX["base2"], 0.15, 0.45),
    "base3": (PALETTE_HEX["base3"], 0.20, 0.42),
    "chip": (PALETTE_HEX["chip"], 0.04, 0.46),
    "board": (PALETTE_HEX["board"], 0.06, 0.38),
    "leaf": (PALETTE_HEX["leaf"], 0.05, 0.45),
    "violet": (PALETTE_HEX["violet"], 0.10, 0.44),
    "mint": (PALETTE_HEX["mint"], 0.08, 0.42),
    # Realistic hardware finishes grounded in Sân Tập colours
    "pcb": ("#157C5F", 0.05, 0.36),
    "pcb_dark": ("#125E49", 0.05, 0.42),
    "gold": (PALETTE_HEX["mark"], 0.90, 0.24),
    "copper": ("#D4883A", 0.86, 0.28),
    "alu": (PALETTE_HEX["base"], 0.84, 0.30),
    "alu_dark": (PALETTE_HEX["base2"], 0.82, 0.34),
    "steel": (PALETTE_HEX["base3"], 0.85, 0.32),
    "chrome": ("#E6EDF7", 0.92, 0.20),
    "plastic": ("#24203F", 0.02, 0.52),
    "plastic_dark": ("#19162D", 0.02, 0.48),
    "plastic_grey": ("#59667D", 0.02, 0.55),
    "silicon": ("#2C2852", 0.28, 0.20),
    "silk": ("#F1F5FA", 0.0, 0.72),
    "ram_spreader": ("#6B58BA", 0.45, 0.34),
    "cap_blue": ("#3868A6", 0.15, 0.36),
    "led_green": (PALETTE_HEX["mint"], 0.05, 0.30),
}

_materials: dict[str, bpy.types.Material] = {}


def _srgb_to_linear(c: float) -> float:
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_to_rgba(hex_str: str, alpha: float = 1.0) -> tuple[float, float, float, float]:
    h = hex_str.lstrip("#")
    r = _srgb_to_linear(int(h[0:2], 16) / 255.0)
    g = _srgb_to_linear(int(h[2:4], 16) / 255.0)
    b = _srgb_to_linear(int(h[4:6], 16) / 255.0)
    return (r, g, b, alpha)


def to_blender(x: float, y: float, z: float) -> Vector:
    """Convert Three.js (+Y up, +Z front) to Blender (+Z up, -Y front)."""
    return Vector((x, -z, y))


def reset() -> bpy.types.Scene:
    """Reset Blender to a completely empty scene and clear caches."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()
    return bpy.context.scene


def mat(
    name: str,
    hex_color: str | None = None,
    *,
    metallic: float | None = None,
    roughness: float | None = None,
    emission: str | None = None,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    """Return a cached Principled BSDF material by preset or custom name."""
    if name in _materials and hex_color is None and metallic is None and roughness is None and emission is None:
        return _materials[name]

    if name in MATERIAL_PRESETS:
        p_hex, p_met, p_rough = MATERIAL_PRESETS[name]
    else:
        p_hex, p_met, p_rough = PALETTE_HEX["base"], 0.0, 0.5

    m = bpy.data.materials.new(name=name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf is None:
        bsdf = m.node_tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_rgba(hex_color or p_hex)
    bsdf.inputs["Metallic"].default_value = p_met if metallic is None else metallic
    bsdf.inputs["Roughness"].default_value = p_rough if roughness is None else roughness
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = hex_to_rgba(emission)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    _materials[name] = m
    return m


def _link(obj: bpy.types.Object, parent: bpy.types.Object | None = None) -> bpy.types.Object:
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def _set_transform(
    obj: bpy.types.Object,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
) -> None:
    obj.location = to_blender(x, y, z)
    # Three.js (rx, ry, rz) -> Blender (rx, -rz, ry)
    if rx or ry or rz:
        obj.rotation_euler = Euler((rx, -rz, ry), "XYZ")


def empty(
    name: str,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    *,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Create a named Empty object."""
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_size = 0.2
    _set_transform(obj, x, y, z, rx, ry, rz)
    return _link(obj, parent)


def part(
    part_id: str,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    *,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Create a pickable `part:<id>` Empty."""
    return empty(f"part:{part_id}", x, y, z, rx=rx, ry=ry, rz=rz, parent=parent)


def node(
    node_name: str,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    *,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Create a script-addressable `node:<name>` Empty."""
    return empty(f"node:{node_name}", x, y, z, rx=rx, ry=ry, rz=rz, parent=parent)


def _finalize_mesh(
    bm: bmesh.types.BMesh,
    name: str,
    material: str | bpy.types.Material,
    *,
    smooth: bool = False,
    sharp_angle: float = math.radians(35.0),
) -> bpy.types.Mesh:
    mesh = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    m = mat(material) if isinstance(material, str) else material
    mesh.materials.append(m)
    if smooth:
        mesh.shade_smooth()
        if hasattr(mesh, "set_sharp_from_angle"):
            mesh.set_sharp_from_angle(angle=sharp_angle)
    else:
        mesh.shade_flat()
    return mesh


def _make_mesh_obj(
    bm: bmesh.types.BMesh,
    material: str | bpy.types.Material,
    *,
    name: str = "mesh",
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
    smooth: bool = False,
    sharp_angle: float = math.radians(35.0),
) -> bpy.types.Object:
    mesh = _finalize_mesh(bm, name, material, smooth=smooth, sharp_angle=sharp_angle)
    obj = bpy.data.objects.new(name, mesh)
    _set_transform(obj, x, y, z, rx, ry, rz)
    return _link(obj, parent)


def box(
    w: float,
    h: float,
    d: float,
    material: str | bpy.types.Material,
    *,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    bevel: float = 0.0,
    segments: int = 2,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
    name: str = "box",
) -> bpy.types.Object:
    """Create a box of size (w, h, d) with its bottom face at y."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0.0, 0.0, h * 0.5), verts=bm.verts)
    if bevel > 0.0:
        b = min(bevel, w * 0.45, h * 0.45, d * 0.45)
        if b > 1e-5:
            bmesh.ops.bevel(
                bm,
                geom=list(bm.edges),
                offset=b,
                offset_type="OFFSET",
                segments=segments,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
    return _make_mesh_obj(
        bm,
        material,
        name=name,
        x=x,
        y=y,
        z=z,
        rx=rx,
        ry=ry,
        rz=rz,
        parent=parent,
        smooth=bevel > 0.0 and segments > 1,
    )


def cyl(
    r: float,
    h: float,
    material: str | bpy.types.Material,
    *,
    top_r: float | None = None,
    seg: int = 24,
    bevel: float = 0.0,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
    name: str = "cyl",
) -> bpy.types.Object:
    """Create a vertical cylinder/frustum with its bottom at y."""
    r2 = r if top_r is None else top_r
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=seg,
        radius1=r,
        radius2=r2,
        depth=h,
    )
    bmesh.ops.translate(bm, vec=(0.0, 0.0, h * 0.5), verts=bm.verts)
    if bevel > 0.0:
        b = min(bevel, h * 0.4, r * 0.4, max(r2, 1e-4) * 0.4)
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-5]
        if rim and b > 1e-5:
            bmesh.ops.bevel(
                bm,
                geom=rim,
                offset=b,
                offset_type="OFFSET",
                segments=2,
                profile=0.5,
                affect="EDGES",
                clamp_overlap=True,
            )
    return _make_mesh_obj(
        bm,
        material,
        name=name,
        x=x,
        y=y,
        z=z,
        rx=rx,
        ry=ry,
        rz=rz,
        parent=parent,
        smooth=True,
        sharp_angle=math.radians(40.0),
    )


def ring(
    outer_r: float,
    inner_r: float,
    h: float,
    material: str | bpy.types.Material,
    *,
    seg: int = 24,
    x: float = 0.0,
    y: float = 0.0,
    z: float = 0.0,
    rx: float = 0.0,
    ry: float = 0.0,
    rz: float = 0.0,
    parent: bpy.types.Object | None = None,
    name: str = "ring",
) -> bpy.types.Object:
    """Create a hollow flat ring/annulus with bottom at y."""
    bm = bmesh.new()
    bot_out, bot_in, top_out, top_in = [], [], [], []
    for i in range(seg):
        a = (2.0 * math.pi * i) / seg
        ca, sa = math.cos(a), math.sin(a)
        bot_out.append(bm.verts.new((outer_r * ca, outer_r * sa, 0.0)))
        bot_in.append(bm.verts.new((inner_r * ca, inner_r * sa, 0.0)))
        top_out.append(bm.verts.new((outer_r * ca, outer_r * sa, h)))
        top_in.append(bm.verts.new((inner_r * ca, inner_r * sa, h)))
    for i in range(seg):
        j = (i + 1) % seg
        bm.faces.new((top_in[i], top_out[i], top_out[j], top_in[j]))
        bm.faces.new((bot_out[i], bot_in[i], bot_in[j], bot_out[j]))
        bm.faces.new((bot_out[i], bot_out[j], top_out[j], top_out[i]))
        bm.faces.new((bot_in[j], bot_in[i], top_in[i], top_in[j]))
    return _make_mesh_obj(
        bm,
        material,
        name=name,
        x=x,
        y=y,
        z=z,
        rx=rx,
        ry=ry,
        rz=rz,
        parent=parent,
        smooth=True,
        sharp_angle=math.radians(40.0),
    )


def array_1d(
    count: int,
    step: tuple[float, float, float],
    make: Callable[[int, float, float, float], bpy.types.Object],
    *,
    origin: tuple[float, float, float] = (0.0, 0.0, 0.0),
    center: bool = False,
) -> list[bpy.types.Object]:
    """Repeat a builder `count` times along `step` (dx, dy, dz)."""
    ox, oy, oz = origin
    dx, dy, dz = step
    offset = -(count - 1) * 0.5 if center else 0.0
    out: list[bpy.types.Object] = []
    for i in range(count):
        k = i + offset
        out.append(make(i, ox + dx * k, oy + dy * k, oz + dz * k))
    return out


def array_2d(
    nx: int,
    nz: int,
    dx: float,
    dz: float,
    make: Callable[[int, int, float, float], bpy.types.Object],
    *,
    ox: float = 0.0,
    oz: float = 0.0,
    center: bool = True,
) -> list[bpy.types.Object]:
    """Repeat a builder across an (nx, nz) grid in the XZ plane."""
    sx = -(nx - 1) * 0.5 if center else 0.0
    sz = -(nz - 1) * 0.5 if center else 0.0
    out: list[bpy.types.Object] = []
    for ix in range(nx):
        for iz in range(nz):
            out.append(make(ix, iz, ox + (ix + sx) * dx, oz + (iz + sz) * dz))
    return out


def join_objects(
    objs: Sequence[bpy.types.Object],
    name: str,
    *,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Merge multiple static mesh objects into one mesh to cut draw calls."""
    assert len(objs) > 0
    if len(objs) == 1:
        objs[0].name = name
        if parent is not None:
            objs[0].parent = parent
        return objs[0]

    # Collect unique materials in order
    mats: list[bpy.types.Material] = []
    mat_idx: dict[bpy.types.Material, int] = {}
    bm_all = bmesh.new()

    parent_inv = Matrix.Identity(4)
    if parent is not None:
        bpy.context.view_layer.update()
        parent_inv = parent.matrix_world.inverted()

    bpy.context.view_layer.update()
    for obj in objs:
        me = obj.data
        local_mats = list(me.materials)
        slot_map: dict[int, int] = {}
        for si, m in enumerate(local_mats):
            if m not in mat_idx:
                mat_idx[m] = len(mats)
                mats.append(m)
            slot_map[si] = mat_idx[m]

        xf = parent_inv @ obj.matrix_world
        tmp = bmesh.new()
        tmp.from_mesh(me)
        tmp.transform(xf)

        # Copy into bm_all preserving material indices
        vmap: list[bmesh.types.BMVert] = [bm_all.verts.new(v.co) for v in tmp.verts]
        for f in tmp.faces:
            nf = bm_all.faces.new([vmap[v.index] for v in f.verts])
            nf.smooth = f.smooth
            nf.material_index = slot_map.get(f.material_index, 0)
        tmp.free()

        bpy.data.objects.remove(obj, do_unlink=True)
        bpy.data.meshes.remove(me)

    mesh = bpy.data.meshes.new(name)
    bm_all.normal_update()
    bm_all.to_mesh(mesh)
    bm_all.free()
    for m in mats:
        mesh.materials.append(m)
    if hasattr(mesh, "set_sharp_from_angle"):
        mesh.set_sharp_from_angle(angle=math.radians(38.0))
    out = bpy.data.objects.new(name, mesh)
    return _link(out, parent)


def trace(
    channel: str,
    index: int,
    points: Sequence[tuple[float, float, float]],
    *,
    width: float = 0.042,
    thickness: float = 0.014,
    material: str | bpy.types.Material = "copper",
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Create a mitered flat copper trace mesh `trace:<channel>:<index>`."""
    pts = [Vector(p) for p in points]
    assert len(pts) >= 2, "trace needs at least 2 points"

    # Compute 2D XZ normals for each segment
    seg_norms: list[tuple[float, float]] = []
    for i in range(len(pts) - 1):
        dx = pts[i + 1].x - pts[i].x
        dz = pts[i + 1].z - pts[i].z
        ln = math.hypot(dx, dz)
        if ln < 1e-6:
            seg_norms.append((0.0, 1.0))
        else:
            seg_norms.append((-dz / ln, dx / ln))

    half = width * 0.5
    bm = bmesh.new()
    rings: list[tuple[bmesh.types.BMVert, bmesh.types.BMVert, bmesh.types.BMVert, bmesh.types.BMVert]] = []

    for i, p in enumerate(pts):
        if i == 0:
            nx, nz = seg_norms[0]
            ox, oz = nx * half, nz * half
        elif i == len(pts) - 1:
            nx, nz = seg_norms[-1]
            ox, oz = nx * half, nz * half
        else:
            n1x, n1z = seg_norms[i - 1]
            n2x, n2z = seg_norms[i]
            bx, bz = n1x + n2x, n1z + n2z
            bl = math.hypot(bx, bz)
            if bl < 1e-5:
                ox, oz = n1x * half, n1z * half
            else:
                bx /= bl
                bz /= bl
                dot = max(0.42, bx * n1x + bz * n1z)
                scale = half / dot
                ox, oz = bx * scale, bz * scale

        # Left/right bottom and top in Three.js coords -> Blender coords
        bl_v = bm.verts.new(to_blender(p.x + ox, p.y, p.z + oz))
        br_v = bm.verts.new(to_blender(p.x - ox, p.y, p.z - oz))
        tr_v = bm.verts.new(to_blender(p.x - ox, p.y + thickness, p.z - oz))
        tl_v = bm.verts.new(to_blender(p.x + ox, p.y + thickness, p.z + oz))
        rings.append((bl_v, br_v, tr_v, tl_v))

    for i in range(len(rings) - 1):
        bl0, br0, tr0, tl0 = rings[i]
        bl1, br1, tr1, tl1 = rings[i + 1]
        # Top, left, right faces (normals outward)
        bm.faces.new((tl0, tr0, tr1, tl1))
        bm.faces.new((bl0, tl0, tl1, bl1))
        bm.faces.new((br0, br1, tr1, tr0))

    # End caps
    bl0, br0, tr0, tl0 = rings[0]
    bm.faces.new((bl0, br0, tr0, tl0))
    bln, brn, trn, tln = rings[-1]
    bm.faces.new((brn, bln, tln, trn))

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return _make_mesh_obj(
        bm,
        material,
        name=f"trace:{channel}:{index}",
        parent=parent,
        smooth=False,
    )


def flow(
    channel: str,
    index: int,
    points: Sequence[tuple[float, float, float]],
    *,
    y_offset: float = 0.0,
    parent: bpy.types.Object | None = None,
) -> bpy.types.Object:
    """Create an edge-only polyline `flow:<channel>:<index>` exported as LINES."""
    pts = [to_blender(p[0], p[1] + y_offset, p[2]) for p in points]
    assert len(pts) >= 2, "flow needs at least 2 points"

    mesh = bpy.data.meshes.new(f"flow:{channel}:{index}")
    edges = [(i, i + 1) for i in range(len(pts) - 1)]
    mesh.from_pydata([tuple(v) for v in pts], edges, [])
    mesh.update()
    obj = bpy.data.objects.new(f"flow:{channel}:{index}", mesh)
    return _link(obj, parent)


def trace_and_flow(
    channel: str,
    index: int,
    points_xz: Iterable[tuple[float, float]],
    *,
    y: float = 0.002,
    flow_lift: float = 0.022,
    width: float = 0.042,
    thickness: float = 0.012,
    material: str | bpy.types.Material = "copper",
    parent: bpy.types.Object | None = None,
) -> tuple[bpy.types.Object, bpy.types.Object]:
    """Create a paired copper trace mesh and flow polyline along 2D XZ points."""
    pts3 = [(px, y, pz) for px, pz in points_xz]
    t = trace(channel, index, pts3, width=width, thickness=thickness, material=material, parent=parent)
    f = flow(channel, index, pts3, y_offset=flow_lift, parent=parent)
    return t, f


def export_glb(filepath: str | Path) -> Path:
    """Export the entire scene to a .glb file (+Y up, applied modifiers, edges on)."""
    out = Path(filepath)
    out.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(out),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_cameras=False,
        export_lights=False,
        export_materials="EXPORT",
        export_extras=True,
        export_texcoords=False,
        export_animations=False,
        use_mesh_edges=True,
    )
    return out
