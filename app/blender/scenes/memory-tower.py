"""Memory hierarchy tower & cache-line bench scene for `memory-tower`.

Generates app/blender/out/memory-tower.glb with:
- `node:tower`: 8 stepped hardware tiers (`part:register`, `part:l1`, `part:l2`,
  `part:l3`, `part:ram`, `part:ssd`, `part:dc`, `part:wan`)
- `node:lines`: RAM cache-line bench with 8 row rails and 2 CPU cache bays
  (`node:cache_bay0`, `node:cache_bay1`)
- Flow polylines:
  - `flow:hop0:0` .. `flow:hop6:0`: clean stepped copper bus down the front center spine
  - `flow:cachebus:0` .. `flow:cachebus:3`: RAM-to-Cache data bus lines
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

H = 0.58
TIER_COUNT = 8


def tier_size(i: int) -> tuple[float, float]:
    return (1.42 + i * 1.04, 1.20 + i * 0.78)


def tier_y(i: int) -> float:
    return (TIER_COUNT - 1 - i) * H


def build_wan(parent) -> None:
    """Tier 7: Intercontinental WAN — subsea fiber ocean plinth + landing stations."""
    w, d = tier_size(7)
    y = tier_y(7)
    p = lib.part("wan", 0.0, y, 0.0, parent=parent)
    water_mat = lib.mat("wan_water", "#C8D9F2", metallic=0.04, roughness=0.26)
    objs = [
        # Main base slab
        lib.box(w, H - 0.06, d, "base", parent=p, bevel=0.07, segments=2),
        # Ocean trench recessed strip around terrace
        lib.box(w - 0.24, 0.05, d - 0.24, water_mat, parent=p, y=H - 0.08, bevel=0.02, segments=1),
        # Inner step plinth supporting DC tier
        lib.box(w - 0.96, 0.06, d - 0.74, "base2", parent=p, y=H - 0.06, bevel=0.02, segments=1),
    ]
    # Armored subsea fiber-optic cable looping along front & right terrace with repeaters
    zf = d * 0.445
    xr = w * 0.455
    objs.append(lib.box(w * 0.88, 0.065, 0.065, "plastic_dark", parent=p, y=H - 0.035, z=zf, bevel=0.02, segments=1))
    objs.append(lib.box(0.065, 0.065, d * 0.86, "plastic_dark", parent=p, x=xr, y=H - 0.035, bevel=0.02, segments=1))
    objs.append(lib.box(0.065, 0.065, d * 0.86, "plastic_dark", parent=p, x=-xr, y=H - 0.035, bevel=0.02, segments=1))
    for rx in (-2.5, -1.1, 1.1, 2.5):
        objs.append(lib.cyl(0.062, 0.34, "copper", seg=12, parent=p, x=rx, y=H - 0.005, z=zf, rz=math.pi * 0.5))
        objs.append(lib.cyl(0.070, 0.055, "gold", seg=12, parent=p, x=rx, y=H - 0.005, z=zf, rz=math.pi * 0.5))
    for rz in (-1.6, 0.0, 1.6):
        objs.append(lib.cyl(0.062, 0.34, "copper", seg=12, parent=p, x=xr, y=H - 0.005, z=rz, rx=math.pi * 0.5))

    # Subtle ocean wave foam crests along the front water strip
    for wx, wz in ((-3.1, zf - 0.14), (-1.75, zf + 0.11), (1.85, zf - 0.13), (3.15, zf + 0.11)):
        objs.append(lib.box(0.42, 0.015, 0.04, "white", parent=p, x=wx, y=H - 0.028, z=wz))

    # Two coastal cable-landing / satellite relay stations on front corners
    for sx in (-w * 0.43, w * 0.43):
        sz = d * 0.42
        objs.append(lib.box(0.46, 0.24, 0.40, "steel", parent=p, x=sx, y=H - 0.04, z=sz, bevel=0.025, segments=1))
        objs.append(lib.cyl(0.026, 0.28, "chrome", seg=10, parent=p, x=sx, y=H + 0.18, z=sz))
        objs.append(lib.cyl(0.12, 0.04, "white", top_r=0.05, seg=14, parent=p, x=sx, y=H + 0.42, z=sz, rx=0.45))
        objs.append(lib.box(0.08, 0.04, 0.04, "mark", parent=p, x=sx, y=H + 0.14, z=sz + 0.195))

    # Center cable landing junction box right where bus arrives
    objs.append(lib.box(0.46, 0.10, 0.30, "alu_dark", parent=p, x=0.0, y=H - 0.03, z=zf - 0.04, bevel=0.02, segments=1))

    lib.join_objects(objs, "tier_wan", parent=p)


def build_dc(parent) -> None:
    """Tier 6: Same-datacenter network — raised floor + ToR switches & patch racks."""
    w, d = tier_size(6)
    y = tier_y(6)
    p = lib.part("dc", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.05, d, "base2", parent=p, bevel=0.06, segments=2),
        lib.box(w + 0.04, 0.06, d + 0.04, "steel", parent=p, y=0.06, bevel=0.015, segments=1),
    ]
    # Top-of-Rack (ToR) 1U network switches flanking the center bus corridor (x=0 clear)
    for ix in (-2.65, -1.15, 1.15, 2.65):
        zf = d * 0.45
        objs.append(lib.box(1.16, 0.22, 0.34, "plastic", parent=p, x=ix, y=H - 0.06, z=zf, bevel=0.02, segments=1))
        objs.append(lib.box(1.08, 0.14, 0.03, "alu", parent=p, x=ix, y=H - 0.02, z=zf + 0.165))
        for k in range(6):
            px = ix + (k - 2.5) * 0.15
            objs.append(lib.box(0.09, 0.07, 0.03, "plastic_dark", parent=p, x=px, y=H + 0.01, z=zf + 0.175))
            led_mat = "led_green" if k % 2 == 0 else "mark"
            objs.append(lib.box(0.04, 0.025, 0.02, led_mat, parent=p, x=px, y=H + 0.095, z=zf + 0.175))
    # Right side rack server front blades
    for iz in (-1.6, 0.0, 1.6):
        objs.append(lib.box(0.36, 0.24, 1.12, "plastic_grey", parent=p, x=w * 0.45, y=H - 0.06, z=iz, bevel=0.02, segments=1))
        for k in range(4):
            pz = iz + (k - 1.5) * 0.24
            objs.append(lib.box(0.03, 0.14, 0.16, "alu_dark", parent=p, x=w * 0.45 + 0.18, y=H - 0.01, z=pz))
            objs.append(lib.box(0.02, 0.03, 0.04, "led_green", parent=p, x=w * 0.45 + 0.19, y=H + 0.13, z=pz))

    lib.join_objects(objs, "tier_dc", parent=p)


def build_ssd(parent) -> None:
    """Tier 5: NVMe SSD deck — dark PCB carrier + M.2 NAND modules."""
    w, d = tier_size(5)
    y = tier_y(5)
    p = lib.part("ssd", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.05, d, "mint", parent=p, bevel=0.06, segments=2),
        lib.box(w - 0.18, 0.05, d - 0.18, "chip", parent=p, y=H - 0.07, bevel=0.02, segments=1),
    ]
    # 4 M.2 NVMe SSD modules symmetrically flanking the center bus corridor
    for ix in (-2.30, -0.95, 0.95, 2.30):
        z_stick = d * 0.44
        objs.append(lib.box(1.12, 0.07, 0.34, "pcb_dark", parent=p, x=ix, y=H - 0.03, z=z_stick, bevel=0.012, segments=1))
        objs.append(lib.box(0.11, 0.08, 0.28, "gold", parent=p, x=ix - 0.54, y=H - 0.03, z=z_stick))
        objs.append(lib.box(0.24, 0.06, 0.24, "alu", parent=p, x=ix - 0.26, y=H + 0.04, z=z_stick, bevel=0.01, segments=1))
        for dx in (0.06, 0.36):
            objs.append(lib.box(0.24, 0.06, 0.26, "plastic_dark", parent=p, x=ix + dx, y=H + 0.04, z=z_stick, bevel=0.01, segments=1))
            objs.append(lib.box(0.18, 0.015, 0.04, "copper", parent=p, x=ix + dx, y=H + 0.10, z=z_stick + 0.07))
        objs.append(lib.cyl(0.045, 0.05, "chrome", seg=10, parent=p, x=ix + 0.54, y=H + 0.02, z=z_stick))

    # Side U.2 SSD drive trays along right edge
    for iz in (-1.2, 0.0, 1.2):
        objs.append(lib.box(0.34, 0.18, 0.86, "alu_dark", parent=p, x=w * 0.44, y=H - 0.04, z=iz, bevel=0.02, segments=1))
        objs.append(lib.box(0.04, 0.12, 0.14, "court", parent=p, x=w * 0.44 + 0.17, y=H - 0.01, z=iz + 0.26))

    lib.join_objects(objs, "tier_ssd", parent=p)


def build_ram(parent) -> None:
    """Tier 4: RAM deck — emerald PCB with DIMM memory sticks & gold contacts."""
    w, d = tier_size(4)
    y = tier_y(4)
    p = lib.part("ram", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.05, d, "court", parent=p, bevel=0.06, segments=2),
        lib.box(w - 0.16, 0.04, d - 0.16, "pcb", parent=p, y=H - 0.06, bevel=0.015, segments=1),
    ]
    # Twin long DIMM banks flanking the center bus corridor
    for ix in (-1.40, 1.40):
        zf = d * 0.44
        objs.append(lib.box(1.96, 0.10, 0.18, "plastic", parent=p, x=ix, y=H - 0.04, z=zf, bevel=0.015, segments=1))
        objs.append(lib.box(1.78, 0.06, 0.06, "gold", parent=p, x=ix, y=H + 0.04, z=zf))
        objs.append(lib.box(1.86, 0.26, 0.09, "ram_spreader", parent=p, x=ix, y=H + 0.07, z=zf, bevel=0.015, segments=1))
        objs.append(lib.box(1.88, 0.05, 0.11, "violet", parent=p, x=ix, y=H + 0.30, z=zf, bevel=0.01, segments=1))
        objs.append(lib.box(0.08, 0.18, 0.14, "base", parent=p, x=ix - 1.00, y=H - 0.02, z=zf))
        objs.append(lib.box(0.08, 0.18, 0.14, "base", parent=p, x=ix + 1.00, y=H - 0.02, z=zf))

    # DRAM IC chips along right edge
    for iz in (-1.1, -0.36, 0.36, 1.1):
        objs.append(lib.box(0.28, 0.10, 0.48, "plastic_dark", parent=p, x=w * 0.44, y=H - 0.03, z=iz, bevel=0.015, segments=1))
        objs.append(lib.box(0.32, 0.02, 0.42, "gold", parent=p, x=w * 0.44, y=H - 0.025, z=iz))

    lib.join_objects(objs, "tier_ram", parent=p)


def build_l3(parent) -> None:
    """Tier 3: Shared L3 Cache — segmented silicon SRAM banks with clean copper ring bus."""
    w, d = tier_size(3)
    y = tier_y(3)
    p = lib.part("l3", 0.0, y, 0.0, parent=parent)
    rw = w - 0.28
    rd = d - 0.28
    objs = [
        lib.box(w, H - 0.05, d, "inkSoft", parent=p, bevel=0.06, segments=2),
        lib.box(w - 0.18, 0.05, d - 0.18, "silicon", parent=p, y=H - 0.06, bevel=0.015, segments=1),
        # Flush copper ring-bus frame (no corner overhang)
        lib.box(rw, 0.035, 0.065, "copper", parent=p, y=H - 0.02, z=rd * 0.5),
        lib.box(rw, 0.035, 0.065, "copper", parent=p, y=H - 0.02, z=-rd * 0.5),
        lib.box(0.065, 0.035, rd, "copper", parent=p, x=rw * 0.5, y=H - 0.02),
        lib.box(0.065, 0.035, rd, "copper", parent=p, x=-rw * 0.5, y=H - 0.02),
    ]
    # 4 shared SRAM bank dies flanking center bus corridor
    for ix in (-1.52, -0.68, 0.68, 1.52):
        objs.append(lib.box(0.68, 0.11, 0.28, "court", parent=p, x=ix, y=H - 0.02, z=d * 0.41, bevel=0.018, segments=1))
        objs.append(lib.box(0.52, 0.02, 0.12, "mint", parent=p, x=ix, y=H + 0.085, z=d * 0.41))
    for iz in (-0.85, 0.0, 0.85):
        objs.append(lib.box(0.28, 0.11, 0.60, "court", parent=p, x=w * 0.42, y=H - 0.02, z=iz, bevel=0.018, segments=1))

    lib.join_objects(objs, "tier_l3", parent=p)


def build_l2(parent) -> None:
    """Tier 2: L2 Cache — violet silicon SRAM array with gold micro-bond pads."""
    w, d = tier_size(2)
    y = tier_y(2)
    p = lib.part("l2", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.05, d, "violet", parent=p, bevel=0.06, segments=2),
        lib.box(w - 0.16, 0.05, d - 0.16, "silicon", parent=p, y=H - 0.06, bevel=0.015, segments=1),
    ]
    # Twin L2 SRAM sub-arrays flanking center bus corridor
    for ix in (-0.88, 0.88):
        objs.append(lib.box(1.12, 0.11, 0.26, "ram_spreader", parent=p, x=ix, y=H - 0.02, z=d * 0.41, bevel=0.018, segments=1))
        objs.append(lib.box(0.92, 0.02, 0.08, "gold", parent=p, x=ix, y=H + 0.085, z=d * 0.41))
    # Gold contact pins along front base rim (skipping center bus slot)
    for k in range(10):
        px = (k - 4.5) * 0.30
        if abs(px) < 0.22:
            continue
        objs.append(lib.box(0.08, 0.06, 0.05, "gold", parent=p, x=px, y=0.04, z=d * 0.50))

    lib.join_objects(objs, "tier_l2", parent=p)


def build_l1(parent) -> None:
    """Tier 1: L1 Cache — split L1i / L1d ultra-fast silicon block with gold trim."""
    w, d = tier_size(1)
    y = tier_y(1)
    p = lib.part("l1", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.05, d, "ink", parent=p, bevel=0.06, segments=2),
        lib.box(w + 0.04, 0.05, d + 0.04, "alu", parent=p, y=0.05, bevel=0.012, segments=1),
        # Twin L1i / L1d gold-trimmed SRAM strips cleanly flanking x=0
        lib.box(0.76, 0.10, 0.24, "mark", parent=p, x=-0.62, y=H - 0.03, z=d * 0.40, bevel=0.02, segments=1),
        lib.box(0.76, 0.10, 0.24, "mark", parent=p, x=0.62, y=H - 0.03, z=d * 0.40, bevel=0.02, segments=1),
        lib.box(0.22, 0.08, 0.96, "gold", parent=p, x=w * 0.43, y=H - 0.02, z=0.0, bevel=0.015, segments=1),
    ]
    lib.join_objects(objs, "tier_l1", parent=p)


def build_register(parent) -> None:
    """Tier 0: CPU Registers — core silicon pinnacle with 8 golden register cells."""
    w, d = tier_size(0)
    y = tier_y(0)
    p = lib.part("register", 0.0, y, 0.0, parent=parent)
    objs = [
        lib.box(w, H - 0.06, d, "chip", parent=p, bevel=0.06, segments=2),
        lib.box(w - 0.08, 0.07, d - 0.08, "alu", parent=p, y=H - 0.08, bevel=0.02, segments=1),
        lib.box(w - 0.24, 0.04, d - 0.24, "silicon", parent=p, y=H - 0.03, bevel=0.01, segments=1),
    ]
    for ix in range(4):
        for iz in range(2):
            rx = (ix - 1.5) * 0.26
            rz = (iz - 0.5) * 0.34
            objs.append(lib.box(0.20, 0.11, 0.24, "gold", parent=p, x=rx, y=H - 0.01, z=rz, bevel=0.02, segments=1))
            objs.append(lib.box(0.12, 0.03, 0.14, "mark", parent=p, x=rx, y=H + 0.095, z=rz))
    for k in range(6):
        px = (k - 2.5) * 0.22
        if abs(px) < 0.15:
            continue
        objs.append(lib.box(0.06, 0.06, 0.04, "gold", parent=p, x=px, y=0.04, z=d * 0.50))

    lib.join_objects(objs, "tier_register", parent=p)


def build_tower_flows(parent) -> None:
    """Create twin clean stepped copper bus rails & flow polylines down the front center spine."""
    bus_objs = []
    for i in range(TIER_COUNT - 1):
        _, d0 = tier_size(i)
        _, d1 = tier_size(i + 1)
        y0 = tier_y(i) + H * 0.55
        y1 = tier_y(i + 1) + H - 0.01
        z0 = d0 * 0.50 + 0.025
        z1 = d1 * 0.50 + 0.025

        # Clean twin parallel copper rails down x = -0.07 and x = +0.07
        for sx in (-0.075, 0.075):
            # Vertical riser hugging step face
            bus_objs.append(
                lib.box(0.045, max(0.05, y0 - y1), 0.04, "copper", parent=parent, x=sx, y=y1, z=z0 - 0.012, bevel=0.008, segments=1)
            )
            # Horizontal run across lower terrace
            run_len = max(0.06, z1 - z0)
            bus_objs.append(
                lib.box(0.045, 0.026, run_len + 0.04, "copper", parent=parent, x=sx, y=y1, z=(z0 + z1) * 0.5, bevel=0.006, segments=1)
            )

        # Flow polyline running down the exact center of the copper spine
        flow_pts = [
            (0.0, y0, z0 + 0.03),
            (0.0, y1 + 0.04, z0 + 0.03),
            (0.0, y1 + 0.04, z1 + 0.03),
        ]
        lib.flow(f"hop{i}", 0, flow_pts, parent=parent)

    lib.join_objects(bus_objs, "tower_bus_spine", parent=parent)


def build_lines_bench(parent) -> None:
    """Build the 64-byte cache-line experiment bench inside `node:lines`."""
    objs = [
        lib.box(10.6, 0.14, 7.2, "pcb_dark", parent=parent, x=-0.55, y=-0.14, bevel=0.06, segments=2),
        lib.box(6.48, 0.06, 6.72, "base2", parent=parent, x=0.6, y=0.0, bevel=0.03, segments=1),
        lib.box(3.4, 0.02, 0.24, "silk", parent=parent, x=2.0, y=0.055, z=-3.22),
    ]
    for r in range(8):
        rz = (r - 3.5) * 0.82
        objs.append(lib.box(6.14, 0.10, 0.72, "base", parent=parent, x=0.6, y=0.04, z=rz, bevel=0.025, segments=1))
        objs.append(lib.box(0.14, 0.06, 0.36, "gold", parent=parent, x=-2.50, y=0.06, z=rz))
        objs.append(lib.box(5.96, 0.02, 0.04, "base3", parent=parent, x=0.6, y=0.14, z=rz - 0.34))

    objs.append(lib.box(2.15, 0.14, 3.45, "silicon", parent=parent, x=-4.1, y=0.0, bevel=0.05, segments=2))
    objs.append(lib.box(2.22, 0.05, 3.52, "alu", parent=parent, x=-4.1, y=0.02, bevel=0.015, segments=1))
    for k in range(6):
        objs.append(lib.box(0.12, 0.05, 0.16, "gold", parent=parent, x=-3.02, y=0.05, z=(k - 2.5) * 0.48))

    lib.join_objects(objs, "lines_bench_base", parent=parent)

    for k in range(2):
        cz = (k - 0.5) * 1.15
        bay = lib.node(f"cache_bay{k}", -4.1, 0.14, cz, parent=parent)
        b_objs = [
            lib.box(1.66, 0.28, 0.88, "violet", parent=bay, bevel=0.04, segments=2),
            lib.box(1.52, 0.05, 0.72, "ram_spreader", parent=bay, y=0.26, bevel=0.015, segments=1),
            *[
                lib.box(0.14, 0.04, 0.52, "inkSoft", parent=bay, x=(j - 3.5) * 0.185, y=0.30, bevel=0.008, segments=1)
                for j in range(8)
            ],
        ]
        lib.join_objects(b_objs, f"cache_bay_mesh_{k}", parent=bay)

    for lane in range(4):
        lz = (lane - 1.5) * 0.36
        pts = [(-2.52, lz), (-2.78, lz), (-3.04, lz * 0.85)]
        lib.trace_and_flow("cachebus", lane, pts, y=0.02, flow_lift=0.06, width=0.048, thickness=0.016, parent=parent)


def main() -> None:
    lib.reset()
    tower = lib.node("tower", 0.0, 0.0, 0.0)
    build_wan(tower)
    build_dc(tower)
    build_ssd(tower)
    build_ram(tower)
    build_l3(tower)
    build_l2(tower)
    build_l1(tower)
    build_register(tower)
    build_tower_flows(tower)

    lines = lib.node("lines", 0.0, 0.0, 0.0)
    build_lines_bench(lines)

    out = lib.export_glb(lib.OUT_DIR / "memory-tower.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
