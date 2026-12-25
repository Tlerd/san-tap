import type { SimDef } from '../types';
import { BigORace } from './big-o-race';
import { BloomFilter } from './bloom-filter';
import { EventLoop } from './event-loop';
import { FlexGrid } from './flex-grid';
import { GeohashGrid } from './geohash-grid';
import { GitGraph } from './git-graph';
import { InvertedIndex } from './inverted-index';
import { IsolationLevels } from './isolation-levels';
import { LruEviction } from './lru-eviction';
import { PermissionBits } from './permission-bits';
import { RealtimeCompare } from './realtime-compare';
import { SsrTimeline } from './ssr-timeline';

export const SIMS: SimDef[] = [
  { id: 'git-graph', title: 'Đồ thị commit và bisect', hint: 'Commit, merge, rebase, reset rồi cứu lại bằng reflog. Chế độ bisect tìm commit lỗi.', Component: GitGraph },
  { id: 'permission-bits', title: 'Quyền file rwx', hint: 'Bật tắt bit rwx, chọn người và hành động, xem lớp nào quyết định. Bỏ qua ACL và setuid.', Component: PermissionBits },
  { id: 'big-o-race', title: 'Đua độ phức tạp', hint: 'Kéo n và so số bước. n lớn được tính bằng công thức.', Component: BigORace },
  { id: 'event-loop', title: 'Event loop', hint: 'Đoán thứ tự in, rồi chạy từng bước qua stack, microtask và task.', Component: EventLoop },
  { id: 'flex-grid', title: 'Flex và grid', hint: 'Đổi chiều rộng, hướng, canh lề, gap hay cột grid và xem box di chuyển cùng CSS.', Component: FlexGrid },
  { id: 'ssr-timeline', title: 'SPA, SSR, SSG và streaming', hint: 'Kéo thời gian mạng, JS và query; so ba mốc trên một trục thời gian.', Component: SsrTimeline },
  { id: 'realtime-compare', title: 'Polling, SSE và WebSocket', hint: 'Cùng một chuỗi sự kiện: đếm request, độ trễ, rồi cho rớt mạng.', Component: RealtimeCompare },
  { id: 'isolation-levels', title: 'Mức cô lập transaction', hint: 'Chạy xen kẽ hai transaction theo PostgreSQL, rút gọn: snapshot và row lock.', Component: IsolationLevels },
  { id: 'lru-eviction', title: 'Eviction: LRU, LFU, TTL', hint: 'Đầy bộ nhớ thì ai bị đuổi. Redis thật chỉ lấy mẫu (LRU xấp xỉ).', Component: LruEviction },
  { id: 'inverted-index', title: 'Inverted index', hint: 'Tách từ, bỏ dấu, giao posting list và chấm điểm đơn giản.', Component: InvertedIndex },
  { id: 'bloom-filter', title: 'Bloom filter', hint: 'Thêm và hỏi; xem false positive và so công thức với tỉ lệ đo được.', Component: BloomFilter },
  { id: 'geohash-grid', title: 'Geohash và ô lân cận', hint: 'Tìm sân gần: một ô thì sót, chín ô rồi lọc khoảng cách. Ô được đơn giản hóa thành lưới vuông.', Component: GeohashGrid },
];
