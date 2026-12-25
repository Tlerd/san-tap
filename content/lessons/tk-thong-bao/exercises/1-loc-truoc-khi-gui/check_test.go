package exercise

import (
	"testing"
	"time"
)

var vn = time.FixedZone("VN", 7*3600)

// at trả thời điểm UTC ứng với giờ Việt Nam của ngày 31/01/2030.
func at(hour, minute int) time.Time { return time.Date(2030, 1, 31, hour, minute, 0, 0, vn).UTC() }

func TestDecide(t *testing.T) {
	morning := time.Date(2030, 2, 1, 7, 0, 0, 0, vn)
	yes := Prefs{Marketing: true, Zone: vn}
	no := Prefs{Zone: vn}
	cases := []struct {
		name   string
		m      Message
		prefs  Prefs
		now    time.Time
		action string
		when   time.Time
	}{
		{"ban ngày gửi ngay", Message{Key: "a", Kind: "transaction"}, no, at(9, 0), "send", time.Time{}},
		{"22 giờ đã là yên tĩnh, hoãn tới sáng tháng sau", Message{Key: "a", Kind: "transaction"}, no, at(22, 0), "delay", morning},
		{"rạng sáng hoãn tới 7 giờ cùng ngày", Message{Key: "a", Kind: "transaction"}, no, at(6, 59), "delay", time.Date(2030, 1, 31, 7, 0, 0, 0, vn)},
		{"7 giờ đúng thì gửi", Message{Key: "a", Kind: "marketing"}, yes, at(7, 0), "send", time.Time{}},
		{"OTP không chờ sáng", Message{Key: "a", Kind: "security"}, no, at(2, 0), "send", time.Time{}},
		{"quảng cáo ban đêm thì bỏ", Message{Key: "a", Kind: "marketing"}, yes, at(23, 0), "drop", time.Time{}},
		{"chưa đồng ý nhận quảng cáo", Message{Key: "a", Kind: "marketing"}, no, at(9, 0), "drop", time.Time{}},
		{"đã hết hạn", Message{Key: "a", Kind: "security", Expires: at(9, 0)}, no, at(9, 0), "drop", time.Time{}},
		{"hết hạn trước 7 giờ thì gửi luôn", Message{Key: "a", Kind: "transaction", Expires: at(23, 50)}, no, at(23, 0), "send", time.Time{}},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			action, when := new(Planner).Decide(c.m, c.prefs, c.now)
			if action != c.action || !when.Equal(c.when) {
				t.Errorf("Muốn %s %v, nhận %s %v. Nhớ đổi sang múi giờ người nhận", c.action, c.when, action, when)
			}
		})
	}

	t.Run("giao lại không gửi đôi", func(t *testing.T) {
		p := new(Planner)
		m := Message{Key: "booking-42", Kind: "transaction"}
		p.Decide(m, no, at(9, 0))
		if action, _ := p.Decide(m, no, at(9, 1)); action != "drop" {
			t.Errorf("Lần giao lại phải drop, nhận %s", action)
		}
	})

	t.Run("tin bị bỏ không chiếm khóa", func(t *testing.T) {
		p := new(Planner)
		m := Message{Key: "promo", Kind: "marketing"}
		p.Decide(m, yes, at(23, 0))
		if action, _ := p.Decide(m, yes, at(9, 0)); action != "send" {
			t.Errorf("Tin bị bỏ lúc đêm vẫn được gửi khi xếp lại ban ngày, nhận %s", action)
		}
	})
}
