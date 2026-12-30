# doan

## Năm tính năng nhỏ, một cái map không đủ

Danh sách việc của app đặt sân:

- Gửi nhắc lịch: luôn lấy trận **sớm nhất** trong 50.000 trận đang chờ (số ví dụ).
- Ô tìm sân: gõ "cau" là gợi ý ngay các tên bắt đầu bằng "cau".
- Gợi ý bạn đánh cùng: người bạn từng chơi, rồi bạn của họ.
- Cập nhật hệ thống: bước nào cũng phải chạy sau những bước nó cần.
- Cache trang sân: chỉ giữ 1.000 trang, đầy thì bỏ bớt.

Map tra một khóa rất nhanh, nhưng nó không biết "sớm nhất", "bắt đầu bằng" hay "ai nối với ai".

:::predict
q: 50.000 trận chờ nhắc. Mỗi phút cần lấy trận sớm nhất và thêm vài trận mới. Cách nào hợp nhất?
- Dò cả danh sách mỗi lần để tìm trận sớm nhất
- Sắp lại toàn bộ danh sách sau mỗi lần thêm trận
* Giữ cấu trúc mà phần tử nhỏ nhất luôn nằm trên cùng
why: Dò tốn 50.000 bước mỗi lần lấy. Sắp lại còn tốn hơn. Một heap lấy và thêm trong cỡ 16 bước, vì `2^16` hơn 65.000.
:::

Nhớ lại bậc tăng của hai kiểu tìm: theo từng phần tử và theo từng nửa.

:::sim big-o-race
Đặt "n: số phần tử" là 1.000 rồi 1.000.000. So "Duyệt cả slice, O(n)" với "Binary search, O(log n)". Heap và cây cân bằng cũng tăng theo log n. Sim không vẽ cây hay heap, chỉ cho bạn thấy log n nhỏ thế nào.
:::

# hieu

## Cây

**Cây** là các nút nối từ gốc xuống: mỗi nút có đúng một cha, trừ gốc. Thư mục trên đĩa là cây. Chiều cao của cây quyết định số bước đi từ gốc tới lá.

**Cây tìm kiếm** xếp khóa nhỏ bên trái, lớn bên phải, nên mỗi bước bỏ được cả một nhánh. Nếu cây bị lệch thành một chuỗi thì lại thành `O(n)`. Vì vậy cây dùng thật phải tự **cân bằng**. Index của database là một họ cây như vậy, bài Index sẽ mở nó ra.

:::scene data-structures {"kind":"tree"}
Bấm Chạy, rồi bật Cây lệch và chạy lại: so số bước, sau đó thử Đồ thị.
:::

## Heap: hàng đợi ưu tiên

**Heap** (đống) là cây mà mỗi nút không lớn hơn các con của nó. Nên phần tử nhỏ nhất luôn ở gốc. Nó **không** sắp toàn bộ: hai nhánh không so với nhau.

```text title="Heap giờ bắt đầu (phút)"
        360
      /     \
    420      390
   /   \
 600   480
```

Thêm: đặt vào cuối rồi đổi chỗ đi lên. Lấy nhỏ nhất: đưa phần tử cuối lên gốc rồi đẩy xuống. Cả hai tốn `O(log n)`. Go có `container/heap`. Bạn cho nó biết cách so sánh, nó giữ tính chất heap. Cấu trúc kiểu "lấy việc ưu tiên nhất" gọi là **priority queue**.

## Trie: tìm theo tiền tố

**Trie** là cây mà mỗi cạnh là một chữ. Đi theo "c", "a", "u" thì tới nút chứa mọi từ bắt đầu bằng "cau". Số bước để tới đó bằng **độ dài tiền tố**, không phụ thuộc số tên sân. Đổi lại nó tốn bộ nhớ.

Go gọi một ký tự là **rune**. Tiếng Việt có dấu nên duyệt chuỗi bằng `range` (ra từng rune), đừng duyệt từng byte. Muốn gõ "cau" ra "Cầu" thì phải bỏ dấu trước khi thêm vào trie.

## Đồ thị: BFS và DFS

**Đồ thị** là các **đỉnh** nối nhau bằng **cạnh**. Người chơi là đỉnh, "đã đánh cùng" là cạnh. Cạnh có thể có hướng, như "bước B cần bước A".

- **BFS** (duyệt theo chiều rộng): thăm hết người cách 1 bước, rồi 2 bước. Dùng một hàng đợi. Lần đầu chạm tới một đỉnh là đường **ít cạnh nhất**.
- **DFS** (duyệt theo chiều sâu): đi một mạch tới cùng rồi quay lại. Dùng đệ quy hoặc stack. Hợp để tìm vòng và liệt kê.

Cả hai phải nhớ đỉnh đã thăm, nếu không sẽ chạy quẩn. Chi phí `O(đỉnh + cạnh)`.

## Sắp theo phụ thuộc

**Topological sort** xếp các đỉnh sao cho mọi thứ cần trước đứng trước. Ví dụ: tạo bảng sân, rồi tạo bảng đặt sân trỏ tới nó.

Cách làm dễ hiểu: lấy một việc không còn chờ ai, đưa vào kết quả, gạch nó khỏi danh sách chờ của việc khác. Lặp lại. Nếu còn việc mà ai cũng đang chờ nhau thì có **vòng**, không có thứ tự hợp lệ. Lệnh `tsort` trên Linux làm đúng việc này.

## LRU: map cộng danh sách

**LRU** (least recently used) bỏ phần tử lâu nhất chưa dùng. Cần hai việc đều nhanh: tìm theo khóa, và biết ai cũ nhất.

- **Map** từ khóa tới một nút: tìm `O(1)`.
- **Danh sách liên kết hai chiều**: mỗi nút biết nút trước và sau, nên gỡ và chuyển lên đầu `O(1)`. Mới dùng ở đầu, cũ nhất ở cuối.

Đọc cũng là dùng: `Get` phải chuyển nút lên đầu. Quên bước này thì cache thành "vào trước ra trước". Go có `container/list`.

:::key
Chọn cấu trúc theo **câu hỏi**: nhỏ nhất thì heap, tiền tố thì trie, ai nối ai thì đồ thị, "vừa dùng" thì map cộng danh sách.
:::

# lam-theo

## BFS: cách nhau mấy người

:::walk go friends.go
func Distance(friends map[string][]string, from, to string) int {
	dist := map[string]int{from: 0}
	queue := []string{from}
	for len(queue) > 0 {
		cur := queue[0]
		queue = queue[1:]
		if cur == to {
			return dist[cur]
		}
		for _, next := range friends[cur] {
			if _, seen := dist[next]; !seen {
				dist[next] = dist[cur] + 1
				queue = append(queue, next)
			}
		}
	}
	return -1
}
---
2-3 | `dist` vừa ghi khoảng cách vừa làm tập đã thăm. `queue` là hàng đợi.
5-6 | Lấy đỉnh **đầu** hàng rồi cắt nó đi. Vào trước ra trước, đó là chiều rộng.
10-14 | Chỉ thêm đỉnh chưa thấy, nên mỗi người vào hàng đúng một lần.
17 | Hàng rỗng mà chưa gặp: không nối được, trả -1.
:::

## Thêm một từ vào trie

:::parsons go
prompt: Xếp các dòng của hàm thêm một từ vào trie.
func Insert(root *Node, word string) {
	n := root
	for _, r := range word {
		if n.next[r] == nil { n.next[r] = &Node{next: map[rune]*Node{}} }
		n = n.next[r]
	}
	n.end = true
}
:::

`end` đánh dấu nút kết thúc một từ. Không có nó, bạn không biết "san" là một tên hay chỉ là phần đầu của "san bay".

:::monsport .dependency-cruiser.cjs
Các file code `import` nhau tạo thành đồ thị có hướng. MONSPORT cấm vòng trong đồ thị đó:

```js
{
  name: 'no-circular',
  severity: 'error',
  comment:
    'These files import each other in a circle. ' +
    'Fix: move the part both sides need into a third file that imports neither.',
  from: {},
  to: { circular: true },
},
```

`pnpm check` chạy luật này, nên một vòng mới làm kiểm tra đỏ. Cách sửa là cách quen thuộc của đồ thị: tách phần chung ra đỉnh thứ ba mà cả hai cùng trỏ tới.
:::

:::pitfall Sửa khóa so sánh của phần tử đang nằm trong heap
Đổi giờ của một trận mà không báo thì heap sai thứ tự âm thầm. Gọi `heap.Fix` cho đúng vị trí đó, hoặc gỡ ra rồi thêm lại.
:::

:::pitfall DFS đệ quy không nhớ đỉnh đang đi
Đồ thị có vòng sẽ đệ quy mãi tới khi hết stack. Phải đánh dấu đỉnh đã thăm, và đỉnh đang trên đường đi khi tìm vòng.
:::

## Khi nào không cần

Vài trăm tên sân thì dò từng tên với `strings.HasPrefix` là đủ. Dữ liệu nằm trong database thì dùng index và `ORDER BY ... LIMIT 1`, đừng dựng heap trong app. Nhiều server cùng chạy thì heap và LRU trong RAM của từng máy không giống nhau, hãy dùng kho chung.
