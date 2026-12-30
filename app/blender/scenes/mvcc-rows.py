"""Phiên bản dòng và hai giao dịch cho cảnh `mvcc-rows`.

part: txa, txb, versions, lock, queue, vacuum
node: ver0..5 (con face0..5), lockbody, shackle, ticket0..2, screenA, screenB, bin
flow: a, b, c, vacuum
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def b(w, h, d, m, x, y, z, parent, bevel=0.02, **kw):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=parent, bevel=bevel, segments=1, **kw)


def desk(part_id: str, x: float, colour: str, screen: str) -> None:
    """Một phiên làm việc: bàn, màn hình, bàn phím, cốc, ghế."""
    p = lib.part(part_id)
    objs = [b(2.3, 0.14, 1.7, "base", x, 0.72, 0.1, p, 0.05)]
    for dx in (-1.0, 1.0):
        for dz in (-0.7, 0.7):
            objs.append(b(0.12, 0.72, 0.12, "steel", x + dx, 0.0, 0.1 + dz, p))
    objs += [
        b(0.5, 0.05, 0.34, "plastic", x, 0.86, -0.42, p),
        b(0.1, 0.4, 0.08, "steel", x, 0.9, -0.48, p),
        b(1.6, 1.0, 0.09, "plastic", x, 1.12, -0.45, p, 0.04),
        b(1.2, 0.07, 0.42, "plastic_grey", x - 0.1, 0.86, 0.45, p),
        lib.cyl(0.13, 0.26, colour, seg=14, x=x + 0.85, y=0.86, z=0.4, parent=p),
        b(0.8, 0.1, 0.7, colour, x, 0.45, 1.45, p, 0.05),
        b(0.8, 0.75, 0.1, colour, x, 0.55, 1.8, p, 0.05),
        lib.cyl(0.07, 0.45, "steel", seg=10, x=x, y=0.0, z=1.45, parent=p),
    ]
    for i in range(10):
        objs.append(b(0.08, 0.02, 0.07, "silk", x - 0.6 + i * 0.11, 0.93, 0.4 + (i % 2) * 0.1, p, 0.0))
    lib.join_objects(objs, f"{part_id}_desk", parent=p)
    s = lib.node(screen, parent=p)
    b(1.46, 0.86, 0.02, "sheet", x, 1.19, -0.395, s, 0.0)


def build_versions() -> None:
    v = lib.part("versions")
    objs = [b(5.6, 0.34, 3.0, "alu_dark", 0, 0.0, 0.1, v, 0.08), b(5.4, 0.04, 2.8, "court", 0, 0.34, 0.1, v, 0.02)]
    for row in range(2):
        z = -0.6 + row * 1.4
        for s in range(3):
            x = (s - 1) * 1.7
            objs.append(b(1.45, 0.025, 1.05, "courtSoft", x, 0.38, z, v, 0.01))
        for s in range(2):
            x = -0.85 + s * 1.7
            objs.append(b(0.3, 0.03, 0.08, "gold", x - 0.05, 0.39, z, v, 0.0))
            objs.append(lib.cyl(0.11, 0.04, "gold", top_r=0.0, seg=3, x=x + 0.1, y=0.39, z=z, parent=v))
    lib.join_objects(objs, "shelf", parent=v)
    for row in range(2):
        z = -0.6 + row * 1.4
        for s in range(3):
            i = row * 3 + s
            x = (s - 1) * 1.7
            n = lib.node(f"ver{i}", x, 0.4, z, parent=v)
            face = lib.node(f"face{i}", parent=n)
            lib.box(1.32, 0.12, 0.94, "sheet", parent=face, bevel=0.04, segments=1, name=f"face{i}_mesh")
            deco = [
                b(1.32, 0.02, 0.2, "base2", 0, 0.12, -0.36, n, 0.0),
                b(0.7, 0.015, 0.06, "ink", -0.2, 0.12, -0.04, n, 0.0),
                b(0.95, 0.015, 0.05, "base3", -0.08, 0.12, 0.14, n, 0.0),
                b(0.55, 0.015, 0.05, "base3", -0.28, 0.12, 0.3, n, 0.0),
                lib.cyl(0.08, 0.03, "steel", seg=10, x=0.48, y=0.12, z=-0.36, parent=n),
            ]
            lib.join_objects(deco, f"ver{i}_deco", parent=n)


def build_lock() -> None:
    p = lib.part("lock")
    x, y, z = 0.0, 1.35, -2.0
    b(0.14, 1.35, 0.14, "steel", x, 0.0, z, p)
    b(0.9, 0.1, 0.6, "alu_dark", x, 0.0, z, p)
    body = lib.node("lockbody", x, y, z, parent=p)
    b(0.95, 0.8, 0.4, "gold", 0, 0, 0, body, 0.1)
    lib.cyl(0.1, 0.05, "plastic_dark", seg=14, y=0.48, z=0.19, rx=math.pi / 2, parent=body)
    b(0.07, 0.22, 0.04, "plastic_dark", 0, 0.22, 0.21, body, 0.0)
    sh = lib.node("shackle", x, y + 0.8, z, parent=p)
    b(0.12, 0.5, 0.12, "chrome", -0.3, 0, 0, sh, 0.04)
    b(0.12, 0.5, 0.12, "chrome", 0.3, 0, 0, sh, 0.04)
    b(0.72, 0.12, 0.12, "chrome", 0, 0.45, 0, sh, 0.05)


def build_queue() -> None:
    """Hàng câu lệnh đến sau: vạch chờ, cọc và phiếu."""
    p = lib.part("queue")
    objs = [b(4.4, 0.06, 1.1, "base2", 0.4, 0.0, 3.0, p, 0.02)]
    for i in range(5):
        x = -1.8 + i * 1.1
        objs.append(lib.cyl(0.07, 0.5, "steel", seg=10, x=x, y=0.0, z=3.75, parent=p))
        objs.append(lib.cyl(0.11, 0.07, "gold", seg=10, x=x, y=0.5, z=3.75, parent=p))
    objs.append(b(4.4, 0.05, 0.05, "red", 0.4, 0.42, 3.75, p, 0.0))
    lib.join_objects(objs, "queue_rail", parent=p)
    for i in range(3):
        n = lib.node(f"ticket{i}", -0.8 + i * 1.15, 0.08, 3.0, parent=p)
        t = [
            b(0.85, 0.1, 0.65, "sheet", 0, 0, 0, n, 0.04),
            b(0.85, 0.02, 0.16, "violet", 0, 0.1, -0.24, n, 0.0),
            b(0.55, 0.015, 0.05, "ink", -0.08, 0.1, 0.0, n, 0.0),
            b(0.4, 0.015, 0.05, "base3", -0.15, 0.1, 0.16, n, 0.0),
        ]
        lib.join_objects(t, f"ticket{i}_mesh", parent=n)


def build_vacuum() -> None:
    p = lib.part("vacuum")
    x, z = 3.0, -2.2
    bn = lib.node("bin", parent=p)
    objs = [
        lib.ring(0.62, 0.52, 0.8, "court", seg=18, x=x, y=0.06, z=z, parent=bn),
        lib.cyl(0.6, 0.06, "plastic_dark", seg=18, x=x, y=0.0, z=z, parent=bn),
        lib.ring(0.68, 0.52, 0.07, "steel", seg=18, x=x, y=0.86, z=z, parent=bn),
        # chổi quét
        b(0.09, 1.4, 0.09, "copper", x + 0.95, 0.25, z, bn, 0.0, rz=0.25),
        b(0.55, 0.3, 0.2, "gold", x + 1.12, 0.0, z, bn, 0.04),
    ]
    lib.join_objects(objs, "bin_mesh", parent=bn)


def build_flows() -> None:
    for ch, sx in (("a", -1), ("b", 1)):
        lib.trace_and_flow(ch, 0, [(sx * 3.0, 0.75), (sx * 2.9, 0.6), (sx * 2.82, 0.4)], y=0.02, width=0.16, material="ink")
    lib.flow("c", 0, [(0.4, 0.45, 2.6), (0.4, 0.6, 1.7)])
    lib.flow("vacuum", 0, [(1.7, 0.6, -0.7), (2.4, 1.5, -1.5), (3.0, 1.0, -2.2)])


def main() -> None:
    lib.reset()
    desk("txa", -4.1, "violet", "screenA")
    desk("txb", 4.1, "leaf", "screenB")
    build_versions()
    build_lock()
    build_queue()
    build_vacuum()
    build_flows()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'mvcc-rows.glb')}")


if __name__ == "__main__":
    main()
