import { text as gitGraph } from './text/git-graph.ts';
import { text as processThreads } from './text/process-threads.ts';
import { text as diskStorage } from './text/disk-storage.ts';
import { text as dataStructures } from './text/data-structures.ts';
import { text as objectBlocks } from './text/object-blocks.ts';
import { text as mvcRequest } from './text/mvc-request.ts';
import { text as btreeIndex } from './text/btree-index.ts';
import { text as mvccRows } from './text/mvcc-rows.ts';
import { text as authFlow } from './text/auth-flow.ts';
import { text as eventLoop } from './text/event-loop.ts';
import { text as renderPipeline } from './text/render-pipeline.ts';
import { text as cacheLayers } from './text/cache-layers.ts';
import { text as messageQueue } from './text/message-queue.ts';
import { text as trafficGuard } from './text/traffic-guard.ts';
import { text as apiContract } from './text/api-contract.ts';
import { text as cryptoKeys } from './text/crypto-keys.ts';
import { text as attackPaths } from './text/attack-paths.ts';
import { text as deliveryPipeline } from './text/delivery-pipeline.ts';
import { text as observability } from './text/observability.ts';
import { text as replicationLog } from './text/replication-log.ts';
import { text as llmAgent } from './text/llm-agent.ts';

/** Lời của các cảnh 3D. Không import three, để bản chữ trên native dùng chung. */
export type Step = {
  title: string;
  text: string;
  /** Các bộ phận camera nhìn vào. Bỏ trống thì nhìn cả cảnh. */
  focus?: string[];
  /** Gói dữ liệu đi qua các bộ phận này. */
  path?: string[];
  /** Trạng thái cảnh mà bước này cần. */
  set?: Record<string, unknown>;
};
export type Part = { id: string; name: string; label: string; does: string; fact: string };
export type SceneText = { id: string; title: string; hint: string; steps: Step[]; parts: Part[] };

export const TEXTS: SceneText[] = [
  {
    id: 'tower',
    title: 'Toà nhà Sân Tập',
    hint: 'Mười lăm tầng là mười lăm chặng học. Học tới đâu, cửa sổ sáng tới đó.',
    steps: [],
    parts: [
      { id: 'may-tinh', name: 'Máy tính chạy code thế nào', label: 'Máy tính', does: 'Chip, RAM, đĩa và mạng: nền của mọi thứ phía trên.', fact: 'RAM chậm hơn cache L1 cỡ 100 lần.' },
      { id: 'cong-cu', name: 'Công cụ và nền tảng làm nghề', label: 'Công cụ', does: 'Git, Linux, cấu trúc dữ liệu và cách tìm lỗi: đồ nghề dùng mỗi ngày.', fact: 'Mỗi commit của Git là một ảnh chụp cả dự án, không chỉ phần thay đổi.' },
      { id: 'go-oop', name: 'Go và lập trình hướng đối tượng', label: 'Go và OOP', does: 'Chia chương trình thành các khối biết tự giữ dữ liệu của mình.', fact: 'Go không có class, chỉ có struct, method và interface.' },
      { id: 'web-mvc', name: 'Web và MVC', label: 'Web và MVC', does: 'Ba phòng: nhận yêu cầu, xử lý, hiển thị.', fact: 'HTTP không giữ trạng thái: phiên đăng nhập phải tự dựng thêm.' },
      { id: 'frontend', name: 'Front-end web từ nền tới chạy thật', label: 'Front-end', does: 'Trang người dùng thấy: cấu trúc, giao diện và phản hồi khi bấm.', fact: 'Đổi transform thường không bắt trình duyệt tính lại bố cục.' },
      { id: 'to-chuc-code', name: 'Tổ chức code cho dễ sửa', label: 'Tổ chức code', does: 'Các vòng lồng nhau, luật nghiệp vụ nằm trong cùng.', fact: 'Trong Clean Architecture, phụ thuộc chỉ hướng vào trong.' },
      { id: 'co-so-du-lieu', name: 'Database sâu cho backend', label: 'Database sâu', does: 'Bảng, index và khoá: giữ dữ liệu đúng và tìm ra nhanh.', fact: 'Index giúp đọc nhanh, nhưng mỗi lần ghi phải cập nhật thêm nó.' },
      { id: 'api-su-co', name: 'API tốt và dữ liệu đúng khi có sự cố', label: 'API và sự cố', does: 'Ống dẫn và van: đóng mở đúng lúc khi mạng lỗi.', fact: 'Timeout không có nghĩa là việc chưa làm.' },
      { id: 'bao-mat-ung-dung', name: 'Bảo mật ứng dụng', label: 'Bảo mật', does: 'Nhiều lớp tường quanh dữ liệu, để một lớp thủng chưa phải là mất hết.', fact: 'Trong OWASP Top 10, lỗi kiểm soát quyền truy cập đứng đầu.' },
      { id: 'docker-k8s-cloud', name: 'Docker, Kubernetes và cloud', label: 'Docker, K8s, cloud', does: 'Đóng gói app thành container rồi xếp lên giá máy.', fact: 'Container là một process được cô lập.' },
      { id: 'chiu-tai', name: 'Hệ thống chịu tải', label: 'Chịu tải', does: 'Chia làn, đặt cổng, để đông người vẫn chạy.', fact: 'Tải càng gần sức xử lý, hàng chờ càng dài ra nhanh.' },
      { id: 'du-lieu-phan-tan', name: 'Dữ liệu trên nhiều máy', label: 'Dữ liệu phân tán', does: 'Nhiều bản sao nối với nhau, cùng đồng ý về một sự thật.', fact: 'Với 5 node, Raft cần 3 phiếu để bầu leader.' },
      { id: 'tu-duy-he-thong', name: 'Tư duy hệ thống và thiết kế', label: 'Tư duy hệ thống', does: 'Nhìn các vòng phản hồi và ranh giới, rồi mới vẽ thiết kế.', fact: 'Định luật Little: số việc đang chờ và làm bằng tốc độ đến nhân thời gian ở lại, tính trung bình.' },
      { id: 'ai-ung-dung', name: 'AI trong sản phẩm và trong nghề', label: 'AI', does: 'Gọi model như một dịch vụ không chắc chắn: kiểm đầu ra và giới hạn quyền.', fact: 'Cùng một câu hỏi, model có thể trả lời khác nhau.' },
      { id: 'case-study', name: 'Học từ case study thật', label: 'Case study', does: 'Đọc quyết định thật của các công ty: vấn đề, lựa chọn, đánh đổi.', fact: 'Bài học hay nhất thường nằm trong postmortem, không nằm trong thông cáo báo chí.' },
      { id: 'du-an', name: 'Dự án tổng hợp', label: 'Dự án', does: 'Ghép mọi tầng dưới thành một tính năng chạy thật.', fact: 'Bản sao lưu chưa khôi phục thử thì chưa biết có dùng được không.' },
    ],
  },
  {
    id: 'computer-anatomy',
    title: 'Mổ máy tính',
    hint: 'Theo lệnh `go run` từ ổ đĩa, qua RAM và cache, tới nhân CPU, rồi ra card mạng.',
    steps: [
      { title: 'Bạn gõ go run', text: 'Go dịch `main.go` thành file lệnh máy và ghi file đó xuống SSD. CPU không hiểu Go, nó chỉ hiểu lệnh máy.', focus: ['ssd'] },
      { title: 'SSD lên RAM', text: 'Hệ điều hành nạp chương trình từ SSD vào RAM. CPU không chạy lệnh trực tiếp trên SSD, vì SSD chậm hơn RAM cỡ 1.000 lần.', focus: ['ssd', 'ram'], path: ['ssd', 'ram'] },
      { title: 'RAM vào cache', text: 'CPU cần một lệnh, nên nó kéo cả dòng 64 byte từ RAM vào L3, rồi L2, rồi L1. Lần sau cần tới, dữ liệu đã nằm sát nhân.', focus: ['ram', 'l3'], path: ['ram', 'l3', 'l2', 'l1'], set: { open: true } },
      { title: 'Nhân chạy lệnh', text: 'Nhân lặp lại ba việc: lấy lệnh, giải mã, thực hiện. Một nhân 3 GHz có 3 tỷ nhịp mỗi giây.', focus: ['cpu'], path: ['l1', 'core'], set: { open: true } },
      { title: 'Ghi kết quả', text: 'Kết quả nằm trong cache trước, rồi mới về RAM. Mất điện lúc này là mất dữ liệu, vì cả cache lẫn RAM đều cần điện để nhớ.', focus: ['l1', 'ram'], path: ['core', 'l1', 'l2', 'l3', 'ram'], set: { open: true } },
      { title: 'Ra card mạng', text: 'Card mạng tự đọc gói tin từ RAM rồi gửi đi. Nhân không phải chép từng byte, nên rảnh để chạy việc khác.', focus: ['ram', 'nic'], path: ['ram', 'nic'], set: { open: false } },
      { title: 'Đường mạch đồng trên bo', text: 'Tín hiệu đi giữa các linh kiện qua các vệt đồng in trên bo mạch: bus bộ nhớ nối CPU với RAM, làn PCIe nối tới SSD và GPU, còn đường nguồn đi qua dàn VRM vào CPU.', set: { open: false, flows: true } },
    ],
    parts: [
      { id: 'cpu', label: 'CPU', name: 'CPU (bộ xử lý)', does: 'Lấy lệnh từ bộ nhớ, giải mã, thực hiện, rồi sang lệnh kế tiếp. Trong một con chip có nhiều nhân, mỗi nhân chạy riêng.', fact: 'Nhân 3 GHz: một nhịp dài khoảng 0,3 ns.' },
      { id: 'core', label: 'Nhân', name: 'Nhân (core)', does: 'Nơi lệnh thật sự chạy. Mỗi lúc một nhân chạy một thread, hoặc hai nếu có siêu phân luồng.', fact: 'Máy chủ thường có vài chục nhân.' },
      { id: 'l1', label: 'L1', name: 'Cache L1', does: 'Bộ nhớ nhỏ nhất và gần nhân nhất. Mỗi nhân có riêng một cái.', fact: 'Khoảng 1 ns, vài chục KB.' },
      { id: 'l2', label: 'L2', name: 'Cache L2', does: 'Lớn hơn và chậm hơn L1 một chút, thường vẫn riêng cho từng nhân.', fact: 'Khoảng 4 ns, cỡ 1 MB.' },
      { id: 'l3', label: 'L3', name: 'Cache L3', does: 'Các nhân dùng chung. Đây là chặng cuối trước khi phải ra RAM.', fact: 'Khoảng 15 ns, vài chục MB.' },
      { id: 'ram', label: 'RAM', name: 'RAM (bộ nhớ chính)', does: 'Giữ code và dữ liệu của mọi chương trình đang chạy. Tắt điện là quên hết.', fact: 'Khoảng 100 ns mỗi lần đọc.' },
      { id: 'ssd', label: 'SSD', name: 'SSD (ổ lưu trữ)', does: 'Giữ file khi tắt máy. Database nằm ở đây, nên mọi dữ liệu quan trọng phải tới được đây.', fact: 'Khoảng 100 µs, chậm hơn RAM cỡ 1.000 lần.' },
      { id: 'nic', label: 'Card mạng', name: 'Card mạng (NIC)', does: 'Đổi gói tin thành tín hiệu trên dây và ngược lại. Có gói tới, nó báo cho CPU bằng một ngắt (interrupt).', fact: 'Một gói Ethernet thường chở tối đa 1.500 byte.' },
      { id: 'gpu', label: 'GPU', name: 'GPU (bộ xử lý đồ hoạ)', does: 'Hàng nghìn đơn vị tính nhỏ, cùng làm một phép trên nhiều dữ liệu. Hợp với hình ảnh và AI, không hợp với code rẽ nhánh.', fact: 'Backend đặt sân gần như không dùng tới.' },
      { id: 'power', label: 'Nguồn', name: 'Bộ nguồn', does: 'Đầu cắm nguồn 24-pin, 8-pin và dàn VRM hạ điện áp xuống thật thấp cho CPU. Máy chủ thường có hai bộ nguồn, hỏng một vẫn chạy.', fact: 'CPU chạy ở khoảng 1 V.' },
    ],
  },
  {
    id: 'memory-tower',
    title: 'Tháp bộ nhớ',
    hint: 'Càng xuống thấp càng rộng, nhưng càng chậm. Gửi một lần đọc xuống từng tầng để so.',
    steps: [
      { title: 'Đỉnh tháp', text: 'Thanh ghi nằm ngay trong nhân, nên đọc gần như tức thì. Chỗ chứa chỉ vài trăm byte, vì vậy dữ liệu phải ở nơi khác.', focus: ['register', 'l1'], set: { view: 'levels' } },
      { title: 'Ba lớp cache', text: 'L1, L2, L3 giữ bản sao của phần RAM vừa dùng. Chương trình hay dùng lại dữ liệu cũ, nên phần lớn lần đọc dừng ở đây.', focus: ['l1', 'l2', 'l3'], path: ['register', 'l1', 'l2', 'l3'], set: { view: 'levels' } },
      { title: 'Trượt xuống RAM', text: 'Không có trong cache thì phải xuống RAM. Đổi 1 ns thành 1 giây, L1 mất 1 giây còn RAM mất gần 2 phút.', focus: ['l3', 'ram'], path: ['register', 'ram'], set: { view: 'levels' } },
      { title: 'Xuống SSD', text: 'Cùng thang đó, một lần đọc SSD mất hơn một ngày. Đây là lý do database cố giữ dữ liệu nóng trong RAM.', focus: ['ram', 'ssd'], path: ['register', 'ssd'], set: { view: 'levels' } },
      { title: 'Ra mạng', text: 'Gọi một máy khác cùng datacenter mất khoảng 6 ngày theo thang này. Gọi xuyên lục địa mất gần 5 năm.', focus: ['dc', 'wan'], path: ['register', 'wan'], set: { view: 'levels' } },
      { title: 'Đọc cả dòng', text: 'RAM không trả từng số lẻ. Nó trả cả dòng 64 byte, tức 8 số int64 nằm cạnh nhau. Đọc tuần tự thì 7 số sau đã có sẵn.', set: { view: 'lines' } },
    ],
    parts: [
      { id: 'register', label: 'Thanh ghi', name: 'Thanh ghi (register)', does: 'Chỗ nhân đặt các số đang tính.', fact: 'Dưới 1 ns, vài trăm byte.' },
      { id: 'l1', label: 'L1', name: 'Cache L1', does: 'Bản sao của dữ liệu vừa dùng, riêng từng nhân.', fact: 'Cỡ 1 ns, vài chục KB.' },
      { id: 'l2', label: 'L2', name: 'Cache L2', does: 'Lớp đệm thứ hai, lớn hơn L1 vài chục lần.', fact: 'Cỡ 4 ns, khoảng 1 MB.' },
      { id: 'l3', label: 'L3', name: 'Cache L3', does: 'Lớp đệm chung của các nhân.', fact: 'Cỡ 15 ns, vài chục MB.' },
      { id: 'ram', label: 'RAM', name: 'RAM', does: 'Dữ liệu của mọi chương trình đang chạy.', fact: 'Cỡ 100 ns, vài chục GB.' },
      { id: 'ssd', label: 'SSD', name: 'SSD', does: 'Dữ liệu còn lại sau khi tắt máy.', fact: 'Cỡ 100 µs, vài TB.' },
      { id: 'dc', label: 'Cùng datacenter', name: 'Mạng trong một datacenter', does: 'Một vòng đi và về tới máy khác, ví dụ Redis hoặc database.', fact: 'Cỡ 500 µs mỗi vòng.' },
      { id: 'wan', label: 'Xuyên lục địa', name: 'Mạng xuyên lục địa', does: 'Một vòng đi và về giữa hai châu lục. Tốc độ ánh sáng trong cáp là giới hạn, máy mạnh không giúp được.', fact: 'Cỡ 150 ms mỗi vòng.' },
    ],
  },
  {
    id: 'request-journey',
    title: 'Hành trình một request',
    hint: 'Bấm "Đặt sân" trên điện thoại. Đi theo gói tin tới database rồi quay về.',
    steps: [
      { title: 'DNS: hỏi địa chỉ', text: 'Điện thoại biết tên miền nhưng chưa biết IP. Nó hỏi máy chủ DNS, nhận IP, rồi nhớ lại một thời gian.', focus: ['phone', 'router', 'dns'], path: ['phone', 'router', 'isp', 'dns', 'isp', 'router', 'phone'] },
      { title: 'TCP: bắt tay', text: 'Điện thoại gửi SYN, server trả SYN-ACK, điện thoại gửi ACK. Tốn một vòng đi và về trước khi có byte dữ liệu nào.', path: ['phone', 'router', 'isp', 'edge', 'lb', 'edge', 'isp', 'router', 'phone'] },
      { title: 'TLS: khoá đường truyền', text: 'Hai bên trao khoá và điện thoại kiểm tra chứng chỉ của server. TLS 1.3 tốn thêm một vòng nữa.', focus: ['isp', 'edge', 'lb'], path: ['phone', 'router', 'isp', 'edge', 'lb', 'edge', 'isp', 'router', 'phone'] },
      { title: 'HTTP: gửi yêu cầu', text: 'Bây giờ `POST /bookings` mới lên đường. Load balancer chọn một server còn khoẻ rồi chuyển tiếp.', focus: ['edge', 'lb', 'nic'], path: ['phone', 'router', 'isp', 'edge', 'lb', 'nic'] },
      { title: 'Card mạng, kernel, app', text: 'Card mạng báo cho kernel có gói tới. Kernel ghép gói thành dòng byte trong socket, rồi đánh thức goroutine đang chờ.', focus: ['nic', 'kernel', 'app'], path: ['nic', 'kernel', 'app'] },
      { title: 'Database', text: 'App gửi câu SQL và đứng chờ. Trang dữ liệu có trong RAM thì nhanh, không có thì phải đọc SSD.', focus: ['app', 'db'], path: ['app', 'db', 'app'] },
      { title: 'Trả lời', text: 'Phản hồi đi ngược lại đúng đường cũ. Kết nối vẫn mở, nên request sau không phải làm lại DNS, TCP và TLS.', path: ['app', 'kernel', 'nic', 'lb', 'edge', 'isp', 'router', 'phone'] },
    ],
    parts: [
      { id: 'phone', label: 'Điện thoại', name: 'Điện thoại', does: 'App gọi API, hệ điều hành cắt yêu cầu thành các gói IP rồi phát qua Wi-Fi.', fact: 'Wi-Fi yếu có thể thêm hàng chục ms.' },
      { id: 'router', label: 'Router nhà', name: 'Router trong nhà', does: 'Nhận gói từ Wi-Fi, đổi địa chỉ nội bộ thành một IP công khai chung (NAT).', fact: 'Cả nhà thường chung một IP công khai.' },
      { id: 'dns', label: 'DNS', name: 'Máy chủ DNS', does: 'Đổi tên miền thành địa chỉ IP.', fact: 'Câu trả lời được nhớ theo TTL, ví dụ 300 giây.' },
      { id: 'isp', label: 'ISP và cáp biển', name: 'Nhà mạng và cáp quang biển', does: 'Chuyển gói qua nhiều router, rồi qua cáp quang dưới biển nếu server ở nước khác.', fact: 'Ánh sáng trong cáp đi khoảng 200.000 km mỗi giây.' },
      { id: 'edge', label: 'Cửa datacenter', name: 'Cửa vào datacenter', does: 'Router biên và tường lửa nhận gói từ Internet, chặn bớt lưu lượng xấu.', fact: 'Từ đây trở vào, mỗi vòng chỉ cỡ 500 µs.' },
      { id: 'lb', label: 'Load balancer', name: 'Load balancer', does: 'Chọn một server còn khoẻ cho mỗi yêu cầu. TLS thường kết thúc ở đây.', fact: 'Server chết sẽ bị bỏ ra sau vài lần health check.' },
      { id: 'nic', label: 'Card mạng', name: 'Card mạng của server', does: 'Chép gói thẳng vào RAM rồi báo cho kernel.', fact: 'Card 10 Gbit/s chở khoảng 1,2 GB mỗi giây.' },
      { id: 'kernel', label: 'Kernel', name: 'Kernel', does: 'Kiểm tra gói, xếp đúng thứ tự, đặt vào bộ đệm của socket.', fact: 'Mỗi kết nối là một file descriptor.' },
      { id: 'app', label: 'App Go', name: 'Process của app', does: 'Goroutine đọc request, kiểm tra luật đặt sân, gọi database.', fact: 'Lúc chờ database, goroutine nhường nhân cho việc khác.' },
      { id: 'db', label: 'Database', name: 'Database và SSD', does: 'Tìm và ghi dữ liệu. Ghi xong xuống đĩa mới trả lời "đã lưu".', fact: 'Đọc SSD cỡ 100 µs, đọc RAM cỡ 100 ns.' },
    ],
  },
  {
    id: 'dependency-rings',
    title: 'Các vòng phụ thuộc',
    hint: 'Đổi database ở vòng ngoài và xem vòng nào phải sửa. Rồi thử phá luật.',
    steps: [
      { title: 'Lõi: luật nghiệp vụ', text: '`Booking` biết giờ bắt đầu phải trước giờ kết thúc. Nó không biết HTTP hay SQL, nên đổi công nghệ không chạm tới nó.', focus: ['booking'] },
      { title: 'Use case và port', text: '`BookCourt` điều khiển một việc trọn vẹn: kiểm tra trùng rồi lưu. Nó cần lưu, nên tự khai báo interface `BookingRepo`. Đó là port.', focus: ['book-court', 'repo-port'] },
      { title: 'Adapter', text: '`BookingRepo` thật nằm ở vòng adapter và viết SQL. Adapter import lõi, lõi không import adapter.', focus: ['repo-impl', 'http-handler'] },
      { title: 'Vòng ngoài cùng', text: 'Router HTTP và database là chi tiết thay được. Chúng nằm ngoài cùng vì hay đổi nhất.', focus: ['db', 'router'] },
      { title: 'Mũi tên hướng vào', text: 'Mũi tên nghĩa là "import". Thay đổi lan ngược chiều mũi tên, nên lõi không bị kéo theo khi vòng ngoài đổi.' },
    ],
    parts: [
      { id: 'booking', label: 'Booking', name: 'Entities: Booking', does: 'Luật đúng ở mọi nơi, ví dụ một sân không có hai lượt đặt chồng giờ.', fact: 'Không import gì của vòng ngoài.' },
      { id: 'book-court', label: 'BookCourt', name: 'Use case: BookCourt', does: 'Các bước của một việc người dùng muốn làm.', fact: 'Test được bằng repo giả, không cần database.' },
      { id: 'repo-port', label: 'port BookingRepo', name: 'Port: interface BookingRepo', does: 'Lời yêu cầu của use case: "tôi cần ai đó lưu lượt đặt". Người cần khai báo, người làm được thì cài đặt.', fact: 'Port nằm cùng vòng với use case.' },
      { id: 'http-handler', label: 'Handler', name: 'Adapter vào: HTTP handler', does: 'Đọc JSON, gọi use case, đổi kết quả thành status và JSON.', fact: 'Đổi sang gRPC thì chỉ viết thêm adapter này.' },
      { id: 'repo-impl', label: 'Repo', name: 'Adapter ra: cài đặt BookingRepo', does: 'Đổi lời gọi của port thành SQL, và đổi dòng dữ liệu thành Booking.', fact: 'Đổi database thì đây là nơi phải viết lại.' },
      { id: 'router', label: 'net/http', name: 'Framework: router HTTP', does: 'Nhận kết nối và chọn handler.', fact: 'Là chi tiết, không phải kiến trúc.' },
      { id: 'db', label: 'Database', name: 'Công nghệ lưu trữ', does: 'Giữ dữ liệu. Có thể là Postgres, có thể là map trong RAM khi chạy test.', fact: 'Bản trong RAM mất hết khi tắt app.' },
    ],
  },
  {
    id: 'vm-vs-container',
    title: 'Máy ảo và container',
    hint: 'Hai toà nhà cùng phần cứng. Bật thêm từng cái và so RAM, thời gian khởi động.',
    steps: [
      { title: 'Cùng phần cứng', text: 'Hai bên dùng máy giống nhau: CPU, RAM, đĩa. Khác nhau ở chỗ chia máy cho nhiều app như thế nào.', focus: ['hw-vm', 'hw-ct'] },
      { title: 'Hypervisor chia máy', text: 'Hypervisor dựng ra các máy tính giả. Mỗi máy ảo tưởng mình có CPU và RAM riêng.', focus: ['hypervisor'] },
      { title: 'Mỗi máy ảo một kernel', text: 'Trong mỗi máy ảo là một hệ điều hành đầy đủ. An toàn hơn vì cách ly sâu, nhưng tốn RAM và phải khởi động cả hệ điều hành.', focus: ['guest'] },
      { title: 'Container dùng chung kernel', text: 'Container chỉ là process trên cùng một kernel. Không có hệ điều hành thứ hai, nên bật nhanh và nhẹ.', focus: ['kernel', 'ct-app'] },
      { title: 'Runtime chỉ dựng, không chen giữa', text: 'Container runtime nhờ kernel tạo vách rồi khởi động process. Sau đó app gọi thẳng kernel, không đi qua runtime.', focus: ['runtime', 'kernel'], path: ['ct-app', 'kernel'] },
      { title: 'Hai loại vách', text: 'Namespace quyết định process nhìn thấy gì. Cgroup quyết định process dùng được bao nhiêu CPU và RAM.', focus: ['ct-app'], set: { ns: true, cg: true } },
    ],
    parts: [
      { id: 'hw-vm', label: 'Phần cứng', name: 'Phần cứng (bên máy ảo)', does: 'Máy vật lý trong datacenter.', fact: 'Ví dụ ở đây: 16 GB RAM.' },
      { id: 'hypervisor', label: 'Hypervisor', name: 'Hypervisor', does: 'Chia phần cứng thành nhiều máy ảo và giữ chúng tách nhau, có CPU hỗ trợ.', fact: 'Ví dụ: KVM, Hyper-V, ESXi.' },
      { id: 'guest', label: 'Hệ điều hành khách', name: 'Hệ điều hành khách (guest OS)', does: 'Kernel và dịch vụ riêng của từng máy ảo.', fact: 'Trong ví dụ này: 1,5 GB RAM mỗi cái.' },
      { id: 'vm-app', label: 'App', name: 'App trong máy ảo', does: 'Gọi kernel của máy ảo, không biết bên dưới là máy thật hay giả.', fact: 'Chạy được hệ điều hành khác với máy chủ.' },
      { id: 'hw-ct', label: 'Phần cứng ', name: 'Phần cứng (bên container)', does: 'Cùng loại máy với bên kia.', fact: 'Trên cloud, đây thường lại là một máy ảo.' },
      { id: 'kernel', label: 'Một kernel', name: 'Kernel dùng chung', does: 'Phục vụ mọi container. Nó cũng là thứ dựng vách giữa chúng.', fact: 'Kernel có lỗi thì mọi container cùng chịu.' },
      { id: 'runtime', label: 'Container runtime', name: 'Container runtime', does: 'Giải nén image, nhờ kernel tạo namespace và cgroup, rồi chạy process.', fact: 'Ví dụ: containerd và runc.' },
      { id: 'ct-app', label: 'Container', name: 'Container', does: 'Một process và file của nó, bị kernel giới hạn tầm nhìn và tài nguyên.', fact: 'Trong ví dụ này: bật trong 0,5 giây.' },
    ],
  },
  {
    id: 'k8s-cluster',
    title: 'Cụm Kubernetes',
    hint: 'Bạn chỉ ghi điều mình muốn. Phá cụm và xem nó tự sửa về đúng số đó.',
    steps: [
      { title: 'Ghi điều mong muốn', text: 'Bạn gửi "tôi muốn 3 pod" tới API server. API server kiểm tra rồi lưu vào etcd. Lúc này chưa có pod nào chạy.', focus: ['api', 'etcd'], path: ['api', 'etcd'] },
      { title: 'Controller đếm', text: 'Controller so số mong muốn với số đang có. Thiếu thì nó tạo bản ghi pod mới, thừa thì xoá bớt. Nó làm việc này liên tục.', focus: ['controller', 'api'], path: ['controller', 'api'] },
      { title: 'Scheduler chọn chỗ', text: 'Pod mới chưa có node. Scheduler xem node nào đủ CPU và RAM rồi ghi tên node vào pod.', focus: ['scheduler', 'api'], path: ['scheduler', 'api'] },
      { title: 'Kubelet khởi động', text: 'Kubelet trên node thấy có pod giao cho mình. Nó tải image, bật container, rồi báo trạng thái về API server.', focus: ['node-0', 'api'], path: ['api', 'node-0'] },
      { title: 'Service dẫn đường', text: 'Địa chỉ pod đổi liên tục, nên khách gọi qua Service. Service chỉ chuyển request tới pod đã sẵn sàng.', focus: ['service', 'node-0', 'node-1', 'node-2'], path: ['service', 'node-1'] },
      { title: 'Vòng lặp tự sửa', text: 'Không ai ra lệnh "sửa đi". Mỗi phần chỉ so mong muốn với thực tế rồi làm một bước nhỏ. Qua tab "Thử thay đổi" và phá thử.' },
    ],
    parts: [
      { id: 'api', label: 'API server', name: 'API server', does: 'Cửa vào duy nhất. Mọi phần khác đọc và ghi trạng thái qua đây.', fact: 'Chỉ API server nói chuyện với etcd.' },
      { id: 'etcd', label: 'etcd', name: 'etcd', does: 'Lưu trạng thái mong muốn và trạng thái thực tế của cả cụm.', fact: 'Dùng Raft, nên thường chạy 3 hoặc 5 bản.' },
      { id: 'scheduler', label: 'Scheduler', name: 'Scheduler', does: 'Chọn node cho pod mới, dựa trên tài nguyên còn trống và luật bạn đặt.', fact: 'Nó chỉ chọn chỗ, không bật container.' },
      { id: 'controller', label: 'Controller', name: 'Controller manager', does: 'Chạy các vòng so sánh: đủ bản sao chưa, node nào ngừng báo cáo.', fact: 'Mất node, mặc định khoảng 5 phút sau pod mới bị đuổi.' },
      { id: 'node-0', label: 'Node 1', name: 'Worker node 1', does: 'Máy chạy pod. Kubelet trên đó nhận việc và báo cáo sức khoẻ.', fact: 'Ví dụ này: tối đa 4 pod mỗi node.' },
      { id: 'node-1', label: 'Node 2', name: 'Worker node 2', does: 'Giống node 1. Pod được rải ra để một node chết không kéo sập tất cả.', fact: 'Pod không chuyển nhà, nó bị xoá rồi tạo cái mới.' },
      { id: 'node-2', label: 'Node 3', name: 'Worker node 3', does: 'Giống node 1. Khi node khác chết, nó nhận thêm pod nếu còn chỗ.', fact: 'Hết chỗ thì pod nằm ở trạng thái Pending.' },
      { id: 'service', label: 'Service', name: 'Service', does: 'Một địa chỉ cố định đứng trước các pod, chia request cho pod sẵn sàng.', fact: 'Readiness probe trượt thì pod bị bỏ ra.' },
    ],
  },
  {
    id: 'cloud-datacenter',
    title: 'Bên trong cloud',
    hint: 'Phóng to dần từ bản đồ vùng xuống con CPU đang chạy app của bạn.',
    steps: [
      { title: 'Region', text: 'Bạn chọn một region, ví dụ Singapore cho người dùng Việt Nam. Gần người dùng thì mỗi vòng mạng ngắn hơn.', focus: ['region'], set: { view: 'zones' } },
      { title: 'Zone', text: 'Trong region có nhiều zone. Mỗi zone có điện và mạng riêng, để sự cố ở một zone khó lan sang zone khác.', focus: ['az-0', 'az-1', 'az-2'], set: { view: 'zones' } },
      { title: 'Toà nhà', text: 'Zone là một hoặc vài toà nhà datacenter. Bên trong là các dãy tủ rack, điện dự phòng và máy lạnh.', focus: ['building'], set: { view: 'zones' } },
      { title: 'Rack', text: 'Mỗi rack xếp nhiều server chồng lên nhau. Cả rack thường chung nguồn điện và switch, nên có thể mất cùng lúc.', focus: ['rack'], set: { view: 'zones' } },
      { title: 'Server', text: 'Kéo một server ra: CPU, RAM, card mạng, giống máy của bạn nhưng nhiều nhân hơn. Nhiều khách hàng dùng chung một máy này.', focus: ['server'], set: { view: 'zones' } },
      { title: 'Hypervisor và máy ảo', text: 'Hypervisor chia server thành các máy ảo và giữ khách này tách khỏi khách kia. Container của bạn chạy trong một máy ảo.', focus: ['vm'], set: { view: 'zones' } },
      { title: 'Tới CPU', text: 'Cuối cùng vẫn là một nhân CPU chạy lệnh máy của app. Cloud là máy của người khác, có thêm API để thuê theo giây.', focus: ['cpu'], set: { view: 'zones' } },
    ],
    parts: [
      { id: 'region', label: 'Region', name: 'Region (vùng)', does: 'Một khu vực địa lý, ví dụ asia-southeast1 ở Singapore.', fact: 'Từ Việt Nam tới Singapore cỡ vài chục ms mỗi vòng.' },
      { id: 'az-0', label: 'Zone A', name: 'Zone A', does: 'Nhóm datacenter có điện, làm mát và mạng riêng.', fact: 'Giữa các zone cỡ 1 ms mỗi vòng.' },
      { id: 'az-1', label: 'Zone B', name: 'Zone B', does: 'Đặt bản chạy ở đây để zone A mất điện app vẫn sống.', fact: 'Dữ liệu qua lại giữa các zone thường tính tiền.' },
      { id: 'az-2', label: 'Zone C', name: 'Zone C', does: 'Zone thứ ba giúp các hệ cần quá bán vẫn đủ phiếu.', fact: '3 zone, mất 1 vẫn còn 2/3.' },
      { id: 'building', label: 'Datacenter', name: 'Toà nhà datacenter', does: 'Giữ điện, lạnh và an ninh cho hàng nghìn server.', fact: 'Có máy phát và pin dự phòng.' },
      { id: 'rack', label: 'Rack', name: 'Rack (tủ máy)', does: 'Khung sắt xếp server, có nguồn và switch chung.', fact: 'Tủ chuẩn cao 42U, một server thường 1U hoặc 2U.' },
      { id: 'server', label: 'Server', name: 'Server vật lý', does: 'Máy thật chạy nhiều máy ảo của nhiều khách.', fact: 'Thường vài chục tới hơn một trăm nhân.' },
      { id: 'vm', label: 'Máy ảo', name: 'Máy ảo và container', does: 'Phần máy bạn thuê. Container của bạn chạy bên trong.', fact: 'Dịch vụ serverless giấu lớp này khỏi bạn.' },
      { id: 'cpu', label: 'CPU ', name: 'CPU', does: 'Nơi app thật sự chạy.', fact: '1 vCPU thường là một luồng của nhân, không phải cả nhân.' },
    ],
  },
  {
    id: 'load-balancer-3d',
    title: 'Load balancer và hàng chờ',
    hint: 'Đổi số server, tốc độ request và thuật toán. Nhìn hàng chờ dài ra hay ngắn lại.',
    steps: [
      { title: 'Một cửa vào', text: 'Người dùng chỉ biết một địa chỉ. Load balancer nhận mọi request rồi chọn một server cho từng cái.', focus: ['lb'] },
      { title: 'Hàng chờ', text: 'Server đang bận thì request xếp hàng. Bạn thấy app chậm thường là do đứng chờ, không phải do xử lý lâu.', focus: ['server-0', 'server-1'], path: ['lb', 'server-0'] },
      { title: 'Round robin', text: 'Chia lần lượt: 1, 2, 3, rồi lại 1. Đơn giản và công bằng về số lượng, nhưng không biết server nào đang ngập.', path: ['lb', 'server-1'], set: { algo: 'rr' } },
      { title: 'Ít kết nối nhất', text: 'Gửi tới server đang giữ ít request nhất. Server chậm giữ request lâu hơn, nên tự nhiên nhận ít hơn.', path: ['lb', 'server-2'], set: { algo: 'least' } },
      { title: 'Health check', text: 'Load balancer gọi thử từng server đều đặn. Trượt vài lần liên tiếp thì server bị bỏ khỏi danh sách.', focus: ['lb', 'server-0'], path: ['lb', 'server-0', 'lb'] },
    ],
    parts: [
      { id: 'lb', label: 'Load balancer', name: 'Load balancer', does: 'Nhận request và chọn server. Nó cũng hỏng được, nên thường chạy ít nhất hai bản.', fact: 'Ví dụ này: 1 nhịp là 100 ms.' },
      { id: 'server-0', label: 'Server 1', name: 'Server 1', does: 'Xử lý request theo thứ tự tới. Đây là server bạn làm chậm hoặc tắt trong phần thử.', fact: 'Khoẻ: 1 request mỗi nhịp. Chậm: 4 nhịp mới xong 1.' },
      { id: 'server-1', label: 'Server 2', name: 'Server 2', does: 'Bản sao giống hệt server 1, không giữ dữ liệu riêng.', fact: 'Phiên đăng nhập nên nằm ở kho chung, không ở server.' },
      { id: 'server-2', label: 'Server 3', name: 'Server 3', does: 'Thêm một bản để mất một server vẫn đủ sức (N+1).', fact: 'Hàng ở đây chứa tối đa 10 request, đầy thì từ chối.' },
    ],
  },
  {
    id: 'hash-ring',
    title: 'Vòng băm',
    hint: 'Thêm hoặc bớt một node và đếm số khoá phải chuyển nhà.',
    steps: [
      { title: 'Khoá thành vị trí', text: 'Hàm băm đổi mỗi khoá, ví dụ `san-42`, thành một điểm cố định trên vòng. Cùng khoá luôn ra cùng điểm.', set: { mode: 'ring' } },
      { title: 'Node cũng lên vòng', text: 'Băm tên node để có vị trí của nó. Đi từ khoá theo chiều mũi tên, gặp node nào đầu tiên thì node đó giữ khoá.', focus: ['ring'], set: { mode: 'ring' } },
      { title: 'Node ảo', text: 'Một node chỉ có một điểm thì cung dài ngắn rất lệch. Cho mỗi node nhiều điểm rải khắp vòng, tải sẽ đều hơn.', focus: ['vnode'], set: { mode: 'ring', vnodes: 24 } },
      { title: 'Vì sao không dùng modulo', text: '`hash % 4` đổi thành `hash % 5` thì gần như mọi khoá ra số khác. Dữ liệu phải chuyển ồ ạt đúng lúc hệ thống đang quá tải.', set: { mode: 'modulo' } },
      { title: 'Xem tải từng node', text: 'Các cột ở giữa đếm số khoá mỗi node đang giữ. Cột quá cao nghĩa là node đó nóng.', focus: ['load'], set: { mode: 'ring' } },
    ],
    parts: [
      { id: 'ring', label: 'Vòng băm', name: 'Vòng băm', does: 'Toàn bộ giá trị băm, uốn thành vòng để hết cuối lại về đầu.', fact: 'Ở đây có 2^32 vị trí.' },
      { id: 'vnode', label: 'Node ảo', name: 'Node ảo', does: 'Một trong nhiều điểm của cùng một node thật.', fact: 'Hệ thật thường dùng từ vài chục tới vài trăm điểm mỗi node.' },
      { id: 'keys', label: 'Khoá', name: 'Khoá', does: 'Dữ liệu cần chia, ví dụ mã sân. Màu của khoá là màu node đang giữ nó.', fact: 'Cảnh này có 160 khoá.' },
      { id: 'load', label: 'Tải', name: 'Tải mỗi node', does: 'Số khoá mỗi node đang giữ.', fact: 'Thêm node thứ n thì lý tưởng chỉ 1/n số khoá phải chuyển.' },
    ],
  },
  {
    id: 'leader-election',
    title: 'Bầu leader',
    hint: 'Tắt leader hoặc cắt mạng 2|3. Xem phía nào ghi được, phía nào không.',
    steps: [
      { title: 'Một leader', text: 'Mọi lệnh ghi đi qua leader. Leader gửi heartbeat đều đặn, để các node khác biết không cần bầu lại.', focus: ['s0', 's1', 's2'], path: ['s0', 's1'] },
      { title: 'Ghi vào log', text: 'Leader ghi lệnh vào log của nó rồi chép sang các node khác. Có 3/5 bản thì lệnh được commit, tức không mất nữa.', path: ['s0', 's2'] },
      { title: 'Vì sao cần quá bán', text: 'Hai nhóm quá bán bất kỳ của 5 node luôn chung ít nhất một node. Node chung đó nhớ điều đã commit, nên leader mới không quên.', focus: ['s0', 's1', 's2', 's3', 's4'] },
      { title: 'Term', text: 'Mỗi cuộc bầu tăng term lên một. Mỗi node chỉ bỏ một phiếu trong một term, nên một term có nhiều nhất một leader.', focus: ['s0'] },
      { title: 'Leader cũ tự lùi', text: 'Leader bị cắt mạng vẫn tưởng mình là leader. Khi nối lại, nó thấy term cao hơn và lùi về follower. Qua tab "Thử thay đổi" để làm việc này.' },
    ],
    parts: [0, 1, 2, 3, 4].map((i) => ({
      id: `s${i}`,
      label: `S${i + 1}`,
      name: `Node S${i + 1}`,
      does: 'Giữ một bản sao của log. Có thể là follower, ứng viên hoặc leader. Khối xanh là mục đã commit, khối vàng là mục chưa.',
      fact: i === 0 ? 'Cảnh bắt đầu với S1 là leader ở term 1.' : 'Chờ quá lâu không có heartbeat thì node tự ứng cử.',
    })),
  },
  {
    id: 'browser-layers',
    title: 'Trình duyệt dựng trang',
    hint: 'Đi từ chữ HTML tới điểm ảnh. Đổi một thứ trên hộp xác nhận và xem tầng nào phải làm lại.',
    steps: [
      { title: 'Nhận HTML', text: 'Server trả về chữ. Trình duyệt chưa vẽ được gì từ chuỗi ký tự này, nó phải đọc và phân tích trước.', focus: ['html'], set: { change: 'none' } },
      { title: 'Dựng cây DOM', text: 'Mỗi thẻ thành một nút, thẻ lồng nhau thành nút cha và nút con. JavaScript đọc và sửa trang qua cây này.', focus: ['html', 'dom'], path: ['html', 'dom'], set: { change: 'none' } },
      { title: 'Tính style', text: 'Trình duyệt đối chiếu CSS với từng nút và chốt giá trị cuối cùng: màu gì, chữ cỡ nào, có hiện không.', focus: ['style'], path: ['dom', 'style'], set: { change: 'none' } },
      { title: 'Bố cục (layout)', text: 'Tính mỗi hộp rộng cao bao nhiêu và nằm ở đâu. Một hộp đổi kích thước có thể đẩy các hộp khác.', focus: ['layout'], path: ['style', 'layout'], set: { change: 'none' } },
      { title: 'Vẽ (paint)', text: 'Ghi ra danh sách lệnh vẽ: nền, viền, chữ, bóng. Lúc này đã có màu, nhưng các lớp chưa chồng lên nhau.', focus: ['paint'], path: ['layout', 'paint'], set: { change: 'none' } },
      { title: 'Ghép lớp (composite)', text: 'Một số phần được vẽ thành lớp riêng. Hộp xác nhận nằm trên trang vì `z-index` của nó cao hơn.', focus: ['composite'], path: ['paint', 'composite'], set: { change: 'none' } },
      { title: 'Ra điểm ảnh', text: 'Card đồ hoạ xếp các lớp theo đúng thứ tự và hiện lên màn hình. Qua tab "Thử thay đổi" để xem một thay đổi tốn bao nhiêu tầng.', set: { change: 'none' } },
    ],
    parts: [
      { id: 'html', label: 'HTML', name: 'Mã HTML', does: 'Chữ server gửi về, mô tả nội dung và cấu trúc trang.', fact: 'Trình duyệt phân tích HTML dần dần, không đợi tải xong cả file.' },
      { id: 'dom', label: 'Cây DOM', name: 'Cây DOM', does: 'Bản trang dưới dạng cây đối tượng trong bộ nhớ.', fact: 'DOM có thể khác file HTML, vì JavaScript sửa được nó.' },
      { id: 'style', label: 'Style', name: 'Style đã tính', does: 'Giá trị CSS cuối cùng của từng phần tử sau khi áp mọi luật.', fact: 'Phần tử `display: none` không có hộp trong bố cục.' },
      { id: 'layout', label: 'Bố cục', name: 'Bố cục (layout)', does: 'Vị trí và kích thước của từng hộp.', fact: 'Đổi width, height, margin hay cỡ chữ thường phải tính lại bố cục.' },
      { id: 'paint', label: 'Vẽ', name: 'Vẽ (paint)', does: 'Biến các hộp thành lệnh vẽ màu, chữ, viền và bóng.', fact: 'Đổi màu không đổi kích thước, nên thường chỉ cần vẽ lại.' },
      { id: 'composite', label: 'Ghép lớp', name: 'Ghép lớp (composite)', does: 'Xếp các lớp đã vẽ chồng lên nhau thành hình cuối cùng.', fact: '`transform` và `opacity` trên lớp riêng chỉ cần ghép lại.' },
    ],
  },
  {
    id: 'defense-layers',
    title: 'Phòng thủ nhiều lớp',
    hint: 'Tám lớp quanh dữ liệu đặt sân. Tắt từng lớp, gửi một sự cố và xem nó dừng ở đâu.',
    steps: [
      { title: 'Cửa ngoài: CDN và WAF', text: 'Nhận request trước server của bạn. Nó chặn bớt lưu lượng quá nhiều và các mẫu xấu đã biết.', focus: ['edge'] },
      { title: 'TLS', text: 'Mã hoá đường đi, để người cùng mạng Wi-Fi không đọc hay sửa được dữ liệu.', focus: ['tls'] },
      { title: 'Xác thực', text: 'Trả lời câu "bạn là ai". Mã thứ hai giúp một mật khẩu bị lộ chưa đủ để vào.', focus: ['authn'] },
      { title: 'Phân quyền', text: 'Trả lời câu "bạn được làm gì". Kiểm tra lượt đặt đó có đúng là của người đang gọi, ở mỗi request.', focus: ['authz'] },
      { title: 'Kiểm tra đầu vào', text: 'Chỉ nhận dữ liệu đúng kiểu, đúng độ dài, đúng khoảng. Sai thì từ chối ngay.', focus: ['input'] },
      { title: 'Truy vấn có tham số', text: 'Dữ liệu người dùng đi riêng khỏi câu SQL, nên database không coi nó là lệnh.', focus: ['params'] },
      { title: 'Quyền trong database', text: 'Tài khoản của app chỉ có quyền nó cần. App không cần xoá bảng thì không cho xoá bảng.', focus: ['rights'] },
      { title: 'Sao lưu và log', text: 'Khi mọi lớp trên đều hụt, log cho biết chuyện gì đã xảy ra và bản sao lưu đưa dữ liệu về.', focus: ['backup', 'data'] },
    ],
    parts: [
      { id: 'edge', label: 'CDN và WAF', name: 'CDN và tường lửa ứng dụng (WAF)', does: 'Đứng trước server, lọc và giới hạn lưu lượng.', fact: 'WAF lọc theo mẫu, không thay được việc sửa lỗi trong code.' },
      { id: 'tls', label: 'TLS', name: 'TLS', does: 'Mã hoá và chống sửa dữ liệu trên đường truyền.', fact: 'TLS không bảo vệ dữ liệu sau khi đã tới server.' },
      { id: 'authn', label: 'Xác thực', name: 'Xác thực (authentication)', does: 'Kiểm người gọi đúng là chủ tài khoản.', fact: 'Đăng nhập nhiều yếu tố chặn được phần lớn việc dùng mật khẩu bị lộ.' },
      { id: 'authz', label: 'Phân quyền', name: 'Phân quyền (authorization)', does: 'Kiểm người đó được làm việc này với dữ liệu này.', fact: 'Đăng nhập rồi chưa có nghĩa là được xem lượt đặt của người khác.' },
      { id: 'input', label: 'Kiểm đầu vào', name: 'Kiểm tra đầu vào', does: 'Từ chối dữ liệu không đúng dạng mong đợi.', fact: 'Kiểm ở trình duyệt chỉ để tiện dùng, server phải kiểm lại.' },
      { id: 'params', label: 'Truy vấn tham số', name: 'Truy vấn có tham số', does: 'Gửi câu lệnh và dữ liệu tách riêng cho database.', fact: 'Đây là cách chính để chống SQL injection.' },
      { id: 'rights', label: 'Quyền DB', name: 'Quyền trong database', does: 'Giới hạn tài khoản của app vào đúng bảng và đúng thao tác.', fact: 'Quyền tối thiểu làm nhỏ thiệt hại khi app bị chiếm.' },
      { id: 'backup', label: 'Sao lưu và log', name: 'Sao lưu và log', does: 'Giữ bản sao để khôi phục và dấu vết để điều tra.', fact: 'Bản sao lưu chưa khôi phục thử thì chưa biết có dùng được không.' },
      { id: 'data', label: 'Dữ liệu đặt sân', name: 'Dữ liệu đặt sân', does: 'Thứ cần bảo vệ: ai đặt sân nào, lúc nào, số điện thoại gì.', fact: 'Không thu thập dữ liệu thì không thể làm lộ nó.' },
    ],
  },
  gitGraph,
  processThreads,
  diskStorage,
  dataStructures,
  objectBlocks,
  mvcRequest,
  btreeIndex,
  mvccRows,
  authFlow,
  eventLoop,
  renderPipeline,
  cacheLayers,
  messageQueue,
  trafficGuard,
  apiContract,
  cryptoKeys,
  attackPaths,
  deliveryPipeline,
  observability,
  replicationLog,
  llmAgent,
];

export const textOf = (id: string): SceneText | undefined => TEXTS.find((t) => t.id === id);
export const SCENES = TEXTS.map(({ id, title, hint }) => ({ id, title, hint }));
