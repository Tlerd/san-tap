"""Event loop: call stack shaft, Web API shelf with clock, two queue conveyors, loop wheel, screen.

Parts: stack, apis, micro, tasks, loop, screen. Nodes: wheel, hand. Flows: wait, ready, pick, paint.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def done(objs, name, parent):
    lib.join_objects(objs, name, parent=parent)


def build_stack() -> None:
    p = lib.part("stack", -4.3, 0.0, 0.2)
    o = [lib.box(2.5, 0.16, 2.0, "base2", parent=p, bevel=0.05)]
    for sx in (-1.16, 1.16):
        for sz in (-0.9, 0.9):
            o.append(lib.cyl(0.07, 2.9, "steel", seg=14, x=sx, z=sz, parent=p))
            o.append(lib.cyl(0.11, 0.1, "chrome", seg=14, x=sx, y=2.9, z=sz, parent=p))
    # back plate with slot marks, open front
    o.append(lib.box(2.3, 2.7, 0.06, "inkSoft", y=0.16, z=-0.94, parent=p, bevel=0.01, segments=1))
    for i in range(5):
        o.append(lib.box(2.24, 0.025, 0.03, "base3", y=0.17 + i * 0.6, z=-0.9, parent=p))
        for sx in (-1.1, 1.1):
            o.append(lib.box(0.08, 0.025, 1.75, "base3", x=sx, y=0.17 + i * 0.6, parent=p))
    o.append(lib.box(2.45, 0.07, 0.08, "ink", y=2.86, z=-0.9, parent=p))
    done(o, "stack_mesh", p)


def build_apis() -> None:
    p = lib.part("apis", -0.5, 0.0, -3.1)
    o = [
        lib.box(4.4, 0.8, 1.5, "base", parent=p, bevel=0.1),
        lib.box(4.1, 0.08, 1.3, "base3", y=0.8, parent=p, bevel=0.02, segments=1),
    ]
    # front grille, ports and LEDs
    for i in range(12):
        o.append(lib.box(0.07, 0.42, 0.04, "plastic_grey", x=-1.95 + i * 0.16, y=0.2, z=0.77, parent=p))
    for i, col in enumerate(("led_green", "mark", "led_green")):
        o.append(lib.box(0.12, 0.12, 0.05, col, x=0.35 + i * 0.25, y=0.42, z=0.77, parent=p))
    # clock dial standing at the right end
    cx, cy = 1.65, 1.52
    o.append(lib.box(0.18, 0.3, 0.18, "steel", x=cx, y=0.82, parent=p))
    o.append(lib.cyl(0.55, 0.16, "ink", seg=32, bevel=0.02, x=cx, y=cy, z=-0.08, rx=math.pi / 2, parent=p))
    o.append(lib.cyl(0.46, 0.02, "white", seg=32, x=cx, y=cy, z=0.09, rx=math.pi / 2, parent=p))
    for k in range(12):
        a = k * math.pi / 6
        o.append(lib.box(0.035, 0.08, 0.02, "chip", x=cx + 0.37 * math.sin(a), y=cy - 0.04 + 0.37 * math.cos(a), z=0.12, rz=-a, parent=p))
    done(o, "apis_mesh", p)
    hand = lib.node("hand", cx, cy, 0.14, parent=p)
    lib.box(0.05, 0.34, 0.03, "red", y=0.0, parent=hand, name="hand_mesh")


def conveyor(part_id: str, z: float, accent: str) -> None:
    p = lib.part(part_id, 1.9, 0.0, z)
    o = [lib.box(6.6, 0.12, 1.36, "base2", parent=p, bevel=0.04, segments=1)]
    for i in range(22):
        o.append(lib.cyl(0.09, 1.1, "alu_dark", seg=10, x=-3.05 + i * 0.29, y=0.19, z=-0.55, rx=math.pi / 2, parent=p))
    for sz in (-0.66, 0.66):
        o.append(lib.box(6.6, 0.22, 0.1, accent, y=0.1, z=sz, parent=p, bevel=0.02, segments=1))
    # exit chevron at the head (left)
    for s in (-1, 1):
        o.append(lib.box(0.5, 0.05, 0.11, accent, x=-3.55, y=0.02, z=s * 0.17, ry=s * 0.75, parent=p))
    done(o, f"{part_id}_mesh", p)


def build_loop() -> None:
    p = lib.part("loop", -2.15, 0.0, 0.75)
    o = [lib.cyl(0.72, 0.16, "base2", seg=36, bevel=0.03, parent=p), lib.cyl(0.14, 0.34, "steel", seg=18, parent=p)]
    done(o, "loop_base", p)
    w = lib.node("wheel", 0.0, 0.24, 0.0, parent=p)
    o = [lib.ring(0.6, 0.44, 0.14, "mark", seg=36, parent=w), lib.cyl(0.18, 0.18, "ink", seg=20, parent=w)]
    for k in range(3):
        a = k * 2 * math.pi / 3
        o.append(lib.box(0.42, 0.08, 0.07, "steel", x=0.26 * math.cos(a), y=0.03, z=-0.26 * math.sin(a), ry=a, parent=w))
    # pointer: aims along +X at rest
    o.append(lib.box(0.34, 0.1, 0.16, "ink", x=0.58, y=0.12, parent=w, bevel=0.02, segments=1))
    o.append(lib.cyl(0.19, 0.1, "ink", seg=3, x=0.83, y=0.12, parent=w))
    done(o, "wheel_mesh", w)


def build_screen() -> None:
    p = lib.part("screen", 4.1, 0.0, -3.0)
    o = [
        lib.box(1.5, 0.1, 0.9, "alu_dark", parent=p, bevel=0.03, segments=1),
        lib.box(0.28, 0.5, 0.16, "alu", y=0.08, z=-0.1, parent=p),
        lib.box(3.3, 2.5, 0.18, "plastic", y=0.45, parent=p, bevel=0.08),
        lib.box(3.04, 2.24, 0.03, "white", y=0.58, z=0.1, parent=p, bevel=0.01, segments=1),
        lib.box(3.04, 0.26, 0.012, "inkSoft", y=2.56, z=0.12, parent=p),
    ]
    for i, col in enumerate(("red", "mark", "leaf")):
        o.append(lib.cyl(0.06, 0.02, col, seg=12, x=-1.36 + i * 0.18, y=2.69, z=0.12, rx=math.pi / 2, parent=p))
    done(o, "screen_mesh", p)


def build_flows() -> None:
    lib.trace_and_flow("wait", 0, [(-3.0, -0.6), (-2.4, -1.3), (-2.4, -2.3), (-2.0, -3.1)], y=0.0, width=0.09, material="base3")
    lib.trace_and_flow("ready", 0, [(1.2, -2.3), (1.2, -1.6), (5.55, -1.6), (5.55, 1.75), (5.25, 1.75)], y=0.0, width=0.09, material="base3")
    lib.trace_and_flow("ready", 1, [(0.4, -2.3), (0.4, -1.5)], y=0.0, width=0.09, material="violet")
    lib.trace_and_flow("pick", 0, [(-1.55, -0.5), (-2.15, -0.1), (-3.0, 0.0)], y=0.0, width=0.11, material="violet")
    lib.trace_and_flow("pick", 1, [(-1.55, 1.75), (-2.15, 1.55), (-3.0, 0.7)], y=0.0, width=0.11, material="ink")
    lib.trace_and_flow("paint", 0, [(-2.15, 0.0), (-1.4, -1.2), (2.2, -1.2), (2.9, -2.3), (3.6, -2.5)], y=0.0, width=0.09, material="leaf")


def main() -> None:
    lib.reset()
    build_stack()
    build_apis()
    conveyor("micro", -0.5, "violet")
    conveyor("tasks", 1.75, "ink")
    build_loop()
    build_screen()
    build_flows()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'event-loop.glb')}")


if __name__ == "__main__":
    main()
