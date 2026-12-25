# doan

## Code không có lỗi, chủ sân vẫn mất tiền

Đây là một app đặt sân **giả định**. Nó có mã khuyến mãi "giữ chỗ trước, trả sau". Khách đặt sân, sau 30 phút chưa trả thì đơn tự hủy.

Tối thứ sáu, một người đặt liền 24 khung giờ của cả cụm sân rồi không trả đồng nào (số ví dụ). Ai vào xem cũng thấy kín lịch. Sau 30 phút đơn hủy, người đó đặt lại.

Bạn đọc lại code. Đăng nhập đúng, quyền đúng, không có SQL injection, không lỗi nào trong log. Mọi test đều xanh.

:::predict
q: Mọi hàm làm đúng như thiết kế. Lỗi nằm ở đâu?
- Ở database, vì nó cho phép chèn quá nhiều dòng trong một phút
- Ở TLS, vì người này đã sửa request trên đường đi
* Ở thiết kế, vì không ai hỏi một người được giữ tối đa bao nhiêu chỗ
- Ở thư viện đăng nhập, vì nó cho một tài khoản gửi nhiều request
why: Đây là **lỗi thiết kế**: biện pháp cần có chưa bao giờ được nghĩ ra. OWASP Top 10:2025 xếp nó vào A06 Insecure Design. Viết code giỏi tới đâu cũng không sửa được một luật chưa ai đặt.
:::

Bài trước đã giới thiệu bốn câu hỏi của threat modeling. Bài này làm kỹ từng câu. Hãy bắt đầu bằng cách nghịch sơ đồ.

:::sim threat-dfd
Chọn "API đặt sân" và đọc sáu câu hỏi. Bật "Kiểm quyền từng đối tượng" và xem điểm nào giảm. Rồi chọn "Cổng thanh toán": biện pháp đó có giúp gì không? Danh sách mối đe dọa của sim là cố định, nó không quét app thật.
:::

# hieu

## Bảo vệ cái gì, khỏi ai

Trước khi hỏi "bị tấn công thế nào", hãy viết ra ba thứ.

- **Asset** (tài sản): thứ mất đi thì đau. Ví dụ số điện thoại khách, lịch trống, tiền cọc, khóa ký.
- **Actor** (tác nhân): ai chạm vào hệ thống, kể cả người có quyền thật. Ví dụ khách, nhân viên cụm sân, chủ sân đối thủ, cổng thanh toán, bot.
- **Mục tiêu bảo mật**: ba chữ **CIA**.

| Mục tiêu | Nghĩa | Hỏng ở app đặt sân |
|---|---|---|
| Confidentiality (bí mật) | chỉ người được phép mới đọc | lộ danh sách khách của một cụm |
| Integrity (toàn vẹn) | không ai sửa trái phép | đơn chưa trả bị đổi thành đã trả |
| Availability (sẵn sàng) | người được phép dùng được khi cần | khách thật không đặt được giờ tối |

Sự cố đầu bài không lộ và không sửa dữ liệu. Nó phá **availability**. Người chỉ nghĩ "bảo mật là chống lộ" sẽ bỏ sót đúng chỗ này.

## Sơ đồ luồng dữ liệu

**Data flow diagram** (DFD, sơ đồ luồng dữ liệu) chỉ có bốn loại hình:

- **External entity**: thứ ở ngoài, bạn không điều khiển, như trình duyệt hay cổng thanh toán.
- **Process**: code đang chạy, như API đặt sân.
- **Data store**: nơi dữ liệu nằm yên, như database hay kho file.
- **Data flow**: mũi tên mang dữ liệu giữa các hình trên.

Sau đó kẻ **trust boundary**: đường ngăn hai vùng có mức tin khác nhau. Mũi tên nào cắt đường đó là chỗ soi trước. Sơ đồ không cần đẹp. Nó cần **đúng**: thiếu một job nền hay một webhook là thiếu cả một lối vào.

## STRIDE: sáu câu hỏi, không phải loại nào cũng hỏi đủ

**STRIDE** là sáu chữ cái đầu của sáu kiểu mối đe dọa. Mỗi kiểu phá một tính chất.

| Chữ | Kiểu | Phá tính chất |
|---|---|---|
| S | Spoofing: giả làm người khác | xác thực |
| T | Tampering: sửa dữ liệu | toàn vẹn |
| R | Repudiation: làm rồi chối | có bằng chứng |
| I | Information disclosure: lộ tin | bí mật |
| D | Denial of service: làm tê liệt | sẵn sàng |
| E | Elevation of privilege: leo quyền | phân quyền |

Cách làm **STRIDE-per-element** của Microsoft chỉ hỏi những chữ hợp với loại hình. Nhờ vậy buổi họp không trôi vào câu vô nghĩa.

| Loại | Hỏi |
|---|---|
| External entity | S, R |
| Process | cả sáu |
| Data store | T, I, D, thêm R khi store đó là log |
| Data flow | T, I, D |

Bảng này là điểm xuất phát, không phải giới hạn. Thấy mối đe dọa ngoài bảng thì vẫn ghi.

## Abuse case: nghĩ về người dùng đúng tính năng để làm sai

**Use case** nói người dùng tử tế làm gì. **Abuse case** nói người xấu dùng chính tính năng đó thế nào. STRIDE mạnh ở kỹ thuật, còn abuse case bắt được lỗi **nghiệp vụ** như sự cố đầu bài.

Viết nó theo mẫu "Là kẻ muốn..., tôi..., để...". Rồi ghi luật chặn thành tiêu chí nghiệm thu:

| Abuse case | Luật chặn (số ví dụ) |
|---|---|
| Giữ kín lịch mà không trả | mỗi tài khoản tối đa 2 đơn chưa trả |
| Nhận mã giảm giá nhiều lần | một mã, một số điện thoại đã xác minh, một lần |
| Đánh giá xấu sân đối thủ | chỉ đánh giá được đơn đã chơi của mình |

## Chấm rủi ro để biết làm gì trước

Một buổi họp dễ ra 30 mối đe dọa, và bạn không làm hết được. Cách chấm đơn giản:

```text title="Thang ví dụ 1 đến 3"
rủi ro = khả năng xảy ra × mức thiệt hại

giữ chỗ không trả:   3 × 2 = 6
lộ backup database:  1 × 3 = 3
đổi id xem đơn:      3 × 3 = 9
```

Con số chỉ để **so sánh** các dòng với nhau. Nó không đo được gì tuyệt đối. Với mỗi dòng, chọn một trong bốn cách:

- **Mitigate**: thêm biện pháp để giảm khả năng hoặc thiệt hại.
- **Eliminate**: bỏ tính năng hay phần gây ra mối đe dọa.
- **Transfer**: chuyển trách nhiệm, ví dụ để cổng thanh toán giữ số thẻ. Phải ghi phần nào vẫn là của bạn.
- **Accept**: chấp nhận, ghi lý do, người quyết định và ngày xem lại.

Một biện pháp hiếm khi đưa rủi ro về 0. Trong sim, mỗi biện pháp chỉ trừ bớt điểm.

## Defence in depth: đừng đặt cược vào một lớp

**Defence in depth** (phòng thủ nhiều lớp) là xếp nhiều biện pháp độc lập. Lớp này hụt thì lớp sau còn đỡ. Giống giữ kho bóng: cổng sân, cửa kho, rồi sổ ghi ai mượn. Chỗ ví von gãy: kẻ tấn công phần mềm thử được hàng nghìn lần mà không ai nhìn thấy, nên lớp cuối phải biết **báo động**.

:::scene defense-layers
Mở tab "Thử thay đổi". Tắt riêng lớp "Phân quyền", bấm "Xem lượt đặt người khác". Bật lại tất cả, tắt "Kiểm đầu vào", bấm "Đầu vào phá phách". Đoán trước lớp nào chặn. Cảnh chỉ cho mỗi sự kiện một đường đi, hệ thật có nhiều đường hơn.
:::

Trong mô hình này có hai bài học. Đầu vào xấu có **hai** lớp đỡ: kiểm đầu vào và truy vấn có tham số. Còn "xem đơn người khác" chỉ có **một** lớp là phân quyền. TLS, WAF hay đăng nhập mạnh đều không đỡ hộ. Chỗ chỉ có một lớp thì lớp đó phải có test.

:::key
Vẽ sơ đồ, kẻ ranh giới, hỏi STRIDE, viết abuse case, chấm điểm, chọn cách xử lý. Mỗi biện pháp giữ lại phải có một test hoặc một cảnh báo.
:::

# lam-theo

## Từ dòng trong mô hình tới dòng trong code

Lấy tính năng "hủy đơn". Mỗi lớp trong handler trả lời một chữ STRIDE.

:::walk go cancel.go
func (h *Handler) Cancel(w http.ResponseWriter, r *http.Request) {
	user, ok := h.sessions.User(r)
	if !ok {
		http.Error(w, "Cần đăng nhập", http.StatusUnauthorized)
		return
	}
	if !h.limiter.Allow(user.ID) {
		http.Error(w, "Thử lại sau", http.StatusTooManyRequests)
		return
	}
	n, err := h.repo.CancelOwned(r.Context(), r.PathValue("id"), user.ID)
	if err != nil {
		h.log.Error("cancel failed", "err", err)
		http.Error(w, "Có lỗi, thử lại", http.StatusInternalServerError)
		return
	}
	if n == 0 {
		http.Error(w, "Không tìm thấy đơn", http.StatusNotFound)
		return
	}
	h.audit.Record(user.ID, "booking.cancel", r.PathValue("id"))
	w.WriteHeader(http.StatusNoContent)
}
---
2-6 | **S**: danh tính lấy từ phiên, không lấy từ body hay URL.
7-10 | **D**: một tài khoản không được gọi dồn dập.
11 | **E**: điều kiện chủ sở hữu nằm ngay trong câu lệnh ghi.
12-16 | **I**: chi tiết lỗi vào log, khách chỉ thấy câu chung.
17-20 | Đơn của người khác và đơn không tồn tại trả cùng một câu.
21 | **R**: ghi ai hủy đơn nào, để sau này không chối được. Bản thật nên ghi audit trong cùng transaction.
:::

:::parsons go
prompt: Xếp các bước của một buổi threat modeling cho tính năng mới.
dfd := draw(feature)
dfd.MarkTrustBoundaries()
threats := askSTRIDE(dfd.CrossingFlowsFirst())
ranked := rankByRisk(threats)
plan := chooseResponse(ranked)
writeTests(plan.Mitigations)
:::

:::monsport apps/api/src/modules/bookings/venue-scope.ts
Ai được đụng vào sân nào là một ranh giới tin cậy trong nghiệp vụ. MONSPORT gom nó vào một file nhỏ. Phạm vi được suy ra từ **user của phiên**, không từ tham số khách gửi:

```ts
export function venueScope(user: ScopeUser): VenueScope {
  if (user.role === 'OWNER') {
    return { ownerId: user.id };
  }
  if (user.role === 'STAFF') {
    if (!user.staffVenueId) {
      throw new ForbiddenException('Bạn không có quyền làm việc này');
    }
    return { venueId: user.staffVenueId };
  }
  throw new ForbiddenException('Bạn không có quyền làm việc này');
}
```

Vai lạ rơi xuống dòng cuối và bị từ chối. `assertScope` trả "Không tìm thấy sân" khi sân nằm ngoài phạm vi. Một chỗ duy nhất để đọc, để test và để sửa.
:::

:::pitfall Vẽ xong rồi cất đi
Mô hình cũ sau vài tuần. Xem lại khi tính năng đổi luồng dữ liệu, quyền hay bên thứ ba. OWASP A06 khuyên đưa việc này vào buổi refinement, lúc nhóm làm rõ yêu cầu.
:::

:::pitfall Chỉ hỏi về người ngoài
Nhân viên có tài khoản thật, chủ sân đối thủ và một job nội bộ lỗi cũng là tác nhân. Nhiều abuse case không cần "hack" gì cả.
:::

## Khi nào không cần làm lớn

Đổi màu nút hay sửa lỗi chính tả thì không cần buổi nào. Tính năng nhỏ chỉ cần vài dòng: tài sản, mũi tên mới, ba mối đe dọa lớn nhất. Làm kỹ khi đụng tới đăng nhập, quyền, tiền, dữ liệu cá nhân hay một lối vào mới. Một mô hình ngắn được đọc lại có ích hơn tài liệu dài không ai mở.
