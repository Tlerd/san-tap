package exercise

import (
	"fmt"
	"slices"
	"testing"
)

var want3 = Want{Replicas: 3, Selector: map[string]string{"app": "booking"}}

func pod(name, phase string, ready bool) Pod {
	return Pod{Name: name, Labels: map[string]string{"app": "booking", "hash": "x"}, Phase: phase, Ready: ready}
}

func split(a []Action) (creates int, deleted []string) {
	for _, x := range a {
		switch x.Kind {
		case "create":
			creates++
		case "delete":
			deleted = append(deleted, x.Name)
		}
	}
	slices.Sort(deleted)
	return
}

func expect(t *testing.T, got []Action, creates int, deleted ...string) {
	t.Helper()
	c, d := split(got)
	slices.Sort(deleted)
	if c != creates || !slices.Equal(d, deleted) {
		t.Errorf("muốn tạo %d, xóa %v; nhận tạo %d, xóa %v", creates, deleted, c, d)
	}
}

func TestReconcile(t *testing.T) {
	t.Run("thiếu thì tạo đủ, đủ thì không làm gì", func(t *testing.T) {
		expect(t, Reconcile(want3, nil), 3)
		expect(t, Reconcile(want3, []Pod{pod("a", "Running", true), pod("b", "Running", true), pod("c", "Running", true)}), 0)
	})
	t.Run("chạy lại khi Pod còn đang khởi động không tạo thừa", func(t *testing.T) {
		pods := []Pod{}
		total := 0
		for round := 0; round < 5; round++ {
			n, _ := split(Reconcile(want3, pods))
			total += n
			for i := 0; i < n && len(pods) < 20; i++ {
				pods = append(pods, pod(fmt.Sprint("p", len(pods)), "Pending", false))
			}
		}
		if total != 3 {
			t.Errorf("Sau 5 vòng đã tạo %d Pod, muốn đúng 3. Pod Pending phải được tính, nếu không mỗi vòng lại tạo thêm.", total)
		}
	})
	t.Run("không đụng Pod không khớp selector", func(t *testing.T) {
		other := Pod{Name: "redis", Labels: map[string]string{"app": "cache"}, Phase: "Running", Ready: true}
		bare := Pod{Name: "bare", Phase: "Failed"}
		w := Want{Replicas: 1, Selector: want3.Selector}
		expect(t, Reconcile(w, []Pod{other, bare, pod("a", "Running", true)}), 0)
		expect(t, Reconcile(w, []Pod{other}), 1)
	})
	t.Run("Pod hỏng được dọn và thay", func(t *testing.T) {
		expect(t, Reconcile(want3, []Pod{pod("a", "Running", true), pod("b", "Failed", false), pod("c", "Succeeded", false)}), 2, "b", "c")
	})
	t.Run("Pod đang bị xóa được thay ngay, không xóa lần nữa", func(t *testing.T) {
		d := pod("c", "Running", true)
		d.Deleting = true
		expect(t, Reconcile(want3, []Pod{pod("a", "Running", true), pod("b", "Running", true), d}), 1)
	})
	t.Run("thừa thì xóa Pod chưa Ready trước", func(t *testing.T) {
		pods := []Pod{pod("a", "Running", true), pod("b", "Running", true), pod("c", "Pending", false), pod("d", "Running", true), pod("e", "Running", false)}
		expect(t, Reconcile(want3, pods), 0, "c", "e")
		zero := Want{Replicas: 0, Selector: want3.Selector}
		expect(t, Reconcile(zero, pods), 0, "a", "b", "c", "d", "e")
	})
}
