package exercise

import (
	"slices"
	"testing"
)

func expect(t *testing.T, todo, imports, fresh, stale []Import) {
	t.Helper()
	gotFresh, gotStale := Ratchet(todo, imports)
	if !slices.Equal(gotFresh, fresh) {
		t.Errorf("imports %v, nợ %v: muốn vi phạm mới %v, nhận %v", imports, todo, fresh, gotFresh)
	}
	if !slices.Equal(gotStale, stale) {
		t.Errorf("imports %v, nợ %v: muốn dòng nợ cần xóa %v, nhận %v", imports, todo, stale, gotStale)
	}
}

func TestRatchet(t *testing.T) {
	t.Run("cửa gốc và thư mục public đều hợp lệ", func(t *testing.T) {
		expect(t, nil, []Import{{"match", "payment"}, {"match", "payment/public"}, {"match/a", "payment/public/money"}}, nil, nil)
	})
	t.Run("đi vào ruột module khác là vi phạm mới", func(t *testing.T) {
		a := Import{"match", "payment/store"}
		b := Import{"match", "payment/publicity"}
		expect(t, nil, []Import{a, b}, []Import{a, b}, nil)
	})
	t.Run("trong cùng module thì không phạm", func(t *testing.T) {
		expect(t, nil, []Import{{"payment/service", "payment/store"}}, nil, nil)
	})
	t.Run("nợ cũ được cho qua nhưng nợ mới thì không", func(t *testing.T) {
		old := Import{"match", "payment/store"}
		neu := Import{"booking", "payment/store"}
		expect(t, []Import{old}, []Import{old, neu}, []Import{neu}, nil)
	})
	t.Run("nợ đã trả phải được báo để xóa", func(t *testing.T) {
		paid := Import{"match", "payment/store"}
		expect(t, []Import{paid}, []Import{{"match", "payment"}}, nil, []Import{paid})
	})
	t.Run("dòng nợ cho một import vốn hợp lệ cũng phải xóa", func(t *testing.T) {
		ok := Import{"match", "payment/public"}
		expect(t, []Import{ok}, []Import{ok}, nil, []Import{ok})
	})
}
