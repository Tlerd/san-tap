package exercise

import (
	"errors"
	"net/netip"
	"testing"
)

func dns(table map[string][]string) Resolver {
	return func(host string) ([]netip.Addr, error) {
		list, ok := table[host]
		if !ok {
			return nil, errors.New("không phân giải được")
		}
		var out []netip.Addr
		for _, s := range list {
			out = append(out, netip.MustParseAddr(s))
		}
		return out, nil
	}
}

var table = map[string][]string{
	"hooks.example.com": {"93.184.216.34"},
	"noi-bo.example":    {"10.0.0.5"},
	"meta.example":      {"169.254.169.254"},
	"lan.example":       {"192.168.1.10"},
	"may-toi.example":   {"127.0.0.1"},
	"cgnat.example":     {"100.64.1.1"},
	"zero.example":      {"0.1.2.3"},
	"boc.example":       {"::ffff:10.0.0.1"},
	"ula.example":       {"fd00::1"},
	"tron.example":      {"93.184.216.34", "10.0.0.1"},
	"rong.example":      {},
}

func blocked(t *testing.T, urls ...string) {
	t.Helper()
	for _, u := range urls {
		if got, err := Check(u, dns(table)); !errors.Is(err, ErrBlocked) {
			t.Errorf("%s muốn bị chặn, nhận %v (lỗi %v)", u, got, err)
		}
	}
}

func TestCheck(t *testing.T) {
	t.Run("URL công khai được phép và trả IP đã kiểm", func(t *testing.T) {
		for _, u := range []string{"https://hooks.example.com/a", "https://hooks.example.com:443/a"} {
			got, err := Check(u, dns(table))
			if err != nil || got != netip.MustParseAddrPort("93.184.216.34:443") {
				t.Errorf("%s muốn 93.184.216.34:443, nhận %v, lỗi %v", u, got, err)
			}
		}
	})
	t.Run("chỉ https, cổng 443, không có user", func(t *testing.T) {
		blocked(t, "http://hooks.example.com/a", "ftp://hooks.example.com", "https://hooks.example.com:6379/", "https://a@hooks.example.com/", "https:///a", "hooks.example.com")
	})
	t.Run("tên miền trỏ vào địa chỉ nội bộ bị chặn", func(t *testing.T) {
		blocked(t, "https://noi-bo.example", "https://meta.example", "https://lan.example", "https://may-toi.example", "https://ula.example")
	})
	t.Run("các dải dễ sót cũng bị chặn", func(t *testing.T) {
		blocked(t, "https://cgnat.example", "https://zero.example", "https://boc.example")
	})
	t.Run("IP viết thẳng cũng được kiểm", func(t *testing.T) {
		blocked(t, "https://127.0.0.1/", "https://[::1]/", "https://0.0.0.0/", "https://[::ffff:127.0.0.1]/", "https://224.0.0.1/")
		if _, err := Check("https://93.184.216.34/", dns(nil)); err != nil {
			t.Errorf("IP công khai viết thẳng muốn được phép, không cần phân giải, nhận %v", err)
		}
	})
	t.Run("một IP xấu trong danh sách là đủ để chặn", func(t *testing.T) {
		blocked(t, "https://tron.example")
	})
	t.Run("không phân giải được thì chặn", func(t *testing.T) {
		blocked(t, "https://khong-co.example", "https://rong.example")
	})
}
