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

func Failover(c Cluster, lastPrimary, maxLoss uint64) (string, error) {
	if err := c.Fence(); err != nil {
		return "", err
	}
	var best Replica
	found := false
	for _, r := range c.Replicas() {
		if !r.Reachable {
			continue
		}
		if !found || r.Received > best.Received ||
			(r.Received == best.Received && r.Replayed > best.Replayed) {
			best, found = r, true
		}
	}
	if !found {
		return "", ErrNoCandidate
	}
	if lastPrimary > best.Received && lastPrimary-best.Received > maxLoss {
		return best.Name, ErrNeedHuman
	}
	if err := c.WaitReplay(best.Name, best.Received); err != nil {
		return "", err
	}
	if err := c.Promote(best.Name); err != nil {
		return "", err
	}
	if err := c.Repoint(best.Name); err != nil {
		return "", err
	}
	return best.Name, nil
}
