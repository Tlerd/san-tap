package exercise

import (
	"errors"
	"testing"
	"time"
)

// Cặp verifier và challenge của phụ lục B, RFC 7636.
const (
	verifier  = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"
	challenge = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"
	cb        = "https://datsan.example/callback"
)

type clock struct{ t time.Time }

func setup() (*Server, *clock) {
	c := &clock{time.Unix(1_800_000_000, 0)}
	return &Server{
		Redirects: map[string][]string{"web": {cb}, "app": {"https://app.example/cb"}},
		Now:       func() time.Time { return c.t },
	}, c
}

func code(t *testing.T, s *Server) string {
	t.Helper()
	c, err := s.Authorize("web", cb, challenge)
	if err != nil {
		t.Fatalf("Authorize hợp lệ phải được, nhận %v", err)
	}
	return c
}

func TestAuthorizationServer(t *testing.T) {
	t.Run("verifier đúng đổi được token, mỗi code một lần", func(t *testing.T) {
		s, _ := setup()
		c := code(t, s)
		tok, err := s.Token("web", cb, c, verifier)
		if err != nil || tok == "" {
			t.Fatalf("muốn token, nhận %q, %v", tok, err)
		}
		if _, err := s.Token("web", cb, c, verifier); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("dùng code lần hai: muốn ErrInvalidGrant, nhận %v", err)
		}
	})

	t.Run("redirect_uri phải khớp chính xác", func(t *testing.T) {
		s, _ := setup()
		for _, bad := range []string{cb + ".evil.test", cb + "/../x", "https://datsan.example/Callback", "https://app.example/cb"} {
			if _, err := s.Authorize("web", bad, challenge); !errors.Is(err, ErrInvalidRequest) {
				t.Errorf("%s: muốn ErrInvalidRequest, nhận %v", bad, err)
			}
		}
		if _, err := s.Authorize("web", cb, ""); !errors.Is(err, ErrInvalidRequest) {
			t.Errorf("thiếu challenge: muốn ErrInvalidRequest, nhận %v", err)
		}
	})

	t.Run("code bị lấy cắp vô dụng khi thiếu verifier đúng", func(t *testing.T) {
		s, _ := setup()
		c := code(t, s)
		if _, err := s.Token("web", cb, c, "kẻ-gian-đoán"); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("verifier sai: muốn ErrInvalidGrant, nhận %v", err)
		}
		if _, err := s.Token("web", cb, c, verifier); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("sau một lần thử sai code phải bị hủy, nhận %v", err)
		}
	})

	t.Run("sai client, sai redirect hoặc quá hạn đều bị từ chối", func(t *testing.T) {
		s, clk := setup()
		if _, err := s.Token("app", cb, code(t, s), verifier); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("client khác: muốn ErrInvalidGrant, nhận %v", err)
		}
		if _, err := s.Token("web", "https://datsan.example/khac", code(t, s), verifier); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("redirect khác lúc xin: muốn ErrInvalidGrant, nhận %v", err)
		}
		c := code(t, s)
		clk.t = clk.t.Add(time.Minute)
		if _, err := s.Token("web", cb, c, verifier); !errors.Is(err, ErrInvalidGrant) {
			t.Errorf("code quá 60 giây: muốn ErrInvalidGrant, nhận %v", err)
		}
	})

	t.Run("mỗi lần cấp một code khác nhau", func(t *testing.T) {
		s, _ := setup()
		if a, b := code(t, s), code(t, s); a == b || len(a) < 20 {
			t.Errorf("code phải ngẫu nhiên, nhận %q và %q", a, b)
		}
	})
}
