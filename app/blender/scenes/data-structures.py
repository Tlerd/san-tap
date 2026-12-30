"""`data-structures`: array, hash table, tree, graph and Bloom filter stations.

Only one station is shown at a time (JS), so all stations share the origin.
Recolourable bodies are `node:*`; JS places tree/hash items and draws edges.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import bmesh

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def sphere(r, material, parent, y=0.0, x=0.0, z=0.0, sub=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return lib._make_mesh_obj(bm, material, name="ball", x=x, y=y, z=z, parent=parent, smooth=True, sharp_angle=math.radians(60))


def array_station():
    st = lib.part("array")
    base = []
    for row in range(2):
        z = -0.85 + row * 1.7
        # memory rail with screws, one per row of 8 slots
        base.append(lib.box(9.1, 0.16, 1.25, "alu_dark", parent=st, z=z, bevel=0.05, segments=1))
        base.append(lib.box(8.9, 0.04, 0.1, "gold", parent=st, y=0.16, z=z + 0.5))
        for x in (-4.4, 4.4):
            base.append(lib.cyl(0.09, 0.05, "chrome", seg=12, parent=st, x=x, y=0.16, z=z - 0.4))
    lib.join_objects(base, "array_rails", parent=st)
    for i in range(16):
        x = (i % 8 - 3.5) * 1.05
        z = -0.85 + (i // 8) * 1.7
        cell = lib.node(f"a{i}", x, 0.16, z, parent=st)
        lib.box(0.88, 0.62, 0.8, "base3", parent=cell, bevel=0.1, segments=2)


def hash_station():
    st = lib.part("hash")
    # hash function machine: funnel on a box, buckets in a row in front of it
    m = [
        lib.box(2.4, 0.7, 0.9, "ink", parent=st, z=-3.35, bevel=0.12, segments=2),
        lib.cyl(0.2, 0.55, "steel", top_r=0.62, seg=24, parent=st, y=0.7, z=-3.35),
        lib.ring(0.68, 0.55, 0.08, "chrome", seg=24, parent=st, y=1.24, z=-3.35),
        lib.box(1.3, 0.05, 0.5, "gold", parent=st, y=0.71, z=-3.0),
        lib.box(9.3, 0.1, 0.16, "steel", parent=st, z=-2.62),
    ]
    lib.join_objects(m, "hasher", parent=st)
    for b in range(8):
        x = (b - 3.5) * 1.12
        tray = lib.node(f"b{b}", x, 0.0, -1.9, parent=st)
        lib.box(0.92, 0.12, 0.92, "base3", parent=tray, bevel=0.04, segments=1)
        for dx in (-0.44, 0.44):
            lib.box(0.07, 0.34, 0.92, "base3", parent=tray, x=dx, bevel=0.02, segments=1)
        lib.box(0.92, 0.34, 0.07, "base3", parent=tray, z=-0.44, bevel=0.02, segments=1)
        lib.flow("hash", b, [(0.0, 1.0, -3.35), (0.0, 0.5, -2.62), (x, 0.5, -2.62), (x, 0.4, -2.2)])
    for i in range(12):
        it = lib.node(f"h{i}", (i - 5.5) * 0.7, 0.14, 2.5, parent=st)
        body = [lib.box(0.74, 0.36, 0.46, "sheet", parent=it, bevel=0.08, segments=2)]
        lib.join_objects(body, f"rec{i}", parent=it)


def tree_station():
    st = lib.part("tree")
    for i in range(15):
        n = lib.node(f"t{i}", (i - 7) * 0.6, 0.0, 0.0, parent=st)
        lib.cyl(0.42, 0.1, "steel", seg=24, bevel=0.02, parent=n)
        face = lib.node(f"tf{i}", 0.0, 0.1, 0.0, parent=n)
        lib.cyl(0.38, 0.22, "base3", seg=24, bevel=0.06, parent=face)


def graph_station():
    st = lib.part("graph")
    for i in range(12):
        n = lib.node(f"g{i}", (i - 5.5) * 0.7, 0.0, 0.0, parent=st)
        lib.cyl(0.46, 0.08, "steel", seg=24, bevel=0.02, parent=n)
        face = lib.node(f"gf{i}", 0.0, 0.08, 0.0, parent=n)
        # little person: body and head
        lib.cyl(0.3, 0.5, "base3", top_r=0.16, seg=20, bevel=0.05, parent=face)
        sphere(0.22, "base3", face, y=0.68)


def bloom_station():
    st = lib.part("bloom")
    board = [lib.box(9.4, 0.16, 3.3, "pcb", parent=st, bevel=0.06, segments=1)]
    for x in (-4.5, 4.5):
        for z in (-1.45, 1.45):
            board.append(lib.ring(0.14, 0.07, 0.02, "gold", seg=16, parent=st, x=x, y=0.16, z=z))
    lib.join_objects(board, "bloom_board", parent=st)
    for i in range(24):
        x = (i % 12 - 5.5) * 0.72
        z = -0.75 + (i // 12) * 1.5
        sw = lib.node(f"s{i}", x, 0.16, z, parent=st)
        lib.box(0.56, 0.1, 0.92, "plastic", parent=sw, bevel=0.03, segments=1)
        bit = lib.node(f"sf{i}", 0.0, 0.1, 0.0, parent=sw)
        lib.box(0.42, 0.22, 0.58, "base2", parent=bit, bevel=0.07, segments=2)


def main():
    lib.reset()
    array_station()
    hash_station()
    tree_station()
    graph_station()
    bloom_station()
    print("Exported", lib.export_glb(lib.OUT_DIR / "data-structures.glb"))


if __name__ == "__main__":
    main()
