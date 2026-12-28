package exercise

import "testing"

func TestJudge(t *testing.T) {
	rule := Rule{MinRequests: 100, MaxDrop: 0.02, AbortFailures: 50}
	cases := []struct {
		name     string
		ctl, exp Sample
		want     string
	}{
		{"hai nhóm gần bằng nhau thì giả thuyết đứng vững", Sample{1000, 990}, Sample{1000, 985}, "holds"},
		{"nhóm thí nghiệm kém hẳn thì bác bỏ", Sample{1000, 990}, Sample{1000, 960}, "disproved"},
		{"cả hai cùng thấp vì tối đông khách thì không đổ cho lỗi tiêm", Sample{300, 270}, Sample{300, 268}, "holds"},
		{"mốc cố định 95% bỏ sót mức giảm 3 điểm", Sample{1000, 999}, Sample{1000, 969}, "disproved"},
		{"nhóm thí nghiệm quá ít mẫu thì chưa kết luận", Sample{5000, 4990}, Sample{17, 17}, "inconclusive"},
		{"nhóm đối chứng quá ít mẫu thì chưa kết luận", Sample{20, 20}, Sample{500, 495}, "inconclusive"},
		{"chưa có lượt nào thì chưa kết luận", Sample{500, 495}, Sample{0, 0}, "inconclusive"},
		{"hỏng quá nhiều thì dừng ngay dù chưa đủ mẫu", Sample{5000, 4990}, Sample{60, 5}, "abort"},
	}
	for _, c := range cases {
		t.Run(c.name, func(t *testing.T) {
			if got := Judge(rule, c.ctl, c.exp); got != c.want {
				t.Errorf("Đối chứng %+v, thí nghiệm %+v: muốn %q, nhận %q", c.ctl, c.exp, c.want, got)
			}
		})
	}
}
