package exercise

import (
	"errors"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time          { return c.t }
func (c *clock) advance(d time.Duration) { c.t = c.t.Add(d) }

type link struct {
	v     *Voter
	down  bool
	delay time.Duration
	c     *clock
}

func (l *link) Grant(id string, term uint64) bool {
	if l.down {
		return false
	}
	ok := l.v.Grant(id, term)
	l.c.advance(l.delay) // câu trả lời tới chậm
	return ok
}

const (
	ttl    = 10 * time.Second
	margin = 2 * time.Second
)

func cluster(c *clock) []*link {
	var ls []*link
	for range 3 {
		ls = append(ls, &link{v: NewVoter(c.now, ttl, margin), c: c})
	}
	return ls
}

func gs(ls []*link) []Granter { return []Granter{ls[0], ls[1], ls[2]} }

func TestLease(t *testing.T) {
	t.Run("leader có lease thì ghi được", func(t *testing.T) {
		c := &clock{}
		a, s := NewLeader("A", c.now, ttl), &Store{}
		if !a.Acquire(1, gs(cluster(c)), s) {
			t.Fatal("Cả 3 voter rảnh, A phải xin được lease")
		}
		if err := a.Write(s, "đặt sân 3"); err != nil {
			t.Fatalf("Muốn ghi được, nhận %v", err)
		}
	})
	t.Run("chưa xin được lease thì không ghi", func(t *testing.T) {
		c := &clock{}
		ls := cluster(c)
		ls[1].down, ls[2].down = true, true
		a, s := NewLeader("A", c.now, ttl), &Store{}
		if a.Acquire(1, gs(ls), s) {
			t.Fatal("Chỉ 1/3 voter trả lời, chưa quá bán")
		}
		if err := a.Write(s, "x"); !errors.Is(err, ErrNoLease) {
			t.Errorf("Muốn ErrNoLease, nhận %v", err)
		}
	})
	t.Run("người khác chỉ được cấp sau hạn cộng margin", func(t *testing.T) {
		c := &clock{}
		ls := cluster(c)
		a, b, s := NewLeader("A", c.now, ttl), NewLeader("B", c.now, ttl), &Store{}
		a.Acquire(1, gs(ls), s)
		c.advance(11 * time.Second)
		if err := a.Write(s, "muộn"); !errors.Is(err, ErrNoLease) {
			t.Errorf("Sau 11s lease 10s đã hết, muốn ErrNoLease, nhận %v", err)
		}
		if b.Acquire(2, gs(ls), s) {
			t.Fatal("Mới 11s, chưa qua 10s + 2s margin, voter không được cấp cho B")
		}
		c.advance(time.Second)
		if !b.Acquire(2, gs(ls), s) {
			t.Fatal("Đã qua 12s, B phải xin được")
		}
	})
	t.Run("người đang giữ gia hạn được, người khác cùng term thì không", func(t *testing.T) {
		c := &clock{}
		ls := cluster(c)
		a, b, s := NewLeader("A", c.now, ttl), NewLeader("B", c.now, ttl), &Store{}
		a.Acquire(1, gs(ls), s)
		c.advance(6 * time.Second)
		if !a.Acquire(1, gs(ls), s) {
			t.Fatal("A gia hạn cùng term phải được")
		}
		c.advance(8 * time.Second)
		if err := a.Write(s, "vẫn còn"); err != nil {
			t.Errorf("Đã gia hạn ở giây 6, ở giây 14 vẫn còn lease, nhận %v", err)
		}
		c.advance(time.Hour)
		if b.Acquire(1, gs(ls), s) {
			t.Error("Term 1 đã thuộc về A, không được cấp lại cho B")
		}
	})
	t.Run("trả lời chậm không kéo dài lease", func(t *testing.T) {
		c := &clock{}
		ls := cluster(c)
		for _, l := range ls {
			l.delay = 4 * time.Second
		}
		a, s := NewLeader("A", c.now, ttl), &Store{}
		a.Acquire(1, gs(ls), s)
		if err := a.Write(s, "x"); !errors.Is(err, ErrNoLease) {
			t.Errorf("Xin mất 12s cho lease 10s: lease tính từ lúc bắt đầu xin nên đã hết, nhận %v", err)
		}
	})
	t.Run("lệnh ghi muộn của term cũ bị store từ chối", func(t *testing.T) {
		c := &clock{}
		ls := cluster(c)
		a, b, s := NewLeader("A", c.now, ttl), NewLeader("B", c.now, ttl), &Store{}
		a.Acquire(1, gs(ls), s)
		c.advance(13 * time.Second)
		b.Acquire(2, gs(ls), s)
		// lệnh ghi của A đã rời A trước khi nó bị treo, giờ mới tới nơi
		if err := s.Write(1, "đơn cũ"); !errors.Is(err, ErrStale) {
			t.Errorf("B đã nhậm chức term 2 và dựng hàng rào, muốn ErrStale, nhận %v", err)
		}
		if err := b.Write(s, "đơn mới"); err != nil {
			t.Errorf("B phải ghi được, nhận %v", err)
		}
		if len(s.Log) != 1 {
			t.Errorf("Store muốn chỉ có đơn mới, đang có %v", s.Log)
		}
	})
}
