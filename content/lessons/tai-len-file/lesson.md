# doan

## Ảnh sân hóa ra là một trang web

Đây là một app đặt sân **giả định**. Chủ sân tải ảnh sân. Server kiểm đuôi và header `Content-Type`, rồi lưu vào thư mục `public` cùng domain với app.

```go title="upload_v1.go"
if header.Header.Get("Content-Type") != "image/png" {
	return ErrType
}
os.WriteFile(filepath.Join("public", header.Filename), data, 0o644)
```

Một tài khoản gửi file tên `san.html`, khai `Content-Type: image/png`. Bên trong là HTML có script. Họ gửi link `https://santap.example/san.html` cho quản trị viên.

:::predict
q: Quản trị viên đang đăng nhập bấm vào link. Chuyện gì xảy ra?
- Trình duyệt hiện ảnh vỡ, vì server đã kiểm là `image/png`
- Trình duyệt tải file về máy, vì file đến từ người dùng
* Script chạy trên origin của app, dưới phiên của quản trị viên
- Server từ chối phục vụ file có đuôi khác với kiểu đã khai
why: `Content-Type` lúc tải lên do **client** tự khai. Lúc phục vụ, server đoán kiểu theo đuôi `.html` và trình duyệt chạy nó. Đây là XSS lưu sẵn đi qua đường file.
:::

:::sim threat-dfd
Bấm "Kho file" rồi bật "File riêng tư, link có hạn" và "Rate limit và giới hạn cỡ". Xem điểm của từng mối đe dọa đổi ra sao. Sim không mô hình việc kiểm nội dung file.
:::

# hieu

## Giả sử mọi thứ về file đều do người lạ chọn

Tên file, đuôi, `Content-Type`, nội dung, kích thước: tất cả đến từ client. OWASP khuyên nhiều lớp, vì mỗi lớp riêng lẻ đều qua mặt được.

## Chặn cỡ trước khi đọc

Bọc body bằng `http.MaxBytesReader` **trước** khi phân tích form. Đọc quá trần thì lỗi ngay, không nạp hết vào RAM. Đặt thêm trần số file mỗi request, và hạn mức mỗi người. Proxy phía trước cũng cần trần riêng.

Cỡ không phải là trần duy nhất. Một client gửi nhỏ giọt có thể giữ kết nối rất lâu, nên đặt thêm thời hạn đọc cho server. Các trần này nên được viết ra: ASVS 5.0 yêu cầu 5.1.1 đòi tài liệu nêu kiểu file được nhận, đuôi mong đợi và cỡ tối đa.

## Kiểm kiểu bằng nội dung, theo danh sách cho phép

Nhiều định dạng mở đầu bằng vài byte cố định, gọi là **magic bytes**. PNG bắt đầu bằng `\x89PNG`. `http.DetectContentType` đoán kiểu từ tối đa 512 byte đầu.

Đoán đúng chưa chắc an toàn: một file có thể mở đầu như ảnh và kèm thứ khác ở sau. Với ảnh, cách chắc hơn là **giải mã rồi mã hóa lại**. File mới chỉ chứa điểm ảnh, bỏ phần đuôi thừa và siêu dữ liệu như vị trí chụp. Đừng nhận SVG nếu không thật cần: nó là XML và chứa được script.

## Ảnh nhỏ, bộ nhớ lớn

File PNG vài KB có thể khai kích thước 20.000 × 20.000. Giải mã với 4 byte mỗi điểm cần khoảng **1,6 GB** RAM. Tài liệu gói `image` của Go dặn gọi `DecodeConfig` để đọc kích thước từ header, rồi mới quyết định `Decode`. ASVS 5.0 có yêu cầu 5.2.6 về trần điểm ảnh.

## File nén

**Zip bomb** là file nén nhỏ bung ra rất lớn. Ngoài ra, tên trong file zip do người tạo chọn: `../../x` có thể ghi ra ngoài thư mục (gọi là zip slip), và zip còn chứa được symlink. Khi giải nén:

- giới hạn **số file** và **tổng số byte thật** đọc ra;
- từ chối tên tuyệt đối, tên chứa `..` và symlink;
- không nhận zip nếu tính năng không cần.

## Tên và nơi cất

Tên lưu do **server** đặt, ngẫu nhiên, đuôi suy ra từ kiểu đã kiểm. Tên gốc chỉ là dữ liệu để hiển thị, lưu trong database và mã hóa khi in.

Cất file ngoài thư mục phục vụ web, hoặc trong **object storage** (kho file dạng khóa và giá trị). Phục vụ file người dùng từ một **origin riêng**, để nội dung lạ không chạm được cookie của app. Kèm `X-Content-Type-Options: nosniff`, và `Content-Disposition: attachment` khi không cần xem trong trang.

## Quét mã độc

File tải lên nên vào trạng thái `quarantine`. Một worker lấy từ hàng đợi, quét bằng antivirus, rồi đổi sang `ready` hoặc `rejected`. Chỉ file `ready` mới tải xuống được. Quét lỗi thì giữ nguyên `quarantine`.

Đừng cho rằng quét sạch nghĩa là an toàn: antivirus chỉ nhận ra một phần mã độc. Các lớp kiểm kiểu, mã hóa lại và origin riêng vẫn phải giữ. ASVS 5.0 xếp việc quét file từ nguồn chưa tin ở yêu cầu 5.4.3, mức 2.

## Tải xuống riêng tư và URL ký sẵn

File riêng, ví dụ giấy phép của chủ sân, phải kiểm quyền rồi mới đưa. **Signed URL** (URL ký sẵn) cho client tải hay gửi thẳng tới kho, không qua server của bạn. Ai cầm URL đều dùng được tới khi hết hạn. Vì vậy:

- cấp sau khi đã kiểm quyền, sống ngắn, ví dụ 5 phút (số ví dụ);
- mỗi URL một đối tượng, tên do server đặt;
- không ghi URL đầy đủ vào log.

Khi client gửi thẳng lên kho, server không thấy nội dung. Với Cloud Storage, **policy document** của form POST có điều kiện `content-length-range` để kho tự chặn cỡ. Sau đó vẫn phải kiểm nội dung trước khi coi file là dùng được.

:::scene crypto-keys {"mode": "upload", "uploadDefense": "full-pipeline", "fileKind": "polyglot-html"}
Thử gửi `san.html` giả ảnh qua hai lớp kiểm, rồi đổi sang ảnh sân hợp lệ để xem luồng quarantine và cấp signed URL.
:::

:::key
Trần ở mọi chỗ, kiểm bằng nội dung, mã hóa lại, tên do server đặt, cất và phục vụ tách khỏi app.
:::

# lam-theo

## Nhận một ảnh trong Go

:::walk go upload.go
func (h *Handler) Upload(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 2<<20)
	f, _, err := r.FormFile("photo")
	if err != nil {
		http.Error(w, "File không hợp lệ", http.StatusBadRequest)
		return
	}
	defer f.Close()
	cfg, format, err := image.DecodeConfig(f)
	if err != nil || format != "png" && format != "jpeg" || cfg.Width*cfg.Height > 20_000_000 {
		http.Error(w, "Chỉ nhận ảnh PNG, JPEG vừa phải", http.StatusBadRequest)
		return
	}
	if _, err := f.Seek(0, io.SeekStart); err != nil {
		http.Error(w, "Lỗi đọc file", http.StatusInternalServerError)
		return
	}
	img, _, err := image.Decode(f)
	if err != nil {
		http.Error(w, "Ảnh hỏng", http.StatusBadRequest)
		return
	}
	h.store.SaveJPEG(r.Context(), rand.Text()+".jpg", img)
}
---
2 | Trần 2 MB (số ví dụ) đặt trước khi đọc form.
3 | Bỏ qua tên và header file của client.
9-13 | Đọc kích thước trước. Định dạng nằm ngoài danh sách thì từ chối. Trần 20 triệu điểm ảnh là số ví dụ.
14-17 | Quay về đầu file để giải mã đầy đủ.
23 | Tên ngẫu nhiên. `SaveJPEG` mã hóa lại từ điểm ảnh.
:::

Gói `image` chỉ nhận định dạng đã đăng ký, bằng cách import `image/png` và `image/jpeg`.

:::parsons go
prompt: Xếp các bước cấp link tải một giấy tờ riêng tư.
userID := userFrom(r.Context())
doc, err := repo.DocumentOwned(r.Context(), r.PathValue("id"), userID)
if err != nil { http.NotFound(w, r); return }
if doc.Status != "ready" { http.NotFound(w, r); return }
url, err := store.SignedURL(doc.ObjectName, 5*time.Minute)
if err != nil { http.Error(w, "Thử lại sau", 500); return }
http.Redirect(w, r, url, http.StatusSeeOther)
:::

Thử các lớp này bằng file giả do bạn tạo, trên server của bạn. Tải file thử vào hệ thống người khác cần giấy phép bằng văn bản.

:::monsport apps/api/src/serve-web.ts
MONSPORT hiện không có đường nhận file: tìm trong `apps/api/src`, `apps/web/src`, `apps/mobile/src` không thấy phần tải lên. File tĩnh được phục vụ từ thư mục bản build đã cấu hình:

```ts
app.useStaticAssets(dir);
```

Nếu sau này thêm ảnh sân, đừng ghi file người dùng vào thư mục này.
:::

:::pitfall Tin đuôi hoặc `Content-Type`
Cả hai do client chọn. Chúng chỉ là bước lọc nhanh, không phải kiểm tra.
:::

:::pitfall Tên file của người dùng thành đường dẫn
Tên chứa `..` hoặc trùng tên file có sẵn sẽ ghi đè. Tự đặt tên thì không còn lỗi này.
:::

## Khi nào không cần

Nội bộ chỉ nhận một file CSV từ chính quản trị viên thì không cần origin riêng. Vẫn cần trần cỡ. Đừng tự viết bộ quét virus hay bộ giải mã ảnh: dùng công cụ được bảo trì.
