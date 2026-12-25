package exercise

import (
	"errors"
	"strings"
	"testing"
)

var errBoom = errors.New("boom")

type world struct {
	fail map[string]bool
	ran  []string
	log  []string
	done map[string]bool
}

func newWorld(fail ...string) *world {
	w := &world{fail: map[string]bool{}, done: map[string]bool{}}
	for _, f := range fail {
		w.fail[f] = true
	}
	return w
}

func (w *world) run() error {
	step := func(name, kind string) Step {
		return Step{name, kind, func() error {
			w.ran = append(w.ran, name)
			if w.fail[name] {
				return errBoom
			}
			return nil
		}}
	}
	return Run([]Step{
		step("snapshot", "evidence"),
		step("lock", "contain"),
		step("rebuild", "destructive"),
		step("notify", "notify"),
	}, w.done, func(n, s string) { w.log = append(w.log, n+"="+s) })
}

func check(t *testing.T, what string, got []string, want string) {
	t.Helper()
	if strings.Join(got, " ") != want {
		t.Errorf("%s: muốn %q, nhận %q", what, want, strings.Join(got, " "))
	}
}

func TestRunbook(t *testing.T) {
	t.Run("mọi bước ổn", func(t *testing.T) {
		w := newWorld()
		if err := w.run(); err != nil {
			t.Errorf("Muốn nil, nhận %v", err)
		}
		check(t, "Đã ghi", w.log, "snapshot=ok lock=ok rebuild=ok notify=ok")
	})
	t.Run("không có bằng chứng thì không phá nhưng vẫn chặn", func(t *testing.T) {
		w := newWorld("snapshot")
		if err := w.run(); !errors.Is(err, errBoom) {
			t.Errorf("Lỗi trả về phải bọc lỗi gốc, nhận %v", err)
		}
		check(t, "Đã chạy", w.ran, "snapshot lock notify")
		check(t, "Đã ghi", w.log, "snapshot=failed lock=ok rebuild=skipped notify=ok")
		if w.done["rebuild"] || w.done["snapshot"] {
			t.Error("Bước hỏng hoặc bị bỏ không được đánh dấu done.")
		}
	})
	t.Run("một bước hỏng không chặn bước khác", func(t *testing.T) {
		w := newWorld("lock")
		if err := w.run(); err == nil {
			t.Error("Khóa key hỏng phải trả lỗi.")
		}
		check(t, "Đã chạy", w.ran, "snapshot lock rebuild notify")
	})
	t.Run("chạy lại chỉ làm phần còn thiếu", func(t *testing.T) {
		w := newWorld("snapshot")
		_ = w.run()
		w.fail, w.ran, w.log = map[string]bool{}, nil, nil
		if err := w.run(); err != nil {
			t.Errorf("Lần hai muốn nil, nhận %v", err)
		}
		check(t, "Chạy lại", w.ran, "snapshot rebuild")
		check(t, "Ghi lần hai", w.log, "snapshot=ok rebuild=ok")
	})
}
