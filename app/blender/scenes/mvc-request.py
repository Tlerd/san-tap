"""`mvc-request`: phone -> router -> gate -> controller -> service -> model -> database -> view."""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

# station centres (x, z); keep in sync with logic/mvc-request.ts
POS = {
    "client": (-4.4, 2.2),
    "router": (-4.4, -1.9),
    "middleware": (-2.6, -1.9),
    "controller": (-0.8, -1.9),
    "service": (1.7, -1.9),
    "model": (4.2, -1.9),
    "database": (4.2, 1.6),
    "view": (-0.8, 2.2),
}


def station(pid):
    x, z = POS[pid]
    return lib.part(pid, x, 0.0, z)


def pad(objs, p, w=1.7, d=1.6):
    objs.append(lib.box(w, 0.12, d, "base3", parent=p, bevel=0.04, segments=1))


def client():
    p = station("client")
    o = []
    pad(o, p, 1.7, 2.3)
    o += [
        lib.box(1.3, 0.18, 2.05, "plastic", parent=p, y=0.12, bevel=0.08, segments=2),
        lib.box(0.4, 0.02, 0.07, "plastic_grey", parent=p, y=0.3, z=-0.93),
        lib.cyl(0.07, 0.03, "steel", seg=14, parent=p, y=0.29, z=0.93),
    ]
    lib.join_objects(o, "phone", parent=p)
    screen = lib.node("screen", 0.0, 0.3, -0.02, parent=p)
    lib.box(1.14, 0.02, 1.7, "sheet", parent=screen)


def router():
    p = station("router")
    o = []
    pad(o, p, 1.5, 1.5)
    o += [
        lib.box(1.2, 0.34, 0.9, "ink", parent=p, y=0.12, bevel=0.08, segments=2),
        lib.cyl(0.06, 1.0, "steel", seg=12, parent=p, y=0.46),
    ]
    # signpost arms
    for y, col, dx, ry in ((1.3, "mark", 0.3, 0.0), (1.02, "mint", -0.3, 0.0), (0.74, "violet", 0.2, -0.5)):
        o.append(lib.box(0.8, 0.2, 0.08, col, parent=p, x=dx, y=y, ry=ry, bevel=0.03, segments=1))
    for i in range(4):
        o.append(lib.box(0.12, 0.08, 0.02, "led_green", parent=p, x=-0.38 + i * 0.25, y=0.26, z=0.46))
    lib.join_objects(o, "router_box", parent=p)


def middleware():
    p = station("middleware")
    o = []
    pad(o, p, 0.9, 1.7)
    for z in (-0.65, 0.65):
        o.append(lib.box(0.28, 0.85, 0.24, "steel", parent=p, y=0.12, z=z, bevel=0.05, segments=2))
    o.append(lib.cyl(0.1, 0.12, "red", seg=14, parent=p, y=0.97, z=-0.65))
    lib.join_objects(o, "gate_posts", parent=p)
    arm = lib.node("arm", 0.0, 0.8, -0.65, parent=p)
    bar = [lib.box(0.1, 0.12, 1.3, "sheet", parent=arm, z=0.65, bevel=0.02, segments=1)]
    for k in range(3):
        bar.append(lib.box(0.11, 0.13, 0.2, "red", parent=arm, y=-0.005, z=0.3 + k * 0.38))
    lib.join_objects(bar, "gate_arm", parent=arm)


def controller():
    p = station("controller")
    o = []
    pad(o, p)
    o += [
        # reception desk with a screen and a stack of forms
        lib.box(1.45, 0.55, 0.75, "court", parent=p, y=0.12, z=0.2, bevel=0.08, segments=2),
        lib.box(1.6, 0.08, 0.9, "alu", parent=p, y=0.67, z=0.2, bevel=0.02, segments=1),
        lib.box(0.75, 0.5, 0.07, "plastic_dark", parent=p, x=-0.25, y=0.82, z=-0.05, bevel=0.02, segments=1),
        lib.box(0.65, 0.4, 0.02, "ink", parent=p, x=-0.25, y=0.87, z=-0.01),
        lib.box(0.12, 0.08, 0.12, "steel", parent=p, x=-0.25, y=0.75, z=-0.05),
        lib.box(0.4, 0.14, 0.5, "sheet", parent=p, x=0.45, y=0.75, z=0.25, ry=0.2),
    ]
    lib.join_objects(o, "desk", parent=p)


def service():
    p = station("service")
    o = []
    pad(o, p)
    o.append(lib.box(1.35, 0.5, 1.2, "violet", parent=p, y=0.12, bevel=0.12, segments=2))
    # rule gears
    for cx, cz, r, col in ((-0.28, -0.05, 0.34, "gold"), (0.34, 0.22, 0.24, "chrome")):
        o.append(lib.cyl(r, 0.14, col, seg=24, bevel=0.02, parent=p, x=cx, y=0.62, z=cz))
        o.append(lib.cyl(r * 0.3, 0.18, "plastic", seg=14, parent=p, x=cx, y=0.62, z=cz))
        for k in range(10):
            a = k * math.tau / 10
            o.append(lib.box(0.1, 0.12, 0.09, col, parent=p, x=cx + math.cos(a) * r, y=0.63, z=cz + math.sin(a) * r, ry=-a))
    lib.join_objects(o, "rules", parent=p)


def model():
    p = station("model")
    o = []
    pad(o, p)
    o.append(lib.box(1.3, 1.25, 1.0, "base3", parent=p, y=0.12, bevel=0.06, segments=2))
    for i in range(3):
        y = 0.24 + i * 0.36
        o.append(lib.box(1.14, 0.3, 0.04, "base2", parent=p, y=y, z=0.51, bevel=0.01, segments=1))
        o.append(lib.box(0.34, 0.06, 0.06, "steel", parent=p, y=y + 0.18, z=0.55))
        o.append(lib.box(0.2, 0.08, 0.02, "sheet", parent=p, y=y + 0.05, z=0.54))
    lib.join_objects(o, "cabinet", parent=p)


def database():
    p = station("database")
    o = []
    pad(o, p, 1.8, 1.8)
    for i in range(3):
        y = 0.12 + i * 0.46
        o.append(lib.cyl(0.72, 0.4, "cap_blue", seg=32, bevel=0.06, parent=p, y=y))
        o.append(lib.cyl(0.66, 0.06, "chrome", seg=32, parent=p, y=y + 0.4))
        o.append(lib.box(0.1, 0.1, 0.04, "led_green", parent=p, y=y + 0.14, z=0.72))
    lib.join_objects(o, "db", parent=p)


def view():
    p = station("view")
    o = []
    pad(o, p)
    o += [
        # template printer with a finished page coming out
        lib.box(1.4, 0.5, 0.8, "plastic_grey", parent=p, y=0.12, z=-0.35, bevel=0.1, segments=2),
        lib.box(1.0, 0.06, 0.12, "plastic_dark", parent=p, y=0.62, z=-0.15),
        lib.box(0.95, 0.04, 0.9, "sheet", parent=p, y=0.14, z=0.34, bevel=0.01, segments=1),
        lib.box(0.6, 0.012, 0.09, "ink", parent=p, x=-0.1, y=0.18, z=0.12),
        lib.box(0.7, 0.012, 0.06, "steel", parent=p, y=0.18, z=0.34),
        lib.box(0.7, 0.012, 0.06, "steel", parent=p, y=0.18, z=0.5),
        lib.box(0.3, 0.012, 0.14, "mark", parent=p, x=0.2, y=0.18, z=0.66),
    ]
    lib.join_objects(o, "printer", parent=p)


def cables():
    # channel name = from-to; JS runs a packet along it (reversed for the way back)
    routes = {
        "client-router": [(-4.4, 1.0), (-4.4, -1.1)],
        "router-middleware": [(-3.65, -1.9), (-3.05, -1.9)],
        "router-controller": [(-3.65, -1.9), (-1.65, -1.9)],
        "middleware-controller": [(-2.15, -1.9), (-1.65, -1.9)],
        "controller-service": [(0.05, -1.9), (0.85, -1.9)],
        "service-model": [(2.55, -1.9), (3.35, -1.9)],
        "controller-model": [(-0.8, -2.7), (-0.8, -3.25), (4.2, -3.25), (4.2, -2.7)],
        "model-database": [(4.2, -1.1), (4.2, 0.7)],
        "controller-view": [(-0.8, -1.1), (-0.8, 1.35)],
        "view-client": [(-1.65, 2.2), (-3.55, 2.2)],
        "controller-client": [(-1.3, -1.1), (-3.55, 1.5)],
    }
    for name, pts in routes.items():
        lib.trace(name, 0, [(x, 0.0, z) for x, z in pts], width=0.11, thickness=0.04, material="copper")
        lib.flow(name, 0, [(x, 0.09, z) for x, z in pts])


def main():
    lib.reset()
    for build in (client, router, middleware, controller, service, model, database, view, cables):
        build()
    print("Exported", lib.export_glb(lib.OUT_DIR / "mvc-request.glb"))


if __name__ == "__main__":
    main()
