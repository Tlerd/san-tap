"""Scene `git-graph`: working tree, index, snapshot cards on branch rails, a server.

Cards are pooled (node:card0..15); the scene code places them, so the layout here
is only the starting one. Columns: x = -5.4 + 1.55*col. Lanes: main z=0, side z=2.3.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

CARDS = 16


def col_x(i: int) -> float:
    return -5.4 + 1.55 * i


def rail(part_id: str, z: float, colour: str) -> None:
    p = lib.part(part_id, 0.0, 0.0, z)
    objs = [lib.box(0.36, 0.05, 0.16, "plastic_grey", parent=p, x=-6.1 + i * 0.62, z=0.0) for i in range(21)]
    for dz in (-0.3, 0.3):
        objs.append(lib.box(12.9, 0.1, 0.09, colour, parent=p, z=dz, bevel=0.02, segments=1))
    for x in (-6.55, 6.55):
        objs.append(lib.box(0.22, 0.3, 0.85, colour, parent=p, x=x, bevel=0.06))
    lib.join_objects(objs, f"rail_{part_id}", parent=p)


def card(i: int) -> None:
    wrap = lib.node(f"card{i}", col_x(min(i, 7)), 0.0, 0.0 if i < 8 else 2.3)
    body = [
        lib.box(1.2, 0.16, 0.62, "base2", parent=wrap, y=0.1, bevel=0.05),
        lib.box(1.14, 1.5, 0.1, "white", parent=wrap, y=0.24, bevel=0.04),
        # binder clip
        lib.box(0.34, 0.14, 0.18, "steel", parent=wrap, y=1.68, bevel=0.03),
        lib.ring(0.09, 0.055, 0.04, "chrome", parent=wrap, y=1.87, rx=math.pi * 0.5, seg=14),
    ]
    lib.join_objects(body, f"card_body{i}", parent=wrap)
    top = lib.node(f"cap{i}", 0.0, 1.36, 0.052, parent=wrap)
    lib.box(1.0, 0.3, 0.02, "inkSoft", parent=top, bevel=0.008, segments=1)
    for j in range(3):
        row = lib.node(f"row{i}-{j}", 0.0, 0.96 - j * 0.28, 0.055, parent=wrap)
        lib.box(1.0, 0.23, 0.025, "base", parent=row, bevel=0.01, segments=1)


def file_sheet(parent, x: float, y: float, z: float, stripe: str) -> None:
    objs = [
        lib.box(0.82, 0.05, 1.05, "white", parent=parent, x=x, y=y, z=z, bevel=0.015, segments=1),
        lib.box(0.62, 0.012, 0.14, stripe, parent=parent, x=x, y=y + 0.05, z=z - 0.34),
    ]
    for k in range(4):
        objs.append(lib.box(0.58 - (k % 2) * 0.14, 0.01, 0.055, "base3", parent=parent, x=x - (k % 2) * 0.07, y=y + 0.05, z=z - 0.12 + k * 0.15))
    lib.join_objects(objs, "file_sheet", parent=parent)


def worktree() -> None:
    p = lib.part("worktree", -4.3, 0.0, -3.1)
    lib.box(3.5, 0.14, 1.7, "base2", parent=p, bevel=0.06)
    for j, col in enumerate(("ink", "court", "mark")):
        n = lib.node(f"wfile{j}", (j - 1) * 1.08, 0.0, 0.0, parent=p)
        file_sheet(n, 0.0, 0.14, 0.0, col)
        dirty = lib.node(f"wdirty{j}", 0.0, 0.0, 0.0, parent=n)
        # pencil lying on the edited file
        lib.cyl(0.07, 0.78, "mark", seg=10, parent=dirty, x=-0.28, y=0.3, z=0.36, rz=-math.pi * 0.5)
        lib.cyl(0.07, 0.2, "plastic_dark", top_r=0.005, seg=10, parent=dirty, x=0.5, y=0.3, z=0.36, rz=-math.pi * 0.5)
        lib.box(0.72, 0.014, 0.12, "redSoft", parent=dirty, y=0.202, z=0.12)


def index_tray() -> None:
    p = lib.part("index", 0.0, 0.0, -3.1)
    lib.box(3.5, 0.12, 1.7, "court", parent=p, bevel=0.05)
    for dz in (-0.8, 0.8):
        lib.box(3.5, 0.34, 0.1, "court", parent=p, z=dz, bevel=0.03)
    for dx in (-1.7, 1.7):
        lib.box(0.1, 0.34, 1.7, "court", parent=p, x=dx, bevel=0.03)
    for j, col in enumerate(("ink", "court", "mark")):
        n = lib.node(f"ifile{j}", (j - 1) * 1.08, 0.0, 0.0, parent=p)
        file_sheet(n, 0.0, 0.14, 0.0, col)


def server() -> None:
    p = lib.part("server", 4.6, 0.0, -3.1)
    lib.box(2.3, 1.2, 1.25, "plastic", parent=p, bevel=0.08)
    for k in range(3):
        y = 0.16 + k * 0.34
        lib.box(2.0, 0.27, 0.05, "plastic_grey", parent=p, y=y, z=0.63, bevel=0.015, segments=1)
        for b in range(5):
            lib.box(0.22, 0.17, 0.03, "steel", parent=p, x=-0.72 + b * 0.27, y=y + 0.05, z=0.665, bevel=0.008, segments=1)
        lib.box(0.09, 0.09, 0.03, "led_green", parent=p, x=0.82, y=y + 0.09, z=0.665)


def flag(name: str, colour: str) -> None:
    n = lib.node(name, 0.0, 0.0, 0.0)
    lib.cyl(0.04, 2.5, "chrome", seg=10, parent=n, z=-0.3)
    lib.box(1.15, 0.46, 0.07, colour, parent=n, x=0.56, y=2.08, z=-0.3, bevel=0.03)
    lib.cyl(0.07, 0.1, "gold", seg=10, parent=n, y=2.54, z=-0.3, bevel=0.02)


def head_pin() -> None:
    n = lib.part("head", 0.0, 0.0, 0.0)
    lib.cyl(0.02, 0.42, "red", top_r=0.24, seg=18, parent=n, y=2.02)
    lib.cyl(0.24, 0.12, "red", seg=18, parent=n, y=2.44, bevel=0.04)


def tag() -> None:
    n = lib.part("tag", 0.0, 0.0, 0.0)
    lib.box(1.2, 0.4, 0.07, "gold", parent=n, y=0.0, z=0.42, bevel=0.03)
    lib.ring(0.1, 0.05, 0.05, "chrome", parent=n, x=-0.5, y=0.4, z=0.42, rx=math.pi * 0.5, seg=14)


def main() -> None:
    lib.reset()
    rail("main", 0.0, "ink")
    rail("side", 2.3, "mark")
    for i in range(CARDS):
        card(i)
    worktree()
    index_tray()
    server()
    flag("flag-main", "ink")
    flag("flag-side", "mark")
    head_pin()
    tag()
    lib.flow("add", 0, [(-2.55, 0.35, -3.1), (-1.75, 0.35, -3.1)])
    lib.flow("commit", 0, [(0.0, 0.4, -2.2), (0.0, 0.4, -1.2), (0.0, 0.25, -0.45)])
    lib.export_glb(lib.OUT_DIR / "git-graph.glb")


main()
