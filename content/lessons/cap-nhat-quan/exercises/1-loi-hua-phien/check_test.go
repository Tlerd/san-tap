package exercise

import "testing"

func n(name string, v uint64) Node { return Node{name, v, true} }

func want(t *testing.T, got string, ok bool, name, msg string) {
	t.Helper()
	if got != name || ok != (name != "") {
		t.Errorf("%s. Muốn %q, nhận %q, %v", msg, name, got, ok)
	}
}

func TestSession(t *testing.T) {
	t.Run("phiên chưa ghi gì thì đọc replica", func(t *testing.T) {
		var s Session
		got, ok := s.Read([]Node{n("r1", 3)}, n("p", 9))
		want(t, got, ok, "r1", "Không có ràng buộc thì không dồn tải về primary")
	})

	t.Run("thấy thứ mình vừa ghi", func(t *testing.T) {
		var s Session
		s.Wrote(5)
		got, ok := s.Read([]Node{n("r1", 4), n("r2", 5)}, n("p", 5))
		want(t, got, ok, "r2", "r1 chưa có version 5")
		got, ok = s.Read([]Node{n("r1", 4)}, n("p", 5))
		want(t, got, ok, "p", "Không replica nào đủ mới thì đọc primary")
	})

	t.Run("đã đọc bản mới thì không lùi lại", func(t *testing.T) {
		var s Session
		s.Read([]Node{n("r1", 8)}, n("p", 9))
		got, ok := s.Read([]Node{n("r2", 6), n("r1", 8)}, n("p", 9))
		want(t, got, ok, "r1", "Phiên đã thấy version 8, r2 ở version 6 là lùi về quá khứ")
	})

	t.Run("thà báo lỗi còn hơn trả bản cũ", func(t *testing.T) {
		var s Session
		s.Wrote(10)
		s.Wrote(7)
		got, ok := s.Read([]Node{n("r1", 9)}, Node{"p", 10, false})
		want(t, got, ok, "", "Primary chết, replica thiếu version 10 (ghi version 7 sau đó không được hạ sàn)")
	})
}
