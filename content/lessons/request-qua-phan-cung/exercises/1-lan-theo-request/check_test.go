package exercise

import (
	"slices"
	"testing"
)

var base = Config{RTT: 40, DNS: 20, AppCPU: 5, DB: 30, PoolSize: 1}

func TestTrace(t *testing.T) {
	check := func(t *testing.T, reqs []Req, cfg Config, want []Result) {
		t.Helper()
		if got := Trace(reqs, cfg); !slices.Equal(got, want) {
			t.Errorf("Yêu cầu %+v: muốn %+v, nhận %+v", reqs, want, got)
		}
	}
	t.Run("kết nối mới trả thêm DNS và hai lượt bắt tay", func(t *testing.T) {
		check(t, []Req{{NewConn: true}}, base, []Result{{175, 0, "network"}})
	})
	t.Run("kết nối giữ sẵn chỉ tốn một lượt", func(t *testing.T) {
		check(t, []Req{{}}, base, []Result{{75, 0, "network"}})
	})
	t.Run("hết kết nối database thì phải xếp hàng", func(t *testing.T) {
		check(t, []Req{{}, {}}, base, []Result{{75, 0, "network"}, {105, 30, "network"}})
	})
	t.Run("tới server trước thì được kết nối trước dù đứng sau trong danh sách", func(t *testing.T) {
		check(t, []Req{{NewConn: true}, {Start: 10}}, base, []Result{{175, 0, "network"}, {75, 0, "network"}})
	})
	t.Run("pool hai kết nối phục vụ hai yêu cầu cùng lúc", func(t *testing.T) {
		cfg := base
		cfg.PoolSize = 2
		check(t, []Req{{}, {}, {}}, cfg, []Result{{75, 0, "network"}, {75, 0, "network"}, {105, 30, "network"}})
	})
	t.Run("đông người thì chặng chờ pool lớn nhất", func(t *testing.T) {
		got := Trace(make([]Req, 5), base)
		if len(got) != 5 || got[4].Wait != 120 || got[4].Slowest != "pool" {
			t.Errorf("Yêu cầu thứ năm: muốn chờ 120 và chậm nhất là pool, nhận %+v", got)
		}
	})
	t.Run("server ở gần thì database là chặng lớn nhất", func(t *testing.T) {
		cfg := base
		cfg.RTT = 10
		check(t, []Req{{}}, cfg, []Result{{45, 0, "db"}})
	})
}
