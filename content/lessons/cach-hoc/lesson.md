# doan

## Đọc xong tưởng đã hiểu

Một bạn đọc liền ba bài về cách app đặt sân hoạt động. Bài nào cũng thấy "dễ hiểu". Một tuần sau, chủ sân báo: khách thấy 19:00 còn trống, bấm đặt thì bị từ chối. Bạn ấy mở code và không biết bắt đầu từ đâu.

Đọc trôi chảy không có nghĩa là nhớ được, càng không có nghĩa là làm được. Bài đầu tiên này chỉ cách học để tránh cảm giác "biết rồi" đó. Sau đó bạn chạy chương trình Go đầu tiên.

:::predict
q: Bạn có 30 phút để nhớ một bài trong một tuần. Cách nào thường cho kết quả tốt hơn?
- Đọc bài hai lần cho thật kỹ
* Đọc một lần, gấp lại, tự viết ra ý chính từ trí nhớ
- Đọc một lần, rồi chép lại nguyên văn các đoạn quan trọng
why: Tự lôi kiến thức ra khỏi đầu làm nó bám lâu hơn đọc lại. Nghiên cứu của Roediger và Karpicke (2006) đo được điều này khi kiểm tra sau vài ngày. Kiểm tra ngay sau khi học thì đọc lại có vẻ tốt hơn, nên ta dễ bị lừa.
:::

## Máy làm gì khi bạn gõ go run

Bạn sẽ gõ `go run` rất nhiều lần. Trước khi đọc giải thích, hãy xem nó đi qua những bộ phận nào của máy.

:::scene computer-anatomy {"focus": "ssd"}
Bấm qua từng bước, từ "Bạn gõ go run" tới "Ra card mạng". Ở mỗi bước, tự nói to: dữ liệu đang ở bộ phận nào? Chưa cần nhớ tên, bốn bài sau sẽ mổ từng cái.
:::

# hieu

## Vòng học của một bài

Mỗi bài trên Sân Tập đi theo cùng một vòng. Hãy nghĩ tới việc học giao cầu lông. Bạn không giỏi lên bằng cách xem video. Bạn đánh, trượt, sửa, rồi hôm sau đánh lại. Phép so sánh này hỏng ở một điểm: trên sân bạn thấy cầu rơi ngay. Với code, lỗi có thể nằm im nhiều tháng, nên bạn cần test để "thấy cầu rơi".

| Bước | Bạn làm gì | Vì sao |
|---|---|---|
| Đoán | Chọn đáp án trước khi được dạy | Đoán sai làm bạn chú ý hơn vào lời giải |
| Mô phỏng | Đổi một thông số, xem hậu quả | Thấy nguyên nhân và kết quả cạnh nhau |
| Hiểu | Đọc cơ chế từng bước | Trả lời câu "vì sao" |
| Làm theo | Đọc ví dụ, xếp lại dòng code | Thấy hình dạng của lời giải |
| Tự code | Viết từ file trống hoặc dở dang | Lộ ra chỗ bạn tưởng đã hiểu |
| Nhớ lại | Làm quiz không nhìn bài | Rút kiến thức ra làm nó bền hơn |
| Giải thích | Viết ghi chú bằng lời của bạn | Không giải thích được là chưa hiểu |
| Ôn giãn cách | Ôn thẻ theo lịch | Ôn rải ra nhớ lâu hơn học dồn |

**Đoán trước** (pretesting) có ích cả khi bạn đoán sai, miễn là sau đó bạn xem lời giải. **Ôn giãn cách** (spaced repetition) nghĩa là gặp lại một thẻ sau khoảng nghỉ dài dần. Thẻ bạn quên sẽ quay lại sớm, thẻ bạn nhớ sẽ quay lại muộn.

Một bài được tính là xong khi đủ các điều kiện. Ba phần đầu đã đánh dấu, mọi bài tập qua, quiz đạt 80% trở lên, và ghi chú dài từ 80 ký tự.

### Cách dùng gợi ý cho đúng

Mỗi bài tập có ba gợi ý, từ nhẹ tới gần như đáp án. Hãy tự thử ít nhất 10 phút trước khi mở gợi ý đầu (con số này là ví dụ, không phải luật). Mở một gợi ý, thử lại, rồi mới mở gợi ý sau. Lời giải chỉ mở khi bạn đã qua bài hoặc đã thử hai lần.

Nếu bạn có AI agent viết code giúp, đừng nhờ nó làm bài tập. Hãy nhờ nó hỏi vặn bạn về lời giải bạn tự viết.

## Từ file chữ tới chương trình chạy

File `main.go` chỉ là chữ. CPU không đọc được chữ Go. Nó chỉ chạy **lệnh máy** (machine code), tức các con số mà chip hiểu. Công cụ dịch chữ sang lệnh máy gọi là **compiler**. Bài sau nói kỹ về nó.

Ba lệnh bạn dùng mỗi ngày:

| Lệnh | Nó làm gì | Kết quả còn lại |
|---|---|---|
| `go run .` | Biên dịch rồi chạy ngay | Không để file chạy trong thư mục của bạn |
| `go build` | Chỉ biên dịch | Một file chạy được, gửi đi máy khác cùng loại được |
| `go test ./...` | Biên dịch code kèm test rồi chạy test | Dòng `ok` hoặc `FAIL` |

Vài từ cần biết ngay:

- **Package**: một thư mục code cùng tên gọi. `package main` có hàm `main` là điểm bắt đầu chạy.
- **Module**: một dự án Go, khai báo trong file `go.mod`.
- **Terminal**: cửa sổ nơi bạn gõ lệnh.
- **Test**: một hàm gọi code của bạn và báo lỗi khi kết quả sai.

Thử nghĩ về một yêu cầu đặt sân. Bạn viết luật "không trùng giờ" trong một file `.go`. Compiler đổi nó thành lệnh máy. Khi khách bấm "Đặt", CPU của server chạy đúng những lệnh đó. Nếu luật viết sai, lệnh máy sai y như vậy. Máy không đoán ý bạn.

## Tự chạy trên máy bạn

Đọc xong phần này, hãy mở terminal và làm thật:

1. Tạo một thư mục trống tên `chao-san`, rồi đi vào đó.
2. Gõ `go mod init chao-san`. Lệnh này tạo file `go.mod`, tức "chứng minh thư" của dự án.
3. Tạo file `main.go` và gõ lại chương trình ở phần Làm theo. Đừng dán.
4. Gõ `go run .`. Dấu chấm nghĩa là "package ở thư mục này".
5. Cố tình xóa một dấu `}` rồi chạy lại, và đọc lỗi.

Bước 5 quan trọng nhất. Gặp lỗi khi bạn biết rõ nguyên nhân giúp bạn nhận ra nó lần sau.

## Đọc một lỗi

Có ba loại "sai", và chúng xuất hiện ở ba thời điểm khác nhau:

1. **Lỗi biên dịch**: code không dịch được, ví dụ thiếu ngoặc hay khai báo biến mà không dùng. Chương trình chưa hề chạy.
2. **Lỗi lúc chạy**: chương trình dừng giữa chừng, Go gọi là **panic**. Ví dụ đọc phần tử thứ 5 của danh sách có 3 phần tử.
3. **Sai logic**: chạy bình thường nhưng kết quả sai. Chỉ test hoặc khách hàng phát hiện được.

Với loại 1, đọc dòng đầu tiên trước. Nó ghi tên file, số dòng và lý do. Với loại 3, đọc tên test và câu "muốn gì, nhận gì".

:::key
Cảm giác "đọc hiểu rồi" không đáng tin. Đáng tin là khi bạn gấp bài lại mà vẫn viết được, và test chạy qua.
:::

# lam-theo

## Hàm đầu tiên và test của nó

Bài toán: giá một lượt đặt sân tính theo giờ, giờ tối đắt hơn. Giá trong ví dụ là số tự đặt.

:::walk go price.go
package main

import "fmt"

// Price trả giá (nghìn đồng) của một giờ bắt đầu lúc hour.
func Price(hour int) int {
	if hour >= 17 {
		return 200
	}
	return 120
}

func main() {
	total := 0
	for hour := 16; hour < 18; hour++ {
		total += Price(hour)
	}
	fmt.Println("Tổng:", total)
}
---
1 | `package main` cho Go biết đây là chương trình chạy được.
3 | Lấy package `fmt` trong thư viện chuẩn để in ra màn hình.
6-11 | Hàm nhận một số, trả một số. Kiểu đứng **sau** tên biến. Trên 17 giờ thì giá tối.
13-19 | `main` chạy đầu tiên. Vòng lặp cộng giá của giờ 16 và giờ 17. `:=` vừa khai báo vừa gán.
:::

Chạy bằng `go run .` thì màn hình in `Tổng: 320`. Test nằm ở file `price_test.go` cạnh đó:

```go title="price_test.go"
package main

import "testing"

func TestPriceAt17(t *testing.T) {
	if got := Price(17); got != 200 {
		t.Errorf("Price(17): muốn 200, nhận %d", got)
	}
}
```

Vì sao kiểm tra đúng số 17? Vì lỗi hay nằm ở **biên**. Viết `>` thay cho `>=` thì 16 và 18 vẫn đúng, chỉ 17 sai.

:::parsons go
prompt: Xếp các dòng thành một hàm cộng giá mọi giờ từ from tới trước to.
func Total(from, to int) int {
	sum := 0
	for h := from; h < to; h++ {
		sum += Price(h)
	}
	return sum
}
:::

:::monsport packages/shared/src/availability.ts
Đây là code thật của app đặt sân, viết bằng TypeScript. Hàm `freeRanges` nhận giờ mở cửa, giờ đóng cửa và các khoảng đã có người, rồi trả các khoảng còn trống:

```ts
for (const { startAt, endAt } of [...busy].sort((a, b) => a.startAt.getTime() - b.startAt.getTime())) {
  if (cursor >= windowEnd) break;
  if (startAt.getTime() > cursor) keep(cursor, Math.min(startAt.getTime(), windowEnd));
  cursor = Math.max(cursor, endAt.getTime());
}
if (cursor < windowEnd) keep(cursor, windowEnd);
```

Nó sắp xếp một **bản sao** của `busy`, đi một lượt với con trỏ `cursor`, và chỉ giữ khoảng dài từ một giờ. Hàm không gọi database, nên test được dễ dàng. Bài tập của bạn là viết lại ý này bằng Go.
:::

:::pitfall Chép code chạy được rồi coi là đã học
Test xanh nhờ chép lời giải chỉ chứng minh lời giải đúng. Hôm sau, hãy xóa và viết lại từ trí nhớ. Chỗ bạn kẹt chính là chỗ cần ôn.
:::

:::pitfall Sửa test cho nó xanh
Test hỏng nghĩa là code và điều mong muốn đang lệch nhau. Hãy tìm xem bên nào sai trước khi sửa. Sửa con số mong muốn cho khớp kết quả là tự tắt chuông báo cháy.
:::

## Khi nào không cần cả vòng này

Bạn chỉ cần tra một cú pháp hay một tên hàm thì cứ tra. Vòng học đầy đủ dành cho thứ bạn muốn **dùng được mà không nhìn**: cơ chế, cách chọn, cách tìm lỗi.
