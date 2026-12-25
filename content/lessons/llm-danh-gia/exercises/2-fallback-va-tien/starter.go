package exercise

import "errors"

var ErrUseForm = errors.New("chuyển sang form thường")

type Reply struct {
	Text      string
	TokensIn  int
	TokensOut int
}

type Price struct{ In, Out float64 }

type Model struct {
	Name  string
	Price Price
	Call  func(prompt string) (Reply, error)
}

type Span struct {
	Model               string
	TokensIn, TokensOut int
	OK                  bool
}

type Server struct {
	Chain []Model
	Trace []Span
}

// Serve hiện chỉ gọi model đầu và không ghi gì.
func (s *Server) Serve(prompt string, valid func(string) bool) (string, error) {
	reply, err := s.Chain[0].Call(prompt)
	return reply.Text, err
}

func (s *Server) CostPerSuccess() (float64, bool) {
	return 0, false
}
