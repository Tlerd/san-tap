"""Đăng nhập, cấp token và phân quyền cho cảnh `auth-flow`.

part: user, app, auth, api, thief, matrix
node: item-password|otp|code|access|refresh|session|request|deny|data, cell0..8, vault-door
flow: user-app, app-auth, user-auth, app-api, user-thief, thief-auth, thief-app
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import lib  # noqa: E402

SPOT = {"user": (-4.4, 1.2), "app": (-0.4, 1.0), "auth": (-1.6, -2.9), "api": (3.6, -0.6), "thief": (2.6, 3.2)}


def b(w, h, d, m, x, y, z, parent, bevel=0.02, **kw):
    return lib.box(w, h, d, m, x=x, y=y, z=z, parent=parent, bevel=bevel, segments=1, **kw)


def pad(parent, x, z, colour):
    return [lib.cyl(1.15, 0.12, "base", seg=28, bevel=0.03, x=x, y=0.0, z=z, parent=parent),
            lib.ring(1.15, 1.05, 0.015, colour, seg=28, x=x, y=0.12, z=z, parent=parent)]


def figure(parent, x, z, body, hood=False):
    objs = [
        lib.cyl(0.42, 0.95, body, top_r=0.26, seg=18, x=x, y=0.12, z=z, parent=parent),
        lib.cyl(0.29, 0.42, body if hood else "markSoft", top_r=0.24, seg=18, bevel=0.1, x=x, y=1.1, z=z, parent=parent),
    ]
    if hood:
        objs.append(b(0.34, 0.14, 0.05, "plastic_dark", x, 1.24, z + 0.24, parent))
        objs.append(lib.cyl(0.03, 0.03, "red", seg=8, x=x - 0.08, y=1.3, z=z + 0.27, parent=parent))
        objs.append(lib.cyl(0.03, 0.03, "red", seg=8, x=x + 0.08, y=1.3, z=z + 0.27, parent=parent))
    return objs


def build_user() -> None:
    p = lib.part("user")
    x, z = SPOT["user"]
    objs = pad(p, x, z, "violet") + figure(p, x - 0.3, z - 0.1, "violet")
    # điện thoại cầm tay
    objs += [b(0.5, 0.9, 0.08, "plastic", x + 0.45, 0.45, z + 0.35, p, 0.04),
             b(0.42, 0.72, 0.02, "sheet", x + 0.45, 0.54, z + 0.4, p, 0.0),
             b(0.26, 0.07, 0.02, "court", x + 0.45, 0.68, z + 0.42, p, 0.0),
             b(0.3, 0.07, 0.02, "base2", x + 0.45, 0.98, z + 0.42, p, 0.0)]
    lib.join_objects(objs, "user_mesh", parent=p)


def build_app() -> None:
    p = lib.part("app")
    x, z = SPOT["app"]
    objs = pad(p, x, z, "court") + [
        b(1.7, 0.09, 1.15, "alu", x, 0.12, z + 0.1, p, 0.03),
        b(1.45, 0.02, 0.55, "plastic_grey", x, 0.21, z, p, 0.0),
        b(0.45, 0.02, 0.28, "alu_dark", x, 0.21, z + 0.44, p, 0.0),
        b(1.7, 1.15, 0.08, "alu", x, 0.2, z - 0.52, p, 0.04),
        b(1.55, 1.0, 0.02, "sheet", x, 0.28, z - 0.47, p, 0.0),
        b(1.55, 0.2, 0.02, "court", x, 1.08, z - 0.455, p, 0.0),
        b(0.9, 0.12, 0.02, "base2", x - 0.1, 0.78, z - 0.455, p, 0.0),
        b(0.9, 0.12, 0.02, "base2", x - 0.1, 0.56, z - 0.455, p, 0.0),
        b(0.45, 0.14, 0.02, "mark", x + 0.3, 0.36, z - 0.455, p, 0.0),
    ]
    lib.join_objects(objs, "app_mesh", parent=p)


def build_auth() -> None:
    """Máy chủ đăng nhập: két sắt có vô lăng và biển khiên."""
    p = lib.part("auth")
    x, z = SPOT["auth"]
    objs = pad(p, x, z, "ink") + [
        b(1.7, 1.85, 1.3, "ink", x, 0.12, z, p, 0.1),
        b(1.8, 0.12, 1.4, "steel", x, 1.97, z, p, 0.03),
        b(0.65, 0.5, 0.1, "gold", x, 2.09, z + 0.2, p, 0.03),
        lib.cyl(0.32, 0.1, "gold", top_r=0.0, seg=3, x=x, y=2.09, z=z + 0.2, parent=p),
    ]
    lib.join_objects(objs, "auth_mesh", parent=p)
    door = lib.node("vault-door", parent=p)
    d = [b(1.3, 1.45, 0.1, "alu_dark", x, 0.3, z + 0.69, door, 0.06),
         lib.cyl(0.36, 0.08, "chrome", seg=24, x=x, y=1.05, z=z + 0.74, rx=math.pi / 2, parent=door),
         lib.cyl(0.12, 0.14, "steel", seg=12, x=x, y=1.05, z=z + 0.74, rx=math.pi / 2, parent=door),
         b(0.9, 0.08, 0.06, "steel", x, 1.01, z + 0.84, door),
         b(0.08, 0.9, 0.06, "steel", x, 0.6, z + 0.84, door)]
    for i in range(3):
        d.append(b(0.16, 0.16, 0.08, "steel", x - 0.66, 0.5 + i * 0.5, z + 0.7, door))
    lib.join_objects(d, "door_mesh", parent=door)


def build_api() -> None:
    """API: tủ rack với các khay dữ liệu, đèn và khe thông gió."""
    p = lib.part("api")
    x, z = SPOT["api"]
    objs = pad(p, x, z, "court") + [b(1.6, 2.0, 1.2, "plastic", x, 0.12, z, p, 0.07)]
    for i in range(5):
        y = 0.26 + i * 0.36
        objs.append(b(1.42, 0.3, 0.06, "alu_dark", x, y, z + 0.61, p, 0.015))
        for k in range(3):
            objs.append(b(0.26, 0.18, 0.02, "plastic_dark", x - 0.4 + k * 0.3, y + 0.06, z + 0.65, p, 0.0))
        objs.append(b(0.07, 0.07, 0.02, "led_green", x + 0.52, y + 0.12, z + 0.65, p, 0.0))
        objs.append(b(0.07, 0.07, 0.02, "mark", x + 0.62, y + 0.12, z + 0.65, p, 0.0))
    lib.join_objects(objs, "api_mesh", parent=p)


def build_thief() -> None:
    p = lib.part("thief")
    x, z = SPOT["thief"]
    objs = pad(p, x, z, "red") + figure(p, x, z - 0.1, "chip", hood=True)
    objs += [b(0.8, 0.06, 0.55, "plastic_dark", x + 0.3, 0.12, z + 0.45, p),
             b(0.8, 0.5, 0.05, "plastic_dark", x + 0.3, 0.16, z + 0.72, p),
             b(0.2, 0.2, 0.02, "red", x + 0.3, 0.33, z + 0.76, p, 0.0)]
    lib.join_objects(objs, "thief_mesh", parent=p)


def build_matrix() -> None:
    """Bảng quyền 3 x 3: hàng là người, cột là việc."""
    p = lib.part("matrix")
    x, z = 2.3, -3.6
    for dx in (-1.3, 1.3):
        b(0.12, 0.8, 0.12, "steel", x + dx, 0.0, z - 0.05, p)
    objs = [b(3.2, 0.1, 0.7, "alu_dark", x, 0.0, z, p, 0.03),
            b(3.0, 2.3, 0.14, "base2", x, 0.8, z - 0.05, p, 0.05),
            b(2.84, 2.14, 0.02, "sheet", x, 0.88, z + 0.03, p, 0.0)]
    for r in range(3):
        y = 2.38 - r * 0.62
        objs.append(lib.cyl(0.13, 0.05, ("violet", "court", "steel")[r], seg=14, x=x - 1.15, y=y + 0.22, z=z + 0.04, rx=math.pi / 2, parent=p))
        objs.append(b(0.3, 0.18, 0.03, ("violet", "court", "steel")[r], x - 1.15, y - 0.02, z + 0.07, p))
    for c in range(3):
        for d in range(c + 1):
            objs.append(b(0.1, 0.1, 0.03, "ink", x - 0.45 + c * 0.66 + (d - c / 2) * 0.14, 2.87, z + 0.05, p, 0.0))
    lib.join_objects(objs, "matrix_mesh", parent=p)
    for r in range(3):
        for c in range(3):
            n = lib.node(f"cell{r * 3 + c}", parent=p)
            b(0.56, 0.5, 0.06, "base", x - 0.45 + c * 0.66, 2.3 - r * 0.62, z + 0.07, n, 0.02)


def item(name: str):
    return lib.node(f"item-{name}", 0, 0, 0)


def build_items() -> None:
    """Các món đi trên đường dây, dựng quanh gốc toạ độ."""
    n = item("password")  # chìa khoá
    lib.join_objects([
        lib.ring(0.24, 0.11, 0.09, "gold", seg=18, x=-0.3, parent=n),
        b(0.55, 0.09, 0.09, "gold", 0.18, 0, 0, n),
        b(0.08, 0.09, 0.16, "gold", 0.28, 0, 0.11, n),
        b(0.08, 0.09, 0.16, "gold", 0.42, 0, 0.11, n)], "key_mesh", parent=n)
    n = item("otp")  # thiết bị xác thực
    o = [b(0.5, 0.12, 0.72, "court", 0, 0, 0, n, 0.08), b(0.38, 0.02, 0.24, "sheet", 0, 0.12, -0.14, n, 0.0)]
    o += [b(0.07, 0.02, 0.07, "silk", -0.11 + (i % 3) * 0.11, 0.12, 0.1 + (i // 3) * 0.11, n, 0.0) for i in range(6)]
    lib.join_objects(o, "otp_mesh", parent=n)
    n = item("code")  # phiếu dùng một lần
    o = [b(0.8, 0.08, 0.46, "mark", 0, 0, 0, n, 0.02)]
    o += [b(0.05, 0.02, 0.28, "chip", -0.26 + i * 0.09 + (i % 2) * 0.02, 0.08, 0, n, 0.0) for i in range(6)]
    lib.join_objects(o, "code_mesh", parent=n)
    n = item("access")  # thẻ ra vào ngắn hạn
    lib.join_objects([b(0.82, 0.08, 0.52, "leaf", 0, 0, 0, n, 0.03), b(0.18, 0.02, 0.14, "gold", -0.22, 0.08, -0.04, n, 0.0),
                      b(0.34, 0.015, 0.05, "white", 0.14, 0.08, -0.08, n, 0.0), b(0.34, 0.015, 0.05, "white", 0.14, 0.08, 0.06, n, 0.0),
                      b(0.82, 0.015, 0.08, "court", 0, 0.08, 0.2, n, 0.0)], "access_mesh", parent=n)
    n = item("refresh")  # thẻ dài hạn
    lib.join_objects([b(0.82, 0.08, 0.52, "violet", 0, 0, 0, n, 0.03), lib.ring(0.15, 0.09, 0.02, "white", seg=14, x=-0.18, y=0.08, parent=n),
                      b(0.3, 0.015, 0.05, "white", 0.18, 0.08, 0.0, n, 0.0), b(0.82, 0.015, 0.08, "ink", 0, 0.08, 0.2, n, 0.0)], "refresh_mesh", parent=n)
    n = item("session")  # cookie
    o = [lib.cyl(0.33, 0.13, "copper", seg=20, bevel=0.04, parent=n)]
    o += [lib.cyl(0.055, 0.03, "chip", seg=8, x=a, y=0.12, z=c, parent=n) for a, c in ((-0.14, -0.08), (0.12, -0.13), (0.02, 0.08), (0.17, 0.09), (-0.12, 0.17))]
    lib.join_objects(o, "cookie_mesh", parent=n)
    n = item("request")  # phong bì
    lib.join_objects([b(0.78, 0.1, 0.52, "sheet", 0, 0, 0, n, 0.02), b(0.5, 0.02, 0.045, "base3", -0.18, 0.1, -0.1, n, 0.0, ry=-0.55),
                      b(0.5, 0.02, 0.045, "base3", 0.18, 0.1, -0.1, n, 0.0, ry=0.55), b(0.16, 0.03, 0.14, "court", 0.24, 0.1, 0.14, n, 0.0),
                      b(0.82, 0.04, 0.56, "base2", 0, -0.02, 0, n, 0.0)], "letter_mesh", parent=n)
    n = item("deny")  # dấu chặn
    lib.join_objects([lib.cyl(0.38, 0.1, "red", seg=8, parent=n), b(0.52, 0.03, 0.11, "white", 0, 0.1, 0, n, 0.0, ry=math.pi / 4),
                      b(0.52, 0.03, 0.11, "white", 0, 0.1, 0, n, 0.0, ry=-math.pi / 4)], "deny_mesh", parent=n)
    n = item("data")  # hồ sơ trả về
    lib.join_objects([b(0.72, 0.07, 0.54, "gold", 0, 0, 0, n, 0.02), b(0.3, 0.07, 0.1, "gold", -0.18, 0, -0.3, n, 0.02),
                      b(0.62, 0.05, 0.44, "sheet", 0.03, 0.07, 0.02, n, 0.01), b(0.4, 0.015, 0.05, "ink", 0, 0.12, -0.04, n, 0.0),
                      b(0.3, 0.015, 0.05, "base3", -0.05, 0.12, 0.1, n, 0.0)], "folder_mesh", parent=n)


def build_links() -> None:
    def link(a, c, bend=(0.0, 0.0)):
        ax, az = SPOT[a]
        cx, cz = SPOT[c]
        dx, dz = cx - ax, cz - az
        ln = math.hypot(dx, dz)
        ux, uz = dx / ln, dz / ln
        p0 = (ax + ux * 1.2, az + uz * 1.2)
        p1 = (cx - ux * 1.2, cz - uz * 1.2)
        mid = ((p0[0] + p1[0]) / 2 + bend[0], (p0[1] + p1[1]) / 2 + bend[1])
        lib.trace_and_flow(f"{a}-{c}", 0, [p0, mid, p1], y=0.015, width=0.09, material="red" if "thief" in (a, c) else "steel")

    link("user", "app")
    link("app", "auth")
    link("user", "auth", (-0.7, -0.6))
    link("app", "api")
    link("user", "thief", (0.0, 1.0))
    link("thief", "auth", (-1.2, 0.0))
    link("thief", "app")


def main() -> None:
    lib.reset()
    build_user()
    build_app()
    build_auth()
    build_api()
    build_thief()
    build_matrix()
    build_items()
    build_links()
    print(f"Exported {lib.export_glb(lib.OUT_DIR / 'auth-flow.glb')}")


if __name__ == "__main__":
    main()
