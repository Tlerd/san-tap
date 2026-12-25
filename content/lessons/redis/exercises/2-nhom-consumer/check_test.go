package exercise

import (
	"slices"
	"testing"
	"time"
)

type clock struct{ t time.Time }

func (c *clock) now() time.Time { return c.t }

func setup(n int) (*Stream, *clock) {
	c := &clock{time.Unix(1000, 0)}
	s := NewStream(c.now)
	for range n {
		s.Add("nhắc lịch")
	}
	return s, c
}

func ids(es []Entry) []int {
	var out []int
	for _, e := range es {
		out = append(out, e.ID)
	}
	return out
}

func TestStream(t *testing.T) {
	t.Run("hai consumer nhận hai phần khác nhau", func(t *testing.T) {
		s, _ := setup(3)
		a, b, c := ids(s.Read("a", 2)), ids(s.Read("b", 2)), ids(s.Read("a", 2))
		if !slices.Equal(a, []int{1, 2}) || !slices.Equal(b, []int{3}) || len(c) != 0 {
			t.Errorf("Muốn a=[1 2], b=[3], hết thì rỗng; nhận %v %v %v", a, b, c)
		}
	})

	t.Run("tin đã đọc mà chưa Ack vẫn nằm trong pending", func(t *testing.T) {
		s, _ := setup(2)
		s.Read("a", 2)
		want := []Pending{{1, "a", 1}, {2, "a", 1}}
		if got := s.Pending(); !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v", want, got)
		}
	})

	t.Run("Ack bỏ khỏi pending đúng một lần", func(t *testing.T) {
		s, c := setup(2)
		s.Read("a", 2)
		if !s.Ack(1) || s.Ack(1) || s.Ack(99) {
			t.Error("Ack id đang pending trả true một lần, id khác trả false")
		}
		c.t = c.t.Add(time.Hour)
		if got := ids(s.Claim("b", time.Minute, 10)); !slices.Equal(got, []int{2}) {
			t.Errorf("Tin đã Ack không được phát lại: muốn [2], nhận %v", got)
		}
	})

	t.Run("chưa đủ idle thì không cướp việc đang làm", func(t *testing.T) {
		s, c := setup(1)
		s.Read("a", 1)
		c.t = c.t.Add(59 * time.Second)
		if got := s.Claim("b", time.Minute, 10); len(got) != 0 {
			t.Errorf("Mới 59 giây mà đã chuyển tin %v sang b", ids(got))
		}
		c.t = c.t.Add(time.Second)
		if got := ids(s.Claim("b", time.Minute, 10)); !slices.Equal(got, []int{1}) {
			t.Errorf("Đủ 60 giây muốn [1], nhận %v", got)
		}
	})

	t.Run("Claim tăng số lần giao và tính giờ lại", func(t *testing.T) {
		s, c := setup(3)
		s.Read("a", 3)
		c.t = c.t.Add(2 * time.Minute)
		if got := ids(s.Claim("b", time.Minute, 2)); !slices.Equal(got, []int{1, 2}) {
			t.Fatalf("n=2 muốn [1 2], nhận %v", got)
		}
		if got := ids(s.Claim("c", time.Minute, 10)); !slices.Equal(got, []int{3}) {
			t.Errorf("Tin vừa chuyển phải tính giờ lại, muốn [3], nhận %v", got)
		}
		want := []Pending{{1, "b", 2}, {2, "b", 2}, {3, "c", 2}}
		if got := s.Pending(); !slices.Equal(got, want) {
			t.Errorf("Muốn %v, nhận %v", want, got)
		}
	})
}
