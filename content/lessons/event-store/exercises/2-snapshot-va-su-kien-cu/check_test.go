package exercise

import (
	"slices"
	"testing"
)

// stream: hai sự kiện cũ (nghìn đồng) rồi ba sự kiện mới (đồng).
var history = []Event{
	{1, "ToppedUp", 1, 500},
	{2, "Spent", 1, 200},
	{3, "ToppedUp", 2, 100_000},
	{4, "Spent", 2, 50_000},
	{5, "Corrected", 2, -20_000},
}

func run(snaps []Snapshot, code int) (State, []int) {
	stored := slices.Clone(history)
	var asked []int
	s := Load(snaps, func(v int) []Event {
		asked = append(asked, v)
		return stored[v:]
	}, code)
	if !slices.Equal(stored, history) {
		return State{Balance: -1}, asked // đã sửa sự kiện lưu trữ
	}
	return s, asked
}

func check(t *testing.T, got State, asked []int, from int, why string) {
	t.Helper()
	if got.Balance == -1 {
		t.Fatalf("Bạn đã sửa sự kiện đã lưu. Upcast phải làm trên bản sao")
	}
	want := State{Balance: 330_000, Version: 5}
	if got != want {
		t.Errorf("%s\n  muốn %+v, nhận %+v", why, want, got)
	}
	if !slices.Equal(asked, []int{from}) {
		t.Errorf("Muốn gọi eventsAfter(%d) đúng một lần, nhận các lần gọi %v", from, asked)
	}
}

func TestLoad(t *testing.T) {
	t.Run("không có snapshot: đọc từ đầu, đổi đơn vị cho sự kiện cũ", func(t *testing.T) {
		s, asked := run(nil, 2)
		check(t, s, asked, 0, "500 nghìn - 200 nghìn + 100000 - 50000 - 20000 = 330000.")
	})
	t.Run("dùng snapshot mới nhất, dù danh sách không theo thứ tự", func(t *testing.T) {
		s, asked := run([]Snapshot{{2, State{350_000, 4}}, {2, State{300_000, 2}}}, 2)
		check(t, s, asked, 4, "Snapshot ở version 4 gần nhất, chỉ còn đính chính -20000.")
	})
	t.Run("bỏ snapshot do code cũ tạo ra", func(t *testing.T) {
		s, asked := run([]Snapshot{{1, State{300, 4}}}, 2)
		check(t, s, asked, 0, "Snapshot của code version 1 tính sai đơn vị, phải dựng lại từ đầu.")
	})
	t.Run("snapshot cũ mới hơn không được thắng snapshot đúng code", func(t *testing.T) {
		s, asked := run([]Snapshot{{2, State{300_000, 2}}, {1, State{300, 4}}}, 2)
		check(t, s, asked, 2, "Chỉ so version giữa các snapshot cùng code version.")
	})
	t.Run("snapshot ở cuối stream vẫn giữ đúng version", func(t *testing.T) {
		s, asked := run([]Snapshot{{2, State{330_000, 5}}}, 2)
		check(t, s, asked, 5, "Không còn đuôi: version vẫn là 5.")
	})
}
