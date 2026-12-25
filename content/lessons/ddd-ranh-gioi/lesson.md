# doan

## Hai báo cáo, hai con số "khách"

Chuyện giả định, mọi số là ví dụ. Chủ sân mở hai báo cáo cùng tháng. Báo cáo đặt sân ghi 1.200 khách. Báo cáo hội viên ghi 430 khách. Chủ sân hỏi: "Cái nào sai?"

Không cái nào sai. Người làm đặt sân gọi **khách** là mỗi số điện thoại từng đặt. Người làm hội viên gọi **khách** là người đã mua gói. Trong code, cả hai cùng là `struct Customer`, thêm dần tới 23 field.

:::predict
q: Cách sửa nào đúng gốc nhất?
- Đổi tên một báo cáo để người đọc khỏi so hai con số
- Gộp thành một Customer đầy đủ field, dùng chung cho mọi phần
* Cho mỗi phần một mô hình riêng với tên rõ, và ghi cách nối hai bên
- Thêm field customer_type rồi để mỗi báo cáo tự lọc theo nhu cầu
why: Hai nhóm nói hai khái niệm khác nhau bằng một từ. Một struct chung buộc mọi luật của cả hai vào một chỗ, và field nào cũng "tùy lúc". Tách mô hình làm khác biệt hiện ra, rồi nối bằng một mã chung.
:::

Trong scene dưới, mũi tên cho biết ai phải biết ai. Ranh giới DDD cũng là quyết định ai được biết gì về ai.

:::scene dependency-rings
Mở tab "Thử thay đổi". Bấm "Đổi database: Postgres thành RAM" và đọc "Khối phải xem lại khi đổi DB". Bật "Vi phạm luật: Booking import thẳng database", bấm lại và so.
:::

# hieu

## Ngôn ngữ chung có đường biên

**DDD** (Domain-Driven Design, thiết kế theo nghiệp vụ) có phần **chiến lược**: chia hệ thống thành các vùng nghĩa. Công cụ đầu tiên là **ubiquitous language** (ngôn ngữ chung): một bộ từ mà người làm nghiệp vụ và code cùng dùng. Chủ sân nói "giữ chỗ" thì code cũng có `Hold`.

"Chung" không có nghĩa là chung cho cả công ty. **Bounded context** (ngữ cảnh giới hạn) là vùng mà trong đó mỗi từ chỉ có một nghĩa. Ngoài vùng đó, từ có thể mang nghĩa khác.

| Từ | Đặt sân | Bảng giá | Thanh toán |
|---|---|---|---|
| khách | người giữ một giờ sân | nhóm được giảm giá | người trả tiền |
| sân | thứ không được trùng giờ | loại sân và khung giá | không quan tâm |
| hủy | trả giờ về trống | không có khái niệm này | hoàn tiền |

Dấu hiệu cần hai context: cùng một từ mà luật khác nhau, hoặc người nói phải thêm "ý tôi là".

## Không phải vùng nào cũng đáng công như nhau

- **Core**: thứ làm bạn khác đối thủ. Ở đây là giữ chỗ và ghép trận. Tự viết, viết kỹ.
- **Supporting**: cần nhưng không tạo khác biệt, ví dụ quản lý tiện ích. Viết đơn giản.
- **Generic**: ai cũng cần giống nhau, ví dụ gửi SMS, cổng thanh toán. Mua hoặc dùng thư viện.

Câu hỏi quyết định: nếu phần này chỉ ở mức trung bình, khách có bỏ đi không?

## Event storming: tìm đường biên trên tường

**Event storming** là buổi làm việc nhóm do Alberto Brandolini tạo ra. Người làm nghiệp vụ và lập trình viên dán giấy lên tường.

1. Viết **sự kiện** đã xảy ra, thì quá khứ: "Đã giữ chỗ", "Đã xác nhận", "Đã vào sân". Xếp theo thời gian.
2. Thêm **lệnh** sinh ra mỗi sự kiện và **ai** phát lệnh.
3. Đánh dấu **điểm nóng**: chỗ cãi nhau, chỗ không ai biết.
4. Tìm **sự kiện bản lề**: sau nó, người khác tiếp quản và từ ngữ đổi. "Đã xác nhận" là bản lề giữa đặt sân và vận hành sân.

Bản lề là ứng viên đường biên. Nó chưa phải quyết định.

## Aggregate: ranh giới của một transaction

**Aggregate** là một cụm dữ liệu được đổi như một khối, qua một object gốc. Fowler tóm tắt: transaction không nên vượt qua ranh giới aggregate.

Vậy kích thước của nó do **bất biến** quyết định, tức luật phải đúng ngay sau mỗi lần ghi. "Một sân không có hai giữ chỗ trùng giờ" cần thấy mọi giữ chỗ của **một sân**, trong **một ngày** là đủ. Gom cả cụm sân vào một aggregate thì hai người đặt hai sân khác nhau phải chờ nhau.

Luật được phép trễ vài giây, như cộng điểm thưởng, nằm ngoài aggregate và chạy theo sự kiện.

## Context map: ai phải chiều ai

Vẽ các context rồi ghi quan hệ giữa chúng. Chọn quan hệ theo quyền lực, không theo sở thích.

| Tình huống của bạn | Quan hệ | Cái giá |
|---|---|---|
| Hai đội thắng thua cùng nhau | Partnership | phải phát hành ăn khớp |
| Dùng chung một phần mô hình nhỏ | Shared Kernel | sửa là cả hai phải đồng ý |
| Bên cấp chịu nghe nhu cầu của bạn | Customer/Supplier | phải xếp lịch với họ |
| Họ không nghe, mô hình của họ dùng được | Conformist | mô hình của họ lan vào code bạn |
| Họ không nghe, mô hình của họ rối | Anticorruption Layer | viết và nuôi lớp dịch |
| Bạn phục vụ nhiều bên dùng | Open Host Service, Published Language | giữ hợp đồng ổn định |
| Nối lại đắt hơn làm riêng | Separate Ways | trùng việc |

**Anti-corruption layer** (ACL, lớp chống nhiễm) dịch cả hình dạng lẫn **nghĩa** ở biên, để từ của bên kia không lọt vào lõi. Nó tốn độ trễ và công bảo trì. Nếu hai bên cùng nghĩa thì không cần.

## Ranh giới đội

Một context nên có **một** đội chủ. Hai đội cùng sửa một context thì ngôn ngữ trôi. Một đội nhỏ vẫn giữ được vài context trong một ứng dụng, dưới dạng module.

## Quyết định: cắt chỗ nào trước

Giả sử bạn muốn tách hai phần khỏi module đặt sân: **bảng giá** và **lịch sân**. Hỏi hai câu, theo thứ tự.

1. Có bất biến nào cần cả hai trong một transaction không? Có thì không cắt.
2. Chúng có đổi cùng nhau không? Lấy số việc chạm **cả hai**, chia cho số việc chạm phần **ít đổi hơn**.

Lịch sử 6 tháng (ví dụ):

| Cặp | Việc chạm phần ít đổi hơn | Việc chạm cả hai | Tỷ lệ đổi cùng |
|---|---|---|---|
| đặt sân, bảng giá | 30 | 6 | 20% |
| đặt sân, lịch sân | 40 | 34 | 85% |

Lịch sân còn giữ bất biến chống trùng cùng đặt sân. **Tách bảng giá, giữ lịch sân.**

Cái giá nếu tách lịch sân: 34 việc trong 6 tháng phải phối hợp hai phía. Giả sử mỗi lần mất 1 ngày, đó là 34 ngày. Luật chống trùng còn phải thành một saga (chuỗi bước có bù trừ) thay cho một ràng buộc database.

Cái giá của lựa chọn đã chọn: đơn phải chụp lại giá lúc đặt, và đổi cấu trúc giá vẫn phải sửa 6 việc ở hai phía.

:::key
Ranh giới đi theo **nghĩa của từ**, **bất biến trong một transaction** và **thứ đổi cùng nhau**. Không đi theo danh sách bảng.
:::

# lam-theo

## Dịch ở biên, không để từ lạ lọt vào

Đối tác gửi trạng thái bằng số. Lõi của bạn chỉ hiểu `Hold`.

:::walk go partner/acl.go
package partner

func ToHold(b Booking) (core.Hold, error) {
	var state core.State
	switch b.Status {
	case 1:
		state = core.Held
	case 2:
		state = core.Confirmed
	case 9:
		state = core.Released
	default:
		return core.Hold{}, fmt.Errorf("trạng thái lạ: %d", b.Status)
	}
	return core.Hold{
		CourtID: b.CourtRef,
		Price:   core.VND(b.PriceThousand * 1000),
		State:   state,
	}, nil
}
---
5-11 | Mỗi mã của họ đổi sang một từ của bạn.
12-13 | Mã mới của đối tác phải thành lỗi nhìn thấy được. Đoán là "trống" sẽ bán trùng.
17 | Đơn vị cũng là nghĩa: họ tính bằng nghìn đồng.
:::

:::sim dependency-ripple
Chọn file "repo.go" với "Kiểu thay đổi" là "Thay bản cài đặt", đọc số file. Bật "Đặt interface giữa service và repo" rồi so. Sau đó chọn "Đổi chữ ký hàm": lớp ngăn không che được thay đổi nghĩa của hợp đồng.
:::

Sim vẽ file trong một chương trình, không vẽ context. Nó cho thấy đúng một điều: lớp ngăn chặn lan khi đổi **bản cài đặt**, không chặn khi đổi **hợp đồng**.

:::parsons go
prompt: Xếp các bước đi từ một hệ thống lẫn lộn tới ranh giới đầu tiên.
mời người làm nghiệp vụ dán sự kiện theo thời gian
ghi các từ mà hai nhóm hiểu khác nhau
khoanh các sự kiện bản lề thành context ứng viên
với mỗi đường cắt, tìm bất biến cần một transaction
đếm trong lịch sử thay đổi hai phía đổi cùng nhau bao nhiêu
cắt một đường rẻ nhất và ghi quan hệ trên context map
:::

:::monsport apps/api/src/modules/bookings/venue-scope.ts
MONSPORT có một phép dịch nhỏ ở biên. Đăng nhập nói bằng **vai trò** (`OWNER`, `STAFF`). Code đặt sân lại cần biết **phạm vi**: cụm sân nào người này được đụng.

```ts
export type VenueScope =
  | { ownerId: string; venueId?: undefined }
  | { venueId: string; ownerId?: undefined };
```

`venueScope(user)` đổi vai trò thành phạm vi. `matchesScope` chỉ so cụm sân với phạm vi, không cần biết vai trò. Đây không phải bounded context riêng, chỉ là một từ được dịch đúng chỗ.
:::

:::pitfall Cắt context theo tên bảng
"Mỗi bảng một context" cho ra các mảnh phải gọi nhau liên tục. Hãy cắt theo nghĩa và bất biến.
:::

:::pitfall Shared Kernel phình ra
Phần dùng chung bắt đầu bằng kiểu tiền. Sáu tháng sau nó chứa cả Booking, và hai context lại là một.
:::

## Khi nào không cần

- Một đội, một mảng nghiệp vụ, từ ngữ chưa đụng nhau: một module rõ tên là đủ.
- App CRUD gần như không có luật: DDD chiến lược tốn hơn thứ nó cứu.
- Chưa hiểu nghiệp vụ: giữ chung một thời gian. Cắt sai giữa hai service đắt hơn cắt muộn.
