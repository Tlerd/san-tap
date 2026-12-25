# doan

## Bạn nhận lại một dịch vụ "chạy tốt rồi"

Đây là dịch vụ **giả định** viết riêng cho bài này. Người trước bàn giao: khách xem và sửa ghi chú đơn đặt, chủ sân tìm đơn. Mọi test đều xanh. Trước khi mở cho 500 khách (số ví dụ), bạn được giao rà một lượt.

```go title="patch_v1.go"
func (s *Server) patch(w http.ResponseWriter, r *http.Request) {
	user := s.mustLogin(r)
	b := s.bookings[pathID(r)]
	json.NewDecoder(r.Body).Decode(b)
	log.Println("patched by", user.ID)
	json.NewEncoder(w).Encode(b)
}
```

`Booking` có `ownerId`, `price`, `status`, `note` và `internalNote` của nhân viên.

:::predict
q: Đoạn này bắt đăng nhập. Có bao nhiêu vấn đề quyền khác nhau trong bốn dòng giữa?
- Chỉ một: kiểm đơn có thuộc người đang gọi hay không là đóng hết
* Ít nhất ba: sai chủ đơn, ghi mọi field, trả cả field nội bộ
- Không có vấn đề nào, vì `mustLogin` đã chặn hết người lạ
- Chỉ một: dòng log thiếu địa chỉ IP nên sau này không tra được
why: Không ai hỏi đơn thuộc ai. `Decode` vào thẳng bản ghi nên khách gửi `price` hay `status` là được ghi. `Encode` cả bản ghi nên `internalNote` đi ra ngoài. Sửa một lỗi không tự sửa hai lỗi kia.
:::

Chỉ rà code của bạn, hoặc hệ thống bạn được cho phép bằng **văn bản**. Thử trên hệ thống người khác khi chưa được phép là phạm luật ở nhiều nơi.

:::scene defense-layers
Vào tab "Thử thay đổi". Tắt "Phân quyền" rồi bấm "Xem lượt đặt người khác". Bật lại tất cả, tắt "Kiểm đầu vào" và "Truy vấn tham số", bấm "Đầu vào phá phách". Ghi lại lớp nào chặn được gì.
:::

# hieu

## Rà theo danh sách, không theo cảm giác

Đọc code từ trên xuống dễ bỏ sót thứ **không có ở đó**. Cách chắc hơn:

1. Liệt kê mọi đường vào: route, job, webhook.
2. Với mỗi đường, ghi ai được gọi, đọc gì, ghi gì.
3. Hỏi cùng một bộ câu hỏi cho từng đường.
4. Mỗi câu trả lời "không chắc" thì viết một test.

| Câu hỏi | Lỗi nếu trả lời sai | Mã OWASP API 2023 |
|---|---|---|
| Đối tượng này có thuộc người gọi? | phân quyền mức đối tượng | API1 |
| Người gọi được đọc và ghi **field** nào? | lộ field, gán hàng loạt | API3 |
| Danh tính có giả hay đoán được không? | xác thực, phiên yếu | API2 |
| Một người gọi được tốn bao nhiêu? | không giới hạn tài nguyên | API4 |

**Injection** (dữ liệu bị đọc như lệnh) không có mục riêng trong danh sách API 2023, nhưng vẫn phải hỏi ở mọi chỗ ghép lệnh.

## Field: nhận ít, trả ít

**Mass assignment** (gán hàng loạt) là đổ cả body vào bản ghi. Cách chặn: một kiểu **đầu vào** riêng chỉ có field được sửa, và từ chối field lạ. Chiều ra cũng vậy: một kiểu **đầu ra** riêng. Thêm cột mới vào bảng thì mặc định nó không lọt ra ngoài.

## Phiên và thử mật khẩu

Bài đăng nhập đã nói cách băm mật khẩu và đặt cookie. Ở đây rà bốn điểm của phiên:

- Token phải ngẫu nhiên. OWASP đòi ít nhất 64 bit entropy, và khuyên 128 bit khi tự sinh.
- Phiên có hạn, do **server** kiểm.
- Đăng xuất xóa ở server.
- Đăng nhập xong thì cấp token **mới**.

Đăng nhập không đếm lần sai thì ai cũng thử được mãi. OWASP mô tả ba con số: ngưỡng số lần sai, cửa sổ quan sát, thời gian khóa. Khóa theo tài khoản có mặt trái: kẻ xấu cố tình gõ sai để khóa người khác. Vì vậy khóa ngắn thường tốt hơn khóa vĩnh viễn.

## Injection và giới hạn

Giá trị đi qua **tham số**. Tên cột và chiều sắp xếp không tham số hóa được, nên chọn từ danh sách viết sẵn. Trong `LIKE`, ký tự `%` và `_` người dùng gõ vẫn là ký tự đại diện dù đã dùng tham số: phải thêm ký tự thoát.

Giới hạn cũng là phòng thủ: cỡ body, độ dài chuỗi, số dòng mỗi trang, thời gian chờ. Thiếu chúng, một request có thể giữ tài nguyên của hàng trăm người khác.

## Xếp mức và viết báo cáo

Không sửa theo thứ tự tìm thấy. Chấm **khả năng xảy ra** và **thiệt hại**, mỗi cái 1 đến 3, rồi nhân. Đây là thang ví dụ để so sánh, không phải phép đo.

:::sim threat-dfd
Bấm "API đặt sân" và đọc sáu câu hỏi STRIDE (sáu kiểu đe dọa, mỗi chữ cái một kiểu). Bật "Kiểm quyền từng đối tượng", rồi "Rate limit và giới hạn cỡ". Xem điểm nào giảm và điểm nào không đổi.
:::

Mỗi phát hiện ghi đủ sáu mục:

| Mục | Ví dụ |
|---|---|
| Tên | Khách sửa được đơn của khách khác |
| Chỗ | `patch`, route `PATCH /bookings/{id}` |
| Cách lặp lại | đăng nhập khách A, sửa đơn của khách B trên máy mình |
| Tác động | đổi giá, hủy đơn người khác |
| Mức | 3 × 3 = 9 |
| Cách vá và test | lọc theo người gọi, test khách A nhận 404 |

Báo cáo nói về code, không nói về người viết. Không dán mật khẩu, token hay dữ liệu thật vào đó.

:::key
Mỗi phát hiện chỉ đóng khi có test **đỏ trước khi vá và xanh sau khi vá**. Rồi tìm cùng lỗi đó ở các đường vào khác.
:::

# lam-theo

## Test phân quyền cho mọi đường vào

:::walk go authz_test.go
func TestOthersCannotTouch(t *testing.T) {
	srv := newTestServer(t)
	khachB := srv.login(t, "khach-b")

	for _, c := range []struct{ method, path, body string }{
		{"GET", "/bookings/1", ""},
		{"PATCH", "/bookings/1", `{"note":"x"}`},
		{"POST", "/bookings/1/cancel", ""},
	} {
		res := srv.do(t, khachB, c.method, c.path, c.body)
		if res.Code != http.StatusNotFound {
			t.Errorf("%s %s: muốn 404, nhận %d", c.method, c.path, res.Code)
		}
	}

	if got := srv.booking(1); got.Status != "PENDING" || got.Note != "" {
		t.Errorf("đơn 1 đã bị đổi: %+v", got)
	}
}
---
2-3 | Server thử trong bộ nhớ, đơn 1 thuộc khách A. Ba hàm trợ giúp do bạn viết.
5-9 | Mỗi route chạm vào đơn là một dòng. Thêm route thì thêm dòng.
11-13 | Người khác nhận 404, giống như đơn không tồn tại.
16-18 | Kiểm cả dữ liệu: trả 404 mà vẫn ghi thì test status không thấy.
:::

:::parsons go
prompt: Xếp các bước của handler sửa ghi chú sau khi vá.
user, ok := s.sessionUser(r)
if !ok { fail(w, 401); return }
b, found := s.find(pathID(r))
if !found || b.OwnerID != user { fail(w, 404); return }
in, err := decodeNote(w, r)
if err != nil { fail(w, 400); return }
s.setNote(b.ID, in.Note)
json.NewEncoder(w).Encode(view(b.ID))
:::

:::monsport apps/api/src/modules/idor.e2e.test.ts
MONSPORT gom các test "người khác không đụng được" vào một file, chia theo nhóm: tài nguyên của khách, chủ trận, chủ sân và kiểm vai trò. Ví dụ tên các test:

```ts
it('IDOR-1: userB cannot cancel the booking of userA (POST /api/bookings/:id/cancel)', async () => {
it('IDOR-8: ownerB cannot update the venue of ownerA (PATCH /api/owner/venues/:id)', async () => {
```

Đánh số như vậy giúp đối chiếu với danh sách route khi thêm route mới.
:::

:::pitfall Vá triệu chứng
Chặn đúng một chuỗi trong báo cáo thì chuỗi khác vẫn lọt. Vá cách làm: tham số, kiểu đầu vào, điều kiện quyền.
:::

:::pitfall Giấu thay cho kiểm quyền
Id khó đoán, nút bị ẩn, route không ghi trong tài liệu đều không phải phân quyền.
:::

## Khi nào cần hơn thế

Rà tay theo danh sách không thay được cập nhật thư viện, quét lỗ hổng đã biết, hay kiểm thử bảo mật do người ngoài làm. App giữ tiền hoặc dữ liệu nhạy cảm cần cả những việc đó.

## Tự dựng trên máy bạn

Chỉ chạy trên `127.0.0.1`, với dữ liệu giả.

1. Dựng dịch vụ Go nhỏ có ba route: xem đơn, sửa ghi chú, tìm đơn. Viết bản sai trước như đầu bài.
2. Lập bảng route, người được gọi, field đọc và ghi.
3. Viết test đỏ cho từng phát hiện.
4. Vá bằng code từ ba bài tập, chạy lại test.
5. Chạy `govulncheck` cho module.
6. Viết báo cáo, mỗi phát hiện đủ sáu mục, mức cao đứng trước.
7. Nhờ một người khác đọc báo cáo và lặp lại một phát hiện.
