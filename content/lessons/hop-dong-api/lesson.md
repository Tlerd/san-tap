# doan

## Hai bộ test xanh, 120 khách bị thu đủ tiền

App đặt sân của bạn hỏi **dịch vụ giá** mỗi lần thanh toán. Response có field `discountVnd`, số tiền được giảm. Tối thứ hai, đội giá đổi tên nó thành `discountAmountVnd` cho rõ nghĩa. Họ sửa luôn test của họ. Test xanh.

Đội checkout có test riêng, chạy với một **mock**, tức server giả trả JSON viết tay. Mock vẫn ghi `discountVnd`. Test cũng xanh.

Hai bản cùng lên production. Code checkout đọc field vắng mặt và nhận số 0. Không request nào lỗi. 120 đơn đầu tiên, mỗi đơn đáng được giảm 30.000 đồng, bị thu đủ giá (số ví dụ). Tổng thu thừa 3.600.000 đồng.

:::predict
q: Vì sao cả hai bộ test đều xanh mà production vẫn sai?
- Test chạy quá ít lần nên chưa gặp đúng trường hợp có giảm giá
- Đội giá quên sửa test của họ sau khi đổi tên field
* Không bộ test nào so mock của checkout với response thật của dịch vụ giá
- JSON cho phép đổi tên field mà bên đọc vẫn nhận đúng giá trị cũ
why: Mỗi bộ test đúng về phần của mình. Mock là **bản chép** hợp đồng theo trí nhớ của bên dùng. Khi bên cung cấp đổi, không có gì buộc bản chép đổi theo.
:::

Trong một chương trình Go, đổi chữ ký hàm thì compiler liệt kê mọi chỗ gọi. Hãy xem lại điều đó trước khi ra khỏi một process.

:::sim dependency-ripple
Chọn "Đổi chữ ký hàm", rồi chọn file `repo.go`. Đếm file phải sửa, sau đó bật "Đặt interface giữa service và repo" và đếm lại. Sim chỉ nói về file trong một chương trình, không mô phỏng HTTP hay contract test.
:::

Số file khác nhau, nhưng danh sách luôn **có** vì compiler đọc được cả hai đầu. Qua HTTP, hai đầu nằm ở hai repo và không compiler nào nhìn thấy cả hai. Bài này dựng lại danh sách đó.

# hieu

## Hợp đồng là một file, nằm cạnh code

**Hợp đồng API** là lời hứa: gửi gì thì nhận gì. Nếu lời hứa nằm trong trang wiki, không diff nào chạm tới nó. **OpenAPI** là định dạng viết hợp đồng HTTP bằng YAML hoặc JSON, máy đọc được. Đặt file đó trong repo, và nó được review cùng code.

```yaml title="openapi.yaml (trích)"
Quote:
  type: object
  required: [amountVnd, currency, discountVnd]
  properties:
    amountVnd: { type: integer, minimum: 0 }
    currency: { type: string, enum: [VND] }
    discountVnd: { type: integer, minimum: 0 }
    promoCode: { type: [string, "null"] }
```

Phần mô tả kiểu trong OpenAPI 3.1 là **JSON Schema**. Ba điều hay bị hiểu nhầm:

- `required` nói field **luôn có mặt**. `type` nói giá trị có được `null` không. Hai việc khác nhau.
- Field không khai báo mặc định vẫn hợp lệ. Muốn cấm thì viết `additionalProperties: false`.
- `format: date-time` theo mặc định chỉ là chú thích. Phải bật kiểm format trong thư viện bạn dùng.

## Hai việc CI phải làm với file đó

File đúng cú pháp chưa chắc đúng sự thật. **CI** (máy chạy kiểm tra mỗi lần bạn đẩy code) làm hai việc.

**Một: chống trôi.** Test gọi handler thật rồi kiểm response theo schema. Thêm một bước: mọi route đã đăng ký phải có trong file. Nếu không, endpoint mới sống ngoài hợp đồng.

**Hai: chặn thay đổi phá vỡ.** So file trong pull request với file trên nhánh chính. Công cụ `oasdiff` làm việc này:

```sh title="Một bước trong CI"
git show origin/main:openapi.yaml > base.yaml
oasdiff breaking base.yaml openapi.yaml --fail-on ERR
```

Bài phân trang đã hỏi "client cũ có hỏng không". Công cụ trả lời bằng một điểm bạn nên nhớ: **request và response ngược chiều nhau**.

| Thay đổi | Trong request | Trong response |
|---|---|---|
| Field tùy chọn thành bắt buộc | phá vỡ | an toàn |
| Field bắt buộc thành tùy chọn | an toàn | phá vỡ |
| Thu hẹp giá trị cho phép | phá vỡ | thường an toàn |

Server được **nhận rộng hơn**, và được **hứa chặt hơn**. Đi ngược lại là làm hỏng ai đó.

:::scene api-contract {"mode": "version", "case": "rename"}
Xem app cũ ra sao khi đổi kiểu một field, rồi so với chỉ thêm field.
:::

## Cửa vào: đừng đoán giúp client

Bài REST đã dạy trả đủ lỗi từng field. Ở đây ta đóng bốn kẽ hở của `encoding/json` trong Go:

- Field lạ bị bỏ qua lặng lẽ, trừ khi bạn gọi `DisallowUnknownFields`.
- Tên field khớp **không phân biệt hoa thường**. `PriceVnd` vẫn chui vào field `priceVnd`.
- Field vắng mặt thành giá trị 0. Với field bắt buộc, dùng con trỏ hoặc kiểm map.
- `null` vào một `int` không báo lỗi, giá trị giữ nguyên.

Sau kiểu là **miền giá trị**. Đối tác gửi `"180.000"` thì từ chối, đừng đổi thành số. Gửi `180` thì đúng kiểu nhưng sai đơn vị, nên cần giá sàn. Ghi đơn vị vào tên field, như `amountVnd`, để người đọc hợp đồng khỏi đoán.

Siết một API đang chạy cũng là phá vỡ. Trước hết chỉ ghi log những request sẽ bị từ chối, báo cho bên gửi, rồi mới từ chối.

## Contract test: bên dùng ghi ra điều mình cần

`oasdiff` không biết **ai** đọc field nào. Nó cũng không biết mock của checkout viết gì. **Consumer-driven contract test** lấp chỗ đó, theo bốn bước:

1. Test của **consumer** (bên dùng) chạy với server giả, và ghi lại: gọi gì, cần field nào, kiểu nào.
2. Bản ghi đó, gọi là **contract**, được gửi sang chỗ **provider** (bên cung cấp) đọc được.
3. CI của provider chạy lại từng contract trên handler thật.
4. Có vi phạm thì chặn deploy, và báo tên bên dùng cùng tên field.

Điểm mấu chốt: server giả được sinh **từ chính contract**. Mock và lời đòi hỏi không thể lệch nhau nữa.

Chỉ khai field bạn thật sự đọc. Khai cả response thì provider không thêm, bớt được gì. So theo **kiểu** với số tiền, và so **đúng giá trị** với thứ code rẽ nhánh, như `currency`.

Pact là công cụ phổ biến cho việc này. Lệnh `can-i-deploy` của nó hỏi: bản này có khớp với các bản **đang chạy trên production** không. Chỉ kiểm với nhánh chính là chưa đủ.

## Thứ mà kiểm tra cấu trúc không thấy

Đội giá đổi `discountVnd` từ "số tiền" thành "phần trăm". Tên giữ nguyên, kiểu vẫn là integer. Mọi lớp ở trên đều xanh, và khách được giảm 15 đồng thay vì 15%.

| Lớp | Bắt được | Bỏ lọt |
|---|---|---|
| `oasdiff` | field bị xóa, kiểu đổi | file lỗi thời, đổi nghĩa |
| Kiểm response theo schema | code lệch file | đổi nghĩa |
| Contract test | field bên dùng cần bị mất | bên dùng không viết contract |
| Test bằng ví dụ có số | đổi nghĩa, đổi đơn vị | trường hợp không có ví dụ |

Muốn bắt đổi nghĩa thì phải có **ví dụ vàng**: đầu vào cụ thể và con số mong đợi. Đơn 200.000 đồng, mã giảm 15%, `discountVnd` phải bằng 30.000.

:::key
Mock viết tay là bản chép không ai đối chiếu. Hãy để bên dùng ghi ra điều họ đọc, và để CI của bên cung cấp kiểm điều đó trên code thật. Cấu trúc đúng chưa chứng minh **nghĩa** đúng.
:::

# lam-theo

## Test phía consumer sinh ra contract

Giả sử mỗi `Field` có thêm `Example`. Bạn đã viết `c.Stub()` trả JSON từ các giá trị đó, và `saveContract` ghi contract ra file.

:::walk go checkout_contract_test.go
func TestCheckoutContract(t *testing.T) {
	c := Contract{Consumer: "checkout", URL: "/quote", Fields: []Field{
		{Path: "discountVnd", Type: "integer", Example: 30000},
		{Path: "currency", Type: "string", Equals: "VND", Example: "VND"},
	}}
	stub := httptest.NewServer(c.Stub())
	defer stub.Close()

	q, err := NewPricing(stub.URL).Quote(context.Background(), "san-3")
	if err != nil {
		t.Fatal(err)
	}
	if q.DiscountVND != 30000 {
		t.Errorf("muốn giảm 30000, nhận %d", q.DiscountVND)
	}
	saveContract(t, "contracts/checkout.json", c)
}
---
2-5 | Chỉ hai field checkout thật sự đọc. `Example` là giá trị server giả sẽ trả.
6-7 | Server giả sinh từ contract, chạy trên một cổng ngẫu nhiên của máy bạn.
9-12 | Gọi bằng **client thật** của checkout. Test tự ghép JSON thì không kiểm được gì.
13-15 | Kiểm rằng client đọc đúng field. Gõ sai tag JSON thì dòng này đỏ.
16 | Chỉ ghi contract sau khi client đã hiểu được nó.
:::

:::parsons go
prompt: Xếp các dòng để provider kiểm một contract trong CI.
contract := loadContract("contracts/checkout.json")
repo := seedQuote(contract.State)
handler := NewQuoteHandler(repo)
rec := call(handler, contract.URL)
violations := check(rec, contract)
if len(violations) > 0 {
	t.Fatal(violations)
}
:::

`State` là tình huống contract cần, ví dụ "đơn này được giảm giá". Provider phải dựng đúng dữ liệu đó trước khi kiểm.

:::monsport harness/contract-parity/schema-parity.test.mjs
MONSPORT viết hợp đồng bằng **Zod** trong `packages/shared`. Zod là thư viện khai schema trong TypeScript, kiểm được dữ liệu lúc chạy. Controller đặt sân gọi `CreateBookingRequest.safeParse(body)` trước khi làm gì.

Một phần API đang được viết lại bằng Rust, nên có hai bản mô tả dễ lệch nhau. Một test Rust bắt schema sinh từ code phải khớp file `rust-schemas.json` đã commit. Một test khác so năm kiểu trong file đó với Zod:

```js
expect(rust.nullable, `${path} nullable`).toBe(zod.nullable);
if (zod.inner.enum) {
  expect([...(rust.inner.enum ?? [])].sort(), `${path} enum`).toEqual([...zod.inner.enum].sort());
}
expect(rust.inner.type, `${path} type`).toBe(zod.inner.type);
```

Nó so tên field, `required`, kiểu, `null` và `enum`, không so `minimum` hay `format`. Còn **nghĩa** được kiểm bằng ví dụ vàng: file `vectors.json` ghi đầu vào và kết quả mong đợi, ví dụ cho `bookingPrice`. Cả test TypeScript lẫn test Rust cùng đọc file đó.
:::

:::pitfall Sinh spec từ code rồi coi đó là lời hứa
Spec sinh từ code luôn khớp code, kể cả khi code vừa xóa một field. Chỉ so nó với bản **đã commit** thì việc xóa mới hiện ra trong diff.
:::

:::pitfall CI xanh vì chẳng kiểm gì
Không có contract nào thì vòng lặp chạy 0 lần và test qua. Hãy cho CI fail khi số contract bằng 0, hoặc ít hơn số bên dùng bạn biết.
:::

## Khi nào không cần

- Một đội, một repo, hai đầu deploy cùng lúc: dùng chung kiểu dữ liệu và một bộ test là đủ. App điện thoại thì **không** thuộc nhóm này.
- Đối tác bên ngoài sẽ không viết contract cho bạn. Với họ, giữ OpenAPI, `oasdiff` và lời hứa không phá vỡ.
- API thử nghiệm chưa ai dùng: viết contract sớm chỉ làm chậm.

Cái giá có thật: thêm file phải giữ, thêm bước CI, và phải dựng dữ liệu mẫu cho từng contract. Bắt đầu từ cặp service từng làm bạn đau.
