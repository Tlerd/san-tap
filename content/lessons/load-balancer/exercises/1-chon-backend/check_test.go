package exercise

import (
	"errors"
	"sync"
	"testing"
)

func take(t *testing.T, b *Balancer) (string, func()) {
	t.Helper()
	id, release, err := b.Acquire()
	if err != nil {
		t.Fatalf("Acquire báo lỗi %v trong khi còn backend đang nhận việc", err)
	}
	return id, release
}

func TestBalancer(t *testing.T) {
	t.Run("gửi tới backend đang rảnh nhất", func(t *testing.T) {
		b := NewBalancer("a", "b", "c")
		first, _ := take(t, b) // a, giữ mãi
		second, releaseB := take(t, b)
		third, releaseC := take(t, b)
		if first != "a" || second != "b" || third != "c" {
			t.Fatalf("Ba request đầu phải vào a, b, c, nhận %s, %s, %s", first, second, third)
		}
		releaseC()
		if id, _ := take(t, b); id != "c" {
			t.Fatalf("Chỉ c vừa rảnh nên request mới phải vào c, nhận %s. Chia lần lượt không đủ", id)
		}
		releaseB()
		if id, _ := take(t, b); id != "b" {
			t.Fatalf("b vừa rảnh, muốn b, nhận %s", id)
		}
	})
	t.Run("release hai lần chỉ trừ một lần", func(t *testing.T) {
		b := NewBalancer("a", "b")
		_, releaseA := take(t, b)
		take(t, b) // b giữ 1
		take(t, b) // a giữ 2
		releaseA()
		releaseA()
		take(t, b) // a và b cùng 1, vào a; a lên 2
		if id, _ := take(t, b); id != "b" {
			t.Fatalf("a đang giữ 2 request, b giữ 1, muốn b, nhận %s. release gọi hai lần đã trừ hai lần", id)
		}
	})
	t.Run("một lần lỗi lẻ chưa loại, hai lần liên tiếp thì loại", func(t *testing.T) {
		b := NewBalancer("a", "b")
		b.Report("a", false)
		b.Report("a", true)
		b.Report("a", false)
		if id, release := take(t, b); id != "a" {
			t.Fatalf("Hai lần lỗi không liên tiếp chưa đủ để loại a, muốn a, nhận %s", id)
		} else {
			release()
		}
		b.Report("a", false)
		for range 3 {
			if id, _ := take(t, b); id != "b" {
				t.Fatalf("a lỗi 2 lần liên tiếp phải bị loại, nhận %s", id)
			}
		}
	})
	t.Run("nhận lại sau hai lần đạt liên tiếp", func(t *testing.T) {
		b := NewBalancer("a", "b")
		b.Report("a", false)
		b.Report("a", false)
		b.Report("a", true)
		if id, release := take(t, b); id != "b" {
			t.Fatalf("Mới đạt 1 lần, a chưa được nhận lại, nhận %s", id)
		} else {
			release()
		}
		b.Report("a", true)
		if id, _ := take(t, b); id != "a" {
			t.Fatalf("a đạt 2 lần liên tiếp và đang rảnh, muốn a, nhận %s", id)
		}
	})
	t.Run("mọi backend bị loại thì báo ErrNoBackend", func(t *testing.T) {
		b := NewBalancer("a")
		b.Report("a", false)
		b.Report("a", false)
		if _, _, err := b.Acquire(); !errors.Is(err, ErrNoBackend) {
			t.Fatalf("Muốn ErrNoBackend, nhận %v", err)
		}
	})
	t.Run("nhiều goroutine cùng lúc thì việc vẫn chia đều", func(t *testing.T) {
		b := NewBalancer("a", "b", "c", "d")
		var mu sync.Mutex
		var wg sync.WaitGroup
		got := map[string]int{}
		for range 200 {
			wg.Add(1)
			go func() {
				defer wg.Done()
				id, _, err := b.Acquire()
				if err != nil {
					return
				}
				mu.Lock()
				got[id]++
				mu.Unlock()
			}()
		}
		wg.Wait()
		for _, id := range []string{"a", "b", "c", "d"} {
			if got[id] != 50 {
				t.Fatalf("200 request giữ nguyên trên 4 backend phải là 50 mỗi bên, nhận %v. Chọn và đếm phải nằm trong cùng một khóa", got)
			}
		}
	})
}
