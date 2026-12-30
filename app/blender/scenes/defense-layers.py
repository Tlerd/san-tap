"""Scene `defense-layers`: a small data centre with one checkpoint per defence layer.

The road enters at the front left, runs through edge, tls, authn, authz (front row),
turns, then input, params, rights (back row) and ends at the database.

- part:<id> for edge, tls, authn, authz, input, params, rights, backup, data
- node:gate-<id> moves open when the layer is off, node:guard-<id> leaves,
  node:beacon-<id> is recoloured when the layer catches something
- node:db-ok / node:db-broken, node:tapes, node:bots / node:spy / node:intruder
- flow:road:0..7 (segment k ends just before checkpoint k, segment 7 ends at the data),
  flow:restore:0 (backup to database)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

FRONT, BACK = 2.5, -2.5
# Checkpoint positions and travel direction along x. Keep in step with defense-layers.tsx.
STATIONS = {
    "edge": (-4.3, FRONT, 1),
    "tls": (-1.4, FRONT, 1),
    "authn": (1.5, FRONT, 1),
    "authz": (4.3, FRONT, 1),
    "input": (4.0, BACK, -1),
    "params": (1.2, BACK, -1),
    "rights": (-1.6, BACK, -1),
}
ROAD_Y = 0.06


def ball(r, m, x, y, z, parent):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    return lib._make_mesh_obj(bm, m, name="ball", x=x, y=z * 0 + y, z=z, parent=parent, smooth=True, sharp_angle=math.radians(80))


def box(w, h, d, m, x, y, z, parent, bevel=0.025, ry=0.0, rz=0.0, rx=0.0):
    return lib.box(w, h, d, m, x=x, y=y, z=z, bevel=bevel, segments=1, parent=parent, ry=ry, rz=rz, rx=rx)


def person(parent, x, z, shirt, cap=None, facing=0.0, name="p"):
    """A small figure, about 0.95 tall."""
    root = lib.empty(f"fig_{name}", x, 0.0, z, ry=facing, parent=parent)
    objs = []
    for sz in (-0.09, 0.09):
        objs.append(lib.cyl(0.062, 0.34, "plastic", seg=8, z=sz, parent=root))
    objs.append(lib.cyl(0.19, 0.36, shirt, top_r=0.15, seg=12, y=0.32, parent=root))
    for sz in (-0.21, 0.21):
        objs.append(lib.cyl(0.048, 0.3, shirt, seg=8, x=0.02, y=0.36, z=sz, parent=root))
    objs.append(ball(0.14, "markSoft", 0, 0.83, 0, root))
    if cap:
        objs.append(lib.cyl(0.15, 0.08, cap, seg=12, y=0.9, parent=root))
        objs.append(box(0.14, 0.025, 0.2, cap, 0.13, 0.9, 0, root, 0.008))
    lib.join_objects(objs, f"figure_{name}", parent=root)
    return root


def wall_piece(parent, z0, z1, h=0.9, m="base2", x=0.0, top="base3"):
    cz, d = (z0 + z1) / 2, abs(z1 - z0)
    objs = [box(0.34, h, d, m, x, 0.0, cz, parent), box(0.42, 0.12, d + 0.06, top, x, h, cz, parent)]
    return objs


def beacon(parent, pid, x, z, h=1.3):
    lib.cyl(0.045, h, "steel", seg=8, x=x, z=z, parent=parent)
    b = lib.node(f"beacon-{pid}", x, h, z, parent=parent)
    lib.cyl(0.13, 0.08, "plastic", seg=12, x=x, y=h, z=z, parent=parent)
    ball(0.13, "base", 0, 0.14, 0, b)


def station(pid):
    """Local frame: travel along +x, road centred on z=0."""
    x, z, d = STATIONS[pid]
    part = lib.part(pid, x, 0.0, z, ry=0.0 if d > 0 else math.pi)
    return part


def build_edge():
    p = station("edge")
    objs = []
    # Perimeter wall with brick courses and posts, opening in the middle.
    for z0, z1 in ((-1.55, -0.68), (0.68, 1.55)):
        objs += wall_piece(p, z0, z1, 1.0, "base2")
        for k in range(3):
            objs.append(box(0.36, 0.03, z1 - z0, "base3", 0, 0.22 + k * 0.26, (z0 + z1) / 2, p, 0.004))
    for sz in (-0.68, 0.68):
        objs.append(box(0.44, 1.2, 0.2, "ink", 0, 0, sz * 1.06, p))
    # CDN mast with dishes.
    objs.append(lib.cyl(0.055, 2.0, "steel", seg=8, x=-0.1, z=-1.35, parent=p))
    for y, r in ((1.55, 0.3), (1.95, 0.22)):
        objs.append(lib.cyl(r, 0.07, "chrome", seg=16, x=-0.24, y=y, z=-1.35, rz=math.pi / 2, parent=p))
    lib.join_objects(objs, "edge_static", parent=p)
    gate = lib.node("gate-edge", 0.3, 0.62, -0.68, parent=p)
    arm = [box(0.1, 0.11, 1.3, "white", 0, 0, 0.66, gate, 0.012)]
    for k in range(3):
        arm.append(box(0.112, 0.122, 0.2, "red", 0, -0.006, 0.28 + k * 0.4, gate, 0.008))
    lib.join_objects(arm, "edge_arm", parent=gate)
    box(0.24, 0.62, 0.24, "mark", 0.3, 0, -0.74, p)
    g = lib.node("guard-edge", parent=p)
    person(g, -0.55, 1.0, "court", "ink", math.pi, "edge")
    beacon(p, "edge", 0.0, 1.35)


def build_tls():
    p = station("tls")
    cover = lib.node("gate-tls", parent=p)
    # Armoured tunnel: arched ribs and plates that hide the road from the outside.
    r, seg = 0.66, 7
    objs = []
    for i in range(seg):
        a = math.pi * (i + 0.5) / seg
        chord = 2 * r * math.sin(math.pi / (2 * seg)) + 0.02
        cz, cy = -math.cos(a) * r, 0.1 + math.sin(a) * r
        rx = a - math.pi / 2
        for xx in (-0.72, 0.0, 0.72):
            objs.append(box(0.16, 0.13, chord, "ink", xx, cy - 0.065, cz, cover, 0.01, rx=rx))
        for xx in (-0.36, 0.36):
            objs.append(box(0.58, 0.05, chord, "violet", xx, cy - 0.025, cz, cover, 0.004, rx=rx))
    # Padlock on top.
    objs.append(box(0.34, 0.28, 0.14, "gold", 0, 0.86, 0, cover, 0.04))
    for sx in (-0.1, 0.1):
        objs.append(lib.cyl(0.028, 0.16, "chrome", seg=8, x=sx, y=1.12, parent=cover))
    objs.append(box(0.24, 0.05, 0.06, "chrome", 0, 1.27, 0, cover, 0.01))
    lib.join_objects(objs, "tls_tunnel", parent=cover)
    base = []
    for sz in (-0.72, 0.72):
        base.append(box(1.75, 0.14, 0.14, "steel", 0, 0, sz, p))
        for xx in (-0.72, 0.72):
            base.append(box(0.2, 0.28, 0.2, "plastic", xx, 0, sz, p))
    lib.join_objects(base, "tls_base", parent=p)
    beacon(p, "tls", 0.0, -1.1)


def build_authn():
    p = station("authn")
    objs = []
    for z0, z1 in ((-1.45, -0.7), (0.7, 1.45)):
        objs += wall_piece(p, z0, z1, 0.85, "inkSoft", top="ink")
    for sz in (-0.62, 0.62):
        objs.append(box(0.7, 0.72, 0.14, "alu", 0, 0, sz, p, 0.05))
    # Booth with a screen that asks for the second code.
    objs.append(box(0.8, 0.75, 0.6, "ink", -0.05, 0, -1.15, p, 0.04))
    objs.append(box(0.9, 0.1, 0.72, "violet", -0.05, 1.32, -1.15, p))
    for sx in (-0.4, 0.3):
        for sz in (-1.42, -0.88):
            objs.append(lib.cyl(0.03, 0.6, "steel", seg=8, x=sx, y=0.74, z=sz, parent=p))
    objs.append(box(0.04, 0.36, 0.26, "plastic_dark", -0.47, 0.34, -1.15, p, 0.01))
    for k in range(3):
        for j in range(2):
            objs.append(box(0.02, 0.05, 0.05, "led_green", -0.495, 0.4 + k * 0.09, -1.2 + j * 0.1, p, 0.004))
    lib.join_objects(objs, "authn_static", parent=p)
    gate = lib.node("gate-authn", 0.0, 0.5, 0.0, parent=p)
    arms = []
    for sz in (-0.55, 0.55):
        for k, yy in enumerate((0.0, 0.18)):
            arms.append(lib.cyl(0.04, 0.54, "chrome", seg=8, x=0.0, y=yy, z=sz, rx=-math.pi / 2 if sz > 0 else math.pi / 2, parent=gate))
    lib.join_objects(arms, "authn_arms", parent=gate)
    g = lib.node("guard-authn", parent=p)
    person(g, -0.05, -1.15, "violet", "ink", math.pi / 2, "authn").location.z = 0.45
    beacon(p, "authn", 0.0, 1.15)


def build_authz():
    p = station("authz")
    objs = []
    for z0, z1 in ((-1.45, -0.62), (0.62, 1.45)):
        objs += wall_piece(p, z0, z1, 1.05, "base", top="court")
    objs.append(box(0.44, 0.16, 1.6, "court", 0, 1.3, 0, p))
    for sz in (-0.7, 0.7):
        objs.append(box(0.42, 1.34, 0.14, "court", 0, 0, sz, p))
    # Card reader in front of the door.
    objs.append(lib.cyl(0.05, 0.6, "steel", seg=8, x=-0.55, z=0.72, parent=p))
    objs.append(box(0.1, 0.24, 0.18, "plastic", -0.55, 0.58, 0.72, p, 0.02))
    objs.append(box(0.015, 0.05, 0.1, "led_green", -0.61, 0.74, 0.72, p, 0.003))
    lib.join_objects(objs, "authz_static", parent=p)
    gate = lib.node("gate-authz", parent=p)
    door = []
    for sz in (-0.31, 0.31):
        leaf = lib.node("leaf-authz-l" if sz < 0 else "leaf-authz-r", 0, 0, sz, parent=gate)
        a = box(0.1, 1.2, 0.6, "leaf", 0, 0.04, 0, leaf, 0.02)
        b = box(0.12, 0.3, 0.3, "white", 0, 0.68, 0, leaf, 0.01)
        lib.join_objects([a, b], "authz_leaf", parent=leaf)
    g = lib.node("guard-authz", parent=p)
    person(g, -0.55, -0.95, "ink", "court", math.pi, "authz")
    beacon(p, "authz", 0.0, 1.2, 1.55)


def build_input():
    p = station("input")
    objs = []
    # Scanner arch over a short roller conveyor.
    for sz in (-0.66, 0.66):
        objs.append(box(0.5, 1.2, 0.24, "alu", 0, 0, sz, p, 0.07))
        objs.append(box(0.52, 0.8, 0.03, "plastic", 0, 0.2, sz * 0.82, p, 0.008))
    objs.append(box(0.56, 0.26, 1.58, "alu", 0, 1.16, 0, p, 0.08))
    for k in range(9):
        objs.append(lib.cyl(0.055, 1.0, "steel", seg=10, x=-0.8 + k * 0.2, y=0.11, z=-0.5, rx=math.pi / 2, parent=p))
    for sz in (-0.55, 0.55):
        objs.append(box(1.8, 0.2, 0.08, "plastic", 0, 0, sz, p, 0.01))
    # Monitor on a stand.
    objs.append(lib.cyl(0.035, 0.7, "steel", seg=8, x=0.75, z=1.0, parent=p))
    objs.append(box(0.08, 0.42, 0.56, "plastic_dark", 0.75, 0.66, 1.0, p, 0.015))
    objs.append(box(0.02, 0.32, 0.46, "courtSoft", 0.705, 0.71, 1.0, p, 0.004))
    lib.join_objects(objs, "input_static", parent=p)
    gate = lib.node("gate-input", parent=p)
    beam = [box(0.06, 0.04, 1.06, "red", 0, y, 0, gate, 0.004) for y in (0.44, 0.66, 0.88)]
    lib.join_objects(beam, "input_beam", parent=gate)
    g = lib.node("guard-input", parent=p)
    person(g, 0.72, -1.05, "court", "ink", 0.0, "input")
    beacon(p, "input", -0.2, 1.0, 1.55)


def build_params():
    p = station("params")
    objs = []
    for z0, z1 in ((-1.4, -0.72), (0.72, 1.4)):
        objs += wall_piece(p, z0, z1, 0.75, "markSoft", top="mark")
    # Two separate lanes: the command (violet pipe) and the data (sealed crates).
    for sz in (-0.66, 0.66):
        objs.append(box(1.9, 0.34, 0.07, "steel", 0, 0, sz, p, 0.008))
    objs.append(lib.cyl(0.11, 1.9, "violet", seg=12, x=-0.95, y=0.82, z=-0.34, rz=-math.pi / 2, parent=p))
    for xx in (-0.8, 0.8):
        objs.append(box(0.07, 0.82, 0.07, "steel", xx, 0, -0.52, p, 0.006))
        objs.append(box(0.07, 0.07, 0.28, "steel", xx, 0.79, -0.4, p, 0.006))
    for xx in (-0.55, 0.15, 0.72):
        objs.append(box(0.3, 0.24, 0.3, "mark", xx, 0.1, 0.34, p, 0.03))
        objs.append(box(0.31, 0.25, 0.06, "chip", xx, 0.1, 0.34, p, 0.004))
    lib.join_objects(objs, "params_static", parent=p)
    gate = lib.node("gate-params", parent=p)
    div = [box(1.9, 0.6, 0.07, "ink", 0, 0.02, -0.04, gate, 0.015), box(1.9, 0.06, 0.13, "mark", 0, 0.62, -0.04, gate, 0.01)]
    lib.join_objects(div, "params_divider", parent=gate)
    beacon(p, "params", 0.0, 1.08)


def build_rights():
    p = station("rights")
    objs = []
    for z0, z1 in ((-1.5, -0.66), (0.66, 1.5)):
        objs += wall_piece(p, z0, z1, 1.25, "base3", top="chip")
    objs.append(box(0.46, 0.22, 1.5, "chip", 0, 1.28, 0, p))
    objs.append(box(0.1, 0.34, 0.24, "plastic", -0.24, 0.55, 0.92, p, 0.02))
    for k in range(3):
        for j in range(3):
            objs.append(box(0.02, 0.05, 0.05, "silk", -0.3, 0.6 + k * 0.08, 0.85 + j * 0.07, p, 0.004))
    lib.join_objects(objs, "rights_static", parent=p)
    # Round vault door, hinged at one side.
    gate = lib.node("gate-rights", 0.0, 0.0, -0.66, parent=p)
    door = [lib.cyl(0.64, 0.2, "steel", seg=28, bevel=0.04, x=-0.1, y=0.66, z=0.66, rz=-math.pi / 2, parent=gate)]
    door.append(lib.cyl(0.46, 0.06, "alu", seg=28, x=-0.16, y=0.66, z=0.66, rz=-math.pi / 2, parent=gate))
    door.append(lib.ring(0.27, 0.2, 0.06, "chrome", seg=20, x=-0.22, y=0.66, z=0.66, rz=-math.pi / 2, parent=gate))
    for k in range(3):
        door.append(box(0.05, 0.54, 0.055, "chrome", -0.2, 0.39, 0.66, gate, 0.008, rx=0.0))
    door.append(box(0.05, 0.055, 0.54, "chrome", -0.2, 0.63, 0.66, gate, 0.008))
    for k in range(8):
        a = k * math.pi / 4
        door.append(lib.cyl(0.04, 0.05, "chip", seg=8, x=-0.19, y=0.66 + math.sin(a) * 0.54, z=0.66 + math.cos(a) * 0.54, rz=-math.pi / 2, parent=gate))
    lib.join_objects(door, "rights_door", parent=gate)
    beacon(p, "rights", 0.0, 1.15, 1.65)


def build_backup():
    p = lib.part("backup", -4.2, 0.0, 0.0)
    objs = [box(2.5, 0.12, 1.5, "base2", 0, 0, 0, p, 0.03)]
    objs.append(box(2.4, 1.15, 0.08, "base", 0, 0.1, -0.68, p))
    objs.append(box(0.08, 1.15, 1.3, "base", -1.18, 0.1, 0, p))
    # Tape library cabinet.
    objs.append(box(1.5, 1.05, 0.5, "plastic", -0.25, 0.12, -0.35, p, 0.03))
    for y in (0.42, 0.72, 1.02):
        objs.append(box(1.36, 0.04, 0.03, "steel", -0.25, y, -0.085, p, 0.004))
    # Camera on a post: the log that records what happened.
    objs.append(lib.cyl(0.04, 1.5, "steel", seg=8, x=1.05, z=0.55, parent=p))
    objs.append(box(0.36, 0.18, 0.18, "white", 1.0, 1.44, 0.55, p, 0.03, ry=0.5))
    objs.append(lib.cyl(0.065, 0.1, "chip", seg=10, x=0.86, y=1.53, z=0.62, rz=math.pi / 2, parent=p))
    lib.join_objects(objs, "backup_static", parent=p)
    tapes = lib.node("tapes", parent=p)
    t = []
    for row, y in enumerate((0.19, 0.49, 0.79)):
        for k in range(8):
            t.append(box(0.12, 0.2, 0.08, ("court", "mark", "violet")[(k + row) % 3], -0.85 + k * 0.17, y, -0.08, tapes, 0.012))
    t.append(lib.cyl(0.24, 0.1, "chip", seg=18, x=0.82, y=0.12, z=-0.2, parent=tapes))
    t.append(lib.cyl(0.21, 0.34, "court", seg=18, bevel=0.02, x=0.82, y=0.2, z=-0.2, parent=tapes))
    lib.join_objects(t, "backup_tapes", parent=tapes)


def build_data():
    p = lib.part("data", -4.3, 0.0, BACK)
    lib.join_objects(
        [box(1.9, 0.14, 2.0, "base3", 0, 0, 0, p, 0.04), box(0.12, 1.0, 2.0, "base2", -0.95, 0.12, 0, p)],
        "data_base",
        parent=p,
    )
    ok = lib.node("db-ok", parent=p)
    objs = []
    for i in range(3):
        objs.append(lib.cyl(0.66, 0.34, "court", seg=28, bevel=0.05, y=0.16 + i * 0.39, parent=ok))
        objs.append(lib.cyl(0.6, 0.05, "leaf", seg=28, y=0.5 + i * 0.39, parent=ok))
        for k in (-1, 0, 1):
            objs.append(box(0.04, 0.06, 0.08, "led_green", 0.655, 0.3 + i * 0.39, k * 0.14, ok, 0.006))
    lib.join_objects(objs, "db_ok", parent=ok)
    bad = lib.node("db-broken", parent=p)
    objs = [lib.cyl(0.66, 0.34, "red", seg=28, bevel=0.05, y=0.16, parent=bad)]
    objs.append(lib.cyl(0.66, 0.3, "red", seg=9, x=-0.15, y=0.62, z=0.08, rz=0.22, parent=bad))
    objs.append(lib.cyl(0.62, 0.3, "red", seg=7, x=0.2, y=0.98, z=-0.1, rz=-0.35, rx=0.2, parent=bad))
    for x, z, s in ((0.8, 0.6, 0.22), (0.55, -0.8, 0.16), (0.9, -0.2, 0.13)):
        objs.append(box(s, s, s, "red", x, 0.14, z, bad, 0.02, ry=x))
    lib.join_objects(objs, "db_broken", parent=bad)


def build_attackers():
    bots = lib.node("bots")
    for i, (x, z) in enumerate(((-6.05, 1.75), (-6.5, 2.45), (-6.05, 3.2), (-6.75, 3.1), (-6.75, 1.85))):
        r = lib.empty(f"bot{i}", x, 0.0, z, parent=bots)
        objs = [
            box(0.32, 0.34, 0.32, "red", 0, 0.12, 0, r, 0.05),
            box(0.26, 0.2, 0.26, "plastic_grey", 0, 0.5, 0, r, 0.04),
            box(0.02, 0.05, 0.16, "gold", 0.14, 0.58, 0, r, 0.004),
            lib.cyl(0.015, 0.16, "steel", seg=6, y=0.7, parent=r),
            box(0.1, 0.12, 0.34, "plastic_dark", 0, 0, 0, r, 0.02),
        ]
        lib.join_objects(objs, f"bot_mesh{i}", parent=r)
    spy = lib.node("spy")
    person(spy, -2.9, 4.15, "chip", "red", 0.9, "spy")
    objs = [box(0.42, 0.05, 0.3, "plastic_grey", -2.45, 0.42, 3.95, spy, 0.01), box(0.4, 0.26, 0.03, "plastic", -2.45, 0.46, 3.8, spy, 0.008)]
    objs.append(box(0.34, 0.42, 0.34, "mark", -2.45, 0.0, 3.95, spy, 0.02))
    for r in (0.16, 0.3):
        objs.append(lib.ring(r + 0.035, r, 0.03, "red", seg=18, x=-2.1, y=0.95, z=3.6, rx=math.pi / 2, parent=spy))
    lib.join_objects(objs, "spy_kit", parent=spy)
    bad = lib.node("intruder")
    person(bad, -6.4, 3.35, "chip", "red", 0.4, "thief")
    objs = [lib.ring(0.11, 0.06, 0.035, "gold", seg=14, x=-6.05, y=0.62, z=3.4, rx=math.pi / 2, parent=bad)]
    objs.append(box(0.3, 0.05, 0.035, "gold", -5.82, 0.6, 3.4, bad, 0.006))
    objs.append(box(0.05, 0.1, 0.035, "gold", -5.72, 0.52, 3.4, bad, 0.006))
    lib.join_objects(objs, "thief_key", parent=bad)


def build_hall():
    """Raised floor, road, and the server hall around the checkpoints."""
    objs = [lib.box(13.6, 0.24, 8.8, "sheet", x=-0.2, y=-0.24, bevel=0.06, segments=1)]
    for k in range(17):
        objs.append(box(0.015, 0.004, 8.6, "grid", -6.6 + k * 0.8, 0.0, 0, None, 0.0))
    for k in range(11):
        objs.append(box(13.4, 0.004, 0.015, "grid", -0.2, 0.0, -4.0 + k * 0.8, None, 0.0))
    # Road.
    road = "base"
    objs.append(box(13.0, 0.03, 1.1, road, -0.6, 0.004, FRONT, None, 0.0))
    objs.append(box(1.1, 0.03, 6.1, road, 5.9, 0.005, 0.0, None, 0.0))
    objs.append(box(9.4, 0.03, 1.1, road, 1.3, 0.006, BACK, None, 0.0))
    for x, z, ry in [(-6.0 + k * 1.45, FRONT, 0) for k in range(9)] + [(-2.8 + k * 1.45, BACK, math.pi) for k in range(6)]:
        for s in (-1, 1):
            objs.append(box(0.26, 0.006, 0.06, "base3", x, 0.035, z + s * 0.09, None, 0.0, ry=s * 0.6 * (1 if ry == 0 else -1)))
    lib.join_objects(objs, "floor")

    # Server racks along the back and right walls.
    racks = []
    for k in range(8):
        x = -3.4 + k * 1.02
        racks.append(box(0.86, 1.25, 0.55, "plastic", x, 0, -4.1, None, 0.03))
        for u in range(6):
            racks.append(box(0.74, 0.13, 0.03, "plastic_grey", x, 0.1 + u * 0.185, -3.815, None, 0.004))
            racks.append(box(0.05, 0.04, 0.02, "led_green" if (u + k) % 3 else "gold", x + 0.3, 0.145 + u * 0.185, -3.79, None, 0.002))
    racks.append(box(13.6, 0.55, 0.14, "base2", -0.2, 0, -4.47, None, 0.02))
    racks.append(box(0.14, 0.55, 8.8, "base2", 6.67, 0, 0, None, 0.02))
    lib.join_objects(racks, "racks")


def build_flows():
    stops = [(x - d * 0.75, z) for x, z, d in STATIONS.values()]
    start = (-6.3, FRONT)
    pts = [[start, stops[0]]]
    for k in range(1, 7):
        a, b = stops[k - 1], stops[k]
        if a[1] != b[1]:
            pts.append([a, (5.9, FRONT), (5.9, BACK), b])
        else:
            pts.append([a, b])
    pts.append([stops[6], (-3.5, BACK)])
    for i, line in enumerate(pts):
        lib.flow("road", i, [(x, ROAD_Y, z) for x, z in line])
    restore = [(-3.4, 0.14, -0.1), (-3.0, 0.14, -0.7), (-3.0, 0.14, -1.9), (-3.5, 0.14, BACK)]
    lib.flow("restore", 0, restore)
    lib.join_objects(
        [box(0.09, 0.07, 1.3, "court", -3.0, 0.0, -1.3, None, 0.01), box(0.5, 0.07, 0.09, "court", -3.2, 0.0, -0.68, None, 0.01)],
        "restore_cable",
    )


def main() -> None:
    lib.reset()
    build_hall()
    build_edge()
    build_tls()
    build_authn()
    build_authz()
    build_input()
    build_params()
    build_rights()
    build_backup()
    build_data()
    build_attackers()
    build_flows()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'defense-layers.glb')}")


if __name__ == "__main__":
    main()
