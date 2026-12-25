# doan

## "Cho khách xem sân trống toàn thành phố"

Chuyện giả định, mọi số là ví dụ. Chủ sản phẩm nhắn một câu: "Làm trang tìm sân trống toàn thành phố, tối nay, quận nào cũng được." Có 120 cụm sân, mỗi cụm 8 sân.

Người phỏng vấn thiết kế hệ thống cũng hỏi đúng kiểu đó. Một câu mơ hồ, 45 phút, một tờ giấy trắng.

Bạn ước lượng được hai con số: giờ cao điểm có 400 lượt tìm mỗi giây và 8 lượt đặt mỗi giây. Bạn còn đủ thời gian đào sâu **một** chỗ.

:::predict
q: Nên chọn chỗ đào sâu theo cách nào?
- Chỗ dùng công nghệ mới nhất, vì đó là phần người phỏng vấn muốn nghe
- Chia đều thời gian cho mọi khối trong sơ đồ, để không khối nào bị bỏ
* Chỗ mà tải đỉnh vượt sức chịu, hoặc hỏng là phá một lời hứa với khách
- Đường ghi đặt sân, vì ghi luôn khó hơn đọc trong mọi hệ thống
why: Đào sâu là tiêu thời gian vào rủi ro. Rủi ro nằm ở chỗ số liệu nói quá tải, hoặc hỏng gây hậu quả lớn. Đường ghi 8 lượt mỗi giây quan trọng, nhưng câu hỏi "có đủ sức không" đã trả lời xong. Câu trả lời khác đi khi số khác đi.
:::

Trước khi thiết kế, hãy đi theo một request. Mỗi chặng trên đường là một chỗ tốn thời gian và một chỗ có thể hỏng.

:::scene request-journey {"place": "sg"}
Mở tab "Thử thay đổi". Ở "Nơi đặt server" chọn Mỹ, bấm "Gửi request" rồi "Gửi request kế tiếp". Tắt "Keep-alive: giữ kết nối cho request sau" và so bộ đếm "5 request nối tiếp".
:::

# hieu

## Chín bước, mỗi bước để lại một thứ

Khung này không phải nghi thức. Mỗi bước tạo ra một thứ mà bước sau dùng. Bước nào không để lại gì thì bạn vừa nói chuyện phiếm.

| Bước | Câu hỏi | Để lại |
|---|---|---|
| 1. Làm rõ | Ai dùng, dùng khi nào, cái gì ngoài phạm vi? | 3 đến 5 câu chốt |
| 2. Chức năng | Người dùng làm được gì? | danh sách việc |
| 3. Phi chức năng | Tốt tới đâu? | yêu cầu có mã và ngưỡng |
| 4. Ước lượng | Đỉnh bao nhiêu, dữ liệu bao nhiêu? | vài con số |
| 5. API | Bên ngoài gọi thế nào? | đầu vào, đầu ra, lỗi |
| 6. Dữ liệu | Lưu gì, tìm theo gì? | bảng, khóa, index |
| 7. Sơ đồ tổng | Request đi qua đâu? | khối và mũi tên |
| 8. Đào sâu và hỏng hóc | Chỗ nào nguy hiểm nhất? | phương án, cái giá |
| 9. Tiến hóa | Khi nào thiết kế này hết đúng? | tín hiệu xem lại |

Bài ADR đã dạy cách viết ràng buộc và chọn phương án. Bài ước lượng đã dạy Little's Law. Bài này dạy **nối** chúng lại và biết tiêu thời gian vào đâu.

## Làm rõ: hỏi câu nào đổi được thiết kế

Hỏi một câu chỉ đáng khi hai câu trả lời dẫn tới hai thiết kế khác nhau.

- "Lịch trống được cũ mấy giây?" đáng hỏi. Cũ 10 giây thì dùng được cache.
- "Tìm theo quận hay theo bán kính?" đáng hỏi. Nó đổi index.
- "Màu nút đặt sân?" không đổi gì.

Không ai trả lời thì tự ghi giả định và nói to nó ra.

## Từ yêu cầu tới sơ đồ, không nhảy cóc

Đánh mã cho yêu cầu phi chức năng:

- R1: p99 tìm sân dưới 500 ms lúc đỉnh.
- R2: không bao giờ bán một giờ sân hai lần.
- R3: kết quả tìm cũ tối đa 10 giây.

Sau khi vẽ, đi ngược: mỗi mã chỉ vào khối nào, và đo bằng số gì? Mã không chỉ vào đâu là lỗ hổng. Khối không phục vụ mã nào là khối thừa.

Với R1, chia **ngân sách độ trễ** (latency budget), tức phần thời gian cấp cho từng chặng. Ví dụ: mạng di động 200 ms, cổng và load balancer 20 ms, app 80 ms, database 150 ms, dự phòng 50 ms. Tổng đúng 500 ms.

p99 của các chặng **không cộng** thành p99 của cả đường. Ngân sách là lời phân công để biết ai vượt phần mình. Muốn biết p99 thật thì đo cả đường.

## Đào sâu: chọn bằng ba câu

Với từng khối, hỏi theo thứ tự:

1. Đỉnh có vượt khoảng 70% sức chịu không? Con số 70% là lựa chọn của đội.
2. Sức chịu đã đo chưa? Chưa đo là rủi ro, không phải "chắc ổn".
3. Khối này chết thì lời hứa nào gãy, và ai gánh thay?

Áp vào chuyện tìm sân. Đo trên dữ liệu giả, một lượt tìm tốn 25 ms CPU của database 4 vCPU. Sức chịu là 4 / 0,025 = **160** lượt mỗi giây. Đỉnh 400, gấp 2,5 lần. Đường ghi: 8 × 0,01 giây = 0,08 vCPU. Vậy đào đường đọc.

## Một quyết định có số

Ba phương án cho đường tìm sân. App chạy 4 instance.

| | A. Cache 10 giây trong app | B. Bảng "giờ trống" tính sẵn | C. Search engine riêng |
|---|---|---|---|
| Query tới database | tối đa 57,6/s | 400/s, mỗi lượt 3 ms | gần 0 |
| vCPU database lúc đỉnh | 1,44 | 1,2 | không đáng kể |
| Dữ liệu cũ | tới 10 giây | 0 | tùy đường đồng bộ |
| Việc thêm (ước) | 2 ngày | 2 tuần | hơn 1 tháng và một hệ phải trực |

Số của A đến từ đâu: tìm theo 24 quận và 6 khung giờ nóng là 144 khóa. Mỗi instance làm mới mỗi khóa một lần trong 10 giây, tức 14,4 query mỗi giây. Bốn instance là 57,6.

C bị loại vì một ràng buộc: đội chỉ có 2 người, không nuôi thêm được hệ phải trực. Còn A và B đều qua ngưỡng 70% của 4 vCPU, tức 2,8. **Chọn A** vì R3 cho phép cũ 10 giây.

Cái giá của B bị bỏ: bạn mất kết quả tức thời. Cái giá nếu chọn B: mọi đường ghi phải cập nhật bảng phụ. Đó là đặt sân, hủy, hết hạn xác nhận và khóa sân bảo trì. Sót một đường thì bảng sai **mãi**, còn cache sai tối đa 10 giây.

A cũng có giá: khách có thể bấm vào giờ vừa bị lấy. Luật R2 vẫn nằm ở database, nên khách nhận lỗi chứ không bị trùng.

## Hỏng hóc và tiến hóa

Đi từng mũi tên trên sơ đồ, hỏi ba câu: đầu kia **chết**, **chậm**, hay nhận **hai lần** thì sao?

- Cache vừa khởi động lại: 400 lượt cùng đổ xuống database sức 160. Cần gộp các lượt trùng khóa (bài cache đã nói).
- Database chậm: tìm sân trả lỗi sớm, giữ kết nối cho đặt sân.
- Khách bấm đặt hai lần: khóa idempotency.

Sau đó viết dòng tiến hóa. "Xem lại A khi hơn 2% lượt đặt từ trang tìm nhận lỗi đã có người đặt" là tín hiệu đo được.

:::key
Mỗi bước để lại một thứ cho bước sau. Đào sâu vào chỗ **số nói quá tải** hoặc **hỏng là gãy lời hứa**, và nói rõ cái giá của phương án bạn chọn.
:::

## Phỏng vấn khác công việc thật

Trong phỏng vấn 45 phút, một cách chia: làm rõ 5, yêu cầu và ước lượng 5, API và dữ liệu 10, sơ đồ 10, đào sâu 10, hỏng và tiến hóa 5. Đây là gợi ý, không phải chuẩn. Nói thành lời suy nghĩ của bạn, và hỏi người phỏng vấn muốn đào chỗ nào.

Ở công việc thật, cùng các bước đó kéo dài nhiều ngày. Giả định được đo thay vì đoán. Kết quả là một design doc có người khác đọc và phản đối được.

Sách SRE Workbook của Google đi theo tinh thần tương tự. Họ hỏi lần lượt: làm được không, tốt hơn được không, khả thi trong ngân sách không, và chịu hỏng được không.

# lam-theo

## Kiểm ngược sơ đồ bằng code

Một bảng nhỏ đủ để bắt lỗ hổng trước buổi review.

:::walk go trace.go
type Requirement struct {
	ID, Metric string
}

type Part struct {
	Name   string
	Serves []string // mã yêu cầu khối này phục vụ
}

func Uncovered(reqs []Requirement, parts []Part) []string {
	served := map[string]bool{}
	for _, p := range parts {
		for _, id := range p.Serves {
			served[id] = true
		}
	}
	var out []string
	for _, r := range reqs {
		if !served[r.ID] || r.Metric == "" {
			out = append(out, r.ID)
		}
	}
	return out
}
---
1-3 | Mỗi yêu cầu có mã và cách đo.
5-8 | Mỗi khối khai nó phục vụ yêu cầu nào.
11-16 | Gom mọi mã đã có khối nhận.
18-22 | Lỗ hổng gồm hai loại: không ai nhận, hoặc không đo được.
:::

:::parsons go
prompt: Xếp các việc của một lần thiết kế theo thứ tự mà việc sau dùng kết quả của việc trước.
chốt ai dùng, dùng khi nào và cái gì ngoài phạm vi
viết yêu cầu phi chức năng có mã và ngưỡng
ước lượng tải đỉnh và lượng dữ liệu
định API và mô hình dữ liệu
vẽ sơ đồ tổng và kiểm ngược từng mã
chọn chỗ đào sâu rồi so hai phương án bằng số
hỏi từng mũi tên chết, chậm, lặp thì sao và ghi tín hiệu xem lại
:::

:::monsport apps/api/src/modules/venues/availability.service.ts
File này trả lời một câu hỏi hẹp hơn chuyện trên: **một** sân, **một** ngày còn giờ nào.

```ts
const busy = await this.prisma.booking.findMany({
  where: {
    courtId: court.id,
    ...overlapWhere(new Date(dayStart + opensAt * MINUTE), new Date(dayStart + closesAt * MINUTE)),
    OR: [{ status: 'CONFIRMED' }, { status: 'PENDING', confirmDeadline: { gte: now } }],
  },
  select: { startAt: true, endAt: true },
});
```

Nó đọc thẳng từ bảng `Booking`, không qua bảng tính sẵn hay cache. Đơn chờ xác nhận đã quá hạn không giữ giờ. Với câu hỏi một sân, đó là thiết kế vừa đủ. Câu hỏi toàn thành phố là bài toán khác, phải ước lượng lại từ đầu.
:::

:::pitfall Vẽ hộp trước khi có số
Sơ đồ có Kafka và ba lớp cache trông rất giỏi. Không con số nào đòi chúng thì mỗi hộp là một thứ phải trực mà không đổi được gì.
:::

:::pitfall Không nói cái giá
"Tôi dùng cache" chưa phải thiết kế. Phải có: cũ bao lâu, hỏng thì ai chịu, khi nào bỏ.
:::

## Khi nào không cần cả khung

- Thay đổi nằm trong một module và đảo lại được: viết code, mô tả trong PR.
- Đã có thiết kế cùng loại và số không đổi nhiều: chỉ ghi phần khác.
- Câu hỏi còn quá mơ hồ để ước lượng: làm bản thử trong một ngày, rồi mới thiết kế.
