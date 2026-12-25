package exercise

import (
	"context"
	"errors"
	"slices"
	"strconv"
	"testing"
)

// source có n trang, mỗi trang hai số. calls ghi lại các cursor đã hỏi.
func source(n int, calls *[]string) Fetch[int] {
	return func(_ context.Context, cursor string) (Page[int], error) {
		*calls = append(*calls, cursor)
		i := 0
		if cursor != "" {
			i, _ = strconv.Atoi(cursor)
		}
		p := Page[int]{Items: []int{i * 2, i*2 + 1}}
		if i+1 < n {
			p.Next = strconv.Itoa(i + 1)
		}
		return p, nil
	}
}

func collect(t *testing.T, ctx context.Context, f Fetch[int]) (got []int, errs []error) {
	t.Helper()
	for v, err := range All(ctx, f) {
		if err != nil {
			errs = append(errs, err)
			continue
		}
		got = append(got, v)
		if len(got) > 100 {
			t.Fatal("Quá 100 phần tử: vòng lặp không dừng")
		}
	}
	return got, errs
}

func TestAll(t *testing.T) {
	t.Run("duyệt hết và range lại được từ đầu", func(t *testing.T) {
		var calls []string
		seq := All(context.Background(), source(3, &calls))
		for round := 1; round <= 2; round++ {
			var got []int
			for v, err := range seq {
				if err != nil {
					t.Fatalf("lỗi không mong đợi: %v", err)
				}
				got = append(got, v)
			}
			if !slices.Equal(got, []int{0, 1, 2, 3, 4, 5}) {
				t.Fatalf("Lượt %d muốn [0 1 2 3 4 5], nhận %v. cursor phải nằm trong hàm trả về", round, got)
			}
		}
	})

	t.Run("lười: chưa range thì chưa gọi", func(t *testing.T) {
		var calls []string
		_ = All(context.Background(), source(3, &calls))
		if len(calls) != 0 {
			t.Errorf("Mới tạo iterator mà đã gọi fetch %d lần. Hãy gọi fetch bên trong hàm trả về", len(calls))
		}
	})

	t.Run("break thì dừng và không tải trang sau", func(t *testing.T) {
		var calls []string
		defer func() {
			if r := recover(); r != nil {
				t.Errorf("panic: %v. Khi yield trả false phải return ngay", r)
			}
		}()
		for v := range All(context.Background(), source(5, &calls)) {
			if v == 2 {
				break
			}
		}
		if !slices.Equal(calls, []string{"", "1"}) {
			t.Errorf("Muốn chỉ tải 2 trang, đã hỏi các cursor %q", calls)
		}
	})

	t.Run("lỗi ở trang hai được báo một lần", func(t *testing.T) {
		boom := errors.New("mất kết nối")
		n := 0
		got, errs := collect(t, context.Background(), func(context.Context, string) (Page[int], error) {
			n++
			if n == 2 {
				return Page[int]{}, boom
			}
			return Page[int]{Items: []int{7}, Next: "x"}, nil
		})
		if !slices.Equal(got, []int{7}) || len(errs) != 1 || !errors.Is(errs[0], boom) {
			t.Errorf("Muốn [7] rồi một lỗi bọc %q, nhận %v và %v. Đừng nuốt lỗi", boom, got, errs)
		}
	})

	t.Run("hủy giữa chừng thì báo đúng lý do và không gọi thêm", func(t *testing.T) {
		why := errors.New("khách đóng app")
		ctx, cancel := context.WithCancelCause(context.Background())
		defer cancel(nil)
		var calls []string
		src := source(5, &calls)
		var errs []error
		for v, err := range All(ctx, src) {
			if err != nil {
				errs = append(errs, err)
				continue
			}
			if v == 1 {
				cancel(why)
			}
			if v > 20 {
				break
			}
		}
		if len(calls) != 1 || len(errs) != 1 || !errors.Is(errs[0], why) {
			t.Errorf("Muốn 1 lần gọi và một lỗi là %q, nhận %d lần gọi, lỗi %v. Kiểm ctx trước mỗi fetch và dùng context.Cause", why, len(calls), errs)
		}
	})
}
