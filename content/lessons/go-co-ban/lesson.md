# doan

## Lịch trống của sân 3 tự nhiên đổi

Bạn viết phần lõi đặt sân bằng Go. Sân 3 mở ba khung giờ tối: 18, 19 và 20 giờ. Bạn giữ chúng trong một danh sách.

An xem thử "nếu thêm khung 21 giờ". Bình xem thử "nếu thêm khung 22 giờ". Hai bản xem thử đều không lưu gì. Vậy mà màn hình của An lại hiện 22 giờ.

```go title="preview.go"
open := make([]int, 3, 8) // 3 phần tử đang dùng, chỗ cho 8
copy(open, []int{18, 19, 20})

forAn := append(open, 21)
forBinh := append(open, 22)

fmt.Println(forAn) // bạn nghĩ sẽ thấy [18 19 20 21]
```

:::predict
q: Dòng in cuối cùng cho ra gì?
- [18 19 20 21], vì mỗi lần append tạo một danh sách mới
* [18 19 20 22], vì hai lần append ghi vào cùng một ô nhớ
- [18 19 20 21 22], vì append cộng dồn vào danh sách gốc
- Chương trình dừng vì hai biến tranh nhau bộ nhớ
why: `open` còn chỗ trống phía sau. Cả hai lần `append` đều ghi vào ô thứ tư của **cùng một mảng**. Lần ghi sau (22) đè lên lần trước (21).
:::

Mô phỏng dưới đây cho bạn thấy mảng nằm ở đâu và ai đang trỏ vào nó. Hai từ cần biết trước: **stack** là vùng nhớ của các hàm đang chạy, tự dọn khi hàm trả về. **Heap** là vùng nhớ cho dữ liệu sống lâu hơn hàm, do bộ dọn rác (**GC**) thu hồi.

:::sim stack-heap
Chọn "Trả về giá trị", bấm "Bước" tới dòng có `a[0] = 5` và xem `slots`. Đi tiếp tới dòng tạo `c` để thấy lúc nào mảng mới xuất hiện.
:::

# hieu

## Đọc một file Go

Go là ngôn ngữ **biên dịch** (compile): code được dịch ra file chạy trước khi chạy. Nó có **kiểu tĩnh**: mỗi biến có một kiểu cố định, sai kiểu thì không biên dịch được.

```go title="Khung của một chương trình"
package main // mọi file thuộc về một package (một gói code)

import "fmt" // mượn gói in ấn của thư viện chuẩn

const slotMinutes = 30 // hằng số

func price(hours int, rate int) (int, error) { // tham số: tên trước, kiểu sau
	if hours <= 0 { // if không cần ngoặc tròn
		return 0, fmt.Errorf("số giờ sai: %d", hours)
	}
	return hours * rate, nil // nil: "không có gì"
}

func main() {
	var courts int = 4      // khai báo đầy đủ
	total, err := price(2, 80000) // := khai báo và gán, kiểu tự suy ra
	if err != nil {
		fmt.Println(err)
		return
	}
	for i := 0; i < courts; i++ { // Go chỉ có một loại vòng lặp: for
		fmt.Println("sân", i+1, total)
	}
}
```

Ba điều hay làm người mới vấp:

- Biến hoặc `import` khai báo mà không dùng là **lỗi biên dịch**.
- Hàm trả được nhiều giá trị. Cặp `(kết quả, error)` gặp khắp nơi.
- Tên bắt đầu bằng chữ **HOA** thì package khác dùng được. Chữ thường thì chỉ dùng trong package.

`for` còn hai dạng nữa. `for n < 10 { }` lặp khi điều kiện đúng. `for i := range 4 { }` cho `i` chạy từ 0 tới 3.

`switch` chọn một nhánh theo giá trị:

```go
switch status {
case "PENDING", "CONFIRMED":
	return true // giờ này đang bận
default:
	return false
}
```

`if` và `switch` không cần ngoặc tròn. `switch` không tự rơi xuống `case` kế tiếp, nên không cần `break`.

## Zero value: không có biến "chưa gán"

Khai báo mà không gán, Go điền sẵn **zero value** (giá trị mặc định của kiểu).

| Kiểu | Zero value | Dùng ngay được không |
|---|---|---|
| `int` | `0` | được |
| `string` | `""` | được |
| `bool` | `false` | được |
| con trỏ, hàm, interface (học ở bài Interface) | `nil` | dùng khi chưa gán thường gây panic |
| slice `[]T` | `nil` | đọc độ dài và `append` được |
| map `map[K]V` | `nil` | đọc được, **ghi thì panic** |
| struct | mọi field đều zero | tùy bạn thiết kế |

**Panic** nghĩa là chương trình gặp lỗi không thể đi tiếp và dừng lại.

## Struct, method, con trỏ

**Struct** gom các field (ô dữ liệu) thành một kiểu. **Method** là hàm gắn với một kiểu.

```go title="booking.go"
type Booking struct {
	CourtID int
	Hour    int
	Paid    bool
}

// (b Booking) gọi là receiver: nhận BẢN SAO
func (b Booking) Label() string {
	return fmt.Sprintf("sân %d lúc %dh", b.CourtID, b.Hour)
}

// (b *Booking) nhận CON TRỎ: sửa được bản gốc
func (b *Booking) Pay() { b.Paid = true }
```

**Con trỏ** `*Booking` là địa chỉ của một giá trị. `&b` lấy địa chỉ, `*p` lấy giá trị ở địa chỉ đó.

Khác Java và TypeScript ở chỗ này. Gán một struct cho biến khác, hoặc truyền vào hàm, sẽ **chép cả struct**. Muốn hai nơi cùng sửa một bản, bạn phải truyền con trỏ.

:::scene process-threads {"cores":1}
Chạy và xem mọi goroutine ghi vào cùng một biến, rồi thử cho process khác đọc trộm.
:::

## Slice: một cửa sổ nhìn vào mảng

**Slice** `[]int` không chứa phần tử. Nó chỉ chứa ba thứ:

1. Con trỏ tới một mảng.
2. `len`: số phần tử đang thấy.
3. `cap`: số chỗ còn dùng được, tính từ đầu cửa sổ.

Hãy hình dung một bảng lịch treo ở quầy, và mỗi slice là một khung bìa đặt lên bảng. Hai khung có thể che cùng vài ô. Ví dụ này sai ở một điểm: khi khung cần rộng hơn bảng, Go lặng lẽ chép sang bảng mới.

`append` làm một trong hai việc:

- Còn chỗ (`len < cap`): ghi vào mảng **cũ**. Ai dùng chung mảng sẽ bị ảnh hưởng.
- Hết chỗ: cấp mảng **mới**, chép sang, rồi ghi. Từ đây hai slice tách nhau.

Cắt `s[1:3]` cũng không chép gì. Muốn có bản riêng, hãy chép:

```go
mine := slices.Clone(open)          // gói "slices" của thư viện chuẩn
mine2 := append([]int{}, open...)   // cách tương đương, ... là "trải phần tử ra"
```

:::key
`append` trả về một slice, và slice đó **có thể** dùng chung mảng với slice cũ. Nhận dữ liệu từ người khác hoặc đưa dữ liệu ra ngoài mà sợ bị sửa: hãy chép.
:::

Duyệt slice bằng `range`. Nó cho chỉ số và **bản sao** của phần tử:

```go
for i, h := range open {
	fmt.Println(i, h) // sửa h không đổi open. Muốn đổi: open[i] = ...
}
```

Không cần chỉ số thì viết `for _, h := range open`. Dấu `_` là "bỏ đi".

## Map: tra theo khóa

**Map** là bảng tra khóa ra giá trị, giống `HashMap` hay `Map`.

```go
byCourt := map[int][]int{}      // tạo rỗng, ghi được
byCourt[3] = append(byCourt[3], 19)

hours, ok := byCourt[5]         // ok = false: chưa có sân 5
delete(byCourt, 3)
```

Đọc khóa không có sẽ nhận zero value, không lỗi. Vì vậy cần `ok` khi "không có" khác với "bằng 0". Thứ tự duyệt map **không cố định**. Muốn in theo thứ tự, lấy khóa ra rồi sắp xếp.

## Error là một giá trị

Go không dùng `try/catch` cho lỗi thông thường. Hàm trả `error`, người gọi kiểm tra ngay.

```go
var ErrBooked = errors.New("giờ này đã có người đặt")

// %w bọc lỗi gốc, thêm ngữ cảnh mà vẫn nhận ra được
return fmt.Errorf("sân %d, %dh: %w", court, hour, ErrBooked)

// phía người gọi
if errors.Is(err, ErrBooked) { /* báo khách chọn giờ khác */ }
```

So bằng `err == ErrBooked` sẽ sai khi lỗi đã được bọc. So bằng chuỗi còn tệ hơn: sửa một chữ trong thông báo là hỏng.

# lam-theo

## Một sổ đặt sân nhỏ

:::walk go ledger.go
type Ledger struct {
	hours map[int][]int // sân -> các giờ đã đặt
}

func (l *Ledger) Add(court, hour int) error {
	if hour < 0 || hour > 23 {
		return fmt.Errorf("giờ %d: %w", hour, ErrHour)
	}
	if slices.Contains(l.hours[court], hour) {
		return fmt.Errorf("sân %d, %dh: %w", court, hour, ErrBooked)
	}
	if l.hours == nil {
		l.hours = map[int][]int{}
	}
	l.hours[court] = append(l.hours[court], hour)
	return nil
}

func (l *Ledger) Hours(court int) []int {
	out := slices.Clone(l.hours[court])
	slices.Sort(out)
	return out
}
---
1-3 | Field viết thường, nên package khác không sửa map trực tiếp được.
5 | Receiver là con trỏ: `Add` sửa sổ thật, không phải bản sao.
6-11 | Kiểm tra trước, trả lỗi sớm. Đọc map `nil` là an toàn, nên dòng 9 chạy được cả khi sổ còn trống.
12-14 | Ghi vào map `nil` sẽ panic. Tạo map ở lần ghi đầu tiên, nhờ vậy `var l Ledger` dùng được ngay.
15 | `append` vào slice `nil` cũng được. Phải gán kết quả lại vào map.
19-23 | Trả **bản sao đã sắp xếp**. Người gọi sửa thoải mái mà sổ không đổi.
:::

## defer và closure

Hai thứ nữa bạn sẽ gặp trong các bài sau.

```go
func report(l *Ledger) {
	defer fmt.Println("xong") // chạy khi hàm sắp thoát, dù thoát ở đâu

	count := 0
	visit := func(h int) { count++ } // closure: hàm không tên, thấy được biến bên ngoài
	for _, h := range l.Hours(3) {
		visit(h)
	}
	fmt.Println(count)
}
```

Hàm cũng là giá trị. Bạn gán nó cho biến và truyền nó làm tham số. Kiểu của `visit` là `func(int)`.

Thời gian nằm ở gói `time`. Ví dụ `start.Sub(now)` cho khoảng cách, kiểu `time.Duration`. `start.Add(2 * time.Hour)` cho mốc mới.

## Xếp lại hàm Add

:::parsons go
prompt: Xếp các dòng của một hàm ghi giờ đã đặt, dùng được cả khi map còn nil.
func (l *Ledger) Add(court, hour int) {
	if l.hours == nil {
		l.hours = map[int][]int{}
	}
	l.hours[court] = append(l.hours[court], hour)
}
:::

## Trong MONSPORT

:::monsport packages/shared/src/booking-time.ts
Đây là hàm tính tiền thật, viết bằng TypeScript. Nó đi từng ô 30 phút, cộng giá giờ, rồi chia đôi:

```ts
export function bookingPrice(startAt: Date, endAt: Date, priceNormal: number, pricePeak: number): number {
  let hourlySum = 0;
  for (let t = startAt.getTime(); t < endAt.getTime(); t += SLOT) {
    const minute = minuteOfDayVN(new Date(t));
    hourlySum += minute >= PEAK_START && minute < PEAK_END ? pricePeak : priceNormal;
  }
  return Math.round(hourlySum / 2);
}
```

Viết bằng Go, bạn sẽ gặp khác biệt: Go không có toán tử `?:`, bạn dùng `if`. Tiền nên là kiểu nguyên như `int`, và phép chia hai số nguyên bỏ phần lẻ.
:::

## Bẫy thường gặp

:::pitfall Xóa phần tử bằng append trên slice của người khác
`append(s[:i], s[i+1:]...)` dồn các phần tử sang trái **ngay trong mảng gốc**. Ai còn giữ `s` sẽ thấy dữ liệu bị xáo. Dùng nó khi slice là của riêng bạn. Nếu không, hãy chép trước.
:::

:::pitfall Bỏ qua error
`n, _ := strconv.Atoi(input)` nuốt lỗi. Người dùng gõ "bảy giờ" thì `n` bằng 0, và bạn đặt sân lúc 0 giờ. Chỉ bỏ lỗi khi bạn giải thích được vì sao nó không thể xảy ra.
:::

## Khi nào không cần lo

- Slice tạo ra và dùng gọn trong một hàm: cứ `append`, không cần chép.
- Chép một danh sách rất lớn trong vòng lặp nóng (đoạn chạy liên tục) thì tốn thật. Khi đó hãy ghi rõ ai là chủ của mảng.
- Đừng dùng con trỏ cho mọi thứ "để nhanh hơn". Struct nhỏ chép rất rẻ và khó sai hơn.
