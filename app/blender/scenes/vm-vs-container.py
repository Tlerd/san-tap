"""Máy ảo và container: hai server rack giống nhau, hypervisor bên trái, kernel dùng chung bên phải.

Parts: hw-vm, hw-ct, hypervisor, kernel, runtime.
Templates (code nhân bản): node:vm-guest, node:vm-app, node:ct, node:cg.
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import lib  # noqa: E402

HW_H = 0.75


def B(w, h, d, m, x=0.0, y=0.0, z=0.0, p=None, bev=0.0, seg=1, **kw):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=p, bevel=bev, segments=seg, **kw)


def join_all() -> None:
    """Gộp các mesh tĩnh cùng cha thành một, để ít lệnh vẽ."""
    groups: dict = {}
    for o in list(bpy.context.scene.objects):
        if o.type == "MESH" and not o.name.startswith(("trace:", "flow:")):
            groups.setdefault(o.parent, []).append(o)
    for parent, objs in groups.items():
        tag = parent.name.replace(":", "-") if parent else "root"
        lib.join_objects(objs, f"geo-{tag}", parent=parent)


def server(p) -> None:
    """Server rack 2U: khoang đĩa mặt trước, đèn trạng thái, tai bắt vào tủ."""
    B(6.4, HW_H, 4.3, "base3", z=-0.05, p=p, bev=0.05)
    B(6.3, 0.05, 1.9, "base2", z=-1.15, y=HW_H - 0.04, p=p, bev=0.01)
    B(6.34, HW_H - 0.08, 0.08, "chip", y=0.04, z=2.13, p=p, bev=0.015)
    # 8 khoang đĩa: khay, tay kéo, hai đèn.
    for col in range(4):
        for row in range(2):
            x = -2.55 + col * 1.02
            y = 0.1 + row * 0.3
            B(0.94, 0.26, 0.06, "base2", x=x, y=y, z=2.18, p=p, bev=0.015)
            B(0.62, 0.06, 0.05, "alu", x=x - 0.1, y=y + 0.1, z=2.22, p=p, bev=0.012)
            B(0.07, 0.07, 0.03, "mint", x=x + 0.34, y=y + 0.15, z=2.215, p=p)
            B(0.07, 0.05, 0.03, "mark", x=x + 0.34, y=y + 0.05, z=2.215, p=p)
    # Nút nguồn, cổng, khe gió.
    lib.cyl(0.11, 0.06, "court", seg=20, x=1.85, y=0.5, z=2.19, rx=math.pi / 2, parent=p)
    for i in range(2):
        B(0.22, 0.09, 0.03, "inkSoft", x=1.75 + i * 0.3, y=0.17, z=2.18, p=p)
    for i in range(7):
        B(0.07, 0.48, 0.03, "base3", x=2.35 + i * 0.12, y=0.13, z=2.18, p=p)
    for s in (-1, 1):
        B(0.2, HW_H, 0.14, "alu", x=s * 3.3, z=2.12, p=p, bev=0.02)
        for y in (0.14, 0.56):
            lib.cyl(0.045, 0.04, "steel", seg=10, x=s * 3.3, y=y, z=2.2, rx=math.pi / 2, parent=p)
        for i in range(9):
            B(0.03, 0.4, 0.14, "chip", x=s * 3.19, y=0.18, z=-1.6 + i * 0.3, p=p)


def hardware() -> None:
    server(lib.part("hw-vm", -3.9, 0, 0))
    server(lib.part("hw-ct", 3.9, 0, 0))


def hypervisor() -> None:
    p = lib.part("hypervisor", -3.9, HW_H + 0.03, 0)
    B(6.4, 0.42, 4.4, "ink", p=p, bev=0.06, seg=2)
    B(6.42, 0.05, 4.42, "violet", y=0.1, p=p, bev=0.01)
    # Switch ảo: một hàng cổng ở mặt trước.
    for i in range(9):
        x = -2.4 + i * 0.6
        B(0.36, 0.14, 0.04, "inkSoft", x=x, y=0.19, z=2.2, p=p, bev=0.008)
        B(0.2, 0.06, 0.02, "chip", x=x, y=0.21, z=2.225, p=p)
    # Vạch chia ô cho từng máy ảo.
    for x in (-1.04, 1.04):
        B(0.04, 0.02, 4.2, "violet", x=x, y=0.42, p=p)
    B(6.2, 0.02, 0.04, "violet", y=0.42, z=0.0, p=p)


def kernel() -> None:
    p = lib.part("kernel", 3.9, HW_H + 0.03, 0)
    B(6.4, 0.62, 4.4, "violet", p=p, bev=0.06, seg=2)
    B(6.42, 0.05, 4.42, "ink", y=0.1, p=p, bev=0.01)
    # Cửa gọi hệ thống (syscall): các ô ở mặt trước.
    for i in range(8):
        x = -2.45 + i * 0.7
        B(0.46, 0.2, 0.04, "inkSoft", x=x, y=0.27, z=2.2, p=p, bev=0.008)
        B(0.28, 0.04, 0.02, "ink", x=x, y=0.35, z=2.225, p=p)
    for x in (-1.55, 0.0, 1.55):
        B(0.03, 0.015, 4.2, "inkSoft", x=x, y=0.62, p=p)


def runtime() -> None:
    p = lib.part("runtime", 3.9, HW_H + 0.68, -1.85)
    B(6.4, 0.5, 0.6, "ink", p=p, bev=0.06, seg=2)
    for i in range(10):
        x = -2.7 + i * 0.6
        B(0.34, 0.24, 0.04, "chip", x=x, y=0.13, z=0.3, p=p, bev=0.01)
        B(0.08, 0.08, 0.02, "mint", x=x - 0.08, y=0.21, z=0.325, p=p)
    # Cần cẩu nhỏ: runtime là thứ "dựng" container.
    B(0.12, 0.62, 0.12, "mark", x=2.5, y=0.5, p=p, bev=0.01)
    B(1.3, 0.1, 0.1, "mark", x=1.95, y=1.08, p=p, bev=0.01)
    B(0.03, 0.32, 0.03, "chip", x=1.42, y=0.77, p=p)
    B(0.24, 0.07, 0.16, "steel", x=1.42, y=0.72, p=p, bev=0.01)


def vm_guest() -> None:
    n = lib.node("vm-guest")
    B(1.88, 0.1, 1.82, "chip", p=n, bev=0.02)
    B(1.82, 1.15, 1.76, "violet", y=0.1, p=n, bev=0.07, seg=2)
    B(1.6, 0.98, 0.02, "ink", y=0.16, z=0.885, p=n)
    for s in (-1, 1):
        for i in range(6):
            B(0.02, 0.5, 0.1, "ink", x=s * 0.915, y=0.35, z=-0.55 + i * 0.22, p=n)
    for i, c in enumerate(("mint", "mark")):
        B(0.08, 0.06, 0.02, c, x=0.56 + i * 0.14, y=1.04, z=0.9, p=n)
    # CPU ảo và hai thanh RAM ảo trên nóc.
    B(0.3, 0.06, 0.34, "white", x=-0.7, y=1.25, z=0.2, p=n, bev=0.015)
    B(0.18, 0.03, 0.2, "base3", x=-0.7, y=1.31, z=0.2, p=n)
    for i in range(2):
        B(0.09, 0.14, 0.9, "mint", x=0.62 + i * 0.17, y=1.25, p=n, bev=0.008)
        for k in range(3):
            B(0.11, 0.07, 0.18, "chip", x=0.62 + i * 0.17, y=1.3, z=-0.28 + k * 0.28, p=n)


def vm_app() -> None:
    n = lib.node("vm-app")
    B(1.0, 0.62, 0.9, "court", p=n, bev=0.06, seg=2)
    B(0.92, 0.12, 0.03, "white", y=0.46, z=0.455, p=n)
    for i, c in enumerate(("red", "mark", "mint")):
        B(0.06, 0.06, 0.02, c, x=-0.38 + i * 0.1, y=0.49, z=0.47, p=n)
    B(1.0, 0.04, 0.9, "leaf", y=0.62, p=n, bev=0.01)


def shipping(n) -> None:
    """Thùng container: gân sóng, góc đúc, cửa hai cánh."""
    B(0.86, 0.56, 0.66, "court", y=0.03, p=n, bev=0.015)
    for i in range(7):
        x = -0.36 + i * 0.12
        for z in (-0.34, 0.34):
            B(0.055, 0.48, 0.025, "court", x=x, y=0.07, z=z, p=n)
        B(0.055, 0.025, 0.6, "leaf", x=x, y=0.585, p=n)
    for s in (-1, 1):
        for i in range(5):
            B(0.025, 0.48, 0.055, "court", x=s * 0.44, y=0.07, z=-0.22 + i * 0.11, p=n)
        for z in (-0.33, 0.33):
            B(0.09, 0.08, 0.09, "chip", x=s * 0.42, y=0.0, z=z, p=n, bev=0.008)
            B(0.09, 0.08, 0.09, "chip", x=s * 0.42, y=0.54, z=z, p=n, bev=0.008)
    B(0.52, 0.36, 0.02, "board", y=0.13, z=0.362, p=n)


def templates() -> None:
    vm_guest()
    vm_app()
    shipping(lib.node("ct"))
    n = lib.node("cg")
    for z in (-0.55, 0.55):
        B(1.44, 0.09, 0.07, "mark", z=z, p=n, bev=0.012)
        B(1.44, 0.035, 0.035, "mark", y=0.26, z=z, p=n)
    for x in (-0.69, 0.69):
        B(0.07, 0.09, 1.1, "mark", x=x, p=n, bev=0.012)
        B(0.035, 0.035, 1.1, "mark", x=x, y=0.26, p=n)
        for z in (-0.55, 0.55):
            B(0.07, 0.32, 0.07, "mark", x=x, p=n, bev=0.01)


def build() -> None:
    hardware()
    hypervisor()
    kernel()
    runtime()
    templates()
    join_all()


def main() -> None:
    lib.reset()
    build()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'vm-vs-container.glb')}")


if __name__ == "__main__":
    main()
