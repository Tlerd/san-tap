package exercise

import (
	"context"
	"errors"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

type fake func(*http.Request) (*http.Response, error)

func (f fake) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func reply(code int, body string) *http.Client {
	return &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: code, Header: http.Header{}, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
	})}
}

func ask(c *http.Client) error {
	return Paid(context.Background(), c, "https://pay.example/orders/dh-1", "dh-1", 250000, 100*time.Millisecond)
}

const good = `{"orderId":"dh-1","amount":250000,"status":"PAID","extra":1}`

func TestPaid(t *testing.T) {
	t.Run("trả lời đúng được chấp nhận", func(t *testing.T) {
		if err := ask(reply(200, good)); err != nil {
			t.Errorf("Muốn nil, nhận %v", err)
		}
	})
	t.Run("sai đơn, sai tiền, sai trạng thái hoặc sai status", func(t *testing.T) {
		for name, c := range map[string]*http.Client{
			"sai mã đơn":     reply(200, strings.Replace(good, "dh-1", "dh-2", 1)),
			"sai số tiền":    reply(200, strings.Replace(good, "250000", "1000", 1)),
			"chưa trả":       reply(200, strings.Replace(good, "PAID", "PENDING", 1)),
			"status 500":     reply(500, good),
			"status 202":     reply(202, good),
			"JSON hỏng":      reply(200, `{"orderId":`),
			"hai object":     reply(200, good+good),
			"body quá lớn":   reply(200, good+strings.Repeat(" ", 70<<10)),
		} {
			if err := ask(c); !errors.Is(err, ErrPartner) {
				t.Errorf("%s: muốn ErrPartner, nhận %v", name, err)
			}
		}
	})
	t.Run("không đi theo redirect và không sửa client gốc", func(t *testing.T) {
		calls := 0
		c := &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			calls++
			code, h, body := 302, http.Header{"Location": {"https://khac.example/ok"}}, ""
			if r.URL.Host == "khac.example" {
				code, h, body = 200, http.Header{}, good
			}
			return &http.Response{StatusCode: code, Header: h, Body: io.NopCloser(strings.NewReader(body)), Request: r}, nil
		})}
		if err := ask(c); !errors.Is(err, ErrPartner) || calls != 1 {
			t.Errorf("Muốn ErrPartner sau đúng 1 lượt gọi, nhận %v sau %d lượt", err, calls)
		}
		if c.CheckRedirect != nil {
			t.Errorf("Đừng sửa client của nơi gọi: hãy chép nó rồi sửa bản chép")
		}
	})
	t.Run("đối tác treo thì hết giờ", func(t *testing.T) {
		c := &http.Client{Transport: fake(func(r *http.Request) (*http.Response, error) {
			select {
			case <-r.Context().Done():
				return nil, r.Context().Err()
			case <-time.After(600 * time.Millisecond):
				return reply(200, good).Transport.RoundTrip(r)
			}
		})}
		if err := ask(c); !errors.Is(err, ErrPartner) {
			t.Errorf("Muốn ErrPartner sau 100ms, nhận %v. Dùng context có thời hạn.", err)
		}
	})
}
