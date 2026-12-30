# doan

## Ba đơn chờ biến mất mà không ai xóa

Mỗi giờ một job quét các đơn đang chờ để nhắc chủ sân xác nhận. Nó đọc từng trang 100 đơn:

```sql title="Trang thứ hai của job"
SELECT id FROM booking
WHERE status = 'PENDING'
ORDER BY created_at
LIMIT 100 OFFSET 100;
```

Một tối, ba khách gọi hỏi vì sao đơn của họ không được nhắc. Ba đơn vẫn nằm trong bảng, vẫn `PENDING` suốt lúc job chạy. Log không có lỗi nào, mọi trang đều trả 200.

:::predict
q: Giữa trang 1 và trang 2, chủ sân xác nhận 3 đơn nằm trong trang 1. Trang 2 (OFFSET 100) sẽ thế nào?
- Vẫn bắt đầu đúng ở đơn thứ 101 của danh sách lúc đầu
- Lặp lại 3 đơn cuối của trang 1
* Bỏ qua 3 đơn, vì cả danh sách dồn lên 3 chỗ
- Báo lỗi vì số dòng đã thay đổi
why: `OFFSET 100` nghĩa là "bỏ 100 dòng đầu **của danh sách ngay lúc này**". Ba đơn rời danh sách, nên ba đơn chưa đọc tụt vào vùng bị bỏ.
:::

Cách sửa dựa trên **index**, thứ bạn đã học ở bài index. Ôn lại nhanh khác biệt giữa đi qua từng dòng và nhảy thẳng tới chỗ cần.

:::sim btree-lookup {}
Kéo số dòng lên một triệu và so hai thanh. OFFSET lớn giống thanh đỏ: phải đi qua những dòng không dùng. Nhảy theo khóa giống thanh còn lại.
:::

# hieu

## Offset là vị trí, mà vị trí thì trôi

Thử với số nhỏ. Danh sách chờ là A, B, C, D, E, F, mỗi trang 3 đơn.

| Lúc | Danh sách chờ | Job đọc |
|---|---|---|
| t1 | A B C D E F | trang 1: A B C |
| t2 | chủ sân xác nhận B | |
| t3 | A C D E F | OFFSET 3: E F |

D không nằm trang nào. Ngược lại, nếu một đơn chèn vào **đầu** danh sách, mọi thứ tụt xuống và job đọc C hai lần.

Còn một nguyên nhân nữa. Nhiều đơn đặt định kỳ được tạo cùng một `created_at`. Database không hứa thứ tự nào giữa các dòng bằng nhau. Hai lần truy vấn có thể xếp chúng khác nhau, dù không ai sửa gì.

## Keyset: đánh dấu bằng dòng, không bằng số

Thay vì nhớ "đã đọc 100 dòng", hãy nhớ **dòng cuối cùng đã đọc**. Giống đánh dấu trang sách bằng câu đang đọc dở, thay vì đếm số tờ. Ví dụ này sai ở chỗ: sách không tự thêm trang giữa chừng, bảng của bạn thì có.

```sql title="Trang kế tiếp theo keyset"
SELECT id, created_at FROM booking
WHERE status = 'PENDING'
  AND (created_at, id) > ($1, $2)
ORDER BY created_at, id
LIMIT 100;
```

`(created_at, id) > ($1, $2)` là **so sánh theo cả hàng**. So `created_at` trước. Chỉ khi bằng nhau mới so `id`. Nó tương đương:

```sql
created_at > $1 OR (created_at = $1 AND id > $2)
```

`id` đứng sau để phá thế hòa. Cặp `(created_at, id)` là duy nhất, nên thứ tự luôn xác định. Dòng làm mốc có bị hủy thì mốc vẫn dùng được, vì ta so giá trị chứ không tìm lại dòng đó.

Keyset còn nhanh hơn. Với `OFFSET`, database vẫn phải đi qua mọi dòng bị bỏ. Trang càng sâu càng chậm. Với index `(status, created_at, id)`, keyset nhảy thẳng tới mốc.

Cái giá: không nhảy được tới "trang 7", và mỗi kiểu sắp xếp cần một index. Keyset cũng không phải ảnh chụp: đơn quay lại `PENDING` phía sau mốc phải chờ lần chạy sau.

:::scene api-contract {"mode": "page", "case": "offset"}
Đi hết tình huống OFFSET để thấy đơn D bị sót, rồi so với Keyset.
:::

## Cursor: mốc đóng gói cho client

API trả mốc dưới dạng **cursor**, một chuỗi mà client chỉ việc gửi lại:

```json
{ "items": ["..."], "nextCursor": "eyJ0IjoxNzY2NTY..." }
```

Đừng để client tự đọc hay tự tạo cursor. Nếu cursor là `id=103`, họ sẽ viết code ghép chuỗi, và bạn không đổi được khóa sắp xếp nữa.

Base64 chỉ là cách viết, không che và không chống sửa. **HMAC** là chữ ký bằng một khóa bí mật của server: sửa một byte thì chữ ký không khớp. HMAC chống sửa nhưng không giấu nội dung. Cần giấu thì mã hóa, ví dụ AES-GCM.

Cursor nên gói cả bộ lọc. Cursor lấy từ danh sách `PENDING` mà đem dùng cho `CONFIRMED` phải bị từ chối. `nextCursor` rỗng nghĩa là hết. Đừng bắt client đoán qua "trang trả về ít hơn limit".

## Đổi API khi app cũ vẫn đang chạy

Web bạn deploy là mọi người dùng bản mới. App trên điện thoại thì không: có người giữ bản cũ nhiều tháng. Vì vậy hỏi một câu duy nhất: **code đúng hợp đồng cũ, đang chạy, có hỏng hoặc hiểu sai không?** Nếu có, đó là **breaking change**.

| Thay đổi | Phá vỡ? |
|---|---|
| Xóa hoặc đổi tên field trong response | Có |
| Đổi đơn vị: giá từ đồng sang nghìn đồng | Có, và âm thầm |
| Request bắt buộc thêm một field | Có |
| Đổi status code, mã lỗi, thứ tự mặc định | Có |
| Thêm endpoint mới, thêm field request tùy chọn | Không |
| Thêm field vào response | Thường không, nếu client bỏ qua field lạ |
| Thêm một giá trị enum trong response | Tùy client xử lý giá trị lạ |

Dòng cuối hay bị đánh giá thấp. Bạn thêm trạng thái `NO_SHOW`. App cũ có `switch` mà nhánh `default` ném lỗi, thế là cả màn hình "Đơn của tôi" trắng.

Hai việc nên làm. Ghi vào hợp đồng: "có thể xuất hiện trạng thái mới". Và viết client kiểu **tolerant reader**: chỉ đọc field mình cần, gặp giá trị lạ thì hiện "Không rõ" và đi tiếp.

## Khi buộc phải phá

Đi theo ba bước **mở rộng, chuyển, thu hẹp**:

1. Thêm field mới, giữ field cũ. Server điền cả hai.
2. Báo và đo. Theo dõi còn bao nhiêu request từ bản cũ.
3. Số đó về gần 0 thì mới xóa.

Có hai header chuẩn để báo cho máy. `Deprecation` (RFC 9745) nói resource đã hoặc sẽ bị coi là lỗi thời. `Sunset` (RFC 8594) nói khi nào nó có thể ngừng trả lời. Header không thay được email cho đối tác.

**Versioning** như `/v2/bookings` là cách khi hình dạng đổi quá nhiều. Cái giá là bạn nuôi hai bản. Nhiều đội đi rất xa chỉ bằng cách thêm, không sửa.

:::key
Offset đếm vị trí trong danh sách đang trôi. Keyset nhớ giá trị của dòng cuối, kèm khóa duy nhất để phá hòa. Đổi API thì hỏi: client cũ đang chạy có hỏng không?
:::

# lam-theo

## Đóng và mở cursor có chữ ký

:::walk go cursor.go
type cursor struct {
	CreatedAt int64  `json:"t"`
	ID        int    `json:"id"`
	Status    string `json:"s"`
}

func encode(c cursor, key []byte) string {
	body, _ := json.Marshal(c)
	mac := hmac.New(sha256.New, key)
	mac.Write(body)
	return base64.RawURLEncoding.EncodeToString(mac.Sum(body))
}

func decode(s string, key []byte) (cursor, error) {
	var c cursor
	raw, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil || len(raw) < sha256.Size {
		return c, ErrBadCursor
	}
	body, sum := raw[:len(raw)-sha256.Size], raw[len(raw)-sha256.Size:]
	mac := hmac.New(sha256.New, key)
	mac.Write(body)
	if !hmac.Equal(sum, mac.Sum(nil)) {
		return c, ErrBadCursor
	}
	err = json.Unmarshal(body, &c)
	return c, err
}
---
1-5 | Mốc gồm khóa sắp xếp, khóa phá hòa và bộ lọc đang dùng.
7-12 | `mac.Sum(body)` nối chữ ký vào sau nội dung. Bản `RawURL` đặt được thẳng vào query string.
14-19 | Chuỗi từ client có thể là bất cứ gì. Kiểm tra độ dài trước khi cắt, nếu không sẽ panic.
20-25 | Tính lại chữ ký rồi so bằng `hmac.Equal`. Hàm này không lộ độ khớp qua thời gian chạy.
26-27 | Chỉ sau khi chữ ký đúng mới tin nội dung.
:::

:::parsons go
prompt: Xếp các bước server phục vụ một trang theo cursor.
giải mã cursor và kiểm tra chữ ký
so bộ lọc trong cursor với bộ lọc của request
truy vấn các dòng đứng sau mốc, LIMIT bằng limit cộng 1
nếu nhận đủ limit cộng 1 dòng thì còn trang sau
bỏ dòng thừa
tạo nextCursor từ dòng cuối còn lại
:::

:::monsport apps/api/test/oracle-target.ts
MONSPORT đang viết lại dần API bằng Rust. Client không được thấy khác biệt. Bộ test e2e vì thế chạy được với hai đích:

```ts
export function oracleHttp(app?: INestApplication) {
  return () => {
    if (ORACLE_BASE_URL) return request(ORACLE_BASE_URL);
    if (!app) throw new Error('oracleHttp requires an INestApplication when ORACLE_BASE_URL is unset');
    return request(app.getHttpServer());
  };
}
```

Không đặt `ORACLE_BASE_URL` thì test gọi app NestJS. Đặt nó thì cùng bộ test gọi server khác. Đây là **contract test**: test mô tả hợp đồng HTTP, không mô tả cách cài đặt. Bạn cũng dùng được cách này để giữ lời với app bản cũ.

Danh sách thông báo (`notifications.service.ts`) hiện chỉ lấy 50 dòng mới nhất, chưa có cursor. Nó sắp theo `createdAt` rồi `id`, nên sẵn khóa để làm keyset khi cần xem cũ hơn.
:::

:::pitfall Sắp theo cột có thể đổi
Sắp theo `updated_at` thì một dòng vừa sửa nhảy chỗ, job có thể đọc hai lần hoặc sót. Chọn cột không đổi như `created_at`.
:::

:::pitfall Cursor nằm sau điều kiện OR không có ngoặc
`status = 'PENDING' AND created_at > $1 OR (...)` trả cả đơn không phải `PENDING`. `AND` chạy trước `OR`. Dùng so sánh theo hàng, hoặc bọc ngoặc.
:::

## Khi nào offset vẫn ổn

Màn hình quản trị vài trăm dòng, ít đổi, cần bấm "trang 3": dùng `OFFSET`. Đừng tạo cursor có chữ ký cho danh sách 20 sân. Tương tự, nếu client duy nhất deploy cùng server, bạn đổi API thoải mái hơn nhiều.
