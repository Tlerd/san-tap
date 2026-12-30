"""Cache layers: laptop, CDN edge with globe, app server, open Redis tray, database.

Parts: browser, cdn, app, redis, db. Flows: hop:0..3 (browser to database).
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def done(objs, name, parent):
    lib.join_objects(objs, name, parent=parent)


def build_browser() -> None:
    p = lib.part("browser", -5.1, 0.0, 1.0)
    o = [lib.box(2.0, 0.14, 1.4, "alu", parent=p, bevel=0.05)]
    for r in range(4):
        for c in range(9):
            o.append(lib.box(0.16, 0.03, 0.15, "plastic_grey", x=-0.76 + c * 0.19, y=0.14, z=-0.4 + r * 0.19, parent=p))
    o.append(lib.box(0.55, 0.012, 0.3, "alu_dark", y=0.14, z=0.46, parent=p))
    o.append(lib.box(2.0, 1.4, 0.1, "plastic", y=0.12, z=-0.72, parent=p, bevel=0.04))
    o.append(lib.box(1.8, 1.2, 0.02, "white", y=0.22, z=-0.655, parent=p))
    o.append(lib.box(1.8, 0.18, 0.012, "inkSoft", y=1.24, z=-0.64, parent=p))
    done(o, "browser_mesh", p)


def rack(part_id: str, x: float, z: float, h: int, accent: str):
    p = lib.part(part_id, x, 0.0, z)
    o = [lib.box(1.6, 0.1, 1.4, "alu_dark", parent=p, bevel=0.03, segments=1)]
    height = 0.2 + h * 0.36
    o.append(lib.box(1.4, height, 1.2, "plastic", y=0.1, parent=p, bevel=0.06))
    o.append(lib.box(1.46, 0.08, 1.26, accent, y=0.1 + height, parent=p, bevel=0.02, segments=1))
    for u in range(h):
        y = 0.22 + u * 0.36
        o.append(lib.box(1.24, 0.29, 0.06, "alu", y=y, z=0.61, parent=p, bevel=0.01, segments=1))
        for d in range(4):
            o.append(lib.box(0.17, 0.19, 0.03, "plastic_grey", x=-0.47 + d * 0.21, y=y + 0.05, z=0.65, parent=p))
        o.append(lib.box(0.08, 0.08, 0.03, "led_green", x=0.45, y=y + 0.1, z=0.65, parent=p))
    done(o, f"{part_id}_mesh", p)
    return p


def build_cdn() -> None:
    p = rack("cdn", -2.55, -0.9, 3, "mark")
    cy = 1.95
    o = [lib.cyl(0.07, 0.3, "steel", seg=12, y=1.35, parent=p)]
    o.append(lib.cyl(0.04, 0.04, "steel", seg=8, y=cy, parent=p))
    for rx, ry in ((0.0, 0.0), (math.pi / 2, 0.0), (math.pi / 2, math.pi / 3), (math.pi / 2, -math.pi / 3)):
        o.append(lib.ring(0.46, 0.415, 0.035, "court", seg=32, y=cy, rx=rx, ry=ry, parent=p))
    done(o, "globe_mesh", p)


def build_redis() -> None:
    p = lib.part("redis", 2.5, 0.0, -1.0)
    o = [lib.box(2.5, 0.3, 2.3, "red", parent=p, bevel=0.1), lib.box(2.3, 0.06, 2.1, "redSoft", y=0.3, parent=p)]
    for sx in (-1.2, 1.2):
        o.append(lib.box(0.08, 0.3, 2.3, "red", x=sx, y=0.3, parent=p, bevel=0.02, segments=1))
    o.append(lib.box(2.5, 0.3, 0.08, "red", y=0.3, z=-1.11, parent=p, bevel=0.02, segments=1))
    # six slot plates, two columns
    for r in range(3):
        for c in range(2):
            o.append(lib.box(1.04, 0.02, 0.6, "white", x=-0.56 + c * 1.12, y=0.36, z=-0.68 + r * 0.68, parent=p))
    for i in range(10):
        o.append(lib.box(0.1, 0.08, 0.06, "gold", x=-0.9 + i * 0.2, y=0.1, z=1.16, parent=p))
    done(o, "redis_mesh", p)


def build_db() -> None:
    p = lib.part("db", 5.2, 0.0, 0.8)
    o = [lib.cyl(1.05, 0.1, "base2", seg=32, parent=p)]
    for i in range(3):
        o.append(lib.cyl(0.88, 0.46, "court", seg=32, bevel=0.06, y=0.14 + i * 0.54, parent=p))
        o.append(lib.cyl(0.78, 0.09, "mint", seg=32, y=0.59 + i * 0.54, parent=p))
        o.append(lib.box(0.11, 0.1, 0.05, "led_green", y=0.33 + i * 0.54, z=0.88, parent=p))
    done(o, "db_mesh", p)


def build_flows() -> None:
    hops = [
        [(-4.0, 1.0), (-3.7, 1.0), (-3.0, 0.0), (-2.8, -0.2)],
        [(-1.75, -0.6), (-1.1, -0.6), (-0.4, 0.4), (-0.3, 0.6)],
        [(0.75, 0.3), (1.2, -0.4), (1.25, -0.8)],
        [(0.75, 1.0), (1.4, 1.2), (4.1, 1.2), (4.2, 1.0)],
    ]
    for i, pts in enumerate(hops):
        lib.trace_and_flow("hop", i, pts, y=0.0, width=0.1, material="base3")


def main() -> None:
    lib.reset()
    build_browser()
    build_cdn()
    rack("app", 0.0, 0.8, 4, "ink")
    build_redis()
    build_db()
    build_flows()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'cache-layers.glb')}")


if __name__ == "__main__":
    main()
