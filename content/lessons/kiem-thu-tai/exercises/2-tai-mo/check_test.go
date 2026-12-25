package exercise

import (
	"errors"
	"slices"
	"sync/atomic"
	"testing"
	"testing/synctest"
	"time"
)

const ms = time.Millisecond

func slow(d time.Duration, err error) func() error {
	return func() error {
		time.Sleep(d)
		return err
	}
}

func TestRun(t *testing.T) {
	t.Run("gửi theo lịch, không chờ lượt trước", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			start := time.Now()
			r := Run(10, time.Second, 100, slow(500*ms, nil))
			if r.Sent != 10 || r.Dropped != 0 {
				t.Errorf("Muốn gửi 10, bỏ 0. Nhận gửi %d, bỏ %d", r.Sent, r.Dropped)
			}
			if d := time.Since(start); d != 1400*ms {
				t.Errorf("Lượt cuối ở 900ms và mất 500ms, muốn xong sau 1,4s, nhận %v. Đừng gọi do nối tiếp", d)
			}
			if !slices.Equal(r.Latencies, slices.Repeat([]time.Duration{500 * ms}, 10)) {
				t.Errorf("Muốn 10 độ trễ 500ms, nhận %v", r.Latencies)
			}
		})
	})

	t.Run("hết chỗ thì bỏ và đếm, không xếp hàng", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			var now, peak atomic.Int32
			r := Run(10, time.Second, 2, func() error {
				n := now.Add(1)
				for {
					old := peak.Load()
					if n <= old || peak.CompareAndSwap(old, n) {
						break
					}
				}
				time.Sleep(450 * ms)
				now.Add(-1)
				return nil
			})
			if peak.Load() > 2 {
				t.Errorf("Có lúc %d lượt cùng chạy, giới hạn là 2", peak.Load())
			}
			if r.Sent != 4 || r.Dropped != 6 {
				t.Errorf("Muốn gửi 4 và bỏ 6, nhận gửi %d, bỏ %d. Hết chỗ thì bỏ ngay, đừng chờ", r.Sent, r.Dropped)
			}
		})
	})

	t.Run("đếm lỗi và chờ mọi lượt xong", func(t *testing.T) {
		synctest.Test(t, func(t *testing.T) {
			var done atomic.Int32
			r := Run(5, time.Second, 10, func() error {
				time.Sleep(2 * time.Second)
				done.Add(1)
				return errors.New("503")
			})
			if done.Load() != 5 || r.Failed != 5 || len(r.Latencies) != 5 {
				t.Errorf("Muốn 5 lượt đã xong, 5 lỗi, 5 độ trễ. Nhận %d, %d, %d", done.Load(), r.Failed, len(r.Latencies))
			}
		})
	})
}
