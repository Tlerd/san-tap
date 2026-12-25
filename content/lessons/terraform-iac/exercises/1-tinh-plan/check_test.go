package exercise

import (
	"slices"
	"testing"
)

func db(region, tier string, protect bool) Resource {
	return Resource{Attrs: map[string]string{"region": region, "tier": tier}, ForceNew: []string{"region"}, PreventDestroy: protect}
}

func live(region, tier string) map[string]string {
	return map[string]string{"region": region, "tier": tier, "id": "abc123"}
}

func check(t *testing.T, got []Change, err error, why string, want ...Change) {
	t.Helper()
	if err != nil {
		t.Fatalf("không mong lỗi: %v", err)
	}
	if !slices.Equal(got, want) {
		t.Errorf("%s: muốn %v, nhận %v", why, want, got)
	}
}

func TestPlan(t *testing.T) {
	t.Run("khớp thì không làm gì", func(t *testing.T) {
		got, err := Plan(map[string]Resource{"db.main": db("sg", "s", true)}, []string{"db.main"}, map[string]map[string]string{"db.main": live("sg", "s")})
		check(t, got, err, "cấu hình khớp thực tế. Thuộc tính chỉ có ở cloud như id không tính")
	})
	t.Run("drift được phát hiện từ thực tế", func(t *testing.T) {
		got, err := Plan(map[string]Resource{"db.main": db("sg", "s", true)}, []string{"db.main"}, map[string]map[string]string{"db.main": live("sg", "xl")})
		check(t, got, err, "ai đó đổi cỡ bằng tay, phải đề xuất sửa về", Change{"db.main", "update"})
		got, err = Plan(map[string]Resource{"db.main": db("sg", "s", true)}, []string{"db.main"}, nil)
		check(t, got, err, "vật bị xóa tay thì tạo lại, dù state vẫn ghi", Change{"db.main", "create"})
	})
	t.Run("thuộc tính buộc thay thế", func(t *testing.T) {
		got, err := Plan(map[string]Resource{"db.main": db("jkt", "xl", false)}, []string{"db.main"}, map[string]map[string]string{"db.main": live("sg", "s")})
		check(t, got, err, "đổi region là replace, không phải update", Change{"db.main", "replace"})
	})
	t.Run("prevent_destroy chặn cả replace", func(t *testing.T) {
		got, err := Plan(map[string]Resource{"db.main": db("jkt", "s", true), "bucket.a": {}}, []string{"db.main"}, map[string]map[string]string{"db.main": live("sg", "s")})
		if err == nil || len(got) != 0 {
			t.Errorf("muốn lỗi và không có kế hoạch nào, nhận %v, %v", got, err)
		}
	})
	t.Run("bỏ khỏi file thì xóa, vật lạ thì để yên", func(t *testing.T) {
		real := map[string]map[string]string{"db.main": live("sg", "s"), "vm.tam": {"tier": "s"}}
		got, err := Plan(nil, []string{"db.main", "bucket.old"}, real)
		check(t, got, err, "db.main còn thật nên xóa; bucket.old đã mất sẵn; vm.tam tạo tay không thuộc quyền Terraform", Change{"db.main", "delete"})
	})
	t.Run("tạo mới, xếp theo địa chỉ", func(t *testing.T) {
		got, err := Plan(map[string]Resource{"z.z": {}, "a.a": {}, "m.m": {}}, nil, nil)
		check(t, got, err, "ba resource mới theo thứ tự địa chỉ", Change{"a.a", "create"}, Change{"m.m", "create"}, Change{"z.z", "create"})
	})
}
