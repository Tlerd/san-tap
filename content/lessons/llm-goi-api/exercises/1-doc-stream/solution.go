package exercise

import (
	"bufio"
	"encoding/json"
	"errors"
	"fmt"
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

type usage struct {
	Input  int `json:"input_tokens"`
	Output int `json:"output_tokens"`
}

type event struct {
	Type    string `json:"type"`
	Message struct {
		Usage usage `json:"usage"`
	} `json:"message"`
	Delta struct {
		Type       string `json:"type"`
		Text       string `json:"text"`
		StopReason string `json:"stop_reason"`
	} `json:"delta"`
	Usage usage `json:"usage"`
	Error struct {
		Type string `json:"type"`
	} `json:"error"`
}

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
		switch e.Type {
		case "message_start":
			res.InputTokens = e.Message.Usage.Input
		case "content_block_delta":
			if e.Delta.Type == "text_delta" {
				res.Text += e.Delta.Text
				onDelta(e.Delta.Text)
			}
		case "message_delta":
			res.StopReason = e.Delta.StopReason
			res.OutputTokens = e.Usage.Output
		case "message_stop":
			return res, nil
		case "error":
			return res, &StreamError{Type: e.Error.Type}
		}
	}
	if err := sc.Err(); err != nil {
		return res, fmt.Errorf("%w: %w", ErrIncomplete, err)
	}
	return res, ErrIncomplete
}
