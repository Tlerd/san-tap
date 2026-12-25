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

func (s *Server) Serve(prompt string, valid func(string) bool) (string, error) {
	for _, m := range s.Chain {
		reply, err := m.Call(prompt)
		ok := err == nil && valid(reply.Text)
		s.Trace = append(s.Trace, Span{m.Name, reply.TokensIn, reply.TokensOut, ok})
		if ok {
			return reply.Text, nil
		}
	}
	return "", ErrUseForm
}

func (s *Server) CostPerSuccess() (float64, bool) {
	price := map[string]Price{}
	for _, m := range s.Chain {
		price[m.Name] = m.Price
	}
	cost, good := 0.0, 0
	for _, sp := range s.Trace {
		p := price[sp.Model]
		cost += (float64(sp.TokensIn)*p.In + float64(sp.TokensOut)*p.Out) / 1e6
		if sp.OK {
			good++
		}
	}
	if good == 0 {
		return 0, false
	}
	return cost / float64(good), true
}
