package exercise

import (
	"slices"
	"testing"
)

func expect(t *testing.T, ps []Proposal, tokens int, want ...string) {
	t.Helper()
	got := Review([]string{"Postgres", "Go"}, ps, tokens)
	if !slices.Equal(got, want) {
		t.Errorf("Đề xuất %+v với %d thẻ: muốn %q, nhận %q", ps, tokens, want, got)
	}
}

func TestReview(t *testing.T) {
	need := func(tech string) Proposal { return Proposal{Tech: tech, Problem: "p99 tìm kiếm 3 giây"} }
	t.Run("đang chạy thì không tốn thẻ", func(t *testing.T) {
		expect(t, []Proposal{need("postgres"), need("Redis")}, 1, "đã có", "duyệt")
	})
	t.Run("không có bài toán thì không duyệt", func(t *testing.T) {
		expect(t, []Proposal{{Tech: "Kafka", Problem: "  "}, need("Redis")}, 1, "thiếu bài toán", "duyệt")
	})
	t.Run("cái đang có làm được thì không tốn thẻ", func(t *testing.T) {
		a := need("Kafka")
		a.CurrentCanDo = true
		expect(t, []Proposal{a, need("Redis")}, 1, "dùng cái đang có", "duyệt")
	})
	t.Run("hết thẻ thì từ chối", func(t *testing.T) {
		expect(t, []Proposal{need("Redis"), need("Kafka")}, 1, "duyệt", "hết thẻ")
	})
	t.Run("đề xuất lại thứ vừa duyệt không tốn thêm thẻ", func(t *testing.T) {
		expect(t, []Proposal{need("Redis"), need("REDIS"), need("Kafka")}, 2, "duyệt", "đã có", "duyệt")
	})
	t.Run("không có thẻ nào", func(t *testing.T) {
		expect(t, []Proposal{need("Kafka")}, 0, "hết thẻ")
	})
}
