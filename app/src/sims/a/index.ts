import type { SimDef } from '../types';
import BookingStateMachine from './booking-state-machine';
import BtreeLookup from './btree-lookup';
import DependencyRipple from './dependency-ripple';
import DoubleBooking from './double-booking';
import GoroutineScheduler from './goroutine-scheduler';
import ImageLayers from './image-layers';
import LatencyLadder from './latency-ladder';
import MvcFlow from './mvc-flow';
import RollingUpdate from './rolling-update';
import StackHeap from './stack-heap';
import TcpHttpTimeline from './tcp-http-timeline';

export const SIMS: SimDef[] = [
  { id: 'latency-ladder', title: 'Bậc thang độ trễ', hint: 'Đoán SSD chậm hơn RAM bao nhiêu lần, rồi ghép một request.', Component: LatencyLadder },
  { id: 'stack-heap', title: 'Stack và heap trong Go', hint: 'Chạy từng dòng và xem giá trị nào thoát lên heap.', Component: StackHeap },
  { id: 'goroutine-scheduler', title: 'Bộ lập lịch goroutine', hint: 'Đổi số G, P và tỉ lệ chờ IO, xem việc được trộm ra sao.', Component: GoroutineScheduler },
  { id: 'tcp-http-timeline', title: 'Từ DNS tới response', hint: 'Đếm số lượt đi-về của một request HTTPS.', Component: TcpHttpTimeline },
  { id: 'booking-state-machine', title: 'Trạng thái của một booking', hint: 'Bấm sự kiện, thử đi sai luật, rồi bỏ đóng gói.', Component: BookingStateMachine },
  { id: 'dependency-ripple', title: 'Đổi một file, sửa bao nhiêu file', hint: 'So sánh khi có và không có interface.', Component: DependencyRipple },
  { id: 'mvc-flow', title: 'Một request đi qua MVC', hint: 'Theo request "Đặt sân" và thử fat controller.', Component: MvcFlow },
  { id: 'btree-lookup', title: 'B-tree và index', hint: 'Đếm số trang phải đọc, thử index ghép.', Component: BtreeLookup },
  { id: 'double-booking', title: 'Đặt trùng sân', hint: 'Xen kẽ hai transaction và tìm thứ tự gây trùng.', Component: DoubleBooking },
  { id: 'image-layers', title: 'Layer và cache của image', hint: 'Đổi một thứ và xem layer nào build lại.', Component: ImageLayers },
  { id: 'rolling-update', title: 'Rolling update', hint: 'Chỉnh maxSurge, maxUnavailable, readiness và xem request lỗi.', Component: RollingUpdate },
];
