package exercise

import (
	"cmp"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"slices"
)

var ErrBadCursor = errors.New("cursor không hợp lệ")

var secret = []byte("khoa-bi-mat-cua-server")

type Booking struct {
	ID        int
	CreatedAt int64
	Status    string
}

type mark struct {
	CreatedAt int64
	ID        int
	Status    string
}

func sign(body []byte) []byte {
	m := hmac.New(sha256.New, secret)
	m.Write(body)
	return m.Sum(nil)
}

func decode(s string) (mark, error) {
	var m mark
	raw, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil || len(raw) <= sha256.Size {
		return m, ErrBadCursor
	}
	body, sum := raw[:len(raw)-sha256.Size], raw[len(raw)-sha256.Size:]
	if !hmac.Equal(sum, sign(body)) || json.Unmarshal(body, &m) != nil {
		return m, ErrBadCursor
	}
	return m, nil
}

func order(a, b Booking) int {
	return cmp.Or(cmp.Compare(a.CreatedAt, b.CreatedAt), cmp.Compare(a.ID, b.ID))
}

func ListPage(all []Booking, status, cursor string, limit int) (items []Booking, next string, err error) {
	var after *Booking
	if cursor != "" {
		m, err := decode(cursor)
		if err != nil || m.Status != status {
			return nil, "", ErrBadCursor
		}
		after = &Booking{ID: m.ID, CreatedAt: m.CreatedAt}
	}
	for _, b := range all {
		if b.Status == status && (after == nil || order(b, *after) > 0) {
			items = append(items, b)
		}
	}
	slices.SortFunc(items, order)
	if len(items) > limit {
		items = items[:limit]
		last := items[limit-1]
		body, _ := json.Marshal(mark{last.CreatedAt, last.ID, status})
		next = base64.RawURLEncoding.EncodeToString(append(body, sign(body)...))
	}
	return items, next, nil
}
