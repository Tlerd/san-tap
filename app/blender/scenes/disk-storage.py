"""Scene `disk-storage`: app memory, kernel page cache, an opened SSD with flash
blocks of 4 pages, a replica server and an offline backup drive."""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

RECORDS = 6


def slot(name: str, parent, x: float, y: float, z: float, w: float, d: float, colour: str) -> None:
    """A record card the code shows or hides."""
    n = lib.node(name, x, y, z, parent=parent)
    skin = lib.node(f"{name}-skin", 0.0, 0.0, 0.0, parent=n)
    lib.box(w, 0.14, d, colour, parent=skin, bevel=0.035)


def app() -> None:
    p = lib.part("app", -5.6, 0.0, 0.0)
    lib.box(2.2, 0.16, 2.2, "plastic", parent=p, bevel=0.07)
    lib.box(2.0, 0.03, 1.5, "plastic_dark", parent=p, y=0.16, z=0.2)
    for i in range(RECORDS):
        slot(f"arec{i}", p, -0.48 + (i % 2) * 0.96, 0.2, -0.28 + (i // 2) * 0.48, 0.84, 0.38, "mark")
    # screen
    lib.box(2.2, 1.35, 0.14, "plastic", parent=p, y=0.16, z=-1.05, bevel=0.05)
    lib.box(1.98, 1.14, 0.03, "inkSoft", parent=p, y=0.27, z=-0.97)
    for k in range(5):
        lib.box(1.4 - (k % 3) * 0.3, 0.07, 0.01, "ink" if k % 2 else "court", parent=p, x=-0.2 - (k % 3) * 0.1, y=1.18 - k * 0.19, z=-0.95)


def cache() -> None:
    p = lib.part("cache", -2.4, 0.0, 0.0)
    objs = [lib.box(2.5, 0.14, 2.9, "pcb", parent=p, bevel=0.04, segments=1)]
    for k in range(12):
        objs.append(lib.box(0.1, 0.03, 0.2, "gold", parent=p, x=-1.1 + k * 0.2, y=0.14, z=1.33))
    for dx in (-0.86, -0.29, 0.29, 0.86):
        objs.append(lib.box(0.48, 0.13, 0.42, "chip", parent=p, x=dx, y=0.14, z=-1.12, bevel=0.02, segments=1))
    for i in range(RECORDS):
        x = -0.56 + (i % 2) * 1.12
        z = -0.45 + (i // 2) * 0.58
        objs.append(lib.box(1.0, 0.02, 0.5, "pcb_dark", parent=p, x=x, y=0.14, z=z))
    lib.join_objects(objs, "cache_board", parent=p)
    for i in range(RECORDS):
        slot(f"crec{i}", p, -0.56 + (i % 2) * 1.12, 0.16, -0.45 + (i // 2) * 0.58, 0.92, 0.42, "mark")


def ssd() -> None:
    p = lib.part("ssd", 1.9, 0.0, 0.0)
    objs = [lib.box(4.5, 0.16, 5.0, "pcb_dark", parent=p, bevel=0.06)]
    for k in range(20):
        objs.append(lib.box(0.11, 0.05, 0.3, "gold", parent=p, x=-1.9 + k * 0.2, y=0.14, z=2.42))
    for sx, sz in ((-2.0, -2.25), (2.0, -2.25), (-2.0, 2.0), (2.0, 2.0)):
        objs.append(lib.ring(0.15, 0.07, 0.03, "gold", parent=p, x=sx, y=0.16, z=sz, seg=16))
    lib.join_objects(objs, "ssd_board", parent=p)
    ctl = lib.part("controller", 0.0, 0.16, 1.72, parent=p)
    lib.box(1.25, 0.22, 0.85, "chip", parent=ctl, bevel=0.04)
    lib.box(0.75, 0.012, 0.4, "alu_dark", parent=ctl, y=0.22)
    for k in range(9):
        lib.box(0.07, 0.05, 1.0, "gold", parent=ctl, x=-0.52 + k * 0.13)
    for b in range(4):
        x = -1.05 + (b % 2) * 2.1
        z = -1.45 + (b // 2) * 1.75
        name = lib.part("block", x, 0.16, z, parent=p) if b == 0 else lib.node(f"block{b}", x, 0.16, z, parent=p)
        lib.box(1.92, 0.12, 1.55, "plastic", parent=name, bevel=0.04)
        for j in range(4):
            px = -0.45 + (j % 2) * 0.9
            pz = -0.36 + (j // 2) * 0.72
            lib.box(0.82, 0.02, 0.64, "silicon", parent=name, x=px, y=0.12, z=pz)
            slot(f"page{b * 4 + j}", name, px, 0.14, pz, 0.74, 0.54, "mark")


def replica() -> None:
    p = lib.part("replica", 6.6, 0.0, -1.7)
    lib.box(2.4, 0.5, 2.0, "plastic", parent=p, bevel=0.08)
    for b in range(6):
        lib.box(0.3, 0.3, 0.05, "steel", parent=p, x=-0.9 + b * 0.36, y=0.1, z=1.01, bevel=0.012, segments=1)
        lib.box(0.08, 0.05, 0.03, "led_green", parent=p, x=-0.9 + b * 0.36, y=0.4, z=1.03)
    for i in range(RECORDS):
        slot(f"rrec{i}", p, -0.55 + (i % 2) * 1.1, 0.52, -0.55 + (i // 2) * 0.55, 0.9, 0.42, "mark")


def backup() -> None:
    p = lib.part("backup", 6.6, 0.0, 1.9)
    lib.box(2.4, 0.4, 2.2, "court", parent=p, bevel=0.16, segments=3)
    lib.box(2.05, 0.03, 1.85, "courtSoft", parent=p, y=0.4)
    lib.ring(0.16, 0.08, 0.06, "gold", parent=p, x=-0.95, y=0.42, z=0.82, seg=16)
    lib.box(0.4, 0.14, 0.25, "plastic_dark", parent=p, x=-1.3, y=0.14, z=0.0, bevel=0.03)
    for i in range(RECORDS):
        slot(f"brec{i}", p, -0.52 + (i % 2) * 1.04, 0.43, -0.5 + (i // 2) * 0.52, 0.86, 0.4, "mark")


def main() -> None:
    lib.reset()
    app()
    cache()
    ssd()
    replica()
    backup()
    lib.trace_and_flow("write", 0, [(-4.5, 0.0), (-3.65, 0.0)], y=0.02, width=0.16)
    lib.trace_and_flow("fsync", 0, [(-1.15, 0.0), (-0.75, 0.0), (-0.45, 1.7), (1.25, 1.7)], y=0.02, width=0.16)
    lib.trace_and_flow("replica", 0, [(4.15, -1.0), (4.7, -1.7), (5.4, -1.7)], y=0.02, width=0.12)
    lib.trace_and_flow("backup", 0, [(4.15, 1.0), (4.7, 1.9), (5.2, 1.9)], y=0.02, width=0.12)
    lib.export_glb(lib.OUT_DIR / "disk-storage.glb")


main()
