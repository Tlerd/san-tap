"""Load balancer appliance, rack servers, queue conveyors and cables for `load-balancer-3d`.

The scene code clones `node:tpl-server` (one per server) and `node:tpl-req` (one per queued
request). Cables exist for every server count 1..6: `trace:c<n>:<i>` + `flow:c<n>:<i>`.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

LANE = 1.95
Z = -3.4
QUEUE = 10


def build_server() -> None:
    root = lib.node("tpl-server")

    # Coloured cheeks and roof (`node:shell`): the code recolours them when slow or dead.
    shell = lib.node("shell", parent=root)
    lib.join_objects(
        [
            lib.box(0.09, 1.5, 1.0, "base2", parent=shell, x=-0.66, y=0.08, bevel=0.03),
            lib.box(0.09, 1.5, 1.0, "base2", parent=shell, x=0.66, y=0.08, bevel=0.03),
            lib.box(1.43, 0.1, 1.04, "base2", parent=shell, y=1.56, bevel=0.035),
        ],
        "shell_mesh",
        parent=shell,
    )

    static = [lib.box(1.43, 0.1, 1.04, "steel", parent=root, bevel=0.02, segments=1)]
    for x in (-0.6, 0.6):
        static.append(lib.box(0.07, 1.46, 0.06, "steel", parent=root, x=x, y=0.1, z=0.49))
    for k in range(3):
        y = 0.16 + k * 0.47
        static.append(lib.box(1.2, 0.4, 0.94, "plastic", parent=root, y=y, bevel=0.025, segments=1))
        static.append(lib.box(1.12, 0.33, 0.04, "alu_dark", parent=root, y=y + 0.035, z=0.47, bevel=0.01, segments=1))
        for d in range(4):
            x = -0.41 + d * 0.21
            static.append(lib.box(0.18, 0.23, 0.04, "plastic_dark", parent=root, x=x, y=y + 0.085, z=0.49, bevel=0.012, segments=1))
            static.append(lib.box(0.12, 0.025, 0.02, "chrome", parent=root, x=x, y=y + 0.12, z=0.515))
        for v in range(3):
            static.append(lib.box(0.02, 0.22, 0.02, "plastic_dark", parent=root, x=0.43 + v * 0.045, y=y + 0.09, z=0.493))
    for i in range(7):
        static.append(lib.box(0.07, 0.015, 0.6, "plastic_dark", parent=root, x=-0.36 + i * 0.12, y=1.66, z=-0.05))
    lib.join_objects(static, "server_body", parent=root)

    for k in range(3):
        lamp = lib.node(f"lamp{k}", 0.0, 0.16 + k * 0.47 + 0.345, 0.5, parent=root)
        lib.box(0.5, 0.055, 0.045, "court", parent=lamp, x=-0.2, name=f"lamp_{k}")

    # Queue conveyor in front of the server: the waiting line.
    end = 0.75 + QUEUE * 0.46
    length = end - 0.55
    belt = [lib.box(0.62, 0.06, length, "plastic_dark", parent=root, z=0.55 + length / 2, bevel=0.015, segments=1)]
    for x in (-0.37, 0.37):
        belt.append(lib.box(0.07, 0.11, length, "mark", parent=root, x=x, z=0.55 + length / 2, bevel=0.02, segments=1))
    for i in range(QUEUE + 1):
        z = 0.75 + i * 0.46
        belt.append(lib.cyl(0.028, 0.62, "steel", seg=8, parent=root, x=0.31, y=0.055, z=z, rz=math.pi / 2))
    lib.join_objects(belt, "conveyor", parent=root)

    # Barrier shown when the load balancer stops sending here.
    gate = lib.node("gate", 0.0, 0.0, end, parent=root)
    bar = []
    for x in (-0.48, 0.48):
        bar.append(lib.box(0.12, 0.62, 0.12, "steel", parent=gate, x=x, bevel=0.02, segments=1))
    for i in range(6):
        bar.append(lib.box(0.17, 0.15, 0.09, "red" if i % 2 == 0 else "white", parent=gate, x=-0.425 + i * 0.17, y=0.42, bevel=0.01, segments=1))
    lib.join_objects(bar, "barrier", parent=gate)


def build_request() -> None:
    req = lib.node("tpl-req")
    lib.join_objects(
        [
            lib.box(0.42, 0.17, 0.3, "ink", parent=req, bevel=0.03),
            lib.box(0.3, 0.016, 0.035, "silk", parent=req, x=-0.085, y=0.17, z=-0.045, ry=-0.55),
            lib.box(0.3, 0.016, 0.035, "silk", parent=req, x=0.085, y=0.17, z=-0.045, ry=0.55),
        ],
        "packet",
        parent=req,
    )


def build_lb() -> None:
    lb = lib.part("lb", 0.0, 0.0, 4.1)
    s = [
        lib.box(2.7, 0.14, 1.25, "steel", parent=lb, bevel=0.03, segments=1),
        lib.box(2.55, 0.62, 1.15, "ink", parent=lb, y=0.14, bevel=0.06),
        lib.box(2.3, 0.03, 0.7, "base", parent=lb, y=0.76, z=0.12, bevel=0.01, segments=1),
        # Status screen and Ethernet ports on the front face.
        lib.box(0.72, 0.34, 0.03, "chip", parent=lb, x=-0.78, y=0.28, z=0.585),
        lib.box(0.5, 0.045, 0.02, "led_green", parent=lb, x=-0.8, y=0.5, z=0.605),
        lib.box(0.34, 0.045, 0.02, "mark", parent=lb, x=-0.88, y=0.4, z=0.605),
    ]
    for row in range(2):
        for i in range(5):
            x = 0.0 + i * 0.23
            y = 0.24 + row * 0.22
            s.append(lib.box(0.18, 0.16, 0.035, "chrome", parent=lb, x=x, y=y, z=0.585))
            s.append(lib.box(0.12, 0.1, 0.02, "plastic_dark", parent=lb, x=x, y=y + 0.025, z=0.605))
    for i in range(6):
        x = (i - 2.5) * 0.38
        s.append(lib.box(0.26, 0.2, 0.05, "chrome", parent=lb, x=x, y=0.34, z=-0.585))
    for x in (-1.36, 1.36):
        s.append(lib.box(0.14, 0.62, 0.08, "alu", parent=lb, x=x, y=0.14, z=0.56, bevel=0.015, segments=1))
    lib.join_objects(s, "lb_body", parent=lb)
    # One indicator per server on the roof: lit for the server just chosen.
    for i in range(6):
        p = lib.node(f"port{i}", (i - 2.5) * 0.36, 0.79, -0.4, parent=lb)
        lib.cyl(0.11, 0.07, "steel", seg=14, parent=p, name=f"port_{i}")


def cable(channel: str, index: int, pts) -> None:
    lib.trace(channel, index, pts, width=0.085, thickness=0.06, material="plastic_grey")
    lib.flow(channel, index, pts, y_offset=0.085)


def build_cables() -> None:
    for n in range(1, 7):
        for i in range(n):
            px = (i - (n - 1) / 2) * 0.38
            lx = (i - (n - 1) / 2) * LANE
            cable(f"c{n}", i, [(px, 0.4, 3.48), (px, 0.02, 3.15), (lx, 0.02, 2.4), (lx, 0.02, 1.95)])
    cable("in", 0, [(0.0, 0.02, 6.1), (0.0, 0.02, 5.05), (0.0, 0.3, 4.72)])


def main() -> None:
    lib.reset()
    build_server()
    build_request()
    build_lb()
    build_cables()
    print("Exported", lib.export_glb(lib.OUT_DIR / "load-balancer-3d.glb"))


if __name__ == "__main__":
    main()
