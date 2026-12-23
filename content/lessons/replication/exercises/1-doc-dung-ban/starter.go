package exercise

type Node struct {
	Name    string
	LSN     uint64 // đã áp dụng tới đâu
	Healthy bool
}

type Session struct {
	// TODO: phiên cần nhớ gì?
}

// Wrote được gọi sau khi phiên này ghi xong, lsn là vị trí primary trả về.
func (s *Session) Wrote(lsn uint64) {
}

// Pick chọn nơi đọc cho một trang thường.
func (s *Session) Pick(primary *Node, replicas []*Node) *Node {
	if len(replicas) > 0 {
		return replicas[0]
	}
	return primary
}

// PickStrict chọn nơi đọc cho kiểm tra quyền.
func (s *Session) PickStrict(primary *Node) *Node {
	return primary
}
