package exercise

import (
	"fmt"
	"net/http"
	"slices"
	"testing"
)

// server dựng handler từ một hàm quyết định mã trạng thái và có in đơn hay không.
func server(decide func(user string) (int, bool)) http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /orders/{id}", func(w http.ResponseWriter, r *http.Request) {
		code, leak := decide(r.Header.Get("X-User"))
		w.WriteHeader(code)
		if leak {
			fmt.Fprintf(w, "đơn %s: %s", r.PathValue("id"), Secret)
		}
	})
	return mux
}

func good(u string) (int, bool) {
	switch u {
	case "":
		return 401, false
	case "an":
		return 200, true
	}
	return 404, false
}

func TestCheckOrderAccess(t *testing.T) {
	cases := []struct {
		name   string
		decide func(string) (int, bool)
		want   []string
	}{
		{"handler đúng thì không báo gì", good, nil},
		{"mở toang cho mọi người", func(string) (int, bool) { return 200, true }, []string{"an-danh", "nguoi-khac"}},
		{"chỉ kiểm đăng nhập, không kiểm chủ đơn", func(u string) (int, bool) {
			if u == "" {
				return 401, false
			}
			return 200, true
		}, []string{"nguoi-khac"}},
		{"từ chối cả chủ đơn", func(string) (int, bool) { return 404, false }, []string{"chu-don"}},
		{"trả 403 nhưng vẫn in đơn ra", func(u string) (int, bool) {
			if u == "binh" {
				return 403, true
			}
			return good(u)
		}, []string{"nguoi-khac"}},
		{"khách lạ làm server sập 500", func(u string) (int, bool) {
			if u == "" {
				return 500, false
			}
			return good(u)
		}, []string{"an-danh"}},
		{"chủ đơn nhận 200 nhưng rỗng", func(u string) (int, bool) {
			if u == "an" {
				return 200, false
			}
			return good(u)
		}, []string{"chu-don"}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			got := CheckOrderAccess(server(c.decide))
			if !slices.Equal(got, c.want) {
				t.Errorf("Muốn vi phạm %q, phép kiểm của bạn trả %q", c.want, got)
			}
		})
	}
}
