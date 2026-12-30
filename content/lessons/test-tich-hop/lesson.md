# doan

## CI đỏ một lần trong mười, chạy lại thì xanh

Bộ test của bạn có 60 test dùng chung một database. Trên máy bạn luôn xanh. Trên CI, khoảng một lần trong mười, `TestListBookings` đỏ: muốn 2 đơn, nhận 3 (số ví dụ). Mọi người bấm "Chạy lại", nó xanh, và ai cũng quên.

Gần đây bạn bật cho các test chạy song song để CI nhanh hơn.

```go title="list_test.go"
func TestListBookings(t *testing.T) {
	t.Parallel()
	insert(db, court1, "18:00")
	insert(db, court1, "19:00")
	got := list(db, court1) // muốn 2
}
```

:::predict
q: Nguyên nhân có khả năng nhất là gì?
- Database trả kết quả sai khi CI chạy chậm
- `t.Parallel` làm hai dòng `insert` đổi thứ tự cho nhau
* Một test khác chạy cùng lúc ghi đơn vào sân 1 trong cùng database
- Hàm `list` cần `time.Sleep` để chờ dữ liệu ghi xong
why: Đơn thứ ba là của test khác. Kết quả tùy vào việc hai test có chạy chồng nhau không, nên lúc đỏ lúc xanh. Thêm `Sleep` không tách được dữ liệu.
:::

Test tách được dễ hay khó còn tùy cách code chia tầng. Hãy xem trước.

:::sim mvc-flow
Bật "Fat controller (controller ôm hết)" rồi đọc khung "Muốn test, cần gì". Tắt đi và so. Đếm số test cần database ở mỗi cách. Mô phỏng chỉ nói cái gì cần để test, không chạy test.
:::

# hieu

## Ba tầng test, ba loại lỗi

Bài Test đầu tiên dùng repo giả và đồng hồ giả. Chúng nhanh, nhưng không thấy câu SQL sai.

| Tầng | Chạy gì thật | Bắt được | Giá |
|---|---|---|---|
| **Unit** | một hàm hay một service, phần ngoài giả | luật sai, ranh giới sai | rất nhanh |
| **Integration** (tích hợp) | code của bạn cùng database hay HTTP thật | SQL sai, thiếu ràng buộc, map lỗi sai | vài giây |
| **End-to-end** | cả app, đôi khi cả trình duyệt | nối dây sai giữa các phần | chậm, dễ chập chờn |

Chia số lượng theo rủi ro. Nhiều unit test cho luật. Một số integration test cho mọi câu query và ràng buộc. Vài đường end-to-end cho những việc mà hỏng là mất khách.

:::scene mvc-request {"mode":"test"}
Chọn một lỗi rồi đổi tầng test: tầng nào đỏ, tầng nào vẫn xanh?
:::

## Test HTTP bằng httptest

Không cần mở cổng để thử một handler. `httptest.NewRecorder` đóng vai response, `httptest.NewRequest` dựng request.

```go
rec := httptest.NewRecorder()
req := httptest.NewRequest("POST", "/bookings", strings.NewReader(`{"court":1}`))
handler.ServeHTTP(rec, req)
// kiểm rec.Code và rec.Body
```

Cách này bỏ qua mạng, header mặc định và timeout của server. Muốn thử cả client thật, dùng `httptest.NewServer`. Từ Go 1.27 có thêm `httptest.NewTestServer(t, h)`: server chạy trên mạng giả trong bộ nhớ, dùng được cùng `testing/synctest`.

## Database thật cho test

Dùng **cùng loại và cùng phiên bản** database với production. SQLite thay cho Postgres sẽ cho qua câu SQL mà Postgres từ chối, và ngược lại. Migration thật phải chạy trước test, để test cả migration.

**Testcontainers** là thư viện tự bật một container database cho test, rồi dọn khi xong. Nó cần Docker trên máy chạy test.

### Cách tách dữ liệu

| Cách | Làm thế nào | Giới hạn |
|---|---|---|
| Rollback | mỗi test chạy trong một transaction rồi hủy | không thử được code tự commit |
| Truncate | xóa sạch bảng trước mỗi test | các test dùng chung bảng phải chạy lần lượt |
| Dữ liệu riêng | mỗi test tạo sân và chủ sân với ID mới | query đếm toàn bảng vẫn bị ảnh hưởng |
| Database riêng | mỗi nhóm test một database, tạo từ **template** | tốn thời gian tạo hơn |

Cách rollback có hai bẫy. `NOTIFY` của Postgres chỉ được phát khi transaction commit, nên test sẽ không bao giờ nhận. Số cấp từ sequence không trả lại khi rollback, nên đừng đòi ID bằng 1.

**Template database** là một database đã chạy sẵn migration. `CREATE DATABASE t1 TEMPLATE app_template` chép nó ra. Lúc chép, không ai được đang kết nối vào bản mẫu.

Dọn dẹp thì đăng ký bằng `t.Cleanup(func() {...})` ngay sau khi tạo. Nó chạy dù test đỏ. Dọn **trước** mỗi test còn chắc hơn dọn sau: process bị giết giữa chừng không để rác lại cho lần sau.

## Fake phải giữ cùng lời hứa

Bài Test đầu tiên đã cảnh báo: repo giả có thể nói dối. Cách chặn là **contract test** (test hợp đồng): một bộ kiểm chung, chạy cho cả repo giả và repo thật.

```go
func testRepoContract(t *testing.T, newRepo func(t *testing.T) Repo) {
	t.Run("trùng giờ bị từ chối", func(t *testing.T) { ... })
}

func TestMemoryRepo(t *testing.T)   { testRepoContract(t, newMemory) }
func TestPostgresRepo(t *testing.T) { testRepoContract(t, newPostgres) }
```

Fake thì dùng cho unit test nhanh. Hợp đồng bảo đảm fake không lệch khỏi bản thật.

## Vì sao test chập chờn

Test **chập chờn** (flaky) cho kết quả khác nhau trên cùng một code.

| Nguyên nhân | Sửa |
|---|---|
| Dùng chung dữ liệu, phụ thuộc thứ tự | mỗi test tự dựng dữ liệu |
| `time.Sleep` để đợi việc nền | đợi một tín hiệu, hoặc hỏi lại tới khi xong, có hạn |
| Đọc đồng hồ, múi giờ, số ngẫu nhiên thật | đưa vào từ ngoài |
| Đòi thứ tự khi query không có `ORDER BY` | thêm `ORDER BY`, hoặc so như một tập |
| Gọi dịch vụ thật qua mạng | server giả cục bộ |
| Goroutine của test trước còn chạy | dừng và chờ nó trong `t.Cleanup` |

Chẩn đoán bằng `go test -shuffle=on -count=20`. `-shuffle` xáo thứ tự test và in ra hạt giống để chạy lại đúng thứ tự đó.

`testing/synctest` (Go 1.25) chạy test trong một "bong bóng" có **đồng hồ giả**. Khi mọi goroutine trong đó đang chờ nhau hay chờ giờ, đồng hồ nhảy tới mốc kế. `time.Sleep(time.Hour)` xong ngay lập tức. Mạng thật và lời gọi hệ thống nằm ngoài bong bóng, nên nó không dùng được với database thật.

:::key
Mỗi test **tự tạo** dữ liệu và **tự dọn**, đợi **tín hiệu** chứ không đợi thời gian. Test đỏ mà chạy lại xanh là một lỗi, không phải xui.
:::

# lam-theo

## Một test HTTP không chờ giây nào

Server trả 503 khi database không trả lời trong 2 giây. Test thật sẽ mất 2 giây. Trong bong bóng thì không.

:::walk go slow_test.go
func TestSlowDatabase(t *testing.T) {
	synctest.Test(t, func(t *testing.T) {
		hang := func(ctx context.Context) error {
			<-ctx.Done()
			return ctx.Err()
		}
		srv := httptest.NewTestServer(t, Handler(hang, 2*time.Second))

		start := time.Now()
		res, err := srv.Client().Get(srv.URL + "/slots")
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()

		if res.StatusCode != http.StatusServiceUnavailable {
			t.Errorf("status %d, muốn 503", res.StatusCode)
		}
		if d := time.Since(start); d != 2*time.Second {
			t.Errorf("trả lời sau %v, muốn đúng 2s", d)
		}
	})
}
---
2 | Mở bong bóng. Mọi goroutine tạo bên trong dùng đồng hồ giả.
3-6 | Database giả bị treo, chỉ thoát khi context bị hủy.
7 | Server trên mạng trong bộ nhớ. Nó được đóng khi test xong.
9-14 | Gọi bằng client của chính server đó.
19-21 | Đồng hồ giả cho phép đòi **đúng** 2 giây, không cần khoảng dung sai.
:::

Cần database thật thì không dùng bong bóng. Đợi bằng cách hỏi lại có hạn, như bài tập 1.

:::parsons go
prompt: Xếp các dòng của một hàm dựng repo cho một test, có dọn dẹp.
func newRepo(t *testing.T) *Repo {
	t.Helper()
	tx, err := db.BeginTx(t.Context(), nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { tx.Rollback() })
	return &Repo{tx}
}
:::

## Trong MONSPORT

:::monsport apps/api/vitest.config.ts
MONSPORT test API với Postgres thật. Trước khi chạy, `globalSetup` áp mọi migration vào database test. Các file test dùng chung một database và xóa bảng, nên chúng chạy **lần lượt**:

```ts
globalSetup: ['test/migrate.ts'],
// The test files share one database, and the booking tests empty its tables.
fileParallelism: false,
```

Đó là cách "Truncate" trong bảng trên, đổi tốc độ lấy sự đơn giản.
:::

`test/database-url.ts` cho mỗi git worktree (bản làm việc thứ hai của repo) một database riêng, đặt tên theo đường dẫn. Hai bản làm việc chạy test cùng lúc không đụng dữ liệu của nhau.

`booking-sync.test.ts` thì dùng `$transaction` giả để dựng lỗi deadlock. Lỗi này khó tạo đều đặn bằng database thật. Mỗi tầng test lo một loại rủi ro.

## Bẫy thường gặp

:::pitfall Tự động chạy lại test đỏ
Cấu hình "thử lại 3 lần" giấu cả lỗi thật, ví dụ một race chỉ xảy ra một trong mười lần. Người dùng của bạn cũng gặp lần đó. Cách ly test chập chờn, ghi việc phải sửa, và đặt hạn.
:::

:::pitfall Test tích hợp nối vào database đang dùng
Test có lệnh xóa bảng. Một biến môi trường sai là mất dữ liệu. Cho test một tên database riêng, và từ chối chạy nếu tên không có đuôi `_test`.
:::

## Khi nào không cần test tích hợp

- Logic thuần, không chạm database hay mạng: unit test là đủ.
- Đang thử ý tưởng sẽ vứt đi.
- Một đường đã được test end-to-end phủ đủ và ít đổi.
