# doan

## Máy bạn nhanh, khách thì không

Trang sân mở trên laptop của bạn trong chớp mắt. Chủ sân gửi video: trên điện thoại của khách, ảnh sân hiện sau 5,2 giây. Bạn muốn sửa ngay.

Bạn đo và tách 5,2 giây đó ra (số ví dụ):

| Đoạn | Thời gian |
|---|---|
| chờ byte đầu của HTML | 600ms |
| chờ rồi mới bắt đầu tải ảnh | 2100ms |
| tải ảnh | 2200ms |
| tải xong nhưng chưa vẽ | 300ms |

Ảnh được JavaScript chèn vào trang, lại gắn `loading="lazy"`.

:::predict
q: Bạn chỉ được làm một trong hai việc. Việc A nén ảnh, giảm một nửa thời gian tải. Việc B cho ảnh tải sớm, đưa đoạn chờ còn 100ms. Việc nào được nhiều hơn?
- Việc A, vì ảnh là thứ nặng nhất nên nén luôn được lợi nhất
* Việc B, vì nó bớt 2 giây còn nén ảnh chỉ bớt 1,1 giây
- Hai việc như nhau, vì cả hai đều đụng vào cùng một tấm ảnh
- Không việc nào, vì phần lớn thời gian nằm ở server
why: A còn 4100ms. B còn 3200ms. Cả hai vẫn chưa đạt 2500ms, nhưng làm cả hai thì còn 2100ms. Đo trước cho biết đoạn nào đáng sửa.
:::

:::sim ssr-timeline
Kéo "Server lấy data" lên 1500 ms rồi xem mốc nội dung của dòng SSR lùi ra sao. Đó là đoạn chờ byte đầu. Mô phỏng không vẽ ảnh, font hay CSS.
:::

# hieu

## Ba câu hỏi, ba chỉ số

**Core Web Vitals** là ba chỉ số Google chọn để đo trải nghiệm. Ngưỡng dưới đây lấy từ web.dev, bản cập nhật 31/10/2024.

| Chỉ số | Câu hỏi | Tốt | Kém |
|---|---|---|---|
| **LCP** (Largest Contentful Paint) | nội dung chính hiện lúc nào? | ≤ 2,5s | > 4s |
| **INP** (Interaction to Next Paint) | bấm xong bao lâu màn hình đổi? | ≤ 200ms | > 500ms |
| **CLS** (Cumulative Layout Shift) | trang có nhảy chỗ không? | ≤ 0,1 | > 0,25 |

Khoảng giữa gọi là "cần cải thiện". Chấm ở **p75**: 75% lượt xem phải tốt hơn hoặc bằng ngưỡng. Chấm riêng điện thoại và máy tính.

## Số đo thật và số đo thí nghiệm

**Field data** đo trên máy khách thật, ví dụ bằng thư viện `web-vitals` hay báo cáo CrUX của Chrome. **Lab data** chạy giả lập, ví dụ Lighthouse. Lab giúp tìm nguyên nhân và chặn lùi trong CI. Field nói khách thật đang chịu gì. Lighthouse không đo được INP vì không có ai bấm; nó dùng Total Blocking Time làm số thay thế.

## LCP: bốn đoạn nối nhau

LCP bằng tổng bốn đoạn trong bảng đầu bài. Web.dev gợi ý hai đoạn tải (HTML và ảnh) chiếm phần lớn, còn hai đoạn chờ gần bằng không.

- **Ảnh chính** phải nằm trong HTML để trình duyệt thấy sớm. Đừng `loading="lazy"` cho nó. Thêm `fetchpriority="high"` cho một hoặc hai ảnh quan trọng.
- **Kích thước ảnh**: dùng `srcset` để điện thoại không tải ảnh của màn hình lớn. Chọn định dạng nén tốt.
- **CSS và script chặn vẽ**: chúng đứng giữa byte đầu và khung hình đầu. Đó là **critical rendering path**. Giữ nó ngắn.
- **Font**: `font-display: swap` cho chữ hiện ngay bằng font có sẵn, rồi đổi khi font tới. Chỉ tải những độ đậm bạn dùng.

:::scene render-pipeline {"mode": "load", "ssr": false}
Kéo “Gói JavaScript” và “Server lấy dữ liệu”, xem đoạn nào làm nội dung hiện muộn.
:::

## CLS: chỗ trống phải được giữ trước

Trang nhảy khi một thứ tới muộn đẩy thứ khác xuống. Khách định bấm 19:00 lại trúng 20:00. Cách chữa: ghi `width` và `height` cho ảnh, chừa chỗ cho khung chờ, không chèn banner lên trên nội dung đang đọc.

Điểm mỗi lần dịch là phần màn hình bị ảnh hưởng nhân quãng dịch. CLS không cộng hết. Nó gom các lần dịch thành **cửa sổ**: cách nhau dưới 1 giây, dài tối đa 5 giây. CLS là tổng của cửa sổ lớn nhất. Dịch chuyển trong 500ms sau cú bấm được bỏ qua.

## INP: cú bấm phải xếp hàng

Một tương tác gồm ba phần: chờ tới lượt, chạy handler, và vẽ khung hình. Trình duyệt chạy JavaScript trên một luồng. Đang tính việc khác thì cú bấm phải chờ. Bài event loop đã giải thích hàng đợi này.

Tác vụ trên 50ms gọi là **long task**. Chữa bằng cách làm ít đi, hoặc cắt nhỏ và **nhường** luồng giữa các khúc. `scheduler.yield()` làm việc đó, nhưng Safari chưa hỗ trợ, nên cần đường lùi là `setTimeout`.

INP của một trang là tương tác chậm nhất. Trang có nhiều tương tác thì cứ 50 cái được bỏ một cái cao nhất.

## Ngân sách

**Performance budget** là giới hạn bạn tự đặt, ví dụ gói JavaScript tải đầu tối đa 170kB sau nén (số ví dụ). CI đỏ khi vượt. Không có giới hạn thì gói phình từng chút mà không ai thấy.

Cache là cách rẻ nhất cho lượt xem sau. File có mã băm trong tên, như `app.3f9a.js`, được đặt `Cache-Control: max-age=31536000, immutable`. HTML thì phải hỏi lại mỗi lần. Bài khóa cache và CDN đã nói vì sao.

:::key
Đo, tìm đoạn lớn nhất, sửa đoạn đó, đo lại. Sửa theo cảm giác thường tối ưu đúng thứ không chậm.
:::

# lam-theo

## Gom số đo và lấy p75

Server nhận số đo từ trình duyệt. Đoạn Go này tính p75 theo cách "lấy phần tử gần nhất".

:::walk go vitals.go
func P75(values []float64) float64 {
	if len(values) == 0 {
		return 0
	}
	sorted := slices.Clone(values)
	slices.Sort(sorted)
	rank := (len(sorted)*3 + 3) / 4
	return sorted[rank-1]
}

func Rate(v, good, poor float64) string {
	switch {
	case v <= good:
		return "tốt"
	case v <= poor:
		return "cần cải thiện"
	}
	return "kém"
}
---
5-6 | Sắp bản sao, không đụng mảng của người gọi.
7-8 | `rank` là 75% số phần tử, làm tròn lên. Có 8 mẫu thì lấy mẫu thứ 6.
11-18 | Đúng ngưỡng "tốt" vẫn là tốt. Một hàm dùng cho cả ba chỉ số.
:::

:::parsons js
prompt: Xếp vòng lặp chia việc, cứ quá 50ms thì nhường luồng.
let sliceStart = now();
for (const [i, item] of items.entries()) {
  results.push(work(item));
  if (i < items.length - 1 && now() - sliceStart >= 50) {
    await yieldToMain();
    sliceStart = now();
  }
}
:::

## MONSPORT làm gì

:::monsport apps/web/src/main.tsx
Font được đóng gói cùng app qua `@fontsource`, không tải từ dịch vụ ngoài:

```tsx
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/500.css';
```

Các file CSS của gói này khai `font-display: swap`. Chúng cũng chia theo `unicode-range`, nên trình duyệt chỉ tải phần chữ trang cần. File này nạp bảy độ đậm của hai họ font. Đó là chỗ đáng đo trước khi thêm độ đậm thứ tám. App web hiện chưa chia mã theo route bằng `lazy`.
:::

:::pitfall Chấm điểm bằng một lần chạy Lighthouse
Một lần chạy trên máy mạnh không nói gì về p75 của khách. Chạy vài lần, giả lập mạng và CPU chậm, và đối chiếu với số đo thật.
:::

:::pitfall Lazy load tất cả ảnh
Lazy load giúp ảnh nằm dưới màn hình. Với ảnh đầu trang, nó làm trễ đúng thứ LCP đang đo.
:::

## Khi nào chưa cần tối ưu

Cả ba chỉ số đã tốt ở p75 trên điện thoại thì dừng. Công sức thêm vài chục mili giây hiếm khi đáng code khó đọc hơn. Màn hình quản trị nội bộ vài người dùng cũng vậy: chỉ sửa khi họ thấy phiền.
