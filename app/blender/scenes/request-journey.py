"""End-to-end HTTP request journey diorama for `request-journey`.

Generates app/blender/out/request-journey.glb with:
- Pickable parts: phone, router, dns, isp, edge, lb, nic, kernel, app, db
- Animated nodes: node:worker0, node:worker1, node:worker2 (goroutines inside app)
- Flow polylines:
  - flow:wifi:0   (phone -> router)
  - flow:dns:0    (router -> isp -> dns)
  - flow:subsea:0, flow:subsea:1 (router -> isp -> subsea cable -> edge -> lb)
  - flow:dc:0     (lb -> nic -> kernel -> app -> db)
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def build_phone() -> None:
    phone = lib.part("phone", -7.6, 0.0, 1.5)
    objs = [
        # Brushed aluminum charging dock base
        lib.box(1.12, 0.14, 0.88, "alu_dark", parent=phone, bevel=0.04, segments=2),
        lib.box(0.86, 0.05, 0.24, "plastic_dark", parent=phone, y=0.12, z=0.08, bevel=0.015, segments=1),
    ]
    # Tilted smartphone body
    tilt = lib.empty("phone_tilt", 0.0, 0.14, 0.04, rx=-0.16, parent=phone)
    body = [
        # Aluminum side frame + dark chassis
        lib.box(1.00, 1.88, 0.15, "alu", parent=tilt, bevel=0.06, segments=2),
        lib.box(0.94, 1.82, 0.165, "plastic_dark", parent=tilt, y=0.03, bevel=0.05, segments=2),
        # Bright display glass
        lib.box(0.84, 1.60, 0.025, "sheet", parent=tilt, y=0.14, z=0.082, bevel=0.01, segments=1),
        # Top speaker notch
        lib.box(0.24, 0.045, 0.02, "plastic_dark", parent=tilt, y=1.67, z=0.092, bevel=0.01, segments=1),
        # App header bar (court green)
        lib.box(0.76, 0.16, 0.02, "court", parent=tilt, y=1.46, z=0.092, bevel=0.01, segments=1),
        # Court slot card
        lib.box(0.72, 0.42, 0.02, "courtSoft", parent=tilt, y=0.96, z=0.092, bevel=0.012, segments=1),
        lib.box(0.46, 0.07, 0.018, "court", parent=tilt, x=-0.08, y=1.22, z=0.098),
        lib.box(0.56, 0.05, 0.018, "base3", parent=tilt, x=-0.03, y=1.08, z=0.098),
        # Secondary card
        lib.box(0.72, 0.24, 0.02, "inkSoft", parent=tilt, y=0.66, z=0.092, bevel=0.012, segments=1),
        # Primary "Đặt sân" button (ink purple)
        lib.box(0.68, 0.24, 0.032, "ink", parent=tilt, y=0.30, z=0.095, bevel=0.02, segments=1),
        # Back camera bump
        lib.box(0.28, 0.34, 0.04, "plastic", parent=tilt, x=-0.24, y=1.38, z=-0.09, bevel=0.02, segments=1),
        lib.cyl(0.05, 0.02, "chrome", seg=12, parent=tilt, x=-0.24, y=1.60, z=-0.11, rx=math.pi * 0.5),
        lib.cyl(0.05, 0.02, "chrome", seg=12, parent=tilt, x=-0.24, y=1.46, z=-0.11, rx=math.pi * 0.5),
    ]
    lib.join_objects(objs + body, "phone_mesh", parent=phone)


def build_router() -> None:
    router = lib.part("router", -5.4, 0.0, 0.4)
    warm_win = lib.mat("home_window", "#FDF0C8", metallic=0.0, roughness=0.35, emission="#FDF0C8", emission_strength=0.25)
    objs = [
        # Miniature home backdrop behind router
        lib.box(1.76, 1.04, 1.24, "base", parent=router, z=-0.64, bevel=0.04, segments=2),
        # Pitched violet pyramid roof
        lib.cyl(1.36, 0.78, "violet", top_r=0.02, seg=4, parent=router, y=1.02, z=-0.64, ry=math.pi * 0.25),
        # Home front door & warm glowing window
        lib.box(0.32, 0.56, 0.04, "base3", parent=router, x=-0.42, y=0.0, z=-0.01, bevel=0.01, segments=1),
        lib.box(0.54, 0.38, 0.04, "plastic_grey", parent=router, x=0.30, y=0.38, z=-0.01, bevel=0.01, segments=1),
        lib.box(0.44, 0.30, 0.045, warm_win, parent=router, x=0.30, y=0.42, z=-0.005),
        # Wi-Fi 6 router appliance in front of house
        lib.box(1.02, 0.24, 0.56, "plastic_dark", parent=router, y=0.0, z=0.52, bevel=0.04, segments=2),
        lib.box(0.92, 0.04, 0.44, "plastic_grey", parent=router, y=0.23, z=0.52, bevel=0.01, segments=1),
        # 4 glowing status LEDs on router front bezel
        lib.box(0.07, 0.035, 0.02, "led_green", parent=router, x=-0.30, y=0.11, z=0.805),
        lib.box(0.07, 0.035, 0.02, "led_green", parent=router, x=-0.12, y=0.11, z=0.805),
        lib.box(0.07, 0.035, 0.02, "mark", parent=router, x=0.06, y=0.11, z=0.805),
        lib.box(0.07, 0.035, 0.02, "led_green", parent=router, x=0.24, y=0.11, z=0.805),
        # 3 articulated Wi-Fi dipole antennas along rear of router
        lib.box(0.055, 0.68, 0.045, "plastic", parent=router, x=-0.38, y=0.16, z=0.28, rz=0.14, bevel=0.012, segments=1),
        lib.box(0.055, 0.64, 0.045, "plastic", parent=router, x=0.0, y=0.16, z=0.26, bevel=0.012, segments=1),
        lib.box(0.055, 0.68, 0.045, "plastic", parent=router, x=0.38, y=0.16, z=0.28, rz=-0.14, bevel=0.012, segments=1),
        # Gold antenna hinge collars
        lib.cyl(0.035, 0.05, "gold", seg=10, parent=router, x=-0.38, y=0.17, z=0.28),
        lib.cyl(0.035, 0.05, "gold", seg=10, parent=router, x=0.0, y=0.17, z=0.26),
        lib.cyl(0.035, 0.05, "gold", seg=10, parent=router, x=0.38, y=0.17, z=0.28),
    ]
    lib.join_objects(objs, "router_mesh", parent=router)


def build_dns() -> None:
    dns = lib.part("dns", -3.4, 0.0, -2.6)
    objs = [
        # DNS resolver cabinet pedestal
        lib.box(1.52, 1.18, 1.06, "alu_dark", parent=dns, bevel=0.06, segments=2),
        lib.box(1.36, 0.14, 0.90, "steel", parent=dns, y=1.16, bevel=0.03, segments=1),
        # Top cooling louvers
        *[
            lib.box(1.06, 0.04, 0.08, "plastic_dark", parent=dns, y=1.29, z=-0.26 + i * 0.17)
            for i in range(4)
        ],
        # Front display panel frame for `IP?` decal
        lib.box(1.22, 0.62, 0.06, "plastic", parent=dns, y=0.36, z=0.51, bevel=0.02, segments=1),
        lib.box(1.10, 0.50, 0.03, "sheet", parent=dns, y=0.42, z=0.535, bevel=0.01, segments=1),
        # Lower drive status strip
        lib.box(1.12, 0.14, 0.04, "plastic_dark", parent=dns, y=0.14, z=0.52),
        lib.box(0.08, 0.04, 0.02, "led_green", parent=dns, x=-0.42, y=0.19, z=0.545),
        lib.box(0.08, 0.04, 0.02, "mark", parent=dns, x=-0.26, y=0.19, z=0.545),
        lib.box(0.08, 0.04, 0.02, "led_green", parent=dns, x=-0.10, y=0.19, z=0.545),
    ]
    lib.join_objects(objs, "dns_mesh", parent=dns)


def build_isp_and_sea() -> None:
    """ISP exchange mast + ocean crossing + armored subsea fiber cable + cargo ship."""
    isp = lib.part("isp", -2.9, 0.0, 0.6)
    water_mat = lib.mat("sea_water", "#A8CBF0", metallic=0.04, roughness=0.22)
    objs = [
        # ISP telecom exchange shelter
        lib.box(0.98, 0.88, 0.96, "base3", parent=isp, bevel=0.05, segments=2),
        lib.box(0.84, 0.08, 0.84, "alu_dark", parent=isp, y=0.88, bevel=0.02, segments=1),
        # Shelter door & cooling louvers
        lib.box(0.32, 0.54, 0.04, "steel", parent=isp, x=-0.16, y=0.06, z=0.48),
        lib.box(0.28, 0.34, 0.04, "plastic_dark", parent=isp, x=0.22, y=0.24, z=0.48),
        # Telecom mast tower + guy rings + microwave dishes
        lib.cyl(0.08, 1.56, "steel", top_r=0.045, seg=12, parent=isp, y=0.92),
        lib.ring(0.22, 0.14, 0.05, "alu", seg=16, parent=isp, y=1.55),
        lib.ring(0.18, 0.11, 0.05, "alu", seg=16, parent=isp, y=2.05),
        # Microwave drum dish pointing right toward datacenter
        lib.cyl(0.20, 0.10, "white", top_r=0.14, seg=16, parent=isp, x=0.16, y=1.96, rz=-math.pi * 0.5),
        lib.cyl(0.20, 0.10, "white", top_r=0.14, seg=16, parent=isp, x=-0.14, y=1.68, z=-0.12, rx=math.pi * 0.5),
        # Red aviation warning beacon at mast top
        lib.cyl(0.09, 0.14, "red", top_r=0.06, seg=14, parent=isp, y=2.46, bevel=0.02),
    ]

    # Ocean crossing centered at world x=-0.25, z=0.4 -> local x=2.65, z=-0.20
    sx, sz = 2.65, -0.20
    objs.extend([
        # Coastal concrete quay walls on both sides of ocean
        lib.box(0.18, 0.16, 5.7, "base2", parent=isp, x=sx - 1.84, y=0.0, z=sz, bevel=0.02, segments=1),
        lib.box(0.18, 0.16, 5.7, "base2", parent=isp, x=sx + 1.84, y=0.0, z=sz, bevel=0.02, segments=1),
        # Water slab
        lib.box(3.52, 0.09, 5.65, water_mat, parent=isp, x=sx, y=0.0, z=sz, bevel=0.02, segments=1),
    ])
    # Gentle white wave crests
    for wx, wz in ((-1.0, -1.9), (0.8, -1.1), (-0.5, 1.85), (0.9, 2.25), (-0.2, -0.6)):
        objs.append(lib.box(0.72, 0.02, 0.065, "white", parent=isp, x=sx + wx, y=0.088, z=sz + wz))

    # Armored subsea fiber-optic cable spanning across sea at local z=0.0 (world z=0.6)
    # Note: lib.cyl extends +h along local +Y, so rz=pi/2 extends along -X from its origin.
    cable_len = 3.85
    objs.append(
        lib.cyl(
            0.075,
            cable_len,
            "plastic_dark",
            seg=14,
            parent=isp,
            x=sx + cable_len * 0.5,
            y=0.14,
            z=0.0,
            rz=math.pi * 0.5,
        )
    )
    # 5 copper/gold optical repeater pods along the subsea cable (centered at rx)
    for i in range(5):
        rx = sx - 1.40 + i * 0.70
        objs.append(lib.cyl(0.115, 0.30, "copper", seg=14, parent=isp, x=rx + 0.15, y=0.14, z=0.0, rz=math.pi * 0.5))
        objs.append(lib.cyl(0.125, 0.06, "gold", seg=14, parent=isp, x=rx + 0.03, y=0.14, z=0.0, rz=math.pi * 0.5))
    # Beach cable landing sleeves on left & right quays
    objs.append(lib.box(0.32, 0.24, 0.32, "steel", parent=isp, x=sx - 1.82, y=0.04, z=0.0, bevel=0.025, segments=1))
    objs.append(lib.box(0.32, 0.24, 0.32, "steel", parent=isp, x=sx + 1.82, y=0.04, z=0.0, bevel=0.025, segments=1))

    # Miniature cargo container ship cruising at world (0.45, 0.08, -1.85) -> local (3.35, 0.08, -2.45)
    bx, bz = 3.35, -2.45
    objs.extend([
        # Lower hull + dark waterline
        lib.box(1.24, 0.22, 0.44, "ink", parent=isp, x=bx, y=0.08, z=bz, bevel=0.06, segments=2),
        lib.box(1.18, 0.06, 0.42, "red", parent=isp, x=bx, y=0.06, z=bz, bevel=0.02, segments=1),
        # Bridge superstructure & funnel
        lib.box(0.32, 0.34, 0.34, "white", parent=isp, x=bx - 0.36, y=0.28, z=bz, bevel=0.02, segments=1),
        lib.box(0.08, 0.14, 0.10, "red", parent=isp, x=bx - 0.42, y=0.60, z=bz, bevel=0.01, segments=1),
        # Stacked shipping containers
        lib.box(0.24, 0.16, 0.32, "mark", parent=isp, x=bx + 0.02, y=0.28, z=bz, bevel=0.015, segments=1),
        lib.box(0.24, 0.16, 0.32, "court", parent=isp, x=bx + 0.30, y=0.28, z=bz, bevel=0.015, segments=1),
        lib.box(0.24, 0.15, 0.30, "violet", parent=isp, x=bx + 0.16, y=0.44, z=bz, bevel=0.015, segments=1),
    ])

    lib.join_objects(objs, "isp_sea_mesh", parent=isp)


def build_datacenter_base() -> None:
    """Raised datacenter floor slab, standby server rack, and active server chassis frame."""
    objs = [
        # Raised datacenter floor plinth
        lib.box(7.5, 0.14, 5.5, "base", x=5.45, y=0.0, z=0.35, bevel=0.05, segments=2),
        lib.box(7.56, 0.05, 5.56, "base2", x=5.45, y=0.0, z=0.35, bevel=0.015, segments=1),
        # Subtle floor tile seam lines
        lib.box(7.2, 0.01, 0.03, "base3", x=5.45, y=0.14, z=-0.55),
        lib.box(7.2, 0.01, 0.03, "base3", x=5.45, y=0.14, z=1.55),
    ]

    # Standby 42U server cabinet behind active server at (6.1, 0.14, -1.55)
    rx, ry, rz = 6.1, 0.14, -1.55
    objs.extend([
        lib.box(1.56, 1.88, 0.96, "steel", x=rx, y=ry, z=rz, bevel=0.05, segments=2),
        lib.box(1.42, 1.72, 0.04, "alu_dark", x=rx, y=ry + 0.08, z=rz + 0.47, bevel=0.015, segments=1),
    ])
    for i in range(5):
        by = ry + 0.22 + i * 0.30
        objs.append(lib.box(1.24, 0.18, 0.04, "plastic", x=rx, y=by, z=rz + 0.495, bevel=0.01, segments=1))
        objs.append(lib.box(0.08, 0.04, 0.02, "led_green", x=rx - 0.50, y=by + 0.07, z=rz + 0.52))
        objs.append(lib.box(0.08, 0.04, 0.02, "mark", x=rx - 0.36, y=by + 0.07, z=rz + 0.52))

    # Open cutaway server rack backplane & corner posts at (6.1, 0.14, 0.6)
    sx, sy, sz = 6.1, 0.14, 0.6
    objs.extend([
        # Rear perforated steel backplane
        lib.box(2.04, 2.52, 0.12, "steel", x=sx, y=sy, z=sz - 0.84, bevel=0.03, segments=1),
        # Left & right vertical aluminum rack rails
        lib.box(0.10, 2.50, 0.10, "alu", x=sx - 0.98, y=sy, z=sz - 0.80, bevel=0.015, segments=1),
        lib.box(0.10, 2.50, 0.10, "alu", x=sx + 0.98, y=sy, z=sz - 0.80, bevel=0.015, segments=1),
        # Top rack header cap
        lib.box(2.08, 0.09, 0.34, "alu_dark", x=sx, y=sy + 2.48, z=sz - 0.72, bevel=0.02, segments=1),
        # Vertical internal copper busbar connecting NIC -> Kernel -> App along backplane
        lib.box(0.08, 2.10, 0.05, "copper", x=sx - 0.32, y=sy + 0.22, z=sz - 0.74),
        lib.box(0.08, 2.10, 0.05, "copper", x=sx + 0.32, y=sy + 0.22, z=sz - 0.74),
    ])

    lib.join_objects(objs, "datacenter_base_mesh")


def build_edge() -> None:
    """Datacenter border router & WAF/firewall gateway arch."""
    edge = lib.part("edge", 2.5, 0.14, 0.6)
    objs = [
        # Twin armored gateway pillars
        lib.box(0.42, 1.56, 0.42, "ink", parent=edge, z=-0.88, bevel=0.05, segments=2),
        lib.box(0.42, 1.56, 0.42, "ink", parent=edge, z=0.88, bevel=0.05, segments=2),
        # Steel base collars
        lib.box(0.50, 0.16, 0.50, "steel", parent=edge, z=-0.88, bevel=0.02, segments=1),
        lib.box(0.50, 0.16, 0.50, "steel", parent=edge, z=0.88, bevel=0.02, segments=1),
        # Overhead security gantry beam
        lib.box(0.46, 0.36, 2.24, "ink", parent=edge, y=1.50, bevel=0.05, segments=2),
        lib.box(0.50, 0.08, 2.10, "alu", parent=edge, y=1.84, bevel=0.02, segments=1),
        # Security scanner/status LEDs along gantry front & side
        lib.box(0.04, 0.08, 0.24, "led_green", parent=edge, x=-0.24, y=1.64, z=-0.52),
        lib.box(0.04, 0.08, 0.24, "mark", parent=edge, x=-0.24, y=1.64, z=0.0),
        lib.box(0.04, 0.08, 0.24, "led_green", parent=edge, x=-0.24, y=1.64, z=0.52),
        # Edge firewall appliance box mounted beside rear pillar
        lib.box(0.48, 0.32, 0.48, "plastic_dark", parent=edge, x=0.0, y=0.16, z=-0.88, bevel=0.02, segments=1),
    ]
    lib.join_objects(objs, "edge_mesh", parent=edge)


def build_lb() -> None:
    """Load balancer appliance with network ports and 3D fan-out rails."""
    lb = lib.part("lb", 4.1, 0.14, 0.6)
    objs = [
        # Pedestal base
        lib.box(1.16, 0.14, 1.16, "alu_dark", parent=lb, bevel=0.03, segments=1),
        # Main 2U Load Balancer chassis (court emerald)
        lib.box(1.14, 0.72, 1.14, "court", parent=lb, y=0.14, bevel=0.08, segments=2),
        # Brushed aluminum front port faceplate (facing +Z)
        lib.box(0.96, 0.38, 0.04, "alu", parent=lb, y=0.32, z=0.565, bevel=0.015, segments=1),
        # 4 RJ45/SFP+ network ports + LEDs
        *[
            lib.box(0.14, 0.14, 0.03, "plastic_dark", parent=lb, x=-0.30 + i * 0.20, y=0.40, z=0.585)
            for i in range(4)
        ],
        *[
            lib.box(0.06, 0.035, 0.02, "mark" if i == 1 else "led_green", parent=lb, x=-0.30 + i * 0.20, y=0.58, z=0.585)
            for i in range(4)
        ],
        # Top heat-vent stripes
        *[
            lib.box(0.76, 0.03, 0.08, "pcb_dark", parent=lb, y=0.86, z=-0.26 + i * 0.17)
            for i in range(4)
        ],
    ]
    # Three sculpted fan-out distribution pipes aiming toward active & standby servers
    for dz_end, col in ((-0.75, "mint"), (0.0, "mark"), (0.68, "mint")):
        a = (0.56, 0.48, dz_end * 0.22)
        b = (1.12, 0.48, dz_end)
        dx, dz = b[0] - a[0], b[2] - a[2]
        ln = math.hypot(dx, dz)
        ang = -math.atan2(dz, dx)
        objs.append(
            lib.box(
                ln,
                0.085,
                0.085,
                col,
                parent=lb,
                x=(a[0] + b[0]) * 0.5,
                y=0.44,
                z=(a[2] + b[2]) * 0.5,
                ry=ang,
                bevel=0.015,
                segments=1,
            )
        )
        # Arrowhead tip
        objs.append(
            lib.cyl(
                0.11,
                0.20,
                col,
                top_r=0.01,
                seg=12,
                parent=lb,
                x=b[0],
                y=0.48,
                z=b[2],
                rz=-math.pi * 0.5,
                ry=ang,
            )
        )

    lib.join_objects(objs, "lb_mesh", parent=lb)


def build_server_layers() -> None:
    """Cutaway server layers: part:nic (bottom), part:kernel (mid), part:app (top)."""
    sx, sz = 6.1, 0.6

    # 1. NIC (10GbE PCIe network card)
    nic = lib.part("nic", sx, 0.18, sz)
    nic_objs = [
        lib.box(1.86, 0.42, 1.50, "mint", parent=nic, bevel=0.05, segments=2),
        lib.box(1.74, 0.06, 1.38, "pcb_dark", parent=nic, y=0.39, bevel=0.015, segments=1),
        # Copper PHY heatsink on top of NIC
        lib.box(0.58, 0.11, 0.58, "copper", parent=nic, x=-0.32, y=0.44, z=-0.05, bevel=0.02, segments=1),
        # 3 front metallic RJ45 / SFP+ port cages
        *[
            lib.box(0.32, 0.24, 0.08, "alu", parent=nic, x=dx, y=0.09, z=0.74, bevel=0.015, segments=1)
            for dx in (-0.48, 0.0, 0.48)
        ],
        *[
            lib.box(0.22, 0.15, 0.03, "plastic_dark", parent=nic, x=dx, y=0.13, z=0.78)
            for dx in (-0.48, 0.0, 0.48)
        ],
        *[
            lib.box(0.06, 0.035, 0.02, "led_green", parent=nic, x=dx + 0.08, y=0.30, z=0.78)
            for dx in (-0.48, 0.0, 0.48)
        ],
        # Gold edge fingers along left edge
        lib.box(0.08, 0.08, 0.88, "gold", parent=nic, x=-0.94, y=0.16, z=0.0),
    ]
    lib.join_objects(nic_objs, "nic_mesh", parent=nic)

    # 2. Kernel (OS socket buffers & TCP/IP ring)
    kernel = lib.part("kernel", sx, 0.78, sz)
    kern_objs = [
        lib.box(1.86, 0.58, 1.50, "violet", parent=kernel, bevel=0.06, segments=2),
        # Front recessed socket-buffer bay
        lib.box(1.56, 0.32, 0.06, "plastic_dark", parent=kernel, y=0.13, z=0.74, bevel=0.015, segments=1),
        # 4 glowing buffer slots inside front bay (representing socket ring buffers)
        *[
            lib.box(0.26, 0.18, 0.04, "inkSoft", parent=kernel, x=-0.48 + i * 0.32, y=0.20, z=0.765, bevel=0.01, segments=1)
            for i in range(4)
        ],
        # Top silicon kernel core block
        lib.box(0.76, 0.07, 0.66, "silicon", parent=kernel, y=0.56, bevel=0.015, segments=1),
    ]
    lib.join_objects(kern_objs, "kernel_mesh", parent=kernel)

    # 3. App (Go process container with 3 animated goroutine nodes)
    app = lib.part("app", sx, 1.52, sz)
    app_objs = [
        lib.box(1.86, 0.82, 1.50, "ink", parent=app, bevel=0.08, segments=2),
        # Top brushed metal lid rim
        lib.box(1.70, 0.05, 1.34, "alu", parent=app, y=0.80, bevel=0.015, segments=1),
        # Front display window recess for the 3 goroutine workers
        lib.box(1.54, 0.44, 0.06, "chip", parent=app, y=0.19, z=0.74, bevel=0.02, segments=1),
    ]
    lib.join_objects(app_objs, "app_mesh", parent=app)

    # 3 individually addressable animated goroutine worker pucks: node:worker0..2
    for i, dx in enumerate((-0.48, 0.0, 0.48)):
        w = lib.node(f"worker{i}", dx, 0.41, 0.78, parent=app)
        w_objs = [
            lib.cyl(0.16, 0.09, "mark", seg=18, bevel=0.02, parent=w, rx=math.pi * 0.5),
            lib.cyl(0.07, 0.11, "white", seg=12, parent=w, rx=math.pi * 0.5),
        ]
        lib.join_objects(w_objs, f"worker_mesh_{i}", parent=w)


def build_db() -> None:
    """Enterprise database storage cylinder + NVMe drive bay base."""
    db = lib.part("db", 8.25, 0.14, -1.25)
    objs = [
        # Storage array pedestal with 4 hot-swap NVMe sleds
        lib.box(1.52, 0.34, 1.52, "plastic_dark", parent=db, bevel=0.05, segments=2),
        *[
            lib.box(0.28, 0.18, 0.05, "alu", parent=db, x=-0.46 + i * 0.31, y=0.08, z=0.75, bevel=0.01, segments=1)
            for i in range(4)
        ],
        *[
            lib.box(0.06, 0.035, 0.02, "led_green", parent=db, x=-0.46 + i * 0.31, y=0.22, z=0.78)
            for i in range(4)
        ],
        # Iconic 3-platter emerald database cylinder on top
        lib.cyl(0.64, 1.10, "steel", seg=28, parent=db, y=0.34),
    ]
    for i in range(3):
        py = 0.36 + i * 0.38
        objs.append(lib.cyl(0.72, 0.30, "court", seg=32, bevel=0.035, parent=db, y=py))
        # Glowing mint ring accent
        objs.append(lib.ring(0.735, 0.69, 0.04, "mint", seg=32, parent=db, y=py + 0.13))
    # Top chrome spindle cap
    objs.append(lib.cyl(0.22, 0.06, "alu", seg=20, bevel=0.015, parent=db, y=1.42))

    lib.join_objects(objs, "db_mesh", parent=db)


def build_cables_and_flows() -> None:
    """Create physical cable runs and live flow polylines across the whole request path."""
    # 1. Wi-Fi wireless arc from Phone (-7.6, 1.35, 1.55) to Home Router (-5.4, 0.62, 0.85)
    wifi_pts = [
        (-7.35, 1.28, 1.48),
        (-6.80, 1.46, 1.28),
        (-6.10, 1.28, 1.06),
        (-5.55, 0.72, 0.82),
    ]
    lib.flow("wifi", 0, wifi_pts)

    # 2. DNS lookup branch: Router -> ISP -> DNS server
    dns_pts_xz = [
        (-4.92, 0.62),
        (-3.65, 0.62),
        (-3.40, 0.36),
        (-3.40, -2.02),
    ]
    lib.trace_and_flow("dns", 0, dns_pts_xz, y=0.015, flow_lift=0.05, width=0.052, thickness=0.018, material="copper")

    # 3. Subsea optical trunk (2 parallel lanes): Router -> ISP -> Subsea Cable -> Edge -> LB
    for lane, dz in enumerate((-0.09, 0.09)):
        pts = [
            (-4.92, 0.10, 0.60 + dz),
            (-3.40, 0.10, 0.60 + dz),
            (-2.15, 0.16, 0.60 + dz),
            (1.65, 0.16, 0.60 + dz),
            (2.50, 0.22, 0.60 + dz),
            (3.52, 0.22, 0.60 + dz),
        ]
        lib.flow("subsea", lane, pts)
    # Physical land-side copper/fiber conduit between Router and ISP
    lib.trace("subsea", 0, [(-4.92, 0.015, 0.60), (-3.38, 0.015, 0.60)], width=0.09, thickness=0.025, material="plastic_dark")
    # Datacenter entry fiber conduit from sea landing to Edge & LB
    lib.trace("subsea", 1, [(1.68, 0.145, 0.60), (3.55, 0.145, 0.60)], width=0.09, thickness=0.025, material="copper")

    # 4. Datacenter internal flow: LB -> NIC -> Kernel -> App -> DB
    dc_pts = [
        (4.65, 0.56, 0.60),
        (5.16, 0.42, 0.60),
        (6.10, 0.42, 1.38),
        (6.10, 1.06, 1.38),
        (6.10, 1.92, 1.38),
        (6.95, 1.92, 0.45),
        (7.72, 1.32, -0.78),
        (8.25, 1.20, -1.25),
    ]
    lib.flow("dc", 0, dc_pts)
    # Floor fiber conduit from active server rear to DB pedestal
    lib.trace("dc", 0, [(6.95, 0.145, 0.40), (7.65, 0.145, -0.35), (8.25, 0.145, -0.52)], width=0.07, thickness=0.02, material="copper")


def main() -> None:
    lib.reset()
    build_phone()
    build_router()
    build_dns()
    build_isp_and_sea()
    build_datacenter_base()
    build_edge()
    build_lb()
    build_server_layers()
    build_db()
    build_cables_and_flows()

    out = lib.export_glb(lib.OUT_DIR / "request-journey.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
