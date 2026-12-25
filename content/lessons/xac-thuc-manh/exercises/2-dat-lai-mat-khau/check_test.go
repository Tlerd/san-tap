package exercise

import (
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"testing"
	"time"
)

type world struct {
	s     *Service
	now   time.Time
	sent  []string
	passw map[int]string
	ended []int
}

func setup() *world {
	w := &world{now: time.Unix(1_800_000_000, 0), passw: map[int]string{}}
	w.s = &Service{
		Users:       map[string]int{"0901": 1, "0902": 2},
		Tokens:      map[string]Entry{},
		Now:         func() time.Time { return w.now },
		Send:        func(_, token string) { w.sent = append(w.sent, token) },
		SetPassword: func(id int, p string) { w.passw[id] = p },
		EndSessions: func(id int) { w.ended = append(w.ended, id) },
	}
	return w
}

func (w *world) ask(t *testing.T, phone string) string {
	t.Helper()
	before := len(w.sent)
	w.s.Request(phone)
	if len(w.sent) != before+1 {
		t.Fatalf("số %s có tài khoản: phải gửi đúng một tin", phone)
	}
	return w.sent[len(w.sent)-1]
}

func TestReset(t *testing.T) {
	t.Run("số có và không có tài khoản nhận cùng một câu", func(t *testing.T) {
		w := setup()
		a, b := w.s.Request("0901"), w.s.Request("0999")
		if a != Sent || b != Sent {
			t.Errorf("muốn cùng câu Sent, nhận %q và %q", a, b)
		}
		if len(w.sent) != 1 {
			t.Errorf("số lạ không được gửi tin, đã gửi %d", len(w.sent))
		}
	})

	t.Run("token ngẫu nhiên và chỉ lưu hash", func(t *testing.T) {
		w := setup()
		token := w.ask(t, "0901")
		sum := sha256.Sum256([]byte(token))
		if _, ok := w.s.Tokens[hex.EncodeToString(sum[:])]; !ok {
			t.Error("Tokens phải có khóa là SHA-256 hex của token")
		}
		if _, ok := w.s.Tokens[token]; ok {
			t.Error("đang lưu token dạng chữ rõ")
		}
		if other := setup().ask(t, "0901"); other == token || len(token) < 20 {
			t.Errorf("token phải dài và khác nhau mỗi lần, nhận %q", token)
		}
	})

	t.Run("dùng một lần, đổi mật khẩu và bỏ phiên", func(t *testing.T) {
		w := setup()
		token := w.ask(t, "0901")
		if err := w.s.Reset(token, "moi-1"); err != nil {
			t.Fatalf("lần đầu phải được, nhận %v", err)
		}
		if err := w.s.Reset(token, "moi-2"); !errors.Is(err, ErrInvalidToken) {
			t.Errorf("lần hai phải ErrInvalidToken, nhận %v", err)
		}
		if w.passw[1] != "moi-1" {
			t.Errorf("mật khẩu phải là moi-1, nhận %q", w.passw[1])
		}
		if len(w.ended) != 1 || w.ended[0] != 1 {
			t.Errorf("phải bỏ phiên của user 1, nhận %v", w.ended)
		}
	})

	t.Run("hết hạn sau 15 phút", func(t *testing.T) {
		w := setup()
		token := w.ask(t, "0901")
		w.now = w.now.Add(15 * time.Minute)
		if err := w.s.Reset(token, "x"); !errors.Is(err, ErrInvalidToken) {
			t.Errorf("đúng mốc 15 phút phải hết hạn, nhận %v", err)
		}
	})

	t.Run("yêu cầu mới làm token cũ hết hiệu lực, người khác không bị ảnh hưởng", func(t *testing.T) {
		w := setup()
		old := w.ask(t, "0901")
		other := w.ask(t, "0902")
		fresh := w.ask(t, "0901")
		if err := w.s.Reset(old, "x"); !errors.Is(err, ErrInvalidToken) {
			t.Errorf("token cũ vẫn dùng được: %v", err)
		}
		if err := w.s.Reset(fresh, "y"); err != nil {
			t.Errorf("token mới phải được: %v", err)
		}
		if err := w.s.Reset(other, "z"); err != nil {
			t.Errorf("token của người khác phải còn dùng được: %v", err)
		}
	})
}
