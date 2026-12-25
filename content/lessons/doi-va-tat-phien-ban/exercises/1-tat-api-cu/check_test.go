package exercise

import (
	"net/http"
	"net/http/httptest"
	"slices"
	"testing"
	"time"
)

var hanoi = time.FixedZone("ICT", 7*3600)

var from = time.Date(2026, 3, 10, 10, 0, 0, 0, time.UTC)

var policy = Policy{
	DeprecatedAt: time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC),
	Sunset:       time.Date(2026, 7, 1, 0, 0, 0, 0, hanoi),
	Brownouts:    []Window{{From: from, To: from.Add(10 * time.Minute)}},
}

func call(at time.Time, key string) (*httptest.ResponseRecorder, []string, int) {
	var seen []string
	calls := 0
	next := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		calls++
		w.WriteHeader(http.StatusOK)
	})
	h := Retire(policy, func() time.Time { return at }, func(k string) { seen = append(seen, k) }, next)
	req := httptest.NewRequest("GET", "/v1/courts", nil)
	if key != "" {
		req.Header.Set("X-Api-Key-Id", key)
	}
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, req)
	return rec, seen, calls
}

func TestRetire(t *testing.T) {
	t.Run("ngoài cửa sổ: chạy bình thường và có hai header báo trước", func(t *testing.T) {
		rec, _, calls := call(from.Add(-time.Second), "key-erp")
		if rec.Code != 200 || calls != 1 {
			t.Fatalf("Muốn 200 và gọi next một lần, nhận %d, %d lần", rec.Code, calls)
		}
		if got := rec.Header().Get("Deprecation"); got != "@1767225600" {
			t.Errorf("Deprecation: muốn @1767225600 (giây unix), nhận %q", got)
		}
		if got := rec.Header().Get("Sunset"); got != "Tue, 30 Jun 2026 17:00:00 GMT" {
			t.Errorf("Sunset phải là HTTP-date giờ GMT \"Tue, 30 Jun 2026 17:00:00 GMT\", nhận %q", got)
		}
	})
	t.Run("trong brownout: 410, không lưu cache, không gọi handler", func(t *testing.T) {
		rec, _, calls := call(from, "key-erp")
		if rec.Code != http.StatusGone || calls != 0 {
			t.Fatalf("Đúng lúc From phải trả 410 và không gọi next, nhận %d, %d lần", rec.Code, calls)
		}
		if rec.Header().Get("Cache-Control") != "no-store" {
			t.Errorf("410 của brownout phải có Cache-Control: no-store, kẻo cache giữ nó sau khi mở lại")
		}
		if rec.Header().Get("Sunset") == "" || rec.Header().Get("Deprecation") == "" {
			t.Errorf("Response 410 cũng phải có Deprecation và Sunset")
		}
	})
	t.Run("đúng lúc To thì đã mở lại", func(t *testing.T) {
		rec, _, _ := call(from.Add(10*time.Minute), "key-erp")
		if rec.Code != 200 {
			t.Errorf("Cửa sổ là [From, To): tại To muốn 200, nhận %d", rec.Code)
		}
	})
	t.Run("đếm cả request bị từ chối, và cả request không có key", func(t *testing.T) {
		_, seen, _ := call(from, "key-erp")
		if !slices.Equal(seen, []string{"key-erp"}) {
			t.Errorf("Ai gọi trong brownout là người bạn cần liên hệ nhất: muốn [key-erp], nhận %v", seen)
		}
		_, seen, _ = call(from.Add(-time.Hour), "")
		if !slices.Equal(seen, []string{"unknown"}) {
			t.Errorf("Không có key thì ghi \"unknown\", nhận %v", seen)
		}
	})
}
