# doan

## Mười triệu câu hỏi "tên này có ai dùng chưa?"

App cho đặt tên hiển thị không trùng. Người dùng gõ tới đâu, app hỏi database tới đó. Giả sử một ngày có 10 triệu lượt hỏi, và 95% là tên chưa ai dùng.

Ai đó đề xuất giữ cả danh sách tên trong bộ nhớ của mỗi bản app. Với 100 triệu tên, mỗi tên cỡ 20 byte, đó là 2 GB chưa kể chi phí cấu trúc (số ví dụ). Người khác đề xuất **Bloom filter**: khoảng 120 MB.

:::predict
q: Bloom filter nhỏ hơn hẳn vì nó không lưu tên. Đổi lại, nó trả lời sai kiểu nào?
- Đôi khi nói "chưa có" cho một tên đã có
* Đôi khi nói "có thể có" cho một tên chưa ai dùng
- Sai cả hai chiều với xác suất như nhau
- Không sai, chỉ chậm hơn database
why: Nó chỉ nhớ những **bit** mà các tên đã bật. Tên đã thêm thì bit của nó chắc chắn đang bật, nên không bao giờ sót. Tên lạ có thể trúng toàn bit do tên khác bật: đó là **false positive**. Vậy "chưa có" tin được, còn "có thể có" thì phải hỏi database.
:::

:::sim bloom-filter
Để "m: số bit" là 32, "k: số hàm hash" là 3, bấm nút "Thêm" vài lần. Bấm "Tìm một false positive" khi nút sáng. Rồi kéo "m: số bit" lên 64 và so "Sai đo được" với "Công thức ước lượng".
:::

# hieu

## Bloom filter: mảng bit và k hàm hash

Cấu trúc gồm một mảng `m` bit, ban đầu toàn 0, và `k` hàm hash.

- **Thêm** một khóa: băm ra `k` vị trí, bật cả `k` bit.
- **Hỏi**: băm ra đúng các vị trí đó. Có một bit còn 0 thì **chắc chắn chưa thêm**. Toàn 1 thì **có thể** đã thêm.

Không xóa được. Tắt bit của một tên có thể tắt luôn bit dùng chung với tên khác, và sinh ra câu trả lời "chưa có" sai. Cần xóa thì dùng **cuckoo filter**, hoặc dựng lại định kỳ.

:::scene data-structures {"kind":"bloom","query":"false"}
Hỏi lần lượt An, Dũng, Hà: nhìn từng bit được xem và câu trả lời nào bị nhầm.
:::

## Chọn kích thước

Sau khi thêm `n` khóa, tỉ lệ false positive xấp xỉ:

```text title="Công thức"
p ≈ (1 − e^(−k·n/m))^k
bit cho mỗi khóa   = −ln p / (ln 2)²
số hàm hash tối ưu = −ln p / ln 2   (làm tròn lên)
```

| Sai cho phép | Bit mỗi khóa | Số hàm hash |
|---|---|---|
| 1% | 9,6 | 7 |
| 0,1% | 14,4 | 10 |
| 0,01% | 19,2 | 14 |

100 triệu tên với sai 1% cần 100 triệu × 9,6 = 960 triệu bit, khoảng 120 MB. Giảm sai 10 lần chỉ thêm 4,8 bit mỗi khóa.

Con số `n` phải ước lượng **trước**. Nhét gấp nhiều lần dự tính thì mảng đầy bit 1, và gần như câu nào cũng trả "có thể có".

## Dùng ở đâu

Mẫu chung: Bloom filter đứng **trước** một phép đọc đắt, để bỏ qua phần lớn câu hỏi mà đáp án là "không".

- Tên chưa dùng thì khỏi truy database.
- Khóa không nằm trong một tệp dữ liệu thì khỏi đọc tệp đó trên đĩa.
- Chặn việc liên tục hỏi những id không có thật, vốn luôn trượt cache.

Với 95% câu hỏi là tên mới và sai 1%, chỉ khoảng 5% + 1% × 95% ≈ 6% lượt còn tới database.

## HyperLogLog: đếm người khác nhau

Câu hỏi khác: "Tháng này bao nhiêu **người khác nhau** mở trang sân?". Đếm đúng cần nhớ mọi id đã gặp. **HyperLogLog** (HLL) không nhớ id nào.

Ý tưởng: băm mỗi id thành số ngẫu nhiên. Một chuỗi bắt đầu bằng nhiều số 0 là hiếm. Gặp được chuỗi hiếm cỡ đó nghĩa là đã thấy rất nhiều giá trị khác nhau. HLL chia thành nhiều **thanh ghi**, mỗi cái nhớ độ hiếm lớn nhất, rồi lấy trung bình để bớt may rủi.

Sai số chuẩn khoảng `1,04 / √m` với `m` thanh ghi. Redis dùng tối đa 12 KB cho một HLL, sai số chuẩn 0,81%. Với một triệu người, đó là cỡ 8.100 người.

Hai HLL gộp được bằng cách lấy lớn nhất từng thanh ghi. Nhờ vậy giữ mỗi ngày một cái, gộp 30 cái ra số cả tháng mà không đếm trùng.

## Count-min: đếm mỗi thứ xuất hiện bao nhiêu

"IP nào, từ khóa nào đang xuất hiện nhiều nhất?" Một map đếm thì lớn theo số khóa. **Count-min sketch** dùng bảng cố định `d` hàng, `w` cột.

- **Cộng**: ở mỗi hàng, băm khóa ra một cột và cộng vào ô đó.
- **Hỏi**: lấy **nhỏ nhất** trong `d` ô của khóa.

Va chạm chỉ làm ô **lớn hơn**, nên kết quả không bao giờ thấp hơn số thật. Lấy nhỏ nhất là chọn ô ít bị người khác cộng nhờ nhất. Bảng rộng hơn thì phần cộng nhờ nhỏ hơn, nhiều hàng hơn thì ít khả năng xui ở cả `d` chỗ.

Phần thổi phồng tỉ lệ với **tổng** số lần đếm. Khóa hiếm vì thế bị sai nặng theo tỉ lệ. Count-min dùng để tìm khóa **nặng**, không để đếm chính xác khóa nhỏ.

## Khi nào sai số không chấp nhận được

| Việc | Được không | Lý do |
|---|---|---|
| Số người xem trên dashboard | được | lệch 1% không đổi quyết định |
| Gợi ý tên đã dùng, có hỏi lại database | được | false positive chỉ tốn một truy vấn |
| Hóa đơn tính theo số lượt | không | tiền phải khớp từng đơn vị |
| Kiểm tra quyền truy cập | không | một lần "có thể có" là lộ dữ liệu |

:::key
Trước khi dùng, hỏi: **sai theo hướng nào**, và ai chịu hậu quả? Bloom không bỏ sót, count-min không đếm thiếu, HLL lệch cả hai phía.
:::

# lam-theo

## Một HyperLogLog nhỏ

:::walk go hll.go
const p = 10 // 2^10 = 1024 thanh ghi

type HLL struct{ reg [1 << p]uint8 }

func (h *HLL) Add(key string) {
	sum := sha256.Sum256([]byte(key))
	x := binary.BigEndian.Uint64(sum[:8])
	i := x >> (64 - p)
	rank := uint8(bits.LeadingZeros64(x<<p|1<<(p-1))) + 1
	h.reg[i] = max(h.reg[i], rank)
}

func (h *HLL) Merge(o *HLL) {
	for i, r := range o.reg {
		h.reg[i] = max(h.reg[i], r)
	}
}

func (h *HLL) Count() float64 {
	m := float64(len(h.reg))
	sum, zeros := 0.0, 0
	for _, r := range h.reg {
		sum += math.Pow(2, -float64(r))
		if r == 0 {
			zeros++
		}
	}
	est := 0.7213 / (1 + 1.079/m) * m * m / sum
	if est <= 2.5*m && zeros > 0 {
		return m * math.Log(m/float64(zeros))
	}
	return est
}
---
1-3 | 1024 thanh ghi, mỗi cái một byte: 1 KB. Sai số chuẩn khoảng 1,04 / 32 ≈ 3,3%.
8 | 10 bit đầu chọn thanh ghi.
9-10 | Phần còn lại: đếm số 0 đứng đầu rồi cộng 1. Bit chèn thêm chặn giá trị khi phần đó toàn 0. Chỉ giữ giá trị lớn nhất.
13-17 | Gộp hai tập mà không cần id nào.
28 | Trung bình điều hòa nhân hằng số hiệu chỉnh lấy từ bài báo gốc.
29-31 | Khi còn ít phần tử, đếm số thanh ghi trống cho kết quả tốt hơn.
:::

Thêm cùng một id mười lần không đổi gì, vì băm ra đúng thanh ghi và đúng độ hiếm.

## Trình tự kiểm tra tên

:::parsons go
prompt: Xếp các bước đăng ký tên hiển thị có Bloom filter đứng trước database.
name := normalize(input)
if filter.MayContain(name) {
	taken := db.NameExists(name) // loại false positive
	if taken { return ErrTaken }
}
err := db.Insert(name) // unique constraint là chốt cuối
filter.Add(name)
:::

Thiếu unique constraint thì hai người cùng đăng ký một tên vẫn lọt, như ở bài transaction. Bloom filter không thay được ràng buộc.

:::monsport apps/api/src/modules/auth/accounts.service.ts
MONSPORT **không dùng** cấu trúc xác suất nào. Trùng số điện thoại được chặn bằng ràng buộc unique, rồi đổi lỗi thành 409:

```ts
} catch (error) {
  if (isUniqueViolation(error)) throw new ConflictException(PHONE_TAKEN);
  throw error;
}
```

Với số tài khoản hiện nay, một index trả lời ngay. Bloom filter chỉ đáng khi phép hỏi "có chưa" trở thành tải thật.
:::

:::pitfall Quên rằng filter phải theo dữ liệu
Bản app mới khởi động có filter rỗng và trả "chưa có" cho mọi tên. Phải nạp từ database trước khi tin nó. Nhiều bản app thì tên đăng ký ở bản này chưa có trong filter của bản kia.
:::

:::pitfall Đổi số hàm hash giữa chừng
Đổi `m`, `k` hay hàm hash thì các bit cũ vô nghĩa. Phải dựng lại toàn bộ.
:::

## Khi nào không cần

- Vài trăm nghìn phần tử: một `map` hay index database đơn giản và đúng tuyệt đối.
- Câu trả lời "có" mới là số đông: filter không bỏ qua được gì.
- Cần liệt kê hay xóa phần tử: các cấu trúc này không làm được.
