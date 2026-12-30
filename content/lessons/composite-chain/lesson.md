# doan

## Gói "Giải nội bộ" bán rẻ hơn tiền sân

Chủ sân bán gói: hai giờ sân cộng thuê vợt. Rồi ông muốn gói lớn chứa gói nhỏ: "Giải nội bộ" gồm ba gói "Trận đôi" và nước uống. Trang đặt hiện giá 50.000 đ, đúng bằng tiền nước. Ba trận đấu bên trong được tính 0 đồng.

```go title="price.go"
func Price(p Package) int64 {
	var sum int64
	for _, it := range p.Items {
		sum += it.Price
	}
	for _, sub := range p.Subs {
		for _, it := range sub.Items {
			sum += it.Price
		}
	}
	return sum - p.Discount
}
```

"Giải nội bộ" chứa gói "Vòng bảng", gói đó mới chứa các "Trận đôi". Cây sâu ba tầng.

:::predict
q: Cách sửa nào còn đúng khi chủ sân thêm tầng thứ tư?
- Thêm một vòng `for` lồng nữa cho tầng ba
- Cấm chủ sân tạo gói trong gói sau tầng hai bằng ghi chú
* Để mỗi gói hỏi giá từng con, con là gói thì lại hỏi con của nó
- Lưu sẵn giá tổng vào database khi tạo gói và không tính lại
why: Số vòng lặp lồng nhau **khóa cứng độ sâu** của cây. Hỏi đệ quy thì độ sâu là dữ liệu, không phải code. Lưu sẵn giá sẽ cũ đi khi giá một giờ sân đổi.
:::

# hieu

## Composite: lá và nhóm chung một kiểu

**Composite** dùng cho dữ liệu hình cây. Món lẻ (lá) và gói (nhóm) cùng trả lời một câu hỏi, và nhóm chứa được chính kiểu đó:

```go title="node.go"
type Node interface{ Price() int64 }
```

Giá của lá là số của nó. Giá của nhóm là tổng giá các con, trừ giảm giá. Lá dừng đệ quy. Mỗi tầng áp giảm giá của riêng nó, nên gói con giảm trước, gói cha giảm trên kết quả.

Ba điều cần canh:

- **Vòng lặp.** Gói A chứa B, B chứa A thì đệ quy không dừng, chương trình sập vì tràn stack. Chặn ngay khi thêm con, và kiểm tra lại khi nạp theo id từ database.
- **Lá không có danh sách con.** Cho lá một mảng con rỗng là cho phép dữ liệu vô nghĩa.
- **Cái giá.** Kiểu không còn nói được "gói chỉ chứa món lẻ". Luật đó thành kiểm tra lúc chạy.

Nếu gói không bao giờ lồng nhau, giữ hai vòng lặp. Đó là kiểu dữ liệu hẹp đang canh giúp bạn.

:::scene object-blocks {"mode":"composite"}
Xem giá cả gói, rồi cho gói chứa chính nó và tắt chốt chặn vòng lặp.
:::

## Chain of Responsibility: dừng hay chuyển tiếp

Bạn muốn mọi request đặt sân phải đăng nhập, rồi phải đúng vai trò. Viết vào `createBooking` thì luật HTTP lẫn vào luật đặt sân. Thay vào đó, xếp các chốt thành một chuỗi. Mỗi chốt có đúng hai lựa chọn:

1. Trả lời và **dừng**, ví dụ 401.
2. Gọi chốt tiếp theo.

Trong Go, chốt là middleware `func(http.Handler) http.Handler`. Bài Adapter gọi nó là Decorator. Khác nhau ở ý định: decorator luôn gọi vào trong để thêm việc, chốt trong chuỗi được quyền dừng. Lỗi kinh điển: gửi 401 rồi quên `return`, handler vẫn chạy và đặt sân thật.

:::sim mvc-flow
Bấm "Bước" đến hết. Tưởng tượng một chốt đăng nhập đứng giữa Router và Controller: khi chốt từ chối, những hộp nào không còn chạy?
:::

## Mediator: một luật, một chỗ giữ

Màn hình đặt sân có hai ô: khung giờ và cách trả. Luật: giờ cao điểm không cho "trả tại sân". Ô giờ sửa ô trả, ô trả lại sửa ô giờ, mỗi bên giữ một nửa luật. Luật đổi thì phải sửa hai nơi.

**Mediator** là một object đứng giữa. Các ô chỉ báo "tôi vừa đổi", mediator giữ luật và quyết định. Khác Observer: bên phát của Observer không quyết gì, mediator thì quyết. Nguy cơ: mediator ôm mọi luật thành object khổng lồ.

## Null Object: bản "không làm gì"

Test không cần log. Cho field logger là `nil` thì mỗi dòng log phải viết `if s.log != nil`. **Null Object** là bản cài đặt hợp lệ mà không làm gì. Go có sẵn `slog.New(slog.DiscardHandler)`. Cẩn thận: bản im lặng lọt vào production thì mất log mà không ai hay.

## Pattern Go viết sẵn cho bạn

| Ý định | Trong Go | Giới hạn phải nhớ |
|---|---|---|
| Iterator: duyệt mà không lộ cách lưu | `range` trên hàm `iter.Seq[T]` | `yield` trả `false` thì phải dừng |
| Prototype: sao chép mẫu rồi sửa | Gán struct, `slices.Clone` | Sao chép nông: slice, map vẫn chung |
| Strategy, Command nhỏ | Kiểu hàm và closure | Không có tên rõ nếu lạm dụng |

```go title="template.go"
copy := template                               // Prices vẫn chung mảng
copy.Prices = slices.Clone(template.Prices)    // giờ mới tách
```

Biết ý định giúp bạn đọc code. Không cần dựng lại sơ đồ class của sách.

Còn hai tên bạn chủ yếu gặp trong công cụ. **Bridge** tách hai trục đổi độc lập, ví dụ loại tin và kênh gửi. **Flyweight** chia sẻ dữ liệu lặp để đỡ tốn RAM, chỉ làm khi đã đo.

## Gỡ pattern không còn đáng

Năm ngoái bạn dựng interface và factory chờ cổng thanh toán thứ hai. Nó không tới. Ba file chỉ chuyển tiếp nhau. Hỏi ba câu:

1. Nó được thêm cho thay đổi nào?
2. Thay đổi đó đã tới, hay có trong kế hoạch?
3. Hôm nay nó còn làm việc gì khác, ví dụ cho test chen bản giả vào?

Gỡ phần chờ đợi, giữ phần đang làm việc. Factory một nhánh: dựng thẳng trong `main`. Interface một method cho test: có thể thành một kiểu hàm. Gỡ từng bước, mỗi bước test xanh, không kèm đổi hành vi. Một câu "chỉ có một bản cài đặt" chưa đủ để xóa.

:::key
Cấu trúc đi theo **hình dạng thật**: cây thì đệ quy, chốt thì dừng hoặc chuyển tiếp. Lớp nào hết việc thì gỡ.
:::

# lam-theo

## Một cây gói và phép duyệt

:::walk go bundle.go
type Node interface{ Price() int64 }

type Item struct{ Amount int64 }

func (i Item) Price() int64 { return i.Amount }

type Bundle struct {
	Discount int64
	Children []Node
}

func (b Bundle) Price() int64 {
	var sum int64
	for _, c := range b.Children {
		sum += c.Price()
	}
	return max(sum-b.Discount, 0)
}
---
1 | Một câu hỏi chung cho lá và nhóm.
3-5 | Lá: trả số của nó. Đây là chỗ đệ quy dừng.
7-10 | `Children` là `[]Node`, nên gói chứa được món lẻ lẫn gói khác.
12-18 | Không biết con là gì, chỉ hỏi giá. Độ sâu bao nhiêu cũng cùng đoạn code. `max` giữ giá không âm.
:::

Thêm loại lá mới, ví dụ voucher nước, chỉ cần một kiểu có `Price`. Thêm **phép** mới, ví dụ tổng thời lượng, thì phải thêm method cho mọi kiểu. Đó là cái giá của dạng interface.

:::parsons go
prompt: Xếp các dòng của một chốt đăng nhập viết dạng middleware.
func RequireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Header.Get("X-User") == "" {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		next.ServeHTTP(w, r)
	})
}
:::

:::monsport apps/api/src/security-headers.ts
MONSPORT nhận request qua một chuỗi. `applySecurityHeaders` gắn middleware của thư viện `helmet`, rồi thêm một chốt của riêng app:

```ts
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Permissions-Policy', PERMISSIONS_POLICY);
  next();
});
```

Chốt này không bao giờ dừng: thêm một header rồi gọi `next()`. Chốt **có thể dừng** nằm ở `session.guard.ts`: `SessionGuard` ném lỗi 401 khi chưa đăng nhập, và 403 khi vai trò không nằm trong `@Roles`. Controller không phải tự kiểm tra lại hai việc đó.
:::

:::pitfall Nhánh không trả lời, cũng không chuyển tiếp
Một `if` trong middleware chỉ `return` mà không ghi gì. Client nhận 200 rỗng, handler không chạy. Mỗi nhánh phải hoặc trả lời, hoặc gọi `next`.
:::

:::pitfall Sao chép mẫu mà dùng chung mảng giá
`copy := template` rồi sửa `copy.Prices[0]` làm mẫu gốc đổi giá theo. Mọi sân tạo sau mang giá sai. Clone từng slice và map.
:::

## Khi nào không dùng

- Cây sâu đúng một tầng và sẽ không sâu hơn: một vòng lặp là đủ.
- Một kiểm tra cho một route: viết thẳng trong handler.
- Hai ô màn hình với một luật đơn giản: một hàm tính trạng thái, chưa cần mediator.
- Vắng logger chỉ xảy ra ở một dòng: một `if` rẻ hơn một kiểu mới.
