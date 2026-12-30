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

    p = lib.part("client"); o = []
    phone(o, p, -5.5, -1.6)
    lib.join_objects(o, "client_mesh", parent=p)

    for pid, x, z, col in (("api", -2.7, -1.8, "plastic"), ("pay", 0.5, -2.7, "plastic")):
        p = lib.part(pid); o = []
        pad(o, p, x, z, 2.0, 1.7)
        server(o, p, x, z, w=1.55, h=1.75 if pid == "api" else 1.45, color=col)
        lib.join_objects(o, f"{pid}_mesh", parent=p)

    p = lib.part("db"); o = []
    pad(o, p, 3.9, -1.9, 2.4, 2.4)
    database(o, p, 3.9, -2.2, r=0.85, h=1.45)
    lib.join_objects(o, "db_mesh", parent=p)
    for i in range(6):
        n = lib.node(f"pool{i}", 3.9 + (i - 2.5) * 0.34, 0.08, -0.95, parent=p)
        lib.box(0.24, 0.3, 0.3, "mint", bevel=0.05, segments=2, parent=n, name=f"pool_slot_{i}")

    # Collector: phễu gom trên bệ
    p = lib.part("collector"); o = []
    o.append(lib.box(1.7, 0.5, 1.1, "court", x=-0.8, z=0.55, bevel=0.1, segments=2, parent=p))
    o.append(lib.cyl(0.25, 0.55, "steel", top_r=0.72, seg=28, x=-0.8, y=0.5, z=0.55, parent=p))
    o.append(lib.ring(0.78, 0.62, 0.08, "chrome", seg=28, x=-0.8, y=1.05, z=0.55, parent=p))
    for i in range(3):
        o.append(lib.box(0.14, 0.12, 0.05, "led_green", x=-1.25 + i * 0.45, y=0.19, z=1.12, parent=p))
    lib.join_objects(o, "collector_mesh", parent=p)

    # Kho log: ngăn kéo hồ sơ phía sau khay, các dòng log nằm trên khay
    p = lib.part("logs"); o = []
    pad(o, p, -4.3, 2.9, 2.5, 2.3)
    o.append(lib.box(1.9, 0.75, 0.5, "base2", x=-4.3, y=0.08, z=2.02, bevel=0.05, segments=1, parent=p))
    for i in range(2):
        o.append(lib.box(1.7, 0.27, 0.05, "alu", x=-4.3, y=0.15 + i * 0.33, z=2.28, bevel=0.01, segments=1, parent=p))
        o.append(lib.box(0.4, 0.06, 0.05, "plastic_grey", x=-4.3, y=0.26 + i * 0.33, z=2.32, parent=p))
    lib.join_objects(o, "logs_mesh", parent=p)
    book = lib.node("logbook", -4.3, 0.09, 3.2, parent=p)
    for i in range(5):
        ln = lib.node(f"line{i}", 0.0, 0.0, (i - 2) * 0.33, parent=book)
        lib.box(1.85, 0.07, 0.23, "sheet", bevel=0.02, segments=1, parent=ln, name=f"log_sheet_{i}")
        lib.box(0.2, 0.02, 0.13, "court", x=-0.75, y=0.07, parent=ln, name=f"log_tag_{i}")
        lib.box(0.62, 0.02, 0.06, "base3", x=-0.22, y=0.07, parent=ln, name=f"log_text_{i}")
        lib.box(0.48, 0.02, 0.06, "base2", x=0.5, y=0.07, parent=ln, name=f"log_text2_{i}")
    for i in range(4):
        lk = lib.node(f"link{i}", 0.99, 0.02, (i - 1.5) * 0.33, parent=book)
        lib.ring(0.11, 0.06, 0.07, "gold", seg=14, parent=lk, name=f"chain_{i}")
    vault = lib.node("vault", 0.0, 0.0, 0.0, parent=book)
    for dx in (-1.12, 1.18):
        for dz in (-0.9, 0.9):
            lib.cyl(0.05, 0.55, "steel", seg=10, x=dx, z=dz, parent=vault, name="vault_post")
    for dz in (-0.9, 0.9):
        lib.box(2.3, 0.07, 0.07, "steel", x=0.03, y=0.5, z=dz, parent=vault, name="vault_bar")
    for dx in (-1.12, 1.18):
        lib.box(0.07, 0.07, 1.8, "steel", x=dx, y=0.5, parent=vault, name="vault_side")

    # Kho metric: màn hình cột
    p = lib.part("metrics"); o = []
    pad(o, p, -0.9, 3.1, 2.7, 1.5)
    o.append(lib.box(2.5, 1.7, 0.18, "plastic", x=-0.9, y=0.2, z=2.75, bevel=0.05, segments=2, parent=p))
    o.append(lib.box(2.3, 1.48, 0.03, "sheet", x=-0.9, y=0.31, z=2.86, parent=p))
    o.append(lib.box(0.5, 0.2, 0.3, "plastic_grey", x=-0.9, y=0.0, z=2.75, parent=p))
    o.append(lib.box(2.15, 0.02, 0.02, "base3", x=-0.9, y=0.42, z=2.9, parent=p))
    lib.join_objects(o, "metrics_mesh", parent=p)
    for i in range(8):
        n = lib.node(f"bar{i}", -0.9 + (i - 3.5) * 0.25, 0.44, 2.91, parent=p)
        lib.box(0.17, 1.0, 0.05, "court", parent=n, name=f"bar_mesh_{i}")

    # Kho trace: bảng waterfall
    p = lib.part("traces"); o = []
    pad(o, p, 2.5, 3.1, 3.5, 1.5)
    o.append(lib.box(3.3, 1.7, 0.18, "plastic", x=2.5, y=0.2, z=2.75, bevel=0.05, segments=2, parent=p))
    o.append(lib.box(3.1, 1.48, 0.03, "sheet", x=2.5, y=0.31, z=2.86, parent=p))
    o.append(lib.box(0.5, 0.2, 0.3, "plastic_grey", x=2.5, y=0.0, z=2.75, parent=p))
    for i in range(5):
        o.append(lib.box(0.015, 1.4, 0.01, "grid", x=1.1 + i * 0.7, y=0.35, z=2.88, parent=p))
    lib.join_objects(o, "traces_mesh", parent=p)
    cols = ("ink", "violet", "mark", "court")
    for i in range(4):
        n = lib.node(f"span{i}", 1.1, 1.42 - i * 0.32, 2.92, parent=p)
        lib.box(1.0, 0.2, 0.05, cols[i], x=0.5, parent=n, name=f"span_mesh_{i}")

    # Chuông báo và máy nhắn của người trực
    p = lib.part("alarm"); o = []
    pad(o, p, 5.3, 1.7, 1.8, 2.3)
    o.append(lib.cyl(0.5, 0.16, "plastic", seg=24, x=5.3, y=0.08, z=1.2, parent=p))
    o.append(lib.cyl(0.62, 0.62, "gold", top_r=0.28, seg=28, x=5.3, y=0.34, z=1.2, parent=p))
    o.append(lib.cyl(0.1, 0.16, "steel", seg=14, x=5.3, y=0.96, z=1.2, parent=p))
    o.append(lib.box(0.8, 0.14, 1.15, "plastic", x=5.3, y=0.08, z=2.35, bevel=0.05, segments=2, parent=p))
    o.append(lib.box(0.64, 0.02, 0.85, "inkSoft", x=5.3, y=0.22, z=2.32, parent=p))
    lib.join_objects(o, "alarm_mesh", parent=p)
    lamp = lib.node("lamp", 5.3, 1.1, 1.2, parent=p)
    lib.cyl(0.2, 0.24, "red", top_r=0.12, seg=18, bevel=0.03, parent=lamp, name="lamp_mesh")

    # Khóa API bị lộ và ổ khóa (bài ứng phó sự cố)
    key = lib.node("key", -5.5, 0.12, -0.35)
    lib.ring(0.24, 0.12, 0.1, "gold", seg=18, x=-0.3, parent=key, name="key_bow")
    lib.box(0.6, 0.1, 0.1, "gold", x=0.2, parent=key, name="key_shaft")
    for dx in (0.3, 0.44):
        lib.box(0.08, 0.1, 0.18, "gold", x=dx, z=0.12, parent=key, name="key_tooth")
    lock = lib.node("lock", -5.45, 0.08, -0.35)
    lib.box(0.62, 0.5, 0.3, "red", bevel=0.06, segments=2, parent=lock, name="lock_body")
    for dx in (-0.19, 0.19):
        lib.cyl(0.05, 0.3, "chrome", seg=10, x=dx, y=0.48, parent=lock, name="lock_leg")
    lib.box(0.48, 0.09, 0.09, "chrome", y=0.74, parent=lock, name="lock_top")
    snap = lib.node("snap", -2.7, 2.15, -1.8)
    lib.box(0.95, 0.55, 0.4, "plastic", bevel=0.08, segments=2, parent=snap, name="cam_body")
    lib.cyl(0.19, 0.16, "chrome", seg=20, y=0.27, z=0.2, rx=math.pi / 2, parent=snap, name="cam_lens")
    lib.box(0.3, 0.14, 0.24, "plastic_grey", x=-0.24, y=0.55, parent=snap, name="cam_top")

    # Dây nối
    wire("req", 0, [(-4.9, -1.6), (-3.5, -1.6)])
    wire("req", 1, [(-1.95, -2.4), (-0.6, -2.7), (-0.3, -2.7)])
    wire("req", 2, [(-1.95, -1.5), (1.9, -1.5), (2.6, -1.9), (3.1, -1.9)])
    wire("tel", 0, [(-2.4, -1.0), (-2.4, 0.0), (-1.8, 0.55)], width=0.045)
    wire("tel", 1, [(0.2, -1.8), (0.2, -0.4), (-0.3, 0.2)], width=0.045)
    wire("tel", 2, [(2.8, -1.0), (1.3, 0.4), (0.1, 0.55)], width=0.045)
    wire("store", 0, [(-1.6, 1.1), (-3.0, 1.6), (-3.6, 1.85)], width=0.045)
    wire("store", 1, [(-0.8, 1.35), (-0.8, 2.6)], width=0.045)
    wire("store", 2, [(0.05, 1.0), (1.4, 1.5), (2.2, 2.6)], width=0.045)
    wire("alert", 0, [(0.5, 2.3), (1.2, 1.9), (3.6, 1.9), (4.4, 1.2)], width=0.045, material="copper")
    finish("observability")


build()
