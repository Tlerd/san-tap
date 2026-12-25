# So lộ trình của Sân Tập với các roadmap chuẩn

So ngày 25/12/2026. Bảng này cho biết mỗi chủ đề của roadmap nằm ở bài nào. Mã trong bảng là tên thư mục trong `content/lessons/`.

## Nguồn đã so

- [roadmap.sh](https://roadmap.sh/): [Backend](https://roadmap.sh/backend), [Full Stack](https://roadmap.sh/full-stack), [Frontend](https://roadmap.sh/frontend), [Cyber Security](https://roadmap.sh/cyber-security), [System Design](https://roadmap.sh/system-design), [DevOps](https://roadmap.sh/devops), [Software Architect](https://roadmap.sh/software-architect).
- [OWASP Top 10:2025](https://owasp.org/Top10/2025/) và [OWASP API Security Top 10 2023](https://owasp.org/API-Security/editions/2023/en/0x11-t10/).
- [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/tree/master/5.0/en).
- [System Design Primer](https://github.com/donnemartin/system-design-primer).

Không có một roadmap chính thức cho nghề này. roadmap.sh do cộng đồng viết và được dùng nhiều. OWASP là nguồn chuẩn cho phần bảo mật ứng dụng.

## Backend

| Chủ đề của roadmap | Bài |
|---|---|
| Internet, HTTP, DNS, hosting | `mang`, `request-qua-phan-cung`, `http-server` |
| Ngôn ngữ backend | `go-co-ban` tới `dong-thoi`, `go-nang-cao`, `hieu-nang-go` |
| Git, GitHub | `git-nen`, `git-nhom` |
| Database quan hệ, transaction, ACID, chuẩn hóa | `database-quan-he`, `transaction`, `chuan-hoa`, `mvcc-isolation`, `sql-nang-cao` |
| Index, N+1, ORM, migration | `index`, `toi-uu-truy-van`, `orm-pool-migration` |
| REST, OpenAPI, GraphQL, gRPC | `rest-api`, `hop-dong-api`, `grpc-graphql-webhook`, `grpc-van-hanh`, `graphql-van-hanh` |
| Đăng nhập: cookie, token, JWT, OAuth, OpenID, SAML | `dang-nhap`, `jwt-refresh`, `oauth-oidc`, `xac-thuc-manh` |
| Cache: HTTP, CDN, Redis | `cache`, `khoa-cache-cdn`, `redis` |
| Web server: Nginx và loại tương tự | `linux-server`, `load-balancer` |
| Hash, HTTPS, CORS, CSP, OWASP | chặng `bao-mat-ung-dung` |
| Test: unit, tích hợp, chức năng | `test-tdd`, `test-tich-hop`, `kiem-thu-tai` |
| CI/CD | `cicd`, `helm-gitops`, `terraform-iac` |
| Message broker | `queue-event`, `partition-luu-tru`, `thu-tu-su-kien` |
| Container, Kubernetes | chặng `docker-k8s-cloud` |
| Kiến trúc: monolith, microservice, serverless, service mesh, twelve-factor | `modular-monolith`, `microservice`, `cloud`, `cau-hinh-bi-mat` |
| Search engine | `tim-kiem-toan-van`, `tim-kiem-embedding` |
| Dữ liệu thời gian thực | `thoi-gian-thuc` |
| NoSQL các loại | `nosql`, `redis`, `du-lieu-phan-tich` |
| Replication, sharding, CAP | `replication`, `sharding`, `cap-nhat-quan` |
| Quan sát, profiling | `quan-sat`, `otel-canh-bao`, `hieu-nang-go` |
| Giảm tải: throttling, backpressure, circuit breaker | `rate-limit`, `qua-tai`, `circuit-breaker`, `phong-cho` |
| AI: LLM, RAG, MCP, đầu ra có cấu trúc, viết code cùng AI | chặng `ai-ung-dung`, `tim-kiem-embedding` |

## Front-end và fullstack

| Chủ đề của roadmap | Bài |
|---|---|
| HTML, CSS, JavaScript | `html-ngu-nghia`, `css-bo-cuc`, `js-nen`, `bat-dong-bo-js`, `trinh-duyet-ve` |
| TypeScript | `typescript` |
| Package manager, bundler, linter, formatter | `npm-bundler` |
| Framework | `react-native`, `react-sau`, `du-lieu-server` |
| SSR, SSG | `ssr-nextjs` |
| Test: Vitest, Playwright | `test-giao-dien` |
| Bảo mật web | `xss-csp`, `cors-csrf` |
| Hiệu năng, Lighthouse | `hieu-nang-web` |
| Tiếp cận, đa ngôn ngữ | `tiep-can-da-ngu` |
| PWA, service worker | `offline-pwa` |
| Linux, cloud, tự động hóa, giám sát | `linux-lenh`, `linux-server`, `cloud`, `mang-cloud`, `terraform-iac`, `quan-sat` |

## Bảo mật

| OWASP Top 10:2025 | Bài |
|---|---|
| A01 Broken Access Control | `phan-quyen`, `cors-csrf`, `bao-mat` |
| A02 Security Misconfiguration | `cau-hinh-bi-mat`, `gia-co-ha-tang` |
| A03 Software Supply Chain Failures | `chuoi-cung-ung` |
| A04 Cryptographic Failures | `mat-ma`, `tls-pki` |
| A05 Injection | `injection-sau`, `xss-csp` |
| A06 Insecure Design | `mo-hinh-de-doa`, `chong-lam-dung` |
| A07 Authentication Failures | `xac-thuc-manh`, `jwt-refresh`, `oauth-oidc` |
| A08 Software or Data Integrity Failures | `chuoi-cung-ung`, `grpc-graphql-webhook` |
| A09 Security Logging and Alerting Failures | `log-canh-bao`, `otel-canh-bao` |
| A10 Mishandling of Exceptional Conditions | `log-canh-bao` |

OWASP API Top 10 có bài riêng là `bao-mat-api`. Các chủ đề còn lại nằm ở `tai-len-file`, `ung-pho-su-co`, `du-lieu-ca-nhan`, `kiem-thu-bao-mat` và `llm-bao-mat`.

## Tư duy hệ thống và kiến trúc

| Chủ đề của roadmap | Bài |
|---|---|
| Cách tiếp cận một bài thiết kế | `khung-thiet-ke`, `rang-buoc-adr`, `uoc-luong` |
| Hiệu năng, độ trễ, thông lượng | `qua-tai`, `duoi-cham`, `kiem-thu-tai` |
| Độ sẵn sàng, mức nhất quán | `cap-nhat-quan`, `replication`, `bau-leader` |
| Vòng phản hồi, bão retry | `vong-phan-hoi`, `timeout-retry` |
| DDD, ranh giới, anti-corruption layer | `ddd-ranh-gioi`, `domain-model` |
| Strangler fig, hệ thống cũ | `cai-tao-legacy`, `chuyen-du-lieu` |
| Sự kiện, saga, CQRS | `su-kien-hay-lenh`, `saga-cqrs`, `event-store` |
| Vẽ và viết kiến trúc | `ve-kien-truc` |
| Chi phí | `chi-phi` |
| Bài thiết kế kinh điển | `tk-rut-gon-link`, `tk-tim-quanh-day`, `tk-chat`, `tk-bang-tin`, `tk-thong-bao`, `tk-thanh-toan`, `capstone` |

## Phần cố ý không làm

- **Ngôn ngữ và framework thứ hai** (Java, Python, Vue, Angular). Roadmap chỉ yêu cầu chọn một. Sân Tập chọn Go, TypeScript và React.
- **Từng sản phẩm cùng loại** (Jenkins, GitLab CI, CircleCI). Bài học dạy cơ chế và lấy một sản phẩm làm ví dụ.
- **Kỹ thuật tấn công, dịch ngược, phân tích malware, bảo mật Wi-Fi, chứng chỉ nghề.** Đây là nghề bảo mật chuyên sâu, khác với bảo mật cho người viết web. Bài `kiem-thu-bao-mat` chỉ hướng đi tiếp.
- **Phần mềm doanh nghiệp và khung quản lý** (SAP, TOGAF, PMI) trong roadmap Software Architect. Chúng gắn với từng công ty.
- **Ứng dụng desktop, Flutter, Web Components.** Chúng là hướng rẽ, không phải nền.
