package exercise

import (
	"slices"
	"testing"
)

func o(name string, wave int, spec string) Object { return Object{name, wave, spec, true, true} }

func cluster(objs ...Object) map[string]Object {
	m := map[string]Object{}
	for _, x := range objs {
		m[x.Name] = x
	}
	return m
}

func check(t *testing.T, git []Object, live map[string]Object, opt Options, out bool, why string, want ...Action) {
	t.Helper()
	got, oos, err := Sync(git, live, opt)
	if err != nil {
		t.Fatalf("%s: lỗi không mong đợi %v", why, err)
	}
	if !slices.Equal(got, want) || oos != out {
		t.Errorf("%s: muốn %v outOfSync=%v, nhận %v outOfSync=%v", why, want, out, got, oos)
	}
}

var all = Options{NewCommit: true, SelfHeal: true, Prune: true}

func TestSync(t *testing.T) {
	t.Run("sửa tay chỉ bị đè khi bật selfHeal", func(t *testing.T) {
		git := []Object{o("api", 0, "replicas=4")}
		live := cluster(o("api", 0, "replicas=10"))
		check(t, git, live, Options{}, true, "không commit mới, không selfHeal: chỉ báo lệch")
		check(t, git, live, Options{SelfHeal: true}, true, "selfHeal đè sửa tay", Action{"apply", "api"})
		check(t, git, live, Options{NewCommit: true}, true, "commit mới thì áp", Action{"apply", "api"})
		check(t, git, cluster(o("api", 0, "replicas=4")), all, false, "đã khớp")
	})
	t.Run("wave nhỏ đi trước và phải khỏe", func(t *testing.T) {
		git := []Object{o("api", 0, "v2"), o("web", 0, "v2"), o("migrate", -1, "v2")}
		old := cluster(o("api", 0, "v1"), o("web", 0, "v1"))
		check(t, git, old, all, true, "chỉ migrate trước", Action{"apply", "migrate"})
		sick := o("migrate", -1, "v2")
		sick.Healthy = false
		check(t, git, cluster(o("api", 0, "v1"), o("web", 0, "v1"), sick), all, true, "migrate chưa khỏe: đợi, không sang wave 0")
		check(t, git, cluster(o("api", 0, "v1"), o("web", 0, "v1"), o("migrate", -1, "v2")), all, true, "migrate xong thì tới wave 0, xếp theo tên", Action{"apply", "api"}, Action{"apply", "web"})
	})
	t.Run("prune chỉ thứ của mình và chỉ khi bật", func(t *testing.T) {
		git := []Object{o("api", 0, "v1")}
		manual := o("debug", 0, "x")
		manual.Owned = false
		live := cluster(o("api", 0, "v1"), o("cron", 0, "x"), manual)
		check(t, git, live, Options{NewCommit: true, SelfHeal: true}, true, "không prune: cron còn đó và vẫn báo lệch")
		check(t, git, live, all, true, "chỉ prune cron, không đụng debug tạo tay", Action{"prune", "cron"})
	})
	t.Run("prune sau cùng, wave lớn trước", func(t *testing.T) {
		live := cluster(o("api", 0, "v1"), o("cfg", -1, "x"), o("ing", 2, "x"))
		check(t, []Object{o("api", 0, "v2")}, live, all, true, "còn lệch thì chưa xóa gì", Action{"apply", "api"})
		check(t, []Object{o("api", 0, "v1")}, live, all, true, "xóa wave lớn nhất trước", Action{"prune", "ing"})
	})
	t.Run("git rỗng không được xóa sạch", func(t *testing.T) {
		got, _, err := Sync(nil, cluster(o("api", 0, "v1")), all)
		if err == nil || len(got) != 0 {
			t.Errorf("thư mục Git rỗng thường là nhầm đường dẫn: muốn lỗi và không hành động, nhận %v, %v", got, err)
		}
	})
}
