# doan

## Hai giờ sáng

Đây là app đặt sân **giả định**. Số và giờ dưới đây là ví dụ. Lúc 2 giờ sáng, cảnh báo cho thấy API key của đối tác đang gọi hoàn tiền từ một địa chỉ lạ.

Ba người cùng vào. Một người khởi động lại server. Một người xóa các bản ghi hoàn tiền "rác". Một người đọc code. Không ai biết người kia làm gì. Một giờ sau tiền vẫn đi, và dữ liệu để biết đã mất bao nhiêu cũng không còn nguyên.

:::predict
q: Key bị lộ đang được dùng. Việc nào nên làm đầu tiên?
- Sửa chỗ trong code làm key bị lộ rồi deploy
- Xóa các bản ghi hoàn tiền sai cho số liệu sạch
* Chụp lại log liên quan rồi khóa ngay key đó
- Viết thông báo đầy đủ nguyên nhân cho mọi khách
why: Trước hết **chặn lan**, và đừng phá bằng chứng. Tìm gốc và báo cáo đầy đủ làm sau khi tiền đã ngừng đi.
:::

:::sim incident-timeline
Chọn "Sự cố 2". Lần đầu chỉ bấm "Đợi thêm 1 phút" vài lần rồi "Khóa API key đối tác (2′)". Làm lại, lần này "Xem log (4′)" trước khi khóa. So "Chặn đà sau" và "Thiệt hại". Số trong sim là ví dụ.
:::

# hieu

## Vòng đời

Nhiều người thuộc vòng cũ của NIST: **chuẩn bị, phát hiện và phân tích, chặn lan, gỡ gốc, khôi phục, rút kinh nghiệm**. Bản SP 800-61r3 (4/2025) thay bản r2 và xếp lại theo sáu chức năng của CSF 2.0 (khung quản lý rủi ro của NIST):

| Giai đoạn cũ | Chức năng CSF 2.0 |
|---|---|
| chuẩn bị | Govern, Identify, Protect |
| phát hiện và phân tích | Detect |
| chặn lan, gỡ gốc, khôi phục | Respond, Recover |
| rút kinh nghiệm | Identify, phần cải tiến |

Điểm đổi chính: bài học chia sẻ **ngay khi thấy**, không đợi sự cố xong. Các bước vẫn dùng được:

1. **Phát hiện**: có đúng là sự cố không, nặng tới đâu.
2. **Chặn lan** (contain): khóa key, cách ly máy, tắt tính năng, rollback.
3. **Gỡ gốc** (eradicate): bỏ cửa vào và thứ kẻ tấn công để lại.
4. **Khôi phục** (recover): chạy lại, theo dõi kỹ, đối soát dữ liệu.

## Vai trò

SRE Book mượn mô hình chỉ huy hiện trường:

- **Incident commander** (chỉ huy): giữ bức tranh chung, giao việc.
- **Operations**: nhóm **duy nhất** được thay đổi hệ thống.
- **Communication**: báo tin định kỳ.
- **Planning**: việc dài hơn, như ghi lỗi và chuyển ca.

Nhóm hai người thì một người chỉ huy kiêm báo tin, một người sửa. Chuyển chỉ huy phải nói rõ và chờ người kia xác nhận.

Tuyên bố sự cố **sớm**. Theo SRE Book, chỉ cần một trong ba: phải gọi thêm nhóm khác, khách nhìn thấy, hoặc phân tích một giờ vẫn chưa ra.

## Timeline và bằng chứng

Mở ngay một tài liệu chung, mỗi dòng là giờ, ai, làm gì, thấy gì. Dùng **một múi giờ**, nên là UTC. NIST khuyên ghi lại cả hành động của người điều tra và giữ tính toàn vẹn của hồ sơ.

Trước khi phá, hãy **chụp**: xuất log, snapshot đĩa, lưu cấu hình đang chạy. Khởi động lại làm mất thứ trong bộ nhớ. Ghi ai lấy, lúc nào, và mã băm SHA-256 của file. Có khả năng kiện tụng thì cần **chain of custody** (chuỗi ghi ai giữ bằng chứng) chặt hơn.

Đừng xóa hay sửa dữ liệu bị ảnh hưởng. Đánh dấu nó, rồi đối soát.

:::scene observability {"mode": "incident"}
Ở "Thử thay đổi", làm hai lần theo hai thứ tự khác nhau và so số lượt bị lợi dụng cùng tình trạng bằng chứng.
:::

## Báo tin

Người ngoài đội cần tin đều đặn, kể cả khi chưa có gì mới.

Nói điều đã biết, điều chưa biết, và **giờ của bản tin kế**. Không đoán nguyên nhân. Nếu dữ liệu cá nhân bị lộ thì luật có thể đặt **thời hạn** báo cơ quan và người bị ảnh hưởng. Người phụ trách pháp lý phải vào sớm. Bài dữ liệu cá nhân nói về luật Việt Nam.

## Postmortem không đổ lỗi

**Postmortem** là bản ghi sau sự cố: ảnh hưởng, việc đã làm để giảm, nguyên nhân, việc ngăn lặp lại. **Blameless** nghĩa là tìm nguyên nhân trong hệ thống và quy trình, không kết tội người. Người ta đã hành động theo thông tin họ có lúc đó.

"An deploy nhầm" không sửa được gì. "Pipeline cho deploy khi test đỏ" thì sửa được.

Mỗi **action item** cần: một việc cụ thể, **một người** chịu trách nhiệm, một hạn, và cách biết đã xong. "Cẩn thận hơn" không phải action item.

:::key
Chặn lan trước, giữ bằng chứng trong lúc chặn, mỗi lúc một người chỉ huy. Sự cố chỉ xong khi bài học đã thành việc có người làm.
:::

# lam-theo

## Ba con số từ timeline

:::walk go timing.go
type Times struct {
	Started, Detected, Mitigated, Recovered time.Time
}

func (t Times) Report() (detect, mitigate, recover time.Duration, err error) {
	if t.Detected.Before(t.Started) || t.Mitigated.Before(t.Detected) ||
		t.Recovered.Before(t.Mitigated) {
		return 0, 0, 0, errors.New("timeline sai thứ tự")
	}
	return t.Detected.Sub(t.Started), t.Mitigated.Sub(t.Started),
		t.Recovered.Sub(t.Started), nil
}
---
1-3 | `Started` là lúc **bắt đầu thật**, thường tìm ra sau khi đọc log. Nó khác lúc chuông kêu.
6-9 | Giờ lộn thứ tự thường do trộn múi giờ. Báo lỗi thay vì ra số âm.
10-11 | Cả ba tính từ lúc bắt đầu, vì khách chịu thiệt từ lúc đó.
:::

Phát hiện lâu thì sửa **cảnh báo**. Chặn lâu thì sửa **runbook** và công cụ. Khôi phục lâu thì sửa **backup** và quy trình đối soát.

## Runbook

**Runbook** là các bước viết sẵn cho một loại sự cố, để người đang buồn ngủ vẫn làm đúng.

:::parsons bash
prompt: Xếp runbook khi một API key của đối tác bị lộ.
mở kênh sự cố và chỉ định người chỉ huy
xuất log dùng key đó và tính mã băm file
khóa key đang bị lộ
cấp key mới cho đối tác qua kênh đã xác minh
tìm và sửa chỗ làm lộ key
đối soát các giao dịch trong thời gian bị lộ
:::

:::monsport .github/workflows/deploy.yml
MONSPORT có sẵn một bước chặn lan tự động. Bản mới lên mà kiểm sức khỏe hỏng thì traffic quay về bản trước:

```yaml
# A revision that starts but fails its health check must not keep the traffic.
# A migration that already ran stays: write each migration so the old revision still works with it.
- name: Roll back to the previous revision
```

Dòng thứ hai đáng đọc kỹ: rollback code **không** rollback database. Còn về phiên đăng nhập, `schema.prisma` có cột `User.sessionsValidFrom`: cookie cấp trước mốc này bị từ chối. Đó là loại công cụ chặn lan nên có **trước** khi cần.
:::

:::pitfall Sửa gốc khi còn đang chảy
Debug một giờ trong lúc key vẫn dùng được. Chặn trước, dù cách chặn thô như tắt tính năng.
:::

:::pitfall Runbook không ai từng chạy
Lệnh đã đổi tên, người trực không có quyền. Tập thử định kỳ trên môi trường thử.
:::

## Khi nào làm gọn

- Lỗi nhỏ, rollback là xong, không mất dữ liệu: một dòng ghi chú và một ticket là đủ.
- Làm một mình: vẫn mở file timeline. Bỏ phần chia vai.
- Đừng tự làm điều tra số khi có khả năng kiện tụng hoặc lộ dữ liệu lớn. Gọi người chuyên, và đừng đụng vào máy.
