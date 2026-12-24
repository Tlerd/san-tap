package exercise

import (
	"context"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"
)

type stub struct {
	a   Availability
	err error
}

func (s stub) Check(context.Context, int, int) (Availability, error) { return s.a, s.err }

// refused giả lập mạng từ chối kết nối, không cần chờ.
type refused struct{}

func (refused) RoundTrip(*http.Request) (*http.Response, error) {
	return nil, errors.New("connection refused")
}

type mem struct{ statuses []string }

func (m *mem) Add(_, _ int, s string) error { m.statuses = append(m.statuses, s); return nil }

func ask(t *testing.T, h http.HandlerFunc) (Availability, error) {
	t.Helper()
	srv := httptest.NewServer(h)
	defer srv.Close()
	ctx, cancel := context.WithTimeout(context.Background(), 200*time.Millisecond)
	defer cancel()
	return Partner{BaseURL: srv.URL, Client: srv.Client()}.Check(ctx, 1, 18)
}

func reply(code int, body string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/slots" || r.URL.Query().Get("court") != "1" || r.URL.Query().Get("hour") != "18" {
			w.WriteHeader(http.StatusNotFound)
			return
		}
		w.WriteHeader(code)
		w.Write([]byte(body))
	}
}

func TestPartner(t *testing.T) {
	t.Run("trống và bận", func(t *testing.T) {
		for body, want := range map[string]Availability{`{"free":true}`: Free, `{"free":false}`: Busy} {
			if got, err := ask(t, reply(200, body)); err != nil || got != want {
				t.Errorf("%s: muốn %d, nhận %d (lỗi: %v)", body, want, got, err)
			}
		}
	})
	t.Run("hết giờ chờ là không biết", func(t *testing.T) {
		got, err := ask(t, func(w http.ResponseWriter, r *http.Request) {
			select {
			case <-r.Context().Done():
			case <-time.After(600 * time.Millisecond):
				w.Write([]byte(`{"free":true}`))
			}
		})
		if err != nil || got != Unknown {
			t.Errorf("Đối tác chậm hơn deadline: muốn Unknown (%d), không lỗi. Nhận %d (lỗi: %v). Nhớ gửi request kèm ctx.", Unknown, got, err)
		}
	})
	t.Run("trả lời sai là lỗi, không phải bận", func(t *testing.T) {
		for name, h := range map[string]http.HandlerFunc{
			"401":         reply(401, `{"error":"key"}`),
			"500":         reply(500, `{"free":true}`),
			"JSON hỏng":   reply(200, `<html>`),
			"thiếu field": reply(200, `{"available":true}`),
		} {
			if _, err := ask(t, h); err == nil {
				t.Errorf("%s: muốn một lỗi để người vận hành biết", name)
			}
		}
	})
	t.Run("không kết nối được là lỗi", func(t *testing.T) {
		client := &http.Client{Transport: refused{}}
		if _, err := (Partner{BaseURL: "http://partner.test", Client: client}).Check(context.Background(), 1, 18); err == nil {
			t.Error("Không kết nối được: muốn một lỗi, không phải một câu trả lời")
		}
	})
	t.Run("use case chọn trạng thái theo kết quả", func(t *testing.T) {
		for a, want := range map[Availability]string{Free: "PENDING", Unknown: "CHECKING"} {
			m := &mem{}
			got, err := Place(context.Background(), stub{a: a}, m, 1, 18)
			if err != nil || got != want || len(m.statuses) != 1 || m.statuses[0] != want {
				t.Errorf("Kết quả %d: muốn lưu %s, nhận %q, đã lưu %v (lỗi: %v)", a, want, got, m.statuses, err)
			}
		}
	})
	t.Run("bận hoặc lỗi thì không lưu", func(t *testing.T) {
		boom := errors.New("sai khóa")
		for _, c := range []struct {
			s    stub
			want error
		}{{stub{a: Busy}, ErrTaken}, {stub{a: Busy, err: boom}, boom}} {
			m := &mem{}
			got, err := Place(context.Background(), c.s, m, 1, 18)
			if !errors.Is(err, c.want) || got != "" || len(m.statuses) != 0 {
				t.Errorf("Muốn lỗi %v và không lưu, nhận %v, đã lưu %v", c.want, err, m.statuses)
			}
		}
	})
}
