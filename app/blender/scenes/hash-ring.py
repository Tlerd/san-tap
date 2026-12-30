"""Consistent-hash ring track, cache server and load-chart plinth for `hash-ring`.

The scene code clones `node:tpl-cache` once per cache node; virtual nodes, keys and load
columns are instanced in code.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

R = 4.2


def point(p: float, r: float) -> tuple[float, float]:
    return math.sin(p * math.tau) * r, -math.cos(p * math.tau) * r


def build_ring() -> None:
    ring = lib.part("ring")
    s = [
        lib.ring(R + 0.2, R - 0.2, 0.09, "steel", seg=128, parent=ring),
        lib.ring(R + 0.13, R - 0.13, 0.05, "plastic", seg=128, parent=ring, y=0.08),
        lib.ring(R + 0.025, R - 0.025, 0.02, "mark", seg=128, parent=ring, y=0.125),
    ]
    for i in range(64):
        x, z = point(i / 64, R - 0.3)
        long = i % 16 == 0
        s.append(lib.box(0.04, 0.03, 0.24 if long else 0.12, "steel", parent=ring, x=x, z=z, ry=-i / 64 * math.tau))
    # Arrow heads showing the walking direction.
    for p in (0.04, 0.29, 0.54, 0.79):
        x, z = point(p, R - 0.68)
        # A three-sided prism; its first corner points along the travel direction.
        a = p * math.tau
        s.append(lib.cyl(0.24, 0.06, "ink", seg=3, parent=ring, x=x, y=0.01, z=z, ry=-a))
        bx, bz = point(p - 0.035, R - 0.68)
        s.append(lib.box(0.42, 0.04, 0.09, "ink", parent=ring, x=bx, y=0.01, z=bz, ry=-(p - 0.02) * math.tau))
    # Position 0 marker: the end of the hash space meets the start.
    s.append(lib.box(0.1, 0.36, 0.55, "red", parent=ring, z=-R, bevel=0.02, segments=1))
    lib.join_objects(s, "ring_track", parent=ring)


def build_cache_server() -> None:
    root = lib.node("tpl-cache")
    s = [
        lib.box(1.16, 0.08, 0.86, "steel", parent=root, bevel=0.02, segments=1),
        lib.box(1.06, 0.4, 0.76, "alu_dark", parent=root, y=0.08, bevel=0.035),
        lib.box(0.96, 0.03, 0.66, "pcb_dark", parent=root, y=0.48),
        lib.box(0.22, 0.09, 0.22, "alu", parent=root, x=0.3, y=0.51, z=0.02, bevel=0.015, segments=1),
    ]
    # RAM sticks on top: a cache keeps its data in memory.
    for i in range(4):
        x = -0.36 + i * 0.14
        s.append(lib.box(0.07, 0.24, 0.56, "ram_spreader", parent=root, x=x, y=0.51, bevel=0.012, segments=1))
        s.append(lib.box(0.08, 0.035, 0.56, "gold", parent=root, x=x, y=0.75))
    for d in range(3):
        x = -0.3 + d * 0.2
        s.append(lib.box(0.17, 0.2, 0.03, "plastic_dark", parent=root, x=x, y=0.16, z=0.385))
    s.append(lib.box(0.06, 0.06, 0.02, "led_green", parent=root, x=0.4, y=0.3, z=0.39))
    s.append(lib.box(0.06, 0.06, 0.02, "mark", parent=root, x=0.4, y=0.19, z=0.39))
    lib.join_objects(s, "cache_body", parent=root)
    tint = lib.node("tint", parent=root)
    lib.join_objects(
        [
            lib.box(0.12, 0.46, 0.82, "ink", parent=tint, x=-0.56, y=0.06, bevel=0.03),
            lib.box(0.12, 0.46, 0.82, "ink", parent=tint, x=0.56, y=0.06, bevel=0.03),
            lib.box(1.02, 0.07, 0.05, "ink", parent=tint, y=0.41, z=0.39),
        ],
        "cache_tint",
        parent=tint,
    )


def build_plinth() -> None:
    s = [
        lib.box(5.7, 0.07, 1.25, "base2", bevel=0.03, segments=1),
        lib.box(5.5, 0.02, 1.05, "chip", y=0.065),
    ]
    lib.join_objects(s, "load_plinth")


def main() -> None:
    lib.reset()
    build_ring()
    build_cache_server()
    build_plinth()
    print("Exported", lib.export_glb(lib.OUT_DIR / "hash-ring.glb"))


if __name__ == "__main__":
    main()
