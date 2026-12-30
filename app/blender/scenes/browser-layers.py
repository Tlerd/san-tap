"""Scene `browser-layers`: six glass sheets (pipeline stages), the frame pipe and a real screen.

- part:html, dom, style, layout, paint, composite: one glass sheet each, origin at sheet centre.
  node:body-<id> moves forward when the stage is redone, node:frame-<id> is recoloured,
  node:feet-<id> is hidden in the narrow (flat) layout. The page content is drawn by the .tsx.
- node:laptop / node:screen-laptop: end of the pipeline in the wide layout.
- node:phone / node:screen-phone: the same in the narrow layout.
- flow:wide:0..5, flow:narrow:0..5: pipe segments, the last one ends at the screen.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

IDS = ["html", "dom", "style", "layout", "paint", "composite"]
W, H = 4.2, 3.0
# Keep in step with browser-layers.tsx.
GAP, RISE, SLANT = 2.2, 1.5, 1.9
LAPTOP_X, LAPTOP_Z = 5.4, 9.3
PHONE_Z = 3.2


def sheet_z(i: int) -> float:
    return (i - 2.5) * GAP


def sheet_x(i: int) -> float:
    # Sheets step sideways so that none hides the next one from the default camera.
    return (i - 2.5) * SLANT


def flat_y(i: int) -> float:
    return (5 - i) * RISE + 1.5


def bar(w, h, d, m, x, cy, z, parent, bevel=0.012):
    """Box centred on (x, cy, z)."""
    return lib.box(w, h, d, m, x=x, y=cy - h / 2, z=z, bevel=bevel, segments=1, parent=parent)


def build_sheets() -> None:
    glass = lib.mat("glass", "#EEF3FB", metallic=0.0, roughness=0.12)
    glass.node_tree.nodes["Principled BSDF"].inputs["Alpha"].default_value = 0.55
    glass.surface_render_method = "BLENDED"
    for i, pid in enumerate(IDS):
        part = lib.part(pid, sheet_x(i), H / 2 + 0.25, sheet_z(i))
        body = lib.node(f"body-{pid}", parent=part)
        bar(W, H, 0.05, glass, 0, 0, -0.04, body)

        frame = lib.node(f"frame-{pid}", parent=body)
        rim = [
            bar(W + 0.14, 0.09, 0.12, "base3", 0, H / 2 + 0.02, -0.03, frame),
            bar(W + 0.14, 0.09, 0.12, "base3", 0, -H / 2 - 0.02, -0.03, frame),
            bar(0.09, H, 0.12, "base3", -W / 2 - 0.02, 0, -0.03, frame),
            bar(0.09, H, 0.12, "base3", W / 2 + 0.02, 0, -0.03, frame),
        ]
        lib.join_objects(rim, f"rim_{pid}", parent=frame)

        clips = []
        for sx in (-1, 1):
            for sy in (-1, 1):
                clips.append(lib.cyl(0.075, 0.08, "chrome", seg=10, x=sx * (W / 2 - 0.02), y=sy * (H / 2 - 0.02), z=0.01, rx=math.pi / 2, parent=body))
        lib.join_objects(clips, f"clips_{pid}", parent=body)

        feet = lib.node(f"feet-{pid}", parent=part)
        stand = []
        for sx in (-1.45, 1.45):
            stand.append(bar(0.16, 0.26, 0.1, "alu_dark", sx, -H / 2 - 0.1, -0.03, feet))
            stand.append(bar(0.62, 0.09, 0.56, "plastic", sx, -H / 2 - 0.2, -0.03, feet, 0.03))
        lib.join_objects(stand, f"stand_{pid}", parent=feet)


def screen_face(parent, name: str) -> None:
    """A 4.6 x 3.0 lit display with a browser window: tab, dots, address bar."""
    screen = lib.node(name, parent=parent)
    objs = [
        bar(4.6, 3.0, 0.02, "white", 0, 0, 0.0, screen, 0.004),
        bar(4.6, 0.5, 0.02, "base", 0, 1.25, 0.012, screen, 0.004),
        bar(1.1, 0.22, 0.02, "white", -0.98, 1.36, 0.022, screen, 0.01),
        bar(3.2, 0.2, 0.02, "white", 0.25, 1.12, 0.022, screen, 0.01),
        bar(0.07, 0.07, 0.02, "court", -1.24, 1.12, 0.036, screen, 0.01),
    ]
    for i, col in enumerate(("red", "mark", "court")):
        objs.append(lib.cyl(0.055, 0.02, col, seg=12, x=-2.12 + i * 0.18, y=1.36, z=0.022, rx=math.pi / 2, parent=screen))
    lib.join_objects(objs, f"{name}_ui", parent=screen)


def build_laptop() -> None:
    lap = lib.node("laptop", LAPTOP_X, 0.0, LAPTOP_Z, ry=-0.6)
    deck = [
        lib.box(5.2, 0.22, 3.0, "alu", y=0.0, z=1.3, bevel=0.07, parent=lap),
        lib.box(4.7, 0.02, 1.5, "base2", y=0.215, z=0.85, bevel=0.005, segments=1, parent=lap),
        lib.box(1.5, 0.02, 0.8, "base2", y=0.215, z=2.25, bevel=0.005, segments=1, parent=lap),
        lib.cyl(0.11, 4.4, "alu_dark", seg=12, x=-2.2, y=0.18, z=-0.14, rz=-math.pi / 2, parent=lap),
    ]
    for row in range(4):
        for k in range(12 if row < 3 else 7):
            wide = 1.6 if (row == 3 and k == 3) else 0.3
            x = -2.05 + k * 0.373 if row < 3 else [-1.95, -1.55, -1.15, 0.0, 1.15, 1.55, 1.95][k]
            deck.append(lib.box(wide, 0.05, 0.27, "plastic", x=x, y=0.225, z=0.31 + row * 0.36, bevel=0.012, segments=1, parent=lap))
    lib.join_objects(deck, "laptop_deck", parent=lap)

    lid = [
        lib.box(5.2, 3.5, 0.14, "alu", y=0.26, z=-0.2, bevel=0.06, parent=lap),
        lib.box(4.9, 3.28, 0.03, "plastic_dark", y=0.37, z=-0.125, bevel=0.01, segments=1, parent=lap),
        lib.cyl(0.035, 0.02, "cap_blue", seg=10, x=0, y=3.56, z=-0.11, rx=math.pi / 2, parent=lap),
    ]
    lib.join_objects(lid, "laptop_lid", parent=lap)
    holder = lib.empty("laptop_display", 0.0, 1.99, -0.09, parent=lap)
    screen_face(holder, "screen-laptop")


def build_phone() -> None:
    """Phone held sideways, lying flat under the stack (narrow layout)."""
    # In front of the stack, so the sheets above do not cover it.
    phone = lib.node("phone", 0.0, 0.0, PHONE_Z)
    body = [
        lib.box(5.3, 0.24, 3.4, "plastic", y=0.0, bevel=0.11, segments=3, parent=phone),
        lib.box(4.82, 0.03, 3.18, "plastic_dark", y=0.225, bevel=0.01, segments=1, parent=phone),
        lib.cyl(0.07, 0.03, "cap_blue", seg=12, x=-2.52, y=0.24, z=0, parent=phone),
        lib.box(0.05, 0.03, 0.7, "steel", x=2.53, y=0.235, parent=phone),
        lib.box(0.7, 0.09, 0.05, "chrome", x=-1.2, y=0.08, z=-1.72, parent=phone),
    ]
    lib.join_objects(body, "phone_body", parent=phone)
    holder = lib.empty("phone_display", 0.0, 0.265, 0.0, rx=-math.pi / 2, parent=phone)
    screen_face(holder, "screen-phone")


def build_pipes() -> None:
    # Wide: pipe on the floor along the camera side of the sheets, into the laptop.
    wide = lib.node("rail-wide")
    y = 0.13
    side = -2.75
    stops = [(sheet_x(i) + side, sheet_z(i)) for i in range(6)] + [(LAPTOP_X - 2.4, LAPTOP_Z + 1.0)]
    pipe = []
    for i in range(6):
        (ax, az), (bx, bz) = stops[i], stops[i + 1]
        length = math.hypot(bx - ax, bz - az)
        tube = lib.cyl(0.07, length, "steel", seg=10, x=ax, y=y, z=az, rz=-math.pi / 2, parent=wide)
        tube.rotation_euler = (0.0, math.pi / 2, math.atan2(-(bz - az), bx - ax))
        pipe.append(tube)
    for i, (x, z) in enumerate(stops[:6]):
        pipe.append(lib.cyl(0.17, 0.14, "ink", seg=16, bevel=0.02, x=x, y=0.0, z=z, parent=wide))
        pipe.append(lib.box(0.8, 0.07, 0.1, "steel", x=x + 0.4, y=y - 0.05, z=z, parent=wide))
    lib.join_objects(pipe, "pipe_wide", parent=wide)
    for i in range(6):
        (ax, az), (bx, bz) = stops[i], stops[i + 1]
        lib.flow("wide", i, [(ax, y + 0.11, az), (bx, y + 0.11, bz)], parent=wide)

    # Narrow: vertical pipe at the front left corner, down into the phone.
    nar = lib.node("rail-narrow")
    x, z = -2.3, 1.72
    ys = [flat_y(i) for i in range(6)] + [0.3]
    pipe = [lib.cyl(0.06, ys[0] - 0.12, "steel", seg=12, x=x, y=0.12, z=z, parent=nar)]
    for i in range(6):
        pipe.append(lib.cyl(0.13, 0.16, "ink", seg=14, bevel=0.02, x=x, y=ys[i] - 0.08, z=z, parent=nar))
        pipe.append(lib.box(0.1, 0.08, 0.3, "steel", x=x, y=ys[i] - 0.04, z=z - 0.15, parent=nar))
    pipe.append(lib.cyl(0.15, 0.2, "ink", seg=14, bevel=0.02, x=x, y=0.05, z=z, parent=nar))
    pipe.append(lib.cyl(0.06, PHONE_Z - z, "steel", seg=10, x=x, y=0.14, z=z, rx=math.pi / 2, parent=nar))
    lib.join_objects(pipe, "pipe_narrow", parent=nar)
    for i in range(5):
        lib.flow("narrow", i, [(x, ys[i], z + 0.13), (x, ys[i + 1], z + 0.13)], parent=nar)
    lib.flow("narrow", 5, [(x, ys[5], z + 0.13), (x, ys[6], z + 0.13), (x, ys[6], PHONE_Z)], parent=nar)


def main() -> None:
    lib.reset()
    build_sheets()
    build_laptop()
    build_phone()
    build_pipes()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'browser-layers.glb')}")


if __name__ == "__main__":
    main()
