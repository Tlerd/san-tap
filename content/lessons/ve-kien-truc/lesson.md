# doan

## Một sơ đồ đẹp, và sai

Chuyện giả định, mọi số là ví dụ. Người mới vào đội được đưa một sơ đồ: ba hộp `App`, `API`, `Database`, vài mũi tên không chữ. Cô hỏi: "Mũi tên từ API sang hộp SMS là gọi đồng bộ hay gửi qua hàng đợi?" Không ai biết. Hộp SMS thật ra đã bỏ từ bốn tháng trước.

Cô mất hai ngày đọc code để vẽ lại trong đầu.

:::predict
q: Điều gì làm sơ đồ này hỏng nhiều nhất?
- Nó không dùng đúng ký hiệu UML cho từng loại hộp
- Nó chỉ có ba hộp nên chưa đủ chi tiết để đọc
* Không ai biết nó trả lời câu hỏi nào, và nó lệch khỏi code
- Nó được vẽ bằng công cụ kéo thả thay vì viết bằng chữ
why: Sơ đồ đúng ký hiệu mà sai sự thật vẫn dẫn người đọc đi lạc. Thêm hộp không giúp nếu mũi tên không nói gì. Sơ đồ có ích khi có người đọc, có câu hỏi, và có cách biết nó còn đúng.
:::

Mũi tên trong scene dưới có một nghĩa duy nhất: ai phụ thuộc ai. Nhờ vậy bạn đọc được hậu quả từ hình.

:::scene dependency-rings
Mở tab "Thử thay đổi". Bật "Vi phạm luật: Booking import thẳng database" và tìm mũi tên đỏ. Đọc ô "Import sai chiều".
:::

# hieu

## C4: phóng to dần

**C4 model** của Simon Brown vẽ một hệ ở bốn mức, như bản đồ phóng to dần.

| Mức | Trả lời câu gì | Người đọc |
|---|---|---|
| System context | Hệ này phục vụ ai, nối với hệ ngoài nào? | cả người không lập trình |
| Container | Những thứ nào chạy riêng: app, API, database? | dev, người vận hành |
| Component | Trong một container có khối nào? | dev sửa container đó |
| Code | Lớp và hàm liên hệ ra sao? | thường để công cụ sinh |

**Container** ở đây không phải Docker container. Nó là một thứ chạy được hoặc lưu dữ liệu. Trang C4 nói hai mức đầu là đủ cho hầu hết đội.

Với app đặt sân: context có người đặt, chủ sân, nhà cung cấp SMS. Container có web, app di động, API, database.

## Mỗi mũi tên nói một câu

Ba việc rẻ mà đổi nhiều:

- **Tiêu đề** nói loại và phạm vi: "Container của app đặt sân".
- **Chú giải** (legend) giải thích mọi hình, màu và kiểu nét.
- Mũi tên **một chiều**, có chữ cụ thể và giao thức: "tạo đơn, HTTPS/JSON". Chữ "dùng" không nói gì.

## Sequence diagram: thứ tự và thời gian

Sơ đồ tĩnh không nói cái gì xảy ra trước. **Sequence diagram** vẽ các bên thành cột, tin nhắn đi theo thời gian từ trên xuống. Dùng nó cho một luồng có nhiều bước hoặc nhiều cách hỏng.

```text title="Mermaid: đặt sân, có nhánh bị trùng"
sequenceDiagram
  participant A as App
  participant API
  participant DB
  A->>API: POST /bookings (Idempotency-Key)
  API->>DB: chèn trong transaction
  alt giờ còn trống
    DB-->>API: đã lưu
    API-->>A: 201
  else đã có người đặt
    DB-->>API: vi phạm ràng buộc
    API-->>A: 409
  end
```

Vẽ cả nhánh lỗi. Sơ đồ chỉ có đường thành công giấu mất phần khó.

## Design doc: viết để bị phản đối

**Design doc** là bản đề xuất trước khi làm. Một khung gọn, theo cách Malte Ubl kể về Google:

- Bối cảnh và phạm vi.
- Mục tiêu, và **non-goal**: điều cố ý không làm.
- Thiết kế, kèm sơ đồ context.
- Phương án khác đã xét và vì sao loại.
- Bảo mật, riêng tư, giám sát.

ADR ghi **một quyết định** đã chốt. Design doc bàn **cả thiết kế** trước khi chốt.

## Có nên viết không: tính thử

Giả sử viết mất 4 giờ, hai người đọc mỗi người 1 giờ: tổng 6 giờ. Giả sử doc giúp tránh được việc làm lại. Nó đáng viết khi 6 giờ nhỏ hơn **khả năng làm lại × giờ làm lại**.

| Việc (số ví dụ) | Khả năng làm lại | Giờ làm lại | Kỳ vọng mất | Quyết định |
|---|---|---|---|---|
| Đổi cách tính giá, chạm thanh toán | 30% | 80 | 24 giờ | viết |
| Thêm cột ghi chú cho đơn | 10% | 6 | 0,6 giờ | không, mô tả trong PR |

Cái giá của việc bỏ qua doc ở dòng một: kỳ vọng mất 24 giờ để tiết kiệm 6. Cái giá của việc viết ở dòng hai: tốn 6 giờ để tránh chưa tới 1. Các con số là phỏng đoán có ý thức, đủ để so bậc độ lớn.

## Nói đánh đổi cho người không lập trình

Đừng nói "cache cho p99 tốt hơn". Nói: "Trang lịch mở trong 1 giây thay vì 4. Đổi lại lịch có thể cũ 10 giây. Mất 2 ngày làm." Ước lượng nên là khoảng, kèm điều làm nó sai: "3 tới 5 ngày, nếu API đối tác đúng như tài liệu".

## Review và kèm người mới

Người review nên hỏi trước khi phán: "Nếu chỗ này chết thì sao?" dạy được nhiều hơn "làm thế này đi". Với người mới, để họ vẽ trước, rồi so với hình của bạn. Chỗ hai hình khác nhau là bài học.

:::key
Một sơ đồ, một câu hỏi, một người đọc. Mũi tên có chữ, có chú giải, và có thứ kiểm tra nó còn đúng.
:::

# lam-theo

## Tài liệu như code

**Docs as code**: tài liệu là file chữ trong repo, sửa qua PR, được review và kiểm tra tự động. Sơ đồ viết bằng chữ (Mermaid, PlantUML) thì diff đọc được.

Phần kiểm được bằng máy thì để máy kiểm. Ví dụ: mọi quan hệ thấy trong code phải có trong mô hình.

:::walk go drift.go
func Undeclared(declared, seen []Rel) []Rel {
	known := map[Rel]bool{}
	for _, r := range declared {
		known[r] = true
	}
	var out []Rel
	for _, r := range seen {
		if !known[r] {
			out = append(out, r)
			known[r] = true
		}
	}
	return out
}
---
1 | `Rel` là cặp `From`, `To`. Chiều có ý nghĩa.
2-5 | Những gì sơ đồ đã nói.
7-12 | Cái có trong code mà sơ đồ không nói, mỗi cặp báo một lần.
:::

:::parsons go
prompt: Xếp các bước đưa một thiết kế từ ý tưởng tới tài liệu sống.
ghi người đọc là ai và họ cần trả lời câu gì
vẽ context và container, mỗi mũi tên một câu
viết design doc có non-goal và phương án bị loại
mời người review phản đối trước khi viết code
ghi quyết định đã chốt thành ADR
thêm kiểm tra trong CI để sơ đồ không lệch code
:::

:::monsport docs/en/requirements/2026/10/2026-10-16-models.md
MONSPORT giữ mô hình bằng Mermaid trong repo. Dưới sơ đồ context có chú giải một dòng:

> Legend: circle = system. Rectangle = external actor. Arrow = data flow.

Mũi tên có chữ như `booking request, open match, join match`. Repo cũng giữ bản dịch tiếng Việt kèm dấu băm của bản gốc. `harness/docs-vi.test.mjs` kiểm quy tắc báo bản dịch đã cũ. Cách đó giữ bản dịch khớp bản gốc, còn sơ đồ khớp code vẫn cần người review.
:::

:::pitfall Một sơ đồ cho mọi người
Hình nhồi cả server, class và nghiệp vụ không ai đọc được. Tách theo câu hỏi.
:::

:::pitfall Viết doc sau khi code xong
Khi đó phần "phương án khác" chỉ để biện minh. Phản đối đến quá muộn.
:::

## Khi nào không cần

Việc nhỏ, đảo lại được, một người hiểu hết: mô tả PR là đủ. Bản thử sẽ vứt đi: một ảnh chụp bảng trắng là đủ.
