"""Software delivery pipeline: Dockerfile layers, CI/CD, supply chain attestation, and Terraform IaC (`delivery-pipeline`).

Generates app/blender/out/delivery-pipeline.glb with:
- Pickable parts: source, builder, ci, registry, terraform, cloud
- Controllable nodes:
  - node:layer0..4 (5 Dockerfile image layers on builder)
  - node:slim-stage (compact multi-stage distroless output)
  - node:sign-stamp (CI provenance stamper head)
  - node:artifact-box, node:artifact-seal (image + attestation seal in registry)
  - node:state-lock (Terraform remote state lock cylinder)
  - node:rev-v1, node:rev-v2 (Cloud production revisions)
  - node:prod-db, node:db-guard (Cloud database + prevent_destroy safety cage)
  - node:pkg-token, node:pkg-alert
- Traces & flow polylines:
  - src-build, build-ci, ci-reg, reg-cloud, tf-cloud, cloud-tf
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def build_floor() -> None:
    objs = [
        # Conveyor rail tracks along front build/CI line directly on e.sheet()
        lib.box(8.8, 0.03, 0.06, "steel", x=-1.4, y=0.0, z=1.12),
        lib.box(8.8, 0.03, 0.06, "steel", x=-1.4, y=0.0, z=1.88),
    ]
    lib.join_objects(objs, "delivery_floor")


def build_source() -> None:
    """Git source repository + lockfile + .dockerignore workstation on front-left."""
    p = lib.part("source", -4.8, 0.0, 1.5)
    objs = [
        lib.box(1.9, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Workstation terminal
        lib.box(1.36, 0.44, 1.06, "alu", parent=p, x=-0.10, y=0.16, z=-0.18, bevel=0.04, segments=2),
        lib.box(1.18, 0.72, 0.10, "plastic", parent=p, x=-0.10, y=0.58, z=-0.34, rx=-0.16, bevel=0.03, segments=1),
        lib.box(1.04, 0.56, 0.04, "inkSoft", parent=p, x=-0.10, y=0.65, z=-0.29, rx=-0.16),
        # Pinned lockfile ledger block in front-right
        lib.box(0.68, 0.30, 0.56, "ink", parent=p, x=0.32, y=0.16, z=0.54, bevel=0.03, segments=1),
        lib.box(0.54, 0.04, 0.42, "gold", parent=p, x=0.32, y=0.46, z=0.54, bevel=0.01, segments=1),
        # Small padlock pin on lockfile
        lib.cyl(0.08, 0.12, "gold", seg=14, parent=p, x=0.32, y=0.50, z=0.54),
    ]
    lib.join_objects(objs, "source_station", parent=p)


def build_builder() -> None:
    """Dockerfile layer build tower + multi-stage slim output pedestal."""
    p = lib.part("builder", -1.7, 0.0, 1.5)
    objs = [
        lib.box(2.6, 0.16, 2.1, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Heavy build press frame around layer stack (left side of platform)
        lib.box(1.42, 0.12, 1.42, "steel", parent=p, x=-0.42, y=0.16, bevel=0.02, segments=1),
        lib.box(0.14, 1.56, 0.14, "alu_dark", parent=p, x=-1.06, y=0.22, z=-0.62, bevel=0.02, segments=1),
        lib.box(0.14, 1.56, 0.14, "alu_dark", parent=p, x=0.22, y=0.22, z=-0.62, bevel=0.02, segments=1),
        lib.box(1.44, 0.14, 0.24, "ink", parent=p, x=-0.42, y=1.68, z=-0.62, bevel=0.02, segments=1),
        # Slim multi-stage pedestal on right side
        lib.box(0.84, 0.14, 0.96, "alu_dark", parent=p, x=0.78, y=0.16, bevel=0.02, segments=1),
    ]
    lib.join_objects(objs, "builder_frame", parent=p)

    # 5 stacked immutable Dockerfile layer plates (`node:layer0..4`)
    for i in range(5):
        ly = 0.30 + i * 0.26
        ln = lib.node(f"layer{i}", -0.42, ly, 0.0, parent=p)
        lib.box(1.16, 0.20, 1.16, "court", parent=ln, bevel=0.03, segments=1, name=f"layer_plate_{i}")

    # Compact distroless multi-stage image (`node:slim-stage`)
    slim = lib.node("slim-stage", 0.78, 0.30, 0.0, parent=p)
    lib.join_objects([
        lib.box(0.64, 0.20, 0.64, "base3", parent=slim, y=0.0, bevel=0.03, segments=1),
        lib.box(0.56, 0.22, 0.56, "mint", parent=slim, y=0.22, bevel=0.03, segments=1),
        lib.cyl(0.10, 0.08, "gold", seg=16, parent=slim, y=0.44),
    ], "slim_stage_mesh", parent=slim)


def build_ci_gantry() -> None:
    """Automated CI test, vulnerability scan, and SLSA provenance stamping gantry."""
    p = lib.part("ci", 1.5, 0.0, 1.5)
    objs = [
        lib.box(2.2, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Open industrial gantry frame so the golden provenance stamper inside is clearly visible
        lib.box(0.28, 1.56, 0.28, "alu_dark", parent=p, x=-0.76, y=0.16, z=-0.68, bevel=0.03, segments=1),
        lib.box(0.28, 1.56, 0.28, "alu_dark", parent=p, x=0.76, y=0.16, z=-0.68, bevel=0.03, segments=1),
        lib.box(0.28, 1.56, 0.28, "alu_dark", parent=p, x=-0.76, y=0.16, z=0.68, bevel=0.03, segments=1),
        lib.box(0.28, 1.56, 0.28, "alu_dark", parent=p, x=0.76, y=0.16, z=0.68, bevel=0.03, segments=1),
        # Crossbeams forming an open skylight roof
        lib.box(1.88, 0.22, 0.34, "ink", parent=p, y=1.60, z=0.68, bevel=0.04, segments=2),
        lib.box(1.88, 0.22, 0.34, "ink", parent=p, y=1.60, z=-0.68, bevel=0.04, segments=2),
        lib.box(0.32, 0.20, 1.66, "ink", parent=p, x=-0.76, y=1.60, bevel=0.03, segments=1),
        lib.box(0.32, 0.20, 1.66, "ink", parent=p, x=0.76, y=1.60, bevel=0.03, segments=1),
        lib.box(0.36, 0.16, 1.48, "alu_dark", parent=p, x=0.0, y=1.60, bevel=0.02, segments=1),
        # 3 stage indicator lamps on gantry front (Test, Scan/SBOM, OIDC Sign)
        lib.cyl(0.11, 0.08, "court", seg=16, parent=p, x=-0.46, y=1.71, z=0.86, rx=math.pi * 0.5),
        lib.cyl(0.11, 0.08, "mark", seg=16, parent=p, x=0.0, y=1.71, z=0.86, rx=math.pi * 0.5),
        lib.cyl(0.11, 0.08, "mint", seg=16, parent=p, x=0.46, y=1.71, z=0.86, rx=math.pi * 0.5),
        # Inspection conveyor bed underneath
        lib.box(1.56, 0.14, 0.86, "plastic_dark", parent=p, y=0.16, bevel=0.02, segments=1),
    ]
    lib.join_objects(objs, "ci_gantry_mesh", parent=p)

    # Vertical stamping press piston (`node:sign-stamp`)
    stamp = lib.node("sign-stamp", 0.0, 1.02, 0.0, parent=p)
    lib.join_objects([
        lib.cyl(0.09, 0.52, "chrome", seg=16, parent=stamp, y=0.18),
        lib.cyl(0.30, 0.18, "gold", seg=20, bevel=0.03, parent=stamp, y=0.0),
    ], "sign_stamp_mesh", parent=stamp)


def build_registry() -> None:
    """Immutable container & attestation registry vault on center-back."""
    p = lib.part("registry", 1.5, 0.0, -2.1)
    objs = [
        lib.box(2.2, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Armored showcase bay
        lib.box(1.76, 1.32, 0.24, "steel", parent=p, y=0.16, z=-0.68, bevel=0.03, segments=1),
        lib.box(0.24, 1.32, 1.48, "steel", parent=p, x=-0.76, y=0.16, bevel=0.03, segments=1),
        lib.box(0.24, 1.32, 1.48, "steel", parent=p, x=0.76, y=0.16, bevel=0.03, segments=1),
        lib.box(1.76, 0.18, 1.52, "alu_dark", parent=p, y=1.38, bevel=0.04, segments=2),
        # Center storage plinth
        lib.box(1.12, 0.20, 0.96, "chip", parent=p, y=0.16, z=0.08, bevel=0.03, segments=1),
    ]
    lib.join_objects(objs, "registry_vault", parent=p)

    # Stored immutable artifact crate (`node:artifact-box`)
    art = lib.node("artifact-box", 0.0, 0.36, 0.08, parent=p)
    lib.box(0.86, 0.68, 0.72, "violet", parent=art, bevel=0.06, segments=2, name="artifact_box_mesh")

    # Attached SLSA provenance wax seal (`node:artifact-seal`)
    seal = lib.node("artifact-seal", 0.34, 0.96, 0.42, parent=p)
    lib.join_objects([
        lib.cyl(0.22, 0.09, "gold", seg=20, bevel=0.02, parent=seal, rx=math.pi * 0.5),
        lib.ring(0.16, 0.09, 0.05, "court", seg=18, parent=seal, z=0.04, rx=math.pi * 0.5),
    ], "artifact_seal_mesh", parent=seal)


def build_terraform() -> None:
    """Terraform IaC blueprint desk + locked remote state safe on back-left."""
    p = lib.part("terraform", -3.2, 0.0, -2.1)
    objs = [
        lib.box(2.7, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Blueprint HCL drafting desk (left)
        lib.box(1.24, 0.72, 1.36, "alu", parent=p, x=-0.52, y=0.16, bevel=0.04, segments=2),
        lib.box(1.06, 0.06, 1.12, "inkSoft", parent=p, x=-0.52, y=0.88, rx=0.10, bevel=0.015, segments=1),
        # Raised blueprint plan bars (+, ~, -/+)
        lib.box(0.18, 0.06, 0.42, "court", parent=p, x=-0.82, y=0.95, z=-0.10),
        lib.box(0.18, 0.06, 0.42, "mark", parent=p, x=-0.52, y=0.95, z=-0.10),
        lib.box(0.18, 0.06, 0.42, "red", parent=p, x=-0.22, y=0.95, z=-0.10),
        # Remote state bucket safe (right)
        lib.cyl(0.52, 1.06, "ink", seg=24, bevel=0.04, parent=p, x=0.66, y=0.16, z=-0.05),
        lib.ring(0.56, 0.46, 0.08, "violet", seg=24, parent=p, x=0.66, y=0.52, z=-0.05),
        lib.ring(0.56, 0.46, 0.08, "violet", seg=24, parent=p, x=0.66, y=0.88, z=-0.05),
    ]
    lib.join_objects(objs, "terraform_desk", parent=p)

    # State lock cap (`node:state-lock`)
    lock = lib.node("state-lock", 0.66, 1.24, -0.05, parent=p)
    lib.join_objects([
        lib.box(0.36, 0.28, 0.26, "gold", parent=lock, bevel=0.03, segments=1),
        lib.box(0.06, 0.20, 0.06, "chrome", parent=lock, x=-0.10, y=0.26),
        lib.box(0.06, 0.20, 0.06, "chrome", parent=lock, x=0.10, y=0.26),
        lib.box(0.26, 0.06, 0.06, "chrome", parent=lock, y=0.44),
    ], "state_lock_mesh", parent=lock)


def build_cloud() -> None:
    """Cloud production cluster: rev v1, rev v2, and PostgreSQL DB with prevent_destroy cage."""
    p = lib.part("cloud", 4.6, 0.0, -0.2)
    objs = [
        lib.box(2.6, 0.16, 4.4, "base2", parent=p, y=0.0, bevel=0.05, segments=2),
        # Traffic router bar in front of revisions
        lib.box(0.30, 0.34, 2.1, "alu_dark", parent=p, x=-0.94, y=0.16, z=0.90, bevel=0.03, segments=1),
    ]
    lib.join_objects(objs, "cloud_floor", parent=p)

    # Service Revision v1 (`node:rev-v1`)
    v1 = lib.node("rev-v1", 0.18, 0.16, 1.48, parent=p)
    lib.join_objects([
        lib.box(1.36, 0.88, 0.86, "court", parent=v1, bevel=0.05, segments=2),
        lib.box(1.16, 0.16, 0.06, "white", parent=v1, y=0.58, z=0.43),
    ], "rev_v1_mesh", parent=v1)

    # Service Revision v2 (`node:rev-v2`)
    v2 = lib.node("rev-v2", 0.18, 0.16, 0.32, parent=p)
    lib.join_objects([
        lib.box(1.36, 0.88, 0.86, "violet", parent=v2, bevel=0.05, segments=2),
        lib.box(1.16, 0.16, 0.06, "white", parent=v2, y=0.58, z=0.43),
    ], "rev_v2_mesh", parent=v2)

    # Production PostgreSQL Database (`node:prod-db`)
    db = lib.node("prod-db", 0.10, 0.16, -1.24, parent=p)
    lib.join_objects([
        lib.cyl(0.62, 0.36, "ink", seg=26, bevel=0.03, parent=db, y=0.0),
        lib.cyl(0.62, 0.36, "ink", seg=26, bevel=0.03, parent=db, y=0.42),
        lib.cyl(0.62, 0.36, "ink", seg=26, bevel=0.03, parent=db, y=0.84),
        lib.cyl(0.52, 1.12, "base3", seg=22, parent=db, y=0.06),
    ], "prod_db_mesh", parent=db)

    # prevent_destroy / deletion_protection protective frame (`node:db-guard`)
    guard = lib.node("db-guard", 0.10, 0.16, -1.24, parent=p)
    lib.join_objects([
        lib.ring(0.84, 0.74, 0.10, "gold", seg=28, parent=guard, y=0.10),
        lib.ring(0.84, 0.74, 0.10, "gold", seg=28, parent=guard, y=1.12),
        lib.cyl(0.05, 1.12, "gold", seg=10, parent=guard, x=0.79, y=0.10, z=0.0),
        lib.cyl(0.05, 1.12, "gold", seg=10, parent=guard, x=-0.79, y=0.10, z=0.0),
        lib.cyl(0.05, 1.12, "gold", seg=10, parent=guard, x=0.0, y=0.10, z=0.79),
        lib.cyl(0.05, 1.12, "gold", seg=10, parent=guard, x=0.0, y=0.10, z=-0.79),
    ], "db_guard_mesh", parent=guard)


def build_tokens() -> None:
    def make_tok(name: str, builder) -> None:
        n = lib.node(name, 0.0, -5.0, 0.0)
        lib.join_objects(builder(n), f"{name}_mesh", parent=n)

    make_tok("pkg-token", lambda n: [
        lib.box(0.42, 0.34, 0.42, "violet", parent=n, bevel=0.05, segments=2),
        lib.box(0.46, 0.08, 0.14, "gold", parent=n, y=0.14),
    ])
    make_tok("pkg-alert", lambda n: [
        lib.cyl(0.24, 0.34, "red", top_r=0.06, seg=6, parent=n),
        lib.ring(0.26, 0.18, 0.06, "mark", seg=16, parent=n, y=0.02),
    ])


def build_traces_and_flows() -> None:
    routes: dict[str, list[tuple[float, float]]] = {
        "src-build": [(-3.8, 1.5), (-3.05, 1.5)],
        "build-ci": [(-0.35, 1.5), (0.35, 1.5)],
        "ci-reg": [(1.5, 0.45), (1.5, -1.05)],
        "reg-cloud": [(2.65, -2.1), (3.15, -2.1), (3.15, 0.45), (3.35, 0.45)],
        "tf-cloud": [(-1.8, -2.45), (-0.4, -2.45), (-0.4, -3.45), (3.95, -3.45), (3.95, -2.45)],
        "cloud-tf": [(3.55, -2.45), (3.55, -3.15), (-0.1, -3.15), (-0.1, -2.05), (-1.8, -2.05)],
    }
    for name, pts in routes.items():
        mat_name = "violet" if "tf" in name else "copper"
        lib.trace_and_flow(name, 0, pts, y=0.004, flow_lift=0.03, width=0.06, thickness=0.015, material=mat_name)


def main() -> None:
    lib.reset()
    build_floor()
    build_source()
    build_builder()
    build_ci_gantry()
    build_registry()
    build_terraform()
    build_cloud()
    build_tokens()
    build_traces_and_flows()
    out = lib.export_glb(lib.OUT_DIR / "delivery-pipeline.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
