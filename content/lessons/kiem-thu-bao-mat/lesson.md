# doan

## Máy quét xanh, khách vẫn đọc được đơn người khác

Đây là một app đặt sân **giả định**. Nhóm thêm một máy quét mã tĩnh vào CI. Một tuần sau nó báo **0 lỗi mức cao**. Cả nhóm ghi vào báo cáo: "đã kiểm bảo mật".

Tháng sau, một khách nhận ra: đổi số đơn trên địa chỉ là xem được đơn của người lạ, gồm tên và số điện thoại.

:::predict
q: Máy quét chạy đúng. Vì sao nó không thấy lỗi này?
- Vì máy quét chỉ đọc được file cấu hình, không đọc mã
- Vì lỗi chỉ xuất hiện khi database có hàng triệu dòng
* Vì máy không biết đơn nào thuộc ai, nên không biết thiếu kiểm quyền là sai
- Vì mã đã được biên dịch trước khi máy quét kịp đọc
why: Luật "đơn này của ai" nằm trong nghiệp vụ. OWASP ghi rõ công cụ phân tích mã **khó tự tìm** lỗi xác thực và phân quyền. Muốn bắt, bạn phải **viết luật đó thành test**.
:::

:::sim threat-dfd
Bấm "Tắt hết biện pháp" rồi chọn "Cổng thanh toán". Bật "Kiểm chữ ký webhook". Với mỗi mối đe dọa trên màn hình, nghĩ một test sẽ **đỏ** nếu biện pháp bị gỡ. Danh sách mối đe dọa của sim là cố định, nó không quét app thật.
:::

# hieu

## ASVS: danh sách yêu cầu để kiểm

**OWASP ASVS** (Application Security Verification Standard), bản **5.0.0** (tháng 5/2025), là danh sách yêu cầu bảo mật có đánh số. Có ba mức:

| Mức | Phần yêu cầu (xấp xỉ) | Dùng khi |
|---|---|---|
| L1 | 20% | điểm bắt đầu tối thiểu |
| L2 | thêm 50%, tổng 70% | đích của đa số ứng dụng |
| L3 | thêm 30% | hệ cần chứng minh mức cao nhất |

Trích một yêu cầu kèm phiên bản, ví dụ `v5.0.0-8.2.2`: dữ liệu cụ thể chỉ ai được cấp quyền mới truy cập được. Ghi phiên bản vì số mục đổi giữa các bản.

Chọn mức theo rủi ro của app, rồi bỏ chương không dùng tới, ví dụ WebRTC. OWASP **không** cấp chứng chỉ ASVS cho ai.

## Yêu cầu thành test

Một yêu cầu tốt là một câu kiểm được. "An toàn" không kiểm được. "Người dùng B gọi hủy đơn của A nhận 404" kiểm được.

Mỗi dòng trong mô hình mối đe dọa cho ra một **test âm**: thử làm điều bị cấm và đòi bị từ chối. Test chạy ở mỗi lần đổi mã, nên lỗ không mở lại âm thầm.

## Bốn loại công cụ

| Loại | Nhìn vào đâu | Bắt tốt | Sót |
|---|---|---|---|
| **SAST** (tĩnh) | mã nguồn | mẫu nguy hiểm như nối chuỗi SQL | quyền, nghiệp vụ, cấu hình |
| **SCA** (thành phần) | thư viện và phiên bản | lỗ hổng đã công bố | lỗi trong mã bạn viết |
| **DAST** (động) | app đang chạy | header thiếu, phản hồi lạ | đường không được gọi tới |
| **Fuzz** | một hàm với đầu vào sinh ra | panic, vượt biên | luật bạn không khẳng định |

SAST có nhiều **false positive** (báo lỗi giả). Với Go, `govulncheck` chỉ báo lỗ hổng mà mã của bạn **gọi tới được**, nên ít ồn hơn.

Với DAST, ví dụ ZAP baseline: nó đi qua trang và chỉ **quét thụ động**, không tấn công. Quét chủ động gửi request xấu thật, chỉ chạy trên bản thử của bạn.

## Phân loại phát hiện

Công cụ sinh ra danh sách, người quyết định. **Triage** (phân loại) hỏi ba câu:

1. Có thật không? Mã đó có chạy không?
2. Ai khai thác được, và được gì?
3. Sửa ngay, hẹn hạn, hay bỏ qua có lý do?

**CVSS** (Common Vulnerability Scoring System) chấm độ nghiêm trọng từ 0 tới 10: Low 0,1 đến 3,9; Medium 4,0 đến 6,9; High 7,0 đến 8,9; Critical từ 9,0. FIRST nói rõ: điểm cơ sở đo **độ nghiêm trọng, không đo rủi ro**. Lỗ 9,8 trong thư viện chỉ dùng khi build có thể ít gấp hơn lỗ 6,5 ở trang đăng nhập.

Mỗi lần bỏ qua phải có **lý do** và **ngày hết hạn**. Không có hạn thì "bỏ tạm" thành mãi mãi.

## Pentest: chỉ khi được phép

**Pentest** (kiểm thử xâm nhập) là người được thuê thử phá như kẻ tấn công. Trước khi chạm vào hệ thống nào, cần **giấy cho phép** của chủ hệ thống, ghi:

- địa chỉ nào **trong phạm vi**, cái gì không;
- khung giờ, người liên lạc khi có sự cố;
- dữ liệu nào được đọc, cách giữ và xóa bằng chứng.

Không có giấy thì dừng. Ở Việt Nam, Điều 289 Bộ luật Hình sự 2015 (đã sửa đổi) quy định tội xâm nhập trái phép vào mạng máy tính hay phương tiện điện tử của người khác. Từ ngày 1/3/2027, Bộ luật Hình sự số 36/2026/QH16 thay thế bộ luật này, nên số điều và nội dung có thể khác. Phần này tra ngày 25/12/2026, không phải tư vấn pháp lý. Hãy xem bản văn đang có hiệu lực. Bên thứ ba như cloud hay cổng thanh toán có điều khoản riêng.

Giống thuê thợ khóa thử khóa kho sân: có hợp đồng thì là kiểm định, không có thì là đột nhập. Chỗ ví von gãy: với máy chủ, chỉ một lệnh quét cũng đã là chạm vào cửa.

## Nhận báo lỗ hổng

Người lạ tìm thấy lỗi cần một chỗ để báo. RFC 9116 định nghĩa file `/.well-known/security.txt`, bắt buộc có `Contact` và `Expires`. Kèm chính sách: phạm vi, thời gian phản hồi, cam kết không kiện người làm đúng luật chơi. OWASP khuyên báo riêng trước, công bố sau khi có bản vá.

Muốn luyện tay thì dùng **CTF** (thi tìm cờ trong hệ dựng sẵn) và lab cố tình có lỗi chạy trên máy bạn. **Red team** đóng vai tấn công, **blue team** đóng vai phòng thủ, để xem cảnh báo có kêu không.

:::scene defense-layers
Mở tab "Thử thay đổi". Tắt "Quyền DB" rồi bấm "App đòi xoá bảng". Bấm "Bật lại tất cả", tắt "Sao lưu và log", bấm "Mất database". Mỗi lớp cần một phép thử riêng chứng minh nó còn hoạt động: sao lưu thì phải khôi phục thử. Cảnh chỉ cho mỗi sự kiện một đường đi, hệ thật có nhiều đường hơn.
:::

:::key
Công cụ tìm mẫu đã biết. Luật của bạn thì chỉ test của bạn biết. Thử hệ thống người khác phải có văn bản cho phép.
:::

# lam-theo

## Fuzz một hàm bảo vệ

Hàm này nhận tham số `next` sau đăng nhập. Nó chỉ được trả đường dẫn **nội bộ**, không để chuyển người dùng sang trang lạ (open redirect).

:::walk go redirect.go
func SafeNext(next string) string {
	u, err := url.Parse(next)
	if err != nil || u.Scheme != "" || u.Host != "" || !strings.HasPrefix(next, "/") {
		return "/"
	}
	if strings.HasPrefix(next, "//") || strings.Contains(next, `\`) {
		return "/"
	}
	return next
}

func FuzzSafeNext(f *testing.F) {
	for _, s := range []string{"/bookings", "//evil.example", `/\evil.example`, "https://evil.example"} {
		f.Add(s)
	}
	f.Fuzz(func(t *testing.T, next string) {
		out := SafeNext(next)
		if !strings.HasPrefix(out, "/") || strings.HasPrefix(out, "//") || strings.Contains(out, `\`) {
			t.Errorf("SafeNext(%q) = %q", next, out)
		}
	})
}
---
2-5 | Từ chối đường có scheme hay host, và đường không bắt đầu bằng `/`.
6-8 | `//evil.example` là địa chỉ host khác. Dấu `\` bị một số trình duyệt đọc như `/`.
13-15 | **Corpus** mồi: các ví dụ đã biết là hiểm. Chúng chạy như test thường với `go test`.
16-21 | Fuzz sinh đầu vào mới và kiểm **bất biến**, không so với kết quả cố định.
:::

Bản nháp đầu kiểm `u.Path` thay cho `next`. Fuzz tìm ra `%2F` trong vài giây: `url.Parse` giải mã nó thành `/`, nhưng chuỗi trả về không bắt đầu bằng `/`. Chạy `go test -fuzz=FuzzSafeNext -fuzztime=30s`. Đầu vào làm hỏng được ghi vào `testdata/fuzz/`. Commit nó để thành test hồi quy.

:::parsons go
prompt: Xếp các bước của một đợt pentest đúng luật.
permit := writtenPermission(owner)
scope := agreeScope(permit)
window := scheduleTest(scope)
findings := test(scope, window)
report := writeReport(findings)
fixAndRetest(report)
:::

:::monsport osv-scanner.toml
CI của MONSPORT (`.github/workflows/ci.yml`) có hai việc. `secrets` quét commit mới bằng gitleaks, phiên bản ghim và kiểm SHA-256. `deps` quét lockfile bằng osv-scanner. Mỗi lỗ hổng được bỏ qua nằm trong `osv-scanner.toml`, có lý do và ngày hết hạn:

```toml title="Dạng của một mục, giá trị là ví dụ"
[[IgnoredVulns]]
id = "GHSA-xxxx-xxxx-xxxx"
effectiveUntil = 2027-01-31
reason = "Vì sao chưa chạm tới được đoạn code lỗi."
```

Đây là triage viết thành file: có người chịu trách nhiệm đọc lại trước ngày đó.
:::

:::pitfall Đo bảo mật bằng số công cụ
Thêm công cụ mà không ai đọc kết quả chỉ tạo tiếng ồn. Bắt đầu bằng ít cổng, chặn merge thật.
:::

:::pitfall Quét thử "cho biết" hệ thống người khác
Kể cả quét cổng nhẹ. Không có văn bản cho phép thì không làm.
:::

## Khi nào chưa cần

Trang tĩnh không đăng nhập chưa cần pentest thuê ngoài. Bắt đầu bằng test âm cho quyền, SCA và quét secret. Thuê pentest khi có tiền, dữ liệu cá nhân nhiều, hay khách hàng đòi. Fuzz đáng nhất ở parser và nơi đọc dữ liệu từ ngoài.
