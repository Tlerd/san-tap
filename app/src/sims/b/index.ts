import type { SimDef } from '../types';
import { CacheStampede } from './cache-stampede';
import { CircuitBreaker } from './circuit-breaker';
import { IdempotencyKey } from './idempotency-key';
import { LeaseFencing } from './lease-fencing';
import { OutboxCrash } from './outbox-crash';
import { PartitionLog } from './partition-log';
import { QueueLatency } from './queue-latency';
import { QuorumRw } from './quorum-rw';
import { ReplicationLag } from './replication-lag';
import { RetryStorm } from './retry-storm';
import { SagaFlow } from './saga-flow';
import { TokenBucket } from './token-bucket';

export const SIMS: SimDef[] = [
  { id: 'retry-storm', title: 'Retry storm', hint: 'Chọn chính sách retry và xem server có đứng dậy được không.', Component: RetryStorm },
  { id: 'idempotency-key', title: 'Idempotency key', hint: 'Chọn chỗ hỏng khi thanh toán và đếm số lần khách bị trừ tiền.', Component: IdempotencyKey },
  { id: 'outbox-crash', title: 'Dual write và outbox', hint: 'Cho process sập giữa chừng và xem thông báo bị mất, ma hay trùng.', Component: OutboxCrash },
  { id: 'lease-fencing', title: 'Lease và fencing token', hint: 'Cho worker dừng lâu hơn lease rồi để nó ghi.', Component: LeaseFencing },
  { id: 'queue-latency', title: 'Hàng đợi và latency', hint: 'Tăng tải tới gần 100% và xem p99.', Component: QueueLatency },
  { id: 'cache-stampede', title: 'Cache stampede', hint: 'Cho key nóng hết hạn và đếm query vào database.', Component: CacheStampede },
  { id: 'token-bucket', title: 'Token bucket', hint: 'Bắn dồn request và so với fixed window.', Component: TokenBucket },
  { id: 'circuit-breaker', title: 'Circuit breaker và bulkhead', hint: 'Làm dependency chậm và xem thread bị giữ.', Component: CircuitBreaker },
  { id: 'partition-log', title: 'Partition và consumer group', hint: 'Chỉnh partition, consumer và gửi một message độc.', Component: PartitionLog },
  { id: 'saga-flow', title: 'Saga và bù trừ', hint: 'Làm một bước thất bại và xem lệnh bù chạy ngược.', Component: SagaFlow },
  { id: 'replication-lag', title: 'Replication lag', hint: 'Ghi rồi đọc ngay từ replica.', Component: ReplicationLag },
  { id: 'quorum-rw', title: 'Quorum đọc và ghi', hint: 'Chỉnh N, R, W và tìm lần đọc cũ.', Component: QuorumRw },
];
