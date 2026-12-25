package exercise

import (
	"testing"
	"time"
)

var t0 = time.Date(2026, 1, 2, 9, 0, 0, 0, time.UTC)

func gate() *Gate { return &Gate{Cooldown: time.Minute, DailyCap: 4, ChallengeAfter: 2} }

func want(t *testing.T, got, want Decision, why string) {
	t.Helper()
	if got != want {
		t.Errorf("%s: muốn %q, nhận %q", why, want, got)
	}
}

func TestGate(t *testing.T) {
	t.Run("chỉ nước được phục vụ", func(t *testing.T) {
		want(t, gate().Send("+99900000001", "a", true, t0), Block, "mã nước lạ, kể cả đã giải thử thách")
		want(t, gate().Send("+84900000001", "a", false, t0), Send, "số Việt Nam")
	})
	t.Run("giãn cách theo số, và lượt bị từ chối không kéo dài chờ", func(t *testing.T) {
		g := gate()
		g.Send("+84900000001", "a", false, t0)
		want(t, g.Send("+84900000001", "b", true, t0.Add(30*time.Second)), Wait, "gửi lại quá sớm, đổi IP không giúp")
		want(t, g.Send("+84900000001", "a", false, t0.Add(time.Minute)), Send, "đủ Cooldown kể từ lượt ĐÃ GỬI")
	})
	t.Run("IP gửi nhiều thì thử thách, sau 1 giờ thì thôi", func(t *testing.T) {
		g := gate()
		g.Send("+84900000001", "a", false, t0)
		g.Send("+84900000002", "a", false, t0)
		want(t, g.Send("+84900000003", "a", false, t0), Challenge, "lượt thứ ba từ một IP")
		want(t, g.Send("+84900000003", "c", false, t0), Send, "IP khác; lượt bị thử thách không tính cho số này")
		want(t, g.Send("+84900000004", "a", true, t0), Send, "đã giải thử thách")
		want(t, g.Send("+84900000005", "a", false, t0.Add(time.Hour)), Block, "trần ngày đã đủ 4")
	})
	t.Run("trần ngày chặn cả khi đã giải thử thách, rồi mở lại", func(t *testing.T) {
		g := gate()
		for i, p := range []string{"+84901", "+84902", "+84903", "+84904"} {
			want(t, g.Send(p, string(rune('a'+i)), false, t0), Send, "trong trần")
		}
		want(t, g.Send("+84905", "z", true, t0.Add(2*time.Hour)), Block, "tin thứ 5 trong ngày")
		want(t, g.Send("+84905", "z", false, t0.Add(24*time.Hour)), Send, "đã qua 24 giờ")
	})
	t.Run("cửa sổ IP trượt", func(t *testing.T) {
		g := gate()
		g.Send("+84901", "a", false, t0)
		g.Send("+84902", "a", false, t0)
		want(t, g.Send("+84903", "a", false, t0.Add(time.Hour)), Send, "hai lượt cũ đã đủ 1 giờ")
	})
}
