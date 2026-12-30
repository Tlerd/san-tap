"""Message queue / event log scene for `message-queue`.

Parts: producer, database, outbox, relay, partition, consumer, group2, dlq
Nodes: consumer0..3, gear0..2, relay_head, lid
Flows: in:0..2, out:0..2, relay:0..1, report:0, dlq:0
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

LANES = (-1.8, 0.0, 1.8)


def server(part, w=1.2, h=2.0, d=1.2, body="base2", units=5):
    lib.box(w, h, d, body, parent=part, bevel=0.07)
    step = (h - 0.3) / units
    for i in range(units):
        y = 0.16 + i * step
        lib.box(w - 0.16, step - 0.07, 0.05, "plastic", parent=part, y=y, z=d / 2, bevel=0.012, segments=1)
        for k in range(3):
            lib.box(0.17, step - 0.17, 0.03, "alu_dark", parent=part, x=-w / 2 + 0.28 + k * 0.21, y=y + 0.05, z=d / 2 + 0.035)
        lib.box(0.06, 0.06, 0.03, "led_green", parent=part, x=w / 2 - 0.19, y=y + step / 2 - 0.06, z=d / 2 + 0.035)
        lib.box(0.06, 0.06, 0.03, "mark", parent=part, x=w / 2 - 0.31, y=y + step / 2 - 0.06, z=d / 2 + 0.035)


def build_producer():
    p = lib.part("producer", -5.6, 0.0, -1.0)
    server(p, 1.4, 2.2, 1.2, "base", 5)


def build_database():
    p = lib.part("database", -5.9, 0.0, 2.3)
    for i in range(3):
        lib.cyl(0.78, 0.38, "violet", seg=32, bevel=0.05, parent=p, y=i * 0.44)
        lib.ring(0.8, 0.74, 0.05, "ink", seg=32, parent=p, y=i * 0.44 + 0.34)
    lib.cyl(0.68, 0.1, "base3", seg=32, parent=p, y=1.24)


def build_outbox():
    p = lib.part("outbox", -4.0, 0.0, 2.7)
    lib.box(1.5, 0.14, 1.2, "alu_dark", parent=p, bevel=0.03)
    lib.box(1.5, 0.34, 0.08, "alu", parent=p, y=0.14, z=-0.56)
    for sx in (-0.71, 0.71):
        lib.box(0.08, 0.24, 1.2, "alu", parent=p, x=sx, y=0.14)


def build_relay():
    p = lib.part("relay", -4.0, 0.0, 0.9)
    lib.box(0.9, 0.55, 0.8, "court", parent=p, bevel=0.1)
    lib.box(0.62, 0.42, 0.55, "mint", parent=p, y=0.62, bevel=0.12, segments=3)
    head = lib.node("relay_head", 0.0, 0.62, 0.0, parent=p)
    for sx in (-0.14, 0.14):
        lib.cyl(0.065, 0.04, "chip", seg=16, parent=head, x=sx, y=0.24, z=0.29, rx=math.pi / 2)
    lib.cyl(0.03, 0.28, "steel", seg=10, parent=head, y=0.42)
    lib.cyl(0.09, 0.09, "mark", seg=14, bevel=0.03, parent=head, y=0.68)


def build_partitions():
    p = lib.part("partition", -0.2, 0.0, 0.0)
    objs = []
    for z in LANES:
        # side rails
        for dz in (-0.58, 0.58):
            objs.append(lib.box(6.2, 0.2, 0.1, "steel", parent=p, y=0.34, z=z + dz, bevel=0.025, segments=1))
            objs.append(lib.box(6.2, 0.04, 0.04, "mark", parent=p, y=0.54, z=z + dz))
        # rollers
        for i in range(25):
            x = -3.0 + i * 0.25
            objs.append(lib.cyl(0.085, 1.06, "alu", seg=12, parent=p, x=x, y=0.415, z=z - 0.53, rx=math.pi / 2))
        # legs
        for x in (-2.8, 0.0, 2.8):
            for dz in (-0.52, 0.52):
                objs.append(lib.box(0.12, 0.34, 0.12, "base3", parent=p, x=x, z=z + dz))
                objs.append(lib.box(0.24, 0.04, 0.24, "plastic_grey", parent=p, x=x, z=z + dz))
        # intake hopper at the left end
        objs.append(lib.box(0.1, 0.55, 1.26, "ink", parent=p, x=-3.2, y=0.34, bevel=0.02, segments=1))
    lib.join_objects(objs, "conveyors", parent=p)


def worker(name, parent, x, z, body):
    n = lib.node(name, x, 0.0, z, parent=parent)
    lib.box(1.0, 0.5, 1.1, "base2", parent=n, bevel=0.07)
    lib.box(0.82, 0.62, 0.9, body, parent=n, y=0.5, bevel=0.09)
    lib.box(0.05, 0.34, 0.62, "chip", parent=n, x=-0.42, y=0.66, bevel=0.015, segments=1)
    for k in range(3):
        lib.box(0.02, 0.04, 0.4 - k * 0.08, "mint", parent=n, x=-0.452, y=0.72 + k * 0.09, z=-0.04)
    for k in range(4):
        lib.box(0.5, 0.05, 0.06, "plastic", parent=n, x=0.05, y=1.12, z=-0.21 + k * 0.14)
    lib.box(0.09, 0.09, 0.04, "led_green", parent=n, x=0.28, y=0.9, z=0.46)


def build_consumers():
    p = lib.part("consumer", 4.2, 0.0, 0.0)
    for i, z in enumerate(LANES):
        worker(f"consumer{i}", p, 0.0, z, "court")
    worker("consumer3", p, 0.0, 3.5, "court")


def build_group2():
    p = lib.part("group2", 3.3, 0.0, -3.7)
    lib.box(2.3, 0.45, 0.9, "base2", parent=p, bevel=0.06)
    lib.box(0.16, 0.45, 0.16, "steel", parent=p, y=0.45)
    lib.box(2.0, 1.25, 0.14, "plastic", parent=p, y=0.85, bevel=0.05)
    lib.box(1.8, 1.05, 0.03, "inkSoft", parent=p, y=0.95, z=0.085)
    for i, h in enumerate((0.34, 0.55, 0.46, 0.78, 0.66)):
        lib.box(0.2, h, 0.04, "violet", parent=p, x=-0.6 + i * 0.3, y=1.05, z=0.11)


def build_dlq():
    p = lib.part("dlq", 1.6, 0.0, 3.6)
    lib.box(1.4, 0.08, 1.0, "red", parent=p, bevel=0.02)
    for sz in (-0.46, 0.46):
        lib.box(1.4, 0.62, 0.08, "red", parent=p, y=0.08, z=sz, bevel=0.02)
    for sx in (-0.66, 0.66):
        lib.box(0.08, 0.62, 0.84, "red", parent=p, x=sx, y=0.08, bevel=0.02)
    for k in range(4):
        lib.box(0.14, 0.4, 0.03, "redSoft", parent=p, x=-0.45 + k * 0.3, y=0.18, z=0.51)


def cable(channel, index, pts, material="steel"):
    lib.trace(channel, index, [(x, 0.0, z) for x, z in pts], width=0.09, thickness=0.02, material=material)
    lib.flow(channel, index, [(x, 0.06, z) for x, z in pts])


def build_wires():
    for i, z in enumerate(LANES):
        zz = -1.0 + (i - 1) * 0.24
        cable("in", i, [(-4.9, zz), (-4.35 - abs(i - 1) * 0.0, zz), (-4.0, z), (-3.45, z)])
        cable("out", i, [(3.0, z), (3.7, z)], "copper")
    cable("relay", 0, [(-5.6, 1.5), (-5.6, 0.9), (-4.45, 0.9)], "copper")
    cable("relay", 1, [(-4.0, 0.5), (-4.0, 0.0), (-3.45, 0.0)], "copper")
    cable("report", 0, [(0.4, -2.45), (0.4, -3.7), (2.1, -3.7)], "copper")
    cable("dlq", 0, [(2.9, 2.45), (2.9, 3.6), (2.35, 3.6)], "red")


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
    build_producer()
    build_database()
    build_outbox()
    build_relay()
    build_partitions()
    build_consumers()
    build_group2()
    build_dlq()
    build_wires()
    merge_meshes()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'message-queue.glb')}")


if __name__ == "__main__":
    main()
