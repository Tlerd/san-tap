package exercise

import (
	"errors"
	"sync"
)

var ErrConflict = errors.New("could not serialize access due to concurrent update")

type version struct {
	seq, value int
}

type DB struct {
	mu   sync.Mutex
	seq  int
	data map[string][]version
}

type Tx struct {
	db     *DB
	snap   int
	writes map[string]int
}

func NewDB() *DB {
	return &DB{data: map[string][]version{}}
}

func (db *DB) Begin() *Tx {
	db.mu.Lock()
	defer db.mu.Unlock()
	return &Tx{db: db, snap: db.seq, writes: map[string]int{}}
}

func (tx *Tx) Get(key string) (int, bool) {
	if v, ok := tx.writes[key]; ok {
		return v, true
	}
	tx.db.mu.Lock()
	defer tx.db.mu.Unlock()
	versions := tx.db.data[key]
	for i := len(versions) - 1; i >= 0; i-- {
		if versions[i].seq <= tx.snap {
			return versions[i].value, true
		}
	}
	return 0, false
}

func (tx *Tx) Set(key string, v int) {
	tx.writes[key] = v
}

func (tx *Tx) Commit() error {
	db := tx.db
	db.mu.Lock()
	defer db.mu.Unlock()
	for k := range tx.writes {
		if vs := db.data[k]; len(vs) > 0 && vs[len(vs)-1].seq > tx.snap {
			return ErrConflict
		}
	}
	if len(tx.writes) == 0 {
		return nil
	}
	db.seq++
	for k, v := range tx.writes {
		db.data[k] = append(db.data[k], version{db.seq, v})
	}
	return nil
}

func (db *DB) Update(fn func(*Tx) error) error {
	for range 1000 {
		tx := db.Begin()
		if err := fn(tx); err != nil {
			return err
		}
		if err := tx.Commit(); !errors.Is(err, ErrConflict) {
			return err
		}
	}
	return ErrConflict
}
