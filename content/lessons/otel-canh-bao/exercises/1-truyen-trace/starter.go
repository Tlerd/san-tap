package exercise

type Span struct {
	TraceID, SpanID, ParentID string
	Sampled                   bool
}

func Parse(header string) (Span, bool) {
	// TODO
	return Span{}, false
}

func Start(header string, newID func(n int) string) Span {
	// TODO
	return Span{}
}

func Header(s Span) string {
	// TODO
	return ""
}
