import type { SimDef } from '../types';
import { AccessMatrix } from './access-matrix';
import { CidrSubnet } from './cidr-subnet';
import { CorsCheck } from './cors-check';
import { EnvelopeKeys } from './envelope-keys';
import { FanoutFeed } from './fanout-feed';
import { FeedbackLoop } from './feedback-loop';
import { IncidentTimeline } from './incident-timeline';
import { LlmAgentLoop } from './llm-agent-loop';
import { OauthFlow } from './oauth-flow';
import { ThreatDfd } from './threat-dfd';
import { XssCsp } from './xss-csp';

export const SIMS: SimDef[] = [
  { id: 'threat-dfd', title: 'Mô hình mối đe dọa', hint: 'Chọn một phần tử, đọc câu hỏi STRIDE và bật biện pháp. Điểm rủi ro là thang ví dụ.', Component: ThreatDfd },
  { id: 'envelope-keys', title: 'Envelope encryption và xoay khóa', hint: 'So xoay master key với xoay khóa dữ liệu, rồi xem mất gì thì lộ gì.', Component: EnvelopeKeys },
  { id: 'oauth-flow', title: 'OAuth code flow, PKCE và refresh token', hint: 'Tắt state, PKCE hoặc khớp redirect_uri rồi chạy từng tình huống tấn công. Giá trị chỉ là ký hiệu.', Component: OauthFlow },
  { id: 'access-matrix', title: 'Phân quyền và ma trận test', hint: 'So ba cách kiểm quyền và xem bộ test nào bắt được code thiếu kiểm tra.', Component: AccessMatrix },
  { id: 'xss-csp', title: 'XSS: dữ liệu hay mã', hint: 'Đặt bình luận vào trang và xem trình duyệt hiểu nó là gì. Không chạy gì thật.', Component: XssCsp },
  { id: 'cors-check', title: 'CORS và cookie', hint: 'Chỉnh request và header trả về, xem có preflight, có gửi, có đọc được không. Mô hình rút gọn của Fetch.', Component: CorsCheck },
  { id: 'cidr-subnet', title: 'CIDR và chia subnet', hint: 'Kéo prefix, chia VPC, tìm chồng lấn. Cloud giữ lại vài địa chỉ mỗi subnet.', Component: CidrSubnet },
  { id: 'incident-timeline', title: 'Diễn biến một sự cố', hint: 'Chỉnh ngưỡng cảnh báo, chọn việc cần làm và đo thời gian phát hiện, chặn, hồi phục.', Component: IncidentTimeline },
  { id: 'feedback-loop', title: 'Vòng phản hồi', hint: 'Xem retry giữ hệ thống kẹt sau đợt vọt tải, hoặc autoscaler trễ làm số máy dao động.', Component: FeedbackLoop },
  { id: 'fanout-feed', title: 'Fan-out của bảng tin', hint: 'So ghi sẵn, gom khi đọc và cách lai theo số người theo dõi. Số liệu là ví dụ.', Component: FanoutFeed },
  { id: 'llm-agent-loop', title: 'Vòng lặp của LLM agent', hint: 'Kịch bản viết sẵn: bật tắt giới hạn bước, người duyệt, quyền tối thiểu và chỉ thị ẩn.', Component: LlmAgentLoop },
];
