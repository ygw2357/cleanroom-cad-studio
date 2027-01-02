(function (global) {
  'use strict';

  var CP = global.CRStudio.CircuitParts;
  var D = CP.DEFS;
  CP.V62_ORDER = [];

  var C12 = '#1971c2', C5 = '#e03131', C3 = '#7048e8', GND = '#212529', GRN = '#2f9e44', ORG = '#e8590c', YEL = '#f08c00', CYN = '#0c8599', ANA = '#ae3ec9';

  function txt(x, y, s, size, fill, anchor) {
    return '<text x="' + x + '" y="' + y + '" text-anchor="' + (anchor || 'middle') + '" font-size="' + size + '" font-weight="800" fill="' + fill + '">' + s + '</text>';
  }
  function box(x, y, w, h, rx, fill, stroke, sw) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + rx + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 1) + '"' : '') + '/>';
  }
  function dot(x, y, rad, fill, stroke, sw) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + rad + '" fill="' + fill + '"' + (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 1) + '"' : '') + '/>';
  }
  function path(d, stroke, sw) {
    return '<path d="' + d + '" fill="none" stroke="' + stroke + '" stroke-width="' + sw + '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function pin(id, label, x, y, role, voltage, side, protocol) {
    return { id: id, label: label, x: x, y: y, role: role, voltage: voltage, side: side, protocol: protocol };
  }
  function def(kind, name, shortName, category, badge, w, h, pins, art, extra) {
    D[kind] = Object.assign({ kind: kind, name: name, shortName: shortName, category: category, badge: badge, w: w, h: h, pins: pins, svg: function () { return art; } }, extra || {});
    CP.V62_ORDER.push(kind);
  }
  function module(kind, name, shortName, category, badge, board, rows, art, extra) {
    var ys = rows.length === 4 ? [18, 35, 52, 69] : [24, 43, 62], s = box(16, 6, 96, 74, 7, board, '#0b0e13', 1.6);
    var pins = rows.map(function (q, i) {
      s += txt(25, ys[i] + 2.6, q[1], 7.4, '#f8fafc');
      return pin(q[0], q[1], 10, ys[i], q[2], q[3], 'left', q[4]);
    });
    def(kind, name, shortName, category, badge, 118, 86, pins, s + art, extra);
  }

  module('ky021', 'KY-021 리드 스위치 (S14 · S15)', 'KY-021', 'sensor', 'D22 · D24 · LOW=닫힘', '#1b1f27', [
    ['S', 'S', 'digital', '5V', '쉴드 같은 묶음의 S · LOW = 닫힘 (실물 확인)'],
    ['V', '+', 'power_5v', '5V', '가운데 핀 → 쉴드 같은 묶음의 V'],
    ['G', '−', 'gnd', '0V', '쉴드 같은 묶음의 G']
  ], path('M38 40 H46 M98 40 H106', '#ced4da', 2.4) + box(46, 33, 52, 14, 7, '#d8f5a2', '#74b816', 1.2) + path('M50 39 H74 M70 42 H94', '#495057', 1.6) + txt(72, 68, 'KY-021', 7.6, '#ffd43b'));

  module('ky012', 'KY-012 액티브 부저', 'KY-012 부저', 'actuator', '파이 11번 · 3.3V 신호', '#1b1f27', [
    ['S', 'S', 'digital', '3.3V', '파이 물리 11번 GPIO17'],
    ['NC', '·', 'digital', '비움', '가운데 핀은 꽂지 않음'],
    ['G', '−', 'gnd', '0V', '파이 GND 물리 14번']
  ], dot(74, 38, 20, '#0b0d11', '#495057', 1.6) + dot(74, 38, 4.6, '#343a40', '#868e96', 1) + txt(74, 71, 'KY-012', 7.6, '#ffd43b'), { noPower: true });

  module('touch_smartkit', 'SMARTKIT 터치 센서 (황색등 켜고 끄기)', '터치 센서', 'sensor', 'D37 · V/G/S', '#1c5fd6', [
    ['V', 'V', 'power_5v', '5V', '쉴드 D37의 V'],
    ['G', 'G', 'gnd', '0V', '쉴드 D37의 G'],
    ['S', 'S', 'digital', '5V', '쉴드 D37의 S']
  ], dot(74, 38, 21, 'none', '#f8fafc', 3) + dot(74, 38, 10, '#f8fafc') + txt(74, 72, 'SMARTKIT 터치', 7, '#f8fafc'));

  var stripes = '';
  for (var i = 0; i < 7; i++) stripes += box(42 + i * 9.4, 13, 5.2, 46, 1, i % 2 ? '#ffe8cc' : '#ffc078');
  module('water_sensor', 'Water Sensor 누수 기판 (S13)', 'Water Sensor', 'sensor', 'A3 · S/+/−', '#c92a2a', [
    ['S', 'S', 'analog', '0~5V', '쉴드 A3의 S · 젖을 때 값은 재서 정함'],
    ['V', '+', 'power_5v', '5V', '쉴드 A3의 V'],
    ['G', '−', 'gnd', '0V', '쉴드 A3의 G']
  ], stripes + txt(72, 72, 'WATER SENSOR', 6.6, '#fff5f5'));

  module('rgbled_yf', 'YFROBOT RGBLED Module (황색등)', '황색등 RGBLED', 'actuator', 'D49 · D4 · V/G/S', '#274b8f', [
    ['V', 'V', 'power_5v', '5V', '쉴드 같은 묶음의 V'],
    ['G', 'G', 'gnd', '0V', '쉴드 같은 묶음의 G'],
    ['S', 'S', 'digital', '5V', '쉴드 같은 묶음의 S · 한 가닥 신호 (실물 확인)']
  ], box(56, 20, 36, 36, 5, '#f8f9fa', '#ced4da', 1.2) + dot(74, 38, 12, '#ffe066', '#fab005', 1.6) + txt(74, 72, 'RGBLED · YFROBOT', 6.4, '#ffe066'));

  module('rgb_led_cc', 'RGB LED #1 상태 표시 (공통 −)', 'RGB LED 공통 −', 'actuator', 'D41~43 · 330Ω ×3', '#1b1f27', [
    ['R', 'R', 'digital', '5V', '쉴드 D41 S → 330Ω → R'],
    ['GR', 'G', 'digital', '5V', '쉴드 D42 S → 330Ω → G'],
    ['B', 'B', 'digital', '5V', '쉴드 D43 S → 330Ω → B'],
    ['COM', '−', 'gnd', '0V', '공통 핀 → 쉴드 D41의 G']
  ], [18, 35, 52].map(function (y) { return box(36, y - 4, 26, 8, 3, '#e3cf9b', '#8a6f24', 0.8) + path('M43 ' + (y - 3) + ' V' + (y + 3) + ' M49 ' + (y - 3) + ' V' + (y + 3), '#e8590c', 1.6); }).join('') + dot(88, 36, 16, '#e7f5ff', '#74c0fc', 1.6) + txt(88, 39, 'RGB', 8, '#1864ab') + txt(80, 73, '330Ω ×3', 7, '#ffd43b'), { noPower: true });

  def('ntc_mf5a', 'NTC MF5A-3 10K (2핀)', 'NTC 10K 2핀', 'sensor', '미니 브레드보드 10kΩ', 120, 52, [
    pin('LEAD_A', '선 2', 10, 16, 'analog', '0~5V', 'left', '미니 브레드보드 5행(S11) · 14행(S12)'),
    pin('LEAD_B', '선 1', 10, 34, 'gnd', '0V', 'left', '미니 브레드보드 8행(S11) · 17행(S12) · 극성 없음')
  ], path('M14 16 H66 Q84 16 90 25', '#adb5bd', 2.4) + path('M14 34 H66 Q84 34 90 25', '#adb5bd', 2.4) + dot(97, 25, 10, '#212529', '#000', 1) + txt(56, 48, 'MF5A-3 10K', 7.4, '#495057'), { noPower: true });

  def('cooling_kit_v62', '펠티어 쿨링 키트 (TEC1-12706 + 팬 2개)', '쿨링 키트', 'actuator', '12V 4.5~6.2A', 250, 158, [
    pin('TEC+', 'TEC 빨강', 10, 22, 'power_12v', '12V', 'left', '제어부 PCT-214(+) · 16AWG 파랑'),
    pin('TEC-', 'TEC 검정', 10, 42, 'gnd', '스위칭 −', 'left', 'AOD4184 ② 부하 − · 16AWG 검정'),
    pin('BIG+', '큰 팬 빨강', 10, 68, 'power_12v', '12V', 'left', '키트 쪽 PCT-213 (팬 +)'),
    pin('BIG-', '큰 팬 검정', 10, 88, 'gnd', '0V', 'left', '늘 켜짐 · 키트 쪽 − PCT'),
    pin('SML+', '작은 팬 빨강', 10, 114, 'power_12v', '12V', 'left', '키트 쪽 PCT-213 (팬 +)'),
    pin('SML-', '작은 팬 검정', 10, 134, 'gnd', '0V', 'left', '제습은 AOD4184 #4 ② · 재가열은 키트 쪽 − PCT')
  ], box(18, 6, 226, 146, 9, '#eef2f6', '#94a3b8', 1.5) +
    [['TEC +', 22], ['TEC −', 42], ['큰 팬 +', 68], ['큰 팬 −', 88], ['작은 팬 +', 114], ['작은 팬 −', 134]].map(function (q) { return txt(24, q[1] + 2.8, q[0], 7.6, '#1e293b', 'start'); }).join('') +
    box(76, 16, 62, 34, 4, '#f8fafc', '#94a3b8', 1.3) + txt(107, 37, 'TEC1-12706', 8, '#1e293b') +
    box(150, 18, 84, 84, 7, '#1f242b', '#0b0e13', 1.6) + dot(192, 60, 36, '#2b303a', '#495057', 1.4) + path('M192 60 L192 28 M192 60 L220 76 M192 60 L164 76', '#868e96', 7) + dot(192, 60, 11, '#111418', '#495057', 1.2) +
    box(82, 92, 48, 48, 5, '#1f242b', '#0b0e13', 1.4) + dot(106, 116, 20, '#2b303a', '#495057', 1.2) + path('M106 116 L106 99 M106 116 L121 125 M106 116 L91 125', '#868e96', 4.4) + dot(106, 116, 6, '#111418') +
    [0, 1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return box(152 + k * 9.2, 110, 4.6, 32, 1, '#cbd5e1', '#64748b', 0.5); }).join(''));

  function dist(kind, name, no, four) {
    var k = four ? '214' : '213', A = '#' + no;
    var P = [
      pin('IN_P', '어댑터 +', 10, 40, 'power_12v', '12V', 'left', 'PCT-212 → ATO 7.5A 퓨즈 → PCT-214(+)'),
      pin('IN_N', '어댑터 −', 10, 132, 'gnd', '0V', 'left', 'PCT-' + k + '(−) · 공통 GND에 묶지 않음'),
      pin('P_TEC', 'TEC +', 200, 20, 'power_12v', '12V (7.5A 뒤)', 'right', 'PCT-214(+) → TEC1-12706 빨간 선'),
      pin('P_AOD', A + ' ①', 200, 68, 'power_12v', '12V (2A 뒤)', 'right', '팬 + 선 중간 → AOD4184 ' + A + ' ① 전원 +'),
      pin('P_FAN', '팬 +', 200, 88, 'power_12v', '12V (2A 뒤)', 'right', '팬 ATO 2A 퓨즈 → PCT-212 → 키트 쪽 PCT-213'),
      pin('N_AOD', A + ' ③', 200, 112, 'gnd', '0V', 'right', 'PCT-' + k + '(−) → AOD4184 ' + A + ' ③ 전원 −'),
      pin('N_FAN', '팬 −', 200, 152, 'gnd', '0V', 'right', 'PCT-' + k + '(−) → 키트 쪽 팬 − PCT')
    ];
    if (four) {
      P.push(pin('P_AOD4', '#4 ①', 200, 40, 'power_12v', '12V (7.5A 뒤)', 'right', 'PCT-214(+) 구멍 4 → AOD4184 #4 ① 전원 +'));
      P.push(pin('N_AOD4', '#4 ③', 200, 132, 'gnd', '0V', 'right', 'PCT-214(−) 구멍 4 → AOD4184 #4 ③ 전원 −'));
    }
    var s = box(16, 4, 178, 168, 9, '#f8f9fa', '#adb5bd', 1.4) +
      path('M10 40 H104 M128 20 H200' + (four ? ' M128 40 H200' : '') + ' M117 52 V68 H146 M160 68 H200 M160 88 H200', C12, 3.4) +
      path('M10 132 H104 M128 112 H200 M128 152 H200' + (four ? ' M128 132 H200' : ''), GND, 3.4) +
      box(24, 28, 22, 24, 3, '#e9ecef', '#f76707', 1.5) + txt(35, 24, 'PCT-212', 6.6, '#495057') +
      box(54, 27, 40, 26, 5, '#7c2d12', '#431407', 1.3) + txt(74, 44, '7.5A', 10.5, '#ffe8cc') +
      box(104, 12, 26, 40, 4, '#e9ecef', '#f76707', 1.5) + txt(117, 35, '214', 8, '#1864ab') +
      box(104, 60, 30, 16, 4, '#a61e4d', '#64113a', 1) + txt(119, 71, '2A', 8.6, '#fff0f6') +
      box(142, 60, 20, 36, 4, '#e9ecef', '#f76707', 1.5) + txt(152, 81, '212', 7.4, '#1864ab') +
      box(104, 102, 26, 60, 4, '#e9ecef', '#f76707', 1.5) + txt(117, 135, k, 8, '#212529') +
      P.slice(2).map(function (p) { return txt(189, p.y - 3.4, p.label, 6.6, '#343a40', 'end'); }).join('') +
      txt(56, 164, '− 는 공통 GND에 묶지 않음', 6, '#c92a2a');
    def(kind, name, '12V 10A 분배', 'control', 'ATO 7.5A + 2A · PCT', 210, 176, P, s);
  }
  dist('dist_12v10a_dehum', '12V 10A #1 퓨즈 · 레버 분배 (제습)', 1, true);
  dist('dist_12v10a_reheat', '12V 10A #2 퓨즈 · 레버 분배 (재가열)', 2, false);

  function pct(kind, holes, plus, rev) {
    var h = holes === 3 ? 54 : 42, role = plus ? 'power_12v' : 'gnd', v = plus ? '12V' : '−', nm = 'PCT-21' + holes;
    var L = rev ? 66 : 8, R = rev ? 8 : 66, ls = rev ? 'right' : 'left', rs = rev ? 'left' : 'right';
    var P = [pin('P1', '구멍 1', L, h / 2, role, v, ls, nm + ' 레버 커넥터 · 1.2cm 벗겨 끝까지')];
    if (holes === 3) P.push(pin('P2', '구멍 2', R, 15, role, v, rs, nm + ' 구멍 2'), pin('P3', '구멍 3', R, 39, role, v, rs, nm + ' 구멍 3'));
    else P.push(pin('P2', '구멍 2', R, h / 2, role, v, rs, nm + ' 구멍 2'));
    var s = box(14, 3, 46, h - 6, 5, '#f1f3f5', '#868e96', 1.3);
    for (var n = 0; n < holes; n++) s += box(18 + n * (38 / holes), 7, 34 / holes, 11, 2, '#f76707', '#d9480f', 0.7);
    def(kind, nm + ' 레버 커넥터 (' + (plus ? '+' : '−') + ')', nm, 'control', '32A · 250V', 74, h, P, s + txt(37, h - 9, nm.slice(4) + (plus ? ' +' : ' −'), 9, plus ? '#1864ab' : '#212529'));
  }
  pct('pct_213_p', 3, true);
  pct('pct_213_n', 3, false);
  pct('pct_212_p', 2, true);
  pct('pct_212_n', 2, false);
  pct('pct_213_out', 3, true, true);
  pct('pct_212_in_p', 2, true, true);
  pct('pct_212_in_n', 2, false, true);

  function adapter(kind, name, line1, line2, role, volt, usbc) {
    var P = usbc ? [pin('USB_C', 'USB-C', 148, 33, 'power_5v', '5V 3A', 'right', '라즈베리파이 4의 USB-C 단자에 직접')] :
      [pin('OUT_P', '+', 148, 20, role, volt, 'right', name + ' +'), pin('OUT_N', '−', 148, 46, 'gnd', '0V', 'right', name + ' −')];
    def(kind, name, line1, 'control', line2, 156, 66, P,
      box(6, 6, 126, 54, 9, '#212529', '#0b0e13', 1.6) + txt(69, 30, line1, 12, '#f8fafc') + txt(69, 46, line2.replace('&', '&amp;'), 7.6, '#ced4da') +
      (usbc ? path('M132 33 H148', '#868e96', 4) : path('M132 20 H148', role === 'power_12v' ? C12 : C5, 4) + path('M132 46 H148', '#495057', 4)));
  }
  adapter('adp_12v10a', '12V 10A 어댑터', '12V 10A', '16AWG 탈피 (파랑 + · 검정 −)', 'power_12v', '12V');
  adapter('adp_12v5a', '12V 5A 어댑터 (DS651205C)', '12V 5A', 'DC 암-탈피선 (점선 +)', 'power_12v', '12V');
  adapter('adp_5v3a', 'COK-2310 (서보용 5V 3A)', '5V 3A', 'COK-2310 · USB-A 탈피', 'power_5v', '5V');
  adapter('adp_5v2a', 'SRM05020 (센서 레일용 5V 2A)', '5V 2A', 'SRM05020 · USB-A 탈피', 'power_5v', '5V');
  adapter('adp_usbc', 'W&T 5V 3A USB-C (파이)', '5V 3A', 'W&T · USB-C', 'power_5v', '5V', true);

  def('diode_1n4007', '다이오드 1N4007', '1N4007', 'control', '은색 띠 → ①', 88, 34, [
    pin('K', '은색 띠', 8, 15, 'power_12v', '12V', 'left', 'AOD4184 #3 ① 전원 +에 함께 물림'),
    pin('A', '반대쪽', 80, 15, 'gnd', '스위칭 −', 'right', 'AOD4184 #3 ② 부하 −에 함께 물림')
  ], path('M8 15 H80', '#adb5bd', 2.6) + box(26, 7, 36, 16, 3, '#212529', '#000', 1) + box(30, 7, 5, 16, 0, '#dee2e6') + txt(44, 32, '1N4007', 7.4, '#495057'));

  def('mega_2560_base', 'Arduino Mega 2560 (쉴드 아래)', 'Mega 2560', 'control', '쉴드가 위에 끼워짐', 244, 62, [
    pin('USB_B', 'USB-B', 236, 31, 'digital', '5V USB', 'right', '파이 USB-A에서 한 줄 · 전원 + 시리얼')
  ], box(8, 6, 206, 50, 7, '#0b6fb8', '#084c7f', 1.6) + txt(104, 28, 'Arduino Mega 2560', 12.5, '#f8fafc') + txt(104, 44, '쉴드 V2.0이 위에 끼워짐 · 전원은 파이 USB', 7.4, '#d0ebff') + box(206, 17, 28, 28, 3, '#ced4da', '#64748b', 1.2));

  D.rpi4_v62 = Object.assign({}, D.rpi4, {
    kind: 'rpi4_v62', shortName: 'RPi 4 (전원 · USB)', badge: 'GPIO 3.3V · USB-C 5V 3A',
    pins: D.rpi4.pins.filter(function (p) { return p.id !== 'USB_SER'; }).concat([
      pin('USB_C', 'USB-C 전원', 51, 196, 'power_5v', '5V 3A', 'bottom', 'W&T 5V 3A 어댑터 (멀티탭 6번) · 5V 헤더 핀에는 꽂지 않음'),
      pin('USB_A', 'USB-A', 300, 105, 'digital', '5V USB', 'right', '메가 USB-B로 한 줄 · 전원 + 시리얼')
    ])
  });
  CP.V62_ORDER.push('rpi4_v62');

  CP.getV62List = function () { return CP.V62_ORDER.map(function (k) { return D[k]; }); };

  function build() {
    var nodes = [], wires = [];
    function N(id, kind, x, y, label, memo) { nodes.push({ id: id, kind: kind, x: x, y: y, rot: 0, flipX: false, label: label, memo: memo || '' }); }
    function ep(s) { var k = s.indexOf('.'); return { node: 'v_' + s.slice(0, k), pin: s.slice(k + 1) }; }
    function W(from, to, color, note) { wires.push({ id: 'v62_' + (wires.length + 1), from: ep(from), to: ep(to), color: color, style: 'curved', note: note || '' }); }
    function node(id) { return N.bind(null, 'v_' + id); }

    node('a1')('adp_12v10a', 20, 50, '12V 10A #1 (멀티탭 1번)', '제습 쿨링 키트');
    node('d1')('dist_12v10a_dehum', 220, 30, '제어부 분배 #1 (제습)', 'PCT-212 · ATO 7.5A · PCT-214 ×2 · 팬 2A');
    node('m1')('mosfet_hw532', 480, 30, 'AOD4184 #1 (D3 제습 TEC)', '약 490Hz');
    node('m4')('mosfet_hw532', 480, 142, 'AOD4184 #4 (D7 제습 작은 팬)', '켜고 끄기만');
    node('p1p')('pct_213_p', 690, 34, '키트 쪽 팬 +', '제습');
    node('p1b')('pct_212_n', 690, 114, '키트 쪽 큰 팬 −', '제습');
    node('p1s')('pct_212_n', 690, 182, '키트 쪽 작은 팬 −', '제습');
    node('k1')('cooling_kit_v62', 830, 40, '제습 쿨링 키트', 'A 오른벽 · 작은 팬만 D7이 켜고 끔');

    node('a2')('adp_12v10a', 20, 290, '12V 10A #2 (멀티탭 2번)', '재가열 쿨링 키트');
    node('d2')('dist_12v10a_reheat', 220, 270, '제어부 분배 #2 (재가열)', 'PCT-212 · ATO 7.5A · PCT-214 · 213 · 팬 2A');
    node('m2')('mosfet_hw532', 480, 290, 'AOD4184 #2 (D5 재가열 TEC)', '최대 30%');
    node('p2p')('pct_213_p', 690, 276, '키트 쪽 팬 +', '재가열');
    node('p2n')('pct_213_n', 690, 362, '키트 쪽 팬 −', '재가열');
    node('k2')('cooling_kit_v62', 830, 270, '재가열 쿨링 키트', 'A 오른벽 · 팬 2개 늘 켜짐');

    node('f1')('fan_120', 1310, 20, 'FFU 팬 #1 (F1)', 'P12 Pro · 관통구 P-M');
    node('f2')('fan_120', 1456, 20, 'FFU 팬 #2 (F2)', 'P12 Pro · 관통구 P-M');
    node('f3')('fan_120', 1602, 20, '에어샤워 팬 (F3)', 'P12 Pro · 상자 밖');
    node('fb')('fan_board_12v', 1380, 220, '팬 보드 (만능기판 #2)', '330Ω ×2 · 10kΩ ×6 · 470µF 35V · 공통 GND 44행');
    node('a3')('adp_12v5a', 1160, 200, '12V 5A (멀티탭 3번)', 'PCT-212 ×2 · ATO 2A');
    node('p3')('pct_213_out', 1250, 316, '팬 보드 PCT-213 (+)', '제어부 바닥');
    node('m3')('mosfet_hw532', 1130, 410, 'AOD4184 #3 (D6 가습실 팬)', '12V 5A 계통');
    node('dd')('diode_1n4007', 1330, 420, '1N4007', 'AOD4184 #3 ①-②에 함께 물림');
    node('php')('pct_212_in_p', 1000, 458, '가습실 쪽 팬 +', '관통구 P-A 밖');
    node('phn')('pct_212_in_n', 1000, 528, '가습실 쪽 팬 −', '관통구 P-A 밖');
    node('hf')('fan_80_12v', 850, 472, '가습실 12V 팬', '문(D30)이 열렸을 때만');

    node('a5')('adp_5v2a', 20, 560, '5V 2A (멀티탭 5번)', 'SRM05020');
    node('rail')('sensor_rail_5v', 220, 540, '센서 레일 (MB-102)', '100µF · 0.1µF · 센서 5개 + LCD 2개');
    node('lcd2')('lcd1602_i2c', 470, 540, 'LCD1602 #2 나가기', '청정 구역 · 관통구 24');
    node('lcd3')('lcd1602_i2c', 470, 672, 'LCD1602 #3 들어가기', '오른벽 밖');
    node('s9')('sdp810', 690, 660, 'S9 SDP810 차압', '뒷벽 밖 · I2C 혼자');
    node('s5')('mq135', 40, 740, 'S5 MQ-135 외기', '윗면');
    node('s6')('mq135', 150, 740, 'S6 MQ-135 청정', '관통구 24');
    node('s10')('hcsr04', 266, 780, 'S10 HC-SR04', '에어샤워 · 관통구 P-D');
    node('s8')('ppd42ns', 470, 806, 'S8 PPD42NS 외기', '레일 5V · 윗면');

    node('sh')('mega_sensor_shield_v2', 860, 690, 'Mega Sensor Shield V2.0', '신호 40 · V 11 · G 16');
    node('mega')('mega_2560_base', 920, 930, 'Arduino Mega 2560', '쉴드 아래');

    node('s7')('pm_g7', 690, 1030, 'S7 PM-G7 (D17)', '쉴드 5V · 관통구 24 · RX 비움');
    node('s14')('ky021', 920, 1040, 'S14 바깥문 (D22)', '오른벽 밖');
    node('s15')('ky021', 1090, 1040, 'S15 안쪽 문 (D24)', '관통구 P-D');
    node('s13')('water_sensor', 1260, 1040, 'S13 누수 (A3)', '관통구 P-A');
    node('y1')('rgbled_yf', 920, 1160, '황색등 1 (D49)', '관통구 24');
    node('y2')('rgbled_yf', 1090, 1160, '황색등 2 (D4)', '관통구 24');
    node('tc')('touch_smartkit', 1260, 1160, '터치 센서 (D37)', '조작부 · 관통구 24-2');
    node('es')('estop_button', 1430, 1160, '비상 정지 버튼 (D33)', '조작부 · 관통구 24-2');
    node('rgb')('rgb_led_cc', 1430, 1040, 'RGB LED #1 (D41~43)', '제어부 위');
    node('bb')('mini_breadboard_170', 1300, 700, '미니 브레드보드 (NTC)', '10kΩ ×2 · 쉴드 5V만');
    node('n1')('ntc_mf5a', 1520, 716, 'S11 NTC 제습', '관통구 P-K4');
    node('n2')('ntc_mf5a', 1520, 796, 'S12 NTC 재가열', '관통구 P-K7');

    node('a4')('adp_5v3a', 1660, 860, '5V 3A (멀티탭 4번)', 'COK-2310');
    node('sb')('servo_board_5v', 1880, 740, '서보 보드 (만능기판 #1)', '470µF 25V ×4 · 5핀 헤더 ×7');
    node('h1')('servo_sg90', 1380, 540, 'H1 외기 문 (D26)', 'SG90 · 윗면');
    node('h2')('servo_sg90', 1534, 540, 'H2 리턴 플랩 1 (D27)', 'SG90 · 관통구 P-C');
    node('h3')('servo_sg90', 1688, 540, 'H3 리턴 플랩 2 (D38)', 'SG90 · 관통구 P-C');
    node('h4')('servo_sg90', 1842, 540, 'H4 리턴 플랩 3 (D39)', 'SG90 · 관통구 P-C');
    node('h7')('servo_sg90', 2240, 540, 'H7 가습실 문 (D30)', 'SG90 · 관통구 P-A');
    node('h5')('servo_sf006c', 1996, 552, 'H5 안쪽 문 (D28)', 'SF006C · 관통구 24');
    node('h6')('servo_sf006c', 2118, 552, 'H6 바깥문 (D29)', 'SF006C · 관통구 P-D');

    node('rc1')('rc522', 1800, 20, 'RC522 #1 들어가기 (CE0)', '3.3V 전용 · 오른벽 밖');
    node('rc2')('rc522', 2070, 20, 'RC522 #2 나가기 (CE1)', '3.3V 전용 · 조작부 · 관통구 24-3, 24-2');
    node('pi')('rpi4_v62', 1800, 270, 'Raspberry Pi 4 (제어부 위층)', '헤더 14핀 사용');
    node('a6')('adp_usbc', 1620, 420, '5V 3A USB-C (멀티탭 6번)', 'W&T');
    node('s1')('aht20_bmp280', 2200, 250, 'S1 AHT20+BMP280', '3.3V 전용 · 관통구 24');
    node('bz')('ky012', 2200, 380, '부저 KY-012', '관통구 24');

    W('a1.OUT_P', 'd1.IN_P', C12, '어댑터 + → PCT-212 → ATO 7.5A · 45cm 넘게 남김');
    W('a1.OUT_N', 'd1.IN_N', GND, '어댑터 − → PCT-214(−) · 공통 GND에 묶지 않음');
    W('d1.P_TEC', 'k1.TEC+', C12, '16AWG 파랑 95cm · TEC 빨간 선');
    W('m1.VOUT-', 'k1.TEC-', GND, 'AOD4184 #1 ② 부하 − · 16AWG 검정 105cm');
    W('d1.P_AOD', 'm1.VIN+', C12, 'AOD4184 #1 ① · 팬 2A 퓨즈 뒤');
    W('d1.N_AOD', 'm1.VIN-', GND, 'AOD4184 #1 ③');
    W('d1.P_AOD4', 'm4.VIN+', C12, 'AOD4184 #4 ① · PCT-214(+) 구멍 4');
    W('d1.N_AOD4', 'm4.VIN-', GND, 'AOD4184 #4 ③ · PCT-214(−) 구멍 4');
    W('d1.P_FAN', 'p1p.P1', C12, '16AWG 파랑 90cm');
    W('p1p.P2', 'k1.BIG+', C12, '큰 팬 빨간 선 (늘 켜짐)');
    W('p1p.P3', 'k1.SML+', C12, '작은 팬 빨간 선 · 관통구 P-K4');
    W('d1.N_FAN', 'p1b.P1', GND, '16AWG 검정 95cm');
    W('p1b.P2', 'k1.BIG-', GND, '큰 팬 검은 선');
    W('m4.VOUT-', 'p1s.P1', GND, 'AOD4184 #4 ② · 얇은 선 검정 115cm');
    W('p1s.P2', 'k1.SML-', GND, '작은 팬 검은 선 · 관통구 P-K4');
    W('sh.D3', 'm1.PWM', ORG, 'D3 S → 초록 단자 PWM');
    W('sh.D3_G', 'm1.GND_IN', GND, 'D3 G → 초록 단자 GND');
    W('sh.D7', 'm4.PWM', ORG, 'D7 S → 초록 단자 PWM');
    W('sh.D7_G', 'm4.GND_IN', GND, 'D7 G → 초록 단자 GND');

    W('a2.OUT_P', 'd2.IN_P', C12, '어댑터 + → PCT-212 → ATO 7.5A · 30cm 넘게 남김');
    W('a2.OUT_N', 'd2.IN_N', GND, '어댑터 − → PCT-213(−) · 공통 GND에 묶지 않음');
    W('d2.P_TEC', 'k2.TEC+', C12, '16AWG 파랑 80cm · TEC 빨간 선');
    W('m2.VOUT-', 'k2.TEC-', GND, 'AOD4184 #2 ② 부하 − · 16AWG 검정 95cm');
    W('d2.P_AOD', 'm2.VIN+', C12, 'AOD4184 #2 ① · 팬 2A 퓨즈 뒤');
    W('d2.N_AOD', 'm2.VIN-', GND, 'AOD4184 #2 ③');
    W('d2.P_FAN', 'p2p.P1', C12, '16AWG 파랑 80cm');
    W('p2p.P2', 'k2.BIG+', C12, '큰 팬 빨간 선 · 관통구 P-K7');
    W('p2p.P3', 'k2.SML+', C12, '작은 팬 빨간 선');
    W('d2.N_FAN', 'p2n.P1', GND, '16AWG 검정 80cm');
    W('p2n.P2', 'k2.BIG-', GND, '큰 팬 검은 선 · 관통구 P-K7');
    W('p2n.P3', 'k2.SML-', GND, '작은 팬 검은 선');
    W('sh.D5', 'm2.PWM', ORG, 'D5 S → 초록 단자 PWM · 최대 30%');
    W('sh.D5_G', 'm2.GND_IN', GND, 'D5 G → 초록 단자 GND');

    W('a3.OUT_P', 'fb.IN_12V', C12, 'PCT-212 → ATO 2A 퓨즈 → 7열 +12V 줄');
    W('a3.OUT_N', 'fb.IN_GND', GND, 'PCT-212 → 5열 − 줄');
    W('sh.D11', 'fb.D11_PWM', ORG, '330Ω #1 → F1 · F2의 4번 · 25kHz');
    W('sh.D12', 'fb.D12_PWM', ORG, '330Ω #2 → F3의 4번 · 25kHz');
    W('sh.D18_V', 'fb.PU_5V', C5, 'TACH 풀업 10kΩ ×3 · 5V 전용 (12V 금지)');
    W('sh.D18', 'fb.D18_T1', GRN, 'F1 회전수 · 직렬 10kΩ');
    W('sh.D19', 'fb.D19_T2', GRN, 'F2 회전수 · 직렬 10kΩ');
    W('sh.D2', 'fb.D2_T3', GRN, 'F3 회전수 · 직렬 10kΩ');
    ['1', '2', '3'].forEach(function (k) {
      var where = k === '3' ? '상자 밖 · 40cm' : '관통구 P-M · 4핀 연장 60cm';
      W('fb.F' + k + '_GND', 'f' + k + '.GND', GND, 'F' + k + ' 1번 · ' + where);
      W('fb.F' + k + '_12V', 'f' + k + '.12V', C12, 'F' + k + ' 2번 · ' + where);
      W('fb.F' + k + '_TACH', 'f' + k + '.TACH', GRN, 'F' + k + ' 3번 · ' + where);
      W('fb.F' + k + '_PWM', 'f' + k + '.PWM', ORG, 'F' + k + ' 4번 · ' + where);
    });
    W('fb.HUMID_12V', 'p3.P1', C12, '+12V 줄 54~57행 · 16AWG 파랑');
    W('p3.P3', 'm3.VIN+', C12, 'AOD4184 #3 ①');
    W('p3.P2', 'php.P1', C12, '16AWG 파랑 140cm · 자리를 정한 뒤 자름');
    W('php.P2', 'hf.VCC_12V', C12, '팬 빨간 선 · 관통구 P-A');
    W('m3.VOUT-', 'phn.P1', GND, 'AOD4184 #3 ② · 16AWG 검정 140cm');
    W('phn.P2', 'hf.GND_LOAD', GND, '팬 검은 선 · 관통구 P-A');
    W('fb.IN_GND', 'm3.VIN-', GND, 'AOD4184 #3 ③ → 팬 보드 − 줄');
    W('dd.K', 'm3.VIN+', C12, '은색 띠 → ①');
    W('dd.A', 'm3.VOUT-', GND, '띠 없는 쪽 → ②');
    W('sh.D6', 'm3.PWM', ORG, 'D6 S → 초록 단자 PWM');
    W('sh.D6_G', 'm3.GND_IN', GND, 'D6 G → 초록 단자 GND');

    W('sh.D13_G', 'fb.COMMON_GND', GND, '공통 GND 44행 1번');
    W('fb.COMMON_GND', 'sb.COMMON_GND', GND, '공통 GND 44행 2번 → 서보 보드 57행');
    W('fb.COMMON_GND', 'rail.COMMON_GND', GND, '공통 GND 44행 3번 → 레일 − 4번 구멍');

    W('a4.OUT_P', 'sb.IN_5V', C5, 'USB-A 탈피 빨강 · 50cm 이상 · 쉴드 V와 잇지 않음');
    W('a4.OUT_N', 'sb.IN_GND', GND, 'USB-A 탈피 검정');
    [['1', 'D26', '윗면'], ['2', 'D27', '관통구 P-C'], ['3', 'D38', '관통구 P-C'], ['4', 'D39', '관통구 P-C'], ['5', 'D28', '관통구 24'], ['6', 'D29', '관통구 P-D'], ['7', 'D30', '관통구 P-A · 1m 초과']].forEach(function (q) {
      W('sh.' + q[1], 'sb.H' + q[0] + '_IN', ORG, q[1] + ' S → H' + q[0] + ' 4번 · 신호만');
      W('sb.H' + q[0] + '_OUT', 'h' + q[0] + '.SIG', ORG, 'H' + q[0] + ' 3번 주황 · ' + q[2]);
      W('sb.SRV_5V', 'h' + q[0] + '.VCC_5V', C5, 'H' + q[0] + ' 2번 빨강 · 서보 보드 5V');
      W('sb.SRV_GND', 'h' + q[0] + '.GND', GND, 'H' + q[0] + ' 1번 갈색');
    });

    W('a5.OUT_P', 'rail.IN_5V', C5, 'USB-A 탈피 빨강 · 레일 1번 · 50cm 이상');
    W('a5.OUT_N', 'rail.IN_GND', GND, 'USB-A 탈피 검정 · 레일 1번');
    [['lcd2', 'VCC', 'GND', 1], ['lcd3', 'VCC', 'GND', 1], ['s9', 'VDD', 'GND', 2], ['s10', 'VCC_5V', 'GND', 3], ['s5', 'VCC_5V', 'GND', 3], ['s6', 'VCC_5V', 'GND', 3], ['s8', 'VCC_5V', 'GND', 2]].forEach(function (q) {
      W('rail.OUT_5V_' + q[3], q[0] + '.' + q[1], C5, '센서 레일 5V' + (q[0] === 's8' ? ' 5번 구멍 · PM-G7과 5V를 나눔' : ''));
      W('rail.OUT_GND_' + q[3], q[0] + '.' + q[2], GND, '센서 레일 −');
    });
    W('sh.D47', 'lcd2.SDA', GRN, '관통구 24 · 1m 초과는 얇은 선 1줄');
    W('sh.D48', 'lcd2.SCL', YEL, '관통구 24 · 1m 초과는 얇은 선 1줄');
    W('sh.D31', 'lcd3.SDA', GRN, '오른벽 밖');
    W('sh.D32', 'lcd3.SCL', YEL, '오른벽 밖');
    W('sh.D20', 's9.SDA', GRN, 'SDP810 4번 · I2C 혼자');
    W('sh.D21', 's9.SCL', YEL, 'SDP810 1번 · I2C 혼자');
    W('sh.D34', 's10.TRIG', YEL, '관통구 P-D');
    W('sh.D35', 's10.ECHO', GRN, '관통구 P-D');
    W('sh.A2', 's5.AOUT', ANA, '윗면 · 1m 초과는 얇은 선 1줄');
    W('sh.A4', 's6.AOUT', ANA, '관통구 24 · 1m 초과는 얇은 선 1줄');
    W('sh.D25', 's8.P1', GRN, 'P1 (4번) 펄스 · 윗면 · 1m 초과는 얇은 선 1줄');

    W('sh.D17_V', 's7.VCC_5V', C5, '쉴드 D17 V · 레일과 잇지 않음');
    W('sh.D17_G', 's7.GND', GND, '쉴드 D17 G');
    W('sh.D17', 's7.TX_3V3', CYN, 'TX → RX2 · RX는 비움');
    [['s14', 'D22', GRN], ['s15', 'D24', GRN], ['s13', 'A3', ANA], ['y1', 'D49', YEL], ['y2', 'D4', YEL], ['tc', 'D37', GRN], ['es', 'D33', GRN]].forEach(function (q) {
      W('sh.' + q[1] + '_V', q[0] + '.V', C5, '쉴드 ' + q[1] + ' V');
      W('sh.' + q[1] + '_G', q[0] + '.G', GND, '쉴드 ' + q[1] + ' G');
      W('sh.' + q[1], q[0] + '.S', q[2], '쉴드 ' + q[1] + ' S');
    });
    W('sh.D41', 'rgb.R', C5, 'D41 S → 330Ω → R');
    W('sh.D42', 'rgb.GR', GRN, 'D42 S → 330Ω → G');
    W('sh.D43', 'rgb.B', C12, 'D43 S → 330Ω → B');
    W('sh.D41_G', 'rgb.COM', GND, '공통 핀 → D41 G');

    [['A0', 'n1', 'S11', '1 · 5 · 8행', 'P-K4'], ['A1', 'n2', 'S12', '10 · 14 · 17행', 'P-K7']].forEach(function (q) {
      W('sh.' + q[0] + '_V', 'bb.' + q[0] + '_V', C5, '쉴드 ' + q[0] + ' V → 10kΩ · ' + q[3]);
      W('sh.' + q[0], 'bb.' + q[0] + '_S', ANA, '쉴드 ' + q[0] + ' S');
      W('sh.' + q[0] + '_G', 'bb.' + q[0] + '_G', GND, '쉴드 ' + q[0] + ' G');
      W('bb.' + q[2] + '_A', q[1] + '.LEAD_A', ANA, q[2] + ' 긴 선 2 · 관통구 ' + q[4]);
      W('bb.' + q[2] + '_B', q[1] + '.LEAD_B', GND, q[2] + ' 긴 선 1 · 관통구 ' + q[4]);
    });

    W('a6.USB_C', 'pi.USB_C', C5, '파이 USB-C 단자에 직접');
    W('pi.USB_A', 'mega.USB_B', CYN, 'USB A-B 케이블 · 메가 전원 + 시리얼');
    W('pi.3V3', 's1.VIN', C3, '물리 1번 3.3V · 5V 금지');
    W('pi.GND_2', 's1.GND', GND, '물리 9번');
    W('pi.GPIO2(SDA)', 's1.SDA', GRN, '물리 3번');
    W('pi.GPIO3(SCL)', 's1.SCL', YEL, '물리 5번');
    W('pi.3V3_2', 'rc1.VCC_3V3', C3, '물리 17번 3.3V · 5V 금지');
    W('pi.GND_4', 'rc1.GND', GND, '물리 20번');
    W('pi.GPIO8(CE0)', 'rc1.SDA_SS', C3, '물리 24번 CE0');
    W('pi.GPIO11(SCLK)', 'rc1.SCK', YEL, '물리 23번 · 1MHz로 시작');
    W('pi.GPIO10(MOSI)', 'rc1.MOSI', CYN, '물리 19번');
    W('pi.GPIO9(MISO)', 'rc1.MISO', GRN, '물리 21번');
    W('pi.GPIO25(RST)', 'rc1.RST', ORG, '물리 22번');
    W('pi.GPIO7', 'rc2.SDA_SS', C3, '물리 26번 CE1 · 관통구 24-2 · 70cm');
    [['VCC_3V3', C3], ['GND', GND], ['SCK', YEL], ['MOSI', CYN], ['MISO', GRN], ['RST', ORG]].forEach(function (q) {
      W('rc1.' + q[0], 'rc2.' + q[0], q[1], '#1의 같은 핀에서 이음 · 관통구 24-3 · 55cm');
    });
    W('pi.GPIO17', 'bz.S', ORG, '물리 11번 GPIO17');
    W('pi.GND_3', 'bz.G', GND, '물리 14번 · 가운데 핀은 비움');
    return { nodes: nodes, wires: wires };
  }

  var GUIDE = [
    ['d1.P_TEC', '12V 10A #1 제습 키트', '어댑터 + → PCT-212 → ATO 7.5A → PCT-214 → TEC 빨강. 이 구간은 16AWG만 쓰고 점퍼선과 브레드보드는 쓰지 않습니다.'],
    ['d1.P_AOD', 'AOD4184 #1의 ①은 팬 2A 퓨즈 뒤', '퓨즈가 끊기면 팬 없이 TEC만 뜨거워지는 일이 없도록 ①을 팬 + 선 중간에서 받습니다.'],
    ['m4.VOUT-', '제습 작은 팬 (D7 · AOD4184 #4)', '작은 팬 −만 #4 ②를 지납니다. 큰 팬은 늘 켜져 있습니다.'],
    ['d2.P_TEC', '12V 10A #2 재가열 키트', '#1과 같지만 AOD4184 #4가 없습니다. D5 세기는 최대 30%입니다. 두 어댑터의 −는 공통 GND에 묶지 않습니다.'],
    ['sh.D11', '팬 보드 PWM 330Ω', 'D11은 F1과 F2, D12는 F3으로 갑니다. 25kHz이고 330Ω을 하나씩 지납니다.'],
    ['sh.D18_V', 'TACH 풀업은 5V 전용', '10kΩ 3개를 쉴드 D18의 V에 잇습니다. +12V에 이으면 메가 핀이 망가집니다.'],
    ['p3.P2', '가습실 12V 팬 (D6)', '팬 보드 퓨즈 뒤 → PCT-213 → 팬 +. −는 AOD4184 #3 ②로 가고 1N4007의 은색 띠는 ①에 물립니다.'],
    ['sh.D13_G', '공통 GND는 팬 보드 44행 한 곳', '1번 쉴드 D13 G, 2번 서보 보드 57행, 3번 센서 레일 −. 4번은 비웁니다.'],
    ['sh.D26', '서보 보드는 S만 연결', '쉴드에서는 신호선만 보내고 5V와 GND는 COK-2310에서 받습니다. 쉴드 V에 꽂으면 두 5V가 부딪칩니다.'],
    ['a5.OUT_P', '센서 레일 5V 2A', 'S5, S6, S8, S9, S10과 LCD 2개만 꽂습니다. 신호선만 쉴드로 갑니다.'],
    ['sh.D17_V', 'PM-G7은 쉴드 D17', 'PPD42NS와 5V를 나누기 위해 D17의 V, G, S에 꽂습니다. RX에는 5V를 넣지 않습니다.'],
    ['sh.D22', '쉴드 V · G · S에 모두 꽂는 부품', 'S14, S15, S13, 황색등 2개, 터치, 비상 정지 버튼은 각자 핀 묶음 하나에 세 선을 모두 꽂습니다.'],
    ['sh.A0', 'NTC와 미니 브레드보드', 'S11은 1 · 5 · 8행, S12는 10 · 14 · 17행입니다. 12V 선은 이 브레드보드에 꽂지 않습니다.'],
    ['pi.3V3_2', '파이 RC522 #1 (3.3V 전용)', '물리 17번 3.3V, 20번 GND, 24번 CE0입니다. #2는 26번 CE1만 직접 잇고 나머지 6선은 #1에서 이어 갑니다.'],
    ['pi.3V3', 'S1과 부저', 'S1은 물리 1 · 9 · 3 · 5번, 부저는 11 · 14번입니다. 부저 가운데 핀은 비웁니다.'],
    ['pi.USB_A', '파이 ↔ 메가 USB 한 줄', '메가와 쉴드의 전원, 시리얼 통신, GND가 모두 이 한 줄로 이어집니다.']
  ];
  var ref = build().wires;
  CP.CIRCUIT_PRESETS.push({
    id: 'colleague_v62_full',
    label: '동료 v6.2 최종 전체 배선도 (전원 분리 · 점퍼선 고려 버전)',
    build: build,
    guideSteps: GUIDE.map(function (g, k) {
      var hit = ref.filter(function (w) { return w.from.node + '.' + w.from.pin === 'v_' + g[0]; })[0];
      return { id: 'v62g' + (k + 1), wireId: hit && hit.id, title: (k + 1) + '단계 · ' + g[1], desc: g[2] };
    })
  });
})(window);
