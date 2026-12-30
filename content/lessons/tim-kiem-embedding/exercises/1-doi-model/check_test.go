package exercise

import (
	"slices"
	"strings"
	"sync"
	"testing"
	"time"
)

var topics = []string{"mưa", "giá", "xe"}

// model đếm từ khóa. shift đổi chỗ các chiều, nên hai model có hệ tọa độ khác nhau.
type model struct {
	shift int
	mu    sync.Mutex
	hooks map[string]func() // chạy một lần khi embed đúng chuỗi này
}

func (m *model) Embed(text string) []float64 {
	m.mu.Lock()
	h := m.hooks[text]
	delete(m.hooks, text)
	m.mu.Unlock()
	if h != nil {
		h()
	}
	v := make([]float64, 3)
	for i, w := range topics {
		v[(i+m.shift)%3] = float64(strings.Count(text, w))
	}
	return v
}

// during chạy f như một request khác, trong lúc Reindex đang chờ model.
func during(t *testing.T, what string, f func()) func() {
	return func() {
		done := make(chan struct{})
		go func() { f(); close(done) }()
		select {
		case <-done:
		case <-time.After(200 * time.Millisecond):
			t.Errorf("%s bị chặn trong lúc Reindex gọi Embed: đừng giữ khóa khi gọi model", what)
		}
	}
}

func seed() (*Service, *model) {
	a := &model{}
	s := NewService(a)
	s.Upsert(Doc{ID: "mai-che", Text: "sân có mái che, mưa vẫn chơi"})
	s.Upsert(Doc{ID: "bang-gia", Text: "bảng giá giờ cao điểm"})
	s.Upsert(Doc{ID: "gui-xe", Text: "chỗ gửi xe miễn phí"})
	return s, a
}

func first(s *Service, q string, venue int) string {
	r := s.Search(q, venue, 1)
	if len(r) == 0 {
		return ""
	}
	return r[0]
}

func TestSearch(t *testing.T) {
	t.Run("xếp hạng theo cosine", func(t *testing.T) {
		s, _ := seed()
		s.Upsert(Doc{ID: "dai", Text: "mưa mưa mưa giá giá giá"})
		got := s.Search("mưa", 0, 2)
		if !slices.Equal(got, []string{"mai-che", "dai"}) {
			t.Errorf("Hỏi \"mưa\": muốn [mai-che dai], nhận %v. Tài liệu dài không được thắng chỉ vì vector lớn.", got)
		}
	})
	t.Run("lọc quyền trước khi lấy k", func(t *testing.T) {
		s, _ := seed()
		s.Upsert(Doc{ID: "noi-bo", Text: "giá", VenueID: 5})
		s.Upsert(Doc{ID: "noi-bo-2", Text: "giá", VenueID: 5})
		if got := first(s, "giá", 9); got != "bang-gia" {
			t.Errorf("Khách của sân 9 hỏi giá với k=1: muốn bang-gia, nhận %q", got)
		}
		// Ba tài liệu cùng điểm, nên lấy k=3 để kết quả không phụ thuộc thứ tự duyệt map.
		if got := s.Search("giá", 5, 3); !slices.Contains(got, "noi-bo") || !slices.Contains(got, "noi-bo-2") {
			t.Errorf("Người của sân 5 hỏi giá với k=3: phải thấy cả noi-bo và noi-bo-2, nhận %v", got)
		}
	})
	t.Run("đang dựng index mới vẫn tìm bằng model cũ", func(t *testing.T) {
		s, _ := seed()
		b := &model{shift: 1}
		var got string
		b.hooks = map[string]func(){"chỗ gửi xe miễn phí": during(t, "Search", func() { got = first(s, "mưa", 0) })}
		s.Reindex(b)
		if got != "mai-che" {
			t.Errorf("Trong lúc Reindex, hỏi \"mưa\": muốn mai-che, nhận %q", got)
		}
		if got := first(s, "mưa", 0); got != "mai-che" {
			t.Errorf("Reindex xong nhưng chưa Switch: muốn mai-che, nhận %q. Đừng trộn vector của hai model.", got)
		}
		s.Switch()
		for q, want := range map[string]string{"mưa": "mai-che", "giá": "bang-gia", "xe": "gui-xe"} {
			if got := first(s, q, 0); got != want {
				t.Errorf("Sau Switch, hỏi %q: muốn %s, nhận %q. Câu hỏi phải dùng model của index đang phục vụ.", q, want, got)
			}
		}
	})
	t.Run("sửa tài liệu đúng lúc backfill", func(t *testing.T) {
		s, _ := seed()
		b := &model{shift: 1}
		b.hooks = map[string]func(){"chỗ gửi xe miễn phí": during(t, "Upsert", func() {
			s.Upsert(Doc{ID: "gui-xe", Text: "bảng giá mới"})
		})}
		s.Reindex(b)
		s.Switch()
		if got := s.Search("giá", 0, 2); !slices.Contains(got, "gui-xe") {
			t.Errorf("Bản sửa bị backfill đè bằng bản cũ: hỏi giá muốn thấy gui-xe, nhận %v", got)
		}
	})
	t.Run("xóa tài liệu đúng lúc backfill", func(t *testing.T) {
		s, _ := seed()
		b := &model{shift: 1}
		b.hooks = map[string]func(){"chỗ gửi xe miễn phí": during(t, "Delete", func() { s.Delete("gui-xe") })}
		s.Reindex(b)
		s.Switch()
		if got := s.Search("xe", 0, 10); len(got) != 2 || slices.Contains(got, "gui-xe") {
			t.Errorf("Tài liệu đã xóa không được sống lại, muốn 2 tài liệu còn lại, nhận %v", got)
		}
	})
	t.Run("quay lại index cũ vẫn đúng dữ liệu", func(t *testing.T) {
		s, _ := seed()
		s.Reindex(&model{shift: 1})
		s.Switch()
		s.Delete("gui-xe")
		s.Upsert(Doc{ID: "moi", Text: "xe"})
		s.Rollback()
		got := s.Search("xe", 0, 10)
		if len(got) != 3 || got[0] != "moi" || slices.Contains(got, "gui-xe") {
			t.Errorf("Sau Rollback: muốn moi đứng đầu, 3 tài liệu, không có gui-xe. Nhận %v", got)
		}
	})
}
