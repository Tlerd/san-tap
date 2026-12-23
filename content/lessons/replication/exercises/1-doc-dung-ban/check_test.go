package exercise

import "testing"

func node(name string, lsn uint64) *Node { return &Node{Name: name, LSN: lsn, Healthy: true} }

func name(n *Node) string {
	if n == nil {
		return "nil"
	}
	return n.Name
}

func want(t *testing.T, got *Node, wantName, why string) {
	t.Helper()
	if name(got) != wantName {
		t.Errorf("Muốn đọc %s, nhận %s. %s", wantName, name(got), why)
	}
}

func TestRouter(t *testing.T) {
	t.Run("vừa ghi thì bỏ qua replica chưa kịp", func(t *testing.T) {
		s := &Session{}
		s.Wrote(10)
		p := node("primary", 12)
		want(t, s.Pick(p, []*Node{node("A", 9), node("B", 10)}), "B", "A mới tới 9, chưa có điều phiên này ghi ở 10. B đã tới đúng 10 là đủ.")
	})
	t.Run("không replica nào đủ mới thì về primary", func(t *testing.T) {
		s := &Session{}
		s.Wrote(10)
		want(t, s.Pick(node("primary", 10), []*Node{node("A", 3), node("B", 9)}), "primary", "Cả hai replica đều chưa tới 10.")
	})
	t.Run("đã đọc bản mới thì không lùi về bản cũ", func(t *testing.T) {
		s := &Session{}
		p := node("primary", 20)
		want(t, s.Pick(p, []*Node{node("A", 8)}), "A", "Phiên mới, replica nào cũng được.")
		want(t, s.Pick(p, []*Node{node("B", 5), node("C", 9)}), "C", "Phiên đã thấy tới 8 ở lần trước. Đọc B (5) là lùi thời gian, dù phiên chưa ghi gì.")
	})
	t.Run("đọc từ primary cũng nâng mốc", func(t *testing.T) {
		s := &Session{}
		p := node("primary", 30)
		s.PickStrict(p)
		want(t, s.Pick(p, []*Node{node("A", 25)}), "primary", "Phiên vừa thấy dữ liệu tới 30 trên primary.")
	})
	t.Run("câu trả lời ghi đến muộn không kéo mốc xuống", func(t *testing.T) {
		s := &Session{}
		s.Wrote(10)
		s.Wrote(4)
		want(t, s.Pick(node("primary", 10), []*Node{node("A", 6)}), "primary", "Mốc phải giữ ở 10. Một số LSN nhỏ hơn đến sau không được thay nó.")
	})
	t.Run("replica không khỏe bị bỏ qua", func(t *testing.T) {
		s := &Session{}
		bad := node("A", 99)
		bad.Healthy = false
		want(t, s.Pick(node("primary", 99), []*Node{bad, node("B", 50)}), "B", "A đang hỏng.")
	})
	t.Run("kiểm tra quyền không bao giờ dùng replica", func(t *testing.T) {
		s := &Session{}
		p := node("primary", 7)
		want(t, s.PickStrict(p), "primary", "Thu hồi quyền phải thấy ngay, kể cả khi phiên này chưa ghi gì.")
		p.Healthy = false
		want(t, s.PickStrict(p), "nil", "Primary hỏng thì từ chối (fail closed), đừng đoán.")
	})
	t.Run("cả primary hỏng và replica chậm thì trả nil", func(t *testing.T) {
		s := &Session{}
		s.Wrote(10)
		p := node("primary", 10)
		p.Healthy = false
		want(t, s.Pick(p, []*Node{node("A", 9)}), "nil", "Trả dữ liệu cũ ở đây là phá read-your-writes.")
	})
}
