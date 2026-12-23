package exercise

import (
	"errors"
	"slices"
	"testing"
	"time"
)

// Một mốc cố định trong quá khứ, để đồng hồ thật cho kết quả khác hẳn.
var now = time.Date(2001, 5, 4, 12, 0, 0, 0, time.UTC)

type fakeRepo struct {
	list    []Request
	listErr error
	fail    map[string]error
	taken   map[string]bool
	expired []string
}

func (r *fakeRepo) Pending() ([]Request, error) { return r.list, r.listErr }

func (r *fakeRepo) Expire(id string) (bool, error) {
	if err := r.fail[id]; err != nil {
		return false, err
	}
	if r.taken[id] {
		return false, nil
	}
	r.expired = append(r.expired, id)
	return true, nil
}

type fakeNotifier struct {
	sent []string
	err  error
}

func (f *fakeNotifier) Notify(id string) error {
	f.sent = append(f.sent, id)
	return f.err
}

func at(id string, d time.Duration) Request { return Request{ID: id, Deadline: now.Add(d)} }

func job(r *fakeRepo, n *fakeNotifier) Job {
	return Job{Now: func() time.Time { return now }, Repo: r, Notifier: n}
}

func TestExpire(t *testing.T) {
	t.Run("chỉ đơn quá hạn theo đồng hồ được tiêm", func(t *testing.T) {
		r := &fakeRepo{list: []Request{at("cũ", -time.Minute), at("đúng-hạn", 0), at("còn-hạn", time.Hour)}}
		n := &fakeNotifier{}
		count, err := job(r, n).Run()
		if err != nil || count != 1 || !slices.Equal(r.expired, []string{"cũ"}) || !slices.Equal(n.sent, []string{"cũ"}) {
			t.Errorf("Muốn chỉ đơn cũ hết hạn, nhận count=%d expired=%v sent=%v lỗi=%v", count, r.expired, n.sent, err)
		}
	})
	t.Run("đồng hồ được hỏi đúng một lần", func(t *testing.T) {
		calls := 0
		j := job(&fakeRepo{list: []Request{at("a", -time.Hour), at("b", -time.Hour)}}, &fakeNotifier{})
		j.Now = func() time.Time { calls++; return now }
		j.Run()
		if calls != 1 {
			t.Errorf("Muốn gọi j.Now đúng 1 lần, nhận %d lần. Hỏi nhiều lần thì các đơn bị xét theo các mốc khác nhau", calls)
		}
	})
	t.Run("đơn người khác đã xử lý thì không báo lại", func(t *testing.T) {
		r := &fakeRepo{list: []Request{at("a", -time.Hour), at("b", -time.Hour)}, taken: map[string]bool{"a": true}}
		n := &fakeNotifier{}
		count, _ := job(r, n).Run()
		if count != 1 || !slices.Equal(n.sent, []string{"b"}) {
			t.Errorf("Muốn count=1 và chỉ báo b, nhận count=%d sent=%v", count, n.sent)
		}
	})
	t.Run("một đơn lỗi không chặn đơn sau và không báo tin", func(t *testing.T) {
		down := errors.New("khóa bị giữ")
		r := &fakeRepo{list: []Request{at("a", -time.Hour), at("b", -time.Hour)}, fail: map[string]error{"a": down}}
		n := &fakeNotifier{}
		count, err := job(r, n).Run()
		if count != 1 || !slices.Equal(n.sent, []string{"b"}) {
			t.Errorf("Muốn chỉ b hết hạn và được báo, nhận count=%d sent=%v", count, n.sent)
		}
		if !errors.Is(err, down) {
			t.Errorf("Lỗi của đơn a phải được trả ra, nhận %v", err)
		}
	})
	t.Run("lỗi báo tin không làm giảm số đếm", func(t *testing.T) {
		r := &fakeRepo{list: []Request{at("a", -time.Hour)}}
		count, _ := job(r, &fakeNotifier{err: errors.New("SMS lỗi")}).Run()
		if count != 1 {
			t.Errorf("Đơn đã hết hạn trong repo thì count = 1, nhận %d", count)
		}
	})
	t.Run("repo lỗi thì trả lỗi", func(t *testing.T) {
		down := errors.New("database chết")
		count, err := job(&fakeRepo{listErr: down}, &fakeNotifier{}).Run()
		if count != 0 || !errors.Is(err, down) {
			t.Errorf("Muốn 0 và lỗi database, nhận %d, %v", count, err)
		}
	})
}
