package exercise

import (
	"strings"
	"testing"
)

var ownerEdit = Draft{Type: "SlotChanged", Reason: "owner_edit"}

func TestChain(t *testing.T) {
	t.Run("phong bì của gốc và con", func(t *testing.T) {
		root := Root("r1", ownerEdit)
		if root.CorrelationID != "r1" || root.CausationID != "" || root.Depth != 0 {
			t.Fatalf("Gốc: muốn correlation r1, không causation, depth 0. Nhận %+v", root)
		}
		a, _ := Caused(root, "a", Draft{Type: "PriceChanged", Reason: "reprice"})
		b, ok := Caused(a, "b", ownerEdit)
		if !ok || b.ID != "b" || b.CorrelationID != "r1" || b.CausationID != "a" || b.Depth != 2 {
			t.Fatalf("Cháu: muốn ID b, correlation r1, causation a (ID của cha), depth 2. Nhận %+v", b)
		}
	})
	t.Run("lớp chặn dừng một vòng lặp bất kỳ", func(t *testing.T) {
		ping := func(e Event) []Draft { return []Draft{{Type: "Ping"}} }
		log := Run(Root("p", Draft{Type: "Ping"}), ping)
		if len(log) != MaxDepth+1 {
			t.Fatalf("Luật tự gọi lại mình phải dừng ở depth %d, tức %d sự kiện. Nhận %d", MaxDepth, MaxDepth+1, len(log))
		}
	})
	t.Run("chủ sân sửa giờ chỉ sinh bốn sự kiện", func(t *testing.T) {
		log := Run(Root("r1", ownerEdit), Pricing, Promotion)
		if len(log) != 4 {
			t.Fatalf("Muốn 4: một thay đổi, một giá, hai khung khuyến mãi. Nhận %d. Luật giá phải bỏ qua thay đổi do khuyến mãi, không phải mọi thay đổi", len(log))
		}
	})
	t.Run("đường đi từ gốc tới lá", func(t *testing.T) {
		log := Run(Root("r1", ownerEdit), Pricing, Promotion)
		last := log[len(log)-1]
		got := strings.Join(Path(log, last.ID), " > ")
		if got != "SlotChanged > PriceChanged > SlotChanged" {
			t.Fatalf("Muốn \"SlotChanged > PriceChanged > SlotChanged\", nhận %q", got)
		}
		if p := Path(log, "khong-co"); len(p) != 0 {
			t.Fatalf("ID không có trong log thì trả rỗng, nhận %v", p)
		}
	})
}
