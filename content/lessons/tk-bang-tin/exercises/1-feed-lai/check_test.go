package exercise

import (
	"slices"
	"testing"
)

func want(t *testing.T, s *Service, user, before, limit int, ids ...int) {
	t.Helper()
	if got := s.Page(user, before, limit); !slices.Equal(got, ids) {
		t.Errorf("Page(%d, %d, %d) = %v, muốn %v", user, before, limit, got, ids)
	}
}

// Người 1 theo dõi 10 (nhỏ) và 20 (lớn). BigAt = 3.
func setup() *Service {
	s := New(3)
	s.Follow(1, 10)
	for _, u := range []int{1, 2, 3} {
		s.Follow(u, 20)
	}
	return s
}

func TestFeed(t *testing.T) {
	t.Run("trộn hai nguồn, mới nhất trước", func(t *testing.T) {
		s := setup()
		s.Publish(10, 1)
		s.Publish(20, 2)
		s.Publish(10, 3)
		want(t, s, 1, 0, 10, 3, 2, 1)
		if slices.Contains(s.inbox[1], 2) {
			t.Error("Bài của tài khoản lớn không được ghi sẵn vào inbox người theo dõi")
		}
		want(t, s, 20, 0, 10, 2)
	})
	t.Run("phân trang theo before", func(t *testing.T) {
		s := setup()
		for id := 1; id <= 5; id++ {
			s.Publish([]int{10, 20}[id%2], id)
		}
		want(t, s, 1, 0, 2, 5, 4)
		want(t, s, 1, 4, 2, 3, 2)
		want(t, s, 1, 2, 2, 1)
	})
	t.Run("tài khoản đổi nhóm không sót, không trùng", func(t *testing.T) {
		s := setup()
		s.Publish(20, 1) // lúc lớn
		s.Unfollow(2, 20)
		s.Unfollow(3, 20)
		s.Publish(20, 2) // lúc nhỏ
		want(t, s, 1, 0, 10, 2, 1)
		s.Follow(2, 20)
		s.Follow(3, 20)
		s.Publish(20, 3) // lớn lại
		want(t, s, 1, 0, 10, 3, 2, 1)
	})
	t.Run("xóa và bỏ theo dõi có hiệu lực ngay, trang vẫn đủ", func(t *testing.T) {
		s := setup()
		for id := 1; id <= 4; id++ {
			s.Publish(10, id)
		}
		s.Publish(20, 5)
		s.Delete(4)
		want(t, s, 1, 0, 3, 5, 3, 2)
		s.Unfollow(1, 10)
		want(t, s, 1, 0, 3, 5)
	})
}
