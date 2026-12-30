"""Cryptographic vault, envelope encryption, privacy erasure, and upload pipeline scene (`crypto-keys`).

Generates app/blender/out/crypto-keys.glb with:
- Pickable parts: sender, crypto, vault, db, storage, attacker
- Controllable nodes:
  - node:crypto-lamp
  - node:vault-dial, node:vault-door, node:kek-v1, node:kek-v2
  - node:rec0..3, node:dek-badge0, node:dek-badge1, node:erasure-log
  - node:scanner-gate, node:signed-url
  - node:item-plain, node:item-cipher, node:item-key, node:item-sig, node:item-file, node:item-alert
- Copper/cable traces & flow polylines:
  - sender-crypto, crypto-db, vault-crypto, vault-db, sender-storage, crypto-storage, db-attacker, crypto-attacker
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def build_base_mat() -> None:
    """Subtle zone dividers and security gap markers flush on e.sheet()."""
    objs = []
    # Zone border strips (silkscreen style)
    zones = [
        (-4.3, 1.5, 2.3, 2.2),   # sender
        (-0.6, 1.5, 2.6, 2.3),   # crypto engine
        (-3.2, -2.2, 2.8, 2.5),  # KMS vault (separated!)
        (1.2, -2.1, 3.0, 2.6),   # DB + backup
        (4.1, 1.5, 2.9, 2.4),    # object storage + quarantine
        (4.3, -2.1, 2.1, 2.1),   # attacker zone
    ]
    for cx, cz, w, d in zones:
        t = 0.03
        h = 0.008
        objs.append(lib.box(w, h, t, "base3", x=cx, y=0.0, z=cz - d * 0.5))
        objs.append(lib.box(w, h, t, "base3", x=cx, y=0.0, z=cz + d * 0.5))
        objs.append(lib.box(t, h, d, "base3", x=cx - w * 0.5, y=0.0, z=cz))
        objs.append(lib.box(t, h, d, "base3", x=cx + w * 0.5, y=0.0, z=cz))

    # Physical security gap markers between KMS vault and DB
    for k in range(5):
        objs.append(lib.box(0.08, 0.04, 0.28, "mark", x=-1.1, y=0.0, z=-3.2 + k * 0.52, bevel=0.01, segments=1))

    lib.join_objects(objs, "crypto_floor")


def build_sender() -> None:
    """Client / payment gateway terminal on front-left."""
    p = lib.part("sender", -4.3, 0.0, 1.5)
    objs = [
        # Workstation desk pedestal
        lib.box(1.9, 0.18, 1.7, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Terminal chassis
        lib.box(1.5, 0.44, 1.15, "alu", parent=p, x=0.0, y=0.18, z=-0.05, bevel=0.05, segments=2),
        # Angled display monitor
        lib.box(1.36, 0.88, 0.12, "plastic", parent=p, x=0.0, y=0.62, z=-0.22, rx=-0.18, bevel=0.03, segments=2),
        lib.box(1.22, 0.72, 0.04, "inkSoft", parent=p, x=0.0, y=0.69, z=-0.17, rx=-0.18, bevel=0.01, segments=1),
        # Stand neck
        lib.box(0.28, 0.26, 0.18, "alu_dark", parent=p, x=0.0, y=0.52, z=-0.30, bevel=0.02, segments=1),
        # Keyboard deck in front
        lib.box(1.22, 0.06, 0.42, "plastic_dark", parent=p, x=0.0, y=0.60, z=0.30, rx=0.12, bevel=0.015, segments=1),
        # Status LEDs on chassis front
        lib.box(0.10, 0.06, 0.04, "led_green", parent=p, x=-0.52, y=0.38, z=0.53),
        lib.box(0.10, 0.06, 0.04, "mark", parent=p, x=-0.36, y=0.38, z=0.53),
        # Document tray on side
        lib.box(0.46, 0.10, 0.56, "white", parent=p, x=0.44, y=0.62, z=0.22, bevel=0.01, segments=1),
    ]
    lib.join_objects(objs, "sender_mesh", parent=p)


def build_crypto_engine() -> None:
    """Central cryptographic engine / cipher processor block."""
    p = lib.part("crypto", -0.6, 0.0, 1.5)
    objs = [
        # Heavy bevelled plinth
        lib.box(2.2, 0.16, 1.9, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Main anodized violet-indigo hardware security processor casing
        lib.box(1.86, 0.84, 1.54, "chip", parent=p, y=0.16, bevel=0.08, segments=2),
        # Aluminium heat-dissipating collar ribs along sides
        lib.box(1.94, 0.10, 1.38, "alu", parent=p, y=0.32, bevel=0.02, segments=1),
        lib.box(1.94, 0.10, 1.38, "alu", parent=p, y=0.56, bevel=0.02, segments=1),
        lib.box(1.94, 0.10, 1.38, "alu", parent=p, y=0.80, bevel=0.02, segments=1),
        # Top recessed cipher ring + padlock relief
        lib.ring(0.56, 0.42, 0.08, "gold", seg=28, parent=p, x=0.0, y=1.00, z=-0.05),
        lib.cyl(0.40, 0.06, "ink", seg=24, parent=p, x=0.0, y=1.00, z=-0.05),
        # Padlock shackle & body on top
        lib.box(0.32, 0.22, 0.26, "gold", parent=p, x=0.0, y=1.06, z=0.02, bevel=0.03, segments=1),
        lib.box(0.06, 0.18, 0.06, "chrome", parent=p, x=-0.10, y=1.22, z=-0.06),
        lib.box(0.06, 0.18, 0.06, "chrome", parent=p, x=0.10, y=1.22, z=-0.06),
        lib.box(0.26, 0.06, 0.06, "chrome", parent=p, x=0.0, y=1.38, z=-0.06, bevel=0.015, segments=1),
        # Two physical key ports on front face
        lib.cyl(0.11, 0.08, "gold", seg=16, parent=p, x=-0.42, y=0.54, z=0.77, rx=math.pi * 0.5),
        lib.cyl(0.11, 0.08, "mint", seg=16, parent=p, x=0.42, y=0.54, z=0.77, rx=math.pi * 0.5),
        # Nonce counter display window
        lib.box(0.48, 0.18, 0.05, "inkSoft", parent=p, x=0.0, y=0.52, z=0.76),
    ]
    lib.join_objects(objs, "crypto_body", parent=p)

    # Status lamp dome on front-top (`node:crypto-lamp`)
    lamp = lib.node("crypto-lamp", 0.0, 1.00, 0.58, parent=p)
    lib.cyl(0.14, 0.16, "court", seg=20, bevel=0.03, parent=lamp, name="crypto_lamp_mesh")


def build_kms_vault() -> None:
    """Isolated KMS / Secret Manager armored safe on back-left."""
    p = lib.part("vault", -3.2, 0.0, -2.2)
    body = [
        # Heavy steel platform
        lib.box(2.3, 0.18, 2.0, "steel", parent=p, y=0.0, bevel=0.04, segments=2),
        # Thick armored safe cabinet (open cavity visible from front when door slides)
        lib.box(1.96, 1.56, 0.24, "plastic_dark", parent=p, y=0.18, z=-0.72, bevel=0.03, segments=1),
        lib.box(0.24, 1.56, 1.66, "steel", parent=p, x=-0.86, y=0.18, z=0.0, bevel=0.03, segments=1),
        lib.box(0.24, 1.56, 1.66, "steel", parent=p, x=0.86, y=0.18, z=0.0, bevel=0.03, segments=1),
        lib.box(1.96, 0.22, 1.66, "steel", parent=p, y=1.54, z=0.0, bevel=0.05, segments=2),
        lib.box(1.96, 0.14, 1.66, "alu_dark", parent=p, y=0.18, z=0.0, bevel=0.02, segments=1),
        # Top HSM status bar + security beacon
        lib.box(1.42, 0.10, 0.34, "court", parent=p, y=1.76, z=0.0, bevel=0.02, segments=1),
        lib.cyl(0.08, 0.16, "gold", seg=16, parent=p, x=-0.52, y=1.84, z=0.0),
        lib.cyl(0.08, 0.16, "gold", seg=16, parent=p, x=0.52, y=1.84, z=0.0),
        # Interior shelf for Master Keys (KEK v1 & v2)
        lib.box(1.44, 0.08, 1.12, "alu", parent=p, y=0.78, z=-0.05, bevel=0.015, segments=1),
    ]
    lib.join_objects(body, "vault_body", parent=p)

    # Sliding armored vault door (`node:vault-door`)
    door = lib.node("vault-door", 0.0, 0.20, 0.78, parent=p)
    door_objs = [
        lib.box(1.52, 1.32, 0.14, "alu_dark", parent=door, y=0.0, bevel=0.03, segments=2),
        # Steel locking bolts on left & right edges
        lib.cyl(0.055, 0.22, "chrome", seg=12, parent=door, x=-0.76, y=0.35, z=0.0, rz=math.pi * 0.5),
        lib.cyl(0.055, 0.22, "chrome", seg=12, parent=door, x=-0.76, y=0.95, z=0.0, rz=math.pi * 0.5),
        lib.cyl(0.055, 0.22, "chrome", seg=12, parent=door, x=0.76, y=0.35, z=0.0, rz=math.pi * 0.5),
        lib.cyl(0.055, 0.22, "chrome", seg=12, parent=door, x=0.76, y=0.95, z=0.0, rz=math.pi * 0.5),
    ]
    lib.join_objects(door_objs, "vault_door_mesh", parent=door)

    # Rotating combination wheel on front of door (`node:vault-dial`)
    dial = lib.node("vault-dial", 0.0, 0.66, 0.10, parent=door)
    dial_objs = [
        lib.ring(0.32, 0.22, 0.07, "gold", seg=24, parent=dial, rx=math.pi * 0.5),
        lib.cyl(0.11, 0.10, "chrome", seg=18, parent=dial, rx=math.pi * 0.5),
        lib.box(0.54, 0.05, 0.05, "gold", parent=dial, y=-0.025, z=0.03),
        lib.box(0.05, 0.54, 0.05, "gold", parent=dial, y=-0.27, z=0.03),
    ]
    lib.join_objects(dial_objs, "vault_dial_mesh", parent=dial)

    # Master Key KEK v1 & v2 cylinders sitting inside/above the vault
    kek1 = lib.node("kek-v1", -0.36, 0.88, 0.0, parent=p)
    lib.join_objects([
        lib.cyl(0.18, 0.42, "gold", seg=20, bevel=0.03, parent=kek1),
        lib.ring(0.22, 0.12, 0.06, "mark", seg=20, parent=kek1, y=0.42),
    ], "kek_v1_mesh", parent=kek1)

    kek2 = lib.node("kek-v2", 0.36, 0.88, 0.0, parent=p)
    lib.join_objects([
        lib.cyl(0.18, 0.42, "mint", seg=20, bevel=0.03, parent=kek2),
        lib.ring(0.22, 0.12, 0.06, "court", seg=20, parent=kek2, y=0.42),
    ], "kek_v2_mesh", parent=kek2)


def build_database() -> None:
    """Database rack + backup drum + 4 record cassettes + wrapped DEK badges + erasure ledger."""
    p = lib.part("db", 1.2, 0.0, -2.1)
    objs = [
        # Base platform
        lib.box(2.7, 0.16, 2.2, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Main DB server chassis (left side of platform)
        lib.box(1.56, 1.38, 1.36, "alu_dark", parent=p, x=-0.42, y=0.16, z=-0.22, bevel=0.05, segments=2),
        # Dark recessed bay cavity for 4 record cassettes
        lib.box(1.36, 0.96, 0.12, "plastic_dark", parent=p, x=-0.42, y=0.32, z=0.42),
        # Top cooling vents on DB rack
        lib.box(1.32, 0.06, 0.96, "steel", parent=p, x=-0.42, y=1.54, z=-0.22, bevel=0.015, segments=1),
        # Backup archive cylinder drum (right-back of platform)
        lib.cyl(0.42, 0.34, "base3", seg=24, bevel=0.03, parent=p, x=0.82, y=0.16, z=-0.35),
        lib.cyl(0.42, 0.34, "base3", seg=24, bevel=0.03, parent=p, x=0.82, y=0.54, z=-0.35),
        lib.cyl(0.42, 0.34, "base3", seg=24, bevel=0.03, parent=p, x=0.82, y=0.92, z=-0.35),
        lib.cyl(0.36, 1.06, "plastic", seg=20, parent=p, x=0.82, y=0.20, z=-0.35),
        # Backup top status ring
        lib.ring(0.38, 0.28, 0.05, "violet", seg=24, parent=p, x=0.82, y=1.26, z=-0.35),
    ]
    lib.join_objects(objs, "db_chassis", parent=p)

    # 4 individually controllable database record cassettes (`node:rec0..3`)
    for i in range(4):
        ry = 0.36 + i * 0.23
        rn = lib.node(f"rec{i}", -0.42, ry, 0.50, parent=p)
        lib.box(1.22, 0.16, 0.22, "court", parent=rn, bevel=0.025, segments=1, name=f"rec_mesh_{i}")

    # 2 wrapped DEK capsules sitting on top front of DB (`node:dek-badge0..1`)
    for i, dx in enumerate((-0.78, -0.06)):
        dn = lib.node(f"dek-badge{i}", dx, 1.60, 0.08, parent=p)
        lib.box(0.48, 0.18, 0.30, "gold", parent=dn, bevel=0.03, segments=1, name=f"dek_mesh_{i}")

    # Erasure ledger (sổ xóa) standing tablet on front-right of DB platform (`node:erasure-log`)
    elog = lib.node("erasure-log", 0.82, 0.16, 0.56, parent=p)
    lib.join_objects([
        lib.box(0.76, 0.12, 0.52, "steel", parent=elog, y=0.0, bevel=0.02, segments=1),
        lib.box(0.64, 0.62, 0.10, "court", parent=elog, y=0.12, z=-0.04, rx=-0.22, bevel=0.02, segments=1),
        lib.box(0.52, 0.44, 0.04, "white", parent=elog, y=0.22, z=0.02, rx=-0.22),
    ], "erasure_log_mesh", parent=elog)


def build_storage() -> None:
    """Isolated object storage bucket + quarantine inspection scanner gate + signed URL kiosk."""
    p = lib.part("storage", 4.1, 0.0, 1.5)
    objs = [
        # Separate origin plinth (distinct teal-tinted border)
        lib.box(2.6, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Object storage cylindrical silo / bucket tower on right half
        lib.cyl(0.62, 1.24, "alu", seg=28, bevel=0.05, parent=p, x=0.45, y=0.16, z=-0.10),
        lib.ring(0.66, 0.56, 0.08, "court", seg=28, parent=p, x=0.45, y=0.45, z=-0.10),
        lib.ring(0.66, 0.56, 0.08, "court", seg=28, parent=p, x=0.45, y=0.95, z=-0.10),
        lib.cyl(0.58, 0.12, "court", seg=28, bevel=0.03, parent=p, x=0.45, y=1.38, z=-0.10),
        # Conveyor bed passing through quarantine scanner into silo
        lib.box(1.15, 0.12, 0.68, "plastic_dark", parent=p, x=-0.56, y=0.16, z=0.10, bevel=0.02, segments=1),
    ]
    lib.join_objects(objs, "storage_silo", parent=p)

    # Quarantine & magic-byte scanner gate (`node:scanner-gate`)
    gate = lib.node("scanner-gate", -0.78, 0.28, 0.10, parent=p)
    lib.join_objects([
        lib.box(0.24, 0.96, 0.16, "ink", parent=gate, x=0.0, y=0.0, z=-0.38, bevel=0.02, segments=1),
        lib.box(0.24, 0.96, 0.16, "ink", parent=gate, x=0.0, y=0.0, z=0.38, bevel=0.02, segments=1),
        lib.box(0.28, 0.20, 0.94, "ink", parent=gate, x=0.0, y=0.90, z=0.0, bevel=0.03, segments=1),
        lib.box(0.10, 0.08, 0.66, "mark", parent=gate, x=0.0, y=0.84, z=0.0),
    ], "scanner_gate_mesh", parent=gate)

    # Signed URL ticket dispenser (`node:signed-url`)
    ticket = lib.node("signed-url", 0.45, 0.18, 0.72, parent=p)
    lib.join_objects([
        lib.box(0.62, 0.56, 0.26, "gold", parent=ticket, y=0.0, bevel=0.03, segments=1),
        lib.box(0.46, 0.20, 0.06, "white", parent=ticket, y=0.28, z=0.12),
    ], "signed_url_mesh", parent=ticket)


def build_attacker() -> None:
    """Attacker intercept / exfiltration console on back-right."""
    p = lib.part("attacker", 4.3, 0.0, -2.1)
    objs = [
        lib.box(1.76, 0.16, 1.66, "plastic_dark", parent=p, y=0.0, bevel=0.04, segments=2),
        lib.box(1.36, 0.78, 1.12, "chip", parent=p, y=0.16, bevel=0.06, segments=2),
        # Red hazard stripe + intercept screen
        lib.box(1.40, 0.10, 1.16, "red", parent=p, y=0.86, bevel=0.02, segments=1),
        lib.box(1.02, 0.42, 0.06, "redSoft", parent=p, y=0.40, z=0.56),
        # Signal intercept dish antenna
        lib.cyl(0.06, 0.48, "steel", seg=12, parent=p, x=0.38, y=0.94, z=-0.25),
        lib.cyl(0.30, 0.12, "red", top_r=0.08, seg=20, parent=p, x=0.38, y=1.36, z=-0.12, rx=0.55),
    ]
    lib.join_objects(objs, "attacker_console", parent=p)


def build_tokens() -> None:
    """Reusable moving 3D tokens placed off-stage (hidden until animated in code)."""
    def make_token(name: str, builder) -> None:
        n = lib.node(name, 0.0, -5.0, 0.0)
        objs = builder(n)
        lib.join_objects(objs, f"{name}_mesh", parent=n)

    # Plaintext document
    make_token("item-plain", lambda n: [
        lib.box(0.46, 0.12, 0.34, "white", parent=n, bevel=0.02, segments=1),
        lib.box(0.32, 0.03, 0.05, "ink", parent=n, y=0.12, z=-0.06),
        lib.box(0.26, 0.03, 0.05, "base3", parent=n, y=0.12, z=0.05),
    ])
    # Sealed ciphertext cube
    make_token("item-cipher", lambda n: [
        lib.box(0.36, 0.36, 0.36, "ink", parent=n, bevel=0.05, segments=2),
        lib.box(0.40, 0.08, 0.40, "gold", parent=n, y=0.14, bevel=0.015, segments=1),
    ])
    # Golden key
    make_token("item-key", lambda n: [
        lib.ring(0.16, 0.08, 0.08, "gold", seg=16, parent=n, x=-0.16, y=0.08),
        lib.box(0.36, 0.07, 0.08, "gold", parent=n, x=0.12, y=0.08, bevel=0.01, segments=1),
        lib.box(0.06, 0.07, 0.12, "gold", parent=n, x=0.22, y=0.08, z=0.08),
    ])
    # Digital signature / MAC wax seal
    make_token("item-sig", lambda n: [
        lib.cyl(0.22, 0.12, "court", seg=20, bevel=0.02, parent=n),
        lib.ring(0.18, 0.10, 0.04, "gold", seg=20, parent=n, y=0.12),
    ])
    # Uploaded file crate
    make_token("item-file", lambda n: [
        lib.box(0.40, 0.30, 0.32, "violet", parent=n, bevel=0.04, segments=2),
        lib.box(0.24, 0.08, 0.24, "white", parent=n, y=0.30, bevel=0.01, segments=1),
    ])
    # Red breach / tamper alert octahedron/beacon
    make_token("item-alert", lambda n: [
        lib.cyl(0.24, 0.34, "red", top_r=0.06, seg=6, parent=n),
        lib.ring(0.26, 0.18, 0.06, "mark", seg=16, parent=n, y=0.02),
    ])


def build_traces_and_flows() -> None:
    """Clean routed bus paths linking all 6 stations."""
    routes: dict[str, list[tuple[float, float]]] = {
        "sender-crypto": [(-3.2, 1.5), (-1.85, 1.5)],
        "crypto-db": [(-0.4, 0.35), (-0.4, -0.55), (0.6, -0.55), (0.6, -1.05)],
        "vault-crypto": [(-2.6, -0.95), (-2.6, -0.25), (-1.2, -0.25), (-1.2, 0.35)],
        "vault-db": [(-1.85, -2.2), (-0.15, -2.2)],
        "sender-storage": [(-4.3, 2.7), (-4.3, 3.25), (3.1, 3.25), (3.1, 2.3)],
        "crypto-storage": [(0.65, 1.5), (2.75, 1.5)],
        "db-attacker": [(2.55, -2.1), (3.35, -2.1)],
        "crypto-attacker": [(0.3, 0.35), (0.3, 0.0), (2.6, 0.0), (3.55, -0.95), (3.55, -1.3)],
    }
    for name, pts in routes.items():
        mat_name = "red" if "attacker" in name else "copper"
        lib.trace_and_flow(name, 0, pts, y=0.004, flow_lift=0.03, width=0.06, thickness=0.015, material=mat_name)


def main() -> None:
    lib.reset()
    build_base_mat()
    build_sender()
    build_crypto_engine()
    build_kms_vault()
    build_database()
    build_storage()
    build_attacker()
    build_tokens()
    build_traces_and_flows()
    out = lib.export_glb(lib.OUT_DIR / "crypto-keys.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
