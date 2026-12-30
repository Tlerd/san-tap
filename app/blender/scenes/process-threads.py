"""Scene `process-threads`: one Go process (heap board, cores, threads, run queue,
netpoller) and a separate PostgreSQL process behind a wall."""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

CORE_X = (-4.2, -2.2, -0.2, 1.8)


def room(part_id: str, x: float, w: float, d: float, colour: str) -> None:
    p = lib.part(part_id, x, 0.0, 0.0)
    objs = [lib.box(w, 0.12, d, colour, parent=p, y=-0.12, bevel=0.04, segments=1)]
    objs.append(lib.box(w, 0.7, 0.14, "base2", parent=p, z=-d / 2 + 0.07, bevel=0.03))
    for side in (-1, 1):
        objs.append(lib.box(0.14, 0.7, d, "base2", parent=p, x=side * (w / 2 - 0.07), bevel=0.03))
    objs.append(lib.box(w, 0.14, 0.14, "base3", parent=p, z=d / 2 - 0.07, bevel=0.03))
    lib.join_objects(objs, f"room_{part_id}", parent=p)


def heap() -> None:
    p = lib.part("heap", -1.2, 0.0, -3.15)
    for dx in (-2.0, 2.0):
        lib.cyl(0.07, 1.2, "steel", seg=12, parent=p, x=dx)
    lib.box(4.5, 1.25, 0.14, "base3", parent=p, y=0.55, bevel=0.05)
    lib.box(4.25, 1.02, 0.05, "white", parent=p, y=0.66, z=0.09, bevel=0.02, segments=1)
    lock = lib.node("lock", 2.55, 1.0, 0.1, parent=p)
    lib.box(0.5, 0.42, 0.22, "gold", parent=lock, y=0.0, bevel=0.06)
    for dx in (-0.14, 0.14):
        lib.cyl(0.05, 0.26, "chrome", seg=10, parent=lock, x=dx, y=0.4)
    lib.box(0.38, 0.09, 0.1, "chrome", parent=lock, y=0.64, bevel=0.03)


def core(i: int) -> None:
    p = lib.part("core", CORE_X[i], 0.0, -0.7) if i == 0 else lib.node(f"core{i}", CORE_X[i], 0.0, -0.7)
    objs = [
        lib.box(1.75, 0.14, 1.75, "pcb", parent=p, bevel=0.05),
        lib.box(1.4, 0.14, 1.4, "alu_dark", parent=p, y=0.14, bevel=0.05),
        lib.box(1.05, 0.1, 1.05, "silicon", parent=p, y=0.28, bevel=0.02, segments=1),
    ]
    for k in range(7):
        v = -0.6 + k * 0.2
        for side in (-1, 1):
            objs.append(lib.box(0.08, 0.04, 0.16, "gold", parent=p, x=v, y=0.14, z=side * 0.8))
            objs.append(lib.box(0.16, 0.04, 0.08, "gold", parent=p, x=side * 0.8, y=0.14, z=v))
    lib.join_objects(objs, f"core_chip{i}", parent=p)


def thread(i: int) -> None:
    """A thread: a carriage that holds at most one goroutine ticket on a core."""
    name = lib.part("thread", CORE_X[i], 0.0, -0.7) if i == 0 else lib.node(f"thread{i}", CORE_X[i], 0.0, -0.7)
    for side in (-1, 1):
        lib.box(0.14, 0.34, 1.0, "violet", parent=name, x=side * 0.62, y=0.38, bevel=0.04)
    lib.box(1.38, 0.14, 0.14, "violet", parent=name, y=0.62, z=-0.52, bevel=0.04)
    lib.cyl(0.14, 0.2, "ink", seg=14, parent=name, y=0.72, z=-0.52, bevel=0.04)


def goroutine(i: int) -> None:
    """A work ticket with a folded corner and a clip."""
    name = lib.part("goroutine", -4.9 + i * 1.05, 0.0, 2.1) if i == 0 else lib.node(f"g{i}", -4.9 + i * 1.05, 0.0, 2.1)
    skin = lib.node(f"gskin{i}", 0.0, 0.0, 0.0, parent=name)
    lib.box(0.86, 0.2, 0.92, "mark", parent=skin, y=0.0, bevel=0.05)
    lib.box(0.7, 0.02, 0.74, "white", parent=name, y=0.2, bevel=0.008, segments=1)
    lib.box(0.3, 0.07, 0.1, "steel", parent=name, y=0.21, z=-0.38, bevel=0.02, segments=1)


def queue_lane() -> None:
    p = lib.part("queue", -1.2, 0.0, 2.1)
    objs = [lib.box(8.9, 0.1, 1.25, "plastic", parent=p, y=-0.02, bevel=0.03, segments=1)]
    for k in range(34):
        objs.append(lib.cyl(0.055, 1.05, "steel", seg=8, parent=p, x=-4.3 + k * 0.26, y=0.03, z=-0.52, rx=math.pi * 0.5))
    for dz in (-0.68, 0.68):
        objs.append(lib.box(9.0, 0.2, 0.1, "base3", parent=p, z=dz, bevel=0.03))
    lib.join_objects(objs, "queue_lane", parent=p)


def done_shelf() -> None:
    p = lib.part("done", -1.2, 0.0, 3.75)
    lib.box(8.9, 0.08, 1.15, "courtSoft", parent=p, bevel=0.03, segments=1)
    lib.box(8.9, 0.14, 0.1, "court", parent=p, z=0.57, bevel=0.03)


def netpoller() -> None:
    p = lib.part("netpoller", 3.85, 0.0, -0.5)
    objs = [lib.box(1.45, 0.1, 4.6, "markSoft", parent=p, bevel=0.03, segments=1)]
    for k in range(5):
        objs.append(lib.box(1.45, 0.06, 0.06, "mark", parent=p, y=0.1, z=-2.29 + k * 1.145))
    objs.append(lib.cyl(0.07, 1.5, "steel", seg=10, parent=p, x=0.6, z=-2.3))
    objs.append(lib.cyl(0.04, 0.55, "chrome", top_r=0.5, seg=20, parent=p, x=0.45, y=1.4, z=-2.3, rz=math.pi * 0.25))
    lib.join_objects(objs, "netpoller_bay", parent=p)


def database() -> None:
    p = lib.part("db", 7.0, 0.0, -0.3)
    for k in range(3):
        lib.cyl(0.95, 0.5, "violet", seg=28, bevel=0.06, parent=p, y=0.05 + k * 0.56)
        lib.cyl(0.9, 0.1, "base3", seg=28, parent=p, y=0.51 + k * 0.56)
    lib.box(1.8, 0.45, 0.9, "base", parent=p, z=2.3, bevel=0.08)


def main() -> None:
    lib.reset()
    room("app", -0.3, 10.8, 8.2, "white")
    room("pg", 7.0, 3.0, 8.2, "inkSoft")
    heap()
    for i in range(4):
        core(i)
        thread(i)
    for i in range(8):
        goroutine(i)
    queue_lane()
    done_shelf()
    netpoller()
    database()
    lib.trace_and_flow("io", 0, [(4.6, -0.3), (5.1, -0.3), (5.9, -0.3)], y=0.02, width=0.12)
    lib.flow("peek", 0, [(6.2, 1.2, 2.0), (5.3, 1.6, 0.4), (4.9, 1.2, -1.2), (3.6, 1.0, -2.4), (1.1, 1.2, -3.0)])
    lib.export_glb(lib.OUT_DIR / "process-threads.glb")


main()
