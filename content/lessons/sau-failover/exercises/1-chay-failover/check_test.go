package exercise

import (
	"errors"
	"fmt"
	"slices"
	"testing"
)

type fake struct {
	rs    []Replica
	after []Replica // vị trí đọc được sau khi đã chặn
	fail  string
	calls []string
}

var errBoom = errors.New("hỏng")

func (f *fake) do(call string) error {
	f.calls = append(f.calls, call)
	if call == f.fail {
		return errBoom
	}
	return nil
}
func (f *fake) Fence() error { return f.do("fence") }
func (f *fake) Replicas() []Replica {
	if f.after != nil && slices.Contains(f.calls, "fence") {
		return f.after
	}
	return f.rs
}
func (f *fake) WaitReplay(n string, lsn uint64) error {
	return f.do(fmt.Sprintf("wait %s %d", n, lsn))
}
func (f *fake) Promote(n string) error { return f.do("promote " + n) }
func (f *fake) Repoint(n string) error { return f.do("repoint " + n) }

func replicas() []Replica {
	return []Replica{
		{Name: "a", Reachable: true, Received: 700, Replayed: 700, LagSeconds: 0.1},
		{Name: "b", Reachable: true, Received: 900, Replayed: 600, LagSeconds: 2},
		{Name: "c", Reachable: false, Received: 990, Replayed: 990},
	}
}

func TestFailover(t *testing.T) {
	t.Run("chọn máy nhận xa nhất, đúng thứ tự các bước", func(t *testing.T) {
		f := &fake{rs: replicas()}
		name, err := Failover(f, 950, 100)
		want := []string{"fence", "wait b 900", "promote b", "repoint b"}
		if err != nil || name != "b" || !slices.Equal(f.calls, want) {
			t.Errorf("Muốn b với các bước %v. Nhận %q, lỗi %v, các bước %v. Thứ tự cấu hình, số giây trễ và Replayed đều không quyết định", want, name, err, f.calls)
		}
	})

	t.Run("vị trí được đọc sau khi đã chặn máy cũ", func(t *testing.T) {
		rs := replicas()
		after := replicas()
		after[0].Received = 940
		f := &fake{rs: rs, after: after}
		if name, _ := Failover(f, 950, 100); name != "a" {
			t.Errorf("Trước khi bị chặn, máy cũ còn gửi thêm WAL cho a (940). Muốn a, nhận %q. Gọi Fence trước Replicas", name)
		}
	})

	t.Run("không chặn được máy cũ thì không promote", func(t *testing.T) {
		f := &fake{rs: replicas(), fail: "fence"}
		_, err := Failover(f, 950, 100)
		if !errors.Is(err, errBoom) || len(f.calls) != 1 {
			t.Errorf("Fence lỗi: muốn trả lỗi đó và dừng. Nhận %v, các bước %v", err, f.calls)
		}
	})

	t.Run("mất quá ngưỡng thì gọi người", func(t *testing.T) {
		f := &fake{rs: replicas()}
		name, err := Failover(f, 1200, 100)
		if !errors.Is(err, ErrNeedHuman) || name != "b" || !slices.Equal(f.calls, []string{"fence"}) {
			t.Errorf("Thiếu 300 byte, ngưỡng 100: muốn b, ErrNeedHuman, chỉ fence. Nhận %q, %v, %v", name, err, f.calls)
		}
	})

	t.Run("số giám sát cũ hơn replica vẫn failover được", func(t *testing.T) {
		f := &fake{rs: replicas()}
		if name, err := Failover(f, 800, 100); err != nil || name != "b" {
			t.Errorf("lastPrimary 800, b đã nhận 900: không thiếu gì. Nhận %q, %v. Cẩn thận phép trừ uint64 âm", name, err)
		}
	})

	t.Run("bằng vị trí nhận thì lấy máy replay xa hơn", func(t *testing.T) {
		f := &fake{rs: []Replica{{Name: "a", Reachable: true, Received: 900, Replayed: 500}, {Name: "b", Reachable: true, Received: 900, Replayed: 880}}}
		if name, _ := Failover(f, 900, 0); name != "b" {
			t.Errorf("Cùng nhận 900, b replay xa hơn: muốn b, nhận %q", name)
		}
	})

	t.Run("không hỏi được máy nào", func(t *testing.T) {
		f := &fake{rs: []Replica{{Name: "c", Received: 990}}}
		if _, err := Failover(f, 990, 10); !errors.Is(err, ErrNoCandidate) {
			t.Errorf("Muốn ErrNoCandidate, nhận %v", err)
		}
	})

	t.Run("replay hoặc promote lỗi thì dừng ở đó", func(t *testing.T) {
		for fail, steps := range map[string]int{"wait b 900": 2, "promote b": 3} {
			f := &fake{rs: replicas(), fail: fail}
			_, err := Failover(f, 900, 100)
			if !errors.Is(err, errBoom) || len(f.calls) != steps {
				t.Errorf("Bước %q lỗi: muốn trả lỗi và dừng sau %d bước, nhận %v, %v", fail, steps, err, f.calls)
			}
		}
	})
}
