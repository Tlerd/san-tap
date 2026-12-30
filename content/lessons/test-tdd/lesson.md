# doan

## Test chỉ đỏ sau 6 giờ chiều

Buổi sáng, cả bộ test xanh. Tối, bạn sửa một lỗi chính tả và đẩy code lên. Test `TestCancelBooking` đỏ. Không ai đụng vào phần hủy đơn.

```go title="cancel_test.go"
func TestCancelBooking(t *testing.T) {
	start := time.Date(2027, 3, 5, 23, 0, 0, 0, time.Local)
	err := Cancel(start) // bên trong gọi time.Now()
	if err != nil {
		t.Errorf("còn sớm, phải hủy được: %v", err)
	}
}
```

Luật: chỉ tự hủy khi còn từ 6 giờ. (Ngày giờ là ví dụ.)

:::predict
q: Chạy test lúc 09:00 ngày 5 tháng 3 năm 2027 thì xanh. Chạy lúc 18:00 cùng ngày thì đỏ. Vì sao?
- Máy chạy chậm hơn vào buổi tối
- `time.Date` tự đổi múi giờ lúc chiều
* Code đọc đồng hồ thật, và lúc 18:00 chỉ còn 5 giờ tới giờ chơi
- Go lưu lại kết quả test cũ và trả sai
why: Lúc 18:00 còn 5 giờ tới 23:00, nên hàm từ chối **đúng luật**. Code không sai, test sai: nó không điều khiển được thời gian. Sau ngày 5 tháng 3, nó đỏ mãi.
:::

Muốn test được, code phải cho bạn đưa đồ giả vào. Xem thử đồ giả nằm đâu trong đồ thị phụ thuộc.

:::sim dependency-ripple
Bật "Đặt interface giữa service và repo". Tìm `fake_repo_test.go`, rồi xem `service_test.go` còn dính `repo.go` không.
:::

# hieu

## Gói testing

Go có sẵn công cụ test. Quy ước:

- File test tên kết thúc bằng `_test.go`, nằm cạnh code.
- Hàm test là `func TestXxx(t *testing.T)`.
- Chạy bằng `go test ./...`. `-run TestPrice` chọn test, `-v` in chi tiết, `-cover` cho biết bao nhiêu dòng đã chạy qua.

Trong test, `t.Errorf` ghi lỗi rồi **chạy tiếp**. `t.Fatalf` ghi lỗi rồi **dừng** test đó, dùng khi các dòng sau sẽ vô nghĩa hoặc panic.

Thông báo tốt nói đủ ba điều: đưa gì vào, muốn gì, nhận gì. `"Price(2, peak): muốn 240000, nhận %d"` giúp bạn sửa mà không cần mở file test.

## Table test: dữ liệu tách khỏi cách kiểm

**Table test** đặt các trường hợp vào một slice, rồi một vòng lặp kiểm tất cả. Thêm trường hợp là thêm một dòng.

`t.Run(tên, hàm)` tạo **subtest**. Một case đỏ không che các case khác, và bạn thấy đúng tên case hỏng.

Chọn case ở **ranh giới**, nơi lỗi hay trốn:

| Luật | Case nên có |
|---|---|
| hủy khi còn từ 6 giờ | đúng 6 giờ, thiếu 1 giây, giờ chơi đã qua |
| hai khung giờ giao nhau | đứng cạnh nhau hai phía, lồng nhau, trùng khít |
| giờ mở cửa 05:00 | đúng 05:00, sớm hơn một bước |

**Coverage** (độ phủ) chỉ nói dòng nào đã chạy. Nó không nói bạn đã kiểm đúng điều cần kiểm.

### Một hàm trợ giúp

Khi nhiều test dựng cùng một đơn, hãy gom vào một hàm. Gọi `t.Helper()` ở dòng đầu để báo lỗi chỉ đúng dòng của test, không chỉ vào hàm trợ giúp.

```go
func mustBook(t *testing.T, s *Service, hour int) {
	t.Helper()
	if err := s.Book(hour); err != nil {
		t.Fatalf("chuẩn bị đơn %dh: %v", hour, err)
	}
}
```

Mỗi test nên tự dựng dữ liệu của mình. Test dựa vào thứ test trước để lại sẽ đỏ khi bạn chạy riêng nó.

## Fake, stub, mock

Khi code gọi database hay SMS, test đưa vào một **test double** (đồ đóng thế).

| Loại | Làm gì | Bạn kiểm |
|---|---|---|
| Stub | trả câu trả lời soạn sẵn | kết quả của code |
| Fake | cài đặt thật nhưng gọn, ví dụ repo bằng map | trạng thái sau cùng |
| Mock | đặt trước kỳ vọng về lời gọi | code đã gọi đúng cách chưa |

Trong Go, bạn thường viết fake bằng tay vì interface nhỏ. Kiểm **trạng thái** bền hơn kiểm **từng lời gọi**. Test đòi đúng thứ tự lời gọi sẽ đỏ khi bạn chỉ sắp lại code.

Fake có thể nói dối. Repo bằng map không có ràng buộc duy nhất như database. Vẫn cần vài test chạy với database thật.

## Tiêm đồng hồ

Thời gian, số ngẫu nhiên và mạng là đầu vào ẩn. Hãy biến chúng thành tham số:

```go
type Service struct {
	now func() time.Time // thật: time.Now, test: hàm trả mốc cố định
}
```

Code thật viết `&Service{now: time.Now}`. Không có dấu ngoặc: bạn truyền **hàm**, không truyền kết quả. Test viết `now: func() time.Time { return fixed }`.

:::scene object-blocks {"mode":"tdd"}
Chạy lúc 19 giờ, rồi bật đồng hồ giả: nhìn test đỏ thành xanh.
:::

## Red, green, refactor

**TDD** (viết test trước) đi theo vòng ba bước:

1. **Red**: viết một test cho hành vi chưa có. Chạy, thấy nó đỏ đúng lý do.
2. **Green**: viết code ít nhất để xanh.
3. **Refactor**: dọn code, giữ test xanh.

Bước "thấy đỏ" không thừa. Test chưa từng đỏ có thể không kiểm gì cả.

Một vòng ví dụ với luật hủy:

1. Red: viết case "còn đúng 6 giờ thì được". Hàm đang trả `false` cố định, nên case đỏ.
2. Green: viết `return start.Sub(now) >= 6*time.Hour`. Case xanh.
3. Red lần nữa: thêm case "giờ chơi đã qua thì không". Nó xanh ngay, vì hiệu số âm nhỏ hơn 6 giờ. Hãy tạm đổi code cho sai để chắc case này bắt được lỗi.
4. Refactor: đặt tên cho 6 giờ, ví dụ `cancelWindow`.

Sửa một bug cũng đi vòng này. Viết test tái hiện bug, thấy đỏ, rồi mới sửa. Test ở lại và chặn bug quay lại.

:::key
Một test đáng tin khi **mọi đầu vào do nó đưa vào**, kể cả thời gian, và khi bạn **đã thấy nó đỏ** trên code sai.
:::

# lam-theo

## Table test cho luật hủy

:::walk go cancel_test.go
func TestCanCancel(t *testing.T) {
	start := time.Date(2030, 1, 4, 19, 0, 0, 0, time.UTC)
	cases := []struct {
		name  string
		early time.Duration
		want  bool
	}{
		{"còn 7 giờ", 7 * time.Hour, true},
		{"đúng 6 giờ", 6 * time.Hour, true},
		{"thiếu 1 giây", 6*time.Hour - time.Second, false},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := CanCancel(start.Add(-c.early), start)
			if got != c.want {
				t.Errorf("CanCancel(trước %v) = %v, muốn %v", c.early, got, c.want)
			}
		})
	}
}
---
2 | Mốc cố định. Test cho cùng kết quả dù chạy lúc nào.
3-7 | Kiểu struct không tên, chỉ dùng cho bảng này.
8-10 | Ba case quanh ranh giới. Hai case sát nhau bắt được lỗi viết `>` thay vì `>=`.
13-19 | Mỗi case thành một subtest. `now` là tham số: `start` trừ đi khoảng còn lại.
:::

Hàm được test chỉ một dòng, và nó nhận `now` thay vì tự hỏi đồng hồ:

```go
func CanCancel(now, start time.Time) bool { return start.Sub(now) >= 6*time.Hour }
```

## Xếp lại một vòng table test

:::parsons go
prompt: Xếp các dòng của một table test chạy mỗi case thành subtest.
for _, c := range cases {
	t.Run(c.name, func(t *testing.T) {
		if got := Price(c.hours); got != c.want {
			t.Errorf("Price(%d) = %d, muốn %d", c.hours, got, c.want)
		}
	})
}
:::

## Trong MONSPORT

:::monsport apps/api/src/modules/database/clock.ts
Đồng hồ của MONSPORT là một class chỉ có một việc:

```ts
@Injectable()
export class Clock {
  now(): Date {
    return new Date();
  }
}
```

Service nhận `Clock` qua constructor thay vì gọi `new Date()` khắp nơi. Test `bookings.service.test.ts` đưa vào `{ now: () => new Date('2026-11-20T03:00:00Z') }`. Cùng file đó dùng `prisma` giả để dựng lỗi deadlock, thứ rất khó tạo bằng database thật.
:::

## Bẫy thường gặp

:::pitfall Dùng time.Sleep để chờ
`time.Sleep(100 * time.Millisecond)` rồi kiểm kết quả sẽ đỏ trên máy bận, và làm bộ test chậm. Chờ một tín hiệu rõ ràng, như channel hay `WaitGroup` (học ở bài Goroutine).
:::

:::pitfall Test chép lại công thức
`want := hours * 80000` trong test lặp đúng phép tính của code. Công thức sai thì cả hai cùng sai. Ghi con số đã tính tay: `want: 160000`.
:::

## Tự kiểm tra trước khi làm bài

Che phần trên và trả lời bằng lời của bạn:

- Luật "đặt trước ít nhất 1 giờ" cần những case nào ở ranh giới?
- Code của bạn đọc giờ ở đâu? Test điều khiển giá trị đó bằng cách nào?
- Fake của bạn khác database thật ở điểm nào có thể che lỗi?
- Test gần nhất bạn viết đã từng đỏ chưa?

## Khi nào không cần test trước

- Đang thử xem thư viện hoạt động ra sao. Thử xong, bỏ đi, rồi viết lại có test.
- Giao diện đang đổi liên tục theo cảm nhận.
- Đoạn nối dây một dòng không có luật. Một test tích hợp ở trên đã đủ.
