package exercise

import (
	"context"
	"iter"
)

type Page[T any] struct {
	Items []T
	Next  string
}

type Fetch[T any] func(ctx context.Context, cursor string) (Page[T], error)

// All duyệt mọi phần tử của mọi trang.
func All[T any](ctx context.Context, fetch Fetch[T]) iter.Seq2[T, error] {
	var items []T
	cursor := ""
	for {
		page, err := fetch(ctx, cursor)
		if err != nil {
			break
		}
		items = append(items, page.Items...)
		if page.Next == "" {
			break
		}
		cursor = page.Next
	}
	return func(yield func(T, error) bool) {
		for _, it := range items {
			yield(it, nil)
		}
	}
}
