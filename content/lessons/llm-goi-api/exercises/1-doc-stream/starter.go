package exercise

import (
	"bufio"
	"encoding/json"
	"errors"
	"io"
	"strings"
)

var ErrIncomplete = errors.New("stream chưa trọn")

type StreamError struct{ Type string }

func (e *StreamError) Error() string { return "stream: " + e.Type }

type Result struct {
	Text         string
	StopReason   string
	InputTokens  int
	OutputTokens int
}

type event struct {
	Type  string `json:"type"`
	Delta struct {
		Type string `json:"type"`
		Text string `json:"text"`
	} `json:"delta"`
}

// Collect hiện chỉ gom chữ và coi hết dữ liệu là xong.
func Collect(r io.Reader, onDelta func(string)) (Result, error) {
	var res Result
	sc := bufio.NewScanner(r)
	for sc.Scan() {
		data, ok := strings.CutPrefix(sc.Text(), "data: ")
		if !ok {
			continue
		}
		var e event
		if err := json.Unmarshal([]byte(data), &e); err != nil {
			return res, err
		}
		if e.Delta.Type == "text_delta" {
			res.Text += e.Delta.Text
			onDelta(e.Delta.Text)
		}
	}
	return res, sc.Err()
}
