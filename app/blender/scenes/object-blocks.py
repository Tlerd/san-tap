"""`object-blocks`: a caller, a socket (interface), three plug-in modules and helpers.

JS shows/hides and labels the nodes to tell one OOP idea at a time.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

SLOTS = [-2.6, 0.0, 2.6]


def screws(objs, parent, w, d, y):
    for x in (-w, w):
        for z in (-d, d):
            objs.append(lib.cyl(0.07, 0.04, "chrome", seg=10, parent=parent, x=x, y=y, z=z))


def caller():
    p = lib.part("caller", -4.6, 0.0, 0.0)
    o = [
        lib.box(1.9, 0.22, 1.9, "alu_dark", parent=p, bevel=0.06, segments=1),
        lib.box(1.6, 1.1, 1.3, "ink", parent=p, y=0.22, bevel=0.14, segments=2),
        # screen on top, tilted to the viewer
        lib.box(1.15, 0.06, 0.8, "plastic_dark", parent=p, y=1.32, z=-0.05, bevel=0.02, segments=1),
        lib.box(0.7, 0.02, 0.08, "led_green", parent=p, y=1.38, x=-0.1, z=-0.2),
        lib.box(0.9, 0.02, 0.08, "silk", parent=p, y=1.38, z=0.05),
        lib.box(0.5, 0.02, 0.08, "gold", parent=p, y=1.38, x=-0.2, z=0.25),
        # output connector towards +x
        lib.box(0.2, 0.34, 0.5, "gold", parent=p, x=0.88, y=0.4, bevel=0.03, segments=1),
    ]
    screws(o, p, 0.8, 0.8, 0.22)
    lib.join_objects(o, "caller_box", parent=p)


def port():
    p = lib.part("port", -1.6, 0.0, 0.0)
    o = [lib.box(1.3, 0.2, 2.2, "steel", parent=p, bevel=0.05, segments=1)]
    # U-shaped socket: two jaws and a back stop, gold contacts inside
    for z in (-0.72, 0.72):
        o.append(lib.box(1.0, 0.9, 0.42, "court", parent=p, y=0.2, z=z, bevel=0.1, segments=2))
    o.append(lib.box(0.28, 0.6, 1.1, "court", parent=p, x=-0.36, y=0.2, bevel=0.06, segments=1))
    for z in (-0.3, 0.0, 0.3):
        o.append(lib.box(0.55, 0.08, 0.12, "gold", parent=p, x=0.12, y=0.34, z=z))
    screws(o, p, 0.52, 0.98, 0.2)
    lib.join_objects(o, "socket", parent=p)


def modules():
    impl = lib.part("impl")
    accents = ["mark", "violet", "mint"]
    for i, z in enumerate(SLOTS):
        m = lib.node(f"mod{i}", 2.5, 0.0, z, parent=impl)
        o = [
            lib.box(1.9, 0.62, 1.5, "base3", parent=m, y=0.06, bevel=0.14, segments=2),
            lib.box(1.6, 0.05, 1.2, "base2", parent=m, y=0.68, bevel=0.02, segments=1),
            lib.box(0.46, 0.2, 0.72, "gold", parent=m, x=-1.1, y=0.26, bevel=0.03, segments=1),
        ]
        for z2 in (-0.55, 0.55):
            o.append(lib.box(1.5, 0.08, 0.14, "plastic_grey", parent=m, z=z2, y=0.0))
        screws(o, m, 0.72, 0.52, 0.71)
        lib.join_objects(o, f"mod_body{i}", parent=m)
        face = lib.node(f"face{i}", 0.0, 0.73, 0.0, parent=m)
        # a different top shape per module, so colour is not the only signal
        if i == 0:
            lib.box(0.7, 0.3, 0.7, accents[i], parent=face, bevel=0.08, segments=2)
        elif i == 1:
            lib.cyl(0.42, 0.3, accents[i], seg=28, bevel=0.07, parent=face)
        else:
            lib.cyl(0.5, 0.3, accents[i], seg=3, bevel=0.04, parent=face)


def shell_and_data():
    shell = lib.part("shell", 2.5, 0.0, 0.0)
    cage = lib.node("cage", parent=shell)
    o = []
    for x in (-1.25, 1.25):
        for z in (-1.05, 1.65):
            o.append(lib.cyl(0.07, 1.75, "chrome", seg=12, parent=cage, x=x, z=z))
    for z in (-1.05, 1.65):
        o.append(lib.box(2.6, 0.12, 0.12, "steel", parent=cage, y=1.72, z=z, bevel=0.03, segments=1))
    for x in (-1.25, 1.25):
        o.append(lib.box(0.12, 0.12, 2.8, "steel", parent=cage, y=1.72, x=x, z=0.3, bevel=0.03, segments=1))
    # padlock on the front
    o.append(lib.box(0.5, 0.4, 0.18, "gold", parent=cage, y=1.2, z=1.72, bevel=0.06, segments=2))
    o.append(lib.ring(0.18, 0.11, 0.08, "chrome", seg=16, parent=cage, y=1.68, z=1.76, rx=math.pi * 0.5))
    lib.join_objects(o, "cage_mesh", parent=cage)


def helpers():
    w = lib.part("wrapper")
    for i, x in enumerate((-0.35, 0.55)):
        g = lib.node(f"gate{i}", x, 0.0, 0.0, parent=w)
        col = "violet" if i == 0 else "mark"
        o = [
            lib.box(0.34, 1.15, 0.2, col, parent=g, z=-0.62, bevel=0.06, segments=2),
            lib.box(0.34, 1.15, 0.2, col, parent=g, z=0.62, bevel=0.06, segments=2),
            lib.box(0.4, 0.22, 1.46, col, parent=g, y=1.15, bevel=0.06, segments=2),
            lib.box(0.5, 0.1, 1.6, "steel", parent=g, bevel=0.02, segments=1),
            lib.cyl(0.09, 0.1, "led_green", seg=12, parent=g, y=1.37),
        ]
        lib.join_objects(o, f"gate_mesh{i}", parent=g)

    a = lib.part("adapter", 0.6, 0.0, 0.0)
    node = lib.node("adapter", parent=a)
    o = [
        lib.box(0.9, 0.55, 0.9, "mark", parent=node, y=0.08, bevel=0.16, segments=3),
        lib.box(0.35, 0.22, 0.6, "gold", parent=node, x=-0.6, y=0.26, bevel=0.03, segments=1),
        lib.cyl(0.2, 0.35, "chrome", seg=18, parent=node, x=0.78, y=0.34, rz=math.pi * 0.5),
        lib.ring(0.34, 0.24, 0.1, "plastic", seg=20, parent=node, x=0.5, y=0.34, rz=math.pi * 0.5),
    ]
    lib.join_objects(o, "adapter_mesh", parent=node)

    f = lib.part("factory", -1.6, 0.0, -3.0)
    node = lib.node("factory", parent=f)
    o = [
        lib.box(2.0, 0.9, 1.3, "alu", parent=node, bevel=0.08, segments=2),
        lib.box(0.55, 0.5, 1.3, "alu_dark", parent=node, x=-0.6, y=0.9, bevel=0.06, segments=1),
        lib.box(0.55, 0.3, 1.3, "alu_dark", parent=node, x=0.1, y=0.9, bevel=0.06, segments=1),
        lib.cyl(0.2, 0.8, "red", seg=16, parent=node, x=0.68, y=0.9, z=-0.3),
        lib.box(0.7, 0.45, 0.06, "plastic_dark", parent=node, x=-0.4, y=0.2, z=0.66),
        lib.box(0.5, 0.06, 0.04, "led_green", parent=node, x=0.45, y=0.55, z=0.67),
        lib.cyl(0.1, 0.08, "gold", seg=14, parent=node, x=0.65, y=0.28, z=0.66, rx=math.pi * 0.5),
    ]
    lib.join_objects(o, "factory_mesh", parent=node)

    # private fields as record tiles standing in front of the object
    d = lib.part("data", 2.5, 0.0, 1.22)
    node = lib.node("fields", parent=d)
    o = []
    for i in range(3):
        x = (i - 1) * 0.72
        o.append(lib.box(0.62, 0.12, 0.62, "sheet", parent=node, x=x, bevel=0.03, segments=1))
        o.append(lib.box(0.4, 0.02, 0.07, "ink", parent=node, x=x, y=0.12, z=-0.12))
        o.append(lib.box(0.3, 0.02, 0.07, "steel", parent=node, x=x - 0.05, y=0.12, z=0.08))
    lib.join_objects(o, "field_tiles", parent=node)


def cables():
    def cable(ch, pts):
        lib.trace(ch, 0, [(x, 0.0, z) for x, z in pts], width=0.16, thickness=0.05, material="copper")
        lib.flow(ch, 0, [(x, 0.1, z) for x, z in pts])

    cable("call", [(-3.6, 0.0), (-2.2, 0.0)])
    cable("to1", [(-0.95, 0.0), (1.4, 0.0)])
    cable("to0", [(-0.95, -0.25), (-0.1, -0.25), (0.9, -2.6), (1.4, -2.6)])
    cable("to2", [(-0.95, 0.25), (-0.1, 0.25), (0.9, 2.6), (1.4, 2.6)])
    cable("make", [(-1.6, -2.35), (-1.6, -1.1)])
    cable("bypass", [(-4.6, 0.98), (-4.6, 1.65), (0.6, 1.65), (1.5, 0.55)])


def main():
    lib.reset()
    caller()
    port()
    modules()
    shell_and_data()
    helpers()
    cables()
    print("Exported", lib.export_glb(lib.OUT_DIR / "object-blocks.glb"))


if __name__ == "__main__":
    main()
