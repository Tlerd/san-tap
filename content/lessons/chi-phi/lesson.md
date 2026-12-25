# doan

## Hóa đơn gấp ba, không ai đổi gì "lớn"

Chuyện giả định, mọi số là ví dụ. Tháng trước app đặt sân tốn 2 triệu đồng tiền cloud. Tháng này 6 triệu. Số đơn chỉ tăng 10%.

Ba thay đổi nhỏ đã vào: bật log toàn bộ request để gỡ lỗi, thêm ảnh sân dung lượng gốc, và đặt tối thiểu 4 instance "cho chắc". Không ai hỏi chúng tốn bao nhiêu.

:::predict
q: Việc nên làm đầu tiên là gì?
* Tách hóa đơn theo từng dịch vụ và từng ngày, tìm khoản nào tăng
- Mua gói cam kết ba năm để mọi đơn giá đều được giảm
- Chuyển cả hệ sang nhà cung cấp khác có bảng giá thấp hơn
- Cắt số instance xuống một và xem khách có than phiền không
why: Chưa biết tiền đi đâu thì mọi cách giảm đều là đoán. Cam kết ba năm trên một cách dùng đang lãng phí còn khóa sự lãng phí lại.
:::

Phần lớn tiền tính theo **máy bật bao lâu**, không theo việc nó làm. Hãy thử.

:::scene cloud-datacenter {"view": "scale"}
Mở tab "Thử thay đổi". Ở "Chọn thí nghiệm" chọn "Máy ảo hay serverless". Đặt "Số máy ảo" 5 rồi 8, đọc "Giờ máy ngồi chơi" và "Phần tải bị từ chối". Đổi "Cách chạy" sang "Serverless".
:::

# hieu

## Bốn chỗ tiền chảy

- **Compute**: CPU và bộ nhớ, tính theo thời gian được cấp.
- **Storage**: dữ liệu, index, bản sao lưu. Chỉ tăng nếu không ai xóa.
- **Egress**: dữ liệu đi ra khỏi cloud hoặc qua region. Ảnh là nguồn hay gặp.
- **Dịch vụ tính theo lượng**: log, request, tin nhắn SMS.

## Chi phí trên một đơn

Tổng hóa đơn không cho biết hệ đang hiệu quả hơn hay kém đi. Hãy tính **unit cost**: tiền cho một đơn vị nghiệp vụ, ở đây là một đơn đặt.

Giả sử phần cố định 1,2 triệu mỗi tháng và phần theo đơn 30đ. Với 20.000 đơn: (1.200.000 + 600.000) / 20.000 = **90đ**. Với 100.000 đơn: (1.200.000 + 3.000.000) / 100.000 = **42đ**. Phần cố định loãng ra. Nếu unit cost tăng khi số đơn tăng, có thứ đang phình không theo nghiệp vụ.

Gắn nhãn (label, tag) cho tài nguyên theo tính năng thì mới tách được hóa đơn.

## Ngồi chơi cũng trả tiền

Đường tải trong scene cần tổng 54 giờ máy mỗi ngày. Giữ 8 máy suốt ngày là trả 192 giờ. **Scale về 0** (tắt hết khi không có request) chỉ trả 54, đổi lại có **cold start**: request đầu phải chờ máy khởi động.

Cloud Run có hai cách tính. **Request-based** chỉ tính lúc đang xử lý, đơn giá cao hơn. **Instance-based** tính suốt đời instance, đơn giá thấp hơn.

| Giá niêm yết Tier 1, ngày 25/12/2026, mỗi giây | Request-based | Instance-based |
|---|---|---|
| 1 vCPU | $0,000024 | $0,000018 |
| 1 GiB bộ nhớ | $0,0000025 | $0,000002 |

Với 1 vCPU và 0,5 GiB: 0,00002525 so với 0,000019. Tỷ lệ 0,000019 / 0,00002525 ≈ **75%**. Instance bận hơn 75% thời gian thì instance-based rẻ hơn. Phép tính này bỏ qua phần miễn phí và phí request. Region `asia-southeast1` thuộc Tier 2, giá cao hơn. Hãy mở bảng giá trước khi quyết.

## On demand, cam kết, spot

| Cách mua | Được | Mất |
|---|---|---|
| On demand | trả theo dùng, bỏ lúc nào cũng được | đơn giá cao nhất |
| Cam kết 1 hoặc 3 năm | giảm giá; AWS ghi Savings Plans tới 72% | trả cả khi không dùng |
| Spot | rẻ hơn nhiều, dùng máy đang rảnh | bị lấy lại, AWS báo trước 2 phút |

Spot hợp với việc làm lại được: xuất báo cáo, chạy test. Không đặt database duy nhất lên spot.

Chỉ cam kết cho phần **đáy** của tải, không cho đỉnh. Giả sử một giờ máy on demand giá 1.000đ, cam kết 600đ nhưng trả đủ 24 giờ.

| Số máy cam kết | 0 | 1 | 2 | 8 (bằng đỉnh) |
|---|---|---|---|---|
| Tiền mỗi ngày | 54.000đ | 49.400đ | 50.800đ | 115.200đ |

Máy cam kết thứ k đáng mua khi số giờ cần tới nó lớn hơn 24 × 0,6 = 14,4. Máy thứ nhất cần 19 giờ, máy thứ hai chỉ 13 giờ. Vậy mua **một**.

## Log và egress

1 triệu request mỗi ngày, mỗi request log 2 KB, là 60 GB mỗi tháng. Với giá ví dụ 12.000đ mỗi GB, đó là 720.000đ. Giữ mọi request lỗi (1%) và lấy mẫu 10% request thành công: còn 10,9%, khoảng 78.000đ. Đặt thời hạn xóa cho log.

Ảnh 2 MB xem 50.000 lần mỗi ngày là khoảng 3 TB mỗi tháng. Thu ảnh còn 200 KB giảm mười lần, trước cả khi bàn tới CDN.

## Thiết kế rẻ nhất mà vẫn đạt SLO

**SLO** (service level objective) là mức dịch vụ đội cam kết đạt, ví dụ sẵn sàng 99,9% trong 30 ngày. Đừng hỏi "cái nào tốt nhất". Loại phương án trượt SLO, rồi lấy cái rẻ nhất.

| Số ví dụ | Sẵn sàng ước | Ngừng mỗi 30 ngày | Tiền mỗi tháng |
|---|---|---|---|
| A: một instance, một database | 99,5% | 216 phút | 1,2 triệu |
| B: hai instance, database dự phòng | 99,95% | 22 phút | 2,1 triệu |
| C: hai region | 99,99% | 4 phút | 6 triệu |

SLO 99,9% cho phép 43 phút. **Chọn B.** A rẻ hơn 900 nghìn nhưng trượt SLO. C hơn B khoảng 18 phút mỗi tháng với giá thêm 3,9 triệu, hơn 200 nghìn một phút. Nếu một phút ngừng làm mất nhiều hơn số đó, hãy sửa SLO trước rồi mới đổi thiết kế.

:::key
Đo chi phí trên một đơn. Cam kết phần đáy. Chọn thiết kế **rẻ nhất đạt SLO**, và ghi cái mình từ bỏ.
:::

# lam-theo

## Tính unit cost từ các dòng hóa đơn

:::walk go cost.go
type Line struct {
	Service string
	VND     int
}

func UnitCost(lines []Line, orders int) (total int, per float64, ok bool) {
	for _, l := range lines {
		total += l.VND
	}
	if orders <= 0 {
		return total, 0, false
	}
	return total, float64(total) / float64(orders), true
}
---
1-4 | Một dòng hóa đơn đã gom theo dịch vụ.
7-9 | Cộng mọi dòng, kể cả khoản nhỏ như log.
10-12 | Không có đơn thì không có unit cost. Trả cờ, đừng chia cho 0.
:::

:::parsons go
prompt: Xếp các việc khi hóa đơn tăng bất thường.
tách hóa đơn theo dịch vụ và theo ngày
tìm ngày bắt đầu tăng và đối chiếu với lần phát hành
tính unit cost trước và sau
sửa khoản lớn nhất trước
đặt cảnh báo theo dự báo cuối tháng
xem lại sau một tuần bằng số thật
:::

:::monsport docs/en/van-hanh/2026/10/2026-10-17-deploy-gcp.md
Hướng dẫn deploy của MONSPORT nêu chi phí ngay từ đầu. Nó bảo tạo ngân sách có cảnh báo, ví dụ 10 USD mỗi tháng. Lý do ghi trong file: "Cloud SQL bills by the hour, even when nobody uses it."

Nó cũng chỉ cách tạm dừng database khi không dùng, và nhắc rằng dung lượng và bản sao lưu vẫn tính tiền.
:::

:::pitfall Tưởng ngân sách là trần chi
Tài liệu Google ghi rõ ngân sách chỉ cảnh báo không tự chặn chi tiêu. Phải có người nhận thư và biết làm gì.
:::

:::pitfall Tối ưu khoản nhỏ
Bỏ một tuần để giảm 50 nghìn mỗi tháng là lỗ. So tiền tiết kiệm với giờ công bỏ ra.
:::

## Khi nào chưa cần

Hóa đơn nhỏ hơn một giờ công mỗi tháng: đặt một cảnh báo rồi làm việc khác. Xem lại khi unit cost đổi nhiều hoặc hóa đơn thành khoản đáng kể.
