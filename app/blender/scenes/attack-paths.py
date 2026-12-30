"""Attack paths and layered defence gauntlet scene (`attack-paths`).

Generates app/blender/out/attack-paths.glb with:
- Pickable parts: attacker, browser, gateway, api, interpreter, victim
- Controllable nodes:
  - node:gate-csp (browser output-encoding / CSP barrier)
  - node:gate-origin (gateway CORS preflight / CSRF Origin barrier)
  - node:gate-dto (API strict DTO / BOLA / limit barrier)
  - node:gate-param (interpreter parameterized query / os.OpenInRoot barrier)
  - node:breach-beacon (status dome on victim data)
  - node:cookie-jar (cookie token beside browser)
  - node:payload-bad, node:payload-safe, node:payload-blocked, node:payload-preflight
- Traces & flow polylines:
  - atk-gw, gw-api, api-interp, interp-victim, atk-browser, browser-gw, browser-victim, api-victim
"""

from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402


def build_floor() -> None:
    objs = []
    # Defence-boundary dashed lane lines across the corridor
    for bx in (-3.25, 0.0, 3.25):
        for k in range(6):
            objs.append(lib.box(0.05, 0.01, 0.85, "base3", x=bx, y=0.0, z=-3.3 + k * 1.32))
    lib.join_objects(objs, "attack_floor")


def build_attacker() -> None:
    """Malicious input source / untrusted site on far left."""
    p = lib.part("attacker", -4.9, 0.0, 0.0)
    objs = [
        lib.box(2.0, 0.16, 2.2, "plastic_dark", parent=p, y=0.0, bevel=0.04, segments=2),
        # Dark terminal tower
        lib.box(1.42, 1.02, 1.56, "chip", parent=p, x=-0.08, y=0.16, bevel=0.06, segments=2),
        # Red alert accent crown
        lib.box(1.48, 0.10, 1.62, "red", parent=p, x=-0.08, y=1.12, bevel=0.02, segments=1),
        # Front console screen facing +Z viewer
        lib.box(1.12, 0.56, 0.06, "plastic", parent=p, x=-0.08, y=0.38, z=0.78, bevel=0.015, segments=1),
        lib.box(0.96, 0.42, 0.04, "redSoft", parent=p, x=-0.08, y=0.45, z=0.81),
        # Payload emitter face on +X
        lib.box(0.08, 0.52, 0.92, "redSoft", parent=p, x=0.64, y=0.44, z=0.0),
        # Dual signal launcher prongs
        lib.cyl(0.07, 0.56, "steel", seg=14, parent=p, x=-0.35, y=1.22, z=-0.42),
        lib.cyl(0.07, 0.56, "steel", seg=14, parent=p, x=-0.35, y=1.22, z=0.42),
        lib.cyl(0.14, 0.10, "red", seg=16, parent=p, x=-0.35, y=1.76, z=-0.42),
        lib.cyl(0.14, 0.10, "red", seg=16, parent=p, x=-0.35, y=1.76, z=0.42),
    ]
    lib.join_objects(objs, "attacker_station", parent=p)


def build_browser() -> None:
    """Victim browser monitor + cookie jar + CSP/encoding shield gate on front-left."""
    p = lib.part("browser", -1.7, 0.0, 2.2)
    objs = [
        lib.box(2.3, 0.16, 1.9, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Monitor stand
        lib.box(0.76, 0.10, 0.56, "alu_dark", parent=p, x=-0.15, y=0.16, z=-0.12, bevel=0.02, segments=1),
        lib.box(0.24, 0.42, 0.16, "alu", parent=p, x=-0.15, y=0.22, z=-0.22, bevel=0.02, segments=1),
        # Wide desktop browser frame
        lib.box(1.56, 1.02, 0.14, "plastic", parent=p, x=-0.15, y=0.52, z=-0.14, bevel=0.04, segments=2),
        # Screen glass
        lib.box(1.40, 0.78, 0.04, "white", parent=p, x=-0.15, y=0.60, z=-0.06),
        # Browser address bar strip
        lib.box(1.40, 0.12, 0.05, "inkSoft", parent=p, x=-0.15, y=1.34, z=-0.06),
        # Window dots
        lib.cyl(0.03, 0.04, "red", seg=10, parent=p, x=-0.72, y=1.40, z=-0.03, rx=math.pi * 0.5),
        lib.cyl(0.03, 0.04, "mark", seg=10, parent=p, x=-0.62, y=1.40, z=-0.03, rx=math.pi * 0.5),
        lib.cyl(0.03, 0.04, "court", seg=10, parent=p, x=-0.52, y=1.40, z=-0.03, rx=math.pi * 0.5),
    ]
    lib.join_objects(objs, "browser_monitor", parent=p)

    # Cookie jar sitting beside monitor (`node:cookie-jar`)
    jar = lib.node("cookie-jar", 0.84, 0.16, 0.25, parent=p)
    lib.join_objects([
        lib.cyl(0.24, 0.44, "mark", seg=20, bevel=0.03, parent=jar),
        lib.cyl(0.26, 0.09, "gold", seg=20, bevel=0.02, parent=jar, y=0.42),
    ], "cookie_jar_mesh", parent=jar)

    # Browser CSP / output-encoding shield gate (`node:gate-csp`)
    gate = lib.node("gate-csp", -1.24, 0.16, 0.10, parent=p)
    lib.join_objects([
        lib.box(0.18, 1.18, 1.24, "court", parent=gate, y=0.0, bevel=0.03, segments=1),
        lib.box(0.22, 0.14, 1.10, "mint", parent=gate, y=0.92, bevel=0.015, segments=1),
    ], "gate_csp_mesh", parent=gate)


def build_gateway() -> None:
    """CORS & CSRF Origin inspection portal on back-left."""
    p = lib.part("gateway", -1.6, 0.0, -1.9)
    objs = [
        lib.box(2.1, 0.16, 2.0, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Twin checkpoint pillars + overhead lintel
        lib.box(0.42, 1.48, 0.34, "alu_dark", parent=p, x=0.0, y=0.16, z=-0.72, bevel=0.03, segments=2),
        lib.box(0.42, 1.48, 0.34, "alu_dark", parent=p, x=0.0, y=0.16, z=0.72, bevel=0.03, segments=2),
        lib.box(0.54, 0.30, 1.88, "ink", parent=p, x=0.0, y=1.52, z=0.0, bevel=0.04, segments=2),
        # Inspection scanner lights on lintel
        lib.box(0.12, 0.10, 0.28, "mark", parent=p, x=-0.26, y=1.60, z=-0.42),
        lib.box(0.12, 0.10, 0.28, "mint", parent=p, x=-0.26, y=1.60, z=0.42),
        # Small origin-policy terminal beside pillar
        lib.box(0.52, 0.56, 0.44, "steel", parent=p, x=-0.56, y=0.16, z=-0.56, bevel=0.03, segments=1),
    ]
    lib.join_objects(objs, "gateway_arch", parent=p)

    # Movable barrier slab inside the arch (`node:gate-origin`)
    gate = lib.node("gate-origin", 0.0, 0.16, 0.0, parent=p)
    lib.join_objects([
        lib.box(0.16, 1.26, 1.12, "court", parent=gate, y=0.0, bevel=0.025, segments=1),
        lib.box(0.20, 0.12, 0.96, "gold", parent=gate, y=0.60, bevel=0.01, segments=1),
    ], "gate_origin_mesh", parent=gate)


def build_api_server() -> None:
    """API server blade + strict DTO & rate-limit shield in center-right."""
    p = lib.part("api", 1.6, 0.0, -0.2)
    objs = [
        lib.box(2.1, 0.16, 2.2, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # 4U server chassis stack
        lib.box(1.48, 1.44, 1.54, "alu", parent=p, x=0.12, y=0.16, bevel=0.05, segments=2),
        # 3 front blade trays facing +Z viewer + LEDs
        lib.box(1.22, 0.28, 0.08, "chip", parent=p, x=0.12, y=0.30, z=0.77, bevel=0.015, segments=1),
        lib.box(1.22, 0.28, 0.08, "chip", parent=p, x=0.12, y=0.72, z=0.77, bevel=0.015, segments=1),
        lib.box(1.22, 0.28, 0.08, "chip", parent=p, x=0.12, y=1.14, z=0.77, bevel=0.015, segments=1),
        lib.box(0.12, 0.07, 0.04, "led_green", parent=p, x=-0.34, y=0.40, z=0.81),
        lib.box(0.12, 0.07, 0.04, "led_green", parent=p, x=-0.34, y=0.82, z=0.81),
        lib.box(0.12, 0.07, 0.04, "mark", parent=p, x=-0.34, y=1.24, z=0.81),
        # Input port bezel facing -X
        lib.box(0.08, 0.30, 1.32, "chip", parent=p, x=-0.62, y=0.30, bevel=0.015, segments=1),
        lib.box(0.08, 0.30, 1.32, "chip", parent=p, x=-0.62, y=0.72, bevel=0.015, segments=1),
        lib.box(0.08, 0.30, 1.32, "chip", parent=p, x=-0.62, y=1.14, bevel=0.015, segments=1),
        # Top cap accent
        lib.box(1.32, 0.10, 1.36, "violet", parent=p, x=0.12, y=1.60, bevel=0.025, segments=1),
    ]
    lib.join_objects(objs, "api_server_mesh", parent=p)

    # DTO / authorization / limit barrier on input face (`node:gate-dto`)
    gate = lib.node("gate-dto", -0.88, 0.16, 0.0, parent=p)
    lib.join_objects([
        lib.box(0.18, 1.28, 1.34, "court", parent=gate, y=0.0, bevel=0.03, segments=1),
        lib.box(0.22, 0.14, 1.18, "mint", parent=gate, y=0.88, bevel=0.015, segments=1),
    ], "gate_dto_mesh", parent=gate)


def build_interpreter() -> None:
    """Backend SQL database + OS filesystem rack on far right-back."""
    p = lib.part("interpreter", 4.8, 0.0, -1.8)
    objs = [
        lib.box(2.2, 0.16, 2.2, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # 3-layer SQL database cylinders (left half of station)
        lib.cyl(0.46, 0.34, "ink", seg=24, bevel=0.03, parent=p, x=-0.16, y=0.16, z=-0.42),
        lib.cyl(0.46, 0.34, "ink", seg=24, bevel=0.03, parent=p, x=-0.16, y=0.56, z=-0.42),
        lib.cyl(0.46, 0.34, "ink", seg=24, bevel=0.03, parent=p, x=-0.16, y=0.96, z=-0.42),
        lib.cyl(0.38, 1.10, "base3", seg=20, parent=p, x=-0.16, y=0.20, z=-0.42),
        # OS Filesystem folder rack (right-front half)
        lib.box(0.86, 0.96, 0.68, "steel", parent=p, x=0.46, y=0.16, z=0.48, bevel=0.03, segments=1),
        lib.box(0.70, 0.16, 0.10, "mark", parent=p, x=0.46, y=0.34, z=0.82),
        lib.box(0.70, 0.16, 0.10, "mark", parent=p, x=0.46, y=0.60, z=0.82),
        lib.box(0.70, 0.16, 0.10, "mark", parent=p, x=0.46, y=0.86, z=0.82),
    ]
    lib.join_objects(objs, "interpreter_mesh", parent=p)

    # Parameterized / os.OpenInRoot shield wall (`node:gate-param`)
    gate = lib.node("gate-param", -1.04, 0.16, 0.0, parent=p)
    lib.join_objects([
        lib.box(0.18, 1.24, 1.38, "court", parent=gate, y=0.0, bevel=0.03, segments=1),
        lib.box(0.22, 0.14, 1.20, "gold", parent=gate, y=0.72, bevel=0.015, segments=1),
    ], "gate_param_mesh", parent=gate)


def build_victim_data() -> None:
    """Protected booking records & admin session jewel on far right-front."""
    p = lib.part("victim", 4.8, 0.0, 2.0)
    objs = [
        lib.box(2.0, 0.16, 1.8, "base2", parent=p, y=0.0, bevel=0.04, segments=2),
        # Vaulted pedestal
        lib.box(1.48, 0.56, 1.28, "alu", parent=p, y=0.16, bevel=0.05, segments=2),
        # Golden booking ledger slabs stacked neatly
        lib.box(1.06, 0.14, 0.84, "gold", parent=p, y=0.72, bevel=0.025, segments=1),
        lib.box(0.96, 0.14, 0.74, "white", parent=p, y=0.86, bevel=0.02, segments=1),
        lib.box(0.86, 0.14, 0.64, "gold", parent=p, y=1.00, bevel=0.02, segments=1),
    ]
    lib.join_objects(objs, "victim_pedestal", parent=p)

    # Status / breach beacon dome (`node:breach-beacon`)
    beacon = lib.node("breach-beacon", 0.0, 1.16, 0.0, parent=p)
    lib.cyl(0.24, 0.30, "court", top_r=0.18, seg=22, bevel=0.04, parent=beacon, name="breach_beacon_mesh")


def build_payloads() -> None:
    """Reusable moving payload tokens hidden under floor until animated."""
    def make_tok(name: str, builder) -> None:
        n = lib.node(name, 0.0, -5.0, 0.0)
        lib.join_objects(builder(n), f"{name}_mesh", parent=n)

    # Malicious red payload spike cube
    make_tok("payload-bad", lambda n: [
        lib.box(0.38, 0.34, 0.38, "red", parent=n, bevel=0.05, segments=2),
        lib.cyl(0.14, 0.18, "mark", top_r=0.02, seg=8, parent=n, y=0.34),
    ])
    # Sanitized / safe data packet
    make_tok("payload-safe", lambda n: [
        lib.box(0.36, 0.28, 0.36, "court", parent=n, bevel=0.05, segments=2),
        lib.box(0.24, 0.06, 0.24, "white", parent=n, y=0.28),
    ])
    # Blocked / bounced amber shield badge
    make_tok("payload-blocked", lambda n: [
        lib.cyl(0.26, 0.12, "mark", seg=16, bevel=0.02, parent=n),
        lib.box(0.36, 0.06, 0.08, "red", parent=n, y=0.12, ry=math.pi * 0.25),
        lib.box(0.36, 0.06, 0.08, "red", parent=n, y=0.12, ry=-math.pi * 0.25),
    ])
    # OPTIONS preflight probe ring
    make_tok("payload-preflight", lambda n: [
        lib.ring(0.26, 0.14, 0.12, "violet", seg=20, parent=n),
        lib.cyl(0.10, 0.16, "gold", seg=14, parent=n),
    ])


def build_traces_and_flows() -> None:
    routes: dict[str, list[tuple[float, float]]] = {
        "atk-gw": [(-3.8, -0.55), (-3.1, -0.55), (-2.6, -1.9), (-2.1, -1.9)],
        "gw-api": [(-0.55, -1.9), (0.05, -1.9), (0.35, -0.4), (0.65, -0.4)],
        "api-interp": [(2.65, -0.4), (3.1, -0.4), (3.4, -1.8), (3.7, -1.8)],
        "interp-victim": [(4.8, -0.65), (4.8, 1.05)],
        "atk-browser": [(-3.8, 0.55), (-3.1, 2.2), (-2.85, 2.2)],
        "browser-gw": [(-1.6, 1.15), (-1.6, -0.85)],
        "browser-victim": [(-0.5, 2.2), (3.75, 2.2)],
        "api-victim": [(2.65, 0.25), (3.25, 0.25), (3.65, 1.55), (3.85, 1.55)],
    }
    for name, pts in routes.items():
        mat_name = "red" if name.startswith("atk-") else "copper"
        lib.trace_and_flow(name, 0, pts, y=0.004, flow_lift=0.03, width=0.06, thickness=0.015, material=mat_name)


def main() -> None:
    lib.reset()
    build_floor()
    build_attacker()
    build_browser()
    build_gateway()
    build_api_server()
    build_interpreter()
    build_victim_data()
    build_payloads()
    build_traces_and_flows()
    out = lib.export_glb(lib.OUT_DIR / "attack-paths.glb")
    print(f"Exported {out}")


if __name__ == "__main__":
    main()
