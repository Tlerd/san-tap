"""Cụm Kubernetes: control plane ở sau, 3 worker node là server thật, Service là switch mạng phía trước.

Parts: api, etcd, controller, scheduler, service, node-0..2.
Nodes: node:wheel, node:deck-0..2, node:lamp-0..2, node:pod (mẫu), node:pod-body.
Flows: net:0..2 (switch tới node), hb:0..2 (kubelet báo cáo về API server).
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bpy  # noqa: E402
import lib  # noqa: E402

NX = (-3.5, 0.0, 3.5)


def B(w, h, d, m, x=0.0, y=0.0, z=0.0, p=None, bev=0.0, seg=1, **kw):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=p, bevel=bev, segments=seg, **kw)


def C(r, h, m, x=0.0, y=0.0, z=0.0, p=None, seg=20, bev=0.0, **kw):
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


def control_plane() -> None:
    B(10.2, 0.2, 2.1, "base", z=-3.5, bev=0.05)
    B(10.3, 0.06, 2.2, "base2", z=-3.5, bev=0.01)

    etcd = lib.part("etcd", -3.9, 0.2, -3.5)
    for i in range(3):
        C(0.62, 0.3, "court", y=i * 0.35, p=etcd, seg=32, bev=0.035)
        C(0.55, 0.06, "chip", y=i * 0.35 + 0.29, p=etcd, seg=32)
        B(0.09, 0.07, 0.04, "mint", x=-0.1, y=i * 0.35 + 0.12, z=0.62, p=etcd)
        B(0.09, 0.07, 0.04, "mark", x=0.08, y=i * 0.35 + 0.12, z=0.62, p=etcd)

    api = lib.part("api", -1.3, 0.2, -3.5)
    B(2.0, 0.95, 1.2, "ink", p=api, bev=0.07, seg=2)
    B(1.8, 0.04, 1.0, "violet", y=0.95, p=api, bev=0.01)
    B(0.86, 0.5, 0.04, "chip", x=-0.38, y=0.25, z=0.61, p=api, bev=0.008)
    for i, w in enumerate((0.6, 0.42, 0.52)):
        B(w, 0.04, 0.02, "mint", x=-0.73 + w / 2, y=0.36 + i * 0.11, z=0.635, p=api)
    for i in range(3):
        for j in range(2):
            B(0.14, 0.12, 0.03, "inkSoft", x=0.3 + i * 0.22, y=0.24 + j * 0.2, z=0.61, p=api)
            B(0.08, 0.05, 0.02, "chip", x=0.3 + i * 0.22, y=0.26 + j * 0.2, z=0.63, p=api)
    for i in range(3):
        B(0.07, 0.07, 0.03, ("mint", "mint", "mark")[i], x=0.3 + i * 0.22, y=0.72, z=0.61, p=api)

    ctl = lib.part("controller", 1.35, 0.2, -3.5)
    B(1.3, 0.75, 1.1, "violet", p=ctl, bev=0.07, seg=2)
    for i in range(5):
        B(0.09, 0.3, 0.03, "ink", x=-0.36 + i * 0.18, y=0.2, z=0.555, p=ctl)
    C(0.1, 0.22, "steel", y=0.75, p=ctl)
    wheel = lib.node("wheel", 0, 0.95, 0, parent=ctl)
    # Vòng hai mũi tên: vòng lặp so sánh.
    lib.ring(0.46, 0.3, 0.12, "mark", seg=32, parent=wheel)
    for s in (-1, 1):
        lib.cyl(0.2, 0.3, "mark", top_r=0.0, seg=3, x=s * 0.38, y=0.06, z=s * 0.1, rx=s * math.pi / 2, parent=wheel)
    C(0.13, 0.18, "chip", p=wheel)

    sch = lib.part("scheduler", 3.75, 0.2, -3.5)
    B(1.3, 0.75, 1.1, "violet", p=sch, bev=0.07, seg=2)
    B(1.0, 0.06, 0.76, "white", y=0.75, p=sch, bev=0.01)
    B(0.3, 0.07, 0.1, "steel", y=0.8, z=-0.38, p=sch, bev=0.01)
    for i in range(3):
        x = -0.31 + i * 0.31
        B(0.24, 0.05, 0.42, "base2", x=x, y=0.81, z=0.05, p=sch)
        for k in range(i % 2 + 1):
            B(0.14, 0.05, 0.11, "court", x=x, y=0.86, z=-0.04 + k * 0.16, p=sch)
    for i in range(5):
        B(0.09, 0.3, 0.03, "ink", x=-0.36 + i * 0.18, y=0.2, z=0.555, p=sch)


def worker(i: int, x: float) -> None:
    p = lib.part(f"node-{i}", x, 0, 0.2)
    B(3.1, 0.2, 3.0, "base3", p=p, bev=0.05)
    deck = lib.node(f"deck-{i}", 0, 0, 0, parent=p)
    B(2.94, 0.06, 2.8, "base2", y=0.2, p=deck, bev=0.01)
    for s in (-1, 1):
        B(0.08, 0.2, 3.0, "alu", x=s * 1.54, y=0.2, p=p, bev=0.02)
    B(3.1, 0.34, 0.08, "alu", y=0.0, z=-1.52, p=p, bev=0.02)
    # Mặt trước: khoang đĩa và cổng mạng.
    B(3.1, 0.24, 0.07, "chip", y=0.0, z=1.52, p=p, bev=0.012)
    for k in range(4):
        bx = -1.18 + k * 0.5
        B(0.44, 0.17, 0.04, "base2", x=bx, y=0.035, z=1.56, p=p, bev=0.008)
        B(0.26, 0.04, 0.02, "alu", x=bx - 0.04, y=0.1, z=1.59, p=p)
        B(0.05, 0.05, 0.02, "mint", x=bx + 0.16, y=0.13, z=1.59, p=p)
    B(0.34, 0.14, 0.03, "inkSoft", x=1.05, y=0.05, z=1.56, p=p)
    B(0.22, 0.07, 0.02, "chip", x=1.05, y=0.07, z=1.58, p=p)
    # Mô-đun kubelet phía sau, kèm tản nhiệt và quạt.
    B(2.0, 0.3, 0.46, "base3", x=-0.35, y=0.26, z=-1.12, p=p, bev=0.04)
    for k in range(9):
        B(0.07, 0.14, 0.2, "alu", x=-1.2 + k * 0.13, y=0.56, z=-1.3, p=p)
    for k in range(2):
        fx = 0.95 + k * 0.33
        B(0.3, 0.36, 0.2, "chip", x=fx - 0.12, y=0.26, z=-1.25, p=p, bev=0.02)
        C(0.11, 0.03, "base3", x=fx - 0.12, y=0.44, z=-1.14, p=p, rx=math.pi / 2)
    C(0.035, 0.42, "steel", x=1.3, y=0.26, z=-0.82, p=p)
    lamp = lib.node(f"lamp-{i}", 1.3, 0.68, -0.82, parent=p)
    C(0.14, 0.18, "mint", p=lamp, bev=0.05)


def shipping(n, body) -> None:
    B(0.68, 0.5, 0.62, "court", y=0.04, p=body, bev=0.02)
    for i in range(5):
        x = -0.24 + i * 0.12
        for z in (-0.315, 0.315):
            B(0.055, 0.42, 0.03, "court", x=x, y=0.08, z=z, p=body)
        B(0.055, 0.025, 0.56, "court", x=x, y=0.535, p=body)
    for s in (-1, 1):
        for i in range(4):
            B(0.03, 0.42, 0.055, "court", x=s * 0.345, y=0.08, z=-0.18 + i * 0.12, p=body)
        for z in (-0.3, 0.3):
            for y in (0.0, 0.49):
                B(0.09, 0.09, 0.09, "chip", x=s * 0.33, y=y, z=z, p=n, bev=0.008)
    B(0.36, 0.05, 0.36, "white", y=0.56, p=n, bev=0.01)
    B(0.3, 0.18, 0.02, "white", y=0.2, z=0.34, p=n)
    for k in range(2):
        B(0.2, 0.025, 0.01, "ink", y=0.245 + k * 0.06, z=0.355, p=n)


def templates() -> None:
    n = lib.node("pod")
    body = lib.node("pod-body", parent=n)
    shipping(n, body)


def switch() -> None:
    p = lib.part("service", 0, 0, 3.7)
    B(10.0, 0.42, 0.95, "court", p=p, bev=0.09, seg=2)
    B(9.6, 0.03, 0.6, "leaf", y=0.42, p=p, bev=0.008)
    for i in range(22):
        x = -4.6 + i * 0.4
        B(0.26, 0.16, 0.03, "chip", x=x, y=0.1, z=0.48, p=p)
        B(0.06, 0.05, 0.02, "mark" if i % 3 else "mint", x=x, y=0.3, z=0.48, p=p)


def queue_lane() -> None:
    """Băng chờ: pod Pending nằm ở đây."""
    for z in (-2.2, -1.6):
        B(3.6, 0.09, 0.07, "steel", x=3.4, y=0.42, z=z, bev=0.012)
    for i in range(12):
        C(0.045, 0.56, "alu", x=1.72 + i * 0.305, y=0.455, z=-2.18, rx=math.pi / 2, seg=10)
    for x in (1.75, 5.05):
        for z in (-2.2, -1.6):
            B(0.08, 0.42, 0.08, "steel", x=x, z=z, bev=0.012)


def cables() -> None:
    for i, x in enumerate(NX):
        net = [(x + 0.3, 0.012, 3.22), (x + 0.3, 0.012, 1.95), (x + 1.05, 0.012, 1.95), (x + 1.05, 0.07, 1.78)]
        lib.trace("net", i, net, width=0.09, thickness=0.03, material="ink")
        lib.flow("net", i, net, y_offset=0.06)
        ax = -1.3 + (i - 1) * 0.55
        hb = [(x - 0.85, 0.012, -1.34), (x - 0.85, 0.012, -2.05 - i * 0.14), (ax, 0.012, -2.05 - i * 0.14), (ax, 0.012, -2.4), (ax, 0.24, -2.5), (ax, 0.24, -2.9)]
        lib.trace("hb", i, hb, width=0.07, thickness=0.025, material="copper")
        lib.flow("hb", i, hb, y_offset=0.055)
    for k, (a, b) in enumerate(((-3.28, -2.3), (-0.3, 0.7))):
        lib.trace("cp", k, [(a, 0.205, -3.3), (b, 0.205, -3.3)], width=0.08, thickness=0.04, material="ink")
    lib.trace("cp", 2, [(-0.6, 0.205, -4.3), (3.4, 0.205, -4.3), (3.4, 0.205, -4.05)], width=0.07, thickness=0.035, material="ink")
    lib.trace("cp", 3, [(-0.6, 0.205, -4.1), (-0.6, 0.205, -4.33)], width=0.07, thickness=0.035, material="ink")


def build() -> None:
    control_plane()
    for i, x in enumerate(NX):
        worker(i, x)
    templates()
    switch()
    queue_lane()
    cables()
    join_all()


def main() -> None:
    lib.reset()
    build()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'k8s-cluster.glb')}")


if __name__ == "__main__":
    main()
