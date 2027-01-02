(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var WR = CRStudio.WiredRoutes = {};

  var RED = '#e03131', BLK = '#212529', P12 = '#1c5fd6', V5 = '#fa5252';
  var COL = {
    sensor: '#15aabf', i2c: '#0ca678', spi: '#d6336c', servo: '#f76707', fan: '#7048e8', light: '#f59f00', ntc: '#ae3ec9', door: '#37b24d'
  };
  WR.HOLES = {
    '24': { color: '#e6ac00', label: '24번', zone: '청정 구역 B' },
    '24-2': { color: '#2b8a3e', label: '24-2번', zone: '조작부' },
    '24-3': { color: '#a61e4d', label: '24-3번', zone: '조작부 RC522 이음' },
    'P-D': { color: '#0b7285', label: 'P-D', zone: '에어샤워 D' },
    'P-C': { color: '#d9480f', label: 'P-C', zone: '하부 리턴 C' },
    'P-M': { color: '#5f3dc4', label: 'P-M', zone: '중단 팬 판' },
    'P-A': { color: '#5c940d', label: 'P-A', zone: '상류 A · 가습실' },
    'P-K4': { color: '#9c36b5', label: 'P-K4', zone: '제습 키트 옆' },
    'P-K7': { color: '#862e9c', label: 'P-K7', zone: '재가열 키트 옆' },
    '윗면': { color: '#8d6e63', label: '윗면', zone: '윗면 바깥' },
    'S9': { color: '#099268', label: 'S9', zone: '뒷벽 바깥' },
    '에어샤워 팬': { color: '#7048e8', label: '에어샤워 팬', zone: '뒷벽 바깥' },
    '오른벽': { color: '#c2255c', label: '오른벽', zone: '오른벽 바깥' }
  };
  var ROWS = [[], [], []];
  'AREF GND D13 D12 D11 D10 D9 D8 D7 D6 D5 D4 D3 D2 D1 D0 D14 D15 D16 D17 D18 D19 D20 D21'.split(' ').forEach(function (s) { ROWS[0].push(s); });
  for (var q = 22; q <= 45; q++) ROWS[1].push('D' + q);
  for (q = 46; q <= 53; q++) ROWS[2].push('D' + q);
  for (q = 0; q <= 15; q++) ROWS[2].push('A' + q);
  var BX = [-2.52, -1.36, -0.20, 0.96, 2.12, 3.28], RZ = [-1.48, -0.22, 1.04], SG = { G: -0.254, V: 0, S: 0.254 };
  var X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1];
  var SERVO_SLOT = { D26: 0, D27: 1, D38: 2, D39: 3, D28: 4, D29: 5, D30: 6 };

  function r3(v) { return Math.round(v * 1000) / 1000; }
  function add(p, d, k) { return [r3(p[0] + d[0] * k), r3(p[1] + d[1] * k), r3(p[2] + d[2] * k)]; }
  function mean(a) { var s = [0, 0, 0]; a.forEach(function (p) { for (var i = 0; i < 3; i++) s[i] += p[i] / a.length; }); return s.map(r3); }
  function flat(a) { return a.reduce(function (s, v) { return s.concat(v); }, []); }
  function ceil5(v) { return Math.ceil(v / 5 - 1e-6) * 5; }

  WR.specOf = function (cm, kind) {
    if (kind === '16') return '16AWG · 점퍼선 금지';
    if (kind === 'fan') return '팬에 달린 4핀 선 + 4핀 연장선';
    if (kind === 'servo') return '서보 선 + 3핀 연장선 (이음은 수축 튜브)';
    if (cm > 100) return '얇은 선 1줄 + 핀헤더 · 점퍼선 이어 붙이기 금지';
    if (cm > 30) return '얇은 선 연장 + 점퍼선 (이음 1곳)';
    return '점퍼선 한 줄';
  };
  WR.jumperSpec = function (cm) { return cm + 'cm 점퍼선 한 줄' + (cm > 20 ? ' (20cm는 짧음)' : ''); };

  var BOM_NOTE = {
    '16AWG 전원선': '파랑 + · 검정 − · 점퍼선과 브레드보드 금지',
    '16AWG 전원선의 제어부 쪽 끝': '키트 · 가습실에서 온 선의 끝 · 길이는 그 선에 포함',
    '12V 팬에 달린 선': '팬에 달린 선 + 제습 작은 팬 − 얇은 선 1가닥',
    '신호선 · 얇은 선 1줄 + 핀헤더': '점퍼선을 여러 개 잇지 않음',
    '신호선 · 얇은 선 + 점퍼선': '쉴드 쪽은 암 커넥터',
    '서보 3핀 연장선': '이은 자리는 수축 튜브',
    '팬 4핀 연장선': '팬에 달린 선 40cm에 이어 씀',
    '묶음 하네스': '위 신호선을 묶은 것이라 길이는 따로 더하지 않음',
    '분리 커넥터': '중단 · 상단을 들어낼 때 빼는 자리',
    '관통구 글루건 밀봉': '실리콘 금지 (MQ-135 손상)',
    '선 정리 빗': '제어부 왼쪽 옆판 구멍 가장자리',
    'PCT-212 · 213 레버 커넥터': '키트 쪽 5개 + 가습실 쪽 2개',
    '점퍼선': '암-암 · 암-수',
    '제어부 들어온 선 정리': 'T0 안쪽에서 보드별로 나눔 · 길이는 위 신호선에 포함',
    '어댑터 전원선': '멀티탭 1~6번'
  };
  var PIN = {
    wl_s1: 'S1 파이 1·3·5·9번', wl_s6: 'S6 A4 + 레일', wl_s7: 'S7 D17', wl_lcd2: 'LCD #2 D47·D48 + 레일', wl_d28: '안쪽 문 서보 H5 (D28)', wl_y1: '황색등 1 D49', wl_y2: '황색등 2 D4', wl_bz: '부저 파이 11·14번',
    wl_s10: 'S10 D34·D35 + 레일', wl_s15: 'S15 D24', wl_d29: '바깥문 서보 H6 (D29)', wl_d27: '플랩 1 H2 (D27)', wl_d38: '플랩 2 H3 (D38)', wl_d39: '플랩 3 H4 (D39)',
    wl_s13: 'S13 A3', wl_d30: '가습실 문 서보 H7 (D30)', wl_s5: 'S5 A2 + 레일', wl_s8: 'S8 D25 + 레일', wl_d26: '외기 문 서보 H1 (D26)',
    wl_s14: 'S14 D22', wl_rc1: 'RC522 #1 파이 17·19~24번', wl_lcd3: 'LCD #3 D31·D32 + 레일', wl_d33: '비상 정지 D33', wl_d37: '터치 D37', wl_ce1: 'RC522 #2 파이 26번',
    wl_ffu1: 'FFU #1 F1 (D11·D18)', wl_ffu2: 'FFU #2 F2 (D11·D19)', wl_s11: 'S11 A0 (브레드보드 5·8행)', wl_s12: 'S12 A1 (브레드보드 14·17행)'
  };
  function bomName(it, w) {
    if (it.wireRole === 'seal') return '관통구 글루건 밀봉';
    if (it.wireRole === 'joint') return it.jointType === 'lever' ? 'PCT-212 · 213 레버 커넥터 (상자 밖)' : it.jointType === 'comb' ? '선 정리 빗 (T0 · T0-P)' : '분리 커넥터 (J-PM · PA · PK4 · PK7 · TOP)';
    if (w.type === '어댑터 전원선') return '어댑터 전원선';
    if (w.type === '12V 부하선') return '12V 팬에 달린 선';
    if (w.kind === '16') return !/^wp_i_/.test(it.id) ? '16AWG 전원선 (키트 · 가습실 → 제어부)' : w.cm ? '16AWG 전원선 (제어부 안 분배)' : '16AWG 전원선의 제어부 쪽 끝';
    if (it.id === 'wc_usb') return 'USB-A → USB-B 케이블';
    if (it.wireRole === 'ctrl') return w.len ? '점퍼선 (제어부 안)' : '제어부 들어온 선 정리';
    if (it.wireRole === 'bundle' && !w.len) return '묶음 하네스 (케이블 타이)';
    if (w.kind === 'servo') return '서보 3핀 연장선';
    if (w.kind === 'fan') return '팬 4핀 연장선';
    return w.len > 100 ? '신호선 · 얇은 선 1줄 + 핀헤더 (1m 초과)' : '신호선 · 얇은 선 + 점퍼선 (1m 이하)';
  }
  function midOf(pts) {
    var best = 0, at = pts[0];
    for (var i = 1; i < pts.length; i++) {
      var a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      if (d > best) { best = d; at = mean([a, b]); }
    }
    return at;
  }

  WR.build = function (items) {
    var WM = CRStudio.WiredModel, WG = CRStudio.WireGeometry, C = WM.CTRL, by = {}, out = [], H = {}, LEN = {}, BR = {};
    items.forEach(function (it) { by[it.id] = it; });

    function plen(pts) { var s = 0, v = WG.fillet(pts, 0.6); for (var i = 1; i < v.length; i++) s += v[i].distanceTo(v[i - 1]); return s; }

    function item(id, name, kind, o) {
      var it = Object.assign({ id: id, kind: kind, name: name, category: 'wiring', x: 0, y: 0, z: 0, sx: 0.3, sy: 0.3, sz: 0.3, rx: 0, ry: 0, rz: 0, material: '', color: '#495057', opacity: 1, pin: '', memo: '', visible: true, locked: true }, o);
      out.push(it);
      return it;
    }

    function wire(id, name, o) {
      var n = o.n || 1, d = o.d || (n === 1 ? 0.12 : WG.bundleDiameter(n)), info = o.info || {};
      info.strands = n;
      return item(id, name, 'pipe_path', {
        wire: true, wireRole: o.role, smooth: true, points: o.pts.map(function (p) { return p.map(r3); }), bend: o.bend || 0.7,
        diameter: d, diameterEnd: o.end, sx: d, sy: d, sz: d, color: o.color, cores: o.cores, tieGap: o.tie, plugs: o.plugs || [],
        pin: info.pins || '', memo: o.memo || '', wireInfo: info, matesWith: o.mates
      });
    }

    function lead(id, part, o) {
      var it = by[part], P = WM.worldPort(it), type = o.type || (P.cable ? 'none' : 'dupont');
      var pins = P.cable ? P.pins : (o.use ? o.use.map(function (i) { return P.pins[i]; }) : P.pins);
      var c = mean(pins), L = WG.HOUSING[type] || 0, n = P.cable ? 3 : pins.length;
      var pts = [add(c, P.d, L), add(c, P.d, L + (o.k || 1))].concat(o.via);
      var h = H[o.hole] = H[o.hole] || { n: 0, from: [], pins: [] };
      h.n += n;
      h.from.push(o.label + ' (' + n + ')');
      if (PIN[id]) h.pins.push(PIN[id]);
      LEN[id] = { path: plen(pts) + L, hole: o.hole, dest: o.dest, team: o.len, label: o.label, n: n, part: part };
      return wire(id, '인출선 ' + o.label + ' (' + n + '가닥)', {
        role: 'lead', n: n, color: o.color, pts: pts, mates: [part].concat(o.mates || []),
        plugs: P.cable ? [] : [{ at: 0, type: type, pins: pins, d: P.d, row: P.row, colors: o.pc, slots: o.slots }],
        info: { type: '인출선', from: o.label, pins: o.pins, to: o.to, hole: o.hole, len: o.len, kind: o.kind, note: o.note }
      });
    }

    function bundle(id, hole, o) {
      var h = H[hole], g = WR.HOLES[hole];
      LEN['#' + hole] = plen(o.pts);
      var it = wire(id, '묶음 ' + g.label + ' · ' + g.zone + ' (' + h.n + '가닥)', {
        role: 'bundle', n: h.n, color: g.color, pts: o.pts, tie: 6, bend: o.bend || 0.9, mates: o.mates,
        info: { type: '묶음 하네스', from: h.from.join(' · '), pins: h.pins.join(' / '), to: o.to, hole: o.holeText || hole, note: o.note }
      });
      it.pin = '';
      return it;
    }

    var VG = [RED, COL.i2c, BLK, COL.i2c];
    lead('wl_s1', 's_aht', { label: 'S1 AHT20+BMP280', color: COL.i2c, pc: VG, hole: '24', dest: '파이', len: 90, pins: '3.3V · SDA · GND · SCL', to: '파이 1번 3.3V · 3번 GPIO2 · 9번 GND · 5번 GPIO3', note: '3.3V만 연결, 5V 금지',
      via: [[16.3, 20.1, -5.0], [16.3, 20.1, -8.9], [14.8, 22.1, -9.1], [12.3, 22.1, -9.55]] });
    lead('wl_s6', 's_mq_in', { label: 'S6 MQ-135', use: [0, 1, 3], color: COL.sensor, pc: [RED, BLK, COL.sensor], hole: '24', dest: '레일', len: 105, pins: 'VCC · GND · AO', to: '센서 레일 5V · − · 쉴드 A4 S', note: '실리콘 증기에 약해 밀봉은 글루건만',
      via: [[0.6, 8.43, -4.6], [0.6, 8.43, -9.45], [0.6, 21.5, -9.45], [9.5, 21.8, -9.5], [11.7, 21.9, -9.6]] });
    lead('wl_s7', 's_pmg7', { label: 'S7 PM-G7', use: [0, 1, 2], color: COL.sensor, pc: [RED, BLK, COL.sensor], hole: '24', dest: '쉴드', len: 125, pins: 'P3 5V · GND · TX', to: '쉴드 D17 V · G · S (RX2)',
      via: [[10.22, 16.4, 5.9], [12.6, 15.2, 2.1], [12.6, 8.35, 2.1], [14.4, 8.35, 1.2], [14.4, 8.35, -9.5], [14.4, 19.4, -9.5], [12.9, 21.1, -9.5], [12.2, 21.8, -9.6]], mates: ['w_access_floor'] });
    lead('wl_lcd2', 's_lcd_exit', { label: 'LCD1602 #2', color: COL.i2c, pc: [BLK, RED, COL.i2c, COL.i2c], hole: '24', dest: '레일', len: 110, pins: 'GND · VCC · SDA · SCL', to: '센서 레일 − · 5V · 쉴드 D47 S · D48 S',
      via: [[23.45, 24.03, -9.5], [22.3, 22.9, -9.5], [14.8, 22.6, -9.5], [12.3, 22.2, -9.6]] });
    lead('wl_d28', 'srv_door_in', { label: 'D28 안쪽 문 서보', color: COL.servo, hole: '24', dest: '서보 보드', len: 105, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H5', note: '문 구멍(y 8.5~16.5)보다 위로만 지나감',
      via: [[23.6, 20.5, 1.7], [23.6, 20.5, -9.5], [22.6, 21.7, -9.5], [14.2, 21.8, -9.5], [12.3, 21.9, -9.6]] });
    lead('wl_y1', 's_lamp_1', { label: '황색등 1', color: COL.light, pc: [BLK, RED, COL.light], hole: '24', dest: '쉴드', len: 85, pins: 'V · G · S', to: '쉴드 D49 V · G · S',
      via: [[8.25, 22.7, -9.55], [10.4, 22.1, -9.5], [11.7, 22.0, -9.6]] });
    lead('wl_y2', 's_lamp_2', { label: '황색등 2', color: COL.light, pc: [RED, BLK, COL.light], hole: '24', dest: '쉴드', len: 85, pins: 'V · G · S', to: '쉴드 D4 V · G · S',
      via: [[15.74, 23.5, -9.5], [14.0, 22.9, -9.4], [12.3, 22.25, -9.6]] });
    lead('wl_bz', 's_buzzer', { label: '부저 KY-012', use: [0, 2], color: COL.light, pc: [COL.light, BLK], hole: '24', dest: '파이', len: 80, pins: 'S · GND (가운데 핀은 비움)', to: '파이 11번 GPIO17 · 14번 GND', note: '3.3V 신호로만 구동',
      via: [[8.8, 23.3, -9.65], [10.8, 22.6, -9.5], [11.8, 22.2, -9.6]] });

    lead('wl_s10', 's_us', { label: 'S10 HC-SR04', color: COL.sensor, pc: [RED, COL.sensor, COL.sensor, BLK], hole: 'P-D', dest: '레일', len: 95, pins: 'VCC · TRIG · ECHO · GND', to: '센서 레일 5V · 쉴드 D34 S · D35 S · 센서 레일 −',
      via: [[25.3, 8.55, 9.5], [24.86, 8.55, 5.78], [24.86, 20.6, 5.78], [24.86, 20.6, -9.4], [26.0, 21.9, -9.5], [34.4, 21.9, -9.5], [35.4, 22.05, -9.6]] });
    lead('wl_s15', 's_door_in', { label: 'S15 KY-021 안쪽 문', color: COL.door, pc: [COL.door, RED, BLK], hole: 'P-D', dest: '쉴드', len: 90, pins: 'S · V · G', to: '쉴드 D24 S · V · G',
      via: [[25.26, 20.1, 3.95], [25.26, 20.1, -9.5], [26.2, 21.3, -9.5], [34.6, 21.45, -9.5], [35.4, 21.85, -9.6]] });
    lead('wl_d29', 'srv_door_out', { label: 'D29 바깥문 서보', color: COL.servo, hole: 'P-D', dest: '서보 보드', len: 65, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H6',
      via: [[37.9, 20.3, 1.7], [37.9, 20.3, -9.5], [36.8, 21.8, -9.5], [35.7, 22.0, -9.6]] });

    lead('wl_d27', 'w_srv_flap_1', { label: 'D27 리턴 플랩 1 서보', color: COL.servo, hole: 'P-C', dest: '서보 보드', len: 80, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H2', note: '플랩 아래 바닥으로 내려 회전 범위를 피함',
      via: [[7.8, 0.75, 0.62], [7.8, 0.75, -9.5], [9.8, 3.4, -9.5], [11.8, 3.95, -9.6]] });
    lead('wl_d38', 'w_srv_flap_2', { label: 'D38 리턴 플랩 2 서보', color: COL.servo, hole: 'P-C', dest: '서보 보드', len: 80, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H3',
      via: [[18.3, 0.75, 0.62], [18.3, 0.75, -9.5], [14.4, 3.3, -9.5], [12.2, 3.9, -9.6]] });
    lead('wl_d39', 'w_srv_flap_3', { label: 'D39 리턴 플랩 3 서보', color: COL.servo, hole: 'P-C', dest: '서보 보드', len: 60, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H4',
      via: [[13.8, 4.6, -9.45], [12.2, 4.1, -9.6]] });

    lead('wl_s13', 's_leak', { label: 'S13 Water Sensor', color: COL.sensor, pc: [COL.sensor, RED, BLK], hole: 'P-A', dest: '쉴드', len: 130, pins: 'S · V · G', to: '쉴드 A3 S · V · G',
      via: [[1.0, 54.42, -9.5], [1.3, 51.9, -9.5], [7.9, 51.85, -9.5], [8.35, 51.95, -9.6]] });
    lead('wl_d30', 'srv_humid_door', { label: 'D30 가습실 문 서보', color: COL.servo, hole: 'P-A', dest: '서보 보드', len: 135, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H7', note: '가장 긴 서보 선 · 서보 쪽 전압이 4.5V를 넘는지 잼',
      via: [[15.6, 62.0, -9.5], [15.6, 53.0, -9.5], [14.4, 52.2, -9.5], [8.5, 52.05, -9.6]] });

    lead('wl_s5', 's_mq_out', { label: 'S5 MQ-135 외기', use: [0, 1, 3], color: COL.sensor, pc: [RED, BLK, COL.sensor], hole: '윗면', dest: '레일', len: 130, pins: 'VCC · GND · AO', to: '센서 레일 5V · − · 쉴드 A2 S',
      via: [[16.0, 73.35, -11.0], [16.3, 71.85, -11.7], [18.0, 71.85, -11.7]] });
    lead('wl_s8', 's_ppd', { label: 'S8 PPD42NS 외기', use: [0, 2, 3], type: 'jst', slots: 5, color: COL.sensor, pc: [BLK, RED, COL.sensor], hole: '윗면', dest: '레일', len: 145, pins: '1 GND · 3 5V · 4 P1', to: '센서 레일 − · 5V · 쉴드 D25 S',
      via: [[3.86, 73.5, -8.34], [3.86, 73.3, -11.0], [4.4, 71.8, -11.7], [18.0, 71.72, -11.7]] });
    lead('wl_d26', 'srv_intake', { label: 'D26 외기 문 서보', color: COL.servo, hole: '윗면', dest: '서보 보드', len: 115, kind: 'servo', pins: '신호 · 5V · GND', to: '서보 보드 H1',
      via: [[28.5, 73.4, -11.0], [28.9, 71.9, -11.65], [30.4, 71.8, -11.7]] });

    lead('wl_s14', 's_door_out', { label: 'S14 KY-021 바깥문', color: COL.door, pc: [COL.door, RED, BLK], hole: '오른벽', dest: '쉴드', len: 65, pins: 'S · V · G', to: '쉴드 D22 S · V · G',
      via: [[39.98, 7.85, 5.2], [39.98, 15.85, 5.2], [39.98, 15.85, 3.35], [39.98, 18.9, 3.35], [40.15, 19.25, 1.6], [40.2, 19.3, 0.4]] });
    lead('wl_rc1', 's_rfid', { label: 'RC522 #1', use: [0, 1, 2, 3, 5, 6, 7], color: COL.spi, pc: [COL.spi, COL.spi, COL.spi, COL.spi, BLK, COL.spi, RED], hole: '오른벽', dest: '파이', len: 60, pins: 'SDA · SCK · MOSI · MISO · GND · RST · 3.3V', to: '파이 24번 CE0 · 23번 SCLK · 19번 MOSI · 21번 MISO · 20번 GND · 22번 GPIO25 · 17번 3.3V', note: '3.3V만 연결 · 6선은 RC522 #2와 Y자로 이음',
      via: [[41.87, 19.3, 2.9], [40.4, 19.35, 1.5], [40.2, 19.35, 0.4]] });
    lead('wl_lcd3', 'lcd_enter', { label: 'LCD1602 #3', color: COL.i2c, pc: [BLK, RED, COL.i2c, COL.i2c], hole: '오른벽', dest: '레일', len: 65, pins: 'GND · VCC · SDA · SCL', to: '센서 레일 − · 5V · 쉴드 D31 S · D32 S',
      via: [[39.38, 23.15, 9.8], [39.38, 23.15, 1.2], [39.9, 19.9, 1.0], [40.2, 19.35, 0.2]] });

    lead('wl_d33', 'btn_estop_out', { label: 'D33 비상 정지', color: COL.door, pc: [RED, BLK, COL.door], hole: '24-2', dest: '쉴드', len: 60, pins: 'V · G · S', to: '쉴드 D33 V · G · S',
      via: [[32.6, 1.5, 13.33], [32.6, 1.5, 8.6], [34.1, 1.7, 5.5], [34.1, 2.2, -8.8], [34.35, 2.4, -9.6]] });
    lead('wl_d37', 's_touch', { label: 'D37 터치', color: COL.door, pc: [RED, BLK, COL.door], hole: '24-2', dest: '쉴드', len: 60, pins: 'V · G · S', to: '쉴드 D37 V · G · S', k: 0.97,
      via: [[36, 1.5, 8.6], [34.95, 1.7, 5.5], [34.95, 2.2, -8.8], [34.65, 2.4, -9.6]] });
    lead('wl_ce1', 's_rfid_2', { label: 'RC522 #2 CE1', use: [0], color: COL.spi, hole: '24-2', dest: '파이', len: 65, pins: 'SDA (CS)', to: '파이 26번 GPIO7 (CE1)', k: 0.8,
      via: [[30.95, 3.15, 13.17], [30.95, 3.15, 8.8], [32.7, 2.1, 7.7], [34.5, 2.05, 5.5], [34.5, 2.6, -8.8], [34.5, 2.6, -9.6]] });
    lead('wl_rc2', 's_rfid_2', { label: 'RC522 #2 SPI', use: [1, 2, 3, 5, 6, 7], color: COL.spi, pc: [COL.spi, COL.spi, COL.spi, BLK, COL.spi, RED], hole: '24-3', dest: 'RC522 #1', len: 55, pins: 'SCK · MOSI · MISO · GND · RST · 3.3V', to: 'RC522 #1 커넥터 바로 앞에서 Y자 이음', note: '제어부까지 따로 가지 않아 T0 가닥 수에는 넣지 않음', k: 1.0,
      via: [[30.95, 4.15, 13.37], [30.95, 4.15, 8.3], [36.4, 4.0, 8.3], [37.6, 4.0, 5.2], [39.46, 4.0, 5.2], [39.46, 15.85, 5.2], [39.46, 15.85, 3.35], [39.46, 18.7, 3.35], [40.35, 19.3, 1.7]] });

    lead('wb_s9', 's_sdp', { label: 'S9 SDP810', color: WR.HOLES.S9.color, pc: [COL.i2c, RED, BLK, COL.i2c], hole: 'S9', dest: '레일', len: 75, pins: 'SCL · VDD · GND · SDA', to: '쉴드 D21 S · 센서 레일 5V · − · 쉴드 D20 S', note: '상자 밖 부품이라 선 구멍 없음 · 뒷벽을 따라 T0으로',
      via: [[18.7, 12.5, -11.5], [21.8, 12.5, -11.6], [21.8, 21.45, -11.7], [39.35, 21.45, -11.7], [39.9, 21.45, -12.4], [41.7, 21.45, -12.4], [41.7, 5.85, -12.4], [43.0, 5.85, -12.4]] });

    function plain(id, name, o) {
      if (o.hole) { var h = H[o.hole] = H[o.hole] || { n: 0, from: [], pins: [] }; if (PIN[id]) h.pins.push(PIN[id]); h.n += o.n; h.from.push(o.label + ' (' + o.n + ')'); LEN[id] = { path: plen(o.pts), hole: o.hole, dest: o.dest, team: o.len, label: o.label, n: o.n, part: (o.mates || [])[0] }; }
      return wire(id, name, Object.assign({ role: 'lead', info: { type: o.kindText || '인출선', from: o.label, pins: o.pins, to: o.to, hole: o.hole || o.holeText, len: o.len, kind: o.kind, note: o.note } }, o));
    }
    function ffu(i, x, tach) {
      plain('wl_ffu' + i, '인출선 FFU 팬 #' + i + ' (4가닥)', { label: 'FFU 팬 #' + i, n: 4, color: COL.fan, hole: 'P-M', dest: '팬 보드', len: 100, kind: 'fan', pins: 'GND · 12V · TACH · PWM', to: '팬 보드 F' + i + ' (PWM D11 · TACH ' + tach + ')', note: '팬 선이 뒤를 보게 꽂고 다리판 홈으로 지나감', mates: ['fan_ffu_' + i],
        pts: [[x, 36.28, -6.0], [x, 36.28, -9.3], [x + (i === 1 ? 0.28 : -0.28), 36.3, -9.75]] });
    }
    ffu(1, 11.62, 'D18');
    ffu(2, 12.38, 'D19');
    wire('wb_as', '묶음 에어샤워 팬 · 뒷벽 바깥 (4가닥)', { role: 'bundle', n: 4, color: COL.fan, tie: 6, mates: ['fan_airshower'],
      info: { type: '묶음 하네스', from: '에어샤워 팬 4', pins: 'GND · 12V · TACH · PWM', to: '팬 보드 F3 (PWM D12 · TACH D2)', hole: '없음 (상자 밖)', len: 40, kind: 'fan', note: '팬이 상자 밖이라 선 구멍 없음' },
      pts: [[36.6, 14.5, -17.45], [36.6, 14.5, -18.4], [39.5, 14.5, -18.4], [39.5, 14.5, -12.9], [41.7, 14.5, -12.9], [41.7, 5.85, -12.9], [43.0, 5.85, -12.9]] });
    H['에어샤워 팬'] = { n: 4, from: ['에어샤워 팬 (4)'] };
    LEN.wb_as = { path: plen(out[out.length - 1].points), hole: '에어샤워 팬', dest: '팬 보드', team: 40, label: '에어샤워 팬', n: 4 };

    var K4z = -6.6, K7z = -5.6;
    plain('wl_s11', '인출선 S11 제습 NTC (2가닥)', { label: 'S11 NTC', n: 2, color: COL.ntc, hole: 'P-K4', dest: '미니 브레드보드', len: 110, pins: 'NTC 두 선 (극성 없음)', to: '미니 브레드보드 5행 · 8행 (쉴드 A0)', mates: ['s_ntc1'], bend: 0.45,
      pts: [[38.1, 59.75, 2.95], [37.6, 60.4, 3.3], [37.55, 58.05, 3.4], [37.55, 58.05, -5.6], [37.5, 60.85, K4z], [38.2, 60.85, K4z]] });
    plain('wl_s12', '인출선 S12 재가열 NTC (2가닥)', { label: 'S12 NTC', n: 2, color: COL.ntc, hole: 'P-K7', dest: '미니 브레드보드', len: 100, pins: 'NTC 두 선 (극성 없음)', to: '미니 브레드보드 14행 · 17행 (쉴드 A1)', mates: ['s_ntc2'], bend: 0.45,
      pts: [[37.65, 42.35, 4.95], [37.5, 42.9, 5.5], [37.5, 39.3, 5.6], [37.5, 39.3, -5.2], [37.5, 44.85, K7z], [38.2, 44.85, K7z]] });

    var DUO = [{ off: [0.07, 0.08, 0.05], color: RED }, { off: [-0.07, -0.08, -0.05], color: BLK }];
    plain('wp_k1_small', '인출선 제습 작은 팬 (2가닥)', { label: '제습 작은 팬', n: 2, d: 0.15, color: RED, cores: DUO, len: 40, holeText: 'P-K4', kindText: '12V 부하선', pins: '팬 + · −', to: '키트 쪽 PCT-213 (팬 +) · PCT-212 (작은 팬 −)', note: '벽 안쪽 작은 팬 · 12V라 센서 선과 묶지 않음', mates: ['peltier_dehum', 'wj_k1_p', 'wj_k1_n2'],
      plugs: [{ at: 1, type: 'none', pins: [[39.95, 64.34, -5.85], [39.95, 64.34, -9.5]], d: [0, -1, 0], row: Z, colors: [RED, BLK], r: 0.07 }],
      pts: [[35.2, 61.4, -2.05], [35.2, 61.4, -3.6], [37.2, 61.15, -7.4], [40.15, 61.15, -7.4], [40.15, 63.1, -7.4], [40.1, 63.7, -7.4]] });
    plain('wp_k2_big', '인출선 재가열 큰 팬 (2가닥)', { label: '재가열 큰 팬', n: 2, d: 0.15, color: RED, cores: DUO, len: 30, holeText: 'P-K7', kindText: '12V 부하선', pins: '팬 + · −', to: '키트 쪽 PCT-213 두 개 (팬 + · −)', note: '벽 안쪽 큰 팬', mates: ['peltier_heat', 'wj_k2_p', 'wj_k2_n'],
      plugs: [{ at: 1, type: 'none', pins: [[39.95, 50.74, -6.4], [39.95, 50.74, -8.6]], d: [0, -1, 0], row: Z, colors: [RED, BLK], r: 0.07 }],
      pts: [[34.2, 46.2, -4.52], [34.2, 46.2, -5.6], [37.2, 45.15, -6.4], [40.15, 45.15, -6.4], [40.15, 49.4, -6.9], [40.1, 50.0, -7.2]] });
    plain('wp_k1_big', '인출선 제습 큰 팬 (2가닥)', { label: '제습 큰 팬', n: 2, d: 0.15, color: RED, cores: DUO, holeText: '없음 (상자 밖)', kindText: '12V 부하선', pins: '팬 + · −', to: '키트 쪽 PCT-213 (팬 +) · PCT-212 (큰 팬 −)', note: '키트에 달린 선', mates: ['peltier_dehum', 'wj_k1_p', 'wj_k1_n1'],
      plugs: [{ at: 1, type: 'none', pins: [[39.95, 64.34, -6.4], [39.95, 64.34, -8.0]], d: [0, -1, 0], row: Z, colors: [RED, BLK], r: 0.07 }],
      pts: [[42.85, 57.4, -4.52], [42.85, 57.4, -5.6], [40.9, 58.8, -6.2], [40.7, 62.6, -6.8], [40.5, 63.6, -7.1]] });
    plain('wp_k2_small', '인출선 재가열 작은 팬 (2가닥)', { label: '재가열 작은 팬', n: 2, d: 0.15, color: RED, cores: DUO, holeText: '없음 (상자 밖)', kindText: '12V 부하선', pins: '팬 + · −', to: '키트 쪽 PCT-213 두 개 (팬 + · −)', note: '키트에 달린 선', mates: ['peltier_heat', 'wj_k2_p', 'wj_k2_n'],
      plugs: [{ at: 1, type: 'none', pins: [[39.95, 50.74, -5.85], [39.95, 50.74, -8.05]], d: [0, -1, 0], row: Z, colors: [RED, BLK], r: 0.07 }],
      pts: [[41.8, 46.6, -2.02], [41.8, 46.6, -3.4], [40.9, 48.6, -5.4], [40.5, 50.0, -6.4]] });

    bundle('wb_24', '24', { to: 'T0 → 쉴드 · 파이 · 센서 레일 · 서보 보드', holeText: '24번 8×3 (12, 22)', mates: ['s_grommet_24'], note: '청정 구역의 하나뿐인 선 구멍 · 남는 자리는 5T 조각으로 먼저 메우고 글루건 밀봉',
      pts: [[12, 22, -9.35], [12, 22, -11.7], [14.2, 22.9, -11.7], [39.5, 22.9, -11.7], [40.7, 22.9, -10.85], [40.7, 4.95, -10.85], [43.0, 4.95, -10.85]] });
    bundle('wb_pd', 'P-D', { to: 'T0 → 센서 레일 · 쉴드 · 서보 보드', holeText: 'P-D 2×1 (35.5, 22)', note: '안쪽 문 센서 S15는 에어샤워 쪽에 있어 청정 구역을 지나지 않음',
      pts: [[35.5, 22, -9.35], [35.5, 22, -11.7], [39.5, 22, -11.7], [40.7, 22, -11.65], [40.7, 4.95, -11.65], [43.0, 4.95, -11.65]] });
    bundle('wb_242', '24-2', { to: 'T0 → 쉴드 · 파이', holeText: '24-2번 3×2 (34.5, 2.5)', note: '조작부 판 뒤 공간을 지나 뒷벽 아래로 나옴',
      pts: [[34.5, 2.5, -9.35], [34.5, 2.5, -11.7], [39.6, 2.5, -11.7], [41.2, 2.5, -12.25], [41.2, 4.95, -12.25], [43.0, 4.95, -12.25]] });
    bundle('wb_pc', 'P-C', { to: 'T0 → 서보 보드', holeText: 'P-C 2×1 (12, 4)', note: '플랩 서보 3개',
      pts: [[12, 4, -9.35], [12, 4, -11.7], [39.0, 4, -11.7], [40.3, 4, -12.85], [41.0, 4.95, -12.85], [43.0, 4.95, -12.85]] });
    bundle('wb_pm', 'P-M', { to: 'T0 → 팬 보드', holeText: 'P-M 2×1 (12, 36.3)', mates: ['wj_pm'], note: '중단 판을 들어낼 때 J-PM 커넥터를 뺌',
      pts: [[12, 36.3, -9.5], [12, 36.3, -11.7], [39.5, 36.3, -11.7], [41.7, 36.3, -11.85], [41.7, 5.85, -11.85], [43.0, 5.85, -11.85]] });
    bundle('wb_pa', 'P-A', { to: 'T0 → 쉴드 · 서보 보드', holeText: 'P-A 2×1 (8, 52)', mates: ['wj_pa'], note: '가습실 팬 12V 선은 같은 구멍을 지나되 따로 묶음 · 상단을 들어낼 때 J-PA를 뺌',
      pts: [[8.45, 52, -9.35], [8.45, 52, -11.7], [39.5, 52, -11.7], [41.7, 52, -11.3], [41.7, 5.85, -11.3], [43.0, 5.85, -11.3]] });
    bundle('wb_k4', 'P-K4', { to: 'T0 → 미니 브레드보드', holeText: 'P-K4 2×1 (z −7, y 61)', bend: 0.45, mates: ['wj_k4'], note: '제습 작은 팬 12V 2가닥은 같은 구멍을 지나 키트 쪽 PCT로 감',
      pts: [[38.0, 60.85, K4z], [39.9, 60.85, K4z], [39.9, 59.9, K4z], [39.9, 59.9, -9.8], [41.7, 59.9, -9.8], [41.7, 5.85, -9.8], [43.0, 5.85, -9.8]] });
    bundle('wb_k7', 'P-K7', { to: 'T0 → 미니 브레드보드', holeText: 'P-K7 2×1 (z −6, y 45)', bend: 0.45, mates: ['wj_k7'], note: '재가열 큰 팬 12V 2가닥은 같은 구멍을 지나 키트 쪽 PCT로 감',
      pts: [[38.0, 44.85, K7z], [39.9, 44.85, K7z], [39.9, 43.9, K7z], [39.9, 43.9, -10.2], [41.7, 43.9, -10.2], [41.7, 5.85, -10.2], [43.0, 5.85, -10.2]] });
    bundle('wb_top', '윗면', { to: 'T0 → 센서 레일 · 쉴드 · 서보 보드', holeText: '없음 (상자 밖)', mates: ['wj_top'], note: '윗면 부품은 모두 상자 밖이라 천장에 구멍을 뚫지 않음 · 상단을 들어낼 때 J-TOP을 뺌',
      pts: [[17.2, 71.8, -11.7], [39.5, 71.8, -11.7], [41.7, 71.8, -10.7], [41.7, 5.85, -10.7], [43.0, 5.85, -10.7]] });
    bundle('wb_right', '오른벽', { to: 'T0 → 쉴드 · 파이 · 센서 레일', holeText: '없음 (상자 밖)', note: '바깥문 구멍(y 8.5~16.5)보다 위로 지나감',
      pts: [[40.2, 19.3, 0.9], [40.2, 19.3, -9.0], [40.7, 19.3, -10.0], [40.7, 4.95, -10.0], [43.0, 4.95, -10.0]] });

    function pair(id, label, o) {
      var up = [0.16, 0.2, 0], dn = [-0.16, -0.2, 0];
      return wire(id, '12V 전원선 ' + label + ' (16AWG 2가닥)', { role: 'power', n: 2, d: 0.3, color: P12, bend: 1.2, cores: o.plusLow ? [{ off: dn, color: P12 }, { off: up, color: BLK }] : [{ off: up, color: P12 }, { off: dn, color: BLK }], pts: o.pts, plugs: o.plugs, mates: o.mates,
        info: { type: '12V 16AWG 전원선', from: o.from, pins: '+ 파랑 · − 검정', to: o.to, hole: o.hole || '없음 (상자 밖)', len: o.len, kind: '16', note: o.note } });
    }
    pair('wp_k1_tec', '제습 TEC', { plusLow: true, len: 95, from: '제습 키트 TEC1-12706', to: 'T0-P → + PCT-214 (ATO 7.5A 뒤) · − AOD4184 #1 ②', note: '신호 묶음보다 뒤쪽 통로로 따로 내려옴 · D3으로 제어', mates: ['peltier_dehum'],
      pts: [[39.5, 62.6, -5.15], [39.6, 62.6, -7.0], [39.6, 62.6, -17.15], [41.2, 62.6, -17.15], [41.2, 3, -17.15], [43.6, 3, -17.15]] });
    pair('wp_k2_tec', '재가열 TEC', { plusLow: true, len: 75, from: '재가열 키트 TEC1-12706', to: 'T0-P → + PCT-214 (ATO 7.5A 뒤) · − AOD4184 #2 ②', note: 'D5로 제어 · 최대 30%', mates: ['peltier_heat'],
      pts: [[39.3, 47.6, -2.75], [39.6, 47.6, -4.5], [39.6, 47.6, -17.7], [41.2, 47.6, -17.7], [41.2, 3, -17.7], [43.6, 3, -17.7]] });
    pair('wp_k1_fan', '제습 키트 팬', { len: 85, from: '키트 쪽 PCT-213 (팬 +) · PCT-212 (큰 팬 −)', to: 'T0-P → + 팬 2A 퓨즈 뒤 PCT-212 · − PCT-214', note: '늘 켜짐 · 키트를 뗄 때 PCT 레버를 엶', mates: ['wj_k1_p', 'wj_k1_n1'],
      plugs: [{ at: 0, type: 'none', pins: [[39.5, 64.34, -6.95], [39.5, 64.34, -8.45]], d: [0, -1, 0], row: Z, colors: [P12, BLK], r: 0.15 }],
      pts: [[39.6, 63.55, -8.5], [39.6, 63.5, -10.5], [39.6, 63.5, -18.25], [41.2, 63.5, -18.25], [41.2, 3, -18.25], [43.6, 3, -18.25]] });
    pair('wp_k2_fan', '재가열 키트 팬', { len: 75, from: '키트 쪽 PCT-213 두 개', to: 'T0-P → + 팬 2A 퓨즈 뒤 PCT-212 · − PCT-213', note: '늘 켜짐 · 키트를 뗄 때 PCT 레버를 엶', mates: ['wj_k2_p', 'wj_k2_n'],
      plugs: [{ at: 0, type: 'none', pins: [[39.5, 50.74, -6.95], [39.5, 50.74, -9.15]], d: [0, -1, 0], row: Z, colors: [P12, BLK], r: 0.15 }],
      pts: [[39.6, 49.95, -9.2], [39.6, 49.9, -11.2], [39.6, 49.9, -18.8], [41.2, 49.9, -18.8], [41.2, 3, -18.8], [43.6, 3, -18.8]] });
    plain('wp_humid_in', '인출선 가습실 12V 팬 (2가닥)', { label: '가습실 12V 팬', n: 2, d: 0.15, color: RED, cores: DUO, holeText: 'P-A (뒷판 Ø0.8 구멍도 글루건)', kindText: '12V 부하선', pins: '팬 + · −', to: 'P-A 밖 PCT-212 두 개', note: '팬에 달린 선 · 가습실 뒷판과 뒷벽 사이 1cm 틈으로 지나감', mates: ['fan_humid', 'humid_box_back', 'ws_humid', 'wj_humid'],
      pts: [[3.1, 58.6, -4.02], [3.1, 59.3, -5.0], [3.1, 59.4, -7.65], [4.75, 59.4, -7.7], [4.75, 59.4, -9.5], [4.75, 52.9, -9.5], [7.45, 52.1, -9.5], [7.45, 52.0, -11.7], [7.45, 53.6, -11.7], [9.1, 53.6, -11.7]] });
    pair('wp_humid', '가습실 팬', { plusLow: true, len: 140, hole: '없음 (P-A 바로 밖에서 시작)', from: 'P-A 밖 PCT-212 두 개 (가습실 12V 팬)', to: 'T0-P → + 팬 보드 PCT-213 · − AOD4184 #3 ②', note: '12V 5A 계통 · D6으로 제어 · 자리를 정한 뒤 자름', mates: ['wj_humid'],
      pts: [[9.6, 53.6, -11.7], [11.8, 53.6, -11.7], [14.8, 55.6, -11.7], [39.6, 55.6, -11.7], [39.6, 55.6, -19.35], [41.2, 55.6, -19.35], [41.2, 3, -19.35], [43.6, 3, -19.35]] });
    plain('wp_k1_small_n', '12V 전원선 제습 작은 팬 − (얇은 선 1가닥)', { role: 'power', label: '키트 쪽 PCT-212 (작은 팬 −)', n: 1, d: 0.13, color: '#495057', len: 85, holeText: '없음 (상자 밖)', kindText: '12V 부하선', pins: '팬 −', to: 'T0-P → AOD4184 #4 ②', note: '전류가 작아 얇은 선 1가닥 · D7로 제어', mates: ['wj_k1_n2', 'ctrl_mosfet_4'], bend: 0.3,
      pts: [[39.6, 64.34, -9.9], [39.6, 64.05, -10.4], [39.6, 64.05, -16.9], [41.2, 64.05, -16.9], [41.2, 3, -16.9], [44.0, 3, -16.9], [44.0, 5.4, -16.9], [62.9, 5.4, -16.9], [62.9, 5.4, -21.0], [62.9, 1.0, -21.0], [62.9, 1.0, -19.82]] });

    function sp(label, sig) {
      for (var r = 0; r < 3; r++) {
        var k = ROWS[r].indexOf(label);
        if (k >= 0) return [r3(C.shield[0] - BX[Math.floor(k / 4)] - (k % 4 - 1.5) * 0.254), 2.72, r3(C.shield[2] - RZ[r] - SG[sig])];
      }
    }
    function sps(text) {
      var pins = [], cols = [];
      text.split(' ').forEach(function (t) {
        var a = t.split(':');
        a[1].split('').forEach(function (s) { pins.push(sp(a[0], s)); cols.push(s === 'G' ? BLK : s === 'V' ? RED : a[2] ? COL[a[2]] : COL.sensor); });
      });
      return { pins: pins, colors: cols };
    }
    function pp(k) { return [r3(C.pi[0] - 3.413 + 0.254 * (Math.ceil(k / 2) - 1)), 7.655, r3(C.pi[2] - (k % 2 ? 2.323 : 2.577))]; }
    function bbRow(x, r) { return [x, r3(C.bb[1] + 0.4), r3(C.bb[2] - 2.06 + 0.25 * (r - 1))]; }
    function servoPin(h, p) { return [r3(C.servo[0] - 2.55 + 0.85 * h), 7.645, r3(C.servo[2] + 0.62 + 0.25 * p)]; }
    function fanPins(k) { return [0, 1, 2, 3].map(function (p) { return [r3(C.fan[0] - ([-1.9, 0, 1.9][k] - 0.38 + p * 0.254)), 1.38, r3(C.fan[2] + 1.96)]; }); }
    function spine(pins, colors, o) { return Object.assign({ at: 1, type: 'dupont', pins: pins, d: Y, row: X, colors: colors, spine: true, r: 0.055 }, o || {}); }

    function branch(id, name, o) {
      BR[id] = o.pts;
      return wire(id, '제어부 ' + name + ' (' + o.n + '가닥)', { role: 'ctrl', n: o.n, d: o.d, end: o.end, color: o.color, cores: o.cores, pts: o.pts, plugs: o.plugs, bend: o.bend || 0.6, mates: o.mates,
        info: { type: '제어부 분기', from: o.from, pins: o.pins || '', to: o.to, hole: o.hole || '제어부 안', len: o.len, kind: o.kind, note: o.note } });
    }
    var r1 = sps('D17:SVG D21:S:i2c D20:S:i2c D4:SVG:light'), r2 = sps('D22:SVG:door D24:SVG:door D25:S D31:S:i2c D32:S:i2c D33:SVG:door D34:S D35:S D37:SVG:door'), r3p = sps('D47:S:i2c D48:S:i2c D49:SVG:light A2:S A3:SVG A4:S');
    branch('wc_r1', 'T0 → 쉴드 뒷줄', { dest: '쉴드', n: r1.pins.length, color: '#15aabf', end: 0.2, from: 'T0', hole: 'T0', to: '쉴드 D17 V·G·S · D20 · D21 · D4 V·G·S', plugs: [spine(r1.pins, r1.colors)], note: '커넥터 1.4 + 꺾임 1.0cm 위로 지나감',
      pts: [[43.5, 5.05, -10.0], [46.5, 5.1, -10.0], [53.4, 5.25, -9.45], [58.5, 5.25, -9.45]] });
    branch('wc_r2', 'T0 → 쉴드 가운뎃줄', { n: r2.pins.length, color: '#0c8599', end: 0.24, from: 'T0', hole: 'T0', to: '쉴드 D22 · D24 · D33 · D37 V·G·S · D25 · D31 · D32 · D34 · D35', plugs: [spine(r2.pins, r2.colors)],
      pts: [[43.5, 5.05, -10.95], [53.4, 5.25, -10.92], [61.4, 5.25, -10.92]] });
    branch('wc_r3', 'T0 → 쉴드 앞줄', { n: r3p.pins.length, color: '#1098ad', end: 0.2, from: 'T0', hole: 'T0', to: '쉴드 D47 · D48 · D49 V·G·S · A2 · A3 V·G·S · A4', plugs: [spine(r3p.pins, r3p.colors)],
      pts: [[43.5, 5.05, -11.95], [53.4, 5.25, -12.1], [61.1, 5.25, -12.1]] });
    branch('wc_fan12', 'T0 → 팬 보드 F1~F3', { dest: '팬 보드', n: 12, color: COL.fan, end: 0.3, from: 'T0', hole: 'T0', to: '팬 보드 F1 · F2 (FFU) · F3 (에어샤워)', kind: 'fan', plugs: [0, 1, 2].map(function (k) { return spine(fanPins(k), [BLK, V5, COL.light, '#1c7ed6'], { type: 'fan4', slots: 4 }); }),
      pts: [[43.5, 5.0, -12.9], [44.8, 5.0, -12.9], [45.3, 3.5, -12.2], [45.5, 3.5, -9.8], [50.7, 3.5, -9.8]] });
    var H7 = [0, 1, 2, 3, 4, 5, 6];
    branch('wc_servo21', 'T0 → 서보 보드 H1~H7', { dest: '서보 보드', n: 21, color: COL.servo, end: 0.3, from: 'T0', hole: 'T0 → 층간 구멍', to: '서보 보드 H1 D26 · H2 D27 · H3 D38 · H4 D39 · H5 D28 · H6 D29 · H7 D30', kind: 'servo', plugs: [spine(flat(H7.map(function (h) { return [servoPin(h, 0), servoPin(h, 1), servoPin(h, 2)]; })), flat(H7.map(function () { return [COL.servo, RED, '#5c3d2e']; })), { row: Z })],
      pts: [[43.5, 5.9, -9.9], [44.4, 5.9, -9.9], [44.4, 10.05, -9.9], [46.4, 10.05, -10.2], [52.8, 10.05, -10.2]] });
    var piK = [1, 3, 5, 9, 11, 14, 17, 19, 20, 21, 22, 23, 24, 26];
    branch('wc_pi14', 'T0 → 파이 GPIO', { dest: '파이', n: 14, color: '#c2255c', end: 0.24, from: 'T0', hole: 'T0 → 층간 구멍', to: '파이 1·3·5·9번 (S1) · 11·14번 (부저) · 17·19~24번 (RC522 #1) · 26번 (CE1)', plugs: [spine(piK.map(pp), piK.map(function (k) { return k === 1 || k === 17 ? RED : k === 9 || k === 14 || k === 20 ? BLK : k < 9 ? COL.i2c : k === 11 ? COL.light : COL.spi; }))],
      pts: [[43.5, 5.9, -10.65], [44.4, 5.9, -10.65], [44.4, 10.15, -10.65], [48.0, 10.15, -11.2], [54.0, 10.15, -14.45], [61.0, 10.15, -14.45]] });
    var railN = ['S5', 'S6', 'S8', 'S9', 'S10', 'LCD #2', 'LCD #3'];
    branch('wc_rail14', 'T0 → 센서 레일', { dest: '레일', n: 14, color: '#e8590c', end: 0.24, from: 'T0', hole: 'T0 → 층간 구멍', to: '센서 레일 5V · − 7쌍 (' + railN.join(' · ') + ')', note: '5V 2A 센서 레일 전용 · 서보 보드 5V, 쉴드 V와 잇지 않음', plugs: [spine(flat(railN.map(function (s, i) { var x = r3(53 + i * 1.4); return [[x, 7.684, -16.28], [x, 7.684, -15.86]]; })), flat(railN.map(function () { return [RED, BLK]; })), { row: Z })],
      pts: [[43.5, 5.9, -11.35], [44.4, 5.9, -11.35], [44.4, 10.15, -11.35], [47.5, 10.15, -12.3], [51.5, 10.15, -16.07], [61.7, 10.15, -16.07]] });
    branch('wc_bb4', 'T0 → 미니 브레드보드', { dest: '미니 브레드보드', n: 4, color: COL.ntc, end: 0.2, from: 'T0', hole: 'T0 → 층간 구멍', to: '5·8행 (S11) · 14·17행 (S12)', plugs: [spine([5, 8, 14, 17].map(function (r) { return bbRow(44.04, r); }), null, { row: Z })],
      pts: [[43.5, 5.9, -11.95], [44.4, 5.9, -11.95], [44.4, 10.1, -11.95], [44.2, 10.1, -14.4], [44.1, 10.1, -19.4]] });

    var f7 = [['D11', 'S'], ['D12', 'S'], ['D18', 'S'], ['D18', 'V'], ['D19', 'S'], ['D2', 'S'], ['D13', 'G']];
    function sigCol(c) { return function (a) { return a[1] === 'G' ? BLK : a[1] === 'V' ? RED : c; }; }
    branch('wc_fan7', '쉴드 → 팬 보드 신호', { n: 7, color: COL.fan, from: '쉴드 D11 · D12 · D18 S·V · D19 · D2 · D13 G', to: '팬 보드 PWM 2 · TACH 3 · 풀업 5V · 공통 GND 44행', len: 20, note: 'D18 V는 TACH 풀업에만 쓰고 서보 보드, 센서 레일과 잇지 않음',
      plugs: [spine(f7.map(function (a) { return sp(a[0], a[1]); }), f7.map(sigCol(COL.fan)), { at: 0 }), spine(H7.map(function (i) { return [52.2, 0.83, r3(-10.5 + (i - 3) * 0.254)]; }), f7.map(sigCol(COL.fan)), { row: Z })],
      pts: [[60.9, 5.25, -8.85], [53.2, 5.25, -8.85], [52.2, 4.4, -9.0], [52.2, 3.3, -9.6], [52.2, 3.3, -11.3]] });
    var sv = ['D26', 'D27', 'D28', 'D29', 'D30', 'D38', 'D39'];
    branch('wc_servo7', '쉴드 → 서보 보드 신호', { n: 7, color: '#fd7e14', from: '쉴드 D26~D30 · D38 · D39의 S 핀만', to: '서보 보드 H1~H7 신호 입력', len: 40, hole: '층간 구멍', note: '신호만 잇고 5V는 서보 보드에서 받음',
      plugs: [spine(sv.map(function (s) { return sp(s, 'S'); }), null, { at: 0 }), spine(sv.map(function (s) { return servoPin(SERVO_SLOT[s], 4); }), null)],
      pts: [[60.2, 5.25, -9.98], [55.8, 5.25, -9.98], [53.2, 5.95, -9.7], [46.4, 5.95, -9.1], [45.05, 5.95, -9.1], [45.05, 9.75, -9.1], [46.4, 9.75, -9.25], [52.9, 9.75, -9.25]] });
    var a6 = [['A0', 'V', 1], ['A0', 'S', 5], ['A0', 'G', 8], ['A1', 'V', 10], ['A1', 'S', 14], ['A1', 'G', 17]];
    branch('wc_bb6', '쉴드 → 미니 브레드보드', { n: 6, color: COL.ntc, from: '쉴드 A0 · A1 V·S·G', to: '미니 브레드보드 1·5·8행 · 10·14·17행 (10kΩ 분압)', len: 40, hole: '층간 구멍',
      plugs: [spine(a6.map(function (a) { return sp(a[0], a[1]); }), a6.map(sigCol(COL.ntc)), { at: 0 }), spine(a6.map(function (a) { return bbRow(45.0, a[2]); }), a6.map(sigCol(COL.ntc)), { row: Z })],
      pts: [[59.1, 5.25, -11.5], [55.8, 5.25, -11.5], [53.2, 5.95, -11.9], [46.4, 5.95, -12.6], [45.05, 5.95, -12.6], [45.05, 10.1, -12.6], [45.0, 10.1, -14.6], [45.0, 10.1, -20.4]] });
    var l4 = [['D41', 'S'], ['D42', 'S'], ['D43', 'S'], ['D41', 'G']], ledCol = [RED, '#2f9e44', '#1c7ed6', BLK], led = WM.worldPort(by.ctrl_led);
    branch('wc_led', '쉴드 → 상태 표시등', { n: 4, color: '#2f9e44', from: '쉴드 D41 · D42 · D43 S · D41 G', to: 'RGB LED R · G · B · 공통 − (330Ω 3개)', len: 30, mates: ['ctrl_led'],
      plugs: [spine(l4.map(function (a) { return sp(a[0], a[1]); }), ledCol, { at: 0 }), { at: 1, type: 'dupont', pins: led.pins, d: led.d, row: led.row, colors: ledCol }],
      pts: [[55.5, 5.95, -10.9], [55.5, 5.95, -6.85], [66.2, 5.95, -6.85], [66.2, 9.9, -6.65], [65.185, 9.9, -6.645]] });
    [['D3', 1, 5.95, '제습 TEC'], ['D5', 2, 5.45, '재가열 TEC'], ['D6', 3, 5.45, '가습실 팬'], ['D7', 4, 5.95, '제습 작은 팬']].forEach(function (a) {
      var s = sp(a[0], 'S'), g = sp(a[0], 'G'), cx = C.aod[a[1] - 1], zp = r3(C.aodZ + 1.66), x = s[0], low = a[2] < 5.5;
      branch('wc_aod' + a[1], '쉴드 ' + a[0] + ' → AOD4184 #' + a[1], { n: 2, color: '#e8590c', from: '쉴드 ' + a[0] + ' S·G', to: 'AOD4184 #' + a[1] + ' 초록 단자 PWM · GND (' + a[3] + ')', len: a[1] === 1 || a[1] === 4 ? 30 : 20, mates: ['ctrl_mosfet_' + a[1]], note: '제어 신호만 점퍼선 · 부하 쪽은 16AWG',
        plugs: [{ at: 0, type: 'dupont', pins: [s, g], d: Y, row: Z, colors: [COL.servo, BLK] }, { at: 1, type: 'dupont', pins: [[r3(cx - 0.127), 0.8, zp], [r3(cx + 0.127), 0.8, zp]], d: Z, row: X, colors: [COL.servo, BLK] }],
        pts: [[x, 4.12, s[2] + 0.254], [x, 5.95, s[2] + 0.254]].concat(low ? [[x, 5.95, -12.2], [x, a[2], -12.9]] : [[x, 5.95, -13.8]], [[cx, a[2], -13.8], [cx, 0.8, -13.8], [cx, 0.8, r3(zp + 1.4)]]) });
    });
    branch('wc_gnd1', '공통 GND → 서보 보드', { n: 1, color: BLK, from: '팬 보드 공통 GND 44행', to: '서보 보드 GND 57행', hole: '층간 구멍', len: 30, note: '공통 GND는 한 점에서만 묶음 · 12V 10A의 −는 묶지 않음',
      plugs: [{ at: 0, type: 'dupont', pins: [[46.2, 0.83, -13.9]], d: Y, row: X }, { at: 1, type: 'dupont', pins: [[52.62, 7.625, -13.34]], d: Y, row: X }],
      pts: [[46.2, 2.23, -13.9], [46.2, 3.3, -13.9], [45.15, 4.6, -13.45], [45.15, 9.55, -13.45], [51.4, 9.6, -13.35], [52.62, 9.75, -13.34], [52.62, 9.025, -13.34]], bend: 0.4 });
    branch('wc_gnd2', '공통 GND → 센서 레일 −', { n: 1, color: BLK, from: '팬 보드 공통 GND 44행', to: '센서 레일 −', hole: '층간 구멍', len: 20, note: '− 만 잇고 5V는 서로 잇지 않음',
      plugs: [{ at: 0, type: 'dupont', pins: [[46.5, 0.83, -13.9]], d: Y, row: X }, { at: 1, type: 'dupont', pins: [[48.6, 7.684, -15.86]], d: Y, row: X }],
      pts: [[46.5, 2.23, -13.9], [46.5, 3.5, -13.9], [45.15, 4.9, -13.8], [45.15, 9.4, -13.8], [48.4, 9.75, -14.9], [48.6, 9.85, -15.86], [48.6, 9.084, -15.86]], bend: 0.4 });
    branch('wc_usb', '파이 USB-A → 메가 USB-B', { n: 4, d: 0.42, color: '#343a40', from: '파이 USB-A', to: '메가 USB-B', hole: '오른쪽 바깥', len: 30, note: '메가 전원과 통신 · 쉴드에 다른 5V를 넣지 않음', mates: ['ctrl_pi', 'ctrl_mega', 'ctrl_mega_shield'],
      plugs: [{ at: 0, type: 'usb_a', pins: [[63.79, 8.53, -11.75]], d: X, row: Z }, { at: 1, type: 'usb_b', pins: [[63.96, 1.71, -9.52]], d: X, row: Z }],
      pts: [[66.79, 8.53, -11.75], [68.2, 8.53, -11.75], [68.2, 1.71, -9.52], [67.16, 1.71, -9.52]], bend: 1.0 });

    function single(id, name, col, o) {
      return wire(id, '제어부 12V ' + name + ' (16AWG)', { role: 'power', n: 1, d: 0.3, color: col, pts: o.pts, bend: 0.8, mates: o.mates, info: { type: '12V 16AWG 전원선', from: o.from, pins: col === P12 ? '+' : '−', to: o.to, hole: 'T0-P', kind: '16', note: o.note } });
    }
    function toPct(y, z, x, zf) { return [[43.6, y, z], [x, y, z], [x, y, zf], [x, 1.3, zf], [x, 1.3, -17.72]]; }
    function toAod(z, y, k) { var x = r3(C.aod[k - 1] + 0.6); return [[43.6, 3.2, z], [44.2, 3.2, z], [44.2, y, z], [x, y, z], [x, y, -21.0], [x, 1.0, -21.0], [x, 1.0, -19.82]]; }
    var FB = ['ctrl_fuse_block'];
    single('wp_i_t1p', '제습 TEC + → PCT-214', P12, { from: '제습 TEC +', to: 'PCT-214 (ATO 7.5A 뒤)', mates: FB, pts: toPct(2.8, -17.15, 45.2, -16.5) });
    single('wp_i_t2p', '재가열 TEC + → PCT-214', P12, { from: '재가열 TEC +', to: 'PCT-214 (ATO 7.5A 뒤)', mates: FB, pts: toPct(2.8, -17.7, 45.6, -16.15) });
    single('wp_i_f1p', '제습 키트 팬 + → 팬 2A 퓨즈', P12, { from: '제습 키트 팬 +', to: '팬 2A 퓨즈 뒤 PCT-212', mates: FB, pts: toPct(3.2, -18.25, 46.7, -16.5) });
    single('wp_i_f2p', '재가열 키트 팬 + → 팬 2A 퓨즈', P12, { from: '재가열 키트 팬 +', to: '팬 2A 퓨즈 뒤 PCT-212', mates: FB, pts: toPct(3.2, -18.8, 47.1, -16.5) });
    single('wp_i_f1n', '제습 키트 팬 − → PCT-214', BLK, { from: '제습 키트 큰 팬 −', to: 'PCT-214 (−)', mates: FB, pts: toPct(2.8, -18.25, 48.1, -16.5) });
    single('wp_i_f2n', '재가열 키트 팬 − → PCT-213', BLK, { from: '재가열 키트 팬 −', to: 'PCT-213 (−)', mates: FB, pts: toPct(2.8, -18.8, 48.5, -16.5) });
    single('wp_i_t1n', '제습 TEC − → AOD4184 #1 ②', BLK, { from: '제습 TEC −', to: 'AOD4184 #1 ② 부하 −', mates: ['ctrl_mosfet_1'], pts: toAod(-17.15, 4.0, 1) });
    single('wp_i_t2n', '재가열 TEC − → AOD4184 #2 ②', BLK, { from: '재가열 TEC −', to: 'AOD4184 #2 ② 부하 −', mates: ['ctrl_mosfet_2'], pts: toAod(-17.7, 4.5, 2) });
    single('wp_i_hn', '가습실 팬 − → AOD4184 #3 ②', BLK, { from: '가습실 팬 −', to: 'AOD4184 #3 ② 부하 −', mates: ['ctrl_mosfet_3'], pts: toAod(-19.35, 5.0, 3) });
    single('wp_i_hp', '가습실 팬 + → 팬 보드', P12, { from: '가습실 팬 +', to: '팬 보드 12V PCT-213', mates: ['ctrl_fan_board'], pts: [[43.6, 2.8, -19.35], [50.2, 2.8, -19.35], [50.2, 2.8, -14.1], [50.2, 0.84, -14.1]] });
    var LK = [1, 2, 4], lkPins = flat(LK.map(function (k) { var x = C.aod[k - 1]; return [[r3(x - 0.6), 1.0, -19.82], [r3(x - 0.24), 1.0, -19.82]]; }));
    wire('wp_i_link', '제어부 12V 분배 → AOD4184 #1·#2·#4 ①·③ (16AWG 6가닥)', { role: 'power', n: 6, d: 0.3, color: P12, bend: 0.8, cores: [{ off: [0, 0.18, 0.1], color: P12 }, { off: [0, -0.18, -0.1], color: BLK }], mates: FB.concat(LK.map(function (k) { return 'ctrl_mosfet_' + k; })),
      plugs: [{ at: 1, type: 'none', spine: true, pins: lkPins, d: [0, 0, -1], row: X, colors: flat(LK.map(function () { return [P12, BLK]; })), r: 0.15 }],
      pts: [[49.6, 1.5, -19.0], [50.6, 1.5, -19.0], [51.3, 2.4, -20.2], [62.1, 2.4, -20.2]], info: { type: '12V 16AWG 전원선', from: '+ #1·#2는 팬 2A 퓨즈 뒤, #4는 PCT-214 (7.5A 뒤) · − PCT-214, 213', pins: '① 12V + · ③ −', to: 'AOD4184 #1 · #2 · #4', hole: '제어부 안', kind: '16', note: '모듈마다 +와 − 한 가닥씩 · 그림은 +끼리, −끼리 겹쳐 한 줄로 그림' } });
    wire('wp_i_aod3', '제어부 12V 팬 보드 → AOD4184 #3 ①·③ (16AWG 2가닥)', { role: 'power', n: 2, d: 0.3, color: P12, bend: 0.8, cores: [{ off: [-0.18, 0.2, 0], color: P12 }, { off: [0.18, -0.2, 0], color: BLK }], mates: ['ctrl_fan_board', 'ctrl_mosfet_3'],
      pts: [[51.5, 0.95, -14.1], [51.5, 3.4, -14.1], [51.9, 3.4, -15.3], [59.28, 3.4, -15.3], [59.28, 3.4, -21.0], [59.28, 1.1, -21.0], [59.28, 1.1, -19.82]], info: { type: '12V 16AWG 전원선', from: '팬 보드 12V PCT-213 · −', pins: '① 12V + · ③ −', to: 'AOD4184 #3 (가습실 팬)', hole: '제어부 안', kind: '16', note: '12V 5A 계통 · 10A 계통과 섞지 않음' } });

    function cord(id, name, no, to, mates, pts, plugs, note, col) {
      return wire(id, '어댑터 ' + name, { role: 'power', n: 2, d: 0.34, color: col || '#343a40', pts: pts, plugs: plugs, bend: 0.9, info: { type: '어댑터 전원선', from: '멀티탭 ' + no + '번 · ' + name, pins: '+ · −', to: to, hole: '제어부 뒤쪽 열린 면', note: note }, mates: mates });
    }
    cord('wa_1', '12V 10A #1 (제습)', 1, 'PCT-212 → ATO 7.5A', FB, [[45.2, 1.0, -20.3], [45.2, 1.0, -25.5]], null, '−는 공통 GND에 묶지 않음');
    cord('wa_2', '12V 10A #2 (재가열)', 2, 'PCT-212 → ATO 7.5A', FB, [[46.2, 1.0, -20.3], [46.2, 1.0, -25.5]], null, '−는 공통 GND에 묶지 않음');
    cord('wa_3', '12V 5A (팬 보드)', 3, '팬 보드 12V 입력 → ATO 2A', ['ctrl_fan_board'], [[50.9, 1.0, -14.1], [50.9, 1.5, -14.5], [52.5, 1.0, -15.6], [52.6, 0.95, -17.0], [52.6, 0.95, -25.5]]);
    cord('wa_4', '5V 3A COK-2310 (서보 보드)', 4, '서보 보드 5V 입력', ['ctrl_servo_board'], [[48.0, 7.42, -14.2], [48.0, 9.25, -14.2], [48.0, 9.25, -25.5]], null, '센서 레일, 쉴드 V와 잇지 않음', '#a61e1e');
    cord('wa_5', '5V 2A SRM05020 (센서 레일)', 5, '센서 레일 5V · −', ['ctrl_sensor_rail'], [[53.5, 9.084, -20.25], [53.5, 10.2, -20.25], [53.5, 9.6, -22.5], [53.5, 9.6, -25.5]], [{ at: 0, type: 'dupont', pins: [[53.5, 7.684, -20.46], [53.5, 7.684, -20.04]], d: Y, row: Z, colors: [RED, BLK] }], '서보 보드, 쉴드 V와 잇지 않음', '#a61e1e');
    cord('wa_6', '5V 3A W&T (파이)', 6, '파이 USB-C', ['ctrl_pi'], [[56.45, 7.575, -6.68], [56.45, 7.4, -5.5], [65.3, 7.3, -5.5], [65.3, 7.3, -25.5]], [{ at: 0, type: 'usb_c', pins: [[56.45, 7.575, -9.08]], d: Z, row: X }], '메가는 파이 USB에서 전원을 받음');

    function seal(id, hole, x, y, z, w, h, t, o) {
      var g = WR.HOLES[hole], side = o && o.side;
      return item(id, '밀봉 ' + g.label + ' 관통구 (글루건)', 'wire_seal', { x: x, y: y, z: z, sx: w, sy: h, sz: t, ry: side ? 90 : 0, faceSign: side ? 1 : -1, domeW: o && o.domeW, glueColor: '#fff0c2', color: g.color, wireRole: 'seal', pin: hole,
        memo: '글루건으로만 막음 · 실리콘은 MQ-135를 망가뜨릴 수 있어 쓰지 않음',
        wireInfo: { type: '관통부 밀봉', from: g.zone, pins: w + '×' + h + 'cm', to: o.size || '', hole: hole, strands: o.n, note: o.note } });
    }
    function st(h) { return H[h] ? H[h].n : 0; }
    seal('ws_24', '24', 12, 22, -10.25, 8, 3, 0.5, { n: st('24'), note: '한 번에 밀봉 · 선 둘레를 5T 조각으로 메운 뒤 안팎을 글루건으로 채움' });
    seal('ws_242', '24-2', 34.5, 2.5, -10.25, 3, 2, 0.5, { n: st('24-2'), note: '조작부 선' });
    seal('ws_243', '24-3', 38.75, 4, 5.2, 2, 1, 0.5, { n: 6, side: true, note: 'RC522 #2에서 #1로 가는 6선' });
    seal('ws_pd', 'P-D', 35.5, 22, -10.25, 2, 1, 0.5, { n: st('P-D'), note: '에어샤워 음압 쪽 새는 틈을 막음' });
    seal('ws_pc', 'P-C', 12, 4, -10.25, 2, 1, 0.5, { n: st('P-C'), note: '하부 리턴 음압 구역' });
    seal('ws_pm', 'P-M', 12, 36.3, -10.25, 2, 1, 0.5, { n: st('P-M'), note: '판 아래 모서리에서 0.55cm 위' });
    seal('ws_pa', 'P-A', 8, 52, -10.25, 2, 1, 0.5, { n: st('P-A') + 2, note: '신호 6 + 가습실 팬 12V 2' });
    seal('ws_k4', 'P-K4', 38.5, 61, -7, 2, 1, 1, { n: st('P-K4') + 2, side: true, note: '벽 두 겹을 함께 메움 · S11 2 + 작은 팬 2' });
    seal('ws_k7', 'P-K7', 38.5, 45, -6, 2, 1, 1, { n: st('P-K7') + 2, side: true, note: '벽 두 겹을 함께 메움 · S12 2 + 큰 팬 2' });
    var hs = seal('ws_humid', 'P-A', 4.75, 59.4, -8.75, 0.8, 0.8, 0.5, { n: 2, note: '가습실 안 습기가 선 구멍으로 새지 않게 막음' });
    hs.name = '밀봉 가습실 팬 선 구멍 Ø0.8 (글루건)';
    hs.pin = '';

    function joint(id, name, x, y, z, sx, sy, sz, o) {
      return item(id, name, 'wire_joint', { x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, ry: o.side ? 90 : 0, jointType: o.type, ports: o.ports, color: o.color || '#ffd43b', wireRole: 'joint', bomQty: o.qty, memo: o.note, matesWith: o.mates,
        wireInfo: { type: o.type === 'lever' ? 'PCT 레버 커넥터' : o.type === 'comb' ? '선 정리 빗' : '분리 커넥터', from: o.from, pins: o.pins || (!o.type && H[o.hole] ? H[o.hole].pins.join(' / ') : ''), to: o.to, hole: o.hole, strands: o.n, note: o.note } });
    }
    joint('wj_pm', '분리 커넥터 J-PM (중단)', 15.8, 36.3, -11.7, 2.9, 0.56, 1.06, { n: 8, hole: 'P-M', from: 'FFU 팬 2개', to: '팬 보드 F1 · F2', note: '중단을 들어낼 때 여기서 뺌 · 관통구 바로 밖' });
    joint('wj_pa', '분리 커넥터 J-PA (상단)', 12.2, 52, -11.7, 2.9, 0.56, 0.82, { n: 6, hole: 'P-A', from: 'S13 · D30', to: '쉴드 · 서보 보드', note: '상단을 들어낼 때 여기서 뺌' });
    joint('wj_top', '분리 커넥터 J-TOP (상단 윗면)', 36.4, 71.8, -11.7, 2.9, 0.56, 1.32, { n: 9, hole: '윗면', from: 'S5 · S8 · D26', to: '레일 · 쉴드 · 서보 보드', note: '상단을 들어낼 때 여기서 뺌' });
    joint('wj_k4', '분리 커넥터 J-PK4 (상단)', 39.9, 59.9, -8.3, 2.3, 0.56, 0.4, { n: 2, side: true, hole: 'P-K4', from: 'S11 NTC', to: '미니 브레드보드', note: '상단을 들어낼 때 여기서 뺌' });
    joint('wj_k7', '분리 커넥터 J-PK7 (상단)', 39.9, 43.9, -8.0, 2.3, 0.56, 0.4, { n: 2, side: true, hole: 'P-K7', from: 'S12 NTC', to: '미니 브레드보드', note: '상단을 들어낼 때 여기서 뺌' });
    joint('wj_k1_p', '제습 키트 쪽 PCT-213 (팬 +)', 39.73, 65.2, -6.4, 1.85, 1.7, 1.45, { type: 'lever', ports: 3, side: true, n: 3, hole: '없음 (상자 밖)', from: '큰 팬 + · 작은 팬 +', to: '팬 2A 퓨즈', note: '레버를 열어 분리 · 12V 분리 지점' });
    joint('wj_k1_n1', '제습 키트 쪽 PCT-212 (큰 팬 −)', 39.73, 65.2, -8.25, 1.3, 1.7, 1.45, { type: 'lever', ports: 2, side: true, n: 2, hole: '없음 (상자 밖)', from: '큰 팬 −', to: 'PCT-214 (−)', note: '레버를 열어 분리' });
    joint('wj_k1_n2', '제습 키트 쪽 PCT-212 (작은 팬 −)', 39.73, 65.2, -9.75, 1.3, 1.7, 1.45, { type: 'lever', ports: 2, side: true, n: 2, hole: '없음 (상자 밖)', from: '작은 팬 −', to: 'AOD4184 #4 ②', note: '레버를 열어 분리' });
    joint('wj_k2_p', '재가열 키트 쪽 PCT-213 (팬 +)', 39.73, 51.6, -6.4, 1.85, 1.7, 1.45, { type: 'lever', ports: 3, side: true, n: 3, hole: '없음 (상자 밖)', from: '큰 팬 + · 작은 팬 +', to: '팬 2A 퓨즈', note: '레버를 열어 분리 · 12V 분리 지점' });
    joint('wj_k2_n', '재가열 키트 쪽 PCT-213 (팬 −)', 39.73, 51.6, -8.6, 1.85, 1.7, 1.45, { type: 'lever', ports: 3, side: true, n: 3, hole: '없음 (상자 밖)', from: '큰 팬 − · 작은 팬 −', to: 'PCT-213 (−)', note: '레버를 열어 분리' });
    joint('wj_humid', '가습실 팬 PCT-212 두 개 (+ · −)', 9.6, 53.6, -11.3, 2.0, 1.7, 1.45, { type: 'lever', ports: 2, qty: 2, n: 4, hole: 'P-A', from: '가습실 12V 팬', to: '팬 보드 · AOD4184 #3', note: '관통구 바로 밖 · 상단을 들어낼 때 레버를 엶' });
    joint('wj_t0', '선 정리 빗 T0 (신호 100가닥)', 43.25, C.t0.y, C.t0.z, 0.9, r3(C.t0.h - 0.1), r3(C.t0.w - 0.1), { type: 'comb', color: '#2b303a', n: 100, hole: 'T0', from: '바깥 묶음 12줄', to: '쉴드 35 · 팬 보드 12 · 위층 53', note: '묶음을 보드별로 다시 나눔', mates: ['ctrl_side_l'] });
    joint('wj_t0p', '선 정리 빗 T0-P (12V 전원)', 43.25, C.t0p.y, C.t0p.z, 0.7, r3(C.t0p.h - 0.1), r3(C.t0p.w - 0.1), { type: 'comb', color: '#5c1f24', n: 11, hole: 'T0-P', from: '16AWG 10가닥 + 얇은 선 1가닥', to: '퓨즈 · PCT · AOD4184 · 팬 보드', note: '신호 구멍 T0과 3.3cm 떨어짐', mates: ['ctrl_side_l'] });

    function along(pts, pin) {
      var v = WG.fillet(pts, 0.6), p = new THREE.Vector3(pin[0], pin[1], pin[2]), q = new THREE.Vector3(), s = 0, best = 1e9, at = 0;
      for (var i = 1; i < v.length; i++) {
        new THREE.Line3(v[i - 1], v[i]).closestPointToPoint(p, true, q);
        var d = q.distanceTo(p);
        if (d < best) { best = d; at = s + q.distanceTo(v[i - 1]); }
        s += v[i].distanceTo(v[i - 1]);
      }
      return at + best;
    }
    function onPi() { return ['wc_pi14', [].slice.call(arguments).map(pp)]; }
    function onRail(s) { var x = r3(53 + railN.indexOf(s) * 1.4); return ['wc_rail14', [[x, 7.684, -16.28], [x, 7.684, -15.86]]]; }
    function onServo(h) { return ['wc_servo21', [0, 1, 2].map(function (p) { return servoPin(h, p); })]; }
    function onShield(row, text) { return ['wc_r' + row, sps(text).pins]; }
    function onFan(k) { return ['wc_fan12', fanPins(k)]; }
    function onBb(a, b) { return ['wc_bb4', [bbRow(44.04, a), bbRow(44.04, b)]]; }
    var ENDS = {
      wl_s1: [onPi(1, 3, 5, 9)], wl_s6: [onRail('S6'), onShield(3, 'A4:S')], wl_s7: [onShield(1, 'D17:SVG')], wl_lcd2: [onRail('LCD #2'), onShield(3, 'D47:S D48:S')],
      wl_d28: [onServo(4)], wl_y1: [onShield(3, 'D49:SVG')], wl_y2: [onShield(1, 'D4:SVG')], wl_bz: [onPi(11, 14)],
      wl_s10: [onRail('S10'), onShield(2, 'D34:S D35:S')], wl_s15: [onShield(2, 'D24:SVG')], wl_d29: [onServo(5)],
      wl_d27: [onServo(1)], wl_d38: [onServo(2)], wl_d39: [onServo(3)],
      wl_s13: [onShield(3, 'A3:SVG')], wl_d30: [onServo(6)],
      wl_s5: [onRail('S5'), onShield(3, 'A2:S')], wl_s8: [onRail('S8'), onShield(2, 'D25:S')], wl_d26: [onServo(0)],
      wl_s14: [onShield(2, 'D22:SVG')], wl_rc1: [onPi(17, 19, 20, 21, 22, 23, 24)], wl_lcd3: [onRail('LCD #3'), onShield(2, 'D31:S D32:S')],
      wl_d33: [onShield(2, 'D33:SVG')], wl_d37: [onShield(2, 'D37:SVG')], wl_ce1: [onPi(26)],
      wb_s9: [onRail('S9'), onShield(1, 'D20:S D21:S')], wl_ffu1: [onFan(0)], wl_ffu2: [onFan(1)], wb_as: [onFan(2)],
      wl_s11: [onBb(5, 8)], wl_s12: [onBb(14, 17)]
    };
    var lengths = [], byOut = {};
    out.forEach(function (it) { byOut[it.id] = it; });
    Object.keys(LEN).forEach(function (id) {
      var L = LEN[id], inner = 0;
      if (typeof L === 'number') return;
      (ENDS[id] || []).forEach(function (e) { e[1].forEach(function (p) { inner = Math.max(inner, 0.5 + along(BR[e[0]], p)); }); });
      var path = L.path + (LEN['#' + L.hole] || 0), toBoard = L.dest !== 'RC522 #1';
      var need = Math.max(ceil5((path + (toBoard ? 10 : 5)) * 1.2), ceil5((path + inner) * 1.1)), cut = Math.max(need, L.team || 0);
      lengths.push({ id: id, label: L.label, hole: L.hole, dest: L.dest, n: L.n, path: r3(path), inner: r3(inner), need: need, team: L.team, cut: cut });
      Object.assign(byOut[id].wireInfo, { path: Math.round(path + inner), inner: Math.round(inner), len: cut, team: L.team });
      var part = by[L.part];
      if (part && part.memo) part.memo = part.memo.replace(id === 'wl_ce1' ? /(CE1은 24-2 구멍 )\d+/ : /(· 선(?:은 [^·]*?)? )\d+(?=cm)/, '$1' + cut);
    });
    function span(id) { var it = byOut[id]; return plen(it.points) + (it.plugs.length ? 0.8 : 0); }
    [['wp_k1_tec', 't1'], ['wp_k2_tec', 't2'], ['wp_k1_fan', 'f1'], ['wp_k2_fan', 'f2'], ['wp_humid', 'h']].forEach(function (a) {
      var w = byOut[a[0]].wireInfo, o = span(a[0]), p = span('wp_i_' + a[1] + 'p'), n = span('wp_i_' + a[1] + 'n');
      var cp = Math.max(w.len, ceil5((o + p) * 1.1)), cn = Math.max(w.len, ceil5((o + n) * 1.1));
      Object.assign(w, { team: w.len, path: Math.round(o + Math.max(p, n)), inner: Math.round(Math.max(p, n)), cm: cp + cn, len: Math.max(cp, cn), lenText: cp === cn ? '' : '+ ' + cp + 'cm · − ' + cn + 'cm' });
      lengths.push({ id: a[0], label: byOut[a[0]].name, hole: w.hole, dest: '12V', n: 2, path: r3(o), inner: r3(Math.max(p, n)), innerP: r3(p), innerN: r3(n), cutP: cp, cutN: cn, team: w.team, cut: w.len });
    });
    var linkCm = lkPins.map(function (p) { return ceil5(along(byOut.wp_i_link.points, p) * 1.1); }), a3 = ceil5(span('wp_i_aod3') * 1.1);
    linkCm = [0, 2, 4].map(function (i) { return Math.max(linkCm[i], linkCm[i + 1]); });
    Object.assign(byOut.wp_i_link.wireInfo, { cm: linkCm.reduce(function (s, v) { return s + 2 * v; }, 0), len: Math.max.apply(null, linkCm), lenText: '#1 ' + linkCm[0] + ' · #2 ' + linkCm[1] + ' · #4 ' + linkCm[2] + 'cm씩 2가닥' });
    Object.assign(byOut.wp_i_aod3.wireInfo, { cm: a3 * 2, len: a3 });
    byOut.wc_usb.wireInfo.cm = byOut.wc_usb.wireInfo.len;
    (function (it, total) { Object.assign(it.wireInfo, { team: it.wireInfo.len, path: Math.round(total), inner: Math.round(total - along(it.points, [43.25, 3, -16.9])), len: Math.max(it.wireInfo.len, ceil5(total * 1.1)) }); })(byOut.wp_k1_small_n, span('wp_k1_small_n'));
    out.forEach(function (it) {
      var w = it.wireInfo;
      if (it.wireRole === 'lead' || it.wireRole === 'power' || it.wireRole === 'ctrl' || it.id === 'wb_s9' || it.id === 'wb_as') {
        if (w.type === '어댑터 전원선') w.spec = '어댑터에 달린 선';
        else if (w.type === '12V 부하선') w.spec = it.wireRole === 'power' ? '얇은 선 1가닥 (점퍼선 금지)' : '팬에 달린 선 → PCT 레버 커넥터';
        else if (it.id === 'wc_usb') w.spec = 'USB-A → USB-B 케이블';
        else if (it.wireRole === 'ctrl') w.spec = w.len ? WR.jumperSpec(w.len) : '들어온 선의 끝 커넥터';
        else w.spec = WR.specOf(w.len || 0, w.kind);
      } else if (it.wireRole === 'bundle') w.spec = '케이블 타이 6cm 간격 · 벽에서 약 1.2cm';
      else if (it.wireRole === 'seal') w.spec = '글루건 · 실리콘 금지';
      it.bomGroup = bomName(it, w);
      it.bomNote = BOM_NOTE[it.bomGroup.split(' (')[0]] || '';
      if (it.wire) it.labelAt = midOf(it.points);
      delete w.kind;
      if (!it.memo) it.memo = [w.from && w.to ? w.from + ' → ' + w.to : '', w.strands ? w.strands + '가닥' : '', w.hole && /^(24|P-)/.test(w.hole) ? '관통구 ' + w.hole : '', w.spec, w.note].filter(Boolean).join(' · ');
    });
    WR.lengths = lengths;
    WR.holes = H;
    return out;
  };
})(window);
