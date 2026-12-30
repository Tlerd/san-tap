# Sân Tập

Web học backend, fullstack, bảo mật và tư duy hệ thống bằng tiếng Việt, chạy trên máy của bạn: từ OOP, MVC tới Docker, Kubernetes và hệ thống phân tán. Mỗi bài đi theo một app đặt sân thể thao.

Giáo trình có 186 bài và 357 bài tập. Có 46 mô phỏng tương tác và 13 mô hình 3D.

Không cần học hết. Trang chủ có bốn hướng: Backend, Fullstack, Bảo mật ứng dụng, Tư duy hệ thống. Mỗi hướng là một danh sách bài theo thứ tự.

## Tải về và dùng ngay

Trang giới thiệu: **https://san-tap-kappa.vercel.app**. Trang tự chọn đúng bản cho máy bạn.

Không cần cài gì. Vào trang [**Releases**](https://github.com/Tlerd/san-tap/releases/latest), tải đúng file cho máy của bạn:

| Máy của bạn | File cần tải |
|---|---|
| Windows | `SanTap-…-windows-amd64.zip` |
| macOS chip Apple (M1, M2, M3, M4…) | `SanTap-…-darwin-arm64.zip` |
| macOS chip Intel | `SanTap-…-darwin-amd64.zip` |
| Linux | `SanTap-…-linux-amd64.zip` |

1. Giải nén file zip (chuột phải, chọn **Extract All** trên Windows; nhấp đúp trên macOS).
2. Mở thư mục `SanTap` vừa giải nén:
   - **Windows:** nhấp đúp `SanTap.exe`. Nếu hiện "Windows protected your PC", bấm **More info**, rồi **Run anyway**.
   - **macOS:** nhấp đúp `Mo San Tap.command`. Lần đầu nếu bị chặn: chuột phải vào file, chọn **Open**, rồi **Open**.
   - **Linux:** mở terminal trong thư mục đó, chạy `./SanTap`.
3. Trình duyệt tự mở http://127.0.0.1:8088. Học xong thì đóng cửa sổ console là tắt.

Tiến độ học lưu riêng trên máy từng người. Có bản mới thì tải về, giải nén thay thư mục cũ: tiến độ vẫn còn.

## Học trên điện thoại

Sân Tập chạy trên máy tính. Điện thoại mở nó qua [Tailscale](https://tailscale.com), một mạng riêng chỉ gồm các thiết bị của bạn, nên dùng được cả khi ra ngoài bằng 4G.

Không mở Sân Tập thẳng ra Internet (ngrok, mở cổng router…): bộ chấm bài chạy code được gửi tới, nên ai vào được web là chạy được code trên máy bạn. Với Tailscale, Sân Tập vẫn chỉ nghe trên chính máy tính, và chỉ thiết bị đăng nhập tài khoản Tailscale của bạn mới vào được.

Làm một lần:

1. Cài Tailscale trên máy tính và điện thoại, đăng nhập **cùng một tài khoản**.
2. Trên máy tính, chạy `tailscale serve --bg 8088`. Lần đầu lệnh này đưa một link để bật Serve cho mạng của bạn; mở link, bật, rồi chạy lại lệnh. Lệnh in ra địa chỉ dạng `https://ten-may.ten-mang.ts.net`.
3. Cho Sân Tập nhận địa chỉ đó (thay bằng tên máy của bạn), rồi mở lại Sân Tập:

   ```
   setx ALLOWED_HOSTS ten-may.ten-mang.ts.net
   ```

   Trên macOS hoặc Linux, đặt `ALLOWED_HOSTS=ten-may.ten-mang.ts.net` trước lệnh chạy.

Sau đó: mở Sân Tập trên máy tính, bật Tailscale trên điện thoại, mở địa chỉ `.ts.net`. Máy tính phải bật và đang chạy Sân Tập. Tiến độ học là một, dù học trên máy nào.

Tắt chia sẻ: `tailscale serve --https=443 off`.

## Mỗi bài có sáu chặng

1. **Đoán**: gặp một sự cố, chọn câu trả lời trước khi đọc, rồi thử trên mô phỏng hoặc mô hình 3D.
2. **Hiểu**: cơ chế, từng bước.
3. **Làm theo**: đi qua code mẫu từng đoạn, xếp lại các dòng, xem dự án thật làm thế nào.
4. **Tự code**: viết Go, SQL, JavaScript, TypeScript, HTML, CSS hoặc file cấu hình. Máy chấm ngay.
5. **Nhớ lại**: trả lời câu hỏi mà không xem bài.
6. **Giải thích**: viết lại bằng lời của bạn.

Sau đó bài vào lịch ôn lặp lại ngắt quãng.

## Lộ trình

| Chặng | Trình độ | Số bài |
|---|---|---|
| Máy tính chạy code thế nào | Nền | 7 |
| Công cụ và nền tảng làm nghề | Nền | 8 |
| Go và lập trình hướng đối tượng | Junior | 9 |
| Web và MVC | Junior | 7 |
| Front-end web từ nền tới chạy thật | Junior | 15 |
| Tổ chức code cho dễ sửa | Middle | 13 |
| Database sâu cho backend | Middle | 10 |
| API tốt và dữ liệu đúng khi có sự cố | Middle | 16 |
| Bảo mật ứng dụng | Middle | 21 |
| Docker, Kubernetes và cloud | Middle | 12 |
| Hệ thống chịu tải | Senior | 22 |
| Dữ liệu trên nhiều máy | Senior | 9 |
| Tư duy hệ thống và thiết kế | Senior | 15 |
| AI trong sản phẩm và trong nghề | Middle | 6 |
| Học từ case study thật | Senior | 11 |
| Dự án tổng hợp | Senior | 5 |

[docs/lo-trinh.md](docs/lo-trinh.md) so giáo trình này với roadmap.sh, OWASP và System Design Primer.

## Chạy từ mã nguồn (cho người phát triển)

Cần Go 1.27 và Node 26.

```
node scripts/start.mjs
```

Mở http://localhost:8088. Lần đầu mất vài phút để build giao diện.

Hoặc chạy bằng Docker, không cần cài Go và Node:

```
docker compose up --build
```

Tiến độ học khi chạy bằng Docker nằm trong volume riêng, không chung với bản chạy trực tiếp.

Kiểm tra mọi thứ: `node scripts/check.mjs`.

Đóng gói bản tải về: `node scripts/release.mjs` (cho máy đang dùng). Đẩy tag `v*` lên GitHub thì workflow `release` đóng gói cho Windows, macOS, Linux và đăng lên Releases.

Trang giới thiệu nằm ở `site/index.html`, một file HTML tĩnh, chạy trên Vercel. Nút tải lấy link từ bản mới nhất trên Releases, nên ra bản mới không phải sửa trang. Sửa trang xong thì đưa lên bằng `cd site` rồi `vercel deploy --prod`.

### Học theo nhóm

Cách dễ nhất là mỗi người tải bản ở mục **Tải về và dùng ngay**. Ai muốn chạy từ mã nguồn:

```
git clone https://github.com/Tlerd/san-tap.git
cd san-tap
node scripts/start.mjs
```

Người học không cần repo MONSPORT: đoạn code trích đã nằm sẵn trong bài. Người viết bài thì clone [MON-Sport](https://github.com/Tlerd/MON-Sport) vào cùng thư mục cha với `san-tap` (hoặc đặt biến `MONSPORT_DIR`), để `verify` kiểm được trích dẫn.

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `server/` | API Go, SQLite, bộ chấm bài |
| `app/` | Giao diện Expo, React Native Web, mô phỏng 2D, mô hình 3D bằng three.js |
| `content/` | Bài học, câu hỏi, bài tập dưới dạng file |
| `deploy/` | Cấu hình Kubernetes để chạy thử |
| `site/` | Trang giới thiệu có nút tải về (Vercel) |
| `docs/contract.md` | Định dạng bài học và API |

## An toàn

Bộ chấm biên dịch và chạy code bạn viết ngay trên máy bạn. Server chỉ nghe ở `127.0.0.1`. Đừng mở cổng này ra mạng ngoài và đừng deploy công khai: ai gọi được API là chạy được code trên máy đó.

## Nguồn

Bài học do dự án tự viết. Cuối mỗi bài có danh sách nguồn: tài liệu chính thức, dự án [MON-Sport](https://github.com/Tlerd/MON-Sport), và link tới bài gốc của 200Lab ở những chỗ tham khảo ý tưởng.
