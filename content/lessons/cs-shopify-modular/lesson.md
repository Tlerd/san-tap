# doan

## Sửa cách tính giá, test xếp hạng đỏ

App đặt sân của bạn đã có hai năm tuổi. Bạn đổi cách tính giá giờ vàng, chỉ một hàm trong phần thanh toán. CI báo đỏ ở test của phần ghép trận. Lý do: ghép trận đọc thẳng một struct nội bộ của thanh toán để hiện "phí mỗi người" (tình huống ví dụ).

Đồng nghiệp đề nghị: "Tách thanh toán thành microservice, hết đụng nhau."

Shopify từng ở tình huống cùng loại, ở cỡ lớn hơn nhiều. Bài viết năm 2019 của họ kể: sửa phần tính thuế có thể làm hỏng phần tính phí giao hàng. Lúc đó phần lõi là một ứng dụng Ruby on Rails hơn mười năm tuổi, do hơn 1.000 lập trình viên viết. Đến 2016, cái hại của cấu trúc cũ đã lớn hơn cái lợi.

:::predict
q: Ở hoàn cảnh đó, Shopify chọn hướng nào cho phần lõi?
- Tách mỗi miền nghiệp vụ thành một service riêng, giao tiếp qua mạng
* Giữ một đơn vị deploy, chia code bên trong thành các thành phần có ranh giới được kiểm tra
- Viết lại toàn bộ bằng một ngôn ngữ khác có hệ thống kiểu chặt hơn
- Giữ nguyên cấu trúc và yêu cầu review kỹ hơn ở mọi pull request
why: Họ gọi hướng này là **modular monolith**: một khối deploy, nhiều module bên trong. Mục tiêu là lấy được ranh giới mà chưa phải trả giá của mạng.
:::

Trước khi đọc tiếp, hãy xem một thay đổi lan đi bao xa.

:::sim dependency-ripple
Chọn `repo.go` với "Thay bản cài đặt" và đọc "Số file phải đụng". Bật "Đặt interface giữa service và repo" rồi so. Sau đó đổi sang "Đổi chữ ký hàm": lần này ranh giới còn che được không?
:::

Mô phỏng này ở cỡ vài file, không phải cỡ module. Nhưng quy luật giống nhau. Thay ruột sau một ranh giới thì rẻ: từ 4 file còn 2. Đổi chính hợp đồng thì ranh giới không che được: có interface phải sửa 4 file, không có chỉ 3.

# hieu

## Vấn đề không phải là "một khối"

Bài `modular-monolith` đã dạy cách chia module và đặt cửa hẹp. Bài này xem một công ty làm thật việc đó, và chỗ họ vấp.

**Coupling** là mức độ hai phần code phải đổi cùng nhau. Theo bài 2019, gốc của vấn đề là coupling cao và không có ranh giới giữa các miền. Ba triệu chứng họ kể:

- Sửa một nơi, hỏng một nơi không liên quan.
- Test khó viết và chạy chậm trên CI.
- Người mới phải hiểu nhiều phần không liên quan trước khi làm được tính năng đầu tiên.

## Vì sao không microservices

Shopify nêu các giá phải trả nếu tách: mỗi service cần pipeline test và deploy riêng, thêm hạ tầng riêng. Dữ liệu không còn nằm sẵn chỗ cần dùng. Lời gọi qua mạng thêm độ trễ và kém tin cậy hơn lời gọi hàm. Một đợt refactor lớn phải phối hợp nhiều lần deploy.

Tách service không tự xóa coupling. Nếu ghép trận vẫn cần cấu trúc dữ liệu của thanh toán, nó vẫn phải đổi theo, chỉ là qua mạng. Xem bài `microservice` cho phần tính giá này.

## Họ đã làm gì

1. **Hỏi lập trình viên** đang đau ở đâu, rồi mới chọn giải pháp.
2. **Lập một đội nhỏ** đầu năm 2017 cho dự án mà sau được gọi là *componentization*.
3. **Sắp lại code theo nghiệp vụ** thay vì theo tầng. Khoảng 6.000 class Ruby được gán vào các thành phần bằng một bảng tính, rồi chuyển trong một pull request tự động. Giá phải trả: mất một phần lịch sử Git.
4. **Cô lập phụ thuộc**: mỗi thành phần khai public API và sở hữu dữ liệu của mình.

Bước 3 đổi chỗ file, chưa đổi quan hệ giữa chúng. Theo bài 2020, lúc đầu mỗi thành phần phụ thuộc vào hơn một nửa số thành phần còn lại, với nhiều vòng tròn.

## Công cụ canh ranh giới

Công cụ đầu tiên tên **Wedge**. Nó ghi lại lời gọi khi test chạy trên CI. Theo bài 2020, kết quả của nó nhiều nhiễu, khó quy về thành phần, và chạy hơn một giờ.

Họ thay bằng **Packwerk**, một công cụ *phân tích tĩnh*, nghĩa là đọc code mà không chạy. Nó xem các tham chiếu tới hằng số Ruby, ví dụ tên class. Mỗi **package** là một thư mục có file khai báo nó được dùng những package nào. Tham chiếu ngoài danh sách đó là một vi phạm.

Code cũ có sẵn rất nhiều vi phạm. Packwerk ghi chúng vào file `package_todo.yml`. Vi phạm cũ được tạm cho qua, vi phạm mới làm CI đỏ. Tài liệu dùng dặn rằng danh sách này để trả dần, không phải để thêm vào.

Đến bài 2020 (số của năm đó): lõi có hơn 2,8 triệu dòng Ruby, 37 thành phần, và Packwerk mới phủ khoảng một phần ba.

## Điều không suôn sẻ

Năm 2024, hai kỹ sư Shopify viết bài nhìn lại. Đây là phần đáng đọc nhất.

- Packwerk ban đầu còn **kiểm tra riêng tư**: hằng số nào công khai, hằng số nào không. Bản 3.0 **đã bỏ** phần này. Lý do: nó biến công cụ kiểm tra phụ thuộc thành công cụ thiết kế API. Người ta lo trang trí cửa, quên gỡ đồ thị phụ thuộc.
- Công cụ chỉ thấy tham chiếu tĩnh. Một package không có vi phạm vẫn có thể lỗi khi chạy.
- Công cụ không chỉ cho bạn chia package ở đâu, cũng không chỉ cách sửa vi phạm.
- Họ khuyên coi Packwerk như "con dao sắc", và lấy code chạy được làm thước đo, không lấy con số vi phạm.

Bài 2020 còn ghi một bài học: đặt ra cửa công khai mà không gỡ đồ thị phụ thuộc thì có thể chỉ thêm một lớp vòng vo.

| Chọn | Được | Phải chịu |
|---|---|---|
| Một khối, không ranh giới | Viết nhanh lúc đầu | Sửa một nơi hỏng nơi khác |
| Modular monolith | Một lần deploy, gọi hàm, một database | Phải giữ kỷ luật bằng công cụ, và công cụ có điểm mù |
| Microservices | Deploy và scale riêng | Mạng, nhiều pipeline, dữ liệu phân tán |

:::key
Ranh giới có ích khi nó làm **đồ thị phụ thuộc** đơn giản đi. Đặt thư mục và cửa công khai mà ai cũng vẫn phụ thuộc ai thì chưa được gì.
:::

# lam-theo

## Luật cho app đặt sân, bằng Go

Trong Go, ta coi mỗi thư mục ở gốc là một module: `booking`, `payment`, `match`. Đường dẫn gốc như `payment` là cửa công khai. Mọi thứ sâu hơn, như `payment/store`, là ruột. Go có sẵn thư mục `internal` để trình biên dịch chặn import từ ngoài. Ví dụ dưới tự viết luật để bạn thấy cơ chế, và để có danh sách nợ.

:::walk go boundary.go
package boundary

import "strings"

// deps: module -> những module nó được phép dùng
var deps = map[string][]string{
	"booking": {"payment"},
	"match":   {"booking"},
}

func module(path string) string {
	name, _, _ := strings.Cut(path, "/")
	return name
}

func allowed(from, to string) bool {
	if from == to {
		return true
	}
	for _, d := range deps[from] {
		if d == to {
			return true
		}
	}
	return false
}
---
5-9 | Đây là phần "khai báo". Muốn dùng module mới thì phải sửa file này, và người review sẽ thấy.
11-14 | Lấy tên module từ đường dẫn. So cả đoạn đầu, không dùng `HasPrefix`: `pay` không phải là `payment`.
16-26 | Chỉ phụ thuộc **trực tiếp** mới hợp lệ. `match` dùng `booking`, `booking` dùng `payment`, nhưng `match` chưa được dùng `payment`.
:::

Đưa luật này vào một test là CI canh được. Với code cũ, làm như `package_todo.yml`: ghi lại vi phạm hiện có, chỉ cho phép danh sách ngắn đi.

:::parsons go
prompt: Xếp thân hàm kiểm một import. Lỗi phụ thuộc được báo trước lỗi đi vào ruột. Hàm trả về chuỗi rỗng nếu hợp lệ.
from, to := module(imp.From), module(imp.To)
if from == to {
	return ""
}
if !slices.Contains(deps[from], to) {
	return "phụ thuộc chưa khai báo"
}
if imp.To != to { return "đi vào ruột module khác" }
return ""
:::

:::monsport .dependency-cruiser.cjs
MONSPORT kiểm tra import bằng dependency-cruiser. Một luật giữ hai app không đọc code của nhau:

```js
name: 'app-imports-app',
severity: 'error',
// ...
from: { path: '^apps/([^/]+)/' },
to: { path: '^apps/', pathNot: '^apps/$1/' },
```

File còn có luật cấm module `tournaments` import `bookings` và `payments`, được viết trước khi module đó tồn tại. Đặt ranh giới lúc chưa có code vi phạm thì không có nợ phải trả. Luật giữa các module API khác thì file này chưa đặt chung. Công cụ này đọc JavaScript và TypeScript, nên không kiểm phần code Rust.
:::

:::pitfall Chia thư mục rồi coi như xong
Chuyển file là bước dễ. Nếu `booking` và `payment` vẫn import qua lại, bạn mới đổi tên đường dẫn. Đếm số cạnh và số vòng tròn trước và sau.
:::

:::pitfall Cho vi phạm mới vào danh sách nợ
Khi CI đỏ, thêm một dòng vào danh sách nợ là cách nhanh nhất để xanh. Làm vậy thì ranh giới chỉ còn trên giấy. Danh sách chỉ được ngắn đi.
:::

## Khi nào không làm theo

Đây là các gợi ý của bài này, không phải con số của Shopify.

- App mới, vài người viết, miền nghiệp vụ còn đổi hằng tuần: ranh giới đặt sớm thường đặt sai. Bài 2019 cũng khuyên đầu tư thiết kế khi đã thấy rõ chỗ đau.
- Đừng chép cách chuyển 6.000 class trong một lần nếu bạn có vài chục file. Chuyển tay từng module là đủ.
- Khi một phần thật sự cần deploy riêng, tải rất khác, hoặc yêu cầu bảo mật riêng, tách service có thể đáng. Module có cửa hẹp sẽ tách dễ hơn.
