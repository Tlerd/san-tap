# doan

## "Thêm ví điện tử tuần này" đối đầu "đừng đụng vào nữa"

Đây là tình huống giả định ở một app đặt sân đã lớn. Tháng này có ba lần lỗi đặt sân sau deploy. Người lo vận hành muốn ngừng phát hành hai tuần. Người lo sản phẩm muốn ra thanh toán bằng ví trước giải cuối tuần.

Cả hai đều có lý. Cuộc họp dài một tiếng. Người nói to hơn thắng. Tháng sau cãi lại từ đầu.

:::predict
q: Cách nào giải quyết được cuộc cãi này **lâu dài**?
- Cho trưởng nhóm vận hành quyền phủ quyết mọi lần phát hành
* Thỏa thuận trước một mức hỏng được phép, đo nó, và định sẵn việc gì xảy ra khi vượt
- Đặt mục tiêu không bao giờ lỗi, rồi mỗi lỗi phạt người viết code
- Phát hành theo lịch cố định mỗi tháng, bất kể số liệu ra sao
why: Quyền phủ quyết và lịch cố định không dựa trên tình trạng thật. Mục tiêu "không lỗi" không đạt được nên bị bỏ qua. Con số thỏa thuận trước làm cuộc cãi xảy ra **một lần**, lúc mọi người còn bình tĩnh.
:::

Trước khi tới con số, hãy xử lý một sự cố. Để ý ai biết có lỗi, và sau bao lâu.

:::sim incident-timeline
Chọn "Sự cố 1", kéo "Ngưỡng cảnh báo" từ 30% xuống 3%, so "Phát hiện sau" với "Báo động giả trong một ngày thường". Rồi bấm "Xem log" và "Rollback bản mới".
:::

Mô phỏng này dùng ngưỡng tỉ lệ lỗi cố định. Nó chưa biết SLO hay budget. Bạn vừa thấy thế khó: ngưỡng thấp thì kêu bậy, ngưỡng cao thì biết muộn.

# hieu

## Error budget là một thỏa thuận

SLI, SLO, SLA và cách tính burn rate cơ bản đã có ở bài `quan-sat`. Phần còn lại: sách *Site Reliability Engineering* của Google (bản 2016) dùng chúng để **ra quyết định**.

Vấn đề gốc là động cơ ngược nhau. Developer được đánh giá theo tốc độ ra tính năng. SRE được đánh giá theo độ ổn định. Sách đề xuất: hai bên cùng chốt SLO, phần được phép hỏng là **error budget**, và một hệ giám sát trung lập đo nó. Còn budget thì cứ phát hành. Cạn thì chậm lại hoặc dừng.

Lợi ích không hiển nhiên: developer thấy budget sắp cạn sẽ tự đòi test thêm. SRE cũng không còn là người chuyên nói "không". Điều kiện đi kèm: SRE phải thật sự có quyền chặn phát hành.

Vì sao không nhắm 100%? Sách ước lượng mỗi số 9 thêm vào có thể đắt gấp khoảng 100 lần số trước. Trong khi người dùng nhận được thêm rất ít.

## Chính sách viết sẵn

Sổ tay (Workbook) của Google có một chính sách mẫu. Tính trên cửa sổ bốn tuần:

| Tình huống | Việc phải làm |
|---|---|
| Còn trong SLO | Phát hành bình thường |
| Vượt budget | Dừng mọi thay đổi và phát hành, trừ lỗi P0 và bản vá bảo mật |
| Một sự cố ăn hơn 20% budget | Viết postmortem, có ít nhất một việc P0 sửa nguyên nhân gốc |
| Một loại lỗi ăn hơn 20% budget trong một quý | Đưa một việc P0 vào kế hoạch quý |
| Hai bên không đồng ý cách tính | CTO quyết |

**P0** là mức ưu tiên cao nhất. Chính sách mẫu cũng nói rõ nó **không phải hình phạt**. Nó cho phép đội được dồn sức vào độ tin cậy khi số liệu bảo vậy.

Ví dụ: SLO 99,9% và 2.000.000 lượt đặt trong bốn tuần. Budget là 2.000 lượt hỏng. Một sự cố làm hỏng hơn 2.000 × 20% = 400 lượt thì phải có postmortem.

Postmortem **blameless** (không đổ lỗi) tìm nguyên nhân trong hệ thống và quy trình. Nó giả định mọi người đã làm hợp lý với thông tin lúc đó. Bài `ung-pho-su-co` đã hướng dẫn viết nó.

## Burn rate: nhiều cửa sổ, hai mức khẩn

**Burn rate** bằng tỉ lệ lỗi chia cho `1 − SLO`. Workbook đề xuất ba luật cho SLO 99,9% và kỳ 30 ngày:

| Mức | Cửa sổ dài | Cửa sổ ngắn | Burn rate | Budget đã mất |
|---|---|---|---|---|
| Gọi người trực | 1 giờ | 5 phút | 14,4 | 2% |
| Gọi người trực | 6 giờ | 30 phút | 6 | 5% |
| Mở ticket | 3 ngày | 6 giờ | 1 | 10% |

Luật chỉ kêu khi **cả hai** cửa sổ cùng vượt ngưỡng. Cửa sổ dài chứng minh đã mất đáng kể. Cửa sổ ngắn chứng minh **vẫn đang** mất, nên chuông tắt nhanh sau khi sửa.

Cột cuối tính được từ ba cột trước. 30 ngày là 720 giờ. Cháy tốc độ 14,4 trong 1 giờ ăn 14,4 × 1 / 720 = 2%. Cháy 6 trong 6 giờ ăn 6 × 6 / 720 = 5%.

Vì sao cần luật thứ hai? Tỉ lệ lỗi 1% là burn rate 10, thấp hơn 14,4 nên luật đầu im. Nhưng nó ăn hết budget 30 ngày chỉ trong 3 ngày.

Cảnh báo này yếu khi traffic thấp. Sân ít khách, vài request mỗi giờ, thì một lỗi đã thành tỉ lệ rất lớn. Workbook gợi ý: tạo traffic giả, gộp các service liên quan, làm lỗi bớt hại, hoặc hạ SLO hay kéo dài cửa sổ.

## Toil: việc lặp làm chết dần đội

**Toil** là việc vận hành thủ công, lặp lại, tự động hóa được, mang tính chữa cháy, không để lại giá trị lâu dài, và tăng theo quy mô. Chủ sân mới nào bạn cũng chèn dữ liệu bằng tay: đó là toil. Họp và giấy tờ không tính, chúng là overhead.

Google đặt mục tiêu toil **dưới 50%** thời gian của mỗi SRE. Phần còn lại dành cho việc kỹ thuật làm toil giảm đi. Sách cho biết khảo sát hằng quý ra trung bình khoảng 33%, nhưng từng người dao động từ 0% tới 80%. Một ít toil không xấu. Nhiều quá thì người ta chán và nghỉ.

On-call cũng có trần. Tối đa **2 sự cố mỗi ca 12 giờ**, vì một sự cố cần khoảng 6 giờ để xử lý và viết lại. Không quá 25% thời gian dành cho trực. Vì vậy đội một địa điểm cần ít nhất 8 người, đội hai địa điểm ít nhất 6 người mỗi nơi.

:::key
Error budget biến "bao ổn định là đủ" thành một con số hai bên chốt **trước** khi có chuyện, kèm việc phải làm khi nó cạn.
:::

# lam-theo

## Chính sách thành code

:::walk go policy.go
type Window struct{ Total, Bad int }

func BudgetLeft(slo float64, w Window) float64 {
	if w.Total == 0 {
		return 1
	}
	allowed := float64(w.Total) * (1 - slo)
	return 1 - float64(w.Bad)/allowed
}

type Change string

const (
	Feature  Change = "feature"
	P0       Change = "p0"
	Security Change = "security"
)

func CanRelease(slo float64, fourWeeks Window, c Change) bool {
	if c == P0 || c == Security {
		return true
	}
	return BudgetLeft(slo, fourWeeks) >= 0
}
---
1 | Số liệu của cả cửa sổ bốn tuần. `Bad` là lượt đặt hỏng.
3-9 | Phần budget còn lại: 1 là còn nguyên, 0 là vừa hết, âm là đã vượt. Không có traffic thì chưa mất gì.
19-21 | Hai ngoại lệ của chính sách mẫu. Đang cạn budget mà chặn cả bản vá thì tình hình tệ thêm.
23 | Vượt budget mới dừng. Con số này do CI đọc, không do người nói to nhất.
:::

`slo` phải nhỏ hơn 1. SLO 100% làm `allowed` bằng 0, và đó cũng là mục tiêu không nên đặt.

:::parsons go
prompt: Xếp các bước của hàm quyết định có gọi người trực không.
func ShouldPage(long, short Window, slo, limit float64) bool {
	burn := func(w Window) float64 {
		if w.Total == 0 { return 0 }
		return float64(w.Bad) / float64(w.Total) / (1 - slo)
	}
	return burn(long) >= limit && burn(short) >= limit
}
:::

:::monsport docs/vi/design/2026/11/2026-11-10-ke-hoach-maintain.md
MONSPORT chưa đặt SLO hay error budget. Kế hoạch giám sát ngày 29/11/2026 ghi thẳng đây là khoảng trống. Tài liệu đó đã bị thay thế ngày 22/12/2026, chỉ còn mục khoảng trống được dùng tiếp.

Bài học đáng chép ở đây: một trong các lý do là script lúc đó chỉ đếm số lỗi 5xx, **không đếm tổng số request**. Không có mẫu số thì không có tỉ lệ lỗi, không có SLI, nên chưa thể bàn tới budget. Muốn làm theo Google, bước đầu tiên là đếm cả lượt tốt.
:::

:::pitfall Có SLO nhưng không ai chịu dừng
Budget cạn mà vẫn phát hành vì "tính năng này gấp" thì con số chỉ để trang trí. Chính sách phải được người có quyền đồng ý trước, gồm cả người lo sản phẩm.
:::

:::pitfall Đo ở chỗ tiện thay vì chỗ khách đứng
Server trả 200 nhanh nhưng app trắng màn hình thì SLI ở server vẫn đẹp. Đo gần người dùng nhất mà bạn đo được.
:::

## Đánh đổi, và khi nào đừng làm theo

Cái được là quyết định nhanh và công bằng. Cái mất là công đo đạc, và đôi khi phải hoãn một tính năng đang cần.

Google có đội SRE riêng, nhiều traffic và nhiều người trực. **Đừng chép nguyên** khi:

- App một người làm. Không có hai bên để thỏa thuận. Giữ một SLO và một thói quen: cạn thì sửa lỗi trước.
- Traffic quá thấp. Ba luật burn rate sẽ kêu loạn, hãy đếm số lỗi tuyệt đối.
- Sản phẩm còn đang tìm xem ai cần nó. Đóng băng phát hành lúc đó có thể hại hơn vài lỗi.
- Chưa đủ người để chia ca. Đừng gọi đó là on-call 24/7, hãy nói rõ giờ nào có người.
