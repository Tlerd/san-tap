# doan

## Đơn 250.000 đồng được trả với giá 1.000 đồng

Đây là một app đặt sân **giả định**. Khách sửa ghi chú của đơn qua `PATCH /bookings/41`. Server giải mã body thẳng vào struct đang lưu:

```go title="patch_v1.go"
b := repo.Get(id) // đã kiểm đúng chủ đơn
json.NewDecoder(r.Body).Decode(&b)
repo.Save(b)
```

App chỉ gửi `{"note": "đến trễ 10 phút"}`. Một người gửi thêm `"priceVnd": 1000`. Đơn 250.000 đồng (số ví dụ) được lưu với giá mới.

:::predict
q: Server đã kiểm đăng nhập và đúng chủ đơn. Lỗi nằm ở đâu?
- Ở bước đăng nhập, vì token cho phép sửa quá nhiều đơn
- Ở HTTPS, vì body bị sửa trên đường tới server
* Ở chỗ khách được ghi vào trường mà họ không có quyền sửa
- Ở database, vì cột giá thiếu ràng buộc khóa ngoại
why: Quyền trên **đối tượng** đúng, quyền trên **trường** thì không ai kiểm. OWASP gọi là lỗi phân quyền ở mức thuộc tính. Cách gán tự động toàn bộ body có tên **mass assignment**.
:::

:::sim access-matrix
Chọn "Bình: chủ sân sân A" và "Đơn 2", đọc ba ô kết quả. Bấm "Thêm ô này vào test" rồi xem ô "Code chỉ xét vai". Sim dừng ở mức đối tượng, không mô hình quyền trên từng trường.
:::

# hieu

## Mười nhóm trong một bảng

**OWASP API Security Top 10** bản 2023 là danh sách rủi ro riêng cho API.

| Mã | Lỗi | Biện pháp chính |
|---|---|---|
| API1 | Phân quyền mức đối tượng (BOLA) | kiểm chủ sở hữu trên từng id |
| API2 | Xác thực hỏng | thư viện chuẩn, giới hạn lần thử, kiểm token chặt |
| API3 | Phân quyền mức thuộc tính | danh sách trường cho vào và cho ra |
| API4 | Tiêu thụ tài nguyên không giới hạn | trần cho cỡ, số lượng, thời gian, tiền |
| API5 | Phân quyền mức chức năng | route admin từ chối mặc định |
| API6 | Lạm dụng luồng nghiệp vụ nhạy cảm | giới hạn theo nghiệp vụ, phát hiện bot |
| API7 | SSRF | danh sách đích, chặn địa chỉ nội bộ |
| API8 | Cấu hình sai | mặc định an toàn, tắt debug |
| API9 | Quản lý kiểm kê kém | biết mọi host và phiên bản, gỡ bản cũ |
| API10 | Dùng API bên ngoài không an toàn | coi trả lời của đối tác là chưa tin |

API1, API2 và API7 đã có ở bài Đăng nhập và bài Bảo mật hệ thống. **API5** khác API1 ở chỗ: câu hỏi là "vai này có được gọi **chức năng** này không". Đổi `GET` thành `DELETE`, hay đoán đường `/admin/...`, không được mở thêm quyền.

## API3: trường nào được vào, trường nào được ra

Hai chiều của cùng một lỗi:

- **Ghi thừa**: client đổi `status`, `price`, `role` vì server gán cả body.
- **Trả thừa**: server trả nguyên bản ghi, app chỉ vẽ vài trường. Ai xem response cũng thấy số điện thoại hay ghi chú nội bộ.

Cách sửa là hai kiểu dữ liệu riêng. **DTO** (kiểu chỉ để nhận và trả dữ liệu) cho đầu vào chỉ có trường được sửa. Đầu ra liệt kê từng trường theo người xem. Đừng dùng "trả hết trừ mật khẩu": thêm cột mới là tự động lộ.

Với đầu vào JSON trong Go, thêm `DisallowUnknownFields` để trường lạ bị từ chối thay vì bị bỏ qua lặng lẽ. Lưu ý: `encoding/json` khớp tên khóa không phân biệt hoa thường. Vì vậy đừng lọc bằng cách tìm chuỗi `"price"` trong body; hãy để kiểu đầu vào quyết định.

:::scene attack-paths {"mode": "api", "flaw": "mass-assign", "dtoStrict": false}
Bấm Chạy để xem `PATCH` chứa `priceVnd` sửa giá đơn, rồi bật lớp DTO chặt và thử thêm hai lỗ hổng BOLA và thiếu trần `limit`.
:::

## API4: mọi thứ đều cần trần

Một request có thể tốn CPU, RAM, ổ đĩa, hoặc **tiền** của dịch vụ ngoài. Đặt trần cho:

- cỡ body, độ dài chuỗi, số phần tử trong mảng;
- số dòng mỗi trang: server tự chặn `limit`;
- số lần gửi OTP, số lần thử mã, theo từng người;
- thời gian xử lý, và hạn mức chi ở nhà cung cấp.

Ví dụ: `limit=1000000` trên đường liệt kê đơn là một request đọc cả bảng.

## API6: request nào cũng hợp lệ, cả chuỗi thì phá hoại

Giữ chỗ là tính năng hợp lệ. Một script giữ hết sân tối thứ sáu mà không trả tiền thì phá nghiệp vụ. Không kiểm tra cú pháp nào bắt được. Cần luật **nghiệp vụ**: số đơn chờ tối đa mỗi người, hạn giữ chỗ ngắn, đặt cọc, theo dõi hành vi. Bài Bot, DDoS và lạm dụng đi sâu phần này.

## API9 và API10: thứ bạn quên và thứ bạn tin

**API9.** Đường `/v1` cũ, host staging mở ra internet, trang debug. Lớp bảo vệ mới thường chỉ gắn vào bản mới. Lập bảng kiểm kê: mỗi host, môi trường, ai được gọi, phiên bản, ngày gỡ. Sinh tài liệu từ code trong CI để bảng không cũ.

**API10.** Cổng thanh toán, dịch vụ bản đồ, đối tác đặt sân: người ta hay tin trả lời của họ hơn đầu vào của khách. Đối tác bị chiếm hay có lỗi thì lỗi chạy thẳng vào bạn. Cần:

- TLS, có thời hạn, giới hạn cỡ trả lời;
- không tự đi theo redirect;
- kiểm từng trường: mã đơn đúng đơn đã hỏi, số tiền đúng, trạng thái nằm trong danh sách;
- lỗi hay thiếu dữ liệu thì **không** coi là thành công.

:::key
Liệt kê, đừng loại trừ: trường được vào, trường được ra, đích được gọi, trạng thái được nhận. Cái không có trong danh sách thì bị từ chối.
:::

# lam-theo

## Vào và ra đều có danh sách

:::walk go booking.go
type NotePatch struct {
	Note *string `json:"note"`
}

type CustomerBooking struct {
	ID     int    `json:"id"`
	Note   string `json:"note"`
	Status string `json:"status"`
}

func (h *Handler) Patch(w http.ResponseWriter, r *http.Request) {
	var in NotePatch
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil || in.Note == nil || len(*in.Note) > 500 {
		http.Error(w, "Dữ liệu không hợp lệ", http.StatusBadRequest)
		return
	}
	b, err := h.repo.SetNote(r.Context(), r.PathValue("id"), userID(r), *in.Note)
	if err != nil {
		http.NotFound(w, r)
		return
	}
	json.NewEncoder(w).Encode(CustomerBooking{b.ID, b.Note, b.Status})
}
---
1-3 | Đầu vào chỉ có một trường. Không có chỗ cho giá hay trạng thái.
5-9 | Đầu ra liệt kê từng trường khách được thấy.
13-14 | Body tối đa 4 KB (số ví dụ), trường lạ bị từ chối.
15 | Con trỏ phân biệt "không gửi" với "gửi chuỗi rỗng". Độ dài tối đa 500 byte.
19 | `userID` lấy từ phiên. Câu lệnh SQL kiểm luôn chủ đơn.
24 | Chép sang kiểu đầu ra, không encode bản ghi gốc.
:::

:::parsons go
prompt: Xếp các bước nhận trả lời từ cổng thanh toán trước khi đánh dấu đơn đã trả.
res, err := client.Do(req)
if err != nil { return ErrPartner }
defer res.Body.Close()
if res.StatusCode != http.StatusOK { return ErrPartner }
err = json.NewDecoder(io.LimitReader(res.Body, 64<<10)).Decode(&p)
if err != nil || p.OrderID != orderID || p.Amount != want { return ErrPartner }
return repo.MarkPaid(ctx, orderID)
:::

Kiểm các luật này bằng test với dữ liệu giả trên máy bạn. Dò API của người khác, kể cả "thử xem", cần giấy phép bằng văn bản.

:::monsport apps/api/src/modules/bookings/booking-views.ts
Hàm `toView` dựng trả lời bằng cách **liệt kê** từng trường của đơn, không trả nguyên bản ghi database. `toOwnerView` thêm phần chủ sân cần biết.

Ở chiều vào, `packages/shared/src/account.ts` khai báo:

```ts
export const OwnerCourtUpdate = CourtInput.pick({ priceNormal: true, pricePeak: true }).partial().strict().refine(notEmpty, Messages.invalid);
```

Chủ sân chỉ sửa được hai trường giá. `.strict()` từ chối trường lạ.
:::

:::pitfall Giấu trường ở app
Không vẽ số điện thoại lên màn hình không có nghĩa là nó không nằm trong response.
:::

:::pitfall Coi danh sách Top 10 là đủ
Top 10 là danh sách nhắc. Luật riêng của nghiệp vụ, như "không hủy sau giờ chơi", không có trong đó.
:::

## Khi nào không cần làm thêm

API nội bộ chỉ đọc dữ liệu công khai không cần DTO cho từng vai. Đừng thêm CAPTCHA vào mọi nút: nó làm khổ khách thật. Bắt đầu từ luồng có tiền, dữ liệu cá nhân hoặc chỗ khan hiếm.
