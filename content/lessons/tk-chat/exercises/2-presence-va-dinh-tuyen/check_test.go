package exercise

import (
	"fmt"
	"testing"
	"time"
)

func setup() (*Router, *time.Time) {
	clock := time.Date(2026, 12, 25, 18, 0, 0, 0, time.UTC)
	return NewRouter(30*time.Second, func() time.Time { return clock }), &clock
}

func TestRouter(t *testing.T) {
	t.Run("quá hạn là offline và heartbeat gia hạn", func(t *testing.T) {
		r, clock := setup()
		r.Heartbeat("lan", "phone", "g1")
		*clock = clock.Add(20 * time.Second)
		r.Heartbeat("lan", "phone", "g1")
		*clock = clock.Add(29 * time.Second)
		if !r.Online("lan") {
			t.Errorf("29s sau nhịp cuối vẫn phải online")
		}
		*clock = clock.Add(time.Second)
		if r.Online("lan") {
			t.Errorf("đúng 30s không có nhịp mới phải là offline")
		}
	})
	t.Run("một người hai thiết bị", func(t *testing.T) {
		r, _ := setup()
		r.Heartbeat("lan", "phone", "g1")
		r.Heartbeat("lan", "laptop", "g2")
		r.Disconnect("lan", "laptop", "g2")
		if !r.Online("lan") {
			t.Errorf("tắt laptop thì điện thoại vẫn online")
		}
		r.Disconnect("lan", "phone", "g1")
		if r.Online("lan") {
			t.Errorf("không còn thiết bị nào phải là offline")
		}
	})
	t.Run("lời tạm biệt muộn của gateway cũ không xóa kết nối mới", func(t *testing.T) {
		r, _ := setup()
		r.Heartbeat("lan", "phone", "g1")
		r.Heartbeat("lan", "phone", "g2")
		r.Disconnect("lan", "phone", "g1")
		if !r.Online("lan") {
			t.Errorf("thiết bị đã sang g2, Disconnect của g1 phải bị bỏ qua")
		}
	})
	t.Run("định tuyến theo gateway và gom người offline", func(t *testing.T) {
		r, _ := setup()
		r.Heartbeat("minh", "phone", "g1")
		r.Heartbeat("minh", "tablet", "g1")
		r.Heartbeat("minh", "laptop", "g2")
		r.Heartbeat("hoa", "phone", "g1")
		r.Heartbeat("lan", "phone", "g1")
		by, offline := r.Route([]string{"lan", "minh", "tu", "hoa"}, "lan")
		want := "map[g1:[minh hoa] g2:[minh]]"
		if fmt.Sprint(by) != want || fmt.Sprint(offline) != "[tu]" {
			t.Errorf("muốn %s và offline [tu], nhận %v và %v", want, by, offline)
		}
	})
}
