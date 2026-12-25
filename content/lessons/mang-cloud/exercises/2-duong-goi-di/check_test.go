package exercise

import (
	"net/netip"
	"slices"
	"testing"
)

func pf(s string) netip.Prefix { return netip.MustParsePrefix(s) }
func ip(s string) netip.Addr   { return netip.MustParseAddr(s) }

func healthy() (Network, Conn) {
	app := pf("10.0.16.0/20")
	return Network{
		Routes: []RouteRow{{pf("10.0.0.0/16"), "local"}},
		ACLIn:  []Rule{{100, app, 5432, 5432, true}},
		ACLOut: []Rule{{100, app, 1024, 65535, true}},
		SG:     []SGRule{{app, 5432}},
	}, Conn{ip("10.0.16.9"), 50000, ip("10.0.32.5"), 5432}
}

func want(t *testing.T, n Network, c Conn, w string) {
	t.Helper()
	if got := Diagnose(n, c); got != w {
		t.Errorf("Diagnose muốn %q, nhận %q", w, got)
	}
}

func TestReach(t *testing.T) {
	t.Run("route cụ thể nhất thắng", func(t *testing.T) {
		rows := []RouteRow{{pf("0.0.0.0/0"), "nat"}, {pf("10.0.0.0/16"), "local"}, {pf("10.1.0.0/16"), "peering"}}
		for addr, w := range map[string]string{"10.0.3.4": "local", "10.1.4.9": "peering", "203.0.113.7": "nat"} {
			if got := Route(rows, ip(addr)); got != w {
				t.Errorf("Route(%s) muốn %q, nhận %q. Thứ tự dòng không được ảnh hưởng.", addr, w, got)
			}
		}
		if got := Route(rows[1:], ip("203.0.113.7")); got != "" {
			t.Errorf("Không dòng nào khớp muốn chuỗi rỗng, nhận %q", got)
		}
	})
	t.Run("ACL xét theo số và luật đầu tiên quyết định", func(t *testing.T) {
		rules := []Rule{
			{200, pf("0.0.0.0/0"), 0, 65535, true},
			{100, pf("198.51.100.0/24"), 0, 65535, false},
		}
		before := slices.Clone(rules)
		if ACLAllows(rules, ip("198.51.100.8"), 443) {
			t.Error("Luật số 100 từ chối phải thắng luật số 200, dù đứng sau trong slice.")
		}
		if !ACLAllows(rules, ip("192.0.2.1"), 443) {
			t.Error("Địa chỉ khác phải được luật 200 cho qua.")
		}
		if !slices.Equal(before, rules) {
			t.Error("Đừng sửa slice đầu vào.")
		}
		if ACLAllows(nil, ip("192.0.2.1"), 443) {
			t.Error("Không có luật thì từ chối.")
		}
	})
	t.Run("mạng đúng thì thông", func(t *testing.T) {
		n, c := healthy()
		want(t, n, c, "ok")
	})
	t.Run("quên chiều trả lời", func(t *testing.T) {
		n, c := healthy()
		n.ACLOut = nil
		want(t, n, c, "acl-out")
		n.ACLOut = []Rule{{100, pf("10.0.16.0/20"), 5432, 5432, true}}
		want(t, n, c, "acl-out")
	})
	t.Run("báo đúng chỗ tắc đầu tiên", func(t *testing.T) {
		n, c := healthy()
		n.SG = nil
		n.ACLOut = nil
		want(t, n, c, "sg")
		n.ACLIn = nil
		want(t, n, c, "acl-in")
		n.Routes = nil
		want(t, n, c, "route")
		n, c = healthy()
		c.SrcIP = ip("10.0.0.9")
		want(t, n, c, "acl-in")
	})
}
