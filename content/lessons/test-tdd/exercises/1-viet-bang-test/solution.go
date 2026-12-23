package exercise

type Case struct {
	Name         string
	AStart, AEnd int
	BStart, BEnd int
	Want         bool // hai khung có giao nhau không
}

// Cases là bảng test của bạn.
func Cases() []Case {
	return []Case{
		{"trùng khít", 1140, 1200, 1140, 1200, true},
		{"B ngay trước A", 1140, 1200, 1080, 1140, false},
		{"B ngay sau A", 1140, 1200, 1200, 1260, false},
		{"B chồng đầu A", 1140, 1200, 1110, 1170, true},
		{"B chồng cuối A", 1140, 1200, 1170, 1230, true},
		{"B nằm trong A", 1140, 1200, 1155, 1185, true},
		{"B bao A", 1140, 1200, 1110, 1230, true},
		{"rời xa nhau", 1140, 1200, 600, 660, false},
	}
}
