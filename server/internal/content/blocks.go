package content

// Block is one piece of lesson text. Every concrete type marshals to the JSON
// shape of the contract.
type Block interface{ BlockType() string }

// Head is embedded in every block. Line is kept for error reports only.
type Head struct {
	Type string `json:"type"`
	Line int    `json:"-"`
}

func (h Head) BlockType() string { return h.Type }

// TextBlock is h2, h3, p or quote.
type TextBlock struct {
	Head
	Text string `json:"text"`
}

// ListBlock is ul or ol.
type ListBlock struct {
	Head
	Items []string `json:"items"`
}

type TableBlock struct {
	Head
	Header []string   `json:"header"`
	Rows   [][]string `json:"rows"`
}

type CodeBlock struct {
	Head
	Lang  string `json:"lang"`
	Title string `json:"title,omitempty"`
	Text  string `json:"text"`
}

type Option struct {
	Text    string `json:"text"`
	Correct bool   `json:"correct"`
}

type PredictBlock struct {
	Head
	Q       string   `json:"q"`
	Options []Option `json:"options"`
	Why     string   `json:"why"`
}

// EmbedBlock is a sim or a scene.
type EmbedBlock struct {
	Head
	ID    string         `json:"id"`
	Props map[string]any `json:"props"`
	Task  string         `json:"task"`
}

type Step struct {
	From int    `json:"from"`
	To   int    `json:"to"`
	Text string `json:"text"`
}

type WalkBlock struct {
	Head
	Lang  string `json:"lang"`
	Title string `json:"title"`
	Text  string `json:"text"`
	Steps []Step `json:"steps"`
}

type ParsonsBlock struct {
	Head
	Lang   string   `json:"lang"`
	Prompt string   `json:"prompt"`
	Lines  []string `json:"lines"`
}

type MonsportBlock struct {
	Head
	Path   string  `json:"path"`
	Blocks []Block `json:"blocks"`
}

type PitfallBlock struct {
	Head
	Title  string  `json:"title"`
	Blocks []Block `json:"blocks"`
}

type KeyBlock struct {
	Head
	Blocks []Block `json:"blocks"`
}

// Walk visits every block, including the ones inside directive bodies.
func Walk(blocks []Block, visit func(Block)) {
	for _, b := range blocks {
		visit(b)
		switch v := b.(type) {
		case *MonsportBlock:
			Walk(v.Blocks, visit)
		case *PitfallBlock:
			Walk(v.Blocks, visit)
		case *KeyBlock:
			Walk(v.Blocks, visit)
		}
	}
}
