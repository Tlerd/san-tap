package exercise

import (
	"bufio"
	"io"
	"sort"
	"strconv"
	"strings"
)

type Count struct {
	Path string
	N    int
}

// Top trả các đường dẫn có nhiều lỗi 5xx nhất.
func Top(r io.Reader, n int) ([]Count, error) {
	count := map[string]int{}
	sc := bufio.NewScanner(r)
	for sc.Scan() {
		f := strings.Fields(sc.Text())
		if len(f) < 4 {
			continue
		}
		if code, err := strconv.Atoi(f[2]); err == nil && code >= 500 {
			count[f[1]]++
		}
	}
	if err := sc.Err(); err != nil {
		return nil, err
	}
	out := []Count{}
	for p, c := range count {
		out = append(out, Count{p, c})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].N != out[j].N {
			return out[i].N > out[j].N
		}
		return out[i].Path < out[j].Path
	})
	if len(out) > n {
		out = out[:n]
	}
	return out, nil
}
