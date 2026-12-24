package exercise

import "errors"

var (
	ErrNoCandidate = errors.New("không hỏi được replica nào")
	ErrNeedHuman   = errors.New("mất quá nhiều dữ liệu, cần người quyết")
)

type Replica struct {
	Name               string
	Reachable          bool
	Received, Replayed uint64  // vị trí WAL tính bằng byte
	LagSeconds         float64 // số đo cuối trước khi primary chết
}

type Cluster interface {
	Fence() error        // tắt primary cũ
	Replicas() []Replica // theo thứ tự viết trong file cấu hình
	WaitReplay(name string, lsn uint64) error
	Promote(name string) error
	Repoint(name string) error // trỏ app sang primary mới
}

// Bản hiện tại: lấy máy sống đầu tiên trong cấu hình, chặn máy cũ sau cùng.
func Failover(c Cluster, lastPrimary, maxLoss uint64) (string, error) {
	for _, r := range c.Replicas() {
		if r.Reachable {
			c.Promote(r.Name)
			c.Repoint(r.Name)
			c.Fence()
			return r.Name, nil
		}
	}
	return "", ErrNoCandidate
}
