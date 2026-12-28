package exercise

import (
	"errors"
	"fmt"
	"hash/fnv"
	"testing"
)

func shard(key string, n int) int {
	h := fnv.New32a()
	h.Write([]byte(key))
	return int(h.Sum32() % uint32(n))
}

func two(t *testing.T) *Topology {
	t.Helper()
	top, err := New(64, []Range{{32, 64, "db-b"}, {0, 32, "db-a"}})
	if err != nil {
		t.Fatalf("Hai dải phủ đủ 0..64 phải hợp lệ, nhận: %v", err)
	}
	return top
}

func TestTopology(t *testing.T) {
	t.Run("từ chối bản đồ hở, chồng, rỗng hoặc ra ngoài", func(t *testing.T) {
		for name, rs := range map[string][]Range{
			"hở":         {{0, 30, "a"}, {32, 64, "b"}},
			"chồng":      {{0, 40, "a"}, {32, 64, "b"}},
			"thiếu cuối": {{0, 32, "a"}},
			"quá trần":   {{0, 65, "a"}},
			"dải rỗng":   {{0, 0, "a"}, {0, 64, "b"}},
		} {
			if _, err := New(64, rs); !errors.Is(err, ErrBadTopology) {
				t.Errorf("Bản đồ %s: muốn ErrBadTopology, nhận %v", name, err)
			}
		}
	})
	t.Run("định tuyến theo shard logic, không theo số database", func(t *testing.T) {
		top := two(t)
		for i := range 200 {
			key := fmt.Sprintf("venue-%d", i)
			want := "db-a"
			if shard(key, 64) >= 32 {
				want = "db-b"
			}
			if got := top.Route(key); got != want {
				t.Fatalf("%s thuộc shard %d, muốn %s, nhận %s", key, shard(key, 64), want, got)
			}
		}
	})
	t.Run("tách chỉ chuyển nửa trên và giữ nguyên bản đồ cũ", func(t *testing.T) {
		old := two(t)
		next, err := old.Split("db-a", "db-c")
		if err != nil || next == nil {
			t.Fatalf("Tách db-a phải được, nhận: %v", err)
		}
		moved := 0
		for i := range 500 {
			key := fmt.Sprintf("venue-%d", i)
			s, before, after := shard(key, 64), old.Route(key), next.Route(key)
			if (s >= 32 && before != "db-b") || (s < 32 && before != "db-a") {
				t.Fatalf("Bản đồ cũ bị sửa: shard %d giờ đi %s", s, before)
			}
			want := before
			if s >= 16 && s < 32 {
				want = "db-c"
				moved++
			}
			if after != want {
				t.Fatalf("Shard %d sau khi tách: muốn %s, nhận %s", s, want, after)
			}
		}
		if moved == 0 {
			t.Error("Không khóa nào chuyển sang db-c")
		}
	})
	t.Run("không tách được dải 1 shard, database lạ hoặc tên đã dùng", func(t *testing.T) {
		tiny, err := New(2, []Range{{0, 1, "a"}, {1, 2, "b"}})
		if err != nil {
			t.Fatalf("Bản đồ 2 shard phải hợp lệ, nhận: %v", err)
		}
		if _, err := tiny.Split("a", "c"); !errors.Is(err, ErrBadTopology) {
			t.Errorf("Dải 1 shard: muốn ErrBadTopology, nhận %v", err)
		}
		if _, err := two(t).Split("db-x", "db-c"); !errors.Is(err, ErrBadTopology) {
			t.Errorf("Database không tồn tại: muốn ErrBadTopology, nhận %v", err)
		}
		if _, err := two(t).Split("db-a", "db-b"); !errors.Is(err, ErrBadTopology) {
			t.Errorf("Tên db-b đã dùng: muốn ErrBadTopology, nhận %v", err)
		}
	})
}
