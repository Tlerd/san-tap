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

def clock(parent, x, z, idx, y=2.5):
    o = [lib.cyl(0.52, 0.12, "steel", seg=28, x=x, y=y, z=z, rx=math.pi / 2, parent=parent),
         lib.cyl(0.45, 0.03, "sheet", seg=28, x=x, y=y, z=z + 0.12, rx=math.pi / 2, parent=parent),
         lib.box(0.08, 0.75, 0.08, "steel", x=x, y=y - 1.0, z=z + 0.02, parent=parent)]
    for k in range(12):
        a = k * math.pi / 6
        o.append(lib.box(0.045, 0.045, 0.02, "base3", x=x + math.sin(a) * 0.36, y=y - 0.022 + math.cos(a) * 0.36, z=z + 0.16, parent=parent))
    lib.join_objects(o, f"clock_face_{idx}", parent=parent)
    hand = lib.node(f"hand{idx}", x, y, z + 0.19, parent=parent)
    lib.box(0.06, 0.34, 0.025, "red", parent=hand, name=f"hand_mesh_{idx}")


def tray(objs, parent, cx, z, w=4.4):
    """Khay WAL: băng chứa các mục nhật ký, có vạch chia 8 ngăn."""
    objs.append(lib.box(w, 0.1, 0.78, "base2", x=cx, z=z, bevel=0.03, segments=1, parent=parent))
    for dz in (-0.42, 0.42):
        objs.append(lib.box(w, 0.18, 0.07, "steel", x=cx, z=z + dz, bevel=0.02, segments=1, parent=parent))
    for i in range(9):
        objs.append(lib.box(0.025, 0.02, 0.72, "base3", x=cx - 2.0 + i * 0.5, y=0.1, z=z, parent=parent))


def build():
    lib.reset()

    p = lib.part("app"); o = []
    phone(o, p, -5.6, -2.2)
    lib.join_objects(o, "app_mesh", parent=p)

    servers = (("primary", 0.0, -2.9), ("replica-a", -2.9, 0.9), ("replica-b", 2.9, 0.9))
    for i, (pid, x, z) in enumerate(servers):
        p = lib.part(pid); o = []
        pad(o, p, x, z, 3.3, 1.8)
        server(o, p, x - 0.75, z, w=1.35, h=1.5)
        database(o, p, x + 0.8, z, r=0.62, h=1.15, color="violet" if i == 0 else "mint")
        lib.join_objects(o, f"{pid}_mesh", parent=p)
        clock(p, x - 0.75, z - 0.45, i)

    p = lib.part("wal"); o = []
    tray(o, p, 0.0, -1.45)
    lib.join_objects(o, "wal_primary", parent=p)
    for pid, cx in (("trayA", -2.9), ("trayB", 2.9)):
        n = lib.node(pid); o = []
        tray(o, n, cx, 2.4)
        lib.join_objects(o, f"wal_{pid}", parent=n)

    fence = lib.node("fence"); o = []
    for x in (-1.9, -0.95, 0.0, 0.95, 1.9):
        for z in (-3.95, -0.8):
            o.append(lib.box(0.12, 0.85, 0.12, "red", x=x, z=z, bevel=0.02, segments=1, parent=fence))
    for y in (0.4, 0.72):
        for z in (-3.95, -0.8):
            o.append(lib.box(3.8, 0.08, 0.06, "red", y=y, z=z, parent=fence))
        for x in (-1.9, 1.9):
            o.append(lib.box(0.06, 0.08, 3.15, "red", x=x, y=y, z=-2.375, parent=fence))
    lib.join_objects(o, "fence_mesh", parent=fence)

    # Dòng nóng: một ngăn kho, hoặc bốn ngăn
    hot = lib.part("row")
    one = lib.node("one", parent=hot)
    o = [lib.box(1.9, 0.3, 1.5, "mark", x=0.0, z=2.4, bevel=0.08, segments=2, parent=one),
         lib.box(1.6, 0.06, 1.2, "sheet", x=0.0, y=0.3, z=2.4, parent=one)]
    lib.join_objects(o, "bucket_one", parent=one)
    four = lib.node("four", parent=hot)
    o = []
    for i in range(4):
        x = (i - 1.5) * 2.0
        o.append(lib.box(1.5, 0.3, 1.3, "mark", x=x, z=2.4, bevel=0.08, segments=2, parent=four))
        o.append(lib.box(1.2, 0.06, 1.0, "sheet", x=x, y=0.3, z=2.4, parent=four))
    lib.join_objects(o, "bucket_four", parent=four)

    wire("write", 0, [(-5.0, -2.2), (-3.2, -2.9), (-1.7, -2.9)])
    wire("ship", 0, [(-1.4, -1.9), (-2.9, -0.7), (-2.9, 0.0)], material="copper")
    wire("ship", 1, [(1.4, -1.9), (2.9, -0.7), (2.9, 0.0)], material="copper")
    wire("read", 0, [(-4.55, 0.9), (-5.6, 0.0), (-5.6, -1.7)])
    wire("sync", 0, [(-1.2, 0.9), (1.2, 0.9)], material="copper")
    wire("hot", 0, [(-5.1, -1.8), (-3.9, -0.2), (-3.0, 1.2), (-3.0, 1.7)])
    for i, x in enumerate((-1.0, 1.0, 3.0)):
        wire("hot", i + 1, [(-5.1, -1.8), (-3.9, -0.2), (x - 0.4, 1.0), (x, 1.7)])
    wire("one", 0, [(-5.1, -1.8), (-3.9, -0.2), (-0.6, 1.2), (0.0, 1.65)])
    finish("replication-log")


build()
