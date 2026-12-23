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
		{Name: "trùng khít", AStart: 1140, AEnd: 1200, BStart: 1140, BEnd: 1200, Want: true},
		// thêm case ở đây
	}
}
