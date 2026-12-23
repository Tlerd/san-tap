package exercise

import (
	"errors"
	"testing"
)

type store struct {
	m      map[string]State
	saves  int
	failAt int // lần Save thứ mấy thì lỗi, 0 là không bao giờ
}

func (s *store) Load(id string) (State, error) { return s.m[id], nil }
func (s *store) Save(id string, st State) error {
	s.saves++
	if s.saves == s.failAt {
		return errors.New("database mất kết nối")
	}
	s.m[id] = st
	return nil
}

type world struct {
	saga  *Saga
	store *store
	log   string
	fail  map[string]int // số lần còn lỗi của từng việc
}

func setup() *world {
	w := &world{store: &store{m: map[string]State{}}, fail: map[string]int{}}
	act := func(name string) func(string) error {
		return func(string) error {
			if w.fail[name] > 0 {
				w.fail[name]--
				w.log += name + "! "
				return errors.New(name + " lỗi")
			}
			w.log += name + " "
			return nil
		}
	}
	w.saga = &Saga{Store: w.store}
	for _, n := range []string{"dat", "giutien", "baosan"} {
		w.saga.Steps = append(w.saga.Steps, Step{Name: n, Do: act(n), Undo: act("bu-" + n)})
	}
	return w
}

func TestSaga(t *testing.T) {
	t.Run("mọi bước xong thì completed và không chạy lại", func(t *testing.T) {
		w := setup()
		status, err := w.saga.Run("s1")
		if status != Completed || err != nil || w.log != "dat giutien baosan " {
			t.Fatalf("Muốn completed sau dat giutien baosan, nhận %q, %v, %q", status, err, w.log)
		}
		w.log = ""
		if status, _ := w.saga.Run("s1"); status != Completed || w.log != "" {
			t.Fatalf("Gọi lại saga đã xong không được làm gì, đã chạy %q", w.log)
		}
	})
	t.Run("bước 3 lỗi thì bù ngược thứ tự, không bù bước lỗi", func(t *testing.T) {
		w := setup()
		w.fail["baosan"] = 1
		status, err := w.saga.Run("s1")
		if status != Cancelled || err != nil || w.log != "dat giutien baosan! bu-giutien bu-dat " {
			t.Fatalf("Muốn cancelled với \"dat giutien baosan! bu-giutien bu-dat\", nhận %q, %v, %q", status, err, w.log)
		}
	})
	t.Run("lệnh bù lỗi thì dừng, lần sau bù tiếp đúng chỗ", func(t *testing.T) {
		w := setup()
		w.fail["baosan"] = 1
		w.fail["bu-dat"] = 1
		status, err := w.saga.Run("s1")
		if status != Compensating || err == nil {
			t.Fatalf("bu-dat lỗi: muốn compensating kèm lỗi, nhận %q, %v", status, err)
		}
		w.log = ""
		if status, _ := w.saga.Run("s1"); status != Cancelled || w.log != "bu-dat " {
			t.Fatalf("Lần sau chỉ còn bu-dat, không chạy lại Do hay bù lại giutien: nhận %q, %q", status, w.log)
		}
	})
	t.Run("process mới đọc trạng thái và làm tiếp", func(t *testing.T) {
		w := setup()
		w.store.m["s1"] = State{Status: Running, Done: 2}
		if status, _ := w.saga.Run("s1"); status != Completed || w.log != "baosan " {
			t.Fatalf("Đã xong 2 bước, chỉ còn baosan: nhận %q, %q", status, w.log)
		}
	})
	t.Run("lưu lỗi thì dừng ngay, lần sau làm lại bước chưa ghi", func(t *testing.T) {
		w := setup()
		w.store.failAt = 2 // lưu sau bước giutien bị lỗi
		if _, err := w.saga.Run("s1"); err == nil {
			t.Fatal("Store lỗi thì Run phải trả lỗi")
		}
		if w.log != "dat giutien " {
			t.Fatalf("Không ghi được thì không chạy bước tiếp theo, đã chạy %q", w.log)
		}
		w.log = ""
		if status, _ := w.saga.Run("s1"); status != Completed || w.log != "giutien baosan " {
			t.Fatalf("giutien chưa được ghi nên chạy lại, rồi baosan: nhận %q, %q", status, w.log)
		}
	})
}
