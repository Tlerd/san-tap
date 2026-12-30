/** Logic thuần cho cảnh `delivery-pipeline`: Dockerfile layers, CI/CD, chuỗi cung ứng SLSA và Terraform IaC. */

export type PipeMode = 'dockerfile' | 'cicd' | 'supply' | 'terraform';
export type DockerChange = 'code' | 'deps' | 'base';
export type DeployStrategy = 'canary' | 'rollback';
export type SupplyThreat = 'install-script' | 'tampered-artifact';
export type TfChange = 'tier-inplace' | 'region-replace' | 'console-drift';

export type Station = 'source' | 'builder' | 'ci' | 'registry' | 'terraform' | 'cloud';
export type Tone = 'court' | 'mark' | 'red';
export type LayerState = 'cache' | 'rebuilt' | 'idle';

export type PipeStep = {
  from: Station;
  to: Station;
  route: string;
  reverse?: boolean;
  alert?: boolean;
  label: string;
  say: string;
  tone: Tone;
};

export type PipeState = {
  mode: PipeMode;
  change: DockerChange;
  orderOptimized: boolean;
  multiStage: boolean;
  strategy: DeployStrategy;
  expandContract: boolean;
  threat: SupplyThreat;
  verifyAll: boolean;
  tfChange: TfChange;
  preventDestroy: boolean;
  flows: boolean;
  pos: number;
};

const MODES: PipeMode[] = ['dockerfile', 'cicd', 'supply', 'terraform'];
const DCHANGES: DockerChange[] = ['code', 'deps', 'base'];
const STRATS: DeployStrategy[] = ['canary', 'rollback'];
const THREATS: SupplyThreat[] = ['install-script', 'tampered-artifact'];
const TFCHANGES: TfChange[] = ['tier-inplace', 'region-replace', 'console-drift'];

const pick = <T extends string>(v: unknown, list: readonly T[], fb: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fb;

export function init(props: Record<string, unknown> = {}): PipeState {
  return {
    mode: pick(props.mode, MODES, 'dockerfile'),
    change: pick(props.change, DCHANGES, 'code'),
    orderOptimized: props.orderOptimized === true,
    multiStage: props.multiStage === true,
    strategy: pick(props.strategy, STRATS, 'rollback'),
    expandContract: props.expandContract === true,
    threat: pick(props.threat, THREATS, 'tampered-artifact'),
    verifyAll: props.verifyAll === true,
    tfChange: pick(props.tfChange, TFCHANGES, 'region-replace'),
    preventDestroy: props.preventDestroy === true,
    flows: props.flows !== false,
    pos: typeof props.pos === 'number' && props.pos >= 0 ? Math.floor(props.pos) : 0,
  };
}

/** Tính trạng thái 5 layer của Dockerfile (0: FROM, 1: WORKDIR, 2: COPY/deps, 3: deps/COPY, 4: go build). */
export function dockerLayers(s: PipeState): { states: LayerState[]; rebuilt: number; seconds: number; sizeMb: number } {
  // Thứ tự chưa tối ưu: 0=FROM, 1=WORKDIR, 2=COPY . ., 3=go mod download, 4=go build
  // Thứ tự tối ưu:      0=FROM, 1=WORKDIR, 2=COPY go.mod + download, 3=COPY . ., 4=go build
  let firstMiss = 5;
  if (s.change === 'base') firstMiss = 0;
  else if (s.change === 'deps') firstMiss = 2;
  else if (s.change === 'code') firstMiss = s.orderOptimized ? 3 : 2;

  const states: LayerState[] = [0, 1, 2, 3, 4].map((i) => (i < firstMiss ? 'cache' : 'rebuilt'));
  const rebuilt = states.filter((x) => x === 'rebuilt').length;
  // Số ví dụ minh họa: tải lại go mod tốn nhiều nhất
  const seconds =
    s.change === 'base'
      ? 260
      : s.change === 'deps'
        ? 230
        : s.orderOptimized
          ? 25
          : 220;
  const sizeMb = s.multiStage ? 18 : 820;
  return { states, rebuilt, seconds, sizeMb };
}

export function pipeSteps(s: PipeState): PipeStep[] {
  if (s.mode === 'dockerfile') return dockerSteps(s);
  if (s.mode === 'cicd') return cicdSteps(s);
  if (s.mode === 'supply') return supplySteps(s);
  return terraformSteps(s);
}

function dockerSteps(s: PipeState): PipeStep[] {
  const info = dockerLayers(s);
  return [
    {
      from: 'source',
      to: 'builder',
      route: 'src-build',
      label: s.change === 'code' ? 'sửa 1 dòng .go' : s.change === 'deps' ? 'đổi go.mod' : 'đổi base image',
      tone: 'mark',
      say:
        s.change === 'code'
          ? 'Build context gửi mã nguồn mới vào tháp layer (nhờ .dockerignore loại bỏ .git và .env).'
          : s.change === 'deps'
            ? 'Thư viện go.mod thay đổi nên bước tải thư viện phải chạy lại.'
            : 'Base image đổi: khóa cache gốc thay đổi, kéo theo toàn bộ layer phía trên phải dựng lại.',
    },
    {
      from: 'builder',
      to: 'ci',
      route: 'build-ci',
      label: `build lại ${info.rebuilt}/5 layer`,
      tone: info.rebuilt <= 2 ? 'court' : 'mark',
      say:
        s.change === 'code' && !s.orderOptimized
          ? `Vì COPY . . đứng trước go mod download, sửa một chữ làm trượt cache từ layer 2 (tốn ~${info.seconds} giây ví dụ).`
          : `Đặt thứ ít đổi lên trên giữ được ${5 - info.rebuilt}/5 layer từ cache, chỉ build lại ${info.rebuilt} layer (~${info.seconds} giây ví dụ).`,
    },
    {
      from: 'ci',
      to: 'registry',
      route: 'ci-reg',
      label: s.multiStage ? `image gọn ${info.sizeMb} MB` : `image kèm SDK ${info.sizeMb} MB`,
      tone: s.multiStage ? 'court' : 'mark',
      say: s.multiStage
        ? 'Multi-stage chỉ chép đúng file binary sang nền distroless không có shell, chạy bằng USER không phải root.'
        : 'Image một giai đoạn mang theo cả bộ công cụ Go (~820 MB ví dụ), kéo về chậm và nhiều gói thừa.',
    },
  ];
}

function cicdSteps(s: PipeState): PipeStep[] {
  const out: PipeStep[] = [
    {
      from: 'source',
      to: 'builder',
      route: 'src-build',
      label: 'build một lần theo SHA',
      tone: 'mark',
      say: 'Pipeline chỉ build một artifact duy nhất gắn tag theo mã commit SHA, không build lại ở production.',
    },
    {
      from: 'builder',
      to: 'ci',
      route: 'build-ci',
      label: 'job test + OIDC',
      tone: 'mark',
      say: 'Job deploy có needs: test và dùng OIDC lấy giấy chứng nhận ngắn hạn thay vì lưu khóa dài hạn.',
    },
    {
      from: 'ci',
      to: 'registry',
      route: 'ci-reg',
      label: 'lưu bản v2 bất biến',
      tone: 'court',
      say: 'Artifact v2 đã qua test được đẩy vào registry sẵn sàng triển khai.',
    },
  ];

  if (s.strategy === 'canary') {
    out.push({
      from: 'registry',
      to: 'cloud',
      route: 'reg-cloud',
      label: 'canary 5% vào v2',
      tone: s.expandContract ? 'court' : 'mark',
      say: s.expandContract
        ? 'Chuyển 5% traffic sang v2 trong khi 95% vẫn ở v1. Cả hai bản đọc/ghi chung database trơn tru nhờ schema tương thích.'
        : 'Chuyển 5% traffic sang v2: cả hai phiên bản cùng chạm một database, cần giữ schema tương thích ngược.',
    });
    return out;
  }

  // rollback
  if (s.expandContract) {
    out.push({
      from: 'registry',
      to: 'cloud',
      route: 'reg-cloud',
      label: 'rollback về v1 an toàn',
      tone: 'court',
      say: 'Phát hiện lỗi ở v2, chuyển 100% traffic về revision v1 trong vài giây. Cột cũ vẫn còn (expand-contract) nên v1 chạy bình thường.',
    });
  } else {
    out.push({
      from: 'registry',
      to: 'cloud',
      route: 'reg-cloud',
      alert: true,
      label: 'rollback hỏng vì mất cột',
      tone: 'red',
      say: 'Rollback đưa code về v1 nhưng database đã đổi tên cột price_k thành price_vnd. Mọi đơn đặt sân đều lỗi.',
    });
  }
  return out;
}

function supplySteps(s: PipeState): PipeStep[] {
  if (s.threat === 'install-script') {
    if (s.verifyAll) {
      return [
        {
          from: 'source',
          to: 'builder',
          route: 'src-build',
          label: 'lockfile + chặn script',
          tone: 'court',
          say: 'Lockfile khóa mã băm và trình quản lý gói chặn install script ngoài danh sách cho phép. Mã độc không chạy được.',
        },
        {
          from: 'builder',
          to: 'ci',
          route: 'build-ci',
          label: 'quét lỗ hổng + SBOM',
          tone: 'court',
          say: 'CI sinh SBOM ghi mọi thư viện bên trong và chạy máy quét lỗ hổng trước khi đóng gói.',
        },
      ];
    }
    return [
      {
        from: 'source',
        to: 'builder',
        route: 'src-build',
        alert: true,
        label: 'postinstall tự chạy',
        tone: 'red',
        say: 'Một thư viện con tầng sâu có install script chạy ngay lúc cài dù code chưa hề import.',
      },
      {
        from: 'builder',
        to: 'ci',
        route: 'build-ci',
        alert: true,
        label: 'lộ token trong job CI',
        tone: 'red',
        say: 'Script chạy với quyền của job CI, đọc token phát hành trong môi trường và tuồn ra ngoài.',
      },
    ];
  }

  // tampered-artifact
  const out: PipeStep[] = [
    {
      from: 'builder',
      to: 'ci',
      route: 'build-ci',
      label: s.verifyAll ? 'ký provenance SLSA' : 'build không ký nguồn gốc',
      tone: s.verifyAll ? 'court' : 'mark',
      say: s.verifyAll
        ? 'Nền tảng CI tính mã băm artifact rồi ký chứng nhận nguồn gốc (SLSA provenance) chứa repo và commit.'
        : 'Artifact được đẩy lên kho mà không kèm chứng nhận nguồn gốc có chữ ký.',
    },
    {
      from: 'ci',
      to: 'registry',
      route: 'ci-reg',
      alert: true,
      label: 'image bị tráo trong kho',
      tone: 'red',
      say: 'Kẻ xấu tráo một image khác cùng tên tag vào registry.',
    },
  ];
  if (s.verifyAll) {
    out.push({
      from: 'registry',
      to: 'cloud',
      route: 'reg-cloud',
      label: 'attestation verify chặn',
      tone: 'court',
      say: 'Bước deploy kiểm chữ ký, mã băm và repo nguồn. Mã băm không khớp provenance nên deploy bị chặn ngay.',
    });
  } else {
    out.push({
      from: 'registry',
      to: 'cloud',
      route: 'reg-cloud',
      alert: true,
      label: 'deploy image giả lên cloud',
      tone: 'red',
      say: 'Không ai kiểm chữ ký lúc deploy, nên image bị tráo chạy thẳng trên production.',
    });
  }
  return out;
}

function terraformSteps(s: PipeState): PipeStep[] {
  const out: PipeStep[] = [
    {
      from: 'cloud',
      to: 'terraform',
      route: 'cloud-tf',
      label: 'khóa state + refresh',
      tone: 'mark',
      say: 'Terraform khóa remote state để hai người không ghi đè nhau, rồi hỏi cloud hiện trạng thật (refresh).',
    },
  ];

  if (s.tfChange === 'tier-inplace') {
    out.push(
      {
        from: 'terraform',
        to: 'cloud',
        route: 'tf-cloud',
        label: 'plan: ~ sửa tại chỗ',
        tone: 'mark',
        say: 'Đổi cấu hình tier chỉ cần sửa tại chỗ (~), không phải xóa database.',
      },
      {
        from: 'terraform',
        to: 'cloud',
        route: 'tf-cloud',
        label: 'apply thành công',
        tone: 'court',
        say: 'Apply cập nhật cỡ máy chủ database an toàn, dữ liệu đặt sân giữ nguyên.',
      },
    );
    return out;
  }

  if (s.tfChange === 'console-drift') {
    out.push(
      {
        from: 'cloud',
        to: 'terraform',
        route: 'cloud-tf',
        alert: true,
        label: 'phát hiện drift từ console',
        tone: 'mark',
        say: 'Có người đã chỉnh tay trên cloud console nên thực tế đi lệch (drift) khỏi file .tf và state.',
      },
      {
        from: 'terraform',
        to: 'cloud',
        route: 'tf-cloud',
        label: 'plan đòi đưa về đúng file',
        tone: 'mark',
        say: 'Đọc plan trước khi gõ apply: hoặc cập nhật file .tf theo chỉnh tay, hoặc apply để trả về như cũ.',
      },
    );
    return out;
  }

  // region-replace
  if (s.preventDestroy) {
    out.push({
      from: 'terraform',
      to: 'cloud',
      route: 'tf-cloud',
      label: 'plan báo -/+ và chặn xóa',
      tone: 'court',
      say: 'Đổi region buộc xóa rồi tạo lại (-/+). Nhờ prevent_destroy và deletion_protection, plan dừng ngay để cứu database.',
    });
  } else {
    out.push(
      {
        from: 'terraform',
        to: 'cloud',
        route: 'tf-cloud',
        alert: true,
        label: 'plan: -/+ forces replacement',
        tone: 'red',
        say: 'Plan in ký hiệu -/+ (xóa database cũ rồi tạo mới ở vùng khác), nhưng người chạy gõ yes không đọc kỹ.',
      },
      {
        from: 'terraform',
        to: 'cloud',
        route: 'tf-cloud',
        alert: true,
        label: 'xóa mất 14.000 lượt đặt',
        tone: 'red',
        say: 'Database cũ cùng dữ liệu thật bị xóa sạch, chỉ còn database trống ở vùng mới.',
      },
    );
  }
  return out;
}

export function step(s: PipeState): PipeState {
  const total = pipeSteps(s).length;
  return { ...s, pos: s.pos >= total ? 0 : s.pos + 1 };
}

export function isSettled(s: PipeState): boolean {
  return s.pos >= pipeSteps(s).length;
}

export type PipeVisual = {
  layers: LayerState[];
  showSlim: boolean;
  stampDown: boolean;
  sealVisible: boolean;
  artifactTone: 'violet' | 'red' | 'court';
  stateLocked: boolean;
  dbGuardVisible: boolean;
  dbTone: 'ink' | 'red' | 'mark' | 'court';
  v1Tone: 'court' | 'red' | 'base3';
  v2Tone: 'violet' | 'court' | 'red' | 'base3';
};

export function visualOf(s: PipeState): PipeVisual {
  const list = pipeSteps(s);
  const done = s.pos >= list.length && list.length > 0;
  const dInfo = dockerLayers(s);
  const layers: LayerState[] = s.mode === 'dockerfile' && s.pos >= 2 ? dInfo.states : ['cache', 'cache', 'cache', 'cache', 'cache'];
  const showSlim = s.mode === 'dockerfile' ? s.multiStage : true;
  const stampDown = (s.mode === 'supply' && s.verifyAll && s.pos >= 1) || (s.mode === 'cicd' && s.pos >= 2);
  const sealVisible = s.mode !== 'supply' || s.verifyAll;

  let artifactTone: 'violet' | 'red' | 'court' = 'violet';
  if (s.mode === 'supply' && s.threat === 'tampered-artifact' && s.pos >= 2) {
    artifactTone = 'red';
  } else if (s.mode === 'dockerfile' && done && s.multiStage) {
    artifactTone = 'court';
  }

  const stateLocked = s.mode === 'terraform' && s.pos >= 1;
  const dbGuardVisible = s.mode === 'terraform' ? s.preventDestroy : true;

  let dbTone: 'ink' | 'red' | 'mark' | 'court' = 'ink';
  if (s.mode === 'terraform' && done) {
    if (s.tfChange === 'region-replace' && !s.preventDestroy) dbTone = 'red';
    else if (s.tfChange === 'console-drift') dbTone = 'mark';
    else dbTone = 'court';
  } else if (s.mode === 'cicd' && done && s.strategy === 'rollback' && !s.expandContract) {
    dbTone = 'red';
  }

  let v1Tone: 'court' | 'red' | 'base3' = 'court';
  let v2Tone: 'violet' | 'court' | 'red' | 'base3' = 'violet';
  if (s.mode === 'cicd' && done) {
    if (s.strategy === 'rollback') {
      v1Tone = s.expandContract ? 'court' : 'red';
      v2Tone = 'base3';
    } else {
      v1Tone = 'court';
      v2Tone = 'court';
    }
  } else if (s.mode === 'supply' && done && s.threat === 'tampered-artifact' && !s.verifyAll) {
    v2Tone = 'red';
  }

  return {
    layers,
    showSlim,
    stampDown,
    sealVisible,
    artifactTone,
    stateLocked,
    dbGuardVisible,
    dbTone,
    v1Tone,
    v2Tone,
  };
}

export function statusOf(s: PipeState): { text: string; tone: Tone; counters: { label: string; value: string; tone?: Tone }[] } {
  const list = pipeSteps(s);
  const dInfo = dockerLayers(s);
  const counters: { label: string; value: string; tone?: Tone }[] = [
    { label: 'Chặng', value: `${Math.min(s.pos, list.length)}/${list.length}` },
  ];

  if (s.mode === 'dockerfile') {
    counters.push(
      { label: 'Layer phải build lại', value: `${dInfo.rebuilt}/5`, tone: dInfo.rebuilt <= 2 ? 'court' : 'mark' },
      { label: 'Cỡ image ví dụ', value: `${dInfo.sizeMb} MB`, tone: s.multiStage ? 'court' : 'mark' },
    );
  } else if (s.mode === 'cicd') {
    counters.push({
      label: 'Schema DB',
      value: s.expandContract ? 'Tương thích v1 & v2' : 'Đổi thẳng cột',
      tone: s.expandContract ? 'court' : 'red',
    });
  } else if (s.mode === 'supply') {
    counters.push({
      label: 'Kiểm chứng chuỗi',
      value: s.verifyAll ? 'Khóa + chữ ký SLSA' : 'Chưa kiểm',
      tone: s.verifyAll ? 'court' : 'red',
    });
  } else {
    const planLabel = s.tfChange === 'tier-inplace' ? '~ sửa tại chỗ' : s.tfChange === 'console-drift' ? 'drift thực tế' : '-/+ xóa và tạo mới';
    counters.push({
      label: 'Ký hiệu plan',
      value: planLabel,
      tone: s.tfChange === 'region-replace' ? (s.preventDestroy ? 'court' : 'red') : 'mark',
    });
  }

  if (s.pos === 0) {
    const intro: Record<PipeMode, string> = {
      dockerfile: 'Sửa một dòng code rồi bấm Chạy để xem layer nào trượt cache. Sau đó tối ưu thứ tự COPY và bật multi-stage.',
      cicd: 'Bấm Chạy để xem rollback gặp sự cố khi schema đổi thẳng, rồi bật expand-contract để so.',
      supply: 'Bấm Chạy để xem rủi ro từ install script hoặc image bị tráo trong kho, rồi bật khóa và chữ ký SLSA.',
      terraform: 'Bấm Chạy để xem đổi region gây -/+ xóa database, rồi bật prevent_destroy để chặn trước khi apply.',
    };
    return { text: intro[s.mode], tone: 'mark', counters };
  }

  const cur = list[Math.min(s.pos, list.length) - 1];
  return { text: cur.say, tone: cur.tone, counters };
}
