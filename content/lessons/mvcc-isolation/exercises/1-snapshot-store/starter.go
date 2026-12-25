package exercise

import (
	"errors"
	"sync"
)

var ErrConflict = errors.New("could not serialize access due to concurrent update")

type DB struct {
	mu   sync.Mutex
	data map[string]int
}

type Tx struct {
	db     *DB
	writes map[string]int
}

func NewDB() *DB {
	return &DB{data: map[string]int{}}
}

func (db *DB) Begin() *Tx {
	return &Tx{db: db, writes: map[string]int{}}
}

// Get đang đọc giá trị mới nhất, chưa phải snapshot.
func (tx *Tx) Get(key string) (int, bool) {
	if v, ok := tx.writes[key]; ok {
		return v, true
	}
	tx.db.mu.Lock()
	defer tx.db.mu.Unlock()
	v, ok := tx.db.data[key]
	return v, ok
}

func (tx *Tx) Set(key string, v int) {
	tx.writes[key] = v
}

// Commit đang ghi đè không cần hỏi ai.
func (tx *Tx) Commit() error {
	tx.db.mu.Lock()
	defer tx.db.mu.Unlock()
	for k, v := range tx.writes {
		tx.db.data[k] = v
	}
	return nil
}

func (db *DB) Update(fn func(*Tx) error) error {
	tx := db.Begin()
	if err := fn(tx); err != nil {
		return err
	}
	return tx.Commit()
}
