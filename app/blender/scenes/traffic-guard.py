"""Traffic guard scene for `traffic-guard`.

Parts: client, limiter, queue, workers, server, breaker, partner
Nodes: client0..2, gate_arm, lever, worker0..3
Flows: in:0..2, work:0..3, out:0..3, partner:0
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

CLIENTS = (-1.9, 0.0, 1.9)
WORKERS = (-1.8, -0.6, 0.6, 1.8)


def build_clients():
    p = lib.part("client", -6.0, 0.0, 0.0)
    for i, z in enumerate(CLIENTS):
        n = lib.node(f"client{i}", 0.0, 0.0, z, parent=p)
        lib.box(0.9, 0.12, 0.6, "base3", parent=n, bevel=0.03)
        lib.box(0.14, 1.45, 0.86, "plastic", parent=n, y=0.12, bevel=0.06, segments=3)
        lib.box(0.02, 1.15, 0.74, "inkSoft", parent=n, x=0.08, y=0.27)
        for k in range(3):
            lib.box(0.02, 0.14, 0.56, "violet" if k else "ink", parent=n, x=0.095, y=0.42 + k * 0.28)
        lib.box(0.02, 0.04, 0.2, "steel", parent=n, x=0.08, y=1.47)


def build_limiter():
    # token bucket: open cage so the tokens (drawn by code) stay visible
    p = lib.part("limiter", -3.3, 0.0, -2.5)
    lib.cyl(0.85, 0.16, "ink", seg=32, bevel=0.03, parent=p)
    for i in range(14):
        a = 2 * math.pi * i / 14
        lib.cyl(0.035, 1.9, "alu", seg=8, parent=p, x=0.78 * math.cos(a), y=0.16, z=0.78 * math.sin(a))
    for y in (0.9, 2.04):
        lib.ring(0.84, 0.72, 0.09, "gold", seg=32, parent=p, y=y)
    # refill pipe on top
    lib.box(0.16, 2.9, 0.16, "steel", parent=p, z=-1.05, bevel=0.02)
    lib.box(0.16, 0.16, 1.05, "steel", parent=p, y=2.74, z=-0.58, bevel=0.02)
    lib.cyl(0.14, 0.24, "copper", seg=16, parent=p, y=2.54, z=-0.1)


def build_gate():
    p = lib.part("limiter", -3.3, 0.0, 0.0)
    for sz in (-0.95, 0.95):
        lib.box(0.34, 1.05, 0.34, "base2", parent=p, z=sz, bevel=0.06)
        lib.box(0.2, 0.1, 0.2, "mark", parent=p, y=1.05, z=sz, bevel=0.02)
    arm = lib.node("gate_arm", 0.0, 0.86, -0.82, parent=p)
    for k in range(8):
        lib.box(0.09, 0.11, 0.2, "red" if k % 2 == 0 else "white", parent=arm, z=0.1 + k * 0.2)


def build_queue():
    p = lib.part("queue", -1.3, 0.0, 0.0)
    lib.box(2.9, 0.05, 1.3, "inkSoft", parent=p, bevel=0.01, segments=1)
    for sz in (-0.75, 0.75):
        for i in range(4):
            x = -1.35 + i * 0.9
            lib.cyl(0.14, 0.05, "plastic_grey", seg=16, parent=p, x=x, z=sz)
            lib.cyl(0.035, 0.68, "chrome", seg=10, parent=p, x=x, y=0.05, z=sz)
            lib.cyl(0.065, 0.08, "gold", seg=12, bevel=0.02, parent=p, x=x, y=0.73, z=sz)
        for i in range(3):
            x = -0.9 + i * 0.9
            lib.box(0.84, 0.06, 0.035, "violet", parent=p, x=x, y=0.62, z=sz)


def build_workers():
    p = lib.part("workers", 1.45, 0.0, 0.0)
    for i, z in enumerate(WORKERS):
        n = lib.node(f"worker{i}", 0.0, 0.0, z, parent=p)
        lib.box(1.0, 0.18, 0.9, "base2", parent=n, bevel=0.04)
        lib.box(0.82, 0.04, 0.72, "chip", parent=n, y=0.18)
        lib.box(0.12, 0.6, 0.86, "court", parent=n, x=0.52, bevel=0.03)
        lib.box(0.03, 0.08, 0.08, "led_green", parent=n, x=0.455, y=0.46)


def build_server():
    p = lib.part("server", 2.9, 0.0, 0.0)
    lib.box(1.1, 2.3, 4.4, "base", parent=p, bevel=0.09)
    for i in range(5):
        y = 0.22 + i * 0.4
        for z in (-1.4, 0.0, 1.4):
            lib.box(0.05, 0.3, 1.2, "plastic", parent=p, x=-0.55, y=y, z=z, bevel=0.012, segments=1)
            for k in range(4):
                lib.box(0.03, 0.2, 0.18, "alu_dark", parent=p, x=-0.59, y=y + 0.05, z=z - 0.38 + k * 0.22)
            lib.box(0.03, 0.06, 0.06, "led_green", parent=p, x=-0.59, y=y + 0.12, z=z + 0.5)
    for k in range(10):
        lib.box(0.8, 0.04, 0.12, "plastic_grey", parent=p, y=2.3, z=-1.8 + k * 0.4)


def build_breaker():
    p = lib.part("breaker", 4.7, 0.0, 0.0)
    lib.box(0.8, 1.0, 0.9, "base2", parent=p, bevel=0.08)
    lib.box(0.6, 0.1, 0.7, "mark", parent=p, y=1.0, bevel=0.02)
    for sx in (-0.2, 0.2):
        lib.cyl(0.075, 0.12, "copper", seg=14, parent=p, x=sx, y=1.1)
    lever = lib.node("lever", -0.2, 1.24, 0.0, parent=p)
    lib.box(0.5, 0.08, 0.14, "chrome", parent=lever, x=0.22, y=-0.03, bevel=0.02)
    lib.box(0.16, 0.18, 0.3, "red", parent=lever, x=0.42, y=-0.02, bevel=0.05)


def build_partner():
    p = lib.part("partner", 6.5, 0.0, 0.0)
    lib.box(1.7, 1.5, 1.9, "violet", parent=p, bevel=0.07)
    lib.box(1.9, 0.18, 2.1, "ink", parent=p, y=1.5, bevel=0.04)
    for i in range(3):
        lib.box(0.05, 0.42, 0.34, "inkSoft", parent=p, x=-0.86, y=0.8, z=-0.55 + i * 0.55)
    lib.box(0.05, 0.62, 0.42, "plastic", parent=p, x=-0.86, z=0.0)
    lib.box(0.7, 0.3, 0.9, "base", parent=p, y=1.68, bevel=0.04)
    lib.cyl(0.035, 0.7, "steel", seg=10, parent=p, x=0.5, y=1.68, z=-0.7)
    lib.ring(0.22, 0.17, 0.04, "steel", seg=20, parent=p, x=0.5, y=2.36, z=-0.7)


def cable(channel, index, pts, material="steel"):
    lib.trace(channel, index, [(x, 0.0, z) for x, z in pts], width=0.09, thickness=0.02, material=material)
    lib.flow(channel, index, [(x, 0.08, z) for x, z in pts])


def build_wires():
    for i, z in enumerate(CLIENTS):
        cable("in", i, [(-5.45, z), (-4.6, z), (-3.9, z * 0.15), (-2.75, z * 0.15)])
    for i, z in enumerate(WORKERS):
        cable("work", i, [(0.2, z * 0.12), (0.45, z * 0.12), (0.75, z), (0.93, z)], "copper")
    cable("partner", 0, [(3.5, 0.0), (5.65, 0.0)], "copper")


def merge_meshes():
    """One mesh per parent (part/node) to keep draw calls low on phones."""
    groups: dict = {}
    for o in list(lib.bpy.context.scene.collection.objects):
        # Dây giữ riêng từng sợi để code ẩn cùng thiết bị.
        if o.type != "MESH" or not o.data.polygons or o.name.startswith("trace:"):
            continue
        groups.setdefault(o.parent, []).append(o)
    for n, (parent, objs) in enumerate(groups.items()):
        lib.join_objects(objs, f"mesh_{n}", parent=parent)


def main():
    lib.reset()
    build_clients()
    build_limiter()
    build_gate()
    build_queue()
    build_workers()
    build_server()
    build_breaker()
    build_partner()
    build_wires()
    merge_meshes()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'traffic-guard.glb')}")


if __name__ == "__main__":
    main()
