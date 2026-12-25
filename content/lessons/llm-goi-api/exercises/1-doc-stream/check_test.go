package exercise

import (
	"errors"
	"strings"
	"testing"
)

const head = `event: message_start
data: {"type":"message_start","message":{"usage":{"input_tokens":25,"output_tokens":1}}}

data: {"type":"content_block_start","index":0,"content_block":{"type":"text","text":""}}
data: {"type":"ping"}
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"Sân 2 "}}
data: {"type":"loai_moi_nam_sau"}
data: {"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"còn trống."}}
data: {"type":"content_block_stop","index":0}
`

const tail = `data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":6}}
data: {"type":"message_delta","delta":{"stop_reason":"end_turn"},"usage":{"output_tokens":9}}
data: {"type":"message_stop"}
`

func collect(s string) (Result, []string, error) {
	var parts []string
	r, err := Collect(strings.NewReader(s), func(d string) { parts = append(parts, d) })
	return r, parts, err
}

func TestStream(t *testing.T) {
	t.Run("gom chữ, lý do dừng và token", func(t *testing.T) {
		r, parts, err := collect(head + tail)
		if err != nil || r.Text != "Sân 2 còn trống." || r.StopReason != "end_turn" || r.InputTokens != 25 || len(parts) != 2 {
			t.Errorf("Nhận %+v, %d mảnh, lỗi %v", r, len(parts), err)
		}
	})
	t.Run("token đầu ra là số cộng dồn", func(t *testing.T) {
		r, _, _ := collect(head + tail)
		if r.OutputTokens != 9 {
			t.Errorf("Muốn 9, nhận %d. Số trong message_delta đã cộng dồn, hãy gán chứ đừng cộng", r.OutputTokens)
		}
	})
	t.Run("đứt giữa chừng không phải thành công", func(t *testing.T) {
		r, _, err := collect(head)
		if !errors.Is(err, ErrIncomplete) || r.Text != "Sân 2 còn trống." {
			t.Errorf("Không có message_stop: muốn ErrIncomplete kèm phần đã gom, nhận %+v, %v", r, err)
		}
	})
	t.Run("lỗi đến sau status 200", func(t *testing.T) {
		_, _, err := collect(head + `data: {"type":"error","error":{"type":"overloaded_error","message":"Overloaded"}}` + "\n")
		var se *StreamError
		if !errors.As(err, &se) || se.Type != "overloaded_error" {
			t.Errorf("Muốn *StreamError overloaded_error, nhận %v", err)
		}
	})
}
