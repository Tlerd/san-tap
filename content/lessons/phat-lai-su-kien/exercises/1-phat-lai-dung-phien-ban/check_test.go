package exercise

import "testing"

const (
	v1     = `{"id":"e1","day":"03-01","amount":200000}`
	v1tag  = `{"id":"e2","schemaVersion":1,"day":"03-01","amount":200000}`
	v2     = `{"id":"e3","schemaVersion":2,"day":"03-01","amount":200}`
	future = `{"id":"e4","schemaVersion":3,"day":"03-01","amount":200}`
)

func TestReplay(t *testing.T) {
	t.Run("ba kiểu cũ và mới ra cùng số đồng", func(t *testing.T) {
		for _, raw := range []string{v1, v1tag, v2} {
			e, err := Upcast([]byte(raw))
			if err != nil || e.AmountVND != 200000 {
				t.Errorf("Upcast(%s): muốn 200000 đồng, nhận %d (lỗi %v). Rẽ theo schemaVersion.", raw, e.AmountVND, err)
			}
		}
	})

	t.Run("phiên bản lạ và dữ liệu hỏng là lỗi", func(t *testing.T) {
		for _, raw := range []string{future, `{`, `{"day":"03-01","amount":1}`} {
			s := NewState()
			if err := Apply(s, []byte(raw), true, func(string) {}); err == nil || len(s.Total) != 0 || len(s.Seen) != 0 {
				t.Errorf("Apply(%s): muốn lỗi và state không đổi, nhận lỗi %v, Total %v, Seen %v", raw, err, s.Total, s.Seen)
			}
		}
	})

	t.Run("tin giao lại chỉ tính một lần", func(t *testing.T) {
		s := NewState()
		sent := 0
		for range 3 {
			if err := Apply(s, []byte(v2), false, func(string) { sent++ }); err != nil {
				t.Fatal(err)
			}
		}
		if s.Total["03-01"] != 200000 || sent != 1 {
			t.Errorf("Giao 3 lần: muốn 200000 đồng và 1 thư, nhận %d và %d thư", s.Total["03-01"], sent)
		}
	})

	t.Run("phát lại không gửi thư nào", func(t *testing.T) {
		s := NewState()
		sent := 0
		for _, raw := range []string{v1, v1tag, v2} {
			if err := Apply(s, []byte(raw), true, func(string) { sent++ }); err != nil {
				t.Fatal(err)
			}
		}
		if sent != 0 || s.Total["03-01"] != 600000 {
			t.Errorf("Phát lại 3 sự kiện: muốn 600000 đồng và 0 thư, nhận %d và %d thư", s.Total["03-01"], sent)
		}
	})
}
