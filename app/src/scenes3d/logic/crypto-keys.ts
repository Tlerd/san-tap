/** Logic thuần cho cảnh `crypto-keys`: mật mã, kho khóa KMS, xóa dữ liệu cá nhân và tải file an toàn. */

export type CryptoMode = 'crypto' | 'vault' | 'privacy' | 'upload';
export type Primitive = 'hash' | 'hmac' | 'aead' | 'sign';
export type KeyPlace = 'with-db' | 'kms';
export type VaultAction = 'breach' | 'rotate';
export type ErasureMethod = 'soft-delete' | 'erasure-log';
export type UploadDefense = 'extension-only' | 'full-pipeline';
export type FileKind = 'photo' | 'polyglot-html';

export type Station = 'sender' | 'crypto' | 'vault' | 'db' | 'storage' | 'attacker';
export type TokenKind = 'plain' | 'cipher' | 'key' | 'sig' | 'file' | 'alert';
export type Tone = 'court' | 'mark' | 'red';

export type CryptoEvent = {
  from: Station;
  to: Station;
  token: TokenKind;
  label: string;
  say: string;
  tone: Tone;
  route: string;
  reverse?: boolean;
};

export type RecordTone = 'court' | 'mark' | 'red' | 'base3';

export type CryptoState = {
  mode: CryptoMode;
  primitive: Primitive;
  tamper: boolean;
  keyPlace: KeyPlace;
  vaultAction: VaultAction;
  overlap: boolean;
  erasureMethod: ErasureMethod;
  restoreBackup: boolean;
  uploadDefense: UploadDefense;
  fileKind: FileKind;
  flows: boolean;
  pos: number;
};

const MODES: CryptoMode[] = ['crypto', 'vault', 'privacy', 'upload'];
const PRIMS: Primitive[] = ['hash', 'hmac', 'aead', 'sign'];
const PLACES: KeyPlace[] = ['with-db', 'kms'];
const VACTS: VaultAction[] = ['breach', 'rotate'];
const ERASES: ErasureMethod[] = ['soft-delete', 'erasure-log'];
const UDEFS: UploadDefense[] = ['extension-only', 'full-pipeline'];
const FKINDS: FileKind[] = ['photo', 'polyglot-html'];

const pick = <T extends string>(v: unknown, list: readonly T[], fb: T): T =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : fb;

export function init(props: Record<string, unknown> = {}): CryptoState {
  return {
    mode: pick(props.mode, MODES, 'crypto'),
    primitive: pick(props.primitive, PRIMS, 'hmac'),
    tamper: props.tamper === true,
    keyPlace: pick(props.keyPlace, PLACES, 'kms'),
    vaultAction: pick(props.vaultAction, VACTS, 'breach'),
    overlap: props.overlap !== false,
    erasureMethod: pick(props.erasureMethod, ERASES, 'erasure-log'),
    restoreBackup: props.restoreBackup !== false,
    uploadDefense: pick(props.uploadDefense, UDEFS, 'full-pipeline'),
    fileKind: pick(props.fileKind, FKINDS, 'polyglot-html'),
    flows: props.flows !== false,
    pos: typeof props.pos === 'number' && props.pos >= 0 ? Math.floor(props.pos) : 0,
  };
}

export function events(s: CryptoState): CryptoEvent[] {
  if (s.mode === 'crypto') return cryptoEvents(s);
  if (s.mode === 'vault') return vaultEvents(s);
  if (s.mode === 'privacy') return privacyEvents(s);
  return uploadEvents(s);
}

function cryptoEvents(s: CryptoState): CryptoEvent[] {
  if (s.primitive === 'hash') {
    const out: CryptoEvent[] = [
      {
        from: 'sender',
        to: 'crypto',
        token: 'plain',
        label: 'body + SHA-256',
        route: 'sender-crypto',
        tone: 'mark',
        say: 'Cổng thanh toán gửi body kèm SHA-256(body). Hàm băm không dùng khóa bí mật nào.',
      },
    ];
    if (s.tamper) {
      out.push(
        {
          from: 'crypto',
          to: 'attacker',
          token: 'alert',
          label: 'sửa body, băm lại',
          route: 'crypto-attacker',
          tone: 'red',
          say: 'Kẻ gian tự sửa đơn thành "đã trả cọc" rồi tính lại SHA-256 mới cho body giả.',
        },
        {
          from: 'attacker',
          to: 'crypto',
          token: 'alert',
          label: 'SHA-256 mới vẫn khớp',
          route: 'crypto-attacker',
          reverse: true,
          tone: 'red',
          say: 'Server băm lại thấy khớp nên tin luôn. Hash chỉ chứng minh body không vỡ, không chứng minh ai gửi.',
        },
      );
    } else {
      out.push({
        from: 'crypto',
        to: 'db',
        token: 'sig',
        label: 'dấu vân tay khớp',
        route: 'crypto-db',
        tone: 'court',
        say: 'Không ai sửa trên đường đi nên hash khớp. Muốn chống giả mạo, hãy bật thử kẻ gian sửa nội dung.',
      });
    }
    return out;
  }

  if (s.primitive === 'hmac') {
    const out: CryptoEvent[] = [
      {
        from: 'vault',
        to: 'crypto',
        token: 'key',
        label: 'khóa bí mật HMAC',
        route: 'vault-crypto',
        tone: 'mark',
        say: 'Khối mật mã lấy khóa chung từ kho khóa để tính HMAC-SHA256 trên chuỗi thời_điểm.body.',
      },
      {
        from: 'sender',
        to: 'crypto',
        token: 'sig',
        label: 'body + HMAC',
        route: 'sender-crypto',
        tone: 'mark',
        say: 'Webhook gửi đúng byte gốc kèm dấu MAC và thời điểm để chống gửi lại bản cũ.',
      },
    ];
    if (s.tamper) {
      out.push(
        {
          from: 'crypto',
          to: 'attacker',
          token: 'alert',
          label: 'sửa body, thiếu khóa',
          route: 'crypto-attacker',
          tone: 'red',
          say: 'Kẻ gian đổi số tiền nhưng không có khóa bí mật, nên không tạo được mã HMAC khớp.',
        },
        {
          from: 'attacker',
          to: 'crypto',
          token: 'sig',
          label: 'hmac.Equal từ chối',
          route: 'crypto-attacker',
          reverse: true,
          tone: 'court',
          say: 'Server so bằng hmac.Equal trong thời gian cố định và từ chối ngay request giả.',
        },
      );
    } else {
      out.push({
        from: 'crypto',
        to: 'db',
        token: 'sig',
        label: 'xác thực hợp lệ',
        route: 'crypto-db',
        tone: 'court',
        say: 'Thời điểm còn trong cửa sổ cho phép và HMAC khớp. Đơn cọc được ghi vào database.',
      });
    }
    return out;
  }

  if (s.primitive === 'aead') {
    const out: CryptoEvent[] = [
      {
        from: 'vault',
        to: 'crypto',
        token: 'key',
        label: 'DEK + nonce mới',
        route: 'vault-crypto',
        tone: 'mark',
        say: 'AES-GCM dùng khóa dữ liệu cùng một nonce 96 bit ngẫu nhiên mới, không bao giờ lặp.',
      },
      {
        from: 'sender',
        to: 'crypto',
        token: 'cipher',
        label: 'bản mã + thẻ AEAD',
        route: 'sender-crypto',
        tone: 'mark',
        say: 'Nội dung được mã hóa kín, gắn thêm id bản ghi vào AAD để không chép sang đơn khác.',
      },
    ];
    if (s.tamper) {
      out.push(
        {
          from: 'crypto',
          to: 'attacker',
          token: 'alert',
          label: 'đổi 1 byte bản mã',
          route: 'crypto-attacker',
          tone: 'red',
          say: 'Kẻ gian không đọc được số điện thoại, thử lật 1 byte trong bản mã rồi gửi tiếp.',
        },
        {
          from: 'attacker',
          to: 'crypto',
          token: 'sig',
          label: 'GCM báo lỗi xác thực',
          route: 'crypto-attacker',
          reverse: true,
          tone: 'court',
          say: 'Thẻ xác thực AEAD hỏng. Hàm mở khóa trả lỗi ngay, tuyệt đối không trả dữ liệu rác.',
        },
      );
    } else {
      out.push({
        from: 'crypto',
        to: 'db',
        token: 'cipher',
        label: 'lưu bản mã an toàn',
        route: 'crypto-db',
        tone: 'court',
        say: 'Database chỉ giữ bản mã và nonce. Ai chỉ có bản sao đĩa cũng không đọc được nội dung.',
      });
    }
    return out;
  }

  // sign (Ed25519)
  const out: CryptoEvent[] = [
    {
      from: 'vault',
      to: 'crypto',
      token: 'key',
      label: 'khóa riêng Ed25519',
      route: 'vault-crypto',
      tone: 'mark',
      say: 'Chỉ bên phát hành giữ khóa riêng trong kho khóa để ký. Khóa công khai có thể chia rộng rãi.',
    },
    {
      from: 'sender',
      to: 'crypto',
      token: 'sig',
      label: 'dữ liệu + chữ ký số',
      route: 'sender-crypto',
      tone: 'mark',
      say: 'Bất kỳ dịch vụ nào cầm khóa công khai đều kiểm được chữ ký, nhưng tự nó không giả được.',
    },
  ];
  if (s.tamper) {
    out.push(
      {
        from: 'crypto',
        to: 'attacker',
        token: 'alert',
        label: 'chỉ có khóa công khai',
        route: 'crypto-attacker',
        tone: 'red',
        say: 'Kẻ gian có khóa công khai nhưng thiếu khóa riêng, nên sửa dữ liệu là chữ ký sai ngay.',
      },
      {
        from: 'attacker',
        to: 'crypto',
        token: 'sig',
        label: 'chữ ký không khớp',
        route: 'crypto-attacker',
        reverse: true,
        tone: 'court',
        say: 'Bên kiểm dùng khóa công khai phát hiện sai lệch và loại bỏ bản giả ngay lập tức.',
      },
    );
  } else {
    out.push({
      from: 'crypto',
      to: 'db',
      token: 'sig',
      label: 'đúng người đã ký',
      route: 'crypto-db',
      tone: 'court',
      say: 'Chữ ký hợp lệ chứng minh đúng chủ khóa riêng đã phát hành và nội dung còn nguyên vẹn.',
    });
  }
  return out;
}

function vaultEvents(s: CryptoState): CryptoEvent[] {
  if (s.vaultAction === 'breach') {
    if (s.keyPlace === 'with-db') {
      return [
        {
          from: 'crypto',
          to: 'db',
          token: 'cipher',
          label: 'bản mã + .env.bak',
          route: 'crypto-db',
          tone: 'mark',
          say: 'Database đã mã hóa số điện thoại, nhưng file .env.bak chứa master key nằm chung kho.',
        },
        {
          from: 'db',
          to: 'attacker',
          token: 'alert',
          label: 'lấy cả DB và khóa',
          route: 'db-attacker',
          tone: 'red',
          say: 'Người lạ tải được cả bản sao database lẫn file khóa đặt ngay bên cạnh.',
        },
        {
          from: 'attacker',
          to: 'db',
          token: 'alert',
          label: 'mở sạch 4/4 bản ghi',
          route: 'db-attacker',
          reverse: true,
          tone: 'red',
          say: 'Tất cả 4 bản ghi bị giải mã. Để chìa ngay trên cửa tủ thì ổ khóa không còn tác dụng.',
        },
      ];
    }
    return [
      {
        from: 'vault',
        to: 'db',
        token: 'key',
        label: 'gói DEK bằng KEK',
        route: 'vault-db',
        tone: 'mark',
        say: 'Master key (KEK) ở yên trong KMS. Database chỉ lưu bản mã và hai khóa dữ liệu (DEK) đã gói.',
      },
      {
        from: 'db',
        to: 'attacker',
        token: 'cipher',
        label: 'lấy bản sao DB',
        route: 'db-attacker',
        tone: 'mark',
        say: 'Kẻ gian lấy được bản sao database cùng các DEK đã gói, nhưng không chạm tới KMS.',
      },
      {
        from: 'db',
        to: 'attacker',
        token: 'sig',
        label: '0 bản ghi bị lộ',
        route: 'db-attacker',
        tone: 'court',
        say: 'Thiếu KEK trong KMS, mọi DEK đều vô nghĩa. Cả 4 bản ghi vẫn kín hoàn toàn.',
      },
    ];
  }

  // rotate
  if (s.overlap) {
    return [
      {
        from: 'vault',
        to: 'crypto',
        token: 'key',
        label: 'thêm KEK v2 sống chung',
        route: 'vault-crypto',
        tone: 'mark',
        say: 'KMS tạo khóa v2 mới, app kiểm được cả v1 lẫn v2 nên không phiên nào bị ngắt.',
      },
      {
        from: 'vault',
        to: 'db',
        token: 'key',
        label: 'gói lại 2 DEK bằng v2',
        route: 'vault-db',
        tone: 'mark',
        say: 'Mã hóa phong bì chỉ cần gói lại 2 khóa dữ liệu DEK, không phải mã hóa lại hàng triệu dòng.',
      },
      {
        from: 'vault',
        to: 'db',
        token: 'sig',
        label: 'gỡ v1, không sập app',
        route: 'vault-db',
        tone: 'court',
        say: 'Sau khi mọi token cũ hết hạn và DEK đã chuyển sang v2, khóa v1 được gỡ an toàn.',
      },
    ];
  }
  return [
    {
      from: 'vault',
      to: 'crypto',
      token: 'alert',
      label: 'xóa ngay khóa v1',
      route: 'vault-crypto',
      tone: 'red',
      say: 'KMS thay v2 và xóa v1 ngay lập tức mà không có giai đoạn hai khóa sống chung.',
    },
    {
      from: 'crypto',
      to: 'db',
      token: 'alert',
      label: 'lỗi mở khóa dữ liệu cũ',
      route: 'crypto-db',
      tone: 'red',
      say: 'Các bản app chưa kịp đổi và bản ghi gắn nhãn v1 bị lỗi hàng loạt. Chỉ hủy ngay khi khóa đã lộ.',
    },
  ];
}

function privacyEvents(s: CryptoState): CryptoEvent[] {
  const out: CryptoEvent[] = [
    {
      from: 'sender',
      to: 'crypto',
      token: 'plain',
      label: 'yêu cầu xóa tài khoản',
      route: 'sender-crypto',
      tone: 'mark',
      say: 'Khách yêu cầu xóa dữ liệu cá nhân (thời hạn tối đa 20 ngày theo Nghị định 356/2025).',
    },
  ];
  if (s.erasureMethod === 'soft-delete') {
    out.push({
      from: 'crypto',
      to: 'db',
      token: 'plain',
      label: 'chỉ ẩn cờ deleted_at',
      route: 'crypto-db',
      tone: 'mark',
      say: 'Hệ thống chỉ đánh dấu ẩn hoặc xóa trực tiếp mà không ghi sổ xóa riêng.',
    });
    if (s.restoreBackup) {
      out.push({
        from: 'db',
        to: 'sender',
        token: 'alert',
        label: 'khôi phục làm sống lại',
        route: 'sender-crypto',
        reverse: true,
        tone: 'red',
        say: 'Sau sự cố, database khôi phục từ backup đêm qua. Tên và số điện thoại khách quay lại như chưa từng xóa.',
      });
    } else {
      out.push({
        from: 'crypto',
        to: 'db',
        token: 'alert',
        label: 'dữ liệu vẫn nằm trong DB',
        route: 'crypto-db',
        tone: 'red',
        say: 'Đánh dấu deleted_at chỉ che trên giao diện, cột tên và số điện thoại vẫn còn nguyên trong bảng.',
      });
    }
    return out;
  }

  out.push({
    from: 'crypto',
    to: 'db',
    token: 'sig',
    label: 'xóa định danh + ghi sổ xóa',
    route: 'crypto-db',
    tone: 'court',
    say: 'Cùng một transaction: xóa cột định danh, giữ số tiền kế toán và ghi id vào sổ xóa tách biệt.',
  });
  if (s.restoreBackup) {
    out.push({
      from: 'vault',
      to: 'db',
      token: 'sig',
      label: 'áp lại sổ xóa sau backup',
      route: 'vault-db',
      tone: 'court',
      say: 'Dựng tạm database từ backup rồi áp lại toàn bộ sổ xóa trước khi mở traffic. Khách đã xóa không sống lại.',
    });
  } else {
    out.push({
      from: 'crypto',
      to: 'storage',
      token: 'sig',
      label: 'phát event xóa mọi bản sao',
      route: 'crypto-storage',
      tone: 'court',
      say: 'Event customer.erased đi tới cache, kho file và phân tích để dọn sạch mọi bản sao.',
    });
  }
  return out;
}

function uploadEvents(s: CryptoState): CryptoEvent[] {
  if (s.uploadDefense === 'extension-only') {
    if (s.fileKind === 'polyglot-html') {
      return [
        {
          from: 'sender',
          to: 'crypto',
          token: 'alert',
          label: 'san.html giả image/png',
          route: 'sender-crypto',
          tone: 'red',
          say: 'Tài khoản gửi file tên san.html nhưng tự khai header Content-Type: image/png.',
        },
        {
          from: 'crypto',
          to: 'storage',
          token: 'alert',
          label: 'lưu thẳng vào public/',
          route: 'crypto-storage',
          tone: 'red',
          say: 'Server chỉ tin header từ client rồi lưu giữ nguyên tên gốc vào thư mục public chung domain.',
        },
        {
          from: 'storage',
          to: 'attacker',
          token: 'alert',
          label: 'script chạy trên origin app',
          route: 'db-attacker',
          tone: 'red',
          say: 'Quản trị viên bấm link san.html: trình duyệt chạy script ngay dưới phiên quản trị (XSS qua đường file).',
        },
      ];
    }
    return [
      {
        from: 'sender',
        to: 'storage',
        token: 'file',
        label: 'ảnh lành qua cửa hở',
        route: 'sender-storage',
        tone: 'mark',
        say: 'Ảnh thật tải lên trót lọt, nhưng hệ thống vẫn thiếu trần cỡ, tên ngẫu nhiên và origin riêng.',
      },
    ];
  }

  // full-pipeline
  if (s.fileKind === 'polyglot-html') {
    return [
      {
        from: 'sender',
        to: 'crypto',
        token: 'alert',
        label: 'san.html giả ảnh',
        route: 'sender-crypto',
        tone: 'mark',
        say: 'MaxBytesReader đặt trần 2 MB trước khi đọc, không tin tên gốc hay Content-Type từ client.',
      },
      {
        from: 'crypto',
        to: 'storage',
        token: 'sig',
        label: 'cổng magic bytes chặn',
        route: 'crypto-storage',
        tone: 'court',
        say: 'DecodeConfig đọc magic bytes thấy không phải PNG/JPEG thật nên từ chối ngay tại cổng kiểm.',
      },
    ];
  }
  return [
    {
      from: 'sender',
      to: 'crypto',
      token: 'file',
      label: 'kiểm cỡ + giải mã lại',
      route: 'sender-crypto',
      tone: 'mark',
      say: 'Giới hạn cỡ và số điểm ảnh, kiểm magic bytes rồi giải mã và mã hóa lại để bỏ đuôi thừa.',
    },
    {
      from: 'crypto',
      to: 'storage',
      token: 'file',
      label: 'tên ngẫu nhiên + quarantine',
      route: 'crypto-storage',
      tone: 'mark',
      say: 'Đặt tên ngẫu nhiên trong kho file tách origin, đi qua hàng đợi quarantine quét mã độc.',
    },
    {
      from: 'crypto',
      to: 'storage',
      token: 'sig',
      label: 'cấp signed URL 5 phút',
      route: 'crypto-storage',
      tone: 'court',
      say: 'File sạch chuyển sang ready và phát qua URL ký sẵn sống ngắn kèm X-Content-Type-Options: nosniff.',
    },
  ];
}

export function step(s: CryptoState): CryptoState {
  const total = events(s).length;
  return { ...s, pos: s.pos >= total ? 0 : s.pos + 1 };
}

export function isSettled(s: CryptoState): boolean {
  return s.pos >= events(s).length;
}

export type CryptoVisual = {
  vaultDoorOpen: boolean;
  kekV2Active: boolean;
  showAttacker: boolean;
  showErasureLog: boolean;
  scannerActive: boolean;
  signedUrlActive: boolean;
  records: RecordTone[];
  exposedCount: number;
  rewrapCount: number;
  lampTone: Tone;
};

/** Tính trạng thái hiển thị 3D thuần từ state, không chạm Three.js. */
export function visualOf(s: CryptoState): CryptoVisual {
  const list = events(s);
  const done = s.pos >= list.length && list.length > 0;
  const last = s.pos > 0 ? list[Math.min(s.pos, list.length) - 1] : null;

  let vaultDoorOpen = s.mode === 'vault' && (s.vaultAction === 'rotate' || (s.vaultAction === 'breach' && s.keyPlace === 'kms' && s.pos > 0));
  let kekV2Active = s.mode === 'vault' && s.vaultAction === 'rotate' && s.pos >= 1;
  const showAttacker =
    (s.mode === 'crypto' && s.tamper) ||
    (s.mode === 'vault' && s.vaultAction === 'breach') ||
    (s.mode === 'upload' && s.fileKind === 'polyglot-html' && s.uploadDefense === 'extension-only');
  const showErasureLog = s.mode === 'privacy' && s.erasureMethod === 'erasure-log';
  const scannerActive = s.mode === 'upload' && s.uploadDefense === 'full-pipeline';
  const signedUrlActive = s.mode === 'upload' && s.uploadDefense === 'full-pipeline' && s.fileKind === 'photo' && done;

  let records: RecordTone[] = ['court', 'court', 'court', 'court'];
  let exposedCount = 0;
  let rewrapCount = 0;

  if (s.mode === 'vault') {
    if (s.vaultAction === 'breach') {
      if (s.keyPlace === 'with-db' && s.pos >= 2) {
        records = ['red', 'red', 'red', 'red'];
        exposedCount = 4;
      } else {
        records = ['court', 'court', 'court', 'court'];
        exposedCount = 0;
      }
    } else if (s.vaultAction === 'rotate') {
      if (!s.overlap && s.pos >= 2) {
        records = ['red', 'red', 'mark', 'mark'];
      } else if (s.overlap && s.pos >= 2) {
        records = ['mark', 'mark', 'court', 'court'];
        rewrapCount = 2;
      }
    }
  } else if (s.mode === 'privacy') {
    if (s.erasureMethod === 'soft-delete') {
      records = s.pos >= 2 && s.restoreBackup ? ['red', 'court', 'court', 'court'] : ['mark', 'court', 'court', 'court'];
      exposedCount = s.pos >= 2 ? 1 : 0;
    } else {
      records = s.pos >= 2 ? ['base3', 'court', 'court', 'court'] : ['mark', 'court', 'court', 'court'];
    }
  } else if (s.mode === 'crypto' && s.tamper && s.primitive === 'hash' && done) {
    records = ['red', 'court', 'court', 'court'];
    exposedCount = 1;
  }

  const lampTone: Tone = last ? last.tone : 'court';
  if (s.mode === 'crypto' && s.primitive !== 'hash' && s.pos >= 1) vaultDoorOpen = true;

  return {
    vaultDoorOpen,
    kekV2Active,
    showAttacker,
    showErasureLog,
    scannerActive,
    signedUrlActive,
    records,
    exposedCount,
    rewrapCount,
    lampTone,
  };
}

export function statusOf(s: CryptoState): { text: string; tone: Tone; counters: { label: string; value: string; tone?: Tone }[] } {
  const list = events(s);
  const v = visualOf(s);
  const counters: { label: string; value: string; tone?: Tone }[] = [
    { label: 'Bước', value: `${Math.min(s.pos, list.length)}/${list.length}` },
  ];
  if (s.mode === 'vault' && s.vaultAction === 'breach') {
    counters.push({ label: 'Bản ghi bị lộ', value: `${v.exposedCount}/4`, tone: v.exposedCount > 0 ? 'red' : 'court' });
  } else if (s.mode === 'vault' && s.vaultAction === 'rotate') {
    counters.push({ label: 'DEK cần gói lại', value: s.overlap ? '2 khóa' : 'Lỗi v1', tone: s.overlap ? 'court' : 'red' });
  } else if (s.mode === 'privacy') {
    counters.push({
      label: 'Khách đã xóa',
      value: s.pos < 2 ? 'Đang xử lý' : s.erasureMethod === 'erasure-log' ? 'Đã xóa sạch' : 'Bị sống lại',
      tone: s.pos < 2 ? 'mark' : s.erasureMethod === 'erasure-log' ? 'court' : 'red',
    });
  } else if (s.mode === 'upload') {
    counters.push({
      label: 'Cổng kiểm file',
      value: s.uploadDefense === 'full-pipeline' ? 'Magic bytes + tách origin' : 'Chỉ tin header',
      tone: s.uploadDefense === 'full-pipeline' ? 'court' : 'red',
    });
  }

  if (s.pos === 0) {
    const intro: Record<CryptoMode, string> = {
      crypto: 'Chọn một công cụ mật mã rồi bấm Chạy để xem nó chống kẻ gian sửa nội dung ra sao.',
      vault: 'Chọn nơi cất khóa hoặc xoay khóa, rồi bấm Chạy để xem điều gì xảy ra với 4 bản ghi.',
      privacy: 'So cách đánh dấu ẩn với sổ xóa tách biệt khi phải khôi phục database từ backup. Bấm Chạy.',
      upload: 'Thử gửi file san.html giả làm ảnh PNG qua hai kiểu kiểm tra tải file. Bấm Chạy.',
    };
    return { text: intro[s.mode], tone: 'mark', counters };
  }

  const cur = list[Math.min(s.pos, list.length) - 1];
  return { text: cur.say, tone: cur.tone, counters };
}
