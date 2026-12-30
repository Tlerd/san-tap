"""API contract scene for `api-contract`.

Parts: client, old, contract, server, database, table, gateway
Nodes: none
Flows: req:0 res:0 (client <-> server), old:0 (old client <-> server),
       db:0 (server <-> database), table:0 (server <-> table), ext:0 (server <-> gateway)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def phone(part, w, h, body, screen, rows):
    lib.box(w * 0.8, 0.14, 0.8, "base3", parent=part, bevel=0.04)
    lib.box(w, h, 0.16, body, parent=part, y=0.14, bevel=0.07, segments=3)
    lib.box(w - 0.14, h - 0.34, 0.02, screen, parent=part, y=0.3, z=0.09)
    lib.box(0.28, 0.04, 0.02, "steel", parent=part, y=h + 0.02, z=0.09)
    for k in range(rows):
        y = 0.44 + k * 0.34
        lib.box(w - 0.34, 0.22, 0.02, "white", parent=part, y=y, z=0.11)
        lib.box(0.12, 0.12, 0.02, "court" if k % 2 else "violet", parent=part, x=-w / 2 + 0.28, y=y + 0.05, z=0.13)
        lib.box(w - 0.68, 0.05, 0.02, "base2", parent=part, x=0.1, y=y + 0.09, z=0.13)


def build_client():
    p = lib.part("client", -5.0, 0.0, -0.3)
    phone(p, 1.45, 2.4, "plastic", "inkSoft", 5)


def build_old():
    p = lib.part("old", -5.0, 0.0, 2.7)
    phone(p, 1.05, 1.5, "plastic_grey", "markSoft", 3)


def build_contract():
    p = lib.part("contract", -0.6, 0.0, -3.0)
    lib.box(2.0, 0.14, 0.9, "base2", parent=p, bevel=0.03)
    lib.box(1.6, 1.9, 0.08, "sheet", parent=p, y=0.14, bevel=0.02)
    for k in range(7):
        w = (1.2, 0.9, 1.1, 0.7, 1.15, 0.8, 1.0)[k]
        lib.box(w, 0.07, 0.02, "ink" if k == 0 else "base3", parent=p, x=-0.62 + w / 2, y=1.78 - k * 0.22, z=0.05)
    lib.cyl(0.24, 0.04, "red", seg=20, parent=p, x=0.45, y=0.5, z=0.04, rx=math.pi / 2)
    lib.cyl(0.1, 1.8, "gold", seg=14, parent=p, x=0.9, y=2.08, rz=math.pi / 2)


def build_server():
    p = lib.part("server", 2.0, 0.0, 0.0)
    lib.box(1.5, 2.4, 1.5, "base", parent=p, bevel=0.09)
    for i in range(6):
        y = 0.18 + i * 0.36
        lib.box(1.3, 0.28, 0.05, "plastic", parent=p, y=y, z=0.75, bevel=0.012, segments=1)
        for k in range(4):
            lib.box(0.17, 0.17, 0.03, "alu_dark", parent=p, x=-0.46 + k * 0.21, y=y + 0.055, z=0.785)
        lib.box(0.06, 0.06, 0.03, "led_green", parent=p, x=0.5, y=y + 0.11, z=0.785)
    lib.box(0.05, 1.3, 0.9, "plastic", parent=p, x=-0.75, y=0.5, bevel=0.02)
    for k in range(5):
        lib.box(0.8, 0.04, 0.1, "plastic_grey", parent=p, y=2.4, z=-0.5 + k * 0.25)


def build_database():
    p = lib.part("database", 5.2, 0.0, 0.0)
    for i in range(3):
        lib.cyl(0.9, 0.46, "violet", seg=36, bevel=0.06, parent=p, y=i * 0.54)
        lib.ring(0.92, 0.86, 0.06, "ink", seg=36, parent=p, y=i * 0.54 + 0.4)
    lib.cyl(0.8, 0.12, "base3", seg=36, parent=p, y=1.54)


def build_table():
    # a board holding rows (idempotency keys, ledger, steps); rows are drawn by code
    p = lib.part("table", 3.0, 0.0, 3.0)
    lib.box(3.4, 0.14, 2.1, "base2", parent=p, bevel=0.04)
    lib.box(3.2, 0.04, 1.9, "sheet", parent=p, y=0.14)
    lib.box(3.2, 0.03, 0.34, "ink", parent=p, y=0.17, z=-0.78)
    for k in range(3):
        lib.box(3.2, 0.015, 0.02, "grid", parent=p, y=0.18, z=-0.14 + k * 0.46)
    lib.cyl(0.09, 3.4, "gold", seg=14, parent=p, x=1.7, y=0.2, z=-1.05, rz=math.pi / 2)


def build_gateway():
    p = lib.part("gateway", 5.0, 0.0, -3.0)
    lib.box(1.8, 1.3, 1.3, "court", parent=p, bevel=0.07)
    lib.box(2.0, 0.18, 1.5, "ink", parent=p, y=1.3, bevel=0.04)
    for i in range(3):
        lib.box(0.34, 0.4, 0.05, "inkSoft", parent=p, x=-0.55 + i * 0.55, y=0.68, z=0.66)
    lib.box(0.42, 0.52, 0.05, "plastic", parent=p, z=0.66)
    lib.cyl(0.3, 0.08, "gold", seg=24, bevel=0.02, parent=p, y=1.78, z=0.0, rx=math.pi / 2)
    lib.box(0.1, 0.3, 0.1, "steel", parent=p, y=1.45)


def cable(channel, index, pts, material="steel"):
    lib.trace(channel, index, [(x, 0.0, z) for x, z in pts], width=0.09, thickness=0.02, material=material)
    lib.flow(channel, index, [(x, 0.08, z) for x, z in pts])


def build_wires():
    cable("req", 0, [(-4.2, -0.55), (1.2, -0.55)], "copper")
    cable("res", 0, [(1.2, 0.2), (-4.2, 0.2)])
    cable("old", 0, [(-4.4, 2.7), (-1.0, 2.7), (0.6, 0.6), (1.2, 0.6)])
    cable("db", 0, [(2.8, 0.0), (4.2, 0.0)], "copper")
    cable("table", 0, [(2.0, 0.85), (2.0, 1.9)], "copper")
    cable("ext", 0, [(2.0, -0.85), (2.0, -3.0), (4.0, -3.0)], "copper")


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
    build_client()
    build_old()
    build_contract()
    build_server()
    build_database()
    build_table()
    build_gateway()
    build_wires()
    merge_meshes()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'api-contract.glb')}")


if __name__ == "__main__":
    main()
