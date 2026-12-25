package exercise

import (
	"context"
	"fmt"
	"iter"
)

type Page[T any] struct {
	Items []T
	Next  string
}

type Fetch[T any] func(ctx context.Context, cursor string) (Page[T], error)

// All duyệt mọi phần tử của mọi trang.
func All[T any](ctx context.Context, fetch Fetch[T]) iter.Seq2[T, error] {
	return func(yield func(T, error) bool) {
		var zero T
		cursor := ""
		for {
			if ctx.Err() != nil {
				yield(zero, context.Cause(ctx))
				return
			}
			page, err := fetch(ctx, cursor)
			if err != nil {
				yield(zero, fmt.Errorf("trang %q: %w", cursor, err))
				return
			}
			for _, it := range page.Items {
				if !yield(it, nil) {
					return
				}
			}
			if page.Next == "" {
				return
			}
			cursor = page.Next
		}
	}
}
