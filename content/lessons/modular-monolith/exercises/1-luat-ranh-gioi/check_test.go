package exercise

import (
	"slices"
	"testing"
)

func expect(t *testing.T, why string, in map[string][]string, want ...string) {
	t.Helper()
	if got := Check(in); !slices.Equal(got, want) {
		t.Errorf("%s: muốn %q, nhận %q", why, want, got)
	}
}

func TestCheck(t *testing.T) {
	t.Run("đi qua cửa và dùng shared thì sạch", func(t *testing.T) {
		expect(t, "Không có vi phạm", map[string][]string{
			"booking/service": {"court/api", "booking/store", "shared/money"},
			"court/api":       {"court/store", "shared/time"},
		})
	})

	t.Run("chọc vào ruột module khác", func(t *testing.T) {
		expect(t, "Import store và package con của api đều là deep", map[string][]string{
			"matching/open": {"court/store", "booking/api/internal"},
		}, "deep matching/open booking/api/internal", "deep matching/open court/store")
	})

	t.Run("tên gần giống là hai module khác nhau", func(t *testing.T) {
		expect(t, "courtesy không phải court", map[string][]string{
			"court/service": {"courtesy/store"},
		}, "deep court/service courtesy/store")
	})

	t.Run("shared không được biết module nào", func(t *testing.T) {
		expect(t, "shared import booking", map[string][]string{
			"shared/notify": {"booking/api", "shared/money"},
		}, "shared shared/notify booking/api")
	})

	t.Run("vòng tròn dù mọi import đều qua cửa", func(t *testing.T) {
		expect(t, "booking và court gọi nhau", map[string][]string{
			"booking/service": {"court/api"},
			"court/service":   {"booking/api"},
		}, "cycle booking court")
	})

	t.Run("vòng ba module báo một lần, module ngoài vòng không bị kể", func(t *testing.T) {
		expect(t, "a tới b tới c tới a, d chỉ gọi a", map[string][]string{
			"a/x": {"b/api"},
			"b/x": {"c/api"},
			"c/x": {"a/api"},
			"d/x": {"a/api"},
		}, "cycle a b c")
	})
}
