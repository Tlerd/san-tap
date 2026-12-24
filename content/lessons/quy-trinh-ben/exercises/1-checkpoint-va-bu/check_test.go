package exercise

import (
	"errors"
	"slices"
	"testing"
)

var errCrash = errors.New("process sập")

type store struct {
	rows  map[string]Record
	crash string // "tên bước/trạng thái": Save đó sập một lần
}

func (s *store) Load(step string) Record { return s.rows[step] }

func (s *store) Save(step string, r Record) error {
	if s.crash == step+"/"+r.Status {
		s.crash = ""
		return errCrash
	}
	s.rows[step] = r
	return nil
}

type partner struct {
	s        *store
	calls    []string
	done     map[string]string
	fail     map[string]error // lỗi trả về một lần
	noIntent []string
}

func (p *partner) Do(step, key string) (string, error) {
	p.calls = append(p.calls, step)
	if p.s.rows[step].Status != "started" {
		p.noIntent = append(p.noIntent, step)
	}
	err := p.fail[step]
	delete(p.fail, step)
	if errors.Is(err, ErrRejected) {
		return "", err
	}
	p.done[key] = "id-" + step
	if err != nil {
		return "", err
	}
	return "id-" + step, nil
}

func (p *partner) Find(_, key string) (string, bool, error) {
	id, ok := p.done[key]
	return id, ok, nil
}

func (p *partner) count(step string) (n int) {
	for _, c := range p.calls {
		if c == step {
			n++
		}
	}
	return n
}

func setup() (*store, *partner) {
	s := &store{rows: map[string]Record{}}
	return s, &partner{s: s, done: map[string]string{}, fail: map[string]error{}}
}

func TestRun(t *testing.T) {
	forward := []string{"hold", "charge", "confirm"}

	t.Run("đường thành công gọi mỗi bước đúng một lần và ghi ý định trước", func(t *testing.T) {
		s, p := setup()
		if err := Run(s, p, "r1"); err != nil {
			t.Fatalf("Muốn thành công, nhận %v", err)
		}
		if err := Run(s, p, "r1"); err != nil {
			t.Fatalf("Chạy lại job đã xong phải nhận nil, nhận %v", err)
		}
		if !slices.Equal(p.calls, forward) {
			t.Errorf("Muốn gọi %v dù Run chạy hai lần, nhận %v", forward, p.calls)
		}
		if len(p.noIntent) > 0 {
			t.Errorf("Gọi %v khi chưa lưu started. Sập giữa chừng thì không biết đã gọi", p.noIntent)
		}
	})

	t.Run("sập sau khi đối tác đã thu tiền mà chưa kịp ghi", func(t *testing.T) {
		s, p := setup()
		s.crash = "charge/done"
		_ = Run(s, p, "r1")
		if err := Run(s, p, "r1"); err != nil {
			t.Fatalf("Lần chạy lại phải đi tới hết, nhận %v", err)
		}
		if p.count("charge") != 1 {
			t.Errorf("Thu tiền %d lần, muốn 1. Bước started phải hỏi Find trước khi Do", p.count("charge"))
		}
	})

	t.Run("sập trước khi ghi được ý định thì không được gọi", func(t *testing.T) {
		s, p := setup()
		s.crash = "charge/started"
		err := Run(s, p, "r1")
		if !errors.Is(err, errCrash) || p.count("charge") != 0 {
			t.Errorf("Save started lỗi thì dừng: muốn 0 lần thu, nhận %d lần và lỗi %v", p.count("charge"), err)
		}
	})

	t.Run("timeout là chưa biết nên không bù", func(t *testing.T) {
		s, p := setup()
		p.fail["charge"] = ErrTimeout
		err := Run(s, p, "r1")
		if !errors.Is(err, ErrTimeout) || p.count("refund")+p.count("release") != 0 {
			t.Errorf("Muốn ErrTimeout và không bù gì, nhận %v, các lời gọi %v", err, p.calls)
		}
		if err := Run(s, p, "r1"); err != nil || p.count("charge") != 1 {
			t.Errorf("Lần sau hỏi thấy đã thu rồi đi tiếp: muốn nil và 1 lần thu, nhận %v và %d lần", err, p.count("charge"))
		}
	})

	t.Run("từ chối hẳn thì bù theo thứ tự ngược", func(t *testing.T) {
		s, p := setup()
		p.fail["confirm"] = ErrRejected
		err := Run(s, p, "r1")
		want := []string{"hold", "charge", "confirm", "refund", "release"}
		if !errors.Is(err, ErrRejected) || !slices.Equal(p.calls, want) {
			t.Errorf("Muốn ErrRejected và %v, nhận %v và %v", want, err, p.calls)
		}
	})

	t.Run("sập giữa lúc bù thì bù tiếp và không xác nhận lại", func(t *testing.T) {
		s, p := setup()
		p.fail["confirm"] = ErrRejected
		s.crash = "refund/done"
		_ = Run(s, p, "r1")
		err := Run(s, p, "r1")
		if !errors.Is(err, ErrRejected) {
			t.Fatalf("Lần chạy lại vẫn phải trả ErrRejected, nhận %v", err)
		}
		if p.count("confirm") != 1 || p.count("refund") != 1 || p.count("release") != 1 {
			t.Errorf("Muốn confirm, refund, release mỗi thứ đúng 1 lần. Nhận %v", p.calls)
		}
	})
}
