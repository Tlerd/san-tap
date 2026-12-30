"""Bảng lưu theo trang và cây B-tree cho cảnh `btree-index`.

part: root, inner, leaf, table, writes, columns
node: page0..15, row0..63 (con slat0..63), tree-root, tree-inner0..1, leaf0..7,
      key0..63, idx0..4, pages, colstore, colpage0..15
flow: link (0..1 gốc tới nút trong, 2..9 nút trong tới lá), leafnext, write
"""
from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

LEAF_X = [(i - 3.5) * 1.5 for i in range(8)]
LEAF_Y, LEAF_Z = 0.62, -0.7
INNER = [(-3.0, 1.35, -2.75), (3.0, 1.35, -2.75)]
ROOT = (0.0, 2.1, -4.45)


def permutation() -> list[int]:
    """Phải giống hệt tableOrder() trong app/src/scenes3d/logic/btree-index.ts."""
    a, seed = list(range(64)), 7
    for i in range(63, 0, -1):
        seed = (seed * 75 + 74) % 65537
        j = seed % (i + 1)
        a[i], a[j] = a[j], a[i]
    return a


def b(w, h, d, m, x, y, z, parent, bevel=0.02, name="b"):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=parent, bevel=bevel, segments=1, name=name)


def node_block(parent, w, d, x, y, z, keys=0, tag="ink"):
    """Một trang index: chân đỡ, đế, gờ đầu trang và (tuỳ chọn) các khe khoá."""
    objs = [
        b(0.16, y, 0.16, "steel", x, 0.0, z, parent),
        b(0.6, 0.06, 0.6, "alu_dark", x, 0.0, z, parent),
        b(w, 0.16, d, "base2", x, y, z, parent, 0.05),
        b(w - 0.1, 0.03, d - 0.1, "sheet", x, y + 0.16, z, parent, 0.01),
        b(w - 0.1, 0.05, 0.14, tag, x, y + 0.17, z - d / 2 + 0.14, parent, 0.01),
    ]
    for i in range(keys):
        kx = x + (i - (keys - 1) / 2) * (w - 0.3) / keys
        objs.append(b((w - 0.3) / keys - 0.12, 0.08, d * 0.42, "violet", kx, y + 0.18, z + 0.1, parent))
    return objs


def build_tree() -> None:
    root = lib.part("root")
    rn = lib.node("tree-root", parent=root)
    lib.join_objects(node_block(rn, 2.3, 1.0, *ROOT, keys=2), "root_mesh", parent=rn)

    inner = lib.part("inner")
    for i, (x, y, z) in enumerate(INNER):
        n = lib.node(f"tree-inner{i}", parent=inner)
        lib.join_objects(node_block(n, 2.3, 1.0, x, y, z, keys=4), f"inner{i}_mesh", parent=n)

    leaf = lib.part("leaf")
    for i, x in enumerate(LEAF_X):
        n = lib.node(f"leaf{i}", parent=leaf)
        lib.join_objects(node_block(n, 1.34, 1.72, x, LEAF_Y, LEAF_Z, tag="court"), f"leaf{i}_mesh", parent=n)
        for k in range(8):
            key = lib.node(f"key{i * 8 + k}", x + (-0.29 if k % 2 == 0 else 0.29), LEAF_Y + 0.19, LEAF_Z - 0.46 + (k // 2) * 0.35, parent=leaf)
            lib.box(0.46, 0.07, 0.26, "violet", parent=key, bevel=0.015, segments=1, name=f"key{i * 8 + k}_mesh")

    # Dây nối cha con và chuỗi lá.
    link = 0
    for i, (x, y, z) in enumerate(INNER):
        pts = [(ROOT[0] + (-0.6 if i == 0 else 0.6), ROOT[1] + 0.1, ROOT[2] + 0.5), (x, y + 0.2, z - 0.5)]
        cord(inner, "link", link, pts)
        link += 1
    for i, x in enumerate(LEAF_X):
        ix, iy, iz = INNER[i // 4]
        pts = [(ix + ((i % 4) - 1.5) * 0.5, iy + 0.1, iz + 0.5), (x, LEAF_Y + 0.2, LEAF_Z - 0.86)]
        cord(leaf, "link", link, pts)
        link += 1
    for i in range(7):
        pts = [(LEAF_X[i] + 0.55, LEAF_Y + 0.1, LEAF_Z + 0.78), (LEAF_X[i + 1] - 0.55, LEAF_Y + 0.1, LEAF_Z + 0.78)]
        cord(leaf, "leafnext", i, pts)


def cord(parent, channel, index, pts):
    """Thanh thép nối hai nút, kèm đường flow chạy phía trên."""
    lib.trace(channel, index, pts, width=0.07, thickness=0.05, material="steel", parent=parent)
    lib.flow(channel, index, pts, y_offset=0.09, parent=parent)


def build_table() -> None:
    table = lib.part("table")
    pages = lib.node("pages", parent=table)
    order = permutation()
    court_mat = ["violet", "leaf", "ink", "steel"]
    for p in range(16):
        x = LEAF_X[p % 8]
        z = 1.35 + (p // 8) * 1.95
        pg = lib.node(f"page{p}", parent=pages)
        objs = [
            b(1.34, 0.07, 1.74, "base3", x, 0.0, z, pg, 0.02),
            b(1.26, 0.04, 1.66, "sheet", x, 0.06, z, pg, 0.01),
            b(1.26, 0.03, 0.18, "base", x, 0.09, z - 0.72, pg, 0.0),
        ]
        # Gáy trang và mấy ô trỏ dòng ở đầu trang.
        for s in range(4):
            objs.append(b(0.1, 0.035, 0.08, "steel", x - 0.36 + s * 0.24, 0.11, z - 0.72, pg, 0.0))
        lib.join_objects(objs, f"page{p}_mesh", parent=pg)
        for s in range(4):
            i = p * 4 + s
            court = order[i] % 4 + 1
            rz = z - 0.42 + s * 0.35
            row = lib.node(f"row{i}", parent=pg)
            slat = lib.node(f"slat{i}", parent=row)
            lib.box(0.7, 0.07, 0.26, "base", x=x + 0.22, y=0.1, z=rz, parent=slat, bevel=0.015, segments=1, name=f"slat{i}_mesh")
            chip = [b(0.42, 0.08, 0.26, court_mat[court - 1], x - 0.38, 0.1, rz, row, 0.015)]
            for d in range(court):
                dx = (d % 2) * 0.14 - 0.07 if court > 1 else 0.0
                dz = ((d // 2) * 0.11 - 0.055) if court > 2 else 0.0
                chip.append(lib.cyl(0.045, 0.02, "white", seg=8, x=x - 0.38 + dx, y=0.18, z=rz + dz, parent=row))
            chip.append(b(0.42, 0.015, 0.035, "base3", x + 0.3, 0.17, rz, row, 0.0))
            lib.join_objects(chip, f"chip{i}_mesh", parent=row)


def build_writes() -> None:
    """Tủ các index phụ: mỗi index thêm là một ngăn phải ghi theo."""
    w = lib.part("writes")
    x, z = 4.6, -4.35
    b(2.2, 0.12, 1.2, "alu_dark", x, 0.0, z, w, 0.03)
    for i in range(5):
        n = lib.node(f"idx{i}", parent=w)
        y = 0.12 + i * 0.34
        objs = [
            b(2.0, 0.3, 1.05, "court" if i % 2 == 0 else "board", x, y, z, n, 0.05),
            b(0.7, 0.1, 0.04, "sheet", x, y + 0.11, z + 0.54, n, 0.01),
            b(0.3, 0.05, 0.07, "chrome", x + 0.65, y + 0.14, z + 0.55, n, 0.01),
        ]
        lib.join_objects(objs, f"idx{i}_mesh", parent=n)
    lib.flow("write", 0, [(3.4, 0.5, -4.35), (1.6, 1.4, -2.0), (0.75, 0.6, 0.6), (0.75, 0.3, 1.35)], parent=w)


def build_columns() -> None:
    """Kho theo cột: 4 cột id, sân, giờ, tiền, mỗi cột 4 trang."""
    part = lib.part("columns")
    store = lib.node("colstore", parent=part)
    colours = ["steel", "violet", "leaf", "gold"]
    for c in range(4):
        x = (c - 1.5) * 2.5
        for k in range(4):
            i = c * 4 + k
            z = 0.9 + k * 0.85
            n = lib.node(f"colpage{i}", parent=store)
            objs = [
                b(1.9, 0.14, 0.72, "base2", x, 0.0, z, n, 0.04),
                b(1.8, 0.03, 0.62, "sheet", x, 0.14, z, n, 0.01),
                b(0.22, 0.06, 0.6, colours[c], x - 0.76, 0.15, z, n, 0.01),
            ]
            for r in range(5):
                objs.append(b(0.2, 0.05, 0.42, colours[c], x - 0.4 + r * 0.25, 0.16, z, n, 0.01))
            lib.join_objects(objs, f"colpage{i}_mesh", parent=n)


def main() -> None:
    lib.reset()
    build_tree()
    build_table()
    build_writes()
    build_columns()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'btree-index.glb')}")


if __name__ == "__main__":
    main()
