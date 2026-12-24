# Sân Tập

Web học lập trình backend bằng tiếng Việt, chạy trên máy của bạn: từ OOP, MVC tới Docker, Kubernetes và hệ thống phân tán. Mỗi bài đi theo một app đặt sân thể thao.

Giáo trình có 80 bài và 143 bài tập. Có 23 mô phỏng tương tác và 11 mô hình 3D.

## Mỗi bài có sáu chặng

1. **Đoán**: gặp một sự cố, chọn câu trả lời trước khi đọc, rồi thử trên mô phỏng hoặc mô hình 3D.
2. **Hiểu**: cơ chế, từng bước.
3. **Làm theo**: đi qua code mẫu từng đoạn, xếp lại các dòng, xem dự án thật làm thế nào.
4. **Tự code**: viết Go, SQL, JavaScript, Dockerfile hoặc YAML. Máy chấm ngay.
5. **Nhớ lại**: trả lời câu hỏi mà không xem bài.
6. **Giải thích**: viết lại bằng lời của bạn.

Sau đó bài vào lịch ôn lặp lại ngắt quãng.

## Lộ trình

| Chặng | Trình độ |
|---|---|
| Máy tính chạy code thế nào | Nền |
| Go và lập trình hướng đối tượng | Junior |
| Web và MVC | Junior |
| Tổ chức code cho dễ sửa | Middle |
| API tốt và dữ liệu đúng khi có sự cố | Middle |
| Docker, Kubernetes và cloud | Middle |
| Hệ thống chịu tải | Senior |
| Dữ liệu trên nhiều máy | Senior |

## Chạy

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

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `server/` | API Go, SQLite, bộ chấm bài |
| `app/` | Giao diện Expo, React Native Web, mô phỏng 2D, mô hình 3D bằng three.js |
| `content/` | Bài học, câu hỏi, bài tập dưới dạng file |
| `deploy/` | Cấu hình Kubernetes để chạy thử |
| `docs/contract.md` | Định dạng bài học và API |

## An toàn

Bộ chấm biên dịch và chạy code bạn viết ngay trên máy bạn. Server chỉ nghe ở `127.0.0.1`. Đừng mở cổng này ra mạng ngoài và đừng deploy công khai: ai gọi được API là chạy được code trên máy đó.

## Nguồn

Bài học do dự án tự viết. Cuối mỗi bài có danh sách nguồn: tài liệu chính thức, dự án [MON-Sport](https://github.com/Tlerd/MON-Sport), và link tới bài gốc của 200Lab ở những chỗ tham khảo ý tưởng.
