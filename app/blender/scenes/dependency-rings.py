"""Concentric Clean / Hexagonal Architecture rings scene for `dependency-rings`.

Generates app/blender/out/dependency-rings.glb with:
- Concentric stepped amphitheater rings (Entities -> Use cases -> Adapters -> Frameworks/DB)
- Pickable parts: booking, book-court, repo-port, http-handler, repo-impl, router, db
- Recolorable body nodes for impact highlighting:
  node:body_booking, node:body_book-court, node:body_repo-port,
  node:body_http-handler, node:body_repo-impl, node:body_router
- Swappable DB nodes inside part:db: node:db_postgres, node:db_memory
- Reference dependency flow polylines: flow:clean:0..4, flow:violate:0
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

R = [1.6, 3.4, 5.2, 7.0]
TOP = [1.7, 1.25, 0.8, 0.35]

SPOT: dict[str, tuple[int, float]] = {
    "booking": (0, 0.0),
    "book-court": (1, 152.0),
    "repo-port": (1, 38.0),
    "http-handler": (2, 154.0),
    "repo-impl": (2, 31.0),
    "router": (3, 170.0),
    "db": (3, 6.0),
}


def at(layer: int, deg: float) -> tuple[float, float, float]:
    r = 0.0 if layer == 0 else (R[layer] + R[layer - 1]) * 0.5
    a = math.radians(deg)
    return (math.cos(a) * r, TOP[layer], math.sin(a) * r)


def build_rings() -> None:
    """Build 4 stepped architectural amphitheater rings with chamfered metallic rims."""
    objs = []
    ring_l2 = lib.mat("ring_adapters", "#D2C8F2", metallic=0.02, roughness=0.72)
    ring_l3 = lib.mat("ring_outer", "#C2D2E6", metallic=0.04, roughness=0.72)
    ring_colors = ["ink", "violet", ring_l2, ring_l3]
    rim_colors = ["gold", "gold", "alu", "steel"]

    for i in range(3, -1, -1):
        objs.append(
            lib.cyl(
                R[i],
                TOP[i],
                ring_colors[i],
                seg=64,
                bevel=0.055,
                name=f"ring_tier_{i}",
            )
        )
        # Subtle inlaid metallic trim ring around upper rim of each tier
        objs.append(
            lib.ring(
                R[i] + 0.025,
                R[i] - 0.055,
                0.045,
                rim_colors[i],
                seg=64,
                y=TOP[i] - 0.045,
                name=f"ring_rim_{i}",
            )
        )
        # Inner recessed step ring shadow line on layers 1..3
        if i > 0:
            objs.append(
                lib.ring(
                    R[i - 1] + 0.14,
                    R[i - 1] + 0.02,
                    0.015,
                    "alu_dark" if i >= 2 else "chip",
                    seg=56,
                    y=TOP[i] - 0.005,
                )
            )

    # Subtle radial divider inlays at +/-90° and 180° on outer rings (leaving front +90° clear for decals)
    for deg in (0.0, 180.0, -90.0):
        a = math.radians(deg)
        for i in (1, 2, 3):
            rmid = (R[i] + R[i - 1]) * 0.5
            rlen = (R[i] - R[i - 1]) - 0.36
            objs.append(
                lib.box(
                    rlen,
                    0.012,
                    0.04,
                    "base2" if i >= 2 else "inkSoft",
                    x=math.cos(a) * rmid,
                    y=TOP[i] - 0.002,
                    z=math.sin(a) * rmid,
                    ry=-a,
                )
            )

    lib.join_objects(objs, "architecture_rings")


def build_booking() -> None:
    x, y, z = at(*SPOT["booking"])
    p = lib.part("booking", x, y, z)

    body = lib.node("body_booking", 0.0, 0.0, 0.0, parent=p)
    lib.box(1.24, 0.62, 0.94, "white", parent=body, y=0.06, bevel=0.10, segments=2, name="booking_body_mesh")

    details = [
        # Base metallic collar
        lib.box(1.32, 0.08, 1.02, "gold", parent=p, y=0.0, bevel=0.02, segments=1),
        # Recessed domain emblem plate on top (mini sports-court grid!)
        lib.box(0.92, 0.04, 0.64, "ink", parent=p, y=0.66, bevel=0.015, segments=1),
        lib.box(0.76, 0.02, 0.035, "gold", parent=p, y=0.695, z=-0.20),
        lib.box(0.76, 0.02, 0.035, "gold", parent=p, y=0.695, z=0.20),
        lib.box(0.035, 0.02, 0.44, "gold", parent=p, x=-0.36, y=0.695),
        lib.box(0.035, 0.02, 0.44, "gold", parent=p, x=0.36, y=0.695),
        lib.box(0.035, 0.02, 0.44, "mark", parent=p, x=0.0, y=0.695),
        # Front domain badge accent bar
        lib.box(0.68, 0.08, 0.04, "gold", parent=p, y=0.32, z=0.47, bevel=0.01, segments=1),
    ]
    lib.join_objects(details, "booking_detail", parent=p)


def build_book_court() -> None:
    x, y, z = at(*SPOT["book-court"])
    p = lib.part("book-court", x, y, z)

    body = lib.node("body_book-court", 0.0, 0.0, 0.0, parent=p)
    lib.box(1.02, 0.60, 0.88, "white", parent=body, y=0.06, bevel=0.09, segments=2, name="book_court_body_mesh")

    details = [
        lib.box(1.10, 0.07, 0.96, "alu_dark", parent=p, y=0.0, bevel=0.02, segments=1),
        # 3 stepped use-case execution bars on top
        lib.box(0.68, 0.07, 0.14, "violet", parent=p, y=0.65, z=-0.22, bevel=0.015, segments=1),
        lib.box(0.56, 0.07, 0.14, "ink", parent=p, x=-0.06, y=0.65, z=0.0, bevel=0.015, segments=1),
        lib.box(0.72, 0.07, 0.14, "gold", parent=p, y=0.65, z=0.22, bevel=0.015, segments=1),
        # Front status strip
        lib.box(0.52, 0.07, 0.04, "violet", parent=p, y=0.32, z=0.44, bevel=0.01, segments=1),
    ]
    lib.join_objects(details, "book_court_detail", parent=p)


def build_repo_port() -> None:
    x, y, z = at(*SPOT["repo-port"])
    p = lib.part("repo-port", x, y, z)

    body = lib.node("body_repo-port", 0.0, 0.0, 0.0, parent=p)
    b_objs = [
        lib.box(1.02, 0.16, 1.02, "white", parent=body, y=0.04, bevel=0.04, segments=2),
        lib.cyl(0.32, 0.36, "white", seg=24, bevel=0.03, parent=body, y=0.18),
    ]
    lib.join_objects(b_objs, "repo_port_body_mesh", parent=body)

    details = [
        # Metallic socket base mounting flange + 4 corner hex screws
        lib.box(1.10, 0.05, 1.10, "alu", parent=p, y=0.0, bevel=0.015, segments=1),
        *[
            lib.cyl(0.05, 0.06, "chrome", seg=10, parent=p, x=sx, y=0.18, z=sz)
            for sx in (-0.38, 0.38)
            for sz in (-0.38, 0.38)
        ],
        # Gold socket collar rim
        lib.ring(0.33, 0.24, 0.06, "gold", seg=24, parent=p, y=0.52),
        # Dark recessed inner port cavity
        lib.cyl(0.24, 0.08, "plastic_dark", seg=20, parent=p, y=0.48),
        # 4 gleaming gold interface contact pins inside the port
        *[
            lib.cyl(0.032, 0.12, "gold", seg=10, parent=p, x=px, y=0.50, z=pz)
            for px in (-0.09, 0.09)
            for pz in (-0.09, 0.09)
        ],
    ]
    lib.join_objects(details, "repo_port_detail", parent=p)


def build_http_handler() -> None:
    x, y, z = at(*SPOT["http-handler"])
    p = lib.part("http-handler", x, y, z)

    body = lib.node("body_http-handler", 0.0, 0.0, 0.0, parent=p)
    lib.box(1.02, 0.60, 0.88, "white", parent=body, y=0.06, bevel=0.09, segments=2, name="http_handler_body_mesh")

    details = [
        lib.box(1.10, 0.07, 0.96, "alu_dark", parent=p, y=0.0, bevel=0.02, segments=1),
        # Outward HTTP intake socket on left (-X)
        lib.box(0.10, 0.28, 0.44, "plastic_dark", parent=p, x=-0.52, y=0.20, bevel=0.015, segments=1),
        lib.box(0.06, 0.18, 0.32, "alu", parent=p, x=-0.55, y=0.25),
        # Inward gold terminal pins on right (+X)
        *[
            lib.box(0.10, 0.06, 0.08, "gold", parent=p, x=0.53, y=0.24 + i * 0.12, z=dz)
            for i in range(2)
            for dz in (-0.16, 0.16)
        ],
        # Top translator bridge bar
        lib.box(0.72, 0.07, 0.28, "inkSoft", parent=p, y=0.65, bevel=0.015, segments=1),
        lib.box(0.18, 0.04, 0.18, "court", parent=p, x=-0.20, y=0.71),
        lib.box(0.18, 0.04, 0.18, "mark", parent=p, x=0.20, y=0.71),
    ]
    lib.join_objects(details, "http_handler_detail", parent=p)


def build_repo_impl() -> None:
    x, y, z = at(*SPOT["repo-impl"])
    p = lib.part("repo-impl", x, y, z)

    body = lib.node("body_repo-impl", 0.0, 0.0, 0.0, parent=p)
    lib.box(1.02, 0.60, 0.88, "white", parent=body, y=0.06, bevel=0.09, segments=2, name="repo_impl_body_mesh")

    details = [
        lib.box(1.10, 0.07, 0.96, "alu_dark", parent=p, y=0.0, bevel=0.02, segments=1),
        # Top adapter plug turret echoing the repo-port interface!
        lib.cyl(0.24, 0.12, "alu", seg=20, bevel=0.02, parent=p, x=-0.16, y=0.65),
        lib.cyl(0.16, 0.10, "gold", seg=16, bevel=0.015, parent=p, x=-0.16, y=0.75),
        # Small SQL heatsink fins on right side of top
        *[
            lib.box(0.06, 0.10, 0.50, "steel", parent=p, x=0.16 + i * 0.11, y=0.65, bevel=0.01, segments=1)
            for i in range(3)
        ],
        # Outward DB driver terminals (+X)
        lib.box(0.10, 0.24, 0.48, "court", parent=p, x=0.52, y=0.22, bevel=0.015, segments=1),
        lib.box(0.06, 0.05, 0.08, "led_green", parent=p, x=0.56, y=0.40, z=0.14),
    ]
    lib.join_objects(details, "repo_impl_detail", parent=p)


def build_router() -> None:
    x, y, z = at(*SPOT["router"])
    p = lib.part("router", x, y, z)

    body = lib.node("body_router", 0.0, 0.0, 0.0, parent=p)
    lib.box(1.06, 0.50, 0.84, "white", parent=body, y=0.06, bevel=0.08, segments=2, name="router_body_mesh")

    details = [
        lib.box(1.12, 0.07, 0.90, "steel", parent=p, y=0.0, bevel=0.02, segments=1),
        # Front Ethernet port bezel (+Z)
        lib.box(0.84, 0.24, 0.05, "plastic_dark", parent=p, y=0.18, z=0.42, bevel=0.01, segments=1),
        *[
            lib.box(0.12, 0.12, 0.03, "alu_dark", parent=p, x=-0.27 + i * 0.18, y=0.22, z=0.445)
            for i in range(4)
        ],
        *[
            lib.box(0.05, 0.03, 0.02, "led_green" if i != 2 else "mark", parent=p, x=-0.27 + i * 0.18, y=0.38, z=0.445)
            for i in range(4)
        ],
        # Twin upright network antennas at rear
        lib.cyl(0.035, 0.56, "plastic_dark", seg=12, parent=p, x=-0.34, y=0.54, z=-0.28),
        lib.cyl(0.035, 0.56, "plastic_dark", seg=12, parent=p, x=0.34, y=0.54, z=-0.28),
        lib.cyl(0.05, 0.06, "gold", seg=12, parent=p, x=-0.34, y=0.54, z=-0.28),
        lib.cyl(0.05, 0.06, "gold", seg=12, parent=p, x=0.34, y=0.54, z=-0.28),
    ]
    lib.join_objects(details, "router_detail", parent=p)


def build_db() -> None:
    x, y, z = at(*SPOT["db"])
    p = lib.part("db", x, y, z)

    # 1. Postgres enterprise storage cylinder (`node:db_postgres`)
    pg = lib.node("db_postgres", 0.0, 0.0, 0.0, parent=p)
    pg_objs = [
        lib.cyl(0.62, 0.12, "plastic_dark", seg=28, bevel=0.02, parent=pg, y=0.0),
        lib.cyl(0.50, 0.94, "steel", seg=24, parent=pg, y=0.10),
    ]
    for i in range(3):
        py = 0.12 + i * 0.31
        pg_objs.append(lib.cyl(0.58, 0.24, "court", seg=32, bevel=0.03, parent=pg, y=py))
        pg_objs.append(lib.ring(0.595, 0.555, 0.035, "mint", seg=32, parent=pg, y=py + 0.10))
    pg_objs.append(lib.cyl(0.18, 0.05, "alu", seg=18, bevel=0.012, parent=pg, y=1.02))
    # Front status LED pillar
    pg_objs.append(lib.box(0.06, 0.04, 0.04, "led_green", parent=pg, y=0.22, z=0.58))
    pg_objs.append(lib.box(0.06, 0.04, 0.04, "led_green", parent=pg, y=0.53, z=0.58))
    pg_objs.append(lib.box(0.06, 0.04, 0.04, "mark", parent=pg, y=0.84, z=0.58))
    lib.join_objects(pg_objs, "db_postgres_mesh", parent=pg)

    # 2. In-memory RAM bank (`node:db_memory`)
    mem = lib.node("db_memory", 0.0, 0.0, 0.0, parent=p)
    mem_objs = [
        lib.box(1.12, 0.14, 1.12, "pcb_dark", parent=mem, y=0.0, bevel=0.03, segments=2),
        lib.box(1.16, 0.04, 1.16, "alu_dark", parent=mem, y=0.0, bevel=0.01, segments=1),
    ]
    for dx in (-0.32, 0.0, 0.32):
        # DIMM socket
        mem_objs.append(lib.box(0.16, 0.10, 0.96, "plastic", parent=mem, x=dx, y=0.12, bevel=0.015, segments=1))
        # Gold edge pins
        mem_objs.append(lib.box(0.05, 0.06, 0.84, "gold", parent=mem, x=dx, y=0.20))
        # Violet metallic DIMM heatspreader
        mem_objs.append(lib.box(0.12, 0.62, 0.88, "ram_spreader", parent=mem, x=dx, y=0.22, bevel=0.02, segments=1))
        mem_objs.append(lib.box(0.14, 0.08, 0.90, "violet", parent=mem, x=dx, y=0.80, bevel=0.015, segments=1))
        # DRAM IC chips along stick side
        for dz in (-0.26, 0.0, 0.26):
            mem_objs.append(lib.box(0.145, 0.28, 0.18, "plastic_dark", parent=mem, x=dx, y=0.38, z=dz))
    lib.join_objects(mem_objs, "db_memory_mesh", parent=mem)


def build_reference_flows() -> None:
    """Export reference dependency flow polylines matching the clean & violated graphs."""
    clean_edges = [
        ("http-handler", "book-court"),
        ("book-court", "booking"),
        ("repo-port", "booking"),
        ("repo-impl", "repo-port"),
        ("repo-impl", "db"),
    ]
    for idx, (src, dst) in enumerate(clean_edges):
        a = at(*SPOT[src])
        b = at(*SPOT[dst])
        mid = ((a[0] + b[0]) * 0.5, max(a[1], b[1]) + 0.55, (a[2] + b[2]) * 0.5)
        lib.flow("clean", idx, [(a[0], a[1] + 0.42, a[2]), mid, (b[0], b[1] + 0.42, b[2])])

    # Violated outward import: booking -> db
    a = at(*SPOT["booking"])
    b = at(*SPOT["db"])
    mid = ((a[0] + b[0]) * 0.5, max(a[1], b[1]) + 0.85, (a[2] + b[2]) * 0.5)
    lib.flow("violate", 0, [(a[0], a[1] + 0.48, a[2]), mid, (b[0], b[1] + 0.48, b[2])])


def main() -> None:
    lib.reset()
    build_rings()
    build_booking()
    build_book_court()
    build_repo_port()
    build_http_handler()
    build_repo_impl()
    build_router()
    build_db()
    build_reference_flows()

    out = lib.export_glb(lib.OUT_DIR / "dependency-rings.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
