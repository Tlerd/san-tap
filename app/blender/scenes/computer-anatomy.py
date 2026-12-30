"""ATX motherboard scene for `computer-anatomy`.

Generates app/blender/out/computer-anatomy.glb with:
- Pickable parts: cpu, core, l1, l2, l3, ram, ssd, nic, gpu, power
- Animated nodes: node:lid, node:inner, node:core0..3, node:fan0, node:fan1
- Copper traces & flow polylines: mem, pcie-gpu, pcie-ssd, net, power
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def build_pcb() -> None:
    pcb_objs = []
    # Main ATX board slab: top at y=0, bottom at y=-0.26
    pcb_objs.append(lib.box(12.4, 0.26, 8.8, "pcb", y=-0.26, bevel=0.08, segments=2, name="pcb_slab"))
    # Subtle copper ground plane edge rim
    pcb_objs.append(lib.box(12.44, 0.04, 8.84, "pcb_dark", y=-0.15, bevel=0.01, segments=1, name="pcb_core"))

    # 9 ATX mounting holes (gold pad rings + dark through-hole)
    mounts = [
        (-5.85, -4.05), (0.0, -4.05), (5.85, -4.05),
        (-5.85, 0.0), (0.4, 0.1), (5.85, 0.0),
        (-5.85, 4.05), (0.0, 4.05), (5.85, 4.05),
    ]
    for i, (mx, mz) in enumerate(mounts):
        pcb_objs.append(lib.ring(0.22, 0.10, 0.014, "gold", seg=20, x=mx, y=0.0, z=mz, name=f"mount_pad_{i}"))
        pcb_objs.append(lib.cyl(0.10, 0.28, "plastic_dark", seg=16, x=mx, y=-0.27, z=mz, name=f"mount_hole_{i}"))

    # Silkscreen zone outlines (thin white strips flush on PCB)
    def silk_rect(cx: float, cz: float, w: float, d: float, t: float = 0.025) -> None:
        h = 0.005
        pcb_objs.append(lib.box(w, h, t, "silk", x=cx, y=0.0, z=cz - d * 0.5))
        pcb_objs.append(lib.box(w, h, t, "silk", x=cx, y=0.0, z=cz + d * 0.5))
        pcb_objs.append(lib.box(t, h, d, "silk", x=cx - w * 0.5, y=0.0, z=cz))
        pcb_objs.append(lib.box(t, h, d, "silk", x=cx + w * 0.5, y=0.0, z=cz))

    silk_rect(-1.7, -0.7, 3.55, 3.55)   # CPU keep-out
    silk_rect(2.15, -0.7, 2.32, 3.75)   # DIMM bank
    silk_rect(-1.7, 3.1, 3.85, 1.32)    # M.2 bay
    silk_rect(3.1, 2.75, 4.95, 1.85)    # PCIe GPU zone
    silk_rect(4.4, -0.1, 1.55, 1.55)    # Chipset zone

    # CMOS coin battery (CR2032) in lower-left corner, clear of open lid & SSD
    bx, bz = -4.75, 2.95
    pcb_objs.append(lib.cyl(0.46, 0.14, "plastic", seg=24, bevel=0.02, x=bx, y=0.0, z=bz))
    pcb_objs.append(lib.cyl(0.38, 0.10, "chrome", seg=24, bevel=0.015, x=bx, y=0.10, z=bz))
    pcb_objs.append(lib.box(0.20, 0.16, 0.12, "steel", x=bx + 0.42, y=0.0, z=bz, bevel=0.01, segments=1))

    # Chipset (PCH) with finned aluminium heatsink at (4.4, 0, -0.1)
    cx, cz = 4.4, -0.1
    pcb_objs.append(lib.box(1.36, 0.14, 1.36, "alu_dark", x=cx, y=0.0, z=cz, bevel=0.03, segments=1))
    pcb_objs.append(lib.box(1.26, 0.08, 1.26, "court", x=cx, y=0.14, z=cz, bevel=0.02, segments=1))
    for i in range(6):
        fx = cx + (i - 2.5) * 0.21
        pcb_objs.append(lib.box(0.08, 0.16, 1.24, "alu", x=fx, y=0.22, z=cz, bevel=0.012, segments=1))

    # Rear I/O shield along right edge (around NIC and stacked USB/audio ports)
    pcb_objs.append(lib.box(0.10, 1.12, 4.3, "steel", x=6.08, y=0.0, z=-2.15, bevel=0.015, segments=1))
    # Stacked USB-A port block below NIC
    pcb_objs.append(lib.box(0.72, 0.72, 0.68, "alu", x=5.66, y=0.0, z=-0.95, bevel=0.025, segments=1))
    for ky in (0.18, 0.46):
        pcb_objs.append(lib.box(0.08, 0.14, 0.46, "ink", x=6.01, y=ky, z=-0.95))
    # Audio jack stack
    pcb_objs.append(lib.box(0.60, 0.64, 0.42, "plastic", x=5.72, y=0.0, z=-0.25, bevel=0.02, segments=1))
    for kz, col in ((-0.36, "leaf"), (-0.25, "red"), (-0.14, "cap_blue")):
        pcb_objs.append(lib.cyl(0.06, 0.08, col, seg=14, x=6.02, y=0.32, z=kz, rz=math.pi * 0.5))

    # Decorative solid electrolytic capacitors & headers around chipset / audio / PCIe
    cap_spots = [
        (3.45, -1.65), (3.45, -1.25), (3.45, -0.85),
        (5.45, 0.75), (5.45, 1.10),
        (-3.95, 2.30), (-3.95, 2.75), (-3.95, 3.20), (-3.95, 3.65),
        (0.55, -2.85), (0.95, -2.85),
    ]
    for sx, sz in cap_spots:
        pcb_objs.append(lib.cyl(0.11, 0.24, "alu", seg=14, bevel=0.015, x=sx, y=0.0, z=sz))
        pcb_objs.append(lib.cyl(0.112, 0.05, "cap_blue", seg=14, x=sx, y=0.195, z=sz))

    # Front-panel / SATA headers near bottom-left
    pcb_objs.append(lib.box(1.15, 0.22, 0.34, "plastic", x=-5.15, y=0.0, z=3.92, bevel=0.02, segments=1))
    for i in range(6):
        pcb_objs.append(lib.box(0.04, 0.14, 0.04, "gold", x=-5.55 + i * 0.16, y=0.18, z=3.86))
        pcb_objs.append(lib.box(0.04, 0.14, 0.04, "gold", x=-5.55 + i * 0.16, y=0.18, z=3.98))

    lib.join_objects(pcb_objs, "motherboard_pcb")


def build_cpu() -> None:
    cpu = lib.part("cpu", -1.7, 0.0, -0.7)

    # Socket base, metallic retention frame (ILM), latch lever & green LGA package substrate
    sock_objs = [
        lib.box(3.38, 0.14, 3.38, "plastic", parent=cpu, bevel=0.04, segments=1),
        # Outer metallic retention frame (4 rails leaving inner cavity for package)
        lib.box(3.26, 0.08, 0.24, "steel", parent=cpu, y=0.14, z=-1.52, bevel=0.015, segments=1),
        lib.box(3.26, 0.08, 0.24, "steel", parent=cpu, y=0.14, z=1.52, bevel=0.015, segments=1),
        lib.box(0.24, 0.08, 2.86, "steel", parent=cpu, x=-1.52, y=0.14, bevel=0.015, segments=1),
        lib.box(0.24, 0.08, 2.86, "steel", parent=cpu, x=1.52, y=0.14, bevel=0.015, segments=1),
        # Retention latch lever along the right side
        lib.cyl(0.045, 2.75, "chrome", seg=12, parent=cpu, x=1.74, y=0.14, z=-0.05, rx=math.pi * 0.5),
        lib.box(0.24, 0.09, 0.22, "steel", parent=cpu, x=1.70, y=0.10, z=-1.45, bevel=0.02, segments=1),
        lib.box(0.20, 0.08, 0.28, "chrome", parent=cpu, x=1.72, y=0.10, z=1.35, bevel=0.02, segments=1),
        # CPU package substrate
        lib.box(2.86, 0.11, 2.86, "pcb_dark", parent=cpu, y=0.14, bevel=0.03, segments=1),
        # Inner silicon carrier bed
        lib.box(2.66, 0.03, 2.66, "silicon", parent=cpu, y=0.24, bevel=0.01, segments=1),
        # Pin-1 gold corner triangle indicator
        lib.box(0.18, 0.02, 0.18, "gold", parent=cpu, x=-1.26, y=0.245, z=1.26, ry=math.pi * 0.25),
    ]
    # Tiny SMD decoupling caps along substrate edge
    for i in range(8):
        px = -1.05 + i * 0.30
        sock_objs.append(lib.box(0.12, 0.04, 0.06, "gold", parent=cpu, x=px, y=0.245, z=-1.33))
        sock_objs.append(lib.box(0.12, 0.04, 0.06, "gold", parent=cpu, x=px, y=0.245, z=1.33))
    lib.join_objects(sock_objs, "cpu_socket", parent=cpu)

    # Exposed die inside CPU (`node:inner`), visible when lid opens
    inner = lib.node("inner", 0.0, 0.26, 0.0, parent=cpu)

    # Order puts front-left core (index 2 in original layout) FIRST so its empty gets exact
    # names `part:core`, `part:l1`, `part:l2` for default label/focus positioning, while all
    # 4 cores are individually pickable and addressable as `node:core0`..`node:core3`.
    core_slots = [
        (2, -0.68, 0.78),   # front-left -> exact `part:core`, `part:l1`, `part:l2`
        (0, -0.68, -0.78),  # back-left
        (1, 0.68, -0.78),   # back-right
        (3, 0.68, 0.78),    # front-right
    ]
    for slot_idx, cx, cz in core_slots:
        core_part = lib.part("core", cx, 0.0, cz, parent=inner)
        lib.box(1.22, 0.045, 0.94, "base2", parent=core_part, bevel=0.015, segments=1, name=f"core_tile_{slot_idx}")

        # Execution unit (color changes with active core count in JS via `node:core<slot_idx>`)
        unit = lib.node(f"core{slot_idx}", -0.28, 0.045, 0.0, parent=core_part)
        lib.box(0.56, 0.18, 0.78, "ink", parent=unit, bevel=0.035, segments=2, name=f"core_die_{slot_idx}")

        # L1 cache (warm gold/mark)
        l1 = lib.part("l1", 0.16, 0.045, 0.0, parent=core_part)
        lib.box(0.20, 0.15, 0.78, "mark", parent=l1, bevel=0.02, segments=1, name=f"l1_die_{slot_idx}")

        # L2 cache (violet)
        l2 = lib.part("l2", 0.43, 0.045, 0.0, parent=core_part)
        lib.box(0.26, 0.115, 0.78, "violet", parent=l2, bevel=0.02, segments=1, name=f"l2_die_{slot_idx}")

    # Shared L3 cache strip across the middle of the die
    l3 = lib.part("l3", 0.0, 0.0, 0.0, parent=inner)
    l3_objs = [
        lib.box(2.54, 0.13, 0.48, "court", parent=l3, bevel=0.03, segments=2),
        # Fine bank divider ribs on L3
        lib.box(0.04, 0.03, 0.44, "mint", parent=l3, x=-0.62, y=0.125),
        lib.box(0.04, 0.03, 0.44, "mint", parent=l3, x=0.0, y=0.125),
        lib.box(0.04, 0.03, 0.44, "mint", parent=l3, x=0.62, y=0.125),
    ]
    lib.join_objects(l3_objs, "l3_cache", parent=l3)

    # Removable Integrated Heat Spreader (IHS): `node:lid`
    lid = lib.node("lid", 0.0, 0.26, 0.0, parent=cpu)
    lid_objs = [
        # Lower flange lip
        lib.box(2.56, 0.07, 2.56, "alu_dark", parent=lid, y=0.0, bevel=0.025, segments=1),
        # Main stepped nickel-plated copper IHS cap
        lib.box(2.26, 0.20, 2.26, "alu", parent=lid, y=0.06, bevel=0.07, segments=2),
        # Subtle side clamp ears on IHS
        lib.box(2.64, 0.06, 0.68, "alu_dark", parent=lid, y=0.01, bevel=0.015, segments=1),
        # Pin-1 alignment dot on IHS corner
        lib.box(0.14, 0.012, 0.14, "gold", parent=lid, x=-0.92, y=0.258, z=0.92, ry=math.pi * 0.25),
    ]
    lib.join_objects(lid_objs, "cpu_ihs", parent=lid)


def build_ram() -> None:
    ram = lib.part("ram", 2.15, 0.0, -0.7)
    objs = []
    for i in range(4):
        sx = (i - 1.5) * 0.54
        # DIMM slot plastic housing
        objs.append(lib.box(0.28, 0.18, 3.56, "plastic", parent=ram, x=sx, bevel=0.02, segments=1))
        # Top & bottom white/silver DIMM retention latches
        objs.append(lib.box(0.26, 0.30, 0.14, "base", parent=ram, x=sx, y=0.04, z=-1.80, bevel=0.02, segments=1))
        objs.append(lib.box(0.26, 0.30, 0.14, "base", parent=ram, x=sx, y=0.04, z=1.80, bevel=0.02, segments=1))
        # Gold edge contact strip seated in slot
        objs.append(lib.box(0.08, 0.12, 3.16, "gold", parent=ram, x=sx, y=0.14, bevel=0.008, segments=1))
        # Dark DIMM PCB core
        objs.append(lib.box(0.06, 1.06, 3.24, "pcb_dark", parent=ram, x=sx, y=0.18, bevel=0.01, segments=1))
        # Sculpted violet-metallic heat spreader plates on both sides + top fin bar
        objs.append(lib.box(0.13, 0.94, 3.20, "ram_spreader", parent=ram, x=sx, y=0.28, bevel=0.025, segments=1))
        objs.append(lib.box(0.16, 0.14, 3.22, "violet", parent=ram, x=sx, y=1.14, bevel=0.03, segments=1))
        # Decorative fin notches along spreader top
        for k in range(5):
            objs.append(lib.box(0.17, 0.05, 0.36, "alu", parent=ram, x=sx, y=1.24, z=(k - 2) * 0.58, bevel=0.01, segments=1))
        # Visible DRAM IC bumps along the side
        for k in range(6):
            objs.append(lib.box(0.04, 0.42, 0.36, "chip", parent=ram, x=sx + 0.068, y=0.46, z=(k - 2.5) * 0.48, bevel=0.01, segments=1))

    lib.join_objects(objs, "ram_dimms", parent=ram)


def build_ssd() -> None:
    ssd = lib.part("ssd", -1.7, 0.0, 3.1)
    objs = [
        # M.2 Key-M connector socket on left end
        lib.box(0.32, 0.24, 1.18, "plastic", parent=ssd, x=-1.68, bevel=0.025, segments=1),
        # Gold contact fingers entering M.2 socket
        lib.box(0.18, 0.03, 0.92, "gold", parent=ssd, x=-1.46, y=0.125),
        # M.2 2280 dark PCB
        lib.box(3.26, 0.08, 1.02, "chip", parent=ssd, x=0.04, y=0.10, bevel=0.018, segments=1),
        # Silver NVMe controller IC
        lib.box(0.56, 0.11, 0.56, "alu", parent=ssd, x=-0.92, y=0.18, bevel=0.02, segments=1),
        # Small DRAM cache chip
        lib.box(0.36, 0.09, 0.44, "plastic_dark", parent=ssd, x=-0.34, y=0.18, bevel=0.015, segments=1),
        # Two NAND flash packages
        lib.box(0.76, 0.11, 0.78, "plastic_dark", parent=ssd, x=0.32, y=0.18, bevel=0.025, segments=1),
        lib.box(0.76, 0.11, 0.78, "plastic_dark", parent=ssd, x=1.18, y=0.18, bevel=0.025, segments=1),
        # Subtle copper stripe accent on NAND
        lib.box(0.66, 0.015, 0.08, "copper", parent=ssd, x=0.32, y=0.29, z=0.24),
        lib.box(0.66, 0.015, 0.08, "copper", parent=ssd, x=1.18, y=0.29, z=0.24),
        # Mounting standoff + Phillips screw at right end
        lib.cyl(0.16, 0.11, "alu_dark", seg=16, parent=ssd, x=1.68, y=0.0),
        lib.cyl(0.14, 0.06, "chrome", seg=16, bevel=0.015, parent=ssd, x=1.68, y=0.18),
        lib.box(0.15, 0.02, 0.03, "plastic_dark", parent=ssd, x=1.68, y=0.232),
        lib.box(0.03, 0.02, 0.15, "plastic_dark", parent=ssd, x=1.68, y=0.232),
    ]
    # Tiny SMD caps near controller
    for i in range(4):
        objs.append(lib.box(0.08, 0.04, 0.05, "gold", parent=ssd, x=-1.18 + i * 0.16, y=0.18, z=-0.38))
    lib.join_objects(objs, "nvme_ssd", parent=ssd)


def build_gpu() -> None:
    gpu = lib.part("gpu", 3.1, 0.0, 2.75)

    # Reinforced PCIe x16 slot + GPU shroud + backplate edge + copper heatpipes + PCIe bracket
    body_objs = [
        # Metal-armored PCIe x16 slot underneath
        lib.box(3.85, 0.22, 0.36, "steel", parent=gpu, x=-0.35, y=0.0, z=0.0, bevel=0.02, segments=1),
        lib.box(3.74, 0.08, 0.18, "plastic_dark", parent=gpu, x=-0.35, y=0.16, z=0.0),
        # PCIe retention latch clip on left end
        lib.box(0.24, 0.26, 0.42, "base", parent=gpu, x=-2.32, y=0.0, z=0.0, bevel=0.02, segments=1),
        # GPU PCB + backplate edge
        lib.box(4.74, 0.10, 1.66, "plastic_dark", parent=gpu, y=0.18, bevel=0.02, segments=1),
        # Finned heatsink core inside shroud
        lib.box(4.56, 0.56, 1.54, "alu_dark", parent=gpu, y=0.28, bevel=0.03, segments=1),
        # Main sculpted GPU shroud
        lib.box(4.78, 0.72, 1.74, "steel", parent=gpu, y=0.28, bevel=0.10, segments=2),
        # Top accent trim strips along shroud edges
        lib.box(4.52, 0.05, 0.14, "ink", parent=gpu, y=0.98, z=-0.76, bevel=0.015, segments=1),
        lib.box(4.52, 0.05, 0.14, "ink", parent=gpu, y=0.98, z=0.76, bevel=0.015, segments=1),
        # Copper heatpipe loops peeking out along the front side of the heatsink
        lib.cyl(0.055, 3.6, "copper", seg=12, parent=gpu, x=-0.1, y=0.56, z=-0.89, rz=math.pi * 0.5),
        lib.cyl(0.055, 3.2, "copper", seg=12, parent=gpu, x=-0.1, y=0.40, z=-0.89, rz=math.pi * 0.5),
        # PCIe metallic mounting bracket at right board edge
        lib.box(0.12, 1.06, 1.84, "chrome", parent=gpu, x=2.45, y=0.02, bevel=0.02, segments=1),
        # Bracket top lip
        lib.box(0.32, 0.06, 1.84, "chrome", parent=gpu, x=2.55, y=1.04, bevel=0.01, segments=1),
        # 8-pin GPU auxiliary power header on front-left corner
        lib.box(0.46, 0.24, 0.28, "plastic_dark", parent=gpu, x=-1.75, y=0.96, z=-0.62, bevel=0.02, segments=1),
    ]
    # Recessed fan wells (dark wells + outer shroud rings) for both fans
    for fx in (-1.18, 1.18):
        body_objs.append(lib.cyl(0.68, 0.08, "plastic_dark", seg=28, parent=gpu, x=fx, y=0.95))
        body_objs.append(lib.ring(0.74, 0.65, 0.09, "base2", seg=28, parent=gpu, x=fx, y=0.96))

    lib.join_objects(body_objs, "gpu_shroud", parent=gpu)

    # Two spinning multi-blade axial fans: `node:fan0` and `node:fan1`
    for idx, fx in enumerate((-1.18, 1.18)):
        fan = lib.node(f"fan{idx}", fx, 1.01, 0.0, parent=gpu)
        f_objs = [
            lib.cyl(0.20, 0.09, "plastic", seg=20, bevel=0.02, parent=fan, y=0.0),
            lib.cyl(0.11, 0.02, "alu", seg=18, parent=fan, y=0.082),
        ]
        blades = 7
        for b in range(blades):
            ang = (2.0 * math.pi * b) / blades
            bx = math.cos(ang) * 0.37
            bz = math.sin(ang) * 0.37
            # Slight pitch tilt (rx) so blades catch light when spinning
            f_objs.append(
                lib.box(
                    0.46,
                    0.032,
                    0.15,
                    "base2",
                    parent=fan,
                    x=bx,
                    y=0.025,
                    z=bz,
                    rx=0.28,
                    ry=-ang,
                    bevel=0.008,
                    segments=1,
                )
            )
        lib.join_objects(f_objs, f"gpu_fan_{idx}", parent=fan)


def build_nic() -> None:
    nic = lib.part("nic", 4.7, 0.0, -2.6)
    objs = [
        # NIC zone sub-frame / EMI shield pad
        lib.box(1.92, 0.05, 1.92, "pcb_dark", parent=nic, y=0.0, bevel=0.015, segments=1),
        # Dual shielded RJ45 Ethernet cage facing right board edge (+X)
        lib.box(0.92, 0.72, 1.24, "alu", parent=nic, x=0.42, y=0.04, z=-0.05, bevel=0.035, segments=1),
        # Two dark RJ45 port openings facing +X
        lib.box(0.10, 0.42, 0.46, "plastic_dark", parent=nic, x=0.86, y=0.18, z=-0.34),
        lib.box(0.10, 0.42, 0.46, "plastic_dark", parent=nic, x=0.86, y=0.18, z=0.24),
        # Gold contact strips inside the open top RJ45 port
        lib.box(0.06, 0.05, 0.32, "gold", parent=nic, x=0.85, y=0.52, z=-0.34),
        # Link/activity LEDs above RJ45 ports
        lib.box(0.04, 0.07, 0.10, "led_green", parent=nic, x=0.88, y=0.63, z=0.08),
        lib.box(0.04, 0.07, 0.10, "mark", parent=nic, x=0.88, y=0.63, z=0.38),
        # Plugged-in Ethernet RJ45 connector boot (warm mark yellow) + short cable tail
        lib.box(0.42, 0.32, 0.36, "mark", parent=nic, x=1.02, y=0.22, z=0.24, bevel=0.04, segments=1),
        lib.cyl(0.085, 0.65, "plastic_grey", seg=14, parent=nic, x=1.48, y=0.34, z=0.24, rz=math.pi * 0.5),
        # Ethernet PHY / MAC controller IC with fine perimeter legs
        lib.box(0.64, 0.11, 0.64, "plastic_dark", parent=nic, x=-0.42, y=0.04, z=0.26, bevel=0.02, segments=1),
        lib.box(0.70, 0.04, 0.52, "gold", parent=nic, x=-0.42, y=0.04, z=0.26),
        lib.box(0.52, 0.04, 0.70, "gold", parent=nic, x=-0.42, y=0.04, z=0.26),
        # Magnetic isolation transformer block
        lib.box(0.52, 0.20, 0.44, "plastic", parent=nic, x=-0.40, y=0.04, z=-0.48, bevel=0.02, segments=1),
        # 25 MHz crystal oscillator silver can
        lib.box(0.24, 0.08, 0.14, "chrome", parent=nic, x=-0.42, y=0.04, z=0.72, bevel=0.015, segments=1),
    ]
    lib.join_objects(objs, "nic_assembly", parent=nic)


def build_power() -> None:
    # Origin at (-4.75, 0, -3.0); contains 8-pin EPS, 24-pin ATX, VRM chokes, MOSFETs, heatsinks, caps.
    # Stays strictly above z = -1.0 in x < -3.4 so the open CPU lid resting spot (x:-5.95..-3.35, z:-0.8..1.8) is clear.
    pwr = lib.part("power", -4.75, 0.0, -3.0)
    objs = []

    # --- 8-pin EPS CPU power connector (top-left corner: world x=-5.35, z=-3.75 -> local x=-0.60, z=-0.75) ---
    eps_x, eps_z = -0.60, -0.75
    objs.append(lib.box(1.04, 0.52, 0.54, "plastic_dark", parent=pwr, x=eps_x, z=eps_z, bevel=0.03, segments=1))
    objs.append(lib.box(0.20, 0.56, 0.10, "plastic", parent=pwr, x=eps_x, z=eps_z - 0.28, bevel=0.01, segments=1))
    for ix in range(4):
        for iz in range(2):
            px = eps_x + (ix - 1.5) * 0.21
            pz = eps_z + (iz - 0.5) * 0.21
            objs.append(lib.box(0.13, 0.08, 0.13, "plastic", parent=pwr, x=px, y=0.47, z=pz))
            objs.append(lib.box(0.05, 0.12, 0.05, "gold", parent=pwr, x=px, y=0.44, z=pz))

    # --- 24-pin ATX main power connector (left edge: world x=-5.55, z=-2.10 -> local x=-0.80, z=0.90) ---
    atx_x, atx_z = -0.80, 0.90
    objs.append(lib.box(0.54, 0.56, 1.92, "plastic_dark", parent=pwr, x=atx_x, z=atx_z, bevel=0.03, segments=1))
    objs.append(lib.box(0.10, 0.60, 0.28, "plastic", parent=pwr, x=atx_x - 0.28, z=atx_z, bevel=0.01, segments=1))
    for iz in range(12):
        for ix in range(2):
            px = atx_x + (ix - 0.5) * 0.18
            pz = atx_z + (iz - 5.5) * 0.145
            objs.append(lib.box(0.04, 0.10, 0.04, "gold", parent=pwr, x=px, y=0.50, z=pz))

    # --- Side VRM bank (left of CPU: local x=0.25..1.15, z=0.05..1.75 -> world x=-4.50..-3.60, z=-2.95..-1.25) ---
    # Aluminium finned heatsink
    objs.append(lib.box(0.50, 0.44, 1.72, "alu_dark", parent=pwr, x=0.35, z=0.90, bevel=0.03, segments=1))
    for i in range(6):
        objs.append(lib.box(0.52, 0.24, 0.14, "alu", parent=pwr, x=0.35, y=0.42, z=0.20 + i * 0.28, bevel=0.015, segments=1))
    # 4 ferrite VRM chokes + MOSFETs beside side heatsink
    for i in range(4):
        cz = 0.26 + i * 0.42
        objs.append(lib.box(0.32, 0.26, 0.30, "plastic_grey", parent=pwr, x=0.92, z=cz, bevel=0.025, segments=1))
        objs.append(lib.box(0.14, 0.07, 0.24, "plastic_dark", parent=pwr, x=1.20, z=cz, bevel=0.01, segments=1))
        objs.append(lib.cyl(0.11, 0.26, "alu", seg=14, bevel=0.015, parent=pwr, x=-0.12, z=cz))
        objs.append(lib.cyl(0.112, 0.05, "cap_blue", seg=14, parent=pwr, x=-0.12, y=0.215, z=cz))

    # --- Top VRM bank (above CPU: world x=-3.10..-0.30, z=-3.95..-2.50 -> local x=1.65..4.45, z=-0.95..0.50) ---
    # Finned aluminium VRM heatsink
    objs.append(lib.box(2.70, 0.42, 0.50, "alu_dark", parent=pwr, x=3.05, z=-0.45, bevel=0.03, segments=1))
    for i in range(9):
        objs.append(lib.box(0.16, 0.24, 0.52, "alu", parent=pwr, x=1.85 + i * 0.30, y=0.40, z=-0.45, bevel=0.015, segments=1))
    # 6 VRM chokes + MOSFETs + solid capacitors
    for i in range(6):
        cx = 1.95 + i * 0.44
        objs.append(lib.box(0.30, 0.26, 0.32, "plastic_grey", parent=pwr, x=cx, z=0.08, bevel=0.025, segments=1))
        objs.append(lib.box(0.24, 0.07, 0.14, "plastic_dark", parent=pwr, x=cx, z=0.36, bevel=0.01, segments=1))
        objs.append(lib.cyl(0.11, 0.26, "alu", seg=14, bevel=0.015, parent=pwr, x=cx, z=-0.94))
        objs.append(lib.cyl(0.112, 0.05, "cap_blue", seg=14, parent=pwr, x=cx, y=0.215, z=-0.94))

    lib.join_objects(objs, "power_vrm", parent=pwr)


def build_traces_and_flows() -> None:
    """Route realistic 45-degree copper bus traces and matching flow polylines."""
    # 1. `mem`: 8 parallel lanes from CPU right edge (x=-0.05) to the 4 DIMM slots (2 lanes per DIMM)
    #    DIMM slot centers: x = 1.34, 1.88, 2.42, 2.96; z span around -0.7
    dimm_xs = [1.34, 1.88, 2.42, 2.96]
    for lane in range(8):
        z0 = -1.75 + lane * 0.30
        dimm_idx = lane // 2
        tx = dimm_xs[dimm_idx]
        # 45-degree dogleg across the CPU-to-RAM gap, then running along the slot bus
        if lane < 4:
            # Upper 4 lanes bend slightly upward by 45 degrees then enter DIMMs
            bend_x1 = 0.22 + (3 - lane) * 0.08
            bend_dz = -0.18
            pts = [
                (-0.08, z0),
                (bend_x1, z0),
                (bend_x1 + abs(bend_dz), z0 + bend_dz),
                (tx, z0 + bend_dz),
            ]
        else:
            # Lower 4 lanes bend slightly downward by 45 degrees then enter DIMMs
            bend_x1 = 0.22 + (lane - 4) * 0.08
            bend_dz = 0.18
            pts = [
                (-0.08, z0),
                (bend_x1, z0),
                (bend_x1 + abs(bend_dz), z0 + bend_dz),
                (tx, z0 + bend_dz),
            ]
        lib.trace_and_flow("mem", lane, pts, width=0.038, thickness=0.012)

    # 2. `pcie-gpu`: 4 parallel lanes from CPU bottom-right to PCIe x16 slot
    for lane in range(4):
        sx = -0.68 + lane * 0.14
        mid_z = 1.48 - lane * 0.10
        dx1 = mid_z - 0.94
        tx = 0.96 + lane * 0.18
        dz2 = 1.98 - mid_z
        pts = [
            (sx, 0.94),
            (sx + dx1, mid_z),
            (tx - dz2, mid_z),
            (tx, 1.98),
            (tx, 2.55),
        ]
        lib.trace_and_flow("pcie-gpu", lane, pts, width=0.042, thickness=0.012)

    # 3. `pcie-ssd`: 4 parallel lanes from CPU bottom down to M.2 Key-M socket (x=-3.38, z=2.7..3.35)
    #    Stays below z=1.85 when moving left so it stays clear of the open CPU lid.
    for lane in range(4):
        sx = -2.24 + lane * 0.14
        turn_z = 1.95 + lane * 0.14
        target_z = 2.86 + lane * 0.14
        dz = target_z - turn_z
        pts = [
            (sx, 0.94),
            (sx, turn_z),
            (sx - dz, target_z),
            (-3.26, target_z),
        ]
        lib.trace_and_flow("pcie-ssd", lane, pts, width=0.040, thickness=0.012)

    # 4. `net`: 3 parallel lanes from NIC -> Chipset -> routing above RAM -> CPU top-right
    for lane in range(3):
        off = (lane - 1) * 0.11
        pts = [
            (4.32 + off, -1.78),          # From NIC PHY
            (4.32 + off, -0.78),          # Into Chipset
            (3.72, -0.78 + off),          # Exit Chipset left
            (3.52 + off * 0.6, -0.98 + off * 0.4),
            (3.52 + off * 0.6, -2.72 - lane * 0.11),
            (3.32, -2.92 - lane * 0.11),  # 45° turn above RAM bank
            (0.45 + lane * 0.11, -2.92 - lane * 0.11),
            (-0.10, -2.37 - lane * 0.11), # 45° approach into CPU top-right
            (-0.10, -1.96),
        ]
        lib.trace_and_flow("net", lane, pts, width=0.040, thickness=0.012)

    # 5. `power`: high-current copper rails from 24-pin ATX & 8-pin EPS through VRM into CPU
    #    Routed along the visible PCB channels beside the VRM heatsinks & chokes so pulses read clearly.
    power_paths = [
        # 24-pin ATX -> around side VRM -> CPU left
        [(-5.26, -2.55), (-4.92, -2.55), (-4.72, -2.75), (-4.72, -3.12), (-4.42, -3.32), (-3.85, -3.32), (-3.45, -2.92), (-3.45, -1.65), (-3.28, -1.48)],
        [(-5.26, -1.45), (-4.95, -1.45), (-4.68, -1.18), (-3.65, -1.18), (-3.38, -0.92), (-3.28, -0.92)],
        # 8-pin EPS -> along top VRM edge -> CPU top
        [(-4.82, -3.92), (-3.60, -3.92), (-3.35, -3.68), (-3.35, -2.52), (-3.10, -2.35), (-2.35, -2.35)],
        [(-4.82, -3.68), (-3.75, -3.68), (-3.50, -3.43), (-3.50, -2.62), (-3.18, -2.46), (-1.15, -2.46), (-1.02, -2.33)],
    ]
    for idx, pts in enumerate(power_paths):
        lib.trace_and_flow("power", idx, pts, width=0.068, thickness=0.015, flow_lift=0.036)


def main() -> None:
    lib.reset()
    build_pcb()
    build_cpu()
    build_ram()
    build_ssd()
    build_gpu()
    build_nic()
    build_power()
    build_traces_and_flows()
    out = lib.export_glb(lib.OUT_DIR / "computer-anatomy.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
