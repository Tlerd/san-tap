# doan

## Một lần đổi tên field làm vỡ app cũ

Đây là tình huống giả định. API đặt sân trả `"price": 200000`. Bạn cần tiền tệ, nên đổi thành `"price": {"amount": 200000, "currency": "VND"}`. Web deploy cùng lúc nên chạy tốt.

Một tuần sau, đối tác gọi: trang đặt sân của họ hiện `[object Object]`. Họ tích hợp một lần rồi không đụng tới nữa.

Cùng tuần đó, một khách bấm "Thanh toán", mạng rớt, app tự gửi lại. Hai chuyện cùng một gốc: **bạn không điều khiển được client**. Nó gửi lại khi bạn không ngờ, và nó chạy code cũ lâu hơn bạn nghĩ.

:::predict
q: Bạn muốn đổi hình dạng response mà đối tác không phải sửa gì. Cách nào chịu được lâu nhất?
- Báo trước một tuần rồi đổi, ai chưa sửa thì tự chịu
- Sao chép toàn bộ code API thành một bản v2 và sửa trên bản đó
* Code nghiệp vụ chỉ tạo dạng mới nhất, rồi biến đổi ngược về dạng mà từng đối tác đã chốt
- Thêm `if` theo từng đối tác vào mọi chỗ tạo response
why: Sao chép code thì mỗi lỗi phải sửa nhiều nơi. `if` rải rác thì không ai còn hiểu nổi. Đẩy phần "cũ" ra một lớp biến đổi riêng ở cuối giữ lõi sạch. Đó là cách Stripe mô tả họ làm.
:::

Trước hết là chuyện gửi lại.

:::sim idempotency-key
Ở "Tình huống" chọn "Gửi lại", "Chỗ hỏng" là "Mất response". Bấm "Bước" tới hết khi tắt rồi bật "Client gửi Idempotency-Key". Sau đó thử "Cùng key, khác body" và tắt "API so fingerprint của body".
:::

# hieu

Stripe là công ty cung cấp API thanh toán. Với họ, client gửi lại nhầm có thể là trừ tiền hai lần. Cơ chế idempotency chung (giữ chỗ khóa, ràng buộc `UNIQUE`, bốn trường hợp) đã có ở bài `idempotency`. Ở đây ta xem **các lựa chọn cụ thể** của Stripe.

## Idempotency-Key: lưu gì, không lưu gì

Theo tài liệu API v1 của Stripe (đọc ngày 29/12/2026):

| Câu hỏi | Lựa chọn của Stripe |
|---|---|
| Request nào nhận key | Mọi `POST`. `GET`, `DELETE` vốn đã idempotent |
| Key dài tối đa | 255 ký tự, khuyên dùng UUID v4 |
| Lưu gì | Status code và body của lần đầu, **kể cả lỗi 500** |
| Cùng key, khác tham số | Báo lỗi |
| Tham số không hợp lệ, hoặc đụng request đang chạy | Không lưu, gửi lại được |
| Giữ bao lâu | Key được xóa sau khi đã ít nhất 24 giờ tuổi |

Ranh giới quan trọng là **endpoint đã bắt đầu chạy hay chưa**. Lỗi xảy ra trước đó, như sai tham số hay bị giới hạn tốc độ (429), chưa làm gì cả. Vì vậy không lưu. Lỗi xảy ra sau đó có thể đã gây tác dụng phụ, nên được lưu.

## Vì sao lưu cả lỗi 500

Nghe ngược đời: 500 là lỗi tạm, sao không cho chạy lại? Vì 500 nghĩa là **không biết kết quả**. Tiền có thể đã trừ trước khi server gãy. Chạy lại là đánh cược.

Cái giá: gửi lại với cùng key chỉ nhận lại đúng 500 đó. Tài liệu bảo đừng đổi key mới khi chưa rõ kết quả cũ. Hãy tra đối tượng, xem dashboard, nghe webhook để đối chiếu.

API v2 của Stripe chọn khác: gửi lại sẽ cố làm nốt phần chưa xong, và cửa sổ là 30 ngày. Cùng một công ty, hai lựa chọn. Thiết kế này không có đáp án duy nhất.

Bài `idempotency` chọn cách thứ ba cho khi không biết kết quả: giữ khóa ở trạng thái đang xử lý. Mô phỏng cũng cho server làm tiếp khóa dở. Đó không phải hành vi v1.

## Phía client: gửi lại có kỷ luật

- Lỗi mạng: gửi lại **cùng key, cùng tham số**, trong vòng 24 giờ.
- `409` vì request cùng key còn đang chạy: chờ rồi gửi lại với key đó.
- Giãn cách tăng theo lũy thừa (**exponential backoff**) và cộng nhiễu ngẫu nhiên (**jitter**). Nhờ vậy các client không dội về cùng lúc khi server vừa sống lại.
- Quá 24 giờ mà vẫn chưa biết: dừng gửi, đi đối chiếu.

Cách viết vòng retry đã có ở bài `timeout-retry`.

## Ghim phiên bản theo tài khoản

Bài blog năm 2017 của Stripe mô tả cách họ giữ tương thích. Lần gọi API đầu tiên, tài khoản được **ghim** vào phiên bản mới nhất lúc đó. Phiên bản đặt tên theo ngày, ví dụ `2017-05-24`. Muốn thử bản khác cho một request thì gửi header `Stripe-Version`.

Mỗi thay đổi phá vỡ tương thích được gói trong một **version change module**. Module có mô tả, có hàm biến đổi và danh sách loại tài nguyên bị ảnh hưởng.

Khi trả lời, API tạo response theo dạng **mới nhất**. Rồi nó áp lần lượt các module **ngược thời gian**, từ mới về cũ, cho tới phiên bản đích. Mỗi module chỉ cần biết dạng ngay sau nó.

Ví dụ với sân (số ngày là ví dụ):

| Phiên bản | Thay đổi | Hàm lùi làm gì |
|---|---|---|
| `2026-03-01` | `court` đổi tên từ `san` | đổi `court` về `san` |
| `2026-09-01` | `price` thành object | lấy `price.amount` |

Đối tác ghim `2026-01-01` đi qua cả hai hàm, hàm tháng 9 trước. Đối tác ghim `2026-03-01` chỉ đi qua hàm tháng 9.

Không phải thay đổi nào cũng gói được. Nếu hành vi khác đi (không chỉ hình dạng response), Stripe đánh dấu `has_side_effects`, và code phải hỏi xem thay đổi đã bật chưa. Bài blog nói những cái này khó bảo trì, nên họ cố tránh.

## Cái giá, và cách làm ngày nay

Mỗi phiên bản cũ là thêm code phải hiểu và giữ. Bù lại, tới lúc viết bài, Stripe giữ tương thích với mọi phiên bản từ năm 2011.

Tài liệu hiện tại cho biết từ bản `2024-09-30.acacia`, Stripe ra phiên bản hằng tháng không phá tương thích. Mỗi năm có hai bản lớn được phép phá. Nâng cấp tháng thì an toàn, nâng cấp bản lớn có thể phải sửa code.

:::key
Client không nâng cấp theo lịch của bạn. Hãy lưu **câu trả lời** theo ý định của họ, và lưu **hình dạng** theo phiên bản của họ.
:::

# lam-theo

## Chuỗi biến đổi trong Go

:::walk go version.go
type Change struct {
	Version string
	Down    func(map[string]any)
}

// changes được khai báo theo thứ tự cũ tới mới.
func Render(latest map[string]any, changes []Change, pinned string) map[string]any {
	out := maps.Clone(latest)
	for _, c := range slices.Backward(changes) {
		if c.Version <= pinned {
			break
		}
		c.Down(out)
	}
	return out
}
---
1-4 | Một thay đổi phá vỡ: ngày nó xuất hiện, và cách đưa dạng mới về dạng ngay trước đó.
8 | Làm việc trên bản sao. `maps.Clone` chỉ sao tầng trên, nên `Down` không được sửa object lồng tại chỗ.
9 | Đi từ mới về cũ. Thứ tự này bảo đảm mỗi hàm nhận đúng dạng nó được viết cho.
10-12 | Client ghim đúng ngày đó đã biết dạng mới, nên dừng. Ngày dạng `YYYY-MM-DD` so bằng chuỗi được.
13 | Code nghiệp vụ phía trên không biết gì về phiên bản.
:::

:::parsons go
prompt: Xếp các bước xử lý một POST có Idempotency-Key theo kiểu API v1 của Stripe.
kiểm tra key dài không quá 255 ký tự
tìm key: đã có thì so tham số rồi trả lại kết quả đã lưu
kiểm tra tham số, sai thì trả 400 và không lưu gì
giữ chỗ key, request trùng lúc này nhận 409
chạy endpoint
lưu status và body, kể cả khi là 500
:::

:::monsport apps/api/src/setup-app.ts
MONSPORT đặt một tiền tố chung cho API, không kèm số phiên bản:

```ts
app.setGlobalPrefix('api', {
```

Tôi tìm trong code và không thấy cơ chế phiên bản API hay idempotency key. Khi web và API do một nhóm deploy cùng nhau, đó là lựa chọn gọn. Lúc có client không nâng cấp theo bạn, như đối tác hay app điện thoại bản cũ, câu hỏi này mới đáng mở lại.
:::

:::pitfall Để `Down` chạy sai thứ tự
Áp từ cũ tới mới thì hàm cũ nhận dạng nó chưa từng thấy. Nó im lặng không làm gì, hoặc làm hỏng dữ liệu. Test với đối tác cũ nhất.
:::

:::pitfall Chỉ lưu response thành công
Nếu 500 không được lưu, lần gửi lại chạy lại toàn bộ, kể cả phần đã trừ tiền. Muốn cho chạy lại, bạn phải biết chắc từng bước làm lại được.
:::

## Đánh đổi, và khi nào đừng làm theo

Stripe có rất nhiều client viết code mà họ không nhìn thấy, và thứ đi qua là tiền. **Đừng chép** khi:

- Chỉ có web của bạn gọi API. Deploy cùng nhau là đủ.
- Thay đổi chỉ **thêm** field. Client cũ bỏ qua được thì không cần phiên bản mới.
- Vài client bạn quen. Một đường dẫn `/v2` hoặc một tin nhắn hẹn lịch rẻ hơn nhiều.
- Thao tác vốn đã idempotent, như đặt tên mới cho hồ sơ. Không cần key.

Nếu làm, hãy bắt đầu bằng idempotency cho đúng một endpoint: cái tạo ra tiền.
