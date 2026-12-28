package exercise

import (
	"errors"
	"hash/fnv"
	"slices"
	"testing"
)

var catalog = map[string]Table{
	"booking": {"venue", "venue_id"},
	"court":   {"venue", "venue_id"},
	"message": {"user", "user_id"},
}

func want(v string) int {
	h := fnv.New32a()
	h.Write([]byte(v))
	return int(h.Sum32() % 8)
}

func fails(t *testing.T, q Query, target error) {
	t.Helper()
	got, err := Plan(q, catalog, 8)
	if !errors.Is(err, target) {
		t.Errorf("Query %+v: muốn lỗi %q, nhận shard %v, lỗi %v", q, target, got, err)
	}
}

func TestPlan(t *testing.T) {
	t.Run("có shard key thì đúng một shard, không bị cột id đánh lạc", func(t *testing.T) {
		for range 30 {
			got, err := Plan(Query{Tables: []string{"booking"}, Filters: map[string]string{"id": "don-9", "venue_id": "v7"}}, catalog, 8)
			if err != nil || !slices.Equal(got, []int{want("v7")}) {
				t.Fatalf("Muốn shard %d theo venue_id, nhận %v, lỗi %v", want("v7"), got, err)
			}
		}
	})
	t.Run("JOIN trong cùng colo trên shard key được phép", func(t *testing.T) {
		got, err := Plan(Query{Tables: []string{"booking", "court"}, JoinOnKey: true, Filters: map[string]string{"venue_id": "v1"}}, catalog, 8)
		if err != nil || len(got) != 1 {
			t.Errorf("Muốn một shard, nhận %v, lỗi %v", got, err)
		}
	})
	t.Run("JOIN khác colo hoặc không trên khóa bị từ chối", func(t *testing.T) {
		f := map[string]string{"venue_id": "v1"}
		fails(t, Query{Tables: []string{"booking", "message"}, JoinOnKey: true, Filters: f}, ErrCrossShardJoin)
		fails(t, Query{Tables: []string{"booking", "court"}, Filters: f}, ErrCrossShardJoin)
	})
	t.Run("lệnh ghi thiếu khóa luôn bị từ chối", func(t *testing.T) {
		fails(t, Query{Tables: []string{"booking"}, Write: true, AllowScatter: true, Filters: map[string]string{"id": "don-9"}}, ErrNoShardKey)
	})
	t.Run("lệnh đọc thiếu khóa chỉ scatter khi được cho phép", func(t *testing.T) {
		fails(t, Query{Tables: []string{"booking"}}, ErrNoShardKey)
		got, err := Plan(Query{Tables: []string{"booking"}, AllowScatter: true}, catalog, 8)
		if err != nil || !slices.Equal(got, []int{0, 1, 2, 3, 4, 5, 6, 7}) {
			t.Errorf("Muốn đủ shard 0..7, nhận %v, lỗi %v", got, err)
		}
	})
	t.Run("bảng lạ hoặc không nêu bảng", func(t *testing.T) {
		fails(t, Query{Tables: []string{"booking", "la"}}, ErrUnknownTable)
		fails(t, Query{}, ErrUnknownTable)
	})
}
