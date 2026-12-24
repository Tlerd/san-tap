package exercise

import (
	"context"
	"errors"
	"slices"
	"sync"
	"testing"
	"time"
)

func ok(v string) func(context.Context) (string, error) {
	return func(context.Context) (string, error) { return v, nil }
}

// run gọi Load nhưng không để bài test treo theo.
func run(t *testing.T, parts []Part) (map[string]string, []string, error) {
	t.Helper()
	type out struct {
		d map[string]string
		m []string
		e error
	}
	ch := make(chan out, 1)
	ctx, cancel := context.WithTimeout(context.Background(), 800*time.Millisecond)
	t.Cleanup(cancel)
	go func() {
		d, m, e := Load(ctx, parts)
		ch <- out{d, m, e}
	}()
	select {
	case o := <-ch:
		return o.d, o.m, o.e
	case <-time.After(400 * time.Millisecond):
		t.Fatal("Load chưa trả về sau 400ms: một phần chậm đang giữ cả trang")
		return nil, nil, nil
	}
}

func TestLoad(t *testing.T) {
	t.Run("các phần chạy song song", func(t *testing.T) {
		var started sync.WaitGroup
		started.Add(3)
		all := make(chan struct{})
		go func() { started.Wait(); close(all) }()
		meet := func(ctx context.Context) (string, error) {
			started.Done()
			select {
			case <-all:
				return "x", nil
			case <-ctx.Done():
				return "", ctx.Err()
			}
		}
		var parts []Part
		for _, n := range []string{"a", "b", "c"} {
			parts = append(parts, Part{Name: n, Required: true, Timeout: 200 * time.Millisecond, Fetch: meet})
		}
		if _, _, err := run(t, parts); err != nil {
			t.Fatalf("Ba phần phải cùng đang chạy một lúc, gọi lần lượt thì phần đầu chờ mãi: %v", err)
		}
	})

	t.Run("phần tùy chọn bị treo thì bỏ qua đúng hạn", func(t *testing.T) {
		hang := func(ctx context.Context) (string, error) { <-ctx.Done(); return "", ctx.Err() }
		d, m, err := run(t, []Part{
			{Name: "slots", Required: true, Timeout: time.Second, Fetch: ok("S")},
			{Name: "reviews", Timeout: 30 * time.Millisecond, Fetch: hang},
		})
		if err != nil || d["slots"] != "S" || !slices.Equal(m, []string{"reviews"}) {
			t.Errorf("Muốn slots=S, missing=[reviews], không lỗi. Nhận %v, %v, %v. Mỗi phần cần context có hạn riêng", d, m, err)
		}
	})

	t.Run("hàm phớt lờ context không được giữ Load", func(t *testing.T) {
		release := make(chan struct{})
		t.Cleanup(func() { close(release) })
		deaf := func(context.Context) (string, error) { <-release; return "muộn", nil }
		d, m, err := run(t, []Part{{Name: "weather", Timeout: 30 * time.Millisecond, Fetch: deaf}})
		if err != nil || len(d) != 0 || !slices.Equal(m, []string{"weather"}) {
			t.Errorf("Muốn missing=[weather]. Nhận %v, %v, %v", d, m, err)
		}
	})

	t.Run("phần tùy chọn lỗi vẫn trả trang", func(t *testing.T) {
		boom := func(context.Context) (string, error) { return "", errors.New("hỏng") }
		d, m, err := run(t, []Part{
			{Name: "slots", Required: true, Timeout: time.Second, Fetch: ok("S")},
			{Name: "ads", Timeout: time.Second, Fetch: boom},
		})
		if err != nil || d["slots"] != "S" || !slices.Equal(m, []string{"ads"}) {
			t.Errorf("Muốn slots=S, missing=[ads]. Nhận %v, %v, %v", d, m, err)
		}
	})

	t.Run("phần bắt buộc lỗi thì trả lỗi ngay và hủy phần khác", func(t *testing.T) {
		boom := errors.New("database hỏng")
		cancelled := make(chan struct{})
		started := make(chan struct{})
		other := func(ctx context.Context) (string, error) {
			close(started)
			<-ctx.Done()
			close(cancelled)
			return "", ctx.Err()
		}
		fail := func(ctx context.Context) (string, error) {
			select {
			case <-started:
			case <-ctx.Done():
			}
			return "", boom
		}
		_, _, err := run(t, []Part{
			{Name: "reviews", Timeout: 2 * time.Second, Fetch: other},
			{Name: "slots", Required: true, Timeout: 100 * time.Millisecond, Fetch: fail},
		})
		if !errors.Is(err, boom) {
			t.Fatalf("Muốn lỗi bọc lỗi gốc bằng %%w, nhận %v", err)
		}
		select {
		case <-cancelled:
		case <-time.After(100 * time.Millisecond):
			t.Error("Phần còn lại vẫn chạy sau khi Load đã bỏ: hãy hủy context")
		}
	})
}
