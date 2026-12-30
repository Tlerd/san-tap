# Mô hình 3D dựng bằng Blender

Các cảnh 3D trong `app/src/scenes3d/` trước đây dựng toàn bằng khối hộp trong code. Từ nay phần hình của mỗi cảnh dựng bằng Blender, xuất ra glTF, còn code cảnh vẫn lo trạng thái, nhãn, camera, nút bấm và chuyển động.

## Quy trình

1. Mỗi cảnh có một script Python trong `app/blender/scenes/<id>.py`. Script dùng các hàm chung trong `app/blender/lib.py`, dựng cảnh từ đầu (không mở file .blend nào), rồi xuất `app/blender/out/<id>.glb`.
2. `node scripts/models.mjs [id...]` chạy Blender ở chế độ nền cho từng script, nén file bằng `gltfpack` (nén meshopt, lượng tử hóa), rồi ghi vào `app/public/models/<id>.glb`. Không có id thì dựng mọi cảnh.
3. File `.glb` đã nén được commit vào repo, để người build web không cần cài Blender. `app/blender/out/` không commit.
4. Blender tìm ở biến `BLENDER`, rồi `C:\Program Files\Blender Foundation\Blender*\blender.exe`, `/Applications/Blender.app/Contents/MacOS/Blender`, rồi `blender` trên PATH.

## Quy ước trong file glTF

- Đơn vị: 1 = 1 đơn vị của cảnh cũ, trục Y hướng lên trong three.js (Blender xuất với +Y up).
- Mỗi bộ phận có thể bấm là một object rỗng (empty) tên `part:<id>`, các mesh của nó là con. `<id>` trùng id bộ phận trong `content.ts`.
- Vật cần code điều khiển (nắp CPU, nhân, quạt…) đặt tên `node:<tên>`.
- Đường tín hiệu là mesh chỉ có cạnh (không có mặt), tên `flow:<kênh>:<số>`; glTF xuất thành đường kẻ (LINES). Code đọc các đỉnh theo thứ tự để chạy xung tín hiệu dọc theo đó. Vệt đồng của đường mạch là mesh riêng, tên `trace:<kênh>:<số>`.
- Vật liệu: Principled BSDF, màu theo bảng màu của Sân Tập (xem `lib.py`), độ nhám và kim loại theo vật thật. Không dùng texture ảnh, trừ khi thật cần; chữ trên linh kiện để code vẽ bằng `decal` như trước.
- Ngân sách: mỗi cảnh dưới 1,5 MB sau nén, dưới khoảng 150 nghìn tam giác, chạy mượt trên điện thoại.

## Trong code

- `SceneDef.model?: string` là id file trong `/models/`. `Stage` tải file trước khi gọi `build`, rồi đưa vào qua `e.gltf`.
- `e.node(name)` trả object theo tên (`part:cpu`, `node:lid`…). `e.flows(channel)` trả các đường tín hiệu của một kênh.
- `e.flow(points, opts)` vẽ xung tín hiệu chạy dọc một đường: bật, tắt, đổi tốc độ, đổi màu. Khi người dùng bật giảm chuyển động (`prefers-reduced-motion`), xung đứng yên và đường sáng lên thay cho chuyển động.
- Nếu tải mô hình lỗi, cảnh rơi về bản chữ (`Fallback`) như khi không có WebGL.
