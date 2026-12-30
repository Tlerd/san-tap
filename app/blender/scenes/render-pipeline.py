"""Web page pipeline: source files, bundler, server, database, browser-side cache, browser, screen reader, test robot.

Parts: src, bundler, server, api, cache, browser, reader, tester.
Nodes: gear0, gear1, chunk0..2, finger. Flows: build, deploy, data, net, local, a11y, test.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def done(objs, name, parent):
    lib.join_objects(objs, name, parent=parent)


def build_src() -> None:
    p = lib.part("src", -5.3, 0.0, -2.0)
    o = [lib.box(1.7, 0.12, 1.9, "base2", parent=p, bevel=0.04, segments=1)]
    cols = ("cap_blue", "mark", "violet")
    for i in range(3):
        x, y, z = -0.16 + i * 0.16, 0.14 + i * 0.2, -0.2 + i * 0.22
        o.append(lib.box(1.15, 0.08, 1.4, "white", x=x, y=y, z=z, parent=p, bevel=0.02, segments=1))
        o.append(lib.box(1.15, 0.02, 0.2, cols[i], x=x, y=y + 0.08, z=z - 0.6, parent=p))
    for k, w in enumerate((0.7, 0.5, 0.8, 0.4, 0.62)):
        o.append(lib.box(w, 0.015, 0.07, "base3", x=0.16 - (0.85 - w) / 2, y=0.62, z=-0.03 + k * 0.19, parent=p))
    done(o, "src_mesh", p)


def gear(name: str, x: float, y: float, z: float, r: float, col: str, parent) -> None:
    g = lib.node(name, x, y, z, parent=parent)
    o = [lib.cyl(r, 0.14, col, seg=24, bevel=0.02, parent=g), lib.cyl(r * 0.3, 0.2, "chrome", seg=14, parent=g)]
    for k in range(8):
        a = k * math.pi / 4
        o.append(lib.box(r * 0.34, 0.13, r * 0.3, col, x=r * 1.06 * math.cos(a), z=-r * 1.06 * math.sin(a), ry=a, parent=g))
    done(o, f"{name}_mesh", g)


def build_bundler() -> None:
    p = lib.part("bundler", -2.6, 0.0, -2.0)
    o = [
        lib.box(2.0, 1.0, 1.7, "base", parent=p, bevel=0.14),
        lib.box(1.85, 0.08, 1.55, "base3", y=1.0, parent=p),
        lib.box(0.1, 0.5, 0.9, "chip", x=-1.0, y=0.3, parent=p),
        lib.box(0.1, 0.34, 0.9, "chip", x=1.0, y=0.2, parent=p),
        lib.box(1.2, 0.3, 0.05, "ink", y=0.45, z=0.86, parent=p),
    ]
    for i in range(4):
        o.append(lib.box(0.12, 0.12, 0.04, "led_green" if i % 2 == 0 else "mark", x=-0.45 + i * 0.3, y=0.2, z=0.86, parent=p))
    done(o, "bundler_mesh", p)
    gear("gear0", -0.42, 1.08, -0.1, 0.42, "mark", p)
    gear("gear1", 0.47, 1.08, 0.25, 0.33, "ink", p)
    for i, col in enumerate(("court", "violet", "leaf")):
        c = lib.node(f"chunk{i}", -0.8 + i * 0.8, 0.0, 1.45, parent=p)
        o = [
            lib.box(0.62, 0.34, 0.62, col, parent=c, bevel=0.07),
            lib.box(0.64, 0.05, 0.14, "white", y=0.34, parent=c),
            lib.box(0.14, 0.052, 0.64, "white", y=0.34, parent=c),
        ]
        done(o, f"chunk{i}_mesh", c)


def build_server() -> None:
    p = lib.part("server", 0.5, 0.0, -2.3)
    o = [lib.box(1.8, 0.1, 1.5, "alu_dark", parent=p, bevel=0.03, segments=1)]
    o.append(lib.box(1.6, 2.1, 1.3, "plastic", y=0.1, parent=p, bevel=0.06))
    for u in range(5):
        y = 0.22 + u * 0.38
        o.append(lib.box(1.42, 0.3, 0.06, "alu", y=y, z=0.66, parent=p, bevel=0.01, segments=1))
        for d in range(4):
            o.append(lib.box(0.2, 0.2, 0.03, "plastic_grey", x=-0.55 + d * 0.25, y=y + 0.05, z=0.7, parent=p))
        o.append(lib.box(0.08, 0.08, 0.03, "led_green", x=0.52, y=y + 0.11, z=0.7, parent=p))
        o.append(lib.box(0.05, 0.08, 0.03, "mark", x=0.63, y=y + 0.11, z=0.7, parent=p))
    done(o, "server_mesh", p)


def build_api() -> None:
    p = lib.part("api", 3.0, 0.0, -2.9)
    o = [lib.cyl(0.9, 0.1, "base2", seg=32, parent=p)]
    for i in range(3):
        o.append(lib.cyl(0.75, 0.4, "court", seg=32, bevel=0.05, y=0.14 + i * 0.47, parent=p))
        o.append(lib.cyl(0.66, 0.08, "mint", seg=32, y=0.53 + i * 0.47, parent=p))
        o.append(lib.box(0.1, 0.09, 0.05, "led_green", x=0.0, y=0.3 + i * 0.47, z=0.75, parent=p))
    done(o, "api_mesh", p)


def build_cache() -> None:
    p = lib.part("cache", -0.2, 0.0, 0.9)
    o = [lib.box(1.8, 0.9, 1.2, "inkSoft", parent=p, bevel=0.1), lib.box(1.9, 0.1, 1.3, "ink", y=0.9, parent=p, bevel=0.03, segments=1)]
    for r in range(2):
        for c in range(2):
            x, y = -0.42 + c * 0.84, 0.1 + r * 0.38
            o.append(lib.box(0.74, 0.3, 0.05, "white", x=x, y=y, z=0.61, parent=p, bevel=0.01, segments=1))
            o.append(lib.box(0.26, 0.05, 0.05, "steel", x=x, y=y + 0.17, z=0.65, parent=p))
    done(o, "cache_mesh", p)


def build_browser() -> None:
    p = lib.part("browser", 3.6, 0.0, 1.6)
    o = [
        lib.box(1.6, 0.1, 1.0, "alu_dark", parent=p, bevel=0.03, segments=1),
        lib.box(0.3, 0.45, 0.18, "alu", y=0.08, z=-0.1, parent=p),
        lib.box(3.7, 2.7, 0.18, "plastic", y=0.4, parent=p, bevel=0.08),
        lib.box(3.44, 2.44, 0.03, "white", y=0.53, z=0.1, parent=p, bevel=0.01, segments=1),
        lib.box(3.44, 0.3, 0.012, "inkSoft", y=2.67, z=0.12, parent=p),
        lib.box(1.9, 0.18, 0.012, "white", x=0.25, y=2.73, z=0.13, parent=p),
    ]
    for i, col in enumerate(("red", "mark", "leaf")):
        o.append(lib.cyl(0.065, 0.02, col, seg=12, x=-1.55 + i * 0.2, y=2.82, z=0.13, rx=math.pi / 2, parent=p))
    done(o, "browser_mesh", p)


def build_reader() -> None:
    p = lib.part("reader", -2.7, 0.0, 1.9)
    o = [lib.box(1.5, 0.12, 1.3, "base2", parent=p, bevel=0.04, segments=1)]
    # speaker
    o.append(lib.box(0.8, 1.0, 0.6, "plastic", x=-0.2, y=0.12, parent=p, bevel=0.1))
    for r, y in ((0.27, 0.42), (0.14, 0.88)):
        o.append(lib.cyl(r, 0.05, "steel", seg=24, x=-0.2, y=y, z=0.3, rx=math.pi / 2, parent=p))
        o.append(lib.cyl(r * 0.55, 0.04, "chip", seg=18, x=-0.2, y=y, z=0.34, rx=math.pi / 2, parent=p))
    for i, h in enumerate((0.25, 0.45, 0.65)):
        o.append(lib.box(0.07, h, 0.07, "violet", x=0.35 + i * 0.16, y=0.55 - h / 2, z=0.2, parent=p, bevel=0.02, segments=1))
    done(o, "reader_mesh", p)


def build_tester() -> None:
    p = lib.part("tester", 0.8, 0.0, 2.9)
    o = [
        lib.box(1.3, 0.1, 1.5, "mark", parent=p, bevel=0.04, segments=1),
        lib.box(1.1, 0.03, 1.3, "white", y=0.1, parent=p),
        lib.box(0.5, 0.1, 0.16, "steel", y=0.12, z=-0.66, parent=p, bevel=0.02, segments=1),
    ]
    for i in range(3):
        z = -0.3 + i * 0.36
        o.append(lib.box(0.18, 0.02, 0.18, "courtSoft", x=-0.34, y=0.13, z=z, parent=p))
        o.append(lib.box(0.07, 0.025, 0.03, "court", x=-0.37, y=0.14, z=z + 0.01, ry=-0.8, parent=p))
        o.append(lib.box(0.14, 0.025, 0.03, "court", x=-0.3, y=0.14, z=z - 0.01, ry=0.8, parent=p))
        o.append(lib.box(0.5, 0.02, 0.07, "base3", x=0.14, y=0.13, z=z, parent=p))
    done(o, "tester_mesh", p)
    f = lib.node("finger", 1.15, 0.0, -0.1, parent=p)
    o = [
        lib.cyl(0.24, 0.14, "plastic", seg=20, parent=f),
        lib.cyl(0.08, 0.7, "steel", seg=12, y=0.1, parent=f),
        lib.cyl(0.14, 0.14, "ink", seg=16, y=0.74, parent=f),
        lib.box(0.7, 0.1, 0.12, "steel", x=0.34, y=0.77, parent=f),
        lib.cyl(0.04, 0.3, "mark", seg=10, top_r=0.11, x=0.68, y=0.5, parent=f),
    ]
    done(o, "finger_mesh", f)


def link(ch: str, i: int, pts, col: str = "base3") -> None:
    lib.trace_and_flow(ch, i, pts, y=0.0, width=0.09, material=col)


def build_flows() -> None:
    link("build", 0, [(-4.45, -2.0), (-3.6, -2.0)], "mark")
    link("deploy", 0, [(-1.6, -2.3), (-0.4, -2.3)], "court")
    link("data", 0, [(1.4, -2.5), (2.2, -2.8)], "court")
    link("net", 0, [(0.2, -1.6), (-0.2, -0.9), (-0.2, 0.3)], "ink")
    link("local", 0, [(0.75, 0.9), (1.75, 1.5)], "ink")
    link("a11y", 0, [(1.9, 1.5), (0.9, 2.0), (-1.9, 2.0)], "violet")
    link("test", 0, [(1.5, 2.9), (2.5, 2.6), (2.9, 2.1)], "mark")


def main() -> None:
    lib.reset()
    build_src()
    build_bundler()
    build_server()
    build_api()
    build_cache()
    build_browser()
    build_reader()
    build_tester()
    build_flows()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'render-pipeline.glb')}")


if __name__ == "__main__":
    main()
