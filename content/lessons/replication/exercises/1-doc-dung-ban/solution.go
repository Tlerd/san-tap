package exercise

type Node struct {
	Name    string
	LSN     uint64 // đã áp dụng tới đâu
	Healthy bool
}

type Session struct {
	seen uint64 // LSN xa nhất đã ghi hoặc đã đọc
}

// Wrote được gọi sau khi phiên này ghi xong, lsn là vị trí primary trả về.
func (s *Session) Wrote(lsn uint64) {
	s.seen = max(s.seen, lsn)
}

// Pick chọn nơi đọc cho một trang thường.
func (s *Session) Pick(primary *Node, replicas []*Node) *Node {
	for _, r := range replicas {
		if r.Healthy && r.LSN >= s.seen {
			s.seen = r.LSN
			return r
		}
	}
	return s.PickStrict(primary)
}

// PickStrict chọn nơi đọc cho kiểm tra quyền.
func (s *Session) PickStrict(primary *Node) *Node {
	if !primary.Healthy {
		return nil
	}
	s.seen = max(s.seen, primary.LSN)
	return primary
}
