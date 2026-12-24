package exercise

import (
	"net/url"
	"testing"
)

func req(query, lang, tier, user string) Request {
	q, _ := url.ParseQuery(query)
	return Request{Path: "/api/prices", Query: q, Lang: lang, Tier: tier, UserID: user}
}

func key(t *testing.T, r Request) string {
	t.Helper()
	k, ok := Key(r)
	if !ok || k == "" {
		t.Fatalf("Bảng giá phải cache được, nhận khóa %q, ok=%v", k, ok)
	}
	return k
}

func TestKey(t *testing.T) {
	base := req("court=7&date=2026-12-26", "vi-VN", "member", "An")

	t.Run("khác hạng giá thì khác khóa", func(t *testing.T) {
		guest := req("court=7&date=2026-12-26", "vi-VN", "", "Bình")
		if key(t, base) == key(t, guest) {
			t.Error("Khách thường và hội viên ra cùng khóa: người này sẽ thấy giá của người kia")
		}
	})

	t.Run("hai người cùng hạng dùng chung một bản", func(t *testing.T) {
		other := req("court=7&date=2026-12-26", "vi-VN", "member", "Chi")
		if key(t, base) != key(t, other) {
			t.Error("UserID lọt vào khóa: mỗi người một bản thì hit ratio gần 0")
		}
	})

	t.Run("tham số theo dõi và thứ tự không đổi khóa", func(t *testing.T) {
		noisy := req("fbclid=abc123&date=2026-12-26&utm_source=zalo&court=7", "vi-VN", "member", "An")
		if key(t, base) != key(t, noisy) {
			t.Errorf("Muốn cùng khóa, nhận %q và %q. Chỉ lấy court và date", key(t, base), key(t, noisy))
		}
	})

	t.Run("sân, ngày, đường dẫn đều nằm trong khóa", func(t *testing.T) {
		otherPath := req("court=7&date=2026-12-26", "vi-VN", "member", "An")
		otherPath.Path = "/api/slots"
		for name, r := range map[string]Request{
			"sân khác":       req("court=8&date=2026-12-26", "vi-VN", "member", "An"),
			"ngày khác":      req("court=7&date=2026-12-27", "vi-VN", "member", "An"),
			"đường dẫn khác": otherPath,
		} {
			if key(t, base) == key(t, r) {
				t.Errorf("Muốn khóa khác khi %s, nhận cùng %q", name, key(t, r))
			}
		}
	})

	t.Run("ngôn ngữ được gom còn vi và en", func(t *testing.T) {
		with := func(lang string) string { return key(t, req("court=7", lang, "", "")) }
		if with("vi-VN,vi;q=0.9") != with("") || with("fr-FR") != with("vi") {
			t.Error("Không phải tiếng Anh thì đều dùng chung bản vi")
		}
		if with("en-US,en;q=0.9") != with("EN-GB") {
			t.Error("Mọi biến thể tiếng Anh phải dùng chung một bản")
		}
		if with("en-US") == with("vi-VN") {
			t.Error("Bản tiếng Anh và tiếng Việt khác nội dung, phải khác khóa")
		}
	})

	t.Run("giá trị chứa ký tự lạ không làm hai request trùng khóa", func(t *testing.T) {
		a := Request{Path: "/api/prices", Query: url.Values{"court": {"7"}, "date": {"x"}}}
		b := Request{Path: "/api/prices", Query: url.Values{"court": {"7&date=x"}}}
		c := Request{Path: "/api/prices", Query: url.Values{"court": {"x&court=7"}}}
		d := Request{Path: "/api/prices", Query: url.Values{"court": {"7"}, "date": {""}}}
		keys := map[string]bool{key(t, a): true, key(t, b): true, key(t, c): true, key(t, d): true}
		if len(keys) != 4 {
			t.Errorf("4 request khác nhau chỉ ra %d khóa. Nối chuỗi trần cho phép đầu độc cache: hãy mã hóa giá trị", len(keys))
		}
	})

	t.Run("dữ liệu riêng không được cache chung", func(t *testing.T) {
		r := base
		r.Path = "/api/me/bookings"
		if _, ok := Key(r); ok {
			t.Error("/api/me là dữ liệu của một người: phải trả false")
		}
	})
}
