package exercise

// Embedder là một model embedding. Vector của hai model khác nhau không so được.
type Embedder interface {
	Embed(text string) []float64
}

type Doc struct {
	ID, Text string
	VenueID  int // 0 là công khai
}

type Service struct {
	// TODO
}

func NewService(e Embedder) *Service { return &Service{} }

func (s *Service) Upsert(d Doc) {}

func (s *Service) Delete(id string) {}

func (s *Service) Search(query string, venueID, k int) []string { return nil }

func (s *Service) Reindex(e Embedder) {}

func (s *Service) Switch() {}

func (s *Service) Rollback() {}
