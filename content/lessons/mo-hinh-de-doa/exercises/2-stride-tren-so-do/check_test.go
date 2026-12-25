package exercise

import (
	"slices"
	"testing"
)

func TestAnalyze(t *testing.T) {
	nodes := []Node{
		{"browser", "external", "internet"},
		{"api", "process", "app"},
		{"worker", "process", "app"},
		{"db", "store", "data"},
		{"audit", "log", "data"},
	}
	flows := []Flow{
		{"f-web", "browser", "api"},
		{"f-job", "api", "worker"},
		{"f-db", "api", "db"},
	}

	t.Run("mỗi loại phần tử hỏi đúng bộ chữ", func(t *testing.T) {
		letters, _, err := Analyze(nodes, flows)
		if err != nil {
			t.Fatalf("sơ đồ đúng, không được lỗi: %v", err)
		}
		want := map[string]string{"browser": "SR", "api": "STRIDE", "db": "TID", "audit": "TRID", "f-web": "TID", "f-job": "TID"}
		for id, w := range want {
			if letters[id] != w {
				t.Errorf("%s: muốn %q, nhận %q", id, w, letters[id])
			}
		}
	})

	t.Run("chỉ mũi tên đổi vùng mới cắt ranh giới", func(t *testing.T) {
		_, crossing, _ := Analyze(nodes, flows)
		if want := []string{"f-web", "f-db"}; !slices.Equal(crossing, want) {
			t.Errorf("muốn %v, nhận %v. Mũi tên giữa api và worker cùng vùng app", want, crossing)
		}
	})

	t.Run("ranh giới theo vùng chứ không theo loại nút", func(t *testing.T) {
		ns := []Node{{"api", "process", "app"}, {"pay", "process", "partner"}}
		_, crossing, _ := Analyze(ns, []Flow{{"cb", "pay", "api"}})
		if !slices.Equal(crossing, []string{"cb"}) {
			t.Errorf("callback từ vùng partner vào app phải cắt ranh giới, nhận %v", crossing)
		}
	})

	t.Run("mũi tên trỏ tới nút không có trên sơ đồ là lỗi", func(t *testing.T) {
		_, _, err := Analyze(nodes, []Flow{{"f-x", "api", "s3"}})
		if err == nil {
			t.Error("nút s3 chưa được vẽ: muốn một lỗi, nhận nil")
		}
	})
}
