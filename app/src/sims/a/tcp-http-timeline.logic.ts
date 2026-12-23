// Thời gian tới khi nhận xong các request qua HTTPS. Giả sử DNS tốn 1 RTT, không mất gói, không dùng lại phiên TLS.
export type Input = { rtt: number; server: number; keepAlive: boolean; http2: boolean; requests: number };
export type Phase = 'DNS' | 'TCP' | 'TLS 1.3' | 'HTTP';
export type Msg = { at: number; arrive: number; dir: 'out' | 'back'; phase: Phase; label: string };

export function timeline({ rtt, server, keepAlive, http2, requests }: Input): { msgs: Msg[]; total: number; roundTrips: number; connections: number } {
  const msgs: Msg[] = [];
  let t = 0;
  let roundTrips = 0;
  let connections = 0;
  const trip = (phase: Phase, out: string, back: string, work = 0) => {
    msgs.push({ at: t, arrive: t + rtt / 2, dir: 'out', phase, label: out });
    msgs.push({ at: t + rtt / 2 + work, arrive: t + rtt + work, dir: 'back', phase, label: back });
    t += rtt + work;
    roundTrips++;
  };
  const connect = () => {
    connections++;
    trip('TCP', 'SYN', 'SYN-ACK');
    trip('TLS 1.3', 'ACK + ClientHello', 'ServerHello … Finished');
  };

  trip('DNS', 'Hỏi IP (tới máy chủ DNS)', 'Trả IP');
  if (http2) {
    connect();
    const n = requests > 1 ? ` ×${requests}` : '';
    trip('HTTP', `Finished + GET${n}`, `200${n}`, server);
  } else {
    for (let i = 1; i <= requests; i++) {
      if (i === 1 || !keepAlive) connect();
      const first = i === 1 || !keepAlive;
      trip('HTTP', `${first ? 'Finished + ' : ''}GET #${i}`, `200 #${i}`, server);
    }
  }
  return { msgs, total: t, roundTrips, connections };
}
