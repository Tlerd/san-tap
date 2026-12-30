"""Một region cloud: 3 zone có điện, máy lạnh và cáp riêng; zone A cắt mở tới rack, server, CPU.

Parts: region, az-0..2, building, rack, server, cpu.
Nodes: node:pad-0..2 (đổi màu khi mất điện), node:app + node:app-body (mẫu bản chạy của app).
Flows: in:0..2 (request từ cửa vào tới zone), link:0..2 (cáp giữa các zone), power:0..2.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import lib  # noqa: E402

ZX = (-4.5, 0.0, 4.5)


def B(w, h, d, m, x=0.0, y=0.0, z=0.0, p=None, bev=0.0, seg=1, **kw):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=p, bevel=bev, segments=seg, **kw)


def C(r, h, m, x=0.0, y=0.0, z=0.0, p=None, seg=16, bev=0.0, **kw):
    return lib.cyl(r, h, m, x=x, y=y, z=z, parent=p, seg=seg, bevel=bev, **kw)


def join_all() -> None:
    """Gộp các mesh tĩnh cùng cha thành một, để ít lệnh vẽ."""
    groups: dict = {}
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and not o.name.startswith(("trace:", "flow:")):
            groups.setdefault(o.parent, []).append(o)
    for parent, objs in groups.items():
        tag = parent.name.replace(":", "-") if parent else "root"
        lib.join_objects(objs, f"geo-{tag}", parent=parent)


def region() -> None:
    p = lib.part("region", 0, 0, 0.4)
    B(14.6, 0.14, 8.2, "courtSoft", p=p, bev=0.06)
    for s in (-1, 1):
        B(14.3, 0.012, 0.05, "leaf", y=0.14, z=s * 3.98, p=p)
        B(0.05, 0.012, 7.96, "leaf", x=s * 7.15, y=0.14, p=p)
    # Cửa vào region: bộ cân bằng tải.
    B(1.5, 0.3, 0.55, "court", y=0.14, z=3.55, p=p, bev=0.05, seg=2)
    for i in range(6):
        B(0.13, 0.09, 0.02, "chip", x=-0.52 + i * 0.21, y=0.22, z=3.835, p=p)
        B(0.04, 0.04, 0.02, "mark", x=-0.52 + i * 0.21, y=0.35, z=3.835, p=p)


def yard(z) -> None:
    """Máy phát, bồn dầu và trạm biến áp ngoài toà nhà."""
    B(1.0, 0.08, 0.66, "base2", x=1.2, y=0.12, z=-2.5, p=z)
    B(0.86, 0.46, 0.52, "base3", x=1.2, y=0.2, z=-2.5, p=z, bev=0.04)
    for i in range(6):
        B(0.05, 0.3, 0.02, "chip", x=0.95 + i * 0.1, y=0.28, z=-2.235, p=z)
    C(0.07, 0.36, "chip", x=1.48, y=0.66, z=-2.6, p=z)
    C(0.09, 0.05, "steel", x=1.48, y=1.0, z=-2.6, p=z)
    C(0.17, 0.7, "alu", x=0.55, y=0.29, z=-2.75, p=z, rz=math.pi / 2, bev=0.04)
    B(0.62, 0.42, 0.5, "steel", x=-1.3, y=0.12, z=-2.5, p=z, bev=0.03)
    for i in range(5):
        B(0.04, 0.34, 0.56, "base3", x=-1.54 + i * 0.12, y=0.14, z=-2.5, p=z)
    for k in (-0.18, 0.0, 0.18):
        C(0.045, 0.2, "cap_blue", x=-1.3 + k, y=0.54, z=-2.55, p=z, seg=10)
        C(0.02, 0.08, "copper", x=-1.3 + k, y=0.74, z=-2.55, p=z, seg=8)


def chiller(z, x, y, zz) -> None:
    B(0.8, 0.26, 0.66, "base3", x=x, y=y, z=zz, p=z, bev=0.03)
    for dx in (-0.2, 0.2):
        lib.ring(0.18, 0.14, 0.05, "chip", seg=18, x=x + dx, y=y + 0.26, z=zz, parent=z)
        for a in range(3):
            B(0.27, 0.015, 0.05, "alu", x=x + dx, y=y + 0.27, z=zz, p=z, ry=a * math.pi / 3)


def hall(z) -> None:
    B(3.0, 2.0, 2.6, "base2", y=0.12, z=-0.6, p=z, bev=0.04)
    B(3.1, 0.12, 2.7, "base", y=2.08, z=-0.6, p=z, bev=0.02)
    chiller(z, -0.65, 2.2, -0.9)
    chiller(z, 0.65, 2.2, -0.9)
    B(2.2, 0.08, 0.14, "alu", y=2.2, z=-0.2, p=z, bev=0.02)
    B(0.44, 0.55, 0.04, "chip", x=1.05, y=0.12, z=0.7, p=z)
    B(0.56, 0.07, 0.16, "court", x=1.05, y=0.7, z=0.74, p=z)
    for s in (-1, 1):
        for i in range(7):
            B(0.03, 0.06, 1.8, "base3", x=s * 1.51, y=0.45 + i * 0.16, z=-0.6, p=z)
    # Khung cửa sổ; đèn bên trong do code vẽ.
    for r in range(3):
        B(2.66, 0.03, 0.05, "base3", y=0.71 + r * 0.55, z=0.71, p=z)


def rack(g, mid: bool) -> None:
    for dx in (-0.34, 0.34):
        for dz in (-0.36, 0.36):
            B(0.05, 1.72, 0.05, "chip", x=dx, z=dz, p=g)
    B(0.74, 0.05, 0.78, "chip", y=1.72, p=g)
    B(0.74, 0.04, 0.78, "chip", y=0.0, p=g)
    B(0.66, 1.68, 0.02, "chip", y=0.02, z=-0.37, p=g)
    for u in range(8):
        y = 0.08 + u * 0.195
        if mid and u == 3:
            continue
        B(0.62, 0.14, 0.68, "base3" if u % 3 != 2 else "violet", y=y, p=g, bev=0.012)
        for k in range(4):
            B(0.09, 0.09, 0.015, "chip", x=-0.22 + k * 0.105, y=y + 0.025, z=0.345, p=g)
        B(0.03, 0.03, 0.015, "mint", x=0.22, y=y + 0.08, z=0.346, p=g)
        B(0.03, 0.03, 0.015, "mark", x=0.27, y=y + 0.08, z=0.346, p=g)
        B(0.07, 0.02, 0.015, "alu", x=0.245, y=y + 0.035, z=0.346, p=g)
    # Switch đầu tủ và dây mạng.
    B(0.62, 0.07, 0.6, "court", y=1.64, z=0.02, p=g, bev=0.008)
    for k in range(8):
        B(0.045, 0.03, 0.012, "chip", x=-0.23 + k * 0.066, y=1.66, z=0.325, p=g)
    for k, col in enumerate(("mark", "mint", "violet")):
        C(0.012, 1.5, col, x=-0.29 + k * 0.026, y=0.16, z=0.37, p=g, seg=6)


def building(z) -> None:
    p = lib.part("building", 0, 0.12, -0.6, parent=z)
    B(3.0, 0.08, 2.6, "white", p=p, bev=0.01)
    for i in range(1, 6):
        B(0.012, 0.004, 2.56, "grid", x=-1.5 + i * 0.5, y=0.08, p=p)
    for i in range(1, 5):
        B(2.96, 0.004, 0.012, "grid", y=0.08, z=-1.3 + i * 0.52, p=p)
    B(3.0, 2.0, 0.1, "base2", z=-1.28, p=p, bev=0.012)
    B(0.1, 2.0, 2.6, "base2", x=-1.48, p=p, bev=0.012)
    B(3.0, 0.07, 0.12, "court", y=2.0, z=-1.28, p=p)
    B(0.12, 0.07, 2.6, "court", x=-1.48, y=2.0, p=p)
    # Máy lạnh trong phòng máy.
    B(0.22, 1.3, 1.1, "alu", x=1.36, y=0.08, z=-0.6, p=p, bev=0.03)
    for i in range(8):
        B(0.02, 0.05, 0.9, "cap_blue", x=1.245, y=0.3 + i * 0.11, z=-0.6, p=p)
    # Máng cáp trên đầu các tủ.
    for dz in (-0.14, 0.14):
        B(2.6, 0.05, 0.03, "steel", y=1.9, z=-0.72 + dz, p=p)
    for i in range(12):
        B(0.03, 0.02, 0.28, "steel", x=-1.22 + i * 0.222, y=1.89, z=-0.72, p=p)
    for dz, col in ((-0.06, "mark"), (0.03, "mint")):
        C(0.022, 2.5, col, x=1.25, y=1.93, z=-0.72 + dz, p=p, seg=6, rz=math.pi / 2)

    for r, x in enumerate((-0.85, 0.0, 0.85)):
        g = lib.part("rack", x, 0.08, -0.6, parent=p) if r == 1 else lib.empty(f"rackbox-{r}", x, 0.08, -0.6, parent=p)
        rack(g, r == 1)
        if r == 1:
            server(g)


def server(g) -> None:
    p = lib.part("server", 0, 0.66, 0.62, parent=g)
    B(0.6, 0.03, 0.8, "base3", p=p, bev=0.004)
    for x in (-0.29, 0.29):
        B(0.02, 0.09, 0.8, "alu", x=x, y=0.03, p=p)
        B(0.02, 0.02, 0.62, "steel", x=x * 1.07, y=0.05, z=-0.4, p=p)
    B(0.6, 0.1, 0.03, "violet", y=0.02, z=0.39, p=p, bev=0.004)
    for k in range(4):
        B(0.1, 0.06, 0.012, "base2", x=-0.2 + k * 0.11, y=0.04, z=0.41, p=p)
        B(0.014, 0.014, 0.006, "mint", x=-0.165 + k * 0.11, y=0.085, z=0.418, p=p)
    # Dãy quạt sau mặt trước.
    for k in range(5):
        x = -0.22 + k * 0.11
        B(0.095, 0.075, 0.05, "chip", x=x, y=0.03, z=0.34, p=p, bev=0.006)
        C(0.03, 0.008, "base3", x=x, y=0.068, z=0.362, p=p, seg=10, rx=math.pi / 2)
    B(0.54, 0.008, 0.66, "pcb", y=0.03, z=-0.04, p=p)
    for x in (-0.245, -0.205, -0.165, -0.125, 0.245, 0.275):
        B(0.016, 0.055, 0.22, "mint", x=x, y=0.038, z=-0.2, p=p)
        B(0.02, 0.025, 0.05, "chip", x=x, y=0.06, z=-0.2, p=p)
    # Tản nhiệt của CPU thứ hai.
    for k in range(6):
        B(0.011, 0.07, 0.15, "alu", x=-0.075 + k * 0.021, y=0.038, z=-0.2, p=p)
    for x in (-0.18, 0.04):
        B(0.2, 0.08, 0.1, "steel", x=x, y=0.03, z=-0.355, p=p, bev=0.008)
        B(0.05, 0.035, 0.012, "chip", x=x, y=0.055, z=-0.41, p=p)
    B(0.1, 0.03, 0.12, "board", x=0.22, y=0.038, z=-0.35, p=p)
    for k in range(2):
        B(0.035, 0.035, 0.03, "gold", x=0.19 + k * 0.05, y=0.05, z=-0.41, p=p)

    cpu = lib.part("cpu", 0.12, 0.038, -0.2, parent=p)
    B(0.2, 0.012, 0.2, "pcb_dark", p=cpu)
    B(0.15, 0.03, 0.15, "chrome", y=0.012, p=cpu, bev=0.008, seg=2)
    B(0.09, 0.004, 0.09, "silicon", y=0.042, p=cpu)
    for s in (-1, 1):
        B(0.016, 0.02, 0.2, "steel", x=s * 0.09, y=0.01, p=cpu)


def shipping() -> None:
    n = lib.node("app")
    body = lib.node("app-body", parent=n)
    B(0.68, 0.5, 0.66, "court", y=0.04, p=body, bev=0.02)
    for i in range(5):
        x = -0.24 + i * 0.12
        for z in (-0.335, 0.335):
            B(0.055, 0.42, 0.03, "court", x=x, y=0.08, z=z, p=body)
        B(0.055, 0.025, 0.6, "court", x=x, y=0.535, p=body)
    for s in (-1, 1):
        for i in range(4):
            B(0.03, 0.42, 0.055, "court", x=s * 0.345, y=0.08, z=-0.18 + i * 0.12, p=body)
        for z in (-0.32, 0.32):
            for y in (0.0, 0.49):
                B(0.09, 0.09, 0.09, "chip", x=s * 0.33, y=y, z=z, p=n, bev=0.008)
    B(0.46, 0.3, 0.02, "board", y=0.14, z=0.355, p=n)


def cables() -> None:
    for i, x in enumerate(ZX):
        sx = (i - 1) * 0.45
        inn = [(sx, 0.155, 3.66), (x, 0.155, 3.66), (x, 0.155, 2.9), (x, 0.28, 2.86), (x, 0.28, 1.86)]
        lib.trace("in", i, inn, width=0.09, thickness=0.025, material="ink")
        lib.flow("in", i, inn, y_offset=0.055)
        pw = [(x - 1.3, 0.265, -2.22), (x - 1.3, 0.265, -2.02), (x - 0.7, 0.265, -2.02), (x - 0.7, 0.265, -1.88)]
        lib.trace("power", i, pw, width=0.07, thickness=0.025, material="copper")
        lib.flow("power", i, pw, y_offset=0.05)
    links = [
        [(-4.2, 0.265, -1.9), (-4.2, 0.265, -3.2), (-0.3, 0.265, -3.2), (-0.3, 0.265, -1.9)],
        [(0.3, 0.265, -1.9), (0.3, 0.265, -3.2), (4.2, 0.265, -3.2), (4.2, 0.265, -1.9)],
        [(-4.5, 0.265, -1.9), (-4.5, 0.265, -3.45), (4.5, 0.265, -3.45), (4.5, 0.265, -1.9)],
    ]
    for i, pts in enumerate(links):
        lib.trace("link", i, pts, width=0.06, thickness=0.02, material="ink")
        lib.flow("link", i, pts, y_offset=0.045)


def build() -> None:
    region()
    for i, x in enumerate(ZX):
        z = lib.part(f"az-{i}", x, 0.14, 0)
        pad = lib.node(f"pad-{i}", parent=z)
        B(3.9, 0.12, 6.2, "base", p=pad, bev=0.04)
        yard(z)
        if i == 0:
            building(z)
        else:
            hall(z)
    shipping()
    cables()
    join_all()


def main() -> None:
    lib.reset()
    build()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'cloud-datacenter.glb')}")


if __name__ == "__main__":
    main()
