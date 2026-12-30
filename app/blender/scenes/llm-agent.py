from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def server(objs, parent, x, z, w=1.5, h=1.7, d=1.2, color="plastic"):
    """Tủ máy chủ: thân, khe ổ đĩa mặt trước, đèn LED, khe tản nhiệt trên nóc."""
    objs.append(lib.box(w, h, d, color, x=x, y=0.0, z=z, bevel=0.07, segments=2, parent=parent))
    front = z + d / 2
    n = max(2, int((h - 0.3) / 0.34))
    for i in range(n):
        y = 0.16 + i * (h - 0.3) / n
        objs.append(lib.box(w * 0.82, (h - 0.3) / n * 0.72, 0.05, "base2", x=x, y=y, z=front, bevel=0.012, segments=1, parent=parent))
        objs.append(lib.box(w * 0.34, 0.04, 0.03, "plastic_grey", x=x - w * 0.16, y=y + 0.09, z=front + 0.035, parent=parent))
        objs.append(lib.box(0.07, 0.07, 0.04, "led_green" if i % 3 else "mark", x=x + w * 0.3, y=y + 0.07, z=front + 0.04, parent=parent))
    for i in range(5):
        objs.append(lib.box(w * 0.7, 0.025, 0.08, "plastic_dark", x=x, y=h, z=z - d * 0.3 + i * d * 0.14, parent=parent))


def database(objs, parent, x, z, r=0.8, h=1.3, color="violet"):
    """Database: ba đĩa hình trụ có vành sáng."""
    each = h / 3.0
    for i in range(3):
        objs.append(lib.cyl(r, each * 0.84, color, seg=28, bevel=0.04, x=x, y=i * each, z=z, parent=parent))
        objs.append(lib.cyl(r * 0.9, each * 0.16, "chrome", seg=28, x=x, y=i * each + each * 0.84, z=z, parent=parent))
    objs.append(lib.cyl(r * 0.55, 0.02, "inkSoft", seg=24, x=x, y=h, z=z, parent=parent))


def phone(objs, parent, x, z, w=0.95, h=1.65):
    """Điện thoại dựng trên đế."""
    objs.append(lib.box(w + 0.35, 0.14, 0.8, "base2", x=x, z=z, bevel=0.04, segments=1, parent=parent))
    objs.append(lib.box(w, h, 0.14, "plastic", x=x, y=0.12, z=z, bevel=0.06, segments=2, parent=parent))
    objs.append(lib.box(w - 0.14, h - 0.26, 0.02, "inkSoft", x=x, y=0.25, z=z + 0.08, parent=parent))
    objs.append(lib.box(w - 0.3, 0.2, 0.02, "court", x=x, y=0.5, z=z + 0.095, parent=parent))
    for i in range(3):
        objs.append(lib.box(w - 0.3, 0.13, 0.02, "sheet", x=x, y=0.85 + i * 0.22, z=z + 0.095, parent=parent))


def pad(objs, parent, x, z, w, d, color="base"):
    objs.append(lib.box(w, 0.08, d, color, x=x, z=z, bevel=0.03, segments=1, parent=parent))


def wire(channel, index, pts, y=0.01, width=0.055, material="base3"):
    """Dây nối nhìn thấy được và đường tín hiệu chạy trên nó."""
    lib.trace_and_flow(channel, index, pts, y=y, width=width, thickness=0.03, flow_lift=0.07, material=material)


def finish(scene_id):
    out = lib.export_glb(lib.OUT_DIR / f"{scene_id}.glb")
    print(f"Exported {out}")

def build():
    lib.reset()

    p = lib.part("user"); o = []
    phone(o, p, -5.6, -0.3)
    lib.join_objects(o, "user_mesh", parent=p)

    p = lib.part("app"); o = []
    pad(o, p, -2.7, -0.3, 2.2, 1.8)
    server(o, p, -2.7, -0.3, w=1.6, h=1.6)
    lib.join_objects(o, "app_mesh", parent=p)

    # Model: con chip lớn trên bệ, có "nơron" nối nhau phía trên
    p = lib.part("model"); o = []
    pad(o, p, -2.7, -3.3, 2.6, 2.2)
    o.append(lib.box(2.0, 0.3, 1.7, "silicon", x=-2.7, y=0.08, z=-3.3, bevel=0.06, segments=2, parent=p))
    for i in range(7):
        for z in (-4.23, -2.37):
            o.append(lib.box(0.12, 0.1, 0.18, "gold", x=-3.5 + i * 0.27, y=0.1, z=z, parent=p))
    layers = [[(-3.35, -3.6), (-3.35, -3.0)], [(-2.7, -3.85), (-2.7, -3.3), (-2.7, -2.75)], [(-2.05, -3.6), (-2.05, -3.0)]]
    ys = 1.0
    for li, layer in enumerate(layers):
        for x, z in layer:
            o.append(lib.cyl(0.17, 0.22, "violet", seg=16, bevel=0.06, x=x, y=ys, z=z, parent=p))
            o.append(lib.cyl(0.03, ys - 0.35, "chrome", seg=8, x=x, y=0.38, z=z, parent=p))
    for a, b in zip(layers, layers[1:]):
        for x1, z1 in a:
            for x2, z2 in b:
                length = math.hypot(x2 - x1, z2 - z1)
                o.append(lib.box(length, 0.03, 0.03, "inkSoft", x=(x1 + x2) / 2, y=ys + 0.1, z=(z1 + z2) / 2, ry=-math.atan2(z2 - z1, x2 - x1), parent=p))
    lib.join_objects(o, "model_mesh", parent=p)

    # Cửa sổ ngữ cảnh: khay dài 16 ngăn
    p = lib.part("context"); o = []
    o.append(lib.box(8.3, 0.1, 1.0, "inkSoft", x=-1.6, z=2.4, bevel=0.03, segments=1, parent=p))
    for dz in (-0.56, 0.56):
        o.append(lib.box(8.4, 0.22, 0.09, "ink", x=-1.6, z=2.4 + dz, bevel=0.02, segments=1, parent=p))
    for x in (-5.8, 2.6):
        o.append(lib.box(0.12, 0.5, 1.2, "ink", x=x, z=2.4, bevel=0.03, segments=1, parent=p))
    for i in range(17):
        o.append(lib.box(0.025, 0.02, 0.9, "base3", x=-5.68 + i * 0.51, y=0.1, z=2.4, parent=p))
    lib.join_objects(o, "context_mesh", parent=p)

    # Cổng duyệt: cột và thanh chắn
    p = lib.part("gate"); o = []
    pad(o, p, 0.1, -0.9, 0.9, 0.9)
    o.append(lib.box(0.4, 1.15, 0.4, "plastic", x=0.1, y=0.08, z=-0.9, bevel=0.06, segments=2, parent=p))
    o.append(lib.cyl(0.14, 0.12, "mark", seg=18, x=0.1, y=1.23, z=-0.9, parent=p))
    lib.join_objects(o, "gate_mesh", parent=p)
    arm = lib.node("arm", 0.1, 0.95, -0.66, parent=p)
    for i in range(5):
        lib.box(0.09, 0.14, 0.34, "red" if i % 2 == 0 else "sheet", y=-0.07, z=0.17 + i * 0.34, parent=arm, name=f"arm_piece_{i}")

    # MCP server: kệ công cụ có hai ngăn kéo
    p = lib.part("mcp"); o = []
    pad(o, p, 2.5, -0.3, 2.4, 1.9)
    o.append(lib.box(2.0, 1.55, 1.1, "court", x=2.5, y=0.08, z=-0.5, bevel=0.08, segments=2, parent=p))
    for i in range(3):
        o.append(lib.box(0.1, 0.1, 0.05, "led_green", x=1.85 + i * 0.25, y=1.45, z=0.07, parent=p))
    lib.join_objects(o, "mcp_mesh", parent=p)
    for i, col in enumerate(("base", "mark")):
        n = lib.node(f"tool{i}", 2.5, 0.25 + (1 - i) * 0.55, 0.1, parent=p)
        lib.box(1.7, 0.42, 0.14, col, bevel=0.03, segments=1, parent=n, name=f"drawer_{i}")
        lib.box(0.5, 0.08, 0.08, "steel", y=0.17, z=0.1, parent=n, name=f"handle_{i}")

    p = lib.part("data"); o = []
    pad(o, p, 5.3, -0.3, 1.9, 1.9)
    database(o, p, 5.3, -0.3, r=0.72, h=1.35)
    lib.join_objects(o, "data_mesh", parent=p)

    # Bộ eval: giá thẻ tình huống 5x2, mỗi thẻ một đèn
    p = lib.part("eval"); o = []
    pad(o, p, 2.9, -3.4, 4.6, 2.4)
    o.append(lib.box(4.3, 0.1, 0.2, "steel", x=2.9, y=1.1, z=-4.15, parent=p))
    for x in (0.8, 5.0):
        o.append(lib.box(0.12, 2.1, 0.12, "steel", x=x, z=-4.15, parent=p))
    for r in range(2):
        for c in range(5):
            x = 1.25 + c * 0.82
            y = 0.2 + (1 - r) * 0.98
            z = -4.0
            o.append(lib.box(0.68, 0.8, 0.1, "sheet", x=x, y=y, z=z, bevel=0.03, segments=1, parent=p))
            for k in range(3):
                o.append(lib.box(0.46, 0.05, 0.02, "base2", x=x, y=y + 0.38 + k * 0.12, z=z + 0.06, parent=p))
    lib.join_objects(o, "eval_mesh", parent=p)
    for r in range(2):
        for c in range(5):
            n = lib.node(f"lamp{r * 5 + c}", 1.25 + c * 0.82, 0.34 + (1 - r) * 0.98, -3.92, parent=p)
            lib.cyl(0.13, 0.08, "base3", seg=16, rx=math.pi / 2, parent=n, name=f"lamp_mesh_{r * 5 + c}")

    wire("ask", 0, [(-4.95, -0.3), (-3.6, -0.3)])
    wire("llm", 0, [(-3.1, -1.25), (-3.1, -2.2)], material="copper")
    wire("back", 0, [(-2.3, -2.2), (-2.3, -1.25)], material="copper")
    wire("tool", 0, [(-1.8, -0.1), (1.3, -0.1)])
    wire("result", 0, [(1.3, 0.35), (-1.8, 0.35)])
    wire("data", 0, [(3.75, -0.3), (4.55, -0.3)])
    wire("ctx", 0, [(-2.7, 0.65), (-2.7, 1.8)])
    finish("llm-agent")


build()
