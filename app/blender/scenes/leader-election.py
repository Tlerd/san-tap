"""Five server nodes, network cables, vote/heartbeat messages and the network cut for `leader-election`.

The scene code clones `node:tpl-node` five times, `node:tpl-entry` per log entry and
`node:msg-*` per message. Cables: `ring` (all pairs of the ring layout) and `cut` (pairs inside
each side of the partition layout).
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

RING = [(math.sin(i / 5 * math.tau) * 3.5, -math.cos(i / 5 * math.tau) * 3.4 + 0.1) for i in range(5)]
SIDE_A = [(-3.9, -2.4), (-3.9, 1.7)]
SIDE_B = [(3.0, -2.5), (1.4, 1.6), (4.4, 1.6)]


def build_node() -> None:
    root = lib.node("tpl-node")
    base = lib.node("base", parent=root)
    lib.cyl(0.95, 0.12, "base2", seg=40, bevel=0.03, parent=base, name="pad")

    s = [
        lib.box(1.06, 1.06, 0.8, "plastic", parent=root, y=0.16, bevel=0.07),
        lib.box(1.12, 0.06, 0.86, "steel", parent=root, y=0.1, bevel=0.02, segments=1),
    ]
    for i in range(3):
        y = 0.24 + i * 0.13
        s.append(lib.box(0.78, 0.09, 0.03, "alu_dark", parent=root, y=y, z=0.405))
        s.append(lib.box(0.2, 0.025, 0.02, "chrome", parent=root, x=-0.2, y=y + 0.033, z=0.425))
    for i in range(6):
        s.append(lib.box(0.06, 0.02, 0.5, "plastic_dark", parent=root, x=-0.3 + i * 0.12, y=1.215))
    for x in (-0.54, 0.54):
        for k in range(5):
            s.append(lib.box(0.02, 0.5, 0.06, "plastic_dark", parent=root, x=x, y=0.42, z=-0.24 + k * 0.12))
    lib.join_objects(s, "node_body", parent=root)

    # Front status screen (`node:panel`) is recoloured by role.
    panel = lib.node("panel", parent=root)
    lib.box(0.86, 0.45, 0.05, "base3", parent=panel, y=0.69, z=0.41, bevel=0.02, segments=1, name="screen")
    leds = lib.node("leds", parent=root)
    lib.join_objects(
        [lib.box(0.09, 0.07, 0.04, "led_green", parent=leds, x=0.2 + i * 0.13, y=0.47, z=0.42) for i in range(2)],
        "node_leds",
        parent=leds,
    )

    crown = lib.node("crown", 0.0, 1.24, 0.0, parent=root)
    c = [lib.cyl(0.36, 0.14, "gold", seg=20, bevel=0.02, parent=crown)]
    for k in range(5):
        a = k / 5 * math.tau
        c.append(lib.cyl(0.11, 0.26, "gold", top_r=0.012, seg=8, parent=crown, x=math.sin(a) * 0.27, y=0.12, z=math.cos(a) * 0.27))
    lib.join_objects(c, "crown_mesh", parent=crown)

    flag = lib.node("flag", 0.0, 1.22, 0.0, parent=root)
    lib.join_objects(
        [
            lib.cyl(0.035, 0.82, "steel", seg=8, parent=flag),
            lib.box(0.48, 0.3, 0.05, "mark", parent=flag, x=0.26, y=0.5, bevel=0.012, segments=1),
        ],
        "flag_mesh",
        parent=flag,
    )

    # Log tray: the replicated log lives on disk in front of the server.
    t = [lib.box(2.02, 0.09, 0.42, "steel", parent=root, z=1.12, bevel=0.02, segments=1)]
    for i in range(6):
        t.append(lib.box(0.28, 0.012, 0.3, "plastic_dark", parent=root, x=(i - 2.5) * 0.32, y=0.09, z=1.12))
    lib.join_objects(t, "log_tray", parent=root)


def build_entry() -> None:
    entry = lib.node("tpl-entry")
    body = lib.node("face", parent=entry)
    lib.box(0.26, 0.27, 0.26, "court", parent=body, bevel=0.035, name="entry_body")
    lib.join_objects(
        [lib.box(0.18, 0.012, 0.03, "silk", parent=entry, y=0.27, z=-0.05 + i * 0.07) for i in range(3)],
        "entry_lines",
        parent=entry,
    )


def build_messages() -> None:
    hb = lib.node("msg-heartbeat")
    lib.join_objects(
        [
            lib.cyl(0.2, 0.11, "ink", seg=20, bevel=0.03, parent=hb, y=-0.05),
            # A pulse line on top.
            lib.box(0.08, 0.015, 0.035, "silk", parent=hb, x=-0.11, y=0.062),
            lib.box(0.14, 0.015, 0.035, "silk", parent=hb, x=-0.035, y=0.062, z=-0.04, ry=1.1),
            lib.box(0.17, 0.015, 0.035, "silk", parent=hb, x=0.035, y=0.062, z=-0.0, ry=-1.2),
            lib.box(0.08, 0.015, 0.035, "silk", parent=hb, x=0.11, y=0.062),
        ],
        "hb_mesh",
        parent=hb,
    )
    ask = lib.node("msg-ask")
    lib.join_objects(
        [
            lib.box(0.62, 0.11, 0.44, "mark", parent=ask, y=-0.05, bevel=0.025),
            lib.box(0.43, 0.015, 0.045, "chip", parent=ask, x=-0.125, y=0.062, z=-0.07, ry=-0.55),
            lib.box(0.43, 0.015, 0.045, "chip", parent=ask, x=0.125, y=0.062, z=-0.07, ry=0.55),
        ],
        "ask_mesh",
        parent=ask,
    )
    vote = lib.node("msg-vote")
    lib.join_objects(
        [
            lib.box(0.48, 0.11, 0.48, "court", parent=vote, y=-0.05, bevel=0.025),
            # Check mark.
            lib.box(0.17, 0.015, 0.07, "silk", parent=vote, x=-0.09, y=0.062, z=0.04, ry=-0.8),
            lib.box(0.3, 0.015, 0.07, "silk", parent=vote, x=0.06, y=0.062, z=-0.01, ry=0.8),
        ],
        "vote_mesh",
        parent=vote,
    )


def cable(channel: str, index: int, a, b) -> None:
    pts = [(a[0], 0.004, a[1]), (b[0], 0.004, b[1])]
    lib.trace(channel, index, pts, width=0.09, thickness=0.05, material="plastic_grey")
    lib.flow(channel, index, pts, y_offset=0.09)


def build_cables() -> None:
    k = 0
    for i in range(5):
        for j in range(i + 1, 5):
            cable("ring", k, RING[i], RING[j])
            k += 1
    cable("cut", 0, SIDE_A[0], SIDE_A[1])
    for k, (i, j) in enumerate(((0, 1), (0, 2), (1, 2))):
        cable("cut", k + 1, SIDE_B[i], SIDE_B[j])


def build_wall() -> None:
    wall = lib.node("wall", -1.35, 0.0, 0.2)
    s = []
    for k in range(6):
        z = (k - 2.5) * 1.12
        s.append(lib.box(0.34, 0.14, 0.95, "steel", parent=wall, z=z, bevel=0.02, segments=1))
        for j in range(4):
            s.append(lib.box(0.22, 0.2, 0.9, "red" if (j + k) % 2 else "white", parent=wall, y=0.14 + j * 0.21, z=z, bevel=0.025, segments=1))
    # Torn cable ends poking out of the barrier: the links that crossed it are gone.
    for z in (-2.6, -0.2, 2.2):
        for side in (-1, 1):
            s.append(lib.box(0.62, 0.06, 0.09, "plastic_grey", parent=wall, x=side * 0.55, z=z + side * 0.15, ry=side * 0.18))
            for w, col in ((-0.05, "copper"), (0.0, "gold"), (0.05, "copper")):
                s.append(lib.box(0.2, 0.025, 0.025, col, parent=wall, x=side * 0.94, y=0.02, z=z + side * 0.22 + w * 1.6, ry=w * 5))
    lib.join_objects(s, "wall_mesh", parent=wall)


def main() -> None:
    lib.reset()
    build_node()
    build_entry()
    build_messages()
    build_cables()
    build_wall()
    print("Exported", lib.export_glb(lib.OUT_DIR / "leader-election.glb"))


if __name__ == "__main__":
    main()
