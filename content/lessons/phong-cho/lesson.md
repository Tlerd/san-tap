# doan

## 6 giờ sáng mở sân Tết, 12.000 người cùng bấm

Cụm sân của bạn mở đặt chỗ dịp Tết lúc 6:00 thứ hai. Đã báo trước một tuần. Có 3.000 khung giờ và khoảng 12.000 người chờ sẵn (số ví dụ).

Luồng thanh toán đã đo: chịu được 600 phiên cùng lúc, mỗi phiên trung bình 60 giây. Bài trước bạn đã biết cách giới hạn đồng thời và trả `503`.

:::predict
q: Lúc 6:00 chỉ dựa vào giới hạn đồng thời 600, ai cũng nhận 503 khi đầy. Người dùng sẽ làm gì, và hệ thống ra sao?
- Họ chờ vài phút rồi mới quay lại, nên tải giảm dần đều
- Hệ thống tự xếp đúng thứ tự tới trước thì được vào trước
* Họ bấm lại liên tục, tải tăng, và ai vào được là do may rủi
- Server thêm máy kịp trong vài giây nên không ai bị từ chối
why: Giới hạn đồng thời chỉ bảo vệ server. Nó không nhớ ai đến trước, nên người bị từ chối bấm lại và cạnh tranh từ đầu. Mười nghìn người bấm lại là thêm hàng nghìn request mỗi giây, đúng lúc hệ thống bận nhất.
:::

Cách khác là **phòng chờ**: giữ người ở cửa, cho vào theo tốc độ hệ thống chịu được.

:::sim token-bucket
Coi mỗi request là một người xin vào. Kéo "Tốc độ nạp (ví dụ)" và "Burst: sức chứa của bucket" lên 10. Bấm "Gửi 10" hai lần, rồi "Chờ 0,2s" và "Gửi 10". Đếm số người được vào. Bộ này từ chối, còn phòng chờ sẽ giữ người bị dư lại.
:::

# hieu

## Đỉnh biết trước và đỉnh bất ngờ

**Đỉnh biết trước** (mở bán, mở đặt sân Tết) cho bạn thời gian chuẩn bị. Bạn bật phòng chờ trước giờ mở, chạy thử tải, tăng máy.

**Đỉnh bất ngờ** (một người nổi tiếng đăng link) không chờ ai bật tay. Phòng chờ phải đứng sẵn trước luồng đặt, bình thường cho qua ngay. Khi số người vào vượt ngưỡng, nó tự xếp hàng. Ngưỡng tắt đặt **thấp hơn** ngưỡng bật, để nó không nhấp nháy bật tắt liên tục.

## Cho vào bao nhiêu người mỗi giây

Dùng Little's Law ngược lại: tốc độ cho vào bằng số phiên chịu được chia cho thời gian mỗi phiên.

```text title="Tốc độ cho vào (số ví dụ)"
600 phiên / 60 giây = 10 người mỗi giây

3.000 khung, 75% người vào đặt xong
-> cần khoảng 4.000 lượt vào
-> 4.000 / 10 = 400 giây, gần 7 phút
```

Nếu người dùng nghĩ lâu hơn, mỗi phiên thành 150 giây, tốc độ cũ sẽ mở 1.500 phiên, gấp 2,5 lần sức chịu. Vì vậy giữ **cả hai** giới hạn:

- **Tốc độ**: tối đa 10 người mỗi giây.
- **Số phiên đang mở**: tối đa 600. Trả chỗ khi đặt xong, khi rời đi, hoặc khi hết hạn.

Người đến thứ 12.000 phải đợi quá lâu cho 3.000 chỗ. Khi hết chỗ, hãy **ngừng cho vào** và nói thật cho hàng đợi. Đừng để họ chờ tiếp.

:::scene traffic-guard {"mode": "room", "rate": 2}
Đổi tốc độ cho vào rồi bấm Chạy, xem khi nào số chỗ mới là thứ giới hạn.
:::

## Vé vào cửa có chữ ký

Khi tới lượt, server phát **vé vào** (admission token). Vé ghi: sự kiện, người dùng, hạn dùng. Server ký các trường đó bằng **HMAC**, một mã tính từ nội dung và khóa bí mật.

Đường thanh toán chỉ cần kiểm tra chữ ký và hạn, không phải hỏi database. Sửa một chữ trong vé thì chữ ký không khớp. Ba điều cần nhớ:

- Ràng vé với **một người**. Vé bị chia sẻ không được dùng cho tài khoản khác.
- Vé có **hạn ngắn**, ví dụ 10 phút.
- So chữ ký bằng `hmac.Equal`, so theo thời gian không đổi.

## Công bằng và hành vi của client

Người đến **trước** giờ mở không có thứ tự thật: ai giỏi bấm F5 thì thắng. Hãy xáo trộn nhóm này lúc mở. Người đến **sau** thì ai trước vào trước.

Vị trí phải gắn với tài khoản, không gắn với một tab. Tải lại trang không làm mất chỗ và không được thêm chỗ.

Client hỏi vị trí theo chu kỳ, ví dụ 15 giây, cộng một khoảng ngẫu nhiên. 12.000 trình duyệt hỏi mỗi 15 giây vẫn là 800 request mỗi giây. Hãy trả lời câu hỏi đó ở rìa (CDN hoặc gateway), đừng ở database.

## Bỏ request nào, ở tầng nào

Phòng chờ không thay việc **bỏ bớt** khi vẫn quá tải. Bỏ càng sớm càng rẻ:

| Tầng | Biết gì | Bỏ được gì |
|---|---|---|
| Rìa (CDN) | URL, vé | người không có vé, file tĩnh trả từ cache |
| Gateway | đường dẫn, người gọi | gợi ý, thống kê, bot |
| App | thời gian chờ trong hàng | việc đã quá hạn, việc ít quan trọng |

Giữ thanh toán và giữ chỗ. Bỏ gợi ý trận đấu, đếm lượt xem, tải trước. Trang **health check** phải trả ngay, không xếp chung hàng với request thường. Nếu không, load balancer tưởng máy chết và gỡ nó, làm máy còn lại nặng hơn.

## Hàng đợi có chặn và backpressure

**Backpressure** là báo cho bên gửi chậm lại khi bên nhận không theo kịp. Với ghi log hay gửi thông báo trong hàng đợi trong bộ nhớ, hãy tính cỡ:

```text title="Cỡ hàng đợi (số ví dụ)"
vào 500/s, ra 350/s, đợt dồn dài 20 giây
cỡ = (500 − 350) × 20 = 3.000 việc
chờ ở cuối hàng = 3.000 / 350 ≈ 8,6 giây
```

Đầy thì trả `503` kèm `Retry-After`, để bên gửi **giữ việc** lại. Trả `202` rồi âm thầm vứt là tệ nhất. Hàng đợi to hơn chỉ cho dữ liệu cũ hơn và mất nhiều hơn khi crash.

## Chỗ cuối cùng vẫn do một câu UPDATE

Phòng chờ cho 600 phiên cùng vào, và hai người trong đó có thể chọn một khung giờ. Vé vào **không** giữ chỗ. Chỗ vẫn do database quyết, bằng một câu ghi có điều kiện như bài sổ cái:

```sql
UPDATE slot SET remaining = remaining - 1
WHERE id = 42 AND remaining > 0;
```

0 dòng bị sửa nghĩa là hết chỗ.

:::key
Phòng chờ điều tiết **ai được vào**. Database quyết **ai được chỗ**. Cái này không thay cái kia.
:::

# lam-theo

## Phát và kiểm vé

:::walk go admit.go
func (g *Gate) Require(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user := userID(r)
		token := r.Header.Get("X-Admission")
		if err := g.signer.Verify(token, "tet-2027", user, g.now()); err != nil {
			w.Header().Set("Retry-After", "15")
			http.Error(w, "Vui lòng vào phòng chờ", http.StatusServiceUnavailable)
			return
		}
		next.ServeHTTP(w, r)
	})
}
---
3 | Người dùng lấy từ phiên đã đăng nhập, không từ vé.
5 | Kiểm chữ ký, hạn, sự kiện và người dùng. Không tốn truy vấn nào.
6-9 | Không có vé hợp lệ thì bảo họ vào phòng chờ, kèm lúc quay lại.
10 | Chỉ người có vé đi vào luồng đặt.
:::

:::parsons go
prompt: Xếp các bước của một lượt cho người vào.
room.Expire(now) // trả chỗ của phiên quá hạn
n := min(rateAllows(now), maxActive - room.Active())
users := room.PopFront(n)
for _, u := range users {
	room.Activate(u, now.Add(sessionTTL))
	notify(u, sign(u, now.Add(ticketTTL)))
}
:::

:::monsport apps/api/src/modules/matches/match-players.service.ts
MONSPORT không có đợt mở bán theo giờ, nên không có phòng chờ xếp hàng. (Tab "Phòng chờ" trong app là danh sách trận ghép, không phải hàng đợi.) Phần **chỗ cuối cùng** thì có: khi vào trận, hàm `join` khóa dòng sân và dòng trận, rồi mới đếm.

```ts
if (current.joinedCount >= current.capacity || current.status === 'FULL') return { kind: 'match_full' };
```

Khóa trước, đếm sau, nên hai người không cùng lấy suất cuối. Đây là lớp mà phòng chờ, nếu sau này thêm, vẫn phải giữ nguyên.
:::

:::pitfall Phòng chờ thay cho khóa chỗ
Cho vào 600 người rồi tin rằng ít người hơn số chỗ thì không trùng. Vẫn trùng, vì hai người chọn cùng một khung.
:::

:::pitfall Chỉ giải phóng phiên khi hết hạn
Người đặt xong sớm vẫn chiếm chỗ tới hết hạn, throughput giảm một nửa. Luồng thanh toán phải báo trả chỗ.
:::

## Khi nào không cần

Đỉnh chỉ tới 50% sức đo được, hoặc chỗ còn nhiều, thì giới hạn đồng thời là đủ. Phòng chờ có giá: người thật phải đợi, có thêm một thành phần, và bạn phải quyết trước nó hỏng thì cho qua hay chặn.
