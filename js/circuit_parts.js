/* 클린룸 하드웨어 CAD 스튜디오 — 회로 배선 전용 부품(카탈로그 22종 한정) SVG 정의 및 배선 가이드 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var CP = CRStudio.CircuitParts = {};

  CP.WIRE_COLORS = [
    { id: 'red',    label: '빨강 (5V 전원)',  hex: '#e03131' },
    { id: 'black',  label: '검정 (GND)',      hex: '#212529' },
    { id: 'blue',   label: '파랑 (12V 전원)', hex: '#1971c2' },
    { id: 'purple', label: '보라 (3.3V 전원)',hex: '#7048e8' },
    { id: 'green',  label: '초록 (신호/SDA)', hex: '#2f9e44' },
    { id: 'orange', label: '주황 (신호/PWM)', hex: '#e8590c' },
    { id: 'yellow', label: '노랑 (SCL/클럭)', hex: '#f08c00' },
    { id: 'cyan',   label: '청록 (UART/통신)',hex: '#0c8599' }
  ];

  // Exact 42 electronic/actuator items from CRStudio.CATALOG (non-electrical humid_wick & mechanical parts excluded)
  CP.ORDER = [
    // 제어 보드 · 모듈 · 전원분배 (15)
    'arduino_mega', 'mega_sensor_shield_v2', 'arduino_uno', 'sensor_shield_v5', 'rpi4', 'pc_laptop',
    'mosfet_hw532', 'fan_board_12v', 'fan_board_12v_perf', 'servo_board_5v', 'sensor_rail_5v', 'mini_breadboard_170', 'fuse_block_12v', 'psu_12v', 'gnd_splitter_3', 'ppd42_cable_4p', 'hc06',
    // 센서 (18)
    'aht20_bmp280', 'pm_g7', 'ppd42ns', 'sdp810', 'mq135', 'dht11', 'sht31',
    'ntc10k', 'bh1750', 'hcsr04', 'rc522', 'reed_sw', 'door_foil_contact', 'leak_copper', 'estop_button',
    'ov5647', 'imx477_hq_cam', 'sound_dfr0034',
    // 공조 · 구동 (9)
    'fan_120', 'fan_80', 'fan_80_12v', 'peltier_kit', 'humidifier', 'servo_sg90', 'servo_sf006c',
    'lcd1602_i2c', 'rgb_led'
  ];

  function pinColor(role) {
    if (role === 'power_5v')  return '#e03131';
    if (role === 'power_12v') return '#1971c2';
    if (role === 'power_3v3') return '#7048e8';
    if (role === 'gnd')       return '#212529';
    if (role === 'pwm')       return '#e8590c';
    if (role === 'i2c_sda')   return '#2f9e44';
    if (role === 'i2c_scl')   return '#f08c00';
    if (role === 'spi')       return '#0c8599';
    if (role === 'uart_rx' || role === 'uart_tx') return '#0b7285';
    if (role === 'analog')    return '#ae3ec9';
    if (role === 'csi')       return '#495057';
    if (role === 'load_out')  return '#1864ab';
    return '#5c7cfa';
  }
  CP.pinColor = pinColor;

  CP.DEFS = {
    arduino_mega: (function () {
      // Arduino Mega 2560 R3 (CH340G compatible) — exact Uno R3 scale S = 34 px/cm (3.4 px/mm)
      var S = 34;
      var CX = 198;
      var CY = 96;
      var PITCH = 0.254;
      var PITCH_PX = PITCH * S; // 8.636 px
      var toX = function (bx) { return +(CX + bx * S).toFixed(2); };
      var toY = function (bz) { return +(CY + bz * S).toFixed(2); };
      var f = function (v) { return +v.toFixed(2); };

      var I2C_TIP = '하드웨어 I2C (내부 10kΩ 5V 풀업 저항 탑재 — 3.3V 전용 I2C 센서는 레벨 시프터 확인)';
      var P5V_TIP = '5V 전원 레일 (USB 공급 시 총 ~500mA 한계 — 다수 센서·모터는 외부 5V 전원 권장)';
      var UART0_TIP = 'Serial0 (USB 업로드·시리얼 모니터 공유 — 일반 센서 연결 비권장)';

      function makeRowPins(specs, xCenter, bz, side) {
        var n = specs.length;
        return specs.map(function (sp, idx) {
          var bx = xCenter - ((n - 1) * PITCH) / 2 + idx * PITCH;
          var p = {
            id: sp[0], label: sp[1], x: toX(bx), y: toY(bz),
            role: sp[2], voltage: sp[3], protocol: sp[4],
            side: side, socket: true
          };
          if (sp[5]) p.optional = true;
          return p;
        });
      }

      // Top 3 blocks (26 pins total)
      var top1Pins = makeRowPins([
        ['SCL_TOP', 'SCL',  'i2c_scl', '5V',   I2C_TIP],
        ['SDA_TOP', 'SDA',  'i2c_sda', '5V',   I2C_TIP],
        ['AREF',    'AREF', 'analog',  '0~5V', '아날로그 기준 전압 입력'],
        ['GND_TOP', 'GND',  'gnd',     '0V',   '접지'],
        ['D13',     '13',   'pwm',     '5V',   'PWM (~) 출력 지원 · 내장 L LED'],
        ['D12',     '12',   'pwm',     '5V',   'PWM (~) 출력 지원'],
        ['D11',     '11',   'pwm',     '5V',   'PWM (~) 출력 지원'],
        ['D10',     '10',   'pwm',     '5V',   'PWM (~) 출력 지원'],
        ['D9',      '9',    'pwm',     '5V',   'PWM (~) 출력 지원'],
        ['D8',      '8',    'pwm',     '5V',   'PWM (~) 출력 지원']
      ], -2.26, -2.38, 'top');

      var top2Pins = makeRowPins([
        ['D7', '7',     'pwm',     '5V', 'PWM (~) 출력 지원'],
        ['D6', '6',     'pwm',     '5V', 'PWM (~) 출력 지원'],
        ['D5', '5',     'pwm',     '5V', 'PWM (~) 출력 지원'],
        ['D4', '4',     'pwm',     '5V', 'PWM (~) 출력 지원'],
        ['D3', '3',     'pwm',     '5V', 'PWM (~) 출력 지원 · INT1'],
        ['D2', '2',     'pwm',     '5V', 'PWM (~) 출력 지원 · INT0'],
        ['D1', 'TX0→1', 'uart_tx', '5V', UART0_TIP],
        ['D0', 'RX0←0', 'uart_rx', '5V', UART0_TIP]
      ], 0.16, -2.38, 'top');

      var top3Pins = makeRowPins([
        ['D14',      'TX3 14', 'uart_tx', '5V', 'Serial3 (TX3/RX3) 하드웨어 UART'],
        ['D15',      'RX3 15', 'uart_rx', '5V', 'Serial3 (TX3/RX3) 하드웨어 UART'],
        ['D16',      'TX2 16', 'uart_tx', '5V', 'Serial2 (TX2/RX2) 하드웨어 UART'],
        ['D17(RX2)', 'RX2 17', 'uart_rx', '5V', 'Serial2 (TX2/RX2) 하드웨어 UART'],
        ['D18',      'TX1 18', 'uart_tx', '5V', 'Serial1 (TX1/RX1) · INT5'],
        ['D19',      'RX1 19', 'uart_rx', '5V', 'Serial1 (TX1/RX1) · INT4'],
        ['D20(SDA)', 'SDA 20', 'i2c_sda', '5V', I2C_TIP],
        ['D21(SCL)', 'SCL 21', 'i2c_scl', '5V', I2C_TIP]
      ], 2.36, -2.38, 'top');

      // Bottom 3 blocks (24 pins total)
      var bot1Pins = makeRowPins([
        ['NC',    'NC',    'digital',   '0V',    'NC (미연결 예비 핀)', true],
        ['IOREF', '5V',    'power_5v',  '5V',    P5V_TIP + ' (실물 IOREF 자리 5V 인쇄)'],
        ['RESET', 'RESET', 'digital',   '5V',    '리셋 입력 (Active LOW)'],
        ['3V3',   '3.3V',  'power_3v3', '3.3V',  '3.3V 출력 (소전류 전용, 최대 ~50mA)'],
        ['5V_1',  '5V',    'power_5v',  '5V',    P5V_TIP],
        ['GND_1', 'GND',   'gnd',       '0V',    '접지'],
        ['GND_2', 'GND',   'gnd',       '0V',    '접지'],
        ['VIN',   'VIN',   'power_12v', '7~12V', '외부 전원 입력 (권장 7~12V, 내장 AMS1117 5V 레귤레이터 통과)']
      ], -1.84, 2.38, 'bottom');

      var bot2Pins = makeRowPins(
        [0,1,2,3,4,5,6,7].map(function (i) {
          return ['A' + i, 'A' + i, 'analog', '0~5V', '10-bit 아날로그 입력 (0~5V, 디지털 I/O 겸용)'];
        }), 0.32, 2.38, 'bottom'
      );

      var bot3Pins = makeRowPins(
        [8,9,10,11,12,13,14,15].map(function (i) {
          return ['A' + i, 'A' + i, 'analog', '0~5V', '10-bit 아날로그 입력 (0~5V, 디지털 I/O 겸용)'];
        }), 2.46, 2.38, 'bottom'
      );

      // Right 2×18 vertical block (36 pins total: row0 = 5V/5V, rows1..16 = 22..53, row17 = GND/GND)
      var rightPins = [];
      var rLeftX = 4.213, rRightX = 4.467;
      var rTopZ = -8.5 * PITCH; // -2.159
      function dInfo(n) {
        if (n === 44 || n === 45 || n === 46) return ['pwm', 'PWM (~) 출력 지원'];
        if (n === 50) return ['spi', '하드웨어 SPI 핀 MISO (ICSP 헤더와 공유)'];
        if (n === 51) return ['spi', '하드웨어 SPI 핀 MOSI (ICSP 헤더와 공유)'];
        if (n === 52) return ['spi', '하드웨어 SPI 핀 SCK (ICSP 헤더와 공유)'];
        if (n === 53) return ['spi', '하드웨어 SPI 핀 SS (ICSP 헤더와 공유)'];
        return ['digital', '디지털 I/O (5V 로직)'];
      }
      for (var row = 0; row < 18; row++) {
        var bz = rTopZ + row * PITCH;
        if (row === 0) {
          rightPins.push({ id: '5V_2', label: '5V', x: toX(rLeftX),  y: toY(bz), role: 'power_5v', voltage: '5V', protocol: P5V_TIP, side: 'right', socket: true });
          rightPins.push({ id: '5V_3', label: '5V', x: toX(rRightX), y: toY(bz), role: 'power_5v', voltage: '5V', protocol: P5V_TIP, side: 'right', socket: true });
        } else if (row === 17) {
          rightPins.push({ id: 'GND_3', label: 'GND', x: toX(rLeftX),  y: toY(bz), role: 'gnd', voltage: '0V', protocol: '접지', side: 'right', socket: true });
          rightPins.push({ id: 'GND_4', label: 'GND', x: toX(rRightX), y: toY(bz), role: 'gnd', voltage: '0V', protocol: '접지', side: 'right', socket: true });
        } else {
          var even = 20 + row * 2; // 22..52
          var odd  = even + 1;     // 23..53
          var eInf = dInfo(even);
          var oInf = dInfo(odd);
          rightPins.push({ id: 'D' + even, label: String(even), x: toX(rLeftX),  y: toY(bz), role: eInf[0], voltage: '5V', protocol: eInf[1], side: 'right', socket: true });
          rightPins.push({ id: 'D' + odd,  label: String(odd),  x: toX(rRightX), y: toY(bz), role: oInf[0], voltage: '5V', protocol: oInf[1], side: 'right', socket: true });
        }
      }

      var allPins = top1Pins.concat(top2Pins, top3Pins, bot1Pins, bot2Pins, bot3Pins, rightPins);

      function renderBevelSocket(cx, cy) {
        var ho = 3.55, hi = 1.62;
        var ox0 = f(cx - ho), ox1 = f(cx + ho), oy0 = f(cy - ho), oy1 = f(cy + ho);
        var ix0 = f(cx - hi), ix1 = f(cx + hi), iy0 = f(cy - hi), iy1 = f(cy + hi);
        return '' +
          '<polygon points="' + ox0 + ',' + oy0 + ' ' + ox1 + ',' + oy0 + ' ' + ix1 + ',' + iy0 + ' ' + ix0 + ',' + iy0 + '" fill="#1d1f21"/>' +
          '<polygon points="' + ox0 + ',' + oy0 + ' ' + ix0 + ',' + iy0 + ' ' + ix0 + ',' + iy1 + ' ' + ox0 + ',' + oy1 + '" fill="#34373a"/>' +
          '<polygon points="' + ox1 + ',' + oy0 + ' ' + ox1 + ',' + oy1 + ' ' + ix1 + ',' + iy1 + ' ' + ix1 + ',' + iy0 + '" fill="#464a4f"/>' +
          '<polygon points="' + ox0 + ',' + oy1 + ' ' + ix0 + ',' + iy1 + ' ' + ix1 + ',' + iy1 + ' ' + ox1 + ',' + oy1 + '" fill="#686c71"/>' +
          '<rect x="' + ix0 + '" y="' + iy0 + '" width="' + f(hi * 2) + '" height="' + f(hi * 2) + '" fill="#0b0c0e"/>' +
          '<rect x="' + ox0 + '" y="' + oy0 + '" width="' + f(ho * 2) + '" height="' + f(ho * 2) + '" fill="none" stroke="#16181a" stroke-width="0.3"/>';
      }

      function renderRowHeaderSvg(pins, yCenter) {
        var hx = f(pins[0].x - PITCH_PX / 2 - 0.8);
        var hw = f(pins[pins.length - 1].x - pins[0].x + PITCH_PX + 1.6);
        var hh = 10.4;
        var out = '<rect x="' + hx + '" y="' + f(yCenter - hh / 2) + '" width="' + hw + '" height="' + hh + '" rx="1.4" fill="#2b2e31" stroke="#181a1c" stroke-width="0.7"/>';
        pins.forEach(function (p) { out += renderBevelSocket(p.x, yCenter); });
        return out;
      }

      function renderRight2x18HeaderSvg() {
        var bx = f(toX(rLeftX) - PITCH_PX / 2 - 0.8);
        var by = f(toY(rTopZ) - PITCH_PX / 2 - 0.8);
        var bw = f(PITCH_PX * 2 + 1.6);
        var bh = f(PITCH_PX * 18 + 1.6);
        var out = '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" rx="1.4" fill="#2b2e31" stroke="#181a1c" stroke-width="0.7"/>';
        rightPins.forEach(function (p) { out += renderBevelSocket(p.x, p.y); });
        return out;
      }

      function renderVertLabels(pins, texts, yAnchor, anchor, fontSize) {
        var out = '';
        pins.forEach(function (p, i) {
          var t = texts[i];
          if (!t) return;
          var fs = t.length >= 5 ? +(fontSize - 0.6).toFixed(2) : fontSize;
          out += '<text x="' + p.x + '" y="' + yAnchor + '" transform="rotate(-90 ' + p.x + ' ' + yAnchor + ')" ' +
            'text-anchor="' + anchor + '" dominant-baseline="central" font-size="' + fs + '" font-weight="700" ' +
            'font-family="monospace, sans-serif" fill="#f1f5f9">' + t + '</text>';
        });
        return out;
      }

      function renderMale2x3(xc, zc) {
        var bw = f(2 * PITCH_PX), bh = f(3 * PITCH_PX);
        var bx = f(toX(xc) - bw / 2), by = f(toY(zc) - bh / 2);
        var out = '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" rx="1.1" fill="#1b1f24" stroke="#0d1014" stroke-width="0.75"/>';
        for (var ix = 0; ix < 2; ix++) {
          for (var iz = 0; iz < 3; iz++) {
            var px = toX(xc + (ix - 0.5) * PITCH);
            var py = toY(zc + (iz - 1) * PITCH);
            out += '<rect x="' + f(px - 2.0) + '" y="' + f(py - 2.0) + '" width="4.0" height="4.0" rx="0.35" fill="#adb5bd" stroke="#343a40" stroke-width="0.45"/>' +
              '<rect x="' + f(px - 1.1) + '" y="' + f(py - 1.1) + '" width="2.2" height="2.2" fill="#f1f5f9"/>';
          }
        }
        return out;
      }

      // TQFP-100 dense silver gull-wing pins (25 per side)
      var mcuCx = toX(0.02), mcuCy = toY(-0.10), mcuS = 51.0, mcuH = mcuS / 2;
      var qfpPins = '';
      for (var pi = 0; pi < 25; pi++) {
        var off = -22.2 + pi * 1.85;
        qfpPins +=
          '<line x1="' + f(mcuCx + off) + '" y1="' + f(mcuCy - mcuH - 3.6) + '" x2="' + f(mcuCx + off) + '" y2="' + f(mcuCy - mcuH) + '"/>' +
          '<line x1="' + f(mcuCx + off) + '" y1="' + f(mcuCy + mcuH) + '" x2="' + f(mcuCx + off) + '" y2="' + f(mcuCy + mcuH + 3.6) + '"/>' +
          '<line x1="' + f(mcuCx - mcuH - 3.6) + '" y1="' + f(mcuCy + off) + '" x2="' + f(mcuCx - mcuH) + '" y2="' + f(mcuCy + off) + '"/>' +
          '<line x1="' + f(mcuCx + mcuH) + '" y1="' + f(mcuCy + off) + '" x2="' + f(mcuCx + mcuH + 3.6) + '" y2="' + f(mcuCy + off) + '"/>';
      }

      // CH340G SOIC-16 leads (8 top + 8 bottom)
      var chCx = toX(-2.65), chCy = toY(-0.35), chPins = '';
      for (var ci = 0; ci < 8; ci++) {
        var cxOff = -12.6 + ci * 3.6;
        chPins +=
          '<line x1="' + f(chCx + cxOff) + '" y1="' + f(chCy - 11.2) + '" x2="' + f(chCx + cxOff) + '" y2="' + f(chCy - 8.0) + '"/>' +
          '<line x1="' + f(chCx + cxOff) + '" y1="' + f(chCy + 8.0) + '" x2="' + f(chCx + cxOff) + '" y2="' + f(chCy + 11.2) + '"/>';
      }

      // LM358 SOIC-8 leads (4 top + 4 bottom)
      var lmCx = toX(-2.65), lmCy = toY(0.80), lmPins = '';
      for (var li = 0; li < 4; li++) {
        var lxOff = -6.0 + li * 4.0;
        lmPins +=
          '<line x1="' + f(lmCx + lxOff) + '" y1="' + f(lmCy - 8.8) + '" x2="' + f(lmCx + lxOff) + '" y2="' + f(lmCy - 6.0) + '"/>' +
          '<line x1="' + f(lmCx + lxOff) + '" y1="' + f(lmCy + 6.0) + '" x2="' + f(lmCx + lxOff) + '" y2="' + f(lmCy + 8.8) + '"/>';
      }

      // Right 2×18 odd/even labels
      var rightLabelsSvg =
        '<text x="' + toX(4.34) + '" y="11.4" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">5V</text>' +
        '<text x="' + toX(4.34) + '" y="180.6" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">GND</text>';
      for (var lr = 1; lr <= 16; lr++) {
        var ry = toY(rTopZ + lr * PITCH);
        rightLabelsSvg +=
          '<text x="334.4" y="' + ry + '" text-anchor="end" dominant-baseline="central" font-size="4.3" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">' + (20 + lr * 2) + '</text>' +
          '<text x="356.0" y="' + ry + '" text-anchor="start" dominant-baseline="central" font-size="4.0" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">' + (21 + lr * 2) + '</text>';
      }

      var megaSvgCache =
        /* 1. Stepped-notch cobalt-blue PCB (101.5 × 53.3 mm, matching Uno R3 palette) */
        '<path d="M' + toX(-5.075) + ' ' + toY(-2.665) +
          ' H' + toX(4.825) +
          ' V' + toY(-1.10) +
          ' L' + toX(5.075) + ' ' + toY(-0.85) +
          ' V' + toY(2.10) +
          ' L' + toX(4.825) + ' ' + toY(2.35) +
          ' V' + toY(2.665) +
          ' H' + toX(-5.075) + ' Z" fill="#0d4c92" stroke="#083366" stroke-width="2" stroke-linejoin="round"/>' +
        /* Subtle multi-trace copper bus lines */
        '<g fill="none" stroke="#1b6bc4" stroke-width="1.05" opacity="0.62">' +
          '<path d="M' + toX(-1.1) + ' ' + toY(-2.1) + ' V' + toY(-1.0) + ' L' + toX(-0.5) + ' ' + toY(-0.6) + '"/>' +
          '<path d="M' + toX(-0.4) + ' ' + toY(-2.1) + ' V' + toY(-1.2) + ' H' + toX(0.3) + '"/>' +
          '<path d="M' + toX(0.8) + ' ' + toY(-0.5) + ' H' + toX(3.8) + ' M' + toX(0.8) + ' ' + toY(-0.3) + ' H' + toX(3.8) + '"/>' +
          '<path d="M' + toX(0.8) + ' ' + toY(0.5) + ' H' + toX(3.8) + ' M' + toX(0.8) + ' ' + toY(0.7) + ' H' + toX(3.8) + '"/>' +
          '<path d="M' + toX(-1.6) + ' ' + toY(0.4) + ' H' + toX(-0.7) + ' V' + toY(1.9) + '"/>' +
          '<path d="M' + toX(0.4) + ' ' + toY(0.8) + ' V' + toY(1.8) + ' H' + toX(2.9) + '"/>' +
        '</g>' +
        /* 2. Six mounting holes (4 gold-rimmed + 2 plain center through-holes) */
        [[-3.96, -2.32], [-3.26, 2.32], [3.74, -2.30], [3.77, 2.30]].map(function (h) {
          return '<circle cx="' + toX(h[0]) + '" cy="' + toY(h[1]) + '" r="6.2" fill="#d8e0e8" stroke="#b99c4a" stroke-width="1.35"/>' +
            '<circle cx="' + toX(h[0]) + '" cy="' + toY(h[1]) + '" r="3.9" fill="#f1f5f9"/>';
        }).join('') +
        [[1.50, -1.04], [1.08, 1.14]].map(function (h) {
          return '<circle cx="' + toX(h[0]) + '" cy="' + toY(h[1]) + '" r="4.6" fill="#f1f5f9" stroke="#083366" stroke-width="1.0"/>';
        }).join('') +
        /* 3. Top-left silkscreen MADE IN CHINA (NO reset button here on CH340G clone) */
        '<text x="41.0" y="13.0" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f1f5f9">MADE IN</text>' +
        '<text x="41.0" y="20.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f1f5f9">CHINA</text>' +
        /* 4. Protruding silver USB-B port (left upper) & black DC barrel jack (left lower) */
        '<rect x="' + toX(-5.65) + '" y="' + toY(-1.78) + '" width="' + f(1.60 * S) + '" height="' + f(1.20 * S) + '" rx="2.4" fill="#d5dce2" stroke="#64748b" stroke-width="1.2"/>' +
        '<line x1="' + toX(-4.45) + '" y1="' + toY(-1.78) + '" x2="' + toX(-4.45) + '" y2="' + toY(-0.58) + '" stroke="#7d8894" stroke-width="1.2"/>' +
        '<rect x="' + toX(-5.65) + '" y="' + toY(-1.70) + '" width="7.5" height="' + f(1.04 * S) + '" fill="#bcc6d0" opacity="0.7"/>' +
        '<rect x="' + toX(-5.45) + '" y="' + toY(1.42) + '" width="' + f(1.42 * S) + '" height="' + f(0.90 * S) + '" rx="2" fill="#1b1f24" stroke="#0b0d10" stroke-width="1.2"/>' +
        '<rect x="' + toX(-5.45) + '" y="' + toY(1.50) + '" width="8.5" height="' + f(0.74 * S) + '" fill="#2c323a"/>' +
        /* 5. AMS1117 5.0 regulator above DC jack */
        '<rect x="' + toX(-4.58) + '" y="' + toY(0.28) + '" width="12.5" height="20.5" rx="1.2" fill="#1f242b" stroke="#ced4da" stroke-width="0.9"/>' +
        '<rect x="' + toX(-4.68) + '" y="' + toY(0.42) + '" width="3.2" height="11" fill="#ced6de"/>' +
        /* 6. Two silver 47 25V VT electrolytic capacitors */
        [-3.60, -2.92].map(function (cx) {
          var px = toX(cx), py = toY(1.54);
          return '<circle cx="' + px + '" cy="' + py + '" r="9.6" fill="#d6dde5" stroke="#64748b" stroke-width="0.95"/>' +
            '<path d="M' + f(px - 9.2) + ' ' + py + ' A9.6 9.6 0 0 1 ' + f(px + 9.2) + ' ' + py + ' Z" fill="#212529" opacity="0.86"/>' +
            '<text x="' + px + '" y="' + f(py + 2.8) + '" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" fill="#212529">47</text>' +
            '<text x="' + px + '" y="' + f(py + 6.4) + '" text-anchor="middle" dominant-baseline="central" font-size="2.6" font-weight="700" fill="#343a40">25V VT</text>';
        }).join('') +
        /* 7. CH340G USB-serial cluster: 12 MHz crystal, CH340G SOIC-16, X1 4-pad, LM358 SOIC-8, 4 LEDs */
        '<rect x="' + f(chCx - 17) + '" y="' + toY(-1.29) + '" width="34" height="13" rx="6.5" fill="#dce3ea" stroke="#64748b" stroke-width="0.9"/>' +
        '<text x="' + chCx + '" y="' + toY(-1.10) + '" text-anchor="middle" dominant-baseline="central" font-size="2.8" font-weight="700" font-family="monospace" fill="#495057">H12.000K1C</text>' +
        '<g stroke="#cfd6de" stroke-width="1.3">' + chPins + '</g>' +
        '<rect x="' + f(chCx - 17) + '" y="' + f(chCy - 8) + '" width="34" height="16" rx="1.2" fill="#1c2026" stroke="#495057" stroke-width="0.8"/>' +
        '<text x="' + chCx + '" y="' + chCy + '" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="monospace" fill="#adb5bd">CH340G</text>' +
        /* X1 4-pad white box (1st pad square) */
        '<rect x="' + f(chCx - 14) + '" y="' + f(toY(0.26) - 4.5) + '" width="28" height="9" rx="1" fill="none" stroke="#f1f5f9" stroke-width="0.7"/>' +
        '<rect x="' + f(chCx - 11.4) + '" y="' + f(toY(0.26) - 2.3) + '" width="4.6" height="4.6" fill="#d8e0e8"/>' +
        '<circle cx="' + f(chCx - 2.8) + '" cy="' + toY(0.26) + '" r="2.3" fill="#d8e0e8"/>' +
        '<circle cx="' + f(chCx + 3.4) + '" cy="' + toY(0.26) + '" r="2.3" fill="#d8e0e8"/>' +
        '<circle cx="' + f(chCx + 9.6) + '" cy="' + toY(0.26) + '" r="2.3" fill="#d8e0e8"/>' +
        '<text x="' + f(chCx - 18.2) + '" y="' + toY(0.26) + '" transform="rotate(-90 ' + f(chCx - 18.2) + ' ' + toY(0.26) + ')" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="monospace" fill="#f1f5f9">X1</text>' +
        /* LM358 SOIC-8 */
        '<g stroke="#cfd6de" stroke-width="1.3">' + lmPins + '</g>' +
        '<rect x="' + f(lmCx - 9) + '" y="' + f(lmCy - 6) + '" width="18" height="12" rx="1" fill="#1c2026" stroke="#495057" stroke-width="0.75"/>' +
        '<text x="' + lmCx + '" y="' + lmCy + '" text-anchor="middle" dominant-baseline="central" font-size="3.2" font-weight="700" font-family="monospace" fill="#adb5bd">LM358</text>' +
        /* 4 SMD Status LEDs: TX, RX, L, ON */
        [
          { y: 66,  c: '#ffd43b', t: 'TX' },
          { y: 80,  c: '#ffd43b', t: 'RX' },
          { y: 104, c: '#f8f9fa', t: 'L'  },
          { y: 118, c: '#51cf66', t: 'ON' }
        ].map(function (ld) {
          return '<rect x="137.4" y="' + (ld.y - 2.0) + '" width="6.8" height="4.0" rx="0.6" fill="' + ld.c + '" stroke="#343a40" stroke-width="0.45"/>' +
            '<rect x="131.6" y="' + (ld.y - 1.5) + '" width="4.2" height="3.0" fill="#181c22" stroke="#adb5bd" stroke-width="0.3"/>' +
            '<text x="147.0" y="' + ld.y + '" text-anchor="start" dominant-baseline="central" font-size="4.0" font-weight="700" font-family="sans-serif" fill="#f1f5f9">' + ld.t + '</text>';
        }).join('') +
        /* 8. Center 100-pin ATMEGA2560 TQFP-100 */
        '<g stroke="#cfd6de" stroke-width="0.9">' + qfpPins + '</g>' +
        '<rect x="' + f(mcuCx - mcuH) + '" y="' + f(mcuCy - mcuH) + '" width="' + mcuS + '" height="' + mcuS + '" rx="2.0" fill="#1a1e24" stroke="#495057" stroke-width="0.95"/>' +
        '<circle cx="' + f(mcuCx - 19.5) + '" cy="' + f(mcuCy - 19.5) + '" r="1.8" fill="#6c757d"/>' +
        '<text x="' + mcuCx + '" y="' + f(mcuCy - 8.0) + '" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="700" font-family="sans-serif" fill="#9aa4ae">ATMEL</text>' +
        '<text x="' + mcuCx + '" y="' + mcuCy + '" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="700" font-family="monospace" fill="#b8c2cc">ATMEGA2560</text>' +
        '<text x="' + mcuCx + '" y="' + f(mcuCy + 8.0) + '" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="monospace" fill="#8f9aa6">16U-TH</text>' +
        /* 9. Center-right 2×3 ICSP male header + RESET tactile switch */
        '<text x="' + toX(1.52) + '" y="80.2" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="monospace" fill="#f1f5f9">ICSP</text>' +
        '<text x="237.6" y="89.4" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="monospace" fill="#f1f5f9">1</text>' +
        renderMale2x3(1.52, 0.06) +
        '<text x="268.0" y="' + toY(0.06) + '" transform="rotate(-90 268.0 ' + toY(0.06) + ')" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f1f5f9">RESET</text>' +
        '<rect x="' + f(toX(2.48) - 10.2) + '" y="' + f(toY(0.06) - 10.2) + '" width="20.4" height="20.4" rx="2" fill="#dce3ea" stroke="#64748b" stroke-width="0.95"/>' +
        '<circle cx="' + toX(2.48) + '" cy="' + toY(0.06) + '" r="5.6" fill="#a84a3b" stroke="#6b291f" stroke-width="0.85"/>' +
        /* 10. Main silkscreen title MEGA 2560 */
        '<text x="' + toX(2.38) + '" y="130.0" text-anchor="middle" dominant-baseline="central" font-size="9.4" font-weight="800" font-family="sans-serif" fill="#ffffff" letter-spacing="0.5">MEGA 2560</text>' +
        /* 11. Top & Bottom vertical pin labels + group lines */
        renderVertLabels(top1Pins, ['SCL','SDA','AREF','GND','13','12','11','10','9','8'], 23.0, 'end', 5.2) +
        renderVertLabels(top2Pins, ['7','6','5','4','3','2','TX0→1','RX0←0'], 23.0, 'end', 5.0) +
        renderVertLabels(top3Pins, ['TX3 14','RX3 15','TX2 16','RX2 17','TX1 18','RX1 19','SDA 20','SCL 21'], 23.0, 'end', 4.8) +
        '<line x1="' + toX(-1.24) + '" y1="43.2" x2="' + toX(0.68) + '" y2="43.2" stroke="#f1f5f9" stroke-width="1.05"/>' +
        '<text x="' + toX(-0.28) + '" y="48.2" text-anchor="middle" dominant-baseline="central" font-size="5.2" font-weight="700" font-family="sans-serif" fill="#f1f5f9">PWM</text>' +
        '<line x1="' + toX(1.36) + '" y1="44.2" x2="' + toX(3.36) + '" y2="44.2" stroke="#f1f5f9" stroke-width="1.05"/>' +
        '<text x="' + toX(2.36) + '" y="49.4" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f1f5f9">COMMUNICATION</text>' +
        renderVertLabels(bot1Pins, ['','5V','RESET','3.3V','5V','GND','GND','VIN'], 169.0, 'start', 4.9) +
        renderVertLabels(bot2Pins, ['A0','A1','A2','A3','A4','A5','A6','A7'], 169.0, 'start', 5.0) +
        renderVertLabels(bot3Pins, ['A8','A9','A10','A11','A12','A13','A14','A15'], 169.0, 'start', 4.8) +
        '<line x1="' + toX(-2.58) + '" y1="150.2" x2="' + toX(-0.84) + '" y2="150.2" stroke="#f1f5f9" stroke-width="1.05"/>' +
        '<text x="' + toX(-1.71) + '" y="145.0" text-anchor="middle" dominant-baseline="central" font-size="5.0" font-weight="700" font-family="sans-serif" fill="#f1f5f9">POWER</text>' +
        '<line x1="' + toX(-0.68) + '" y1="155.2" x2="' + toX(3.46) + '" y2="155.2" stroke="#f1f5f9" stroke-width="1.05"/>' +
        '<text x="' + toX(1.39) + '" y="149.6" text-anchor="middle" dominant-baseline="central" font-size="5.0" font-weight="700" font-family="sans-serif" fill="#f1f5f9">ANALOG IN</text>' +
        /* 12. Right 2×18 DIGITAL labels */
        '<text x="323.0" y="96.0" transform="rotate(-90 323.0 96.0)" text-anchor="middle" dominant-baseline="central" font-size="6.0" font-weight="800" font-family="sans-serif" fill="#f1f5f9" letter-spacing="0.8">DIGITAL</text>' +
        rightLabelsSvg +
        /* 13. All 7 realistic beveled female socket headers (86 sockets total) */
        renderRowHeaderSvg(top1Pins, toY(-2.38)) +
        renderRowHeaderSvg(top2Pins, toY(-2.38)) +
        renderRowHeaderSvg(top3Pins, toY(-2.38)) +
        renderRowHeaderSvg(bot1Pins, toY(2.38)) +
        renderRowHeaderSvg(bot2Pins, toY(2.38)) +
        renderRowHeaderSvg(bot3Pins, toY(2.38)) +
        renderRight2x18HeaderSvg();

      var infoRegions = [
        {
          id: 'mega_icsp',
          label: 'ICSP (ATMEGA2560)',
          x: f(toX(1.52) - PITCH_PX), y: f(toY(0.06) - PITCH_PX * 1.5),
          w: f(PITCH_PX * 2), h: f(PITCH_PX * 3),
          tooltip: 'ATMEGA2560 ICSP 6핀 — 하드웨어 SPI (D50 MISO / D51 MOSI / D52 SCK)와 내부 공유'
        },
        {
          id: 'mega_x1',
          label: 'X1 보조 패드',
          x: f(chCx - 14), y: f(toY(0.26) - 4.5), w: 28, h: 9,
          tooltip: 'CH340G 보조 패드 X1 — 일반 센서 배선 미사용'
        }
      ];

      return {
        kind: 'arduino_mega',
        name: 'Arduino Mega 2560',
        shortName: 'Mega 2560',
        category: 'control',
        badge: '5V · 86핀 실측',
        socketStyle: 'female_header',
        w: 376,
        h: 192,
        pins: allPins,
        infoRegions: infoRegions,
        svg: function () { return megaSvgCache; }
      };
    })(),
    arduino_uno: (function () {
      var S = 34;
      var CX = 141.3;
      var CY = 96;
      var PITCH = 0.254;
      var PITCH_PX = PITCH * S;
      var toX = function (bx) { return +(CX + bx * S).toFixed(2); };
      var toY = function (bz) { return +(CY + bz * S).toFixed(2); };

      function makeHeaderPins(specs, xCenter, bz, side) {
        var n = specs.length;
        return specs.map(function (sp, idx) {
          var bx = xCenter - ((n - 1) * PITCH) / 2 + idx * PITCH;
          return {
            id: sp[0],
            label: sp[1],
            x: toX(bx),
            y: toY(bz),
            role: sp[2],
            voltage: sp[3],
            protocol: sp[4],
            side: side,
            socket: true
          };
        });
      }

      var topLeftPins = makeHeaderPins([
        ['SCL',     'SCL',  'i2c_scl',  '5V',   'I2C SCL (상단)'],
        ['SDA',     'SDA',  'i2c_sda',  '5V',   'I2C SDA (상단)'],
        ['AREF',    'AREF', 'analog',   '0~5V', '아날로그 기준 전압'],
        ['GND_TOP', 'GND',  'gnd',      '0V',   '접지'],
        ['D13',     'D13',  'digital',  '5V',   'SCK / 내장 LED'],
        ['D12',     'D12',  'digital',  '5V',   'MISO / GPIO'],
        ['D11',     '~D11', 'pwm',      '5V',   'PWM / MOSI'],
        ['D10',     '~D10', 'pwm',      '5V',   'PWM / SS'],
        ['D9',      '~D9',  'pwm',      '5V',   'PWM'],
        ['D8',      'D8',   'digital',  '5V',   'GPIO']
      ], -0.33, -2.42, 'top');

      var topRightPins = makeHeaderPins([
        ['D7', 'D7',   'digital', '5V', 'GPIO'],
        ['D6', '~D6',  'pwm',     '5V', 'PWM'],
        ['D5', '~D5',  'pwm',     '5V', 'PWM'],
        ['D4', 'D4',   'digital', '5V', 'GPIO'],
        ['D3', '~D3',  'pwm',     '5V', 'PWM / INT1'],
        ['D2', 'D2',   'digital', '5V', 'GPIO / INT0'],
        ['D1', 'TX→1', 'uart_tx', '5V', 'UART TX'],
        ['D0', 'RX←0', 'uart_rx', '5V', 'UART RX']
      ], 2.105, -2.42, 'top');

      var botLeftPins = makeHeaderPins([
        ['NC',    'NC',    'digital',   '0V',    '미연결 (예비 핀)'],
        ['IOREF', 'IOREF', 'power_5v',  '5V',    'IO 기준 전압'],
        ['RESET', 'RESET', 'digital',   '5V',    '리셋 (Active Low)'],
        ['3V3',   '3.3V',  'power_3v3', '3.3V',  '전원 출력'],
        ['5V',    '5V',    'power_5v',  '5V',    '전원 출력'],
        ['GND_1', 'GND',   'gnd',       '0V',    '접지'],
        ['GND_2', 'GND',   'gnd',       '0V',    '접지'],
        ['VIN',   'Vin',   'power_12v', '7~12V', '외부 전원 입력']
      ], 0.33, 2.42, 'bottom');

      var botRightPins = makeHeaderPins([
        ['A0',      'A0', 'analog',  '0~5V', 'ADC0'],
        ['A1',      'A1', 'analog',  '0~5V', 'ADC1'],
        ['A2',      'A2', 'analog',  '0~5V', 'ADC2'],
        ['A3',      'A3', 'analog',  '0~5V', 'ADC3'],
        ['A4(SDA)', 'A4', 'i2c_sda', '5V',   'ADC4 / I2C SDA'],
        ['A5(SCL)', 'A5', 'i2c_scl', '5V',   'ADC5 / I2C SCL']
      ], 2.362, 2.42, 'bottom');

      // Official Arduino Uno R3 Rev3 ATmega328P ICSP 2x3 male header (Pin 1 = MISO top-left with USB on left)
      var icsp328Pins = [
        { id: 'ICSP_MISO',  label: 'ICSP1 MISO',  x: toX(2.893), y: toY(-0.354), role: 'spi',      voltage: '5V', protocol: 'SPI MISO (디지털 D12와 내부 공유)',        side: 'right', pinStyle: 'male_pin', optional: true, sharedWith: 'D12' },
        { id: 'ICSP_5V',    label: 'ICSP2 5V',    x: toX(3.147), y: toY(-0.354), role: 'power_5v', voltage: '5V', protocol: '5V 전원 출력 (⚠ 합선 주의!)',              side: 'right', pinStyle: 'male_pin', optional: true },
        { id: 'ICSP_SCK',   label: 'ICSP3 SCK',   x: toX(2.893), y: toY(-0.10),  role: 'spi',      voltage: '5V', protocol: 'SPI SCK (디지털 D13과 내부 공유)',         side: 'right', pinStyle: 'male_pin', optional: true, sharedWith: 'D13' },
        { id: 'ICSP_MOSI',  label: 'ICSP4 MOSI',  x: toX(3.147), y: toY(-0.10),  role: 'spi',      voltage: '5V', protocol: 'SPI MOSI (디지털 D11과 내부 공유)',        side: 'right', pinStyle: 'male_pin', optional: true, sharedWith: 'D11' },
        { id: 'ICSP_RESET', label: 'ICSP5 RESET', x: toX(2.893), y: toY(0.154),  role: 'digital',  voltage: '5V', protocol: 'ATmega328P 리셋 (RESET과 내부 공유)',      side: 'right', pinStyle: 'male_pin', optional: true, sharedWith: 'RESET' },
        { id: 'ICSP_GND',   label: 'ICSP6 GND',   x: toX(3.147), y: toY(0.154),  role: 'gnd',      voltage: '0V', protocol: '접지 (5V 핀 인접 — 합선 주의)',            side: 'right', pinStyle: 'male_pin', optional: true }
      ];

      // Non-clickable hover info regions (not wired in normal circuits)
      var infoRegions = [
        {
          id: 'icsp_16u2',
          label: 'ICSP (ATmega16U2)',
          x: toX(-1.52 - 0.40),
          y: toY(-1.96 - 0.27),
          w: +(0.80 * S).toFixed(2),
          h: +(0.54 * S).toFixed(2),
          tooltip: 'ATmega16U2용 ICSP (USB 통신 칩 펌웨어 복구·USB HID용, 일반 배선 미사용)'
        },
        {
          id: 'jp2',
          label: 'JP2',
          x: toX(-1.58 - 0.14),
          y: toY(-1.52 - 0.14),
          w: +(0.534 * S).toFixed(2),
          h: +(0.534 * S).toFixed(2),
          tooltip: 'JP2 (ATmega16U2 예비 핀 PB4~PB7, 미납땜·일반 스케치 미사용)'
        }
      ];

      function renderMaleHeaderSvg(xc, zc, colsX, rowsZ) {
        var bw = +(colsX * PITCH_PX).toFixed(2);
        var bh = +(rowsZ * PITCH_PX).toFixed(2);
        var bx = +(toX(xc) - bw / 2).toFixed(2);
        var by = +(toY(zc) - bh / 2).toFixed(2);
        var out = '<rect x="' + bx + '" y="' + by + '" width="' + bw + '" height="' + bh + '" rx="1.2" fill="#1b1f24" stroke="#0d1014" stroke-width="0.8"/>';
        // Subtle plastic segment dividers between male pins
        for (var gx = 1; gx < colsX; gx++) {
          var lx = +(bx + gx * PITCH_PX).toFixed(2);
          out += '<line x1="' + lx + '" y1="' + (by + 0.6).toFixed(2) + '" x2="' + lx + '" y2="' + (by + bh - 0.6).toFixed(2) + '" stroke="#0d1014" stroke-width="0.6"/>';
        }
        for (var gz = 1; gz < rowsZ; gz++) {
          var ly = +(by + gz * PITCH_PX).toFixed(2);
          out += '<line x1="' + (bx + 0.6).toFixed(2) + '" y1="' + ly + '" x2="' + (bx + bw - 0.6).toFixed(2) + '" y2="' + ly + '" stroke="#0d1014" stroke-width="0.6"/>';
        }
        // Protruding square metallic male pins
        for (var ix = 0; ix < colsX; ix++) {
          for (var iz = 0; iz < rowsZ; iz++) {
            var px = toX(xc - ((colsX - 1) * PITCH) / 2 + ix * PITCH);
            var py = toY(zc - ((rowsZ - 1) * PITCH) / 2 + iz * PITCH);
            out +=
              '<rect x="' + (px - 2.2).toFixed(2) + '" y="' + (py - 2.2).toFixed(2) + '" width="4.4" height="4.4" rx="0.4" fill="#adb5bd" stroke="#343a40" stroke-width="0.5"/>' +
              '<rect x="' + (px - 1.3).toFixed(2) + '" y="' + (py - 1.3).toFixed(2) + '" width="2.6" height="2.6" rx="0.25" fill="#f1f5f9"/>' +
              '<rect x="' + (px - 1.1).toFixed(2) + '" y="' + (py - 1.1).toFixed(2) + '" width="1.1" height="1.1" fill="#ffffff" opacity="0.9"/>';
          }
        }
        return out;
      }

      function renderFemaleHeaderSvg(pinPositions, yCenter) {
        var firstX = pinPositions[0].x;
        var lastX = pinPositions[pinPositions.length - 1].x;
        var hx = +(firstX - PITCH_PX / 2 - 0.8).toFixed(2);
        var hw = +(lastX - firstX + PITCH_PX + 1.6).toFixed(2);
        var hh = 10.4;
        var hy = +(yCenter - hh / 2).toFixed(2);
        var ho = 3.6;
        var hi = 1.65;

        var out = '<rect x="' + hx + '" y="' + hy + '" width="' + hw + '" height="' + hh + '" rx="1.6" fill="#2b2e31" stroke="#181a1c" stroke-width="0.7"/>';
        pinPositions.forEach(function (p) {
          var cx = p.x;
          var cy = yCenter;
          var ox0 = +(cx - ho).toFixed(2), ox1 = +(cx + ho).toFixed(2);
          var oy0 = +(cy - ho).toFixed(2), oy1 = +(cy + ho).toFixed(2);
          var ix0 = +(cx - hi).toFixed(2), ix1 = +(cx + hi).toFixed(2);
          var iy0 = +(cy - hi).toFixed(2), iy1 = +(cy + hi).toFixed(2);
          out +=
            /* 4 beveled trapezoid faces matching Tinkercad / attached photo shading */
            '<polygon points="' + ox0 + ',' + oy0 + ' ' + ox1 + ',' + oy0 + ' ' + ix1 + ',' + iy0 + ' ' + ix0 + ',' + iy0 + '" fill="#1d1f21"/>' +
            '<polygon points="' + ox0 + ',' + oy0 + ' ' + ix0 + ',' + iy0 + ' ' + ix0 + ',' + iy1 + ' ' + ox0 + ',' + oy1 + '" fill="#34373a"/>' +
            '<polygon points="' + ox1 + ',' + oy0 + ' ' + ox1 + ',' + oy1 + ' ' + ix1 + ',' + iy1 + ' ' + ix1 + ',' + iy0 + '" fill="#464a4f"/>' +
            '<polygon points="' + ox0 + ',' + oy1 + ' ' + ix0 + ',' + iy1 + ' ' + ix1 + ',' + iy1 + ' ' + ox1 + ',' + oy1 + '" fill="#686c71"/>' +
            /* Center deep square socket hole + subtle outer mouth rim */
            '<rect x="' + ix0 + '" y="' + iy0 + '" width="' + (hi * 2).toFixed(2) + '" height="' + (hi * 2).toFixed(2) + '" fill="#0b0c0e"/>' +
            '<rect x="' + ox0 + '" y="' + oy0 + '" width="' + (ho * 2).toFixed(2) + '" height="' + (ho * 2).toFixed(2) + '" fill="none" stroke="#16181a" stroke-width="0.35"/>';
        });
        return out;
      }

      function renderVerticalLabels(pins, texts, yAnchor, anchor, fontSize) {
        var out = '';
        pins.forEach(function (p, i) {
          var t = texts[i];
          if (!t) return;
          out += '<text x="' + p.x + '" y="' + yAnchor + '" transform="rotate(-90 ' + p.x + ' ' + yAnchor + ')" ' +
            'text-anchor="' + anchor + '" dominant-baseline="central" font-size="' + fontSize + '" font-weight="700" ' +
            'font-family="monospace, sans-serif" fill="#f1f5f9">' + t + '</text>';
        });
        return out;
      }

      var unoSvgCache = (function () {
        var topY = toY(-2.42);
        var botY = toY(2.42);
        var topLeftTexts = ['', '', 'AREF', 'GND', '13', '12', '~11', '~10', '~9', '8'];
        var topRightTexts = ['7', '~6', '~5', '4', '~3', '2', 'TX→1', 'RX←0'];
        var botLeftTexts = ['', 'IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'Vin'];
        var botRightTexts = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];

        var legPathsTop = '', legPathsBot = '';
        var dipX = toX(1.15);
        var dipY = toY(1.10);
        for (var li = 0; li < 14; li++) {
          var lx = +(dipX + (-6.5 * PITCH + li * PITCH) * S).toFixed(2);
          legPathsTop += 'M' + lx + ' ' + (dipY - 14.5).toFixed(2) + ' V' + (dipY - 10.5).toFixed(2) + ' ';
          legPathsBot += 'M' + lx + ' ' + (dipY + 10.5).toFixed(2) + ' V' + (dipY + 14.5).toFixed(2) + ' ';
        }

        return '' +
          /* Contoured cobalt-blue PCB (6.9x5.4 scaled to SVG, stepped right edge) */
          '<path d="M' + toX(-3.45) + ' ' + toY(-2.70) +
            ' H' + toX(3.20) +
            ' V' + toY(-1.40) +
            ' L' + toX(3.45) + ' ' + toY(-1.15) +
            ' V' + toY(2.05) +
            ' L' + toX(3.20) + ' ' + toY(2.30) +
            ' V' + toY(2.70) +
            ' H' + toX(-3.45) + ' Z" fill="#0d4c92" stroke="#083366" stroke-width="2" stroke-linejoin="round"/>' +
          /* Subtle copper trace hints */
          '<g fill="none" stroke="#1b6bc4" stroke-width="1.2" opacity="0.6">' +
            '<path d="M' + toX(-2.2) + ' ' + toY(-1.3) + ' H' + toX(-0.9) + ' L' + toX(-0.5) + ' ' + toY(-0.9) + ' H' + toX(1.4) + '"/>' +
            '<path d="M' + toX(-2.1) + ' ' + toY(-0.6) + ' H' + toX(-0.8) + ' L' + toX(-0.3) + ' ' + toY(-0.2) + ' H' + toX(1.7) + '"/>' +
            '<path d="M' + toX(-2.2) + ' ' + toY(0.2) + ' H' + toX(-1.1) + ' L' + toX(-0.5) + ' ' + toY(0.6) + ' H' + toX(2.4) + '"/>' +
            '<path d="M' + toX(0.1) + ' ' + toY(-2.2) + ' V' + toY(-1.2) + ' L' + toX(0.6) + ' ' + toY(-0.7) + ' H' + toX(2.5) + '"/>' +
            '<path d="M' + toX(-1.5) + ' ' + toY(1.2) + ' H' + toX(-0.6) + ' V' + toY(0.5) + ' H' + toX(1.1) + '"/>' +
          '</g>' +
          /* 4 silver-rimmed mounting holes */
          '<circle cx="' + toX(-2.00) + '" cy="' + toY(-2.42) + '" r="6.8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.9"/><circle cx="' + toX(-2.00) + '" cy="' + toY(-2.42) + '" r="4.2" fill="#f1f5f9"/>' +
          '<circle cx="' + toX(-1.93) + '" cy="' + toY(2.42) + '" r="6.8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.9"/><circle cx="' + toX(-1.93) + '" cy="' + toY(2.42) + '" r="4.2" fill="#f1f5f9"/>' +
          '<circle cx="' + toX(3.14) + '" cy="' + toY(-0.92) + '" r="6.4" fill="#d8e0e8" stroke="#948f48" stroke-width="1"/><circle cx="' + toX(3.14) + '" cy="' + toY(-0.92) + '" r="4.1" fill="#f1f5f9"/>' +
          '<circle cx="' + toX(3.14) + '" cy="' + toY(2.15) + '" r="6.4" fill="#d8e0e8" stroke="#948f48" stroke-width="1"/><circle cx="' + toX(3.14) + '" cy="' + toY(2.15) + '" r="4.1" fill="#f1f5f9"/>' +
          /* Protruding silver USB-B port (left upper) */
          '<rect x="' + toX(-4.05) + '" y="' + toY(-1.78) + '" width="' + (1.60 * S).toFixed(1) + '" height="' + (1.20 * S).toFixed(1) + '" rx="2.5" fill="#d5dce2" stroke="#64748b" stroke-width="1.3"/>' +
          '<line x1="' + toX(-2.85) + '" y1="' + toY(-1.78) + '" x2="' + toX(-2.85) + '" y2="' + toY(-0.58) + '" stroke="#7d8894" stroke-width="1.3"/>' +
          '<rect x="' + toX(-4.05) + '" y="' + toY(-1.70) + '" width="8" height="' + (1.04 * S).toFixed(1) + '" fill="#bcc6d0" opacity="0.7"/>' +
          /* Reset button (silver bezel + terracotta plunger) */
          '<rect x="' + toX(-3.19) + '" y="' + toY(-2.59) + '" width="' + (0.62 * S).toFixed(1) + '" height="' + (0.62 * S).toFixed(1) + '" rx="2" fill="#dce3ea" stroke="#64748b" stroke-width="1"/>' +
          '<circle cx="' + toX(-2.88) + '" cy="' + toY(-2.28) + '" r="5.6" fill="#a84a3b" stroke="#6b291f" stroke-width="0.9"/>' +
          /* Black DC barrel jack (bottom left) */
          '<rect x="' + toX(-3.73) + '" y="' + toY(1.60) + '" width="' + (1.42 * S).toFixed(1) + '" height="' + (0.90 * S).toFixed(1) + '" rx="2" fill="#1b1f24" stroke="#0b0d10" stroke-width="1.2"/>' +
          '<rect x="' + toX(-3.73) + '" y="' + toY(1.68) + '" width="9" height="' + (0.74 * S).toFixed(1) + '" fill="#2c323a"/>' +
          /* Polyfuse T050 & AMS1117 regulator */
          '<rect x="' + toX(-3.13) + '" y="' + toY(-0.48) + '" width="10.5" height="15.5" rx="1.2" fill="#181c22" stroke="#adb5bd" stroke-width="0.9"/>' +
          '<rect x="' + toX(-2.80) + '" y="' + toY(0.40) + '" width="12.5" height="21.5" rx="1.2" fill="#1f242b" stroke="#ced4da" stroke-width="0.9"/>' +
          /* Two silver 47 25V electrolytic capacitors */
          '<circle cx="' + toX(-1.78) + '" cy="' + toY(1.72) + '" r="10.2" fill="#d6dde5" stroke="#64748b" stroke-width="1"/>' +
          '<path d="M' + (toX(-1.78) - 9.8).toFixed(2) + ' ' + toY(1.72) + ' A10.2 10.2 0 0 1 ' + (toX(-1.78) + 9.8).toFixed(2) + ' ' + toY(1.72) + ' Z" fill="#212529" opacity="0.85"/>' +
          '<text x="' + toX(-1.78) + '" y="' + (toY(1.72) + 4.2).toFixed(2) + '" text-anchor="middle" font-size="5.5" font-weight="700" fill="#212529">47</text>' +
          '<circle cx="' + toX(-1.06) + '" cy="' + toY(1.72) + '" r="10.2" fill="#d6dde5" stroke="#64748b" stroke-width="1"/>' +
          '<path d="M' + (toX(-1.06) - 9.8).toFixed(2) + ' ' + toY(1.72) + ' A10.2 10.2 0 0 1 ' + (toX(-1.06) + 9.8).toFixed(2) + ' ' + toY(1.72) + ' Z" fill="#212529" opacity="0.85"/>' +
          '<text x="' + toX(-1.06) + '" y="' + (toY(1.72) + 4.2).toFixed(2) + '" text-anchor="middle" font-size="5.5" font-weight="700" fill="#212529">47</text>' +
          /* ATmega16U2 QFN + 16MHz silver crystal */
          '<rect x="' + toX(-1.83) + '" y="' + toY(-1.11) + '" width="17" height="17" rx="1.2" fill="#1c2026" stroke="#64748b" stroke-width="0.8"/>' +
          '<rect x="' + toX(-2.04) + '" y="' + toY(-0.31) + '" width="36" height="14.2" rx="7.1" fill="#dce3ea" stroke="#64748b" stroke-width="1"/>' +
          /* 1) ATmega16U2 ICSP 3x2 male header (right of reset, left of AREF, above JP2) */
          renderMaleHeaderSvg(-1.52, -1.96, 3, 2) +
          '<circle cx="' + toX(-1.98) + '" cy="' + toY(-2.087) + '" r="1.2" fill="#f8fafc"/>' +
          /* 2) JP2 unpopulated 2x2 through-hole pads (flat empty holes, vertical JP2 label on left) */
          '<rect x="' + toX(-1.70) + '" y="' + toY(-1.64) + '" width="' + (0.494 * S).toFixed(2) + '" height="' + (0.494 * S).toFixed(2) + '" rx="1.4" fill="none" stroke="#f1f5f9" stroke-width="0.7" opacity="0.9"/>' +
          '<g>' +
            '<circle cx="' + toX(-1.58)  + '" cy="' + toY(-1.52)  + '" r="2.9" fill="#dce3ea" stroke="#64748b" stroke-width="0.5"/><circle cx="' + toX(-1.58)  + '" cy="' + toY(-1.52)  + '" r="1.55" fill="#08274d"/>' +
            '<circle cx="' + toX(-1.326) + '" cy="' + toY(-1.52)  + '" r="2.9" fill="#dce3ea" stroke="#64748b" stroke-width="0.5"/><circle cx="' + toX(-1.326) + '" cy="' + toY(-1.52)  + '" r="1.55" fill="#08274d"/>' +
            '<circle cx="' + toX(-1.58)  + '" cy="' + toY(-1.266) + '" r="2.9" fill="#dce3ea" stroke="#64748b" stroke-width="0.5"/><circle cx="' + toX(-1.58)  + '" cy="' + toY(-1.266) + '" r="1.55" fill="#08274d"/>' +
            '<circle cx="' + toX(-1.326) + '" cy="' + toY(-1.266) + '" r="2.9" fill="#dce3ea" stroke="#64748b" stroke-width="0.5"/><circle cx="' + toX(-1.326) + '" cy="' + toY(-1.266) + '" r="1.55" fill="#08274d"/>' +
          '</g>' +
          '<text x="' + toX(-1.82) + '" y="' + toY(-1.393) + '" transform="rotate(-90 ' + toX(-1.82) + ' ' + toY(-1.393) + ')" text-anchor="middle" dominant-baseline="central" font-size="5.4" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">JP2</text>' +
          /* 3) ATmega328P ICSP 2x3 male header (right edge, ICSP label above, Pin 1 MISO dot top-left) */
          '<text x="' + toX(3.02) + '" y="' + toY(-0.59) + '" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="700" font-family="monospace, sans-serif" fill="#f1f5f9">ICSP</text>' +
          '<circle cx="' + toX(2.65) + '" cy="' + toY(-0.354) + '" r="1.4" fill="#f8fafc"/>' +
          renderMaleHeaderSvg(3.02, -0.10, 2, 3) +
          /* DIP-28 ATmega328P-U chip with 28 silver legs */
          '<rect x="' + (dipX - 62.2).toFixed(2) + '" y="' + (dipY - 14.5).toFixed(2) + '" width="124.4" height="29" rx="2" fill="#181b20" stroke="#343a40" stroke-width="0.9"/>' +
          '<g stroke="#cfd6de" stroke-width="2.1">' +
            '<path d="' + legPathsTop + '"/><path d="' + legPathsBot + '"/>' +
          '</g>' +
          '<rect x="' + (dipX - 59.8).toFixed(2) + '" y="' + (dipY - 11.2).toFixed(2) + '" width="119.6" height="22.4" rx="1.5" fill="#23272e"/>' +
          '<text x="' + dipX + '" y="' + (dipY + 2.6).toFixed(2) + '" text-anchor="middle" font-size="8" font-family="monospace" fill="#adb5bd">ATMEGA328P-U</text>' +
          /* White Arduino infinity logo + UNO badge */
          '<g fill="none" stroke="#ffffff" stroke-width="3.2" stroke-linecap="round">' +
            '<circle cx="' + (toX(0.05) - 8.6).toFixed(2) + '" cy="' + toY(-0.92) + '" r="8.8"/>' +
            '<circle cx="' + (toX(0.05) + 8.6).toFixed(2) + '" cy="' + toY(-0.92) + '" r="8.8"/>' +
          '</g>' +
          '<text x="' + (toX(0.05) - 8.6).toFixed(2) + '" y="' + (toY(-0.92) + 3.2).toFixed(2) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#ffffff">-</text>' +
          '<text x="' + (toX(0.05) + 8.6).toFixed(2) + '" y="' + (toY(-0.92) + 3.2).toFixed(2) + '" text-anchor="middle" font-size="9.5" font-weight="700" fill="#ffffff">+</text>' +
          '<text x="' + toX(0.05) + '" y="' + (toY(-0.92) + 15.8).toFixed(2) + '" text-anchor="middle" font-size="7.8" font-weight="800" fill="#ffffff" letter-spacing="0.9">ARDUINO</text>' +
          '<rect x="' + (toX(1.32) - 18).toFixed(2) + '" y="' + (toY(-0.92) - 8.5).toFixed(2) + '" width="36" height="17" rx="8.5" fill="none" stroke="#ffffff" stroke-width="1.4"/>' +
          '<text x="' + toX(1.32) + '" y="' + (toY(-0.92) + 3.2).toFixed(2) + '" text-anchor="middle" font-size="9.2" font-weight="800" fill="#ffffff">UNO</text>' +
          /* Status LEDs (L, TX, RX, green ON) */
          '<rect x="' + toX(-0.95) + '" y="' + toY(-1.60) + '" width="6.5" height="3.6" rx="0.6" fill="#f8f9fa"/>' +
          '<rect x="' + toX(-0.95) + '" y="' + toY(-1.26) + '" width="6.5" height="3.6" rx="0.6" fill="#f8f9fa"/>' +
          '<rect x="' + toX(-0.95) + '" y="' + toY(-0.98) + '" width="6.5" height="3.6" rx="0.6" fill="#f8f9fa"/>' +
          '<rect x="' + toX(2.12) + '" y="' + toY(-1.05) + '" width="7" height="4" rx="0.6" fill="#51cf66" stroke="#b2f2bb" stroke-width="0.6"/>' +
          /* Top & Bottom silkscreen labels and divider lines (matching Photo 0 & Photo 1) */
          renderVerticalLabels(topLeftPins, topLeftTexts, 21.8, 'end', 6.4) +
          renderVerticalLabels(topRightPins, topRightTexts, 21.8, 'end', 6.4) +
          '<text x="' + toX(1.38) + '" y="42.8" text-anchor="middle" font-size="6.4" font-weight="700" font-family="sans-serif" fill="#f1f5f9">DIGITAL (PWM~)</text>' +
          '<line x1="' + toX(-0.58) + '" y1="46.8" x2="' + toX(3.08) + '" y2="46.8" stroke="#f1f5f9" stroke-width="1.2"/>' +
          renderVerticalLabels(botLeftPins, botLeftTexts, 170.4, 'start', 5.4) +
          renderVerticalLabels(botRightPins, botRightTexts, 170.4, 'start', 5.8) +
          '<text x="' + toX(0.72) + '" y="156.6" text-anchor="middle" font-size="6.2" font-weight="700" font-family="sans-serif" fill="#f1f5f9">POWER</text>' +
          '<text x="' + toX(2.36) + '" y="156.6" text-anchor="middle" font-size="6.2" font-weight="700" font-family="sans-serif" fill="#f1f5f9">ANALOG IN</text>' +
          '<line x1="' + toX(0.10) + '" y1="151.6" x2="' + toX(1.33) + '" y2="151.6" stroke="#f1f5f9" stroke-width="1.15"/>' +
          '<line x1="' + toX(1.64) + '" y1="151.6" x2="' + toX(3.10) + '" y2="151.6" stroke="#f1f5f9" stroke-width="1.15"/>' +
          /* Realistic 3D-beveled female pin headers (10, 8, 8, 6 = 32 sockets) */
          renderFemaleHeaderSvg(topLeftPins, topY) +
          renderFemaleHeaderSvg(topRightPins, topY) +
          renderFemaleHeaderSvg(botLeftPins, botY) +
          renderFemaleHeaderSvg(botRightPins, botY);
      })();

      return {
        kind: 'arduino_uno',
        name: 'Arduino Uno R3',
        shortName: 'Uno R3',
        category: 'control',
        badge: '5V · 32핀 실측',
        socketStyle: 'female_header',
        w: 264,
        h: 192,
        pins: topLeftPins.concat(topRightPins, botLeftPins, botRightPins, icsp328Pins),
        infoRegions: infoRegions,
        svg: function () { return unoSvgCache; }
      };
    })(),
    sensor_shield_v5: (function () {
      var S = 34;
      var PITCH = 0.254;
      var PITCH_PX = PITCH * S; // 8.636 px (matches Arduino Uno R3 scale exactly)
      var OX = 14, OY = 6;
      var BASE_W = 5.4 * S; // 183.6 px (54 mm)
      var BW = 5.7 * S;     // 193.8 px (57 mm max width incl. +3 mm right notch)
      var BH = 5.7 * S;     // 193.8 px (57 mm height)
      var xBase = +(OX + BASE_W).toFixed(2); // 197.60
      var xMax  = +(OX + BW).toFixed(2);     // 207.80
      var yBot  = +(OY + BH).toFixed(2);     // 199.80
      var f = function (v) { return +v.toFixed(2); };

      var GVS_TOOLTIP = 'G=GND, V=5V, S=신호 — 점퍼선 색상이 아니라 기판 G·V·S 인쇄 순서 확인';
      var COM_TOOLTIP = 'UART (D0/D1 공유 — USB 업로드·시리얼 모니터 충돌 주의)';
      var IIC_TOOLTIP = 'I2C (A4=SDA, A5=SCL 공유)';
      var EXT_TOOLTIP = '서보·센서용 외부 5V 입력 (외부 전원 사용 시 SEL 점퍼 캡 제거 필수)';

      var allPins = [];
      var hdrSvg = '';

      function renderMaleBlock(x0, y0, cols, rows, pitch) {
        var p = pitch || PITCH_PX;
        var bw = f(cols * p);
        var bh = f(rows * p);
        var out = '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + bw + '" height="' + bh + '" rx="1.1" fill="#1b1f24" stroke="#0d1014" stroke-width="0.75"/>';
        for (var gx = 1; gx < cols; gx++) {
          var lx = f(x0 + gx * p);
          out += '<line x1="' + lx + '" y1="' + f(y0 + 0.5) + '" x2="' + lx + '" y2="' + f(y0 + bh - 0.5) + '" stroke="#0d1014" stroke-width="0.55"/>';
        }
        for (var gz = 1; gz < rows; gz++) {
          var ly = f(y0 + gz * p);
          out += '<line x1="' + f(x0 + 0.5) + '" y1="' + ly + '" x2="' + f(x0 + bw - 0.5) + '" y2="' + ly + '" stroke="#0d1014" stroke-width="0.55"/>';
        }
        for (var ix = 0; ix < cols; ix++) {
          for (var iz = 0; iz < rows; iz++) {
            var cx = f(x0 + (ix + 0.5) * p);
            var cy = f(y0 + (iz + 0.5) * p);
            out +=
              '<rect x="' + f(cx - 2.15) + '" y="' + f(cy - 2.15) + '" width="4.3" height="4.3" rx="0.35" fill="#adb5bd" stroke="#343a40" stroke-width="0.45"/>' +
              '<rect x="' + f(cx - 1.25) + '" y="' + f(cy - 1.25) + '" width="2.5" height="2.5" rx="0.2" fill="#f1f5f9"/>' +
              '<rect x="' + f(cx - 1.05) + '" y="' + f(cy - 1.05) + '" width="1.05" height="1.05" fill="#ffffff" opacity="0.9"/>';
          }
        }
        return out;
      }

      function renderShroudedBox(x, y, w, h, cols, rows) {
        var cx = x + w / 2;
        var cy = y + h / 2;
        var kw = Math.min(10, w * 0.18);
        var inX = f(x + 4.5), inY = f(y + 4.0), inW = f(w - 9.0), inH = f(h - 8.0);
        var out =
          '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="1.2" fill="#1c2026" stroke="#0c0e12" stroke-width="0.9"/>' +
          '<rect x="' + f(x + 1.1) + '" y="' + f(y + 1.1) + '" width="' + f(w - 2.2) + '" height="' + f(h - 2.2) + '" rx="0.6" fill="none" stroke="#343a40" stroke-width="0.5"/>' +
          '<rect x="' + inX + '" y="' + inY + '" width="' + inW + '" height="' + inH + '" rx="0.5" fill="#0b0d10"/>' +
          /* Polarization key notch on bottom wall */
          '<rect x="' + f(cx - kw / 2) + '" y="' + f(y + h - 4.1) + '" width="' + f(kw) + '" height="4.2" fill="#0b0d10"/>';
        var startX = cx - ((cols - 1) * PITCH_PX) / 2;
        var startY = cy - ((rows - 1) * PITCH_PX) / 2;
        for (var r = 0; r < rows; r++) {
          for (var c = 0; c < cols; c++) {
            var px = f(startX + c * PITCH_PX);
            var py = f(startY + r * PITCH_PX);
            out +=
              '<rect x="' + f(px - 1.9) + '" y="' + f(py - 1.9) + '" width="3.8" height="3.8" rx="0.3" fill="#adb5bd" stroke="#212529" stroke-width="0.4"/>' +
              '<rect x="' + f(px - 1.0) + '" y="' + f(py - 1.0) + '" width="2.0" height="2.0" fill="#f8fafc"/>';
          }
        }
        return out;
      }

      function renderPadBox(x, y, w, h, count) {
        var step = 7.6;
        var startX = x + w / 2 - ((count - 1) * step) / 2;
        var cy = f(y + h / 2);
        var out = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="0.8" fill="none" stroke="#f1f5f9" stroke-width="0.7" opacity="0.92"/>';
        for (var i = 0; i < count; i++) {
          var px = f(startX + i * step);
          out +=
            '<circle cx="' + px + '" cy="' + cy + '" r="2.45" fill="#d8e0e8" stroke="#64748b" stroke-width="0.45"/>' +
            '<circle cx="' + px + '" cy="' + cy + '" r="1.05" fill="#0d2552"/>';
        }
        return out;
      }

      function renderApc220VerticalSocket(x, y, w, h, count) {
        var pitch = 6.2;
        var startY = y + h / 2 - ((count - 1) * pitch) / 2;
        var cx = f(x + w / 2);
        var ho = 2.45, hi = 1.1;
        var out = '<rect x="' + f(x) + '" y="' + f(y) + '" width="' + f(w) + '" height="' + f(h) + '" rx="1.2" fill="#2b2e31" stroke="#181a1c" stroke-width="0.7"/>';
        for (var i = 0; i < count; i++) {
          var cy = f(startY + i * pitch);
          var ox0 = f(cx - ho), ox1 = f(cx + ho), oy0 = f(cy - ho), oy1 = f(cy + ho);
          var ix0 = f(cx - hi), ix1 = f(cx + hi), iy0 = f(cy - hi), iy1 = f(cy + hi);
          out +=
            '<polygon points="' + ox0 + ',' + oy0 + ' ' + ox1 + ',' + oy0 + ' ' + ix1 + ',' + iy0 + ' ' + ix0 + ',' + iy0 + '" fill="#1d1f21"/>' +
            '<polygon points="' + ox0 + ',' + oy0 + ' ' + ix0 + ',' + iy0 + ' ' + ix0 + ',' + iy1 + ' ' + ox0 + ',' + oy1 + '" fill="#34373a"/>' +
            '<polygon points="' + ox1 + ',' + oy0 + ' ' + ox1 + ',' + oy1 + ' ' + ix1 + ',' + iy1 + ' ' + ix1 + ',' + iy0 + '" fill="#464a4f"/>' +
            '<polygon points="' + ox0 + ',' + oy1 + ' ' + ix0 + ',' + iy1 + ' ' + ix1 + ',' + iy1 + ' ' + ox1 + ',' + oy1 + '" fill="#686c71"/>' +
            '<rect x="' + ix0 + '" y="' + iy0 + '" width="' + f(hi * 2) + '" height="' + f(hi * 2) + '" fill="#0b0c0e"/>';
        }
        return out;
      }

      // 2. Digital 3x16 G/V/S male header (4 blocks x 4 cols)
      var dRows = [
        { key: 'G', y: 63.8 },
        { key: 'V', y: 63.8 + PITCH_PX },
        { key: 'S', y: 63.8 + PITCH_PX * 2 }
      ];
      var dRowY0 = 63.8 - PITCH_PX / 2; // 59.48
      var dBlocks = [
        { lblX: 21.8, x0: 25.5,   cols: [['AREF','AREF','analog'], ['GND','GND','gnd'], ['D13','13','digital'], ['D12','12','digital']] },
        { lblX: 63.8, x0: 67.54,  cols: [['D11','11','pwm'], ['D10','10','pwm'], ['D9','9','pwm'], ['D8','8','digital']] },
        { lblX: 105.8, x0: 109.59, cols: [['D7','7','digital'], ['D6','6','pwm'], ['D5','5','pwm'], ['D4','4','digital']] },
        { lblX: 147.9, x0: 151.63, cols: [['D3','3','pwm'], ['D2','2','digital'], ['D1','1','uart_tx'], ['D0','0','uart_rx']] }
      ];
      var gvsLabelsSvg = '';
      dBlocks.forEach(function (blk) {
        hdrSvg += renderMaleBlock(blk.x0, dRowY0, 4, 3, PITCH_PX);
        dRows.forEach(function (rw) {
          gvsLabelsSvg += '<text x="' + f(blk.lblX) + '" y="' + f(rw.y) + '" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + rw.key + '</text>';
        });
        blk.cols.forEach(function (col, ci) {
          var cx = f(blk.x0 + (ci + 0.5) * PITCH_PX);
          var txtX = col[0] === 'AREF' ? f(cx - 1.5) : cx;
          var fs = col[0] === 'AREF' ? '3.3' : (col[0] === 'GND' ? '3.4' : '4.6');
          var ff = (col[0] === 'AREF' || col[0] === 'GND') ? 'sans-serif' : 'monospace, sans-serif';
          gvsLabelsSvg += '<text x="' + txtX + '" y="90.8" text-anchor="middle" dominant-baseline="central" font-size="' + fs + '" font-weight="700" font-family="' + ff + '" fill="#f8fafc">' + col[1] + '</text>';
          dRows.forEach(function (rw) {
            var role = rw.key === 'G' ? 'gnd' : (rw.key === 'V' ? 'power_5v' : col[2]);
            var volt = rw.key === 'G' ? '0V' : '5V';
            allPins.push({
              id: col[0] + '_' + rw.key,
              label: col[0] + ' ' + rw.key,
              x: cx,
              y: f(rw.y),
              role: role,
              voltage: volt,
              protocol: GVS_TOOLTIP,
              side: 'top',
              pinStyle: 'male_pin'
            });
          });
        });
      });

      // 3b. Analog 3x6 G/V/S male header
      var aRows = [
        { key: 'G', y: 112.8 },
        { key: 'V', y: 112.8 + PITCH_PX },
        { key: 'S', y: 112.8 + PITCH_PX * 2 }
      ];
      var aX0 = 67.5, aY0 = 112.8 - PITCH_PX / 2;
      hdrSvg += renderMaleBlock(aX0, aY0, 6, 3, PITCH_PX);
      aRows.forEach(function (rw) {
        gvsLabelsSvg += '<text x="63.5" y="' + f(rw.y) + '" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + rw.key + '</text>';
      });
      var aCols = [
        ['A0','analog'], ['A1','analog'], ['A2','analog'],
        ['A3','analog'], ['A4','i2c_sda'], ['A5','i2c_scl']
      ];
      aCols.forEach(function (col, ci) {
        var cx = f(aX0 + (ci + 0.5) * PITCH_PX);
        gvsLabelsSvg += '<text x="' + cx + '" y="139.8" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="monospace, sans-serif" fill="#f8fafc">' + col[0] + '</text>';
        aRows.forEach(function (rw) {
          var role = rw.key === 'G' ? 'gnd' : (rw.key === 'V' ? 'power_5v' : col[1]);
          var volt = rw.key === 'G' ? '0V' : '5V';
          allPins.push({
            id: col[0] + '_' + rw.key,
            label: col[0] + ' ' + rw.key,
            x: cx,
            y: f(rw.y),
            role: role,
            voltage: volt,
            protocol: GVS_TOOLTIP,
            side: 'bottom',
            pinStyle: 'male_pin'
          });
        });
      });

      // 3c. COM & IIC 4-pin headers
      var commX0 = 136.0;
      var comCy = 117.5, iicCy = 134.8;
      hdrSvg += renderMaleBlock(commX0, comCy - PITCH_PX / 2, 4, 1, PITCH_PX);
      hdrSvg += renderMaleBlock(commX0, iicCy - PITCH_PX / 2, 4, 1, PITCH_PX);
      var comSpecs = [
        ['COM_TX',  'TX',       'COM TX',       'uart_tx',  '5V', 'D1_S'],
        ['COM_RX',  'RX',       'COM RX',       'uart_rx',  '5V', 'D0_S'],
        ['COM_GND', '-',        'COM - (GND)',  'gnd',      '0V', null],
        ['COM_5V',  '+',        'COM + (5V)',   'power_5v', '5V', null]
      ];
      comSpecs.forEach(function (sp, i) {
        var cx = f(commX0 + (i + 0.5) * PITCH_PX);
        gvsLabelsSvg += '<text x="' + cx + '" y="109.5" text-anchor="middle" dominant-baseline="central" font-size="4.0" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + sp[1] + '</text>';
        var pObj = { id: sp[0], label: sp[2], x: cx, y: f(comCy), role: sp[3], voltage: sp[4], protocol: COM_TOOLTIP, side: 'right', pinStyle: 'male_pin' };
        if (sp[5]) pObj.sharedWith = sp[5];
        allPins.push(pObj);
      });
      var iicSpecs = [
        ['IIC_SCL', 'SCL',      'IIC SCL',      'i2c_scl',  '5V', 'A5_S'],
        ['IIC_SDA', 'SDA',      'IIC SDA',      'i2c_sda',  '5V', 'A4_S'],
        ['IIC_GND', '-',        'IIC - (GND)',  'gnd',      '0V', null],
        ['IIC_5V',  '+',        'IIC + (5V)',   'power_5v', '5V', null]
      ];
      iicSpecs.forEach(function (sp, i) {
        var cx = f(commX0 + (i + 0.5) * PITCH_PX);
        gvsLabelsSvg += '<text x="' + cx + '" y="126.15" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + sp[1] + '</text>';
        var pObj = { id: sp[0], label: sp[2], x: cx, y: f(iicCy), role: sp[3], voltage: sp[4], protocol: IIC_TOOLTIP, side: 'right', pinStyle: 'male_pin' };
        if (sp[5]) pObj.sharedWith = sp[5];
        allPins.push(pObj);
      });

      // 4a. Blue 2-pin screw terminal external power pins
      allPins.push({
        id: 'EXT_5V', label: 'EXT_5V +', x: 31.0, y: 166.0,
        role: 'power_5v', voltage: '5V 외부', protocol: EXT_TOOLTIP, side: 'left', pinStyle: 'male_pin'
      });
      allPins.push({
        id: 'EXT_GND', label: 'EXT_GND -', x: 31.0, y: 185.8,
        role: 'gnd', voltage: '0V', protocol: EXT_TOOLTIP, side: 'left', pinStyle: 'male_pin'
      });
      allPins.push({
        id: 'USB_SER', label: 'Uno USB-B', x: 6.0, y: 45.0,
        role: 'uart_tx', voltage: '5V USB',
        protocol: '하단 Arduino Uno R3 USB-B 단자 — USB A-B 케이블로 라즈베리파이 4 USB-A(또는 PC)에 연결 (5V 전원 + 공통 GND + 시리얼 통신 1줄)',
        side: 'left', pinStyle: 'male_pin', optional: true
      });

      // Right-angle pin visuals (APC220 6-pin, SD 6-pin, URF 01 4-pin)
      var raPinsSvg = '<rect x="199.0" y="98.0" width="7.5" height="38.5" rx="0.8" fill="#1b1f24" stroke="#0c0e12" stroke-width="0.6"/>';
      for (var ai = 0; ai < 6; ai++) {
        var apy = f(101.75 + ai * 6.2);
        raPinsSvg += '<rect x="206.5" y="' + f(apy - 1.2) + '" width="10.0" height="2.4" rx="0.4" fill="#d8e0e8" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="207.2" y="' + f(apy - 0.5) + '" width="8.6" height="0.9" fill="#f8fafc" opacity="0.85"/>';
      }
      raPinsSvg += '<rect x="76.0" y="183.5" width="48.0" height="11.0" rx="0.8" fill="#1b1f24" stroke="#0c0e12" stroke-width="0.6"/>';
      for (var si = 0; si < 6; si++) {
        var spx = f(81.0 + si * 7.6);
        raPinsSvg += '<rect x="' + f(spx - 1.2) + '" y="194.5" width="2.4" height="14.0" rx="0.4" fill="#d8e0e8" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="' + f(spx - 0.5) + '" y="195.2" width="0.9" height="12.6" fill="#f8fafc" opacity="0.85"/>';
      }
      raPinsSvg += '<rect x="151.0" y="183.5" width="33.0" height="11.0" rx="0.8" fill="#1b1f24" stroke="#0c0e12" stroke-width="0.6"/>';
      for (var ui = 0; ui < 4; ui++) {
        var upx = f(156.1 + ui * 7.6);
        raPinsSvg += '<rect x="' + f(upx - 1.2) + '" y="194.5" width="2.4" height="14.0" rx="0.4" fill="#d8e0e8" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="' + f(upx - 0.5) + '" y="195.2" width="0.9" height="12.6" fill="#f8fafc" opacity="0.85"/>';
      }

      // Bottom pass-through silkscreen labels (POWER rotated, ANALOG IN 0..5 horizontal)
      var pwrPadLabels = ['RESET', '3V3', '5V', 'GND', 'GND', 'VIN'];
      var botPadLblSvg = '';
      pwrPadLabels.forEach(function (t, i) {
        var px = f(83.0 + i * 7.6);
        botPadLblSvg += '<text x="' + px + '" y="162.8" transform="rotate(-90 ' + px + ' 162.8)" text-anchor="start" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + t + '</text>';
      });
      for (var ai2 = 0; ai2 < 6; ai2++) {
        var ax = f(141.0 + ai2 * 7.6);
        botPadLblSvg += '<text x="' + ax + '" y="160.0" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="monospace, sans-serif" fill="#f8fafc">' + ai2 + '</text>';
      }

      var shieldSvgCache =
        /* Subtle Uno R3 USB-B metal port peeking from beneath top-left edge of shield */
        '<rect x="2.0" y="28.0" width="13.5" height="34.0" rx="1.6" fill="#d5dce2" stroke="#64748b" stroke-width="1.0"/>' +
        '<rect x="2.5" y="30.5" width="5.0" height="29.0" rx="0.6" fill="#bcc6d0" opacity="0.75"/>' +
        '<text x="8.2" y="45.0" transform="rotate(-90 8.2 45.0)" text-anchor="middle" dominant-baseline="central" font-size="3.8" font-weight="800" font-family="sans-serif" fill="#495057">USB-B</text>' +
        /* Contoured cobalt navy PCB (54/57 × 57 mm, 45° right notch matching Uno R3) */
        '<path d="M' + OX + ' ' + OY +
          ' H' + xBase +
          ' V46.8' +
          ' L' + xMax + ' 57.0' +
          ' V172.6' +
          ' L' + xBase + ' 182.8' +
          ' V' + yBot +
          ' H' + OX + ' Z" fill="#143A82" stroke="#0B2252" stroke-width="1.8" stroke-linejoin="round"/>' +
        /* Subtle PCB copper traces */
        '<g fill="none" stroke="#1F56B3" stroke-width="1.15" opacity="0.65" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M22 57 H188 M22 93 H175 M22 142 H188"/>' +
          '<path d="M40 20 V56 L48 64 V86"/>' +
          '<path d="M72 20 V56 L78 62 V86"/>' +
          '<path d="M104 20 V56 L112 64 V86"/>' +
          '<path d="M142 20 V56 L149 63 V86"/>' +
          '<path d="M168 20 V56 L176 64 V86"/>' +
          '<path d="M70 104 L76 110 V135 L84 143 V164"/>' +
          '<path d="M98 104 L104 110 V135 L112 143 V164"/>' +
          '<path d="M138 104 H168 V142 H180"/>' +
          '<path d="M54 176 H76 V184 M124 184 H151"/>' +
        '</g>' +
        /* 3 Mounting holes (silver/gold ring + white through-hole) */
        '<circle cx="27.57" cy="21.50" r="5.8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.9"/><circle cx="27.57" cy="21.50" r="3.6" fill="#f1f5f9"/>' +
        '<circle cx="196.17" cy="66.08" r="5.6" fill="#d8e0e8" stroke="#948f48" stroke-width="0.95"/><circle cx="196.17" cy="66.08" r="3.5" fill="#f1f5f9"/>' +
        '<circle cx="196.17" cy="148.50" r="5.6" fill="#d8e0e8" stroke="#948f48" stroke-width="0.95"/><circle cx="196.17" cy="148.50" r="3.5" fill="#f1f5f9"/>' +
        /* 1. Top zone: Uno pass-through pad boxes, LCD labels, shrouded box headers, left SMD parts */
        renderPadBox(36.5, 12.2, 77.0, 8.0, 10) +
        renderPadBox(122.0, 12.2, 62.2, 8.0, 8) +
        '<text x="87.0" y="24.2" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">LCD-Parallel</text>' +
        '<text x="158.0" y="24.2" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">LCD-Serial</text>' +
        renderShroudedBox(45.0, 28.4, 84.0, 26.0, 7, 2) +
        renderShroudedBox(135.0, 28.4, 46.0, 26.0, 3, 2) +
        /* Left SMD LED & 102 resistor */
        '<rect x="23.5" y="32.5" width="14.5" height="9.0" rx="0.6" fill="none" stroke="#f8fafc" stroke-width="0.65"/>' +
        '<rect x="26.2" y="34.9" width="2.2" height="4.2" fill="#ced4da"/>' +
        '<rect x="33.1" y="34.9" width="2.2" height="4.2" fill="#ced4da"/>' +
        '<rect x="28.4" y="34.9" width="4.7" height="4.2" rx="0.3" fill="#ffe066" stroke="#f59f00" stroke-width="0.3"/>' +
        '<rect x="23.5" y="43.5" width="14.5" height="9.0" rx="0.6" fill="none" stroke="#f8fafc" stroke-width="0.65"/>' +
        '<rect x="25.6" y="45.6" width="2.0" height="4.8" fill="#ced4da"/>' +
        '<rect x="33.9" y="45.6" width="2.0" height="4.8" fill="#ced4da"/>' +
        '<rect x="27.6" y="45.6" width="6.3" height="4.8" fill="#16191e"/>' +
        '<text x="30.75" y="48.1" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="monospace" fill="#f1f5f9">102</text>' +
        /* 2 & 3. Digital 3x16, Analog 3x6, COM, IIC male pin headers + labels */
        hdrSvg +
        gvsLabelsSvg +
        /* Main silkscreen title */
        '<text x="100.0" y="99.6" text-anchor="middle" dominant-baseline="central" font-size="7.8" font-weight="800" font-family="sans-serif" fill="#ffffff" letter-spacing="0.2">Sensor Shield v5.0</text>' +
        /* 3a. Left RESET. tactile switch */
        '<text x="40.0" y="108.0" text-anchor="middle" dominant-baseline="central" font-size="5.0" font-weight="700" font-family="sans-serif" fill="#f8fafc">RESET.</text>' +
        '<rect x="27.0" y="112.5" width="26.0" height="24.0" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.7"/>' +
        '<rect x="29.8" y="114.3" width="20.4" height="20.4" rx="1.6" fill="#dce3ea" stroke="#64748b" stroke-width="0.8"/>' +
        '<circle cx="32.8" cy="117.3" r="1.3" fill="#495057"/>' +
        '<circle cx="47.2" cy="117.3" r="1.3" fill="#495057"/>' +
        '<circle cx="32.8" cy="131.7" r="1.3" fill="#495057"/>' +
        '<circle cx="47.2" cy="131.7" r="1.3" fill="#495057"/>' +
        '<circle cx="40.0" cy="124.5" r="6.0" fill="#1e2228" stroke="#0d0f12" stroke-width="0.9"/>' +
        '<circle cx="38.2" cy="122.7" r="1.6" fill="#495057" opacity="0.55"/>' +
        /* 3c. COM & IIC left labels */
        '<text x="127.8" y="117.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">COM</text>' +
        '<text x="127.8" y="134.8" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">IIC</text>' +
        /* 3d. APC220 vertical label + 7-pin female socket + 6-pin right-angle pins */
        '<text x="178.0" y="117.75" transform="rotate(-90 178.0 117.75)" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="sans-serif" fill="#f8fafc">APC220</text>' +
        renderApc220VerticalSocket(184.5, 95.0, 10.0, 45.5, 7) +
        /* 4a. SEL jumper cap + label */
        '<text x="26.5" y="147.8" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">SEL</text>' +
        '<rect x="36.0" y="143.5" width="14.5" height="8.6" rx="1.0" fill="#1b1f24" stroke="#0c0e12" stroke-width="0.7"/>' +
        '<rect x="39.2" y="145.8" width="2.4" height="4.0" rx="0.3" fill="#adb5bd" opacity="0.75"/>' +
        '<rect x="44.9" y="145.8" width="2.4" height="4.0" rx="0.3" fill="#adb5bd" opacity="0.75"/>' +
        /* 4a. Blue 2-pin screw terminal block (protrudes left past OX=14) */
        '<rect x="5.5" y="156.0" width="48.5" height="39.8" rx="1.8" fill="#1F82D6" stroke="#0E4D8A" stroke-width="1.2"/>' +
        '<rect x="5.5" y="158.0" width="9.0" height="15.8" rx="0.6" fill="#114b80" opacity="0.75"/>' +
        '<rect x="5.5" y="178.0" width="9.0" height="15.8" rx="0.6" fill="#114b80" opacity="0.75"/>' +
        '<line x1="5.5" y1="175.9" x2="54.0" y2="175.9" stroke="#0E4D8A" stroke-width="0.9"/>' +
        /* Screw heads with Phillips cross */
        '<circle cx="31.0" cy="166.0" r="5.8" fill="#d8e0e8" stroke="#495057" stroke-width="0.7"/>' +
        '<path d="M27.6 166.0 H34.4 M31.0 162.6 V169.4" stroke="#343a40" stroke-width="1.35" stroke-linecap="round"/>' +
        '<circle cx="31.0" cy="185.8" r="5.8" fill="#d8e0e8" stroke="#495057" stroke-width="0.7"/>' +
        '<path d="M27.6 185.8 H34.4 M31.0 182.4 V189.2" stroke="#343a40" stroke-width="1.35" stroke-linecap="round"/>' +
        '<text x="46.0" y="166.0" text-anchor="middle" dominant-baseline="central" font-size="6.4" font-weight="800" font-family="sans-serif" fill="#ffffff">+</text>' +
        '<text x="46.0" y="185.8" text-anchor="middle" dominant-baseline="central" font-size="7.4" font-weight="800" font-family="sans-serif" fill="#ffffff">−</text>' +
        /* 4a. PWR LED & 102 resistor */
        '<text x="65.5" y="158.0" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">PWR</text>' +
        '<rect x="59.5" y="161.5" width="12.0" height="8.5" rx="0.6" fill="none" stroke="#f8fafc" stroke-width="0.6"/>' +
        '<rect x="61.2" y="163.5" width="8.6" height="4.5" rx="0.3" fill="#51cf66" stroke="#b2f2bb" stroke-width="0.4"/>' +
        '<rect x="59.5" y="173.5" width="12.0" height="8.5" rx="0.6" fill="none" stroke="#f8fafc" stroke-width="0.6"/>' +
        '<rect x="61.0" y="175.4" width="1.8" height="4.7" fill="#ced4da"/>' +
        '<rect x="68.2" y="175.4" width="1.8" height="4.7" fill="#ced4da"/>' +
        '<rect x="62.8" y="175.4" width="5.4" height="4.7" fill="#16191e"/>' +
        '<text x="65.5" y="177.8" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="monospace" fill="#f1f5f9">102</text>' +
        /* 4b. Bottom-center Uno pass-through pad boxes + labels */
        '<text x="102.0" y="146.5" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">POWER</text>' +
        '<text x="160.0" y="146.5" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">ANALOG IN</text>' +
        botPadLblSvg +
        renderPadBox(78.0, 164.5, 48.0, 8.0, 6) +
        renderPadBox(136.0, 164.5, 48.0, 8.0, 6) +
        /* 4c. Bottom 90° right-angle header labels + pins */
        '<text x="65.5" y="189.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">SD +</text>' +
        '<text x="137.5" y="189.0" text-anchor="middle" dominant-baseline="central" font-size="3.9" font-weight="700" font-family="sans-serif" fill="#f8fafc">URF 01 +</text>' +
        raPinsSvg;

      var infoRegions = [
        { id: 'lcd_parallel', label: 'LCD-Parallel (2×7)', x: 45.0,  y: 28.4,  w: 84.0, h: 26.0, tooltip: '병렬 LCD 모듈 연결용 슈라우드 박스 헤더 (참고 포트 · 배선 검사 제외)' },
        { id: 'lcd_serial',   label: 'LCD-Serial (2×3)',   x: 135.0, y: 28.4,  w: 46.0, h: 26.0, tooltip: '직렬 LCD 모듈 연결용 슈라우드 박스 헤더 (참고 포트 · 배선 검사 제외)' },
        { id: 'apc220',       label: 'APC220',             x: 184.5, y: 95.0,  w: 32.0, h: 45.5, tooltip: 'APC220 무선 통신 모듈용 7핀 소켓 및 6핀 직각 핀 (참고 포트 · 배선 검사 제외)' },
        { id: 'sel_jumper',   label: 'SEL 점퍼',           x: 36.0,  y: 143.5, w: 14.5, h: 8.6,  tooltip: '외부 전원 선택 점퍼 — 외부 5V 터미널 사용 시 반드시 점퍼 캡 제거 (참고 · 배선 검사 제외)' },
        { id: 'sd_port',      label: 'SD + (6핀)',         x: 76.0,  y: 183.5, w: 48.0, h: 25.0, tooltip: 'SD 카드 모듈 연결용 6핀 직각 헤더 (참고 포트 · 배선 검사 제외)' },
        { id: 'urf01_port',   label: 'URF 01 + (4핀)',     x: 151.0, y: 183.5, w: 33.0, h: 25.0, tooltip: 'URF01 초음파 센서용 4핀 직각 헤더 (참고 포트 · 배선 검사 제외)' }
      ];

      return {
        kind: 'sensor_shield_v5',
        name: 'Sensor Shield V5.0',
        shortName: 'Shield V5.0',
        category: 'control',
        badge: '5V · G/V/S',
        w: 224,
        h: 216,
        pins: allPins,
        infoRegions: infoRegions,
        svg: function () { return shieldSvgCache; }
      };
    })(),
    rpi4: (function () {
      var OX = 10, OY = 6;
      var BW = 289.0; // 85 mm × 3.4 px/mm (matches Uno R3 / Sensor Shield V5.0 scale)
      var BH = 190.4; // 56 mm × 3.4 px/mm
      var PITCH = 8.636; // 2.54 mm × 3.4 px/mm
      var f = function (v) { return +v.toFixed(2); };

      var TIP_5V  = '5V 전원 레일 (USB-C 입력과 직결, 최대 3A 권장)';
      var TIP_3V3 = '3.3V 정전압 출력 (소전류 센서·모듈 전용)';

      function gpioTip(phys, bcm, fn) {
        return '물리 핀 #' + phys + ' / BCM ' + bcm + (fn ? ' (' + fn + ')' : '') +
          ' — 3.3V 로직 전용 (5V 직결 시 보드 영구 손상 주의, 레벨 시프터 사용)';
      }

      // 40-pin GPIO (J8) exact official Raspberry Pi 4 Model B pinout
      // Preserves all legacy pin IDs used by existing starter circuits & saved JSON
      // [phys, id, shortLabel, role, voltage, maxV, protocol]
      var gpioSpecs = [
        // Column 0 (leftmost, opposite Ethernet): #1 (bottom/odd), #2 (top/even)
        [1,  '3V3',          '3.3V', 'power_3v3', '3.3V', 3.3, TIP_3V3],
        [2,  '5V',           '5V',   'power_5v',  '5V',   null, TIP_5V],
        [3,  'GPIO2(SDA)',   'SDA',  'i2c_sda',   '3.3V', 3.3, gpioTip(3,  'GPIO2',  'SDA1 / I2C')],
        [4,  '5V_2',         '5V',   'power_5v',  '5V',   null, TIP_5V],
        [5,  'GPIO3(SCL)',   'SCL',  'i2c_scl',   '3.3V', 3.3, gpioTip(5,  'GPIO3',  'SCL1 / I2C')],
        [6,  'GND_1',        'GND',  'gnd',       '0V',   null, '물리 핀 #6 · 접지 (GND)'],
        [7,  'GPIO4',        'G4',   'digital',   '3.3V', 3.3, gpioTip(7,  'GPIO4',  'GPCLK0')],
        [8,  'GPIO14',       'TXD',  'uart_tx',   '3.3V', 3.3, gpioTip(8,  'GPIO14', 'TXD / UART')],
        [9,  'GND_2',        'GND',  'gnd',       '0V',   null, '물리 핀 #9 · 접지 (GND)'],
        [10, 'GPIO15',       'RXD',  'uart_rx',   '3.3V', 3.3, gpioTip(10, 'GPIO15', 'RXD / UART')],
        [11, 'GPIO17',       'G17',  'digital',   '3.3V', 3.3, gpioTip(11, 'GPIO17', '')],
        [12, 'GPIO18',       'G18',  'pwm',       '3.3V', 3.3, gpioTip(12, 'GPIO18', 'PWM0')],
        [13, 'GPIO27',       'G27',  'digital',   '3.3V', 3.3, gpioTip(13, 'GPIO27', '')],
        [14, 'GND_3',        'GND',  'gnd',       '0V',   null, '물리 핀 #14 · 접지 (GND)'],
        [15, 'GPIO22',       'G22',  'digital',   '3.3V', 3.3, gpioTip(15, 'GPIO22', '')],
        [16, 'GPIO23',       'G23',  'digital',   '3.3V', 3.3, gpioTip(16, 'GPIO23', '')],
        [17, '3V3_2',        '3.3V', 'power_3v3', '3.3V', 3.3, TIP_3V3],
        [18, 'GPIO24',       'G24',  'digital',   '3.3V', 3.3, gpioTip(18, 'GPIO24', '')],
        [19, 'GPIO10(MOSI)', 'MOSI', 'spi',       '3.3V', 3.3, gpioTip(19, 'GPIO10', 'MOSI / SPI0')],
        [20, 'GND_4',        'GND',  'gnd',       '0V',   null, '물리 핀 #20 · 접지 (GND)'],
        [21, 'GPIO9(MISO)',  'MISO', 'spi',       '3.3V', 3.3, gpioTip(21, 'GPIO9',  'MISO / SPI0')],
        [22, 'GPIO25(RST)',  'G25',  'digital',   '3.3V', 3.3, gpioTip(22, 'GPIO25', 'RST')],
        [23, 'GPIO11(SCLK)', 'SCLK', 'spi',       '3.3V', 3.3, gpioTip(23, 'GPIO11', 'SCLK / SPI0')],
        [24, 'GPIO8(CE0)',   'CE0',  'spi',       '3.3V', 3.3, gpioTip(24, 'GPIO8',  'CE0 / SPI0')],
        [25, 'GND_5',        'GND',  'gnd',       '0V',   null, '물리 핀 #25 · 접지 (GND)'],
        [26, 'GPIO7',        'CE1',  'spi',       '3.3V', 3.3, gpioTip(26, 'GPIO7',  'CE1 / SPI0')],
        [27, 'GPIO0',        'ID_SD','i2c_sda',   '3.3V', 3.3, '물리 핀 #27 / BCM GPIO0 (ID_SD) — HAT ID EEPROM 예약 핀 — 일반 센서 연결 비권장 (3.3V 로직 전용)'],
        [28, 'GPIO1',        'ID_SC','i2c_scl',   '3.3V', 3.3, '물리 핀 #28 / BCM GPIO1 (ID_SC) — HAT ID EEPROM 예약 핀 — 일반 센서 연결 비권장 (3.3V 로직 전용)'],
        [29, 'GPIO5',        'G5',   'digital',   '3.3V', 3.3, gpioTip(29, 'GPIO5',  '')],
        [30, 'GND_6',        'GND',  'gnd',       '0V',   null, '물리 핀 #30 · 접지 (GND)'],
        [31, 'GPIO6',        'G6',   'digital',   '3.3V', 3.3, gpioTip(31, 'GPIO6',  '')],
        [32, 'GPIO12',       'G12',  'pwm',       '3.3V', 3.3, gpioTip(32, 'GPIO12', 'PWM0')],
        [33, 'GPIO13',       'G13',  'pwm',       '3.3V', 3.3, gpioTip(33, 'GPIO13', 'PWM1')],
        [34, 'GND_7',        'GND',  'gnd',       '0V',   null, '물리 핀 #34 · 접지 (GND)'],
        [35, 'GPIO19',       'G19',  'pwm',       '3.3V', 3.3, gpioTip(35, 'GPIO19', 'PWM1')],
        [36, 'GPIO16',       'G16',  'digital',   '3.3V', 3.3, gpioTip(36, 'GPIO16', '')],
        [37, 'GPIO26',       'G26',  'digital',   '3.3V', 3.3, gpioTip(37, 'GPIO26', '')],
        [38, 'GPIO20',       'G20',  'digital',   '3.3V', 3.3, gpioTip(38, 'GPIO20', '')],
        [39, 'GND_8',        'GND',  'gnd',       '0V',   null, '물리 핀 #39 · 접지 (GND)'],
        [40, 'GPIO21',       'G21',  'digital',   '3.3V', 3.3, gpioTip(40, 'GPIO21', '')]
      ];

      var gpioX0 = 34.14;
      var gpioY0 = 10.76;
      var gpioW  = f(20 * PITCH); // 172.72
      var gpioH  = f(2 * PITCH);  // 17.27
      var yEven  = f(gpioY0 + PITCH * 0.5); // 15.08 (outer board edge: 2, 4, ..., 40)
      var yOdd   = f(gpioY0 + PITCH * 1.5); // 23.71 (inner side: 1, 3, ..., 39)

      var pins = [];
      var gpioSvg = '<rect x="' + gpioX0 + '" y="' + gpioY0 + '" width="' + gpioW + '" height="' + gpioH + '" rx="1.2" fill="#1b1f24" stroke="#0d1014" stroke-width="0.8"/>';
      for (var gx = 1; gx < 20; gx++) {
        var lx = f(gpioX0 + gx * PITCH);
        gpioSvg += '<line x1="' + lx + '" y1="' + f(gpioY0 + 0.6) + '" x2="' + lx + '" y2="' + f(gpioY0 + gpioH - 0.6) + '" stroke="#0d1014" stroke-width="0.5"/>';
      }
      gpioSvg += '<line x1="' + f(gpioX0 + 0.6) + '" y1="' + f(gpioY0 + PITCH) + '" x2="' + f(gpioX0 + gpioW - 0.6) + '" y2="' + f(gpioY0 + PITCH) + '" stroke="#0d1014" stroke-width="0.5"/>';

      gpioSpecs.forEach(function (sp) {
        var phys = sp[0];
        var isEven = (phys % 2 === 0);
        var col = Math.floor((phys - 1) / 2);
        var px = f(gpioX0 + (col + 0.5) * PITCH);
        var py = isEven ? yEven : yOdd;

        // Emphasize Pin 1 (#1 3.3V, bottom-left) with bright gold square pad rim
        if (phys === 1) {
          gpioSvg += '<rect x="' + f(px - 3.35) + '" y="' + f(py - 3.35) + '" width="6.7" height="6.7" rx="0.6" fill="none" stroke="#f1c40f" stroke-width="0.9"/>';
        }
        gpioSvg +=
          '<rect x="' + f(px - 2.15) + '" y="' + f(py - 2.15) + '" width="4.3" height="4.3" rx="0.35" fill="#d4af37" stroke="#6c5412" stroke-width="0.45"/>' +
          '<rect x="' + f(px - 1.25) + '" y="' + f(py - 1.25) + '" width="2.5" height="2.5" rx="0.2" fill="#ffe899"/>' +
          '<rect x="' + f(px - 1.05) + '" y="' + f(py - 1.05) + '" width="1.05" height="1.05" fill="#ffffff" opacity="0.9"/>';

        var pinObj = {
          id: sp[1],
          label: sp[2] + ' (#' + phys + ')',
          x: px,
          y: py,
          role: sp[3],
          voltage: sp[4],
          protocol: sp[6],
          side: 'top',
          pinStyle: 'male_pin'
        };
        if (sp[5] !== null) pinObj.maxV = sp[5];
        pins.push(pinObj);
      });

      // Legacy optional connectors preserved for starter circuit & OV5647 compatibility
      pins.push({
        id: 'CSI', label: 'CSI CAMERA', x: 165.0, y: 149.0,
        role: 'csi', voltage: '3.3V', maxV: 3.3,
        protocol: 'CSI CAMERA (15핀 MIPI CSI — OV5647 리본 연결용)',
        side: 'bottom', pinStyle: 'male_pin', optional: true
      });
      pins.push({
        id: 'USB_SER', label: 'USB 3.0', x: 292.0, y: 105.0,
        role: 'uart_rx', voltage: '5V USB',
        protocol: 'USB 3.0 호스트 / USB Serial ↔ Arduino',
        side: 'right', pinStyle: 'male_pin', optional: true
      });

      // PoE 2x2 male header
      var poeX0 = 208.5, poeY0 = 28.5, poeP = 7.8;
      var poeSvg = '<rect x="' + poeX0 + '" y="' + poeY0 + '" width="' + f(poeP * 2) + '" height="' + f(poeP * 2) + '" rx="0.9" fill="#1b1f24" stroke="#0d1014" stroke-width="0.7"/>';
      for (var pr = 0; pr < 2; pr++) {
        for (var pc = 0; pc < 2; pc++) {
          var ppx = f(poeX0 + (pc + 0.5) * poeP);
          var ppy = f(poeY0 + (pr + 0.5) * poeP);
          poeSvg +=
            '<rect x="' + f(ppx - 1.95) + '" y="' + f(ppy - 1.95) + '" width="3.9" height="3.9" rx="0.3" fill="#d4af37" stroke="#6c5412" stroke-width="0.4"/>' +
            '<rect x="' + f(ppx - 1.0) + '" y="' + f(ppy - 1.0) + '" width="2.0" height="2.0" fill="#fff3bf"/>';
        }
      }

      var rpiSvgCache =
        /* Protruding blue MicroSD card hint on left edge */
        '<rect x="2.5" y="83.0" width="9.0" height="32.0" rx="1.6" fill="#228be6" stroke="#1864ab" stroke-width="0.8"/>' +
        '<rect x="4.0" y="85.5" width="4.5" height="27.0" rx="0.6" fill="#74c0fc" opacity="0.45"/>' +
        /* Main rounded emerald-green PCB (85 × 56 mm, rx = 3 mm) */
        '<rect x="' + OX + '" y="' + OY + '" width="' + BW + '" height="' + BH + '" rx="10.2" fill="#267339" stroke="#154722" stroke-width="1.8"/>' +
        /* Subtle copper PCB traces */
        '<g fill="none" stroke="#318C47" stroke-width="1.2" opacity="0.65" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M36 44 H88 M140 62 H185 M140 86 H184 M36 138 H155"/>' +
          '<path d="M84 30 V54 L94 64 M114 30 V54 M156 30 V58"/>' +
          '<path d="M74 104 H89 V140 H102 V180"/>' +
          '<path d="M126 104 V140 L138 152 V180"/>' +
          '<path d="M177 74 H215 L224 83 H236"/>' +
          '<path d="M210 112 H226 L234 120 H236"/>' +
          '<path d="M58 150 H78 L86 158 V180"/>' +
        '</g>' +
        /* 4 Gold-rimmed M2.5 mounting holes (58 × 49 mm spacing) */
        '<circle cx="21.90" cy="17.90" r="6.2" fill="#D4AF37" stroke="#9a7b1c" stroke-width="0.8"/><circle cx="21.90" cy="17.90" r="3.8" fill="#f8fafc"/>' +
        '<circle cx="219.10" cy="17.90" r="6.2" fill="#D4AF37" stroke="#9a7b1c" stroke-width="0.8"/><circle cx="219.10" cy="17.90" r="3.8" fill="#f8fafc"/>' +
        '<circle cx="21.90" cy="184.50" r="6.2" fill="#D4AF37" stroke="#9a7b1c" stroke-width="0.8"/><circle cx="21.90" cy="184.50" r="3.8" fill="#f8fafc"/>' +
        '<circle cx="219.10" cy="184.50" r="6.2" fill="#D4AF37" stroke="#9a7b1c" stroke-width="0.8"/><circle cx="219.10" cy="184.50" r="3.8" fill="#f8fafc"/>' +
        /* Top 40-pin GPIO (J8) + Pin-1 triangle marker + PoE 2x2 */
        '<polygon points="30.0,23.72 32.8,22.0 32.8,25.44" fill="#f8fafc"/>' +
        gpioSvg +
        poeSvg +
        /* Top silkscreen below GPIO */
        '<rect x="103.5" y="30.5" width="23.0" height="8.0" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.65"/>' +
        '<text x="115.0" y="34.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">GPIO</text>' +
        '<text x="164.0" y="34.0" text-anchor="middle" dominant-baseline="central" font-size="5.0" font-weight="700" font-family="sans-serif" fill="#f8fafc">Raspberry Pi 4 Model B</text>' +
        '<text x="164.0" y="41.2" text-anchor="middle" dominant-baseline="central" font-size="3.5" font-weight="600" font-family="sans-serif" fill="#e2f3e7">© Raspberry Pi 2018</text>' +
        '<text x="216.3" y="48.8" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">PoE</text>' +
        /* Left DISPLAY 15-pin MIPI DSI connector + vertical label */
        '<rect x="15.5" y="70.0" width="15.0" height="56.0" rx="1.0" fill="#1c2026" stroke="#0d1014" stroke-width="0.8"/>' +
        '<rect x="15.5" y="72.0" width="6.2" height="52.0" rx="0.6" fill="#f1f5f9" stroke="#adb5bd" stroke-width="0.5"/>' +
        '<text x="36.5" y="98.0" transform="rotate(-90 36.5 98.0)" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">DISPLAY</text>' +
        /* Left-bottom SMD status LEDs (PWR red, ACT green) */
        '<text x="17.5" y="159.1" text-anchor="middle" dominant-baseline="central" font-size="3.3" font-weight="700" font-family="sans-serif" fill="#f8fafc">PWR</text>' +
        '<rect x="24.5" y="157.0" width="7.0" height="4.2" rx="0.5" fill="#ff4d4f" stroke="#ffa8a8" stroke-width="0.45"/>' +
        '<text x="17.5" y="169.1" text-anchor="middle" dominant-baseline="central" font-size="3.3" font-weight="700" font-family="sans-serif" fill="#f8fafc">ACT</text>' +
        '<rect x="24.5" y="167.0" width="7.0" height="4.2" rx="0.5" fill="#40c057" stroke="#b2f2bb" stroke-width="0.45"/>' +
        /* Wireless RF matte silver shield can (no logo) */
        '<rect x="42.0" y="36.5" width="36.5" height="37.0" rx="2.0" fill="#d5dce3" stroke="#7d8894" stroke-width="1.0"/>' +
        '<rect x="44.2" y="38.7" width="32.1" height="32.6" rx="1.0" fill="#e2e8ee" stroke="#94a3b8" stroke-width="0.5"/>' +
        /* White Raspberry Pi line-art logo */
        '<g fill="none" stroke="#f8fafc" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M64 87 C61 81 55 81 56 85 C57 88 61 88 64 87 Z"/>' +
          '<path d="M64 87 C67 81 73 81 72 85 C71 88 67 88 64 87 Z"/>' +
          '<ellipse cx="64" cy="99.5" rx="9.2" ry="10.2"/>' +
          '<circle cx="60.5" cy="94.5" r="2.6"/>' +
          '<circle cx="67.5" cy="94.5" r="2.6"/>' +
          '<circle cx="64" cy="99.2" r="2.7"/>' +
          '<circle cx="58.6" cy="100.6" r="2.4"/>' +
          '<circle cx="69.4" cy="100.6" r="2.4"/>' +
          '<circle cx="64" cy="105.0" r="2.6"/>' +
        '</g>' +
        /* RUN / GLOBAL_EN 3-pin pad box (J2) */
        '<rect x="42.0" y="114.5" width="8.0" height="22.0" rx="0.8" fill="none" stroke="#f8fafc" stroke-width="0.6"/>' +
        '<circle cx="46.0" cy="119.0" r="2.2" fill="#d4af37" stroke="#f8fafc" stroke-width="0.35"/><circle cx="46.0" cy="119.0" r="0.9" fill="#184a26"/>' +
        '<circle cx="46.0" cy="125.5" r="2.2" fill="#d4af37" stroke="#f8fafc" stroke-width="0.35"/><circle cx="46.0" cy="125.5" r="0.9" fill="#184a26"/>' +
        '<circle cx="46.0" cy="132.0" r="2.2" fill="#d4af37" stroke="#f8fafc" stroke-width="0.35"/><circle cx="46.0" cy="132.0" r="0.9" fill="#184a26"/>' +
        '<text x="52.5" y="119.5" text-anchor="start" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">RUN</text>' +
        '<text x="52.5" y="131.5" text-anchor="start" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">GLOBAL_EN</text>' +
        /* Main SoC (Broadcom BCM2711) silver metal heatspreader */
        '<rect x="89.0" y="54.0" width="50.0" height="50.0" rx="2.0" fill="#2d343e" stroke="#16191e" stroke-width="0.9"/>' +
        '<rect x="92.0" y="57.0" width="44.0" height="44.0" rx="3.0" fill="#cfd6dd" stroke="#7d8894" stroke-width="0.9"/>' +
        '<rect x="94.5" y="59.5" width="39.0" height="39.0" rx="2.0" fill="#dce2e8" stroke="#adb5bd" stroke-width="0.45"/>' +
        '<text x="114.0" y="75.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#5c6670" opacity="0.8">BROADCOM</text>' +
        '<text x="114.0" y="83.5" text-anchor="middle" dominant-baseline="central" font-size="5.2" font-weight="800" font-family="monospace" fill="#495057" opacity="0.85">BCM2711</text>' +
        /* LPDDR4 RAM chip */
        '<rect x="145.0" y="58.0" width="31.5" height="47.0" rx="1.6" fill="#1d2127" stroke="#343a40" stroke-width="0.8"/>' +
        '<circle cx="149.2" cy="62.2" r="1.1" fill="#6c757d"/>' +
        '<text x="160.75" y="81.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="monospace" fill="#6c757d" opacity="0.85">LPDDR4</text>' +
        /* Auxiliary QFN ICs: PMIC + 2R2 inductor, GbE PHY, VIA VL805 */
        '<rect x="40.5" y="141.0" width="17.5" height="17.5" rx="1.0" fill="#1d2127" stroke="#495057" stroke-width="0.7"/>' +
        '<rect x="61.0" y="142.5" width="12.5" height="12.5" rx="1.2" fill="#3a4048" stroke="#adb5bd" stroke-width="0.7"/>' +
        '<text x="67.25" y="148.75" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="700" font-family="monospace" fill="#ced4da">2R2</text>' +
        '<rect x="185.0" y="52.0" width="20.0" height="20.0" rx="1.0" fill="#1d2127" stroke="#495057" stroke-width="0.7"/>' +
        '<rect x="184.0" y="92.0" width="26.0" height="26.0" rx="1.2" fill="#1d2127" stroke="#495057" stroke-width="0.75"/>' +
        '<text x="197.0" y="105.0" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="sans-serif" fill="#868e96" opacity="0.85">VIA</text>' +
        /* Center-bottom silkscreen marks */
        '<text x="116.0" y="118.5" text-anchor="middle" dominant-baseline="central" font-size="5.0" font-weight="800" font-family="sans-serif" fill="#f8fafc" letter-spacing="0.4">HDMI</text>' +
        '<text x="101.0" y="131.5" text-anchor="middle" dominant-baseline="central" font-size="5.4" font-weight="800" font-family="sans-serif" fill="#f8fafc">FC</text>' +
        '<text x="131.0" y="131.5" text-anchor="middle" dominant-baseline="central" font-size="5.4" font-weight="800" font-family="sans-serif" fill="#f8fafc">CE</text>' +
        '<text x="116.0" y="144.0" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="600" font-family="sans-serif" fill="#e9f5ec">Made in the UK</text>' +
        /* Bottom edge ports: USB-C, micro-HDMI 0, micro-HDMI 1, CSI CAMERA, 3.5mm A/V */
        '<text x="51.0" y="170.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">POWER IN</text>' +
        '<rect x="36.0" y="176.5" width="30.0" height="24.0" rx="2.0" fill="#d5dce3" stroke="#64748b" stroke-width="1.0"/>' +
        '<rect x="38.5" y="195.8" width="25.0" height="3.2" fill="#94a3b8" opacity="0.7"/>' +
        '<text x="96.75" y="174.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">HDMI0</text>' +
        '<rect x="85.0" y="180.0" width="23.5" height="20.5" rx="1.6" fill="#d5dce3" stroke="#64748b" stroke-width="0.9"/>' +
        '<text x="139.75" y="174.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">HDMI1</text>' +
        '<rect x="128.0" y="180.0" width="23.5" height="20.5" rx="1.6" fill="#d5dce3" stroke="#64748b" stroke-width="0.9"/>' +
        /* Vertical CAMERA 15-pin MIPI CSI connector */
        '<text x="165.0" y="115.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">CAMERA</text>' +
        '<rect x="157.5" y="122.0" width="15.0" height="54.0" rx="1.0" fill="#1c2026" stroke="#0d1014" stroke-width="0.8"/>' +
        '<rect x="166.3" y="124.0" width="6.2" height="50.0" rx="0.6" fill="#f1f5f9" stroke="#adb5bd" stroke-width="0.5"/>' +
        /* 3.5mm A/V jack */
        '<text x="192.5" y="154.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">A/V</text>' +
        '<rect x="181.5" y="160.5" width="22.0" height="35.9" rx="1.2" fill="#1d2127" stroke="#0d1014" stroke-width="0.9"/>' +
        '<rect x="186.0" y="196.4" width="13.0" height="8.1" rx="2.0" fill="#2b303a" stroke="#0d1014" stroke-width="0.8"/>' +
        /* Right edge metal port blocks: GbE RJ45, Dual USB 3.0, Dual USB 2.0 */
        '<rect x="227.5" y="15.5" width="80.0" height="55.5" rx="2.0" fill="#cfd6dd" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="230.0" y="18.0" width="75.0" height="50.5" rx="1.2" fill="#dde3ea" stroke="#94a3b8" stroke-width="0.5"/>' +
        '<text x="267.5" y="39.0" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="700" font-family="sans-serif" fill="#64748b" opacity="0.8">Trxcom</text>' +
        '<text x="267.5" y="47.0" text-anchor="middle" dominant-baseline="central" font-size="4.1" font-weight="600" font-family="monospace" fill="#64748b" opacity="0.75">TRJG0926HENL</text>' +
        '<rect x="299.0" y="19.0" width="5.5" height="6.0" rx="0.6" fill="#40c057" opacity="0.85"/>' +
        '<rect x="299.0" y="61.5" width="5.5" height="6.0" rx="0.6" fill="#fab005" opacity="0.85"/>' +
        /* Dual USB 3.0 stack with blue accent strip */
        '<text x="222.5" y="105.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#f8fafc">USB3</text>' +
        '<rect x="235.5" y="82.0" width="72.0" height="46.0" rx="2.0" fill="#cfd6dd" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="238.0" y="84.5" width="65.0" height="41.0" rx="1.2" fill="#dde3ea" stroke="#94a3b8" stroke-width="0.5"/>' +
        '<rect x="301.8" y="84.0" width="4.5" height="42.0" rx="0.8" fill="#1971c2"/>' +
        /* Dual USB 2.0 stack with black accent strip */
        '<rect x="235.5" y="139.0" width="72.0" height="46.0" rx="2.0" fill="#cfd6dd" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="238.0" y="141.5" width="65.0" height="41.0" rx="1.2" fill="#dde3ea" stroke="#94a3b8" stroke-width="0.5"/>' +
        '<text x="268.0" y="162.0" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="700" font-family="sans-serif" fill="#64748b" opacity="0.75">EDAC</text>' +
        '<rect x="301.8" y="141.0" width="4.5" height="42.0" rx="0.8" fill="#212529"/>';

      var infoRegions = [
        { id: 'usbc_power',    label: 'POWER IN (USB-C)',    x: 36.0,  y: 176.5, w: 30.0, h: 24.0, tooltip: 'USB-C 5V 3A 전원 입력 (참고 포트 · 배선 검사 제외)' },
        { id: 'hdmi0',         label: 'HDMI0',               x: 85.0,  y: 180.0, w: 23.5, h: 20.5, tooltip: 'micro-HDMI 0 디스플레이 출력 (최대 4K60, 참고 포트 · 배선 검사 제외)' },
        { id: 'hdmi1',         label: 'HDMI1',               x: 128.0, y: 180.0, w: 23.5, h: 20.5, tooltip: 'micro-HDMI 1 디스플레이 출력 (최대 4K, 참고 포트 · 배선 검사 제외)' },
        { id: 'av_jack',       label: '3.5mm A/V 잭',        x: 181.5, y: 160.5, w: 22.0, h: 44.0, tooltip: '3.5mm 스테레오 오디오·컴포지트 비디오 출력 (참고 포트 · 배선 검사 제외)' },
        { id: 'display_dsi',   label: 'DISPLAY (DSI)',       x: 15.5,  y: 70.0,  w: 15.0, h: 56.0, tooltip: '15핀 MIPI DSI 디스플레이 리본 커넥터 (참고 포트 · 배선 검사 제외)' },
        { id: 'poe_hdr',       label: 'PoE (2×2)',           x: 208.5, y: 28.5,  w: 15.6, h: 15.6, tooltip: 'Power over Ethernet HAT 전용 4핀 헤더 (참고 포트 · 배선 검사 제외)' },
        { id: 'ethernet_rj45', label: 'Gigabit Ethernet',    x: 227.5, y: 15.5,  w: 80.0, h: 55.5, tooltip: '기가비트 유선 이더넷 RJ45 포트 (참고 포트 · 배선 검사 제외)' },
        { id: 'usb2_port',     label: 'Dual USB 2.0',        x: 235.5, y: 139.0, w: 72.0, h: 46.0, tooltip: 'USB 2.0 호스트 포트 2개 (참고 포트 · 배선 검사 제외)' },
        { id: 'microsd_slot',  label: 'MicroSD 슬롯 (하단)', x: 2.5,   y: 83.0,  w: 9.0,  h: 32.0, tooltip: '기판 뒷면 OS MicroSD 카드 슬롯 (참고 · 배선 검사 제외)' }
      ];

      return {
        kind: 'rpi4',
        name: 'Raspberry Pi 4 Model B (4GB)',
        shortName: 'RPi 4',
        category: 'control',
        badge: 'GPIO 3.3V · 40핀',
        w: 312,
        h: 210,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return rpiSvgCache; }
      };
    })(),
    pc_laptop: (function () {
      var pins = [
        {
          id: 'USB_SER', label: 'USB-A (COM)', x: 244.0, y: 158.0,
          role: 'uart_rx', voltage: '5V USB', side: 'right', pinStyle: 'male_pin', optional: true,
          protocol: '노트북 USB-A 포트 — USB A-B 케이블로 아두이노 우노 연결 (5V 전원 공급 + 9600 bps 시리얼 모니터 / Web Serial)'
        }
      ];
      var laptopSvgCache =
        '<defs>' +
          '<linearGradient id="pc-alu-grad" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#e5e9f0"/>' +
            '<stop offset="55%" stop-color="#cfd6e0"/>' +
            '<stop offset="100%" stop-color="#adb7c4"/>' +
          '</linearGradient>' +
          '<linearGradient id="pc-scr-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#0b1f33"/>' +
            '<stop offset="100%" stop-color="#123047"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* Outer display lid bezel */
        '<rect x="24" y="12" width="194" height="118" rx="9" fill="#1e242b" stroke="#0d1117" stroke-width="1.6"/>' +
        /* Screen viewport */
        '<rect x="33" y="21" width="176" height="98" rx="4" fill="url(#pc-scr-grad)" stroke="#334155" stroke-width="0.8"/>' +
        /* Webcam dot */
        '<circle cx="121" cy="16.5" r="1.6" fill="#475569"/>' +
        /* Screen content: cleanroom pressure monitor preview */
        '<rect x="42" y="29" width="158" height="14" rx="3" fill="#0f2940" stroke="#1e4976" stroke-width="0.6"/>' +
        '<circle cx="49" cy="36" r="2.6" fill="#20c997"/>' +
        '<text x="56" y="36.2" dominant-baseline="central" font-size="6.4" font-weight="700" font-family="sans-serif" fill="#cbd5e1">SDP810 · 양압 모니터</text>' +
        '<text x="193" y="36.2" text-anchor="end" dominant-baseline="central" font-size="5.6" font-weight="600" font-family="monospace" fill="#74c0fc">9600 bps</text>' +
        /* Big pressure readout */
        '<text x="121" y="62" text-anchor="middle" dominant-baseline="central" font-size="16" font-weight="800" font-family="monospace" fill="#63e6be">+12.4 Pa</text>' +
        /* Mini gauge bar */
        '<rect x="48" y="79" width="146" height="8" rx="4" fill="#1e293b" stroke="#334155" stroke-width="0.6"/>' +
        '<rect x="150" y="79" width="15" height="8" fill="#20c997" opacity="0.5"/>' +
        '<line x1="121" y1="77" x2="121" y2="89" stroke="#94a3b8" stroke-width="1"/>' +
        '<circle cx="157" cy="83" r="4.2" fill="#e6fcf5" stroke="#12b886" stroke-width="1.4"/>' +
        '<text x="48" y="96" font-size="5.0" font-weight="600" font-family="monospace" fill="#64748b">-25</text>' +
        '<text x="121" y="96" text-anchor="middle" font-size="5.0" font-weight="600" font-family="monospace" fill="#94a3b8">0</text>' +
        '<text x="157" y="96" text-anchor="middle" font-size="4.8" font-weight="700" font-family="sans-serif" fill="#63e6be">목표</text>' +
        '<text x="194" y="96" text-anchor="end" font-size="5.0" font-weight="600" font-family="monospace" fill="#64748b">+25</text>' +
        '<text x="121" y="109" text-anchor="middle" dominant-baseline="central" font-size="5.4" font-weight="600" font-family="monospace" fill="#94a3b8">Web Serial · COM</text>' +
        /* Aluminum hinge bar */
        '<rect x="46" y="129" width="150" height="5" rx="1.5" fill="#475569"/>' +
        /* Aluminum laptop base deck */
        '<path d="M22,134 H220 L236,184 Q237,189 231,189 H11 Q5,189 6,184 Z" fill="url(#pc-alu-grad)" stroke="#64748b" stroke-width="1.3" stroke-linejoin="round"/>' +
        /* Subtle keyboard recess */
        '<path d="M36,140 H206 L212,163 H30 Z" fill="#2c333d" stroke="#1e242b" stroke-width="0.8"/>' +
        /* Keyboard row strips */
        '<line x1="39" y1="145.5" x2="203" y2="145.5" stroke="#4b5563" stroke-width="2.2" stroke-dasharray="8 2.2"/>' +
        '<line x1="37" y1="151.0" x2="205" y2="151.0" stroke="#4b5563" stroke-width="2.2" stroke-dasharray="8 2.2"/>' +
        '<line x1="35" y1="156.5" x2="207" y2="156.5" stroke="#4b5563" stroke-width="2.2" stroke-dasharray="10 2.5"/>' +
        /* Trackpad */
        '<rect x="92" y="168" width="58" height="15" rx="3" fill="#c2cad6" stroke="#8592a6" stroke-width="0.8"/>' +
        /* Right-side protruding USB-A 3.0 port */
        '<rect x="228" y="146" width="22" height="24" rx="2.5" fill="#dce3ea" stroke="#475569" stroke-width="1.0"/>' +
        '<rect x="242" y="149" width="5" height="18" rx="0.8" fill="#1971c2"/>' +
        '<text x="235" y="158" transform="rotate(-90 235 158)" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#1e293b">USB-A</text>';

      var infoRegions = [
        {
          id: 'pc_screen',
          label: '내 노트북 (Web Serial / Arduino IDE)',
          x: 24, y: 12, w: 194, h: 118,
          tooltip: '우노에 Sdp810UnoTest.ino 업로드 후, 상단 [🔌 아두이노 연결] → [📟 시리얼]에서 실시간 차압(Pa)을 확인합니다. (집에서는 같은 USB 케이블을 라즈베리파이 4에 그대로 연결)'
        }
      ];

      return {
        kind: 'pc_laptop',
        name: '내 노트북 (PC · USB 시리얼)',
        shortName: '내 노트북',
        category: 'control',
        badge: 'USB 5V · 9600bps',
        w: 256,
        h: 196,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return laptopSvgCache; }
      };
    })(),
    mosfet_hw532: (function () {
      var pins = [
        { id:'PWM',    label:'PWM (TRIG)', x:14,  y:29, role:'pwm',       voltage:'3.3~5V', side:'left',  pinStyle:'male_pin', protocol:'아두이노 디지털/PWM 핀 연결 (3.3V~20V 입력, 최대 20kHz PWM)' },
        { id:'GND_IN', label:'GND_IN',     x:14,  y:49, role:'gnd',       voltage:'0V',     side:'left',  pinStyle:'male_pin', protocol:'아두이노 신호 공통 GND' },
        { id:'VIN+',   label:'VIN+',       x:134, y:18, role:'power_12v', voltage:'5~36V',  side:'right', pinStyle:'male_pin', protocol:'DC 5V~36V 외부 전원 입력 (12V 펠티어/팬 구동 시 12V 어댑터 연결)' },
        { id:'VIN-',   label:'GND',        x:134, y:34, role:'gnd',       voltage:'0V',     side:'right', pinStyle:'male_pin', protocol:'외부 전원 GND' },
        { id:'VOUT+',  label:'OUT+',       x:134, y:52, role:'load_out',  voltage:'5~36V',  side:'right', pinStyle:'male_pin', protocol:'부하(+) 출력 (VIN+와 내부 직결)' },
        { id:'VOUT-',  label:'OUT-',       x:134, y:68, role:'gnd',       voltage:'0V',     side:'right', pinStyle:'male_pin', protocol:'부하(-) 스위칭 출력 (Low-side MOSFET 제어, 최대 15A 연속)' }
      ];
      function renderScrewTerm(x, y, lblTop, lblBot) {
        return '<rect x="' + x + '" y="' + y + '" width="22" height="32" rx="1.6" fill="#1F82D6" stroke="#0F4F8A" stroke-width="1"/>' +
          '<rect x="' + (x + 17) + '" y="' + (y + 3) + '" width="5" height="9.5" rx="0.6" fill="#0d2542" opacity="0.85"/>' +
          '<rect x="' + (x + 17) + '" y="' + (y + 19.5) + '" width="5" height="9.5" rx="0.6" fill="#0d2542" opacity="0.85"/>' +
          '<circle cx="' + (x + 9.5) + '" cy="' + (y + 8) + '" r="5.2" fill="#d8e0e8" stroke="#64748b" stroke-width="0.6"/>' +
          '<path d="M' + (x + 6.3) + ',' + (y + 8) + ' H' + (x + 12.7) + ' M' + (x + 9.5) + ',' + (y + 4.8) + ' V' + (y + 11.2) + '" stroke="#475569" stroke-width="1.05" stroke-linecap="round"/>' +
          '<circle cx="' + (x + 9.5) + '" cy="' + (y + 24) + '" r="5.2" fill="#d8e0e8" stroke="#64748b" stroke-width="0.6"/>' +
          '<path d="M' + (x + 6.3) + ',' + (y + 24) + ' H' + (x + 12.7) + ' M' + (x + 9.5) + ',' + (y + 20.8) + ' V' + (y + 27.2) + '" stroke="#475569" stroke-width="1.05" stroke-linecap="round"/>' +
          '<line x1="' + (x + 0.6) + '" y1="' + (y + 16) + '" x2="' + (x + 21.4) + '" y2="' + (y + 16) + '" stroke="#0F4F8A" stroke-width="0.7"/>' +
          '<text x="' + (x - 2.5) + '" y="' + (y + 8) + '" text-anchor="end" dominant-baseline="central" font-size="3.9" font-weight="800" fill="#fde68a">' + lblTop + '</text>' +
          '<text x="' + (x - 2.5) + '" y="' + (y + 24) + '" text-anchor="end" dominant-baseline="central" font-size="3.9" font-weight="800" fill="#f8fafc">' + lblBot + '</text>';
      }
      function renderDpak(x, y) {
        return '<rect x="' + (x + 4) + '" y="' + (y - 5.5) + '" width="15" height="6" rx="0.6" fill="#d8e0e8" stroke="#64748b" stroke-width="0.5"/>' +
          '<rect x="' + x + '" y="' + y + '" width="23" height="20" rx="1.2" fill="#181c22" stroke="#3c434d" stroke-width="0.65"/>' +
          '<rect x="' + (x + 2.5) + '" y="' + (y + 20) + '" width="3.5" height="6.5" fill="#d8e0e8"/>' +
          '<rect x="' + (x + 9.75) + '" y="' + (y + 20) + '" width="3.5" height="4.2" fill="#94a3b8"/>' +
          '<rect x="' + (x + 17) + '" y="' + (y + 20) + '" width="3.5" height="6.5" fill="#d8e0e8"/>' +
          '<text x="' + (x + 11.5) + '" y="' + (y + 8.5) + '" text-anchor="middle" font-size="3.2" font-weight="700" fill="#94a3b8">AOD</text>' +
          '<text x="' + (x + 11.5) + '" y="' + (y + 13.5) + '" text-anchor="middle" font-size="3.4" font-weight="700" fill="#cbd5e1">4184A</text>';
      }
      var svgCache =
        '<defs><linearGradient id="hw532-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#174596"/><stop offset="100%" stop-color="#0D2B61"/></linearGradient></defs>' +
        '<rect x="12" y="6" width="124" height="72" rx="6" fill="url(#hw532-pcb)" stroke="#082452" stroke-width="1.6"/>' +
        '<g stroke="#1F56B3" stroke-width="1.1" fill="none" opacity="0.6"><path d="M22,29 H44 M22,49 H44 M78,34 H114 M78,52 H114"/></g>' +
        // 4 corner mounting holes
        '<circle cx="19" cy="13" r="3.6" fill="#cbd5e1"/><circle cx="19" cy="13" r="2.1" fill="#fff"/>' +
        '<circle cx="19" cy="71" r="3.6" fill="#cbd5e1"/><circle cx="19" cy="71" r="2.1" fill="#fff"/>' +
        '<circle cx="109" cy="13" r="3.6" fill="#cbd5e1"/><circle cx="109" cy="13" r="2.1" fill="#fff"/>' +
        '<circle cx="109" cy="71" r="3.6" fill="#cbd5e1"/><circle cx="109" cy="71" r="2.1" fill="#fff"/>' +
        // Left 2-pin input male header
        '<rect x="12" y="21.5" width="8.5" height="34" rx="0.9" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.6"/>' +
        '<rect x="5" y="27.2" width="9" height="3.6" rx="0.5" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="5" y="47.2" width="9" height="3.6" rx="0.5" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<text x="23" y="29" dominant-baseline="central" font-size="3.9" font-weight="800" fill="#fde68a">TRIG</text>' +
        '<text x="23" y="49" dominant-baseline="central" font-size="3.9" font-weight="800" fill="#f8fafc">GND</text>' +
        // Optocoupler PC817 + LEDs + resistor
        '<rect x="36" y="28" width="12" height="17" rx="0.8" fill="#181c22" stroke="#495057" stroke-width="0.5"/>' +
        '<circle cx="38.5" cy="30.5" r="0.9" fill="#94a3b8"/>' +
        '<text x="42" y="38.5" text-anchor="middle" font-size="2.6" font-weight="700" fill="#cbd5e1">817</text>' +
        '<rect x="27" y="57" width="8.5" height="4.8" rx="0.6" fill="#f8fafc" stroke="#64748b" stroke-width="0.4"/><rect x="29" y="58" width="4.5" height="2.8" fill="#ef4444"/>' +
        '<rect x="39" y="57" width="8.5" height="4.8" rx="0.6" fill="#f8fafc" stroke="#64748b" stroke-width="0.4"/><rect x="41" y="58" width="4.5" height="2.8" fill="#22c55e"/>' +
        '<rect x="29" y="64" width="9" height="4.2" rx="0.4" fill="#181c22" stroke="#94a3b8" stroke-width="0.35"/><text x="33.5" y="67.1" text-anchor="middle" font-size="2.5" font-weight="700" fill="#e2e8f0">102</text>' +
        // Dual TO-252 AOD4184A MOSFETs
        renderDpak(53, 27) + renderDpak(80, 27) +
        '<text x="78" y="66.5" text-anchor="middle" font-size="5.6" font-weight="800" fill="#ffffff">HW-532</text>' +
        '<text x="78" y="73.2" text-anchor="middle" font-size="3.9" font-weight="700" fill="#bfdbfe">DUAL MOSFET · 15A</text>' +
        // Right 2 blue screw terminal blocks
        renderScrewTerm(118, 10, 'VIN+', 'GND') +
        renderScrewTerm(118, 44, 'OUT+', 'OUT-');
      return {
        kind: 'mosfet_hw532', name: 'MOSFET HW-532', shortName: 'HW-532', category: 'control', badge: 'AOD4184 · 15A',
        w: 148, h: 84, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    hc06: (function () {
      var PITCH = 8.636; // 2.54 mm × 3.4 px/mm (matches all refined parts)
      var CY = 36.2;
      var pyOf = function (idx) { return +(CY + (idx - 1.5) * PITCH).toFixed(2); };
      var yEN = +(CY - 2.5 * PITCH).toFixed(2);    // 14.61 (unpopulated top)
      var ySTATE = +(CY + 2.5 * PITCH).toFixed(2); // 57.79 (unpopulated bottom)

      // Front view (antenna left, pins right), top → bottom: VCC · GND · TXD · RXD
      var pins = [
        {
          id: 'VCC', label: 'VCC', x: 152.5, y: pyOf(0),
          role: 'power_5v', voltage: '3.6~6V', side: 'right', pinStyle: 'male_pin',
          protocol: 'VCC: DC 3.6V ~ 6V 전원 입력 (일반적으로 5V 연결 — 내장 3.3V 레귤레이터 탑재, 3.3V 연결 시 동작 불안정 가능)'
        },
        {
          id: 'GND', label: 'GND', x: 152.5, y: pyOf(1),
          role: 'gnd', voltage: '0V', side: 'right', pinStyle: 'male_pin',
          protocol: 'GND: 0V 공통 접지'
        },
        {
          id: 'TXD', label: 'TXD', x: 152.5, y: pyOf(2),
          role: 'uart_tx', voltage: '3.3V', maxV: 3.3, side: 'right', pinStyle: 'male_pin',
          protocol: 'TXD: UART 송신 (3.3V 로직, 기본 9600 bps) → 아두이노 RX(SoftwareSerial RX) 또는 라즈베리파이 RX에 교차 연결'
        },
        {
          id: 'RXD', label: 'RXD', x: 152.5, y: pyOf(3),
          role: 'uart_rx', voltage: '3.3V', maxV: 3.3, side: 'right', pinStyle: 'male_pin',
          protocol: 'RXD: UART 수신 — 3.3V 로직 전용! 아두이노 5V TX 직결 시 모듈 수명 저하·손상 주의 (1kΩ/2kΩ 전압 분배 저항 또는 레벨 시프터 권장)'
        }
      ];

      // Castellated silver half-moon solder pads (13 top, 13 bottom, 8 right)
      var castSvg = '';
      for (var i = 0; i < 13; i++) {
        var cx = +(27.0 + i * 5.45).toFixed(2);
        castSvg +=
          '<circle cx="' + cx + '" cy="14.1" r="1.5" fill="#d8e0e8" stroke="#64748b" stroke-width="0.35"/>' +
          '<circle cx="' + cx + '" cy="58.3" r="1.5" fill="#d8e0e8" stroke="#64748b" stroke-width="0.35"/>';
      }
      for (var j = 0; j < 8; j++) {
        var cy = +(18.5 + j * 5.05).toFixed(2);
        castSvg += '<circle cx="97.8" cy="' + cy + '" r="1.45" fill="#d8e0e8" stroke="#64748b" stroke-width="0.35"/>';
      }

      // 4 protruding silver male pins + dark-navy right-side pill labels
      var pinNames = ['VCC', 'GND', 'TXD', 'RXD'];
      var rightPinsSvg = '';
      var labelPillsSvg = '';
      for (var k = 0; k < 4; k++) {
        var py = pyOf(k);
        rightPinsSvg +=
          '<rect x="131.8" y="' + (py - 1.3).toFixed(2) + '" width="25.5" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="132.5" y="' + (py - 0.55).toFixed(2) + '" width="24.0" height="1.1" fill="#f8fafc" opacity="0.88"/>';
        labelPillsSvg +=
          '<rect x="159.5" y="' + (py - 3.2).toFixed(2) + '" width="15.0" height="6.4" rx="1.4" fill="#0f2957" stroke="#6ea8fe" stroke-width="0.4"/>' +
          '<text x="167.0" y="' + py + '" text-anchor="middle" dominant-baseline="central" font-size="3.8" font-weight="800" font-family="sans-serif" fill="#f8fafc">' + pinNames[k] + '</text>';
      }

      var hc06SvgCache =
        '<defs>' +
          '<linearGradient id="hc06-sleeve-grad" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#e7f5ff" stop-opacity="0.30"/>' +
            '<stop offset="18%" stop-color="#ffffff" stop-opacity="0.08"/>' +
            '<stop offset="50%" stop-color="#dcf0ff" stop-opacity="0.14"/>' +
            '<stop offset="84%" stop-color="#ffffff" stop-opacity="0.06"/>' +
            '<stop offset="100%" stop-color="#d0ebff" stop-opacity="0.28"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 1. Blue ZS-040 carrier PCB (37 × 16 mm) */
        '<rect x="6.0" y="9.0" width="125.8" height="54.4" rx="1.8" fill="#103778" stroke="#09204A" stroke-width="1.5"/>' +
        /* Subtle carrier traces */
        '<g fill="none" stroke="#1E54AD" stroke-width="1.0" opacity="0.65">' +
          '<path d="M98 24 H116 M98 36 H118 M98 48 H116"/>' +
          '<path d="M118 23 H124 M118 32 H124 M118 41 H124 M118 49 H124"/>' +
        '</g>' +
        /* 2. Stacked emerald-green Bluetooth daughterboard (27 × 13 mm) */
        '<rect x="6.0" y="14.1" width="91.8" height="44.2" rx="1.0" fill="#1D6B42" stroke="#114228" stroke-width="1.0"/>' +
        /* Left 2.4 GHz silver meander PCB pattern antenna */
        '<path d="M9.0 52.5 V19.5 H12.4 V50.0 H15.8 V19.5 H19.2 V50.0 H22.6 V26.0" fill="none" stroke="#DCE3EC" stroke-width="1.85" stroke-linejoin="miter" stroke-linecap="square"/>' +
        /* Castellated silver solder pads (13 top, 13 bottom, 8 right) */
        castSvg +
        /* Main Bluetooth SoC: CSR BC417 */
        '<rect x="38.5" y="20.5" width="27.0" height="27.0" rx="1.2" fill="#1A1E24" stroke="#343a40" stroke-width="0.7"/>' +
        '<text x="52.0" y="31.2" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#9aa4ae">CSR</text>' +
        '<text x="52.0" y="37.8" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="700" font-family="monospace" fill="#9aa4ae">BC417</text>' +
        /* SPI Flash memory IC + tiny side leads */
        '<rect x="71.0" y="22.5" width="18.5" height="27.0" rx="1.0" fill="#16191F" stroke="#343a40" stroke-width="0.7"/>' +
        '<g fill="#cfd6de">' +
          '<rect x="69.5" y="25.5" width="1.5" height="2.2"/><rect x="69.5" y="31.5" width="1.5" height="2.2"/><rect x="69.5" y="37.5" width="1.5" height="2.2"/><rect x="69.5" y="43.5" width="1.5" height="2.2"/>' +
          '<rect x="89.5" y="25.5" width="1.5" height="2.2"/><rect x="89.5" y="31.5" width="1.5" height="2.2"/><rect x="89.5" y="37.5" width="1.5" height="2.2"/><rect x="89.5" y="43.5" width="1.5" height="2.2"/>' +
        '</g>' +
        /* 26 MHz silver metal crystal can + tiny SMD caps/resistors */
        '<rect x="27.5" y="44.5" width="8.2" height="10.5" rx="0.8" fill="#d5dce3" stroke="#64748b" stroke-width="0.5"/>' +
        '<rect x="28.5" y="25.0" width="4.6" height="2.8" fill="#c9a27b" stroke="#6b5239" stroke-width="0.3"/>' +
        '<rect x="28.5" y="30.5" width="4.6" height="2.8" fill="#1b1f24"/>' +
        '<rect x="44.0" y="51.2" width="4.8" height="2.6" fill="#c9a27b"/>' +
        '<rect x="52.5" y="51.2" width="4.8" height="2.6" fill="#1b1f24"/>' +
        /* 3. Right blue carrier SMD circuit section (NO push button switch!) */
        '<text x="104.5" y="13.5" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">S</text>' +
        '<text x="113.0" y="13.5" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">C</text>' +
        /* 3.3V SOT-23-5 LDO regulator */
        '<rect x="104.0" y="29.0" width="8.8" height="10.4" rx="0.6" fill="#1a1e24" stroke="#343a40" stroke-width="0.45"/>' +
        '<g fill="#d5dce3"><rect x="102.6" y="30.4" width="1.4" height="1.5"/><rect x="102.6" y="33.5" width="1.4" height="1.5"/><rect x="102.6" y="36.6" width="1.4" height="1.5"/><rect x="112.8" y="31.2" width="1.4" height="1.5"/><rect x="112.8" y="35.8" width="1.4" height="1.5"/></g>' +
        /* Status SMD LED (red) + 3 SMD resistors */
        '<rect x="106.0" y="47.0" width="5.6" height="3.2" rx="0.4" fill="#ff4d4f" stroke="#ffa8a8" stroke-width="0.35"/>' +
        '<rect x="103.5" y="19.0" width="5.2" height="2.7" fill="#16191e" stroke="#cfd6de" stroke-width="0.3"/>' +
        '<rect x="111.5" y="19.0" width="5.2" height="2.7" fill="#16191e" stroke="#cfd6de" stroke-width="0.3"/>' +
        '<rect x="105.5" y="54.0" width="5.2" height="2.7" fill="#16191e" stroke="#cfd6de" stroke-width="0.3"/>' +
        /* 4. Clear heat-shrink protective sleeve overlay (x: 18..121.5) */
        '<rect x="18.0" y="7.5" width="103.5" height="57.4" rx="2.8" fill="url(#hc06-sleeve-grad)" stroke="#d0ebff" stroke-width="0.7" opacity="0.88"/>' +
        '<polygon points="26,8.2 44,8.2 26,64.2 19,64.2" fill="#ffffff" opacity="0.09"/>' +
        '<line x1="21.0" y1="8.8" x2="118.5" y2="8.8" stroke="#ffffff" stroke-width="0.9" opacity="0.38"/>' +
        '<line x1="21.0" y1="63.6" x2="118.5" y2="63.6" stroke="#d0ebff" stroke-width="0.75" opacity="0.30"/>' +
        /* 5. Right 6-pad column: unpopulated EN (top), 4 populated male pins, unpopulated STATE (bottom) */
        /* Pos 1: EN empty hole + white silkscreen box */
        '<rect x="123.6" y="' + (yEN - 4.0).toFixed(2) + '" width="8.0" height="8.0" rx="0.5" fill="none" stroke="#f8fafc" stroke-width="0.55"/>' +
        '<circle cx="127.6" cy="' + yEN + '" r="2.6" fill="#d8e0e8" stroke="#64748b" stroke-width="0.45"/>' +
        '<circle cx="127.6" cy="' + yEN + '" r="1.25" fill="#0d2552"/>' +
        '<text x="138.5" y="' + yEN + '" text-anchor="middle" dominant-baseline="central" font-size="3.2" font-weight="700" font-family="sans-serif" fill="#64748b">EN</text>' +
        /* Middle 4 protruding male pins + black 1×4 base + right pill labels */
        rightPinsSvg +
        '<rect x="123.4" y="18.93" width="8.4" height="34.54" rx="0.9" fill="#1b1f24" stroke="#0d1014" stroke-width="0.7"/>' +
        '<line x1="123.9" y1="27.57" x2="131.3" y2="27.57" stroke="#0d1014" stroke-width="0.5"/>' +
        '<line x1="123.9" y1="36.20" x2="131.3" y2="36.20" stroke="#0d1014" stroke-width="0.5"/>' +
        '<line x1="123.9" y1="44.84" x2="131.3" y2="44.84" stroke="#0d1014" stroke-width="0.5"/>' +
        labelPillsSvg +
        /* Pos 6: STATE empty hole */
        '<circle cx="127.6" cy="' + ySTATE + '" r="2.6" fill="#d8e0e8" stroke="#64748b" stroke-width="0.45"/>' +
        '<circle cx="127.6" cy="' + ySTATE + '" r="1.25" fill="#0d2552"/>' +
        '<text x="142.0" y="' + ySTATE + '" text-anchor="middle" dominant-baseline="central" font-size="3.2" font-weight="700" font-family="sans-serif" fill="#64748b">STATE</text>';

      var infoRegions = [
        { id: 'en_pad',     label: 'EN (미실장)',          x: 123.5, y: 10.8, w: 21.0, h: 7.6,  tooltip: 'EN (미실장 빈 홀 — HC-06 4핀 모듈 미사용)' },
        { id: 'state_pad',  label: 'STATE (미실장)',       x: 123.5, y: 54.0, w: 28.0, h: 7.6,  tooltip: 'STATE (미실장 빈 홀 — HC-06 4핀 모듈 미사용)' },
        { id: 'bt_antenna', label: '2.4 GHz PCB 안테나',   x: 6.0,   y: 14.0, w: 19.0, h: 44.5, tooltip: '2.4 GHz PCB 패턴 안테나 — 금속 물체로 가리지 마세요' }
      ];

      return {
        kind: 'hc06',
        name: 'HC-06 블루투스 모듈',
        shortName: 'HC-06 BT',
        category: 'control',
        badge: 'UART 3.3V · 4핀',
        w: 178,
        h: 72,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return hc06SvgCache; }
      };
    })(),
    pm_g7: (function () {
      var PITCH = 8.636; // 2.54 mm × 3.4 px/mm (matches Uno R3 / Sensor Shield / RPi4 / PPD42NS)
      var pinX0 = 131.5;
      var pxOf = function (i) { return +(pinX0 + (i + 0.5) * PITCH).toFixed(2); };

      // P3 4-pin exact left → right order: GND → VCC → RX → TX
      // Preserves legacy pin IDs (GND, VCC_5V, RX_3V3, TX_3V3) for starter wire w_14 & saved JSON
      var pins = [
        {
          id: 'GND', label: 'P3-1 GND', x: pxOf(0), y: 19.0,
          role: 'gnd', voltage: '0V', side: 'top', pinStyle: 'male_pin',
          protocol: 'P3-1 (GND): 0V 공통 접지'
        },
        {
          id: 'VCC_5V', label: 'P3-2 VCC', x: pxOf(1), y: 19.0,
          role: 'power_5v', voltage: '5V', side: 'top', pinStyle: 'male_pin',
          protocol: 'P3-2 (VCC): DC 5V 전원 입력 (내부 레이저·마이크로 팬 구동 약 100 mA)'
        },
        {
          id: 'RX_3V3', label: 'P3-3 RX', x: pxOf(2), y: 19.0,
          role: 'uart_rx', voltage: '3.3V', maxV: 3.3, optional: true, side: 'top', pinStyle: 'male_pin',
          protocol: 'P3-3 (RX): UART 수신 — 3.3V 로직 전용! 아두이노 5V TX 직결 시 센서 손상 위험 (단순 측정 시 미연결 권장, 제어 시 레벨 시프터/분압 필요)'
        },
        {
          id: 'TX_3V3', label: 'P3-4 TX', x: pxOf(3), y: 19.0,
          role: 'uart_tx', voltage: '3.3V', maxV: 3.3, side: 'top', pinStyle: 'male_pin',
          protocol: 'P3-4 (TX): UART 송신 (9600 bps, 3.3V 로직 — 아두이노 RX/SoftwareSerial RX 또는 라즈베리파이 RX 연결)'
        }
      ];

      // Build realistic vertical barcode stripes inside bottom-right white sticker
      var barWidths = [1.4,0.8,2.0,0.8,1.0,1.8,0.8,1.4,0.8,0.8,2.2,1.0,0.8,1.6,1.0,0.8,1.4,2.0,0.8,1.0,0.8,1.6,0.8,2.0,1.0,1.2,0.8,1.8,0.8,1.4,0.8,1.0,2.0,0.8,1.2];
      var barcodeSvg = '';
      var bx = 80.5;
      for (var bi = 0; bi < barWidths.length && bx < 154.0; bi++) {
        var bw = barWidths[bi];
        if (bi % 2 === 0) {
          barcodeSvg += '<rect x="' + bx.toFixed(2) + '" y="158.0" width="' + bw.toFixed(2) + '" height="14.0" fill="#16191e"/>';
        }
        bx += bw + (bi % 3 === 0 ? 0.9 : 0.7);
      }

      // 4 protruding silver straight male pins on P3 (extending ~8.5 mm above green board)
      var p3PinsSvg = '';
      for (var pi = 0; pi < 4; pi++) {
        var cx = pxOf(pi);
        p3PinsSvg +=
          '<rect x="' + (cx - 1.35).toFixed(2) + '" y="14.5" width="2.7" height="28.9" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.45"/>' +
          '<rect x="' + (cx - 0.55).toFixed(2) + '" y="15.3" width="1.1" height="27.3" fill="#f8fafc" opacity="0.88"/>';
      }

      // 8 SMD silver legs on left side of white P2 socket
      var p2LegsSvg = '';
      for (var li = 0; li < 8; li++) {
        var ly = +(59.5 + li * 4.85).toFixed(2);
        p2LegsSvg += '<rect x="180.2" y="' + ly + '" width="2.3" height="1.8" rx="0.2" fill="#d8e0e8" stroke="#64748b" stroke-width="0.3"/>';
      }

      var pmSvgCache =
        '<defs>' +
          '<linearGradient id="pmg7-cyan-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#26B8E6"/>' +
            '<stop offset="32%" stop-color="#0A7BB8"/>' +
            '<stop offset="72%" stop-color="#076399"/>' +
            '<stop offset="100%" stop-color="#04416B"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 2. Green adapter PCB (19 × 18 mm) behind top-right of blue body */
        '<rect x="128.7" y="43.0" width="64.6" height="61.2" rx="1.6" fill="#1C8247" stroke="#0E4D29" stroke-width="1.2"/>' +
        '<g fill="none" stroke="#279E59" stroke-width="1.2" opacity="0.7" stroke-linecap="round">' +
          '<path d="M135.8 52 V64 M144.5 52 V64 M153.1 52 V64 M161.7 52 V64"/>' +
          '<path d="M170 46 H186 V56"/>' +
        '</g>' +
        /* P3 1x4 straight male pins + black plastic base + P3 label */
        p3PinsSvg +
        '<rect x="131.5" y="43.4" width="34.54" height="8.4" rx="0.8" fill="#1b1f24" stroke="#0d1014" stroke-width="0.75"/>' +
        '<line x1="140.14" y1="43.9" x2="140.14" y2="51.3" stroke="#0d1014" stroke-width="0.5"/>' +
        '<line x1="148.77" y1="43.9" x2="148.77" y2="51.3" stroke="#0d1014" stroke-width="0.5"/>' +
        '<line x1="157.41" y1="43.9" x2="157.41" y2="51.3" stroke="#0d1014" stroke-width="0.5"/>' +
        '<text x="174.0" y="48.0" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="800" font-family="sans-serif" fill="#f8fafc">P3</text>' +
        /* P3 pin labels (left → right: GND, VCC, RX, TX) */
        '<text x="135.0" y="58.8" text-anchor="middle" dominant-baseline="central" font-size="3.3" font-weight="700" font-family="sans-serif" fill="#f8fafc">GND</text>' +
        '<text x="144.75" y="58.8" text-anchor="middle" dominant-baseline="central" font-size="3.3" font-weight="700" font-family="sans-serif" fill="#f8fafc">VCC</text>' +
        '<text x="153.1" y="58.8" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">RX</text>' +
        '<text x="161.7" y="58.8" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="700" font-family="sans-serif" fill="#f8fafc">TX</text>' +
        /* P2 right-edge white SMD shrouded socket + 8 silver legs + vertical labels */
        p2LegsSvg +
        '<rect x="182.5" y="56.5" width="10.0" height="40.0" rx="1.0" fill="#F1F3F6" stroke="#B7C0CC" stroke-width="0.9"/>' +
        '<rect x="186.8" y="59.0" width="4.8" height="35.0" rx="0.5" fill="#DCE1E8" stroke="#B7C0CC" stroke-width="0.5"/>' +
        '<text x="174.0" y="60.5" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">VCC</text>' +
        '<text x="174.0" y="65.9" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">GND</text>' +
        '<text x="174.0" y="71.3" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">SET</text>' +
        '<text x="174.0" y="76.7" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">RX</text>' +
        '<text x="174.0" y="82.1" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">TX</text>' +
        '<text x="174.0" y="87.5" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">RST</text>' +
        '<text x="174.5" y="97.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#f8fafc">P2</text>' +
        /* 1. Main anodized cyan-blue metallic body (47 × 36 mm) */
        '<rect x="8.0" y="66.0" width="159.8" height="122.4" rx="2.6" fill="url(#pmg7-cyan-grad)" stroke="#032A45" stroke-width="1.6"/>' +
        '<rect x="10.2" y="68.2" width="155.4" height="118.0" rx="1.6" fill="none" stroke="#FFFFFF" stroke-width="0.65" opacity="0.24"/>' +
        /* 4 small black plastic corner caps */
        '<path d="M8.0 73.0 V68.6 A2.6 2.6 0 0 1 10.6 66.0 H15.0 Z" fill="#14181D"/>' +
        '<path d="M167.8 73.0 V68.6 A2.6 2.6 0 0 0 165.2 66.0 H160.8 Z" fill="#14181D"/>' +
        '<path d="M8.0 181.4 V185.8 A2.6 2.6 0 0 0 10.6 188.4 H15.0 Z" fill="#14181D"/>' +
        '<path d="M167.8 181.4 V185.8 A2.6 2.6 0 0 1 165.2 188.4 H160.8 Z" fill="#14181D"/>' +
        /* Bottom-right white barcode sticker */
        '<rect x="75.5" y="146.5" width="84.5" height="36.0" rx="2.6" fill="#F2F4F7" stroke="#CFD6DF" stroke-width="0.9"/>' +
        '<text x="80.5" y="152.5" text-anchor="start" dominant-baseline="central" font-size="5.6" font-weight="800" font-family="sans-serif" fill="#16191e">PM-G7</text>' +
        barcodeSvg +
        '<text x="117.75" y="177.8" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="monospace, sans-serif" fill="#16191e">G7XBYZYP8EA2400055</text>';

      var infoRegions = [
        {
          id: 'p2_socket',
          label: 'P2 전용 커넥터',
          x: 168.0, y: 55.5, w: 25.0, h: 48.0,
          tooltip: 'P2: 전용 커넥터 포트 (VCC/GND/SET/RX/TX/RST — 일반 점퍼선 배선은 상단 P3 4핀 사용)'
        }
      ];

      return {
        kind: 'pm_g7',
        name: 'PM-G7 미세먼지 센서',
        shortName: 'PM-G7',
        category: 'sensor',
        badge: '5V/3.3V · P3',
        w: 202,
        h: 196,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return pmSvgCache; }
      };
    })(),
    ppd42ns: (function () {
      var OX = 10, OY = 26;
      var BW = 149.6; // 44 mm × 3.4 px/mm (matches Uno R3 / Sensor Shield / RPi4 scale)
      var BH = 200.6; // 59 mm × 3.4 px/mm

      // CN1 5-pin exact top → bottom order: 5(T1) → 4(P1) → 3(+5V) → 2(P2) → 1(GND)
      // Preserves legacy pin IDs (GND, P2, VCC_5V, P1) + adds T1
      var pins = [
        {
          id: 'T1', label: '5: T1', x: 15.5, y: 59.0,
          role: 'analog', voltage: '0~5V', side: 'left', pinStyle: 'male_pin', optional: true,
          protocol: 'Pin 5 (T1): P2 출력 감도 임계값 조정 입력 (일반 사용 시 미연결/Open 권장)'
        },
        {
          id: 'P1', label: '4: P1', x: 15.5, y: 67.5,
          role: 'digital', voltage: '5V', side: 'left', pinStyle: 'male_pin',
          protocol: 'Pin 4 (P1): 기본 먼지 감지 출력 (> 약 1 µm, 디지털 Low 펄스 점유율 LPO, 5V 로직 → 아두이노 디지털 핀 연결)'
        },
        {
          id: 'VCC_5V', label: '3: +5V', x: 15.5, y: 76.0,
          role: 'power_5v', voltage: '5V', side: 'left', pinStyle: 'male_pin',
          protocol: 'Pin 3 (+5V): DC 5V 전원 입력 (내부 히터 구동 약 90 mA — 안정적인 5V 레일 권장)'
        },
        {
          id: 'P2', label: '2: P2', x: 15.5, y: 84.5,
          role: 'digital', voltage: '5V', side: 'left', pinStyle: 'male_pin', optional: true,
          protocol: 'Pin 2 (P2): 큰 먼지 입자 감지 출력 (> 약 2.5 µm, 디지털 Low 펄스 점유율 LPO, 선택 연결)'
        },
        {
          id: 'GND', label: '1: GND', x: 15.5, y: 93.0,
          role: 'gnd', voltage: '0V', side: 'left', pinStyle: 'male_pin',
          protocol: 'Pin 1 (GND): 0V 공통 접지'
        }
      ];

      function renderTrimmer(x, y) {
        var cx = +(x + 11.5).toFixed(2);
        var cy = +(y + 11.5).toFixed(2);
        return '' +
          '<rect x="' + x + '" y="' + y + '" width="23" height="23" rx="1.6" fill="#1875D1" stroke="#0E4D8C" stroke-width="1.0"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="8.2" fill="#0F5BAA" stroke="#0E4D8C" stroke-width="0.6"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="6.4" fill="#EBD834" stroke="#B59F14" stroke-width="0.6"/>' +
          '<path d="M' + (cx - 4.0) + ' ' + cy + ' H' + (cx + 4.0) + ' M' + cx + ' ' + (cy - 4.0) + ' V' + (cy + 4.0) + '" stroke="#99820B" stroke-width="2.0" stroke-linecap="round"/>';
      }

      var ppdSvgCache =
        '<defs>' +
          '<linearGradient id="ppd42-metal-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#E6EBF0"/>' +
            '<stop offset="38%" stop-color="#C8CFD6"/>' +
            '<stop offset="72%" stop-color="#9AA4AE"/>' +
            '<stop offset="100%" stop-color="#D5DCE3"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* Warm phenolic beige front PCB (44 × 59 mm) */
        '<rect x="' + OX + '" y="' + OY + '" width="' + BW + '" height="' + BH + '" rx="2.0" fill="#C7B87D" stroke="#8F824F" stroke-width="1.6"/>' +
        /* Subtle phenolic copper trace shading */
        '<g fill="none" stroke="#B6A569" stroke-width="1.4" opacity="0.7" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M37 59 H48 M37 68 H48 M37 76 H48 M37 85 H48 M37 93 H48"/>' +
          '<path d="M40 34 H72 L80 42"/>' +
          '<path d="M132 100 H152 V176"/>' +
        '</g>' +
        /* 1. Left-top CN1 white 5-pin shrouded JST connector + pins protruding left */
        '<text x="24.0" y="44.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#3B3420">SL2</text>' +
        '<g>' +
          '<rect x="6.5" y="57.7" width="10.0" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="6.5" y="66.2" width="10.0" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="6.5" y="74.7" width="10.0" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="6.5" y="83.2" width="10.0" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
          '<rect x="6.5" y="91.7" width="10.0" height="2.6" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.4"/>' +
        '</g>' +
        '<rect x="12.0" y="51.0" width="24.5" height="50.0" rx="1.4" fill="#F2F4F7" stroke="#B8C0CC" stroke-width="1.0"/>' +
        '<rect x="14.5" y="53.5" width="18.0" height="45.0" rx="0.8" fill="#E3E7ED" stroke="#CBD2DC" stroke-width="0.6"/>' +
        '<line x1="14.5" y1="63.25" x2="32.5" y2="63.25" stroke="#B8C0CC" stroke-width="0.7"/>' +
        '<line x1="14.5" y1="71.75" x2="32.5" y2="71.75" stroke="#B8C0CC" stroke-width="0.7"/>' +
        '<line x1="14.5" y1="80.25" x2="32.5" y2="80.25" stroke="#B8C0CC" stroke-width="0.7"/>' +
        '<line x1="14.5" y1="88.75" x2="32.5" y2="88.75" stroke="#B8C0CC" stroke-width="0.7"/>' +
        '<text x="41.0" y="59.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="800" font-family="sans-serif" fill="#3B3420">5</text>' +
        '<text x="41.8" y="76.0" transform="rotate(-90 41.8 76.0)" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#3B3420">CN1</text>' +
        '<text x="41.0" y="93.0" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="800" font-family="sans-serif" fill="#3B3420">1</text>' +
        /* 1b. Two blue square trimmers (VR) with yellow + rotors */
        renderTrimmer(48.0, 43.0) +
        renderTrimmer(48.0, 70.5) +
        '<text x="76.5" y="86.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#3B3420">VR</text>' +
        /* 1c. Cylindrical electrolytic capacitor (SUNCON 100µF 16V) */
        '<circle cx="83.0" cy="43.0" r="9.5" fill="#1F4E46" stroke="#12302B" stroke-width="0.9"/>' +
        '<circle cx="83.0" cy="43.0" r="7.6" fill="#CFD6DD" stroke="#7d8894" stroke-width="0.5"/>' +
        '<path d="M77.5 43.0 H88.5 M83.0 37.5 V48.5 M83.0 43.0 L87.0 39.0" stroke="#9AA4AE" stroke-width="0.7" stroke-linecap="round"/>' +
        /* 2. Top-right angled brushed silver metal shield protruding ~6.5 mm above PCB */
        '<path d="M119 4 L154 4 L164 14 L164 44 L134 84 L84 96 L82 74 Z" fill="url(#ppd42-metal-grad)" stroke="#5E6770" stroke-width="1.2" stroke-linejoin="round"/>' +
        '<path d="M121 7.5 L152 7.5 L160.5 16 L160.5 42.5 L131.5 80.5 L87 91.5 L85.5 75.5 Z" fill="none" stroke="#FFFFFF" stroke-width="0.7" opacity="0.55"/>' +
        '<line x1="92" y1="68" x2="148" y2="18" stroke="#7d8894" stroke-width="0.6" opacity="0.45"/>' +
        /* 3. Right exposed PCB strip: PbF RoHS, SL1, Ø4.5mm mounting hole, SH, unpopulated C8 */
        '<rect x="142.8" y="75.2" width="14.2" height="7.4" rx="0.6" fill="none" stroke="#3B3420" stroke-width="0.6"/>' +
        '<text x="149.9" y="78.9" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="800" font-family="sans-serif" fill="#3B3420">PbF</text>' +
        '<text x="149.9" y="87.2" text-anchor="middle" dominant-baseline="central" font-size="3.6" font-weight="700" font-family="sans-serif" fill="#3B3420">RoHS</text>' +
        '<text x="149.9" y="96.0" text-anchor="middle" dominant-baseline="central" font-size="3.8" font-weight="700" font-family="sans-serif" fill="#3B3420">SL1</text>' +
        '<circle cx="142.0" cy="114.5" r="9.8" fill="#D8D0A8" stroke="#8F824F" stroke-width="0.9"/><circle cx="142.0" cy="114.5" r="7.4" fill="#f8fafc"/>' +
        '<text x="144.0" y="131.0" text-anchor="middle" dominant-baseline="central" font-size="4.8" font-weight="800" font-family="sans-serif" fill="#3B3420">SH</text>' +
        /* Unpopulated C8 capacitor footprint + 5 */
        '<circle cx="144.0" cy="196.0" r="8.2" fill="none" stroke="#3B3420" stroke-width="0.8"/>' +
        '<path d="M144.0 187.8 A8.2 8.2 0 0 0 144.0 204.2 Z" fill="#3B3420" opacity="0.28"/>' +
        '<text x="144.0" y="209.5" text-anchor="middle" dominant-baseline="central" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#3B3420">C8</text>' +
        '<text x="154.5" y="217.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#3B3420">5</text>' +
        /* 4. Bottom large black optical chamber housing with molded features */
        '<path d="M10 103.5 H77 L84 96 L130 91 L128.5 96 V137.5 H148.5 V176.5 H128.5 V226.6 H76 V216 H34 V226.6 H10 Z" fill="#1B1E23" stroke="#353B45" stroke-width="1.0" stroke-linejoin="round"/>' +
        /* Center angled optical chamber recess + diagonal baffle rib */
        '<path d="M44 118 L108 106 L120 124 L112 162 L42 160 Z" fill="#0B0D10" stroke="#2C323B" stroke-width="0.9"/>' +
        '<polygon points="48,144 112,115 117,122 53,151" fill="#252A32" stroke="#353B45" stroke-width="0.6"/>' +
        /* Left & right mid vertical air vent slots */
        '<rect x="16.0" y="112.0" width="14.0" height="32.0" rx="2.0" fill="#0B0D10" stroke="#353B45" stroke-width="0.7"/>' +
        '<line x1="23.0" y1="114.0" x2="23.0" y2="142.0" stroke="#252A32" stroke-width="1.6"/>' +
        '<rect x="131.5" y="141.5" width="13.0" height="31.0" rx="2.0" fill="#0B0D10" stroke="#353B45" stroke-width="0.7"/>' +
        '<line x1="138.0" y1="143.5" x2="138.0" y2="170.5" stroke="#252A32" stroke-width="1.5"/>' +
        /* Lower-center circular lens boss */
        '<circle cx="60.5" cy="171.0" r="7.8" fill="#252A32" stroke="#353B45" stroke-width="0.8"/>' +
        '<circle cx="60.5" cy="171.0" r="4.6" fill="#0B0D10" stroke="#495057" stroke-width="0.6"/>' +
        '<circle cx="59.0" cy="169.5" r="1.4" fill="#6c757d" opacity="0.5"/>' +
        /* Tilted diamond recess */
        '<polygon points="86,172 99,184 86,196 73,184" fill="#0B0D10" stroke="#353B45" stroke-width="0.8"/>' +
        '<polygon points="86,176 94,184 86,192 78,184" fill="#15181d"/>' +
        /* Bottom intake step shadow */
        '<rect x="34.0" y="216.0" width="42.0" height="3.2" fill="#0B0D10"/>' +
        /* Bottom-right embossed PPD42 stamp box */
        '<rect x="106.5" y="174.5" width="16.5" height="36.0" rx="1.2" fill="#15181C" stroke="#353B45" stroke-width="0.8"/>' +
        '<text x="114.75" y="192.5" transform="rotate(-90 114.75 192.5)" text-anchor="middle" dominant-baseline="central" font-size="6.2" font-weight="800" font-family="sans-serif" fill="#6C757D" letter-spacing="0.4">PPD42</text>';

      var infoRegions = [
        { id: 'silver_shield',   label: '금속 열대류 덮개 (상단)', x: 82.0, y: 4.0,   w: 82.0,  h: 92.0,  tooltip: '반드시 은색 금속 덮개가 위를 향하도록 수직(세로) 설치 — 내부 히터 열대류 방식' },
        { id: 'vr_trimmers',     label: '파란색 VR 트리머 2개',     x: 48.0, y: 43.0,  w: 23.0,  h: 50.5,  tooltip: '파란색 가변저항(VR) 2개는 공장 교정 부품 — 임의 회전 금지' },
        { id: 'optical_chamber', label: '광학 먼지 챔버 (PPD42)',   x: 10.0, y: 103.5, w: 118.5, h: 123.1, tooltip: 'Shinyei PPD42 광학식 먼지 챔버 — 수직 열대류 상승 기류로 입자 계측' }
      ];

      return {
        kind: 'ppd42ns',
        name: 'PPD42NS 광학 먼지',
        shortName: 'PPD42NS',
        category: 'sensor',
        badge: '5V · LPO (D25)',
        w: 172,
        h: 234,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return ppdSvgCache; }
      };
    })(),
    sdp810: (function () {
      // Sensirion SDP810-125Pa — Bottom pin-cavity view matching real hardware photo
      // Orientation: SENSIRION upright at top, 1230319 vertically on left, gold "1" on right, 4 pins along bottom
      // Left → Right: Pin 4 SDA · Pin 3 GND · Pin 2 VDD (2.7~5.5V) · Pin 1 SCL
      // Keeps legacy pin IDs (SDA, GND, VDD, SCL) so all 4 presets stay 100% compatible.
      var pins = [
        {
          id: 'SDA', label: 'SDA (4)', x: 42.5, y: 68.5,
          role: 'i2c_sda', voltage: '2.7~5.5V', side: 'bottom', pinStyle: 'male_pin',
          protocol: 'Pin 4 (SDA · 왼쪽 끝, 1230319 옆): I2C 데이터 — 고정 주소 0x25 (Uno A4 / 쉴드 IIC SDA / Mega D20)'
        },
        {
          id: 'GND', label: 'GND (3)', x: 52.5, y: 68.5,
          role: 'gnd', voltage: '0V', side: 'bottom', pinStyle: 'male_pin',
          protocol: 'Pin 3 (GND · 왼쪽 2번째, 콘덴서 왼쪽): 0V 공통 접지'
        },
        {
          id: 'VDD', label: 'VDD (2)', x: 62.5, y: 68.5,
          role: 'power_5v', voltage: '2.7~5.5V', side: 'bottom', pinStyle: 'male_pin',
          protocol: 'Pin 2 (VDD/VCC · 오른쪽 2번째, 콘덴서 오른쪽): DC 2.7~5.5V 전원 입력 (3.3V·5V 직결 가능)'
        },
        {
          id: 'SCL', label: 'SCL (1)', x: 72.5, y: 68.5,
          role: 'i2c_scl', voltage: '2.7~5.5V', side: 'bottom', pinStyle: 'male_pin',
          protocol: 'Pin 1 (SCL · 오른쪽 끝, 숫자 1 바로 아래): I2C 클럭 — 고정 주소 0x25 (Uno A5 / 쉴드 IIC SCL / Mega D21)'
        }
      ];

      var legendSpecs = [
        { x: 9.0,  w: 24.0, color: '#2f9e44', text: '4·SDA', targetX: 42.5 },
        { x: 34.5, w: 24.0, color: '#212529', text: '3·GND', targetX: 52.5 },
        { x: 60.0, w: 24.0, color: '#e03131', text: '2·VDD', targetX: 62.5 },
        { x: 85.5, w: 24.0, color: '#e67700', text: '1·SCL', targetX: 72.5 }
      ];
      var legendSvg = legendSpecs.map(function (lg) {
        var cx = +(lg.x + lg.w / 2).toFixed(2);
        return '' +
          '<rect x="' + lg.x + '" y="1.0" width="' + lg.w + '" height="12.5" rx="3.2" fill="' + lg.color + '" stroke="#ffffff" stroke-width="0.6"/>' +
          '<text x="' + cx + '" y="7.4" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="800" font-family="sans-serif" fill="#ffffff">' + lg.text + '</text>' +
          '<line x1="' + cx + '" y1="13.5" x2="' + lg.targetX + '" y2="18.2" stroke="' + lg.color + '" stroke-width="0.9" stroke-dasharray="1.6 1.4" opacity="0.8"/>';
      }).join('');

      var pinsSvg = pins.map(function (p) {
        return '' +
          '<rect x="' + (p.x - 1.35).toFixed(2) + '" y="65.6" width="2.7" height="6.0" rx="0.4" fill="url(#sdp810-pin-grad)" stroke="#475569" stroke-width="0.45"/>' +
          '<rect x="' + (p.x - 0.65).toFixed(2) + '" y="66.2" width="1.1" height="4.8" rx="0.2" fill="#f8fafc" opacity="0.85"/>';
      }).join('');

      var sdpSvgCache =
        '<defs>' +
          '<linearGradient id="sdp810-body-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#2b3038"/>' +
            '<stop offset="52%" stop-color="#1a1d23"/>' +
            '<stop offset="100%" stop-color="#0f1115"/>' +
          '</linearGradient>' +
          '<linearGradient id="sdp810-pcb-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#187a3e"/>' +
            '<stop offset="55%" stop-color="#105e2e"/>' +
            '<stop offset="100%" stop-color="#0c4923"/>' +
          '</linearGradient>' +
          '<linearGradient id="sdp810-pin-grad" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#f1f5f9"/>' +
            '<stop offset="55%" stop-color="#cbd5e1"/>' +
            '<stop offset="100%" stop-color="#64748b"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 1. Top color-coded pin legend strip (unobstructed above downward wires) */
        legendSvg +
        /* 2. Outer matte black molded housing with mounting ears & screw holes */
        /* Left & right mounting ears */
        '<path d="M16.0,39.5 H9.5 A13.5,13.5 0 0,0 9.5,66.5 H16.0 Z" fill="#17191f" stroke="#090a0d" stroke-width="0.9"/>' +
        '<path d="M102.0,39.5 H108.5 A13.5,13.5 0 0,1 108.5,66.5 H102.0 Z" fill="#17191f" stroke="#090a0d" stroke-width="0.9"/>' +
        /* Snap-fit corner retaining tabs (top/bottom on left & right flanks) */
        '<path d="M15.0,22.0 L5.0,23.2 L4.5,27.0 L15.0,28.5 Z" fill="#1b1e24" stroke="#090a0d" stroke-width="0.7"/>' +
        '<path d="M15.0,77.5 L5.0,78.8 L4.5,82.6 L15.0,84.0 Z" fill="#1b1e24" stroke="#090a0d" stroke-width="0.7"/>' +
        '<path d="M103.0,22.0 L113.0,23.2 L113.5,27.0 L103.0,28.5 Z" fill="#1b1e24" stroke="#090a0d" stroke-width="0.7"/>' +
        '<path d="M103.0,77.5 L113.0,78.8 L113.5,82.6 L103.0,84.0 Z" fill="#1b1e24" stroke="#090a0d" stroke-width="0.7"/>' +
        /* Mounting screw holes */
        '<circle cx="9.5" cy="53.0" r="5.2" fill="#f8fafc" stroke="#3c434f" stroke-width="1.0"/>' +
        '<circle cx="108.5" cy="53.0" r="5.2" fill="#f8fafc" stroke="#3c434f" stroke-width="1.0"/>' +
        /* Bottom-center molded lip protrusion */
        '<rect x="34.0" y="85.0" width="50.0" height="5.2" rx="1.6" fill="#1a1d23" stroke="#090a0d" stroke-width="0.8"/>' +
        /* Main rectangular dark housing */
        '<rect x="15.0" y="18.0" width="88.0" height="69.0" rx="3.5" fill="url(#sdp810-body-grad)" stroke="#090a0d" stroke-width="1.15"/>' +
        '<rect x="17.2" y="20.2" width="83.6" height="64.6" rx="2.8" fill="none" stroke="#343a44" stroke-width="0.65" opacity="0.85"/>' +
        /* Recessed inner cavity frame */
        '<rect x="21.0" y="23.0" width="76.0" height="58.0" rx="4.5" fill="#111317" stroke="#2d333c" stroke-width="1.1"/>' +
        '<rect x="22.8" y="24.8" width="72.4" height="54.4" rx="3.2" fill="none" stroke="#07080a" stroke-width="0.9"/>' +
        /* Tiny circular (6) mold mark at top-right rim */
        '<circle cx="92.0" cy="26.0" r="2.1" fill="none" stroke="#474f5c" stroke-width="0.45"/>' +
        '<text x="92.0" y="26.1" text-anchor="middle" dominant-baseline="central" font-size="2.6" font-weight="700" font-family="sans-serif" fill="#596270">6</text>' +
        /* 3. Recessed green PCB inside cavity */
        '<rect x="25.0" y="27.0" width="68.0" height="51.0" rx="2.2" fill="url(#sdp810-pcb-grad)" stroke="#092d17" stroke-width="0.9"/>' +
        /* Subtle copper traces under solder mask matching photo */
        '<g fill="none" stroke="#259950" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.72">' +
          '<path d="M52.5,42.5 V54.5 H54.0"/>' +
          '<path d="M57.5,41.2 V51.2"/>' +
          '<path d="M62.5,42.5 H75.5 L85.2,52.0 V61.5"/>' +
          '<path d="M62.5,54.5 H66.0 L72.5,61.5"/>' +
          '<path d="M42.5,62.0 V54.5 L48.0,49.0 V42.5 H52.5"/>' +
        '</g>' +
        /* Top silkscreen: SENSIRION */
        '<text x="61.0" y="34.5" text-anchor="middle" dominant-baseline="central" font-size="8.4" font-weight="800" font-family="sans-serif" letter-spacing="0.45" fill="#cfc596">SENSIRION</text>' +
        /* Left vertical silkscreen: 1230319 */
        '<text x="30.5" y="53.5" transform="rotate(90 30.5 53.5)" text-anchor="middle" dominant-baseline="central" font-size="6.8" font-weight="800" font-family="monospace, sans-serif" letter-spacing="0.35" fill="#cfc596">1230319</text>' +
        /* 3 gold-rimmed test vias near upper center */
        '<circle cx="52.5" cy="42.5" r="2.0" fill="#d9be63" stroke="#856e23" stroke-width="0.35"/><circle cx="52.5" cy="42.5" r="0.85" fill="#0b2e19"/>' +
        '<circle cx="57.5" cy="41.2" r="2.0" fill="#d9be63" stroke="#856e23" stroke-width="0.35"/><circle cx="57.5" cy="41.2" r="0.85" fill="#0b2e19"/>' +
        '<circle cx="62.5" cy="42.5" r="2.0" fill="#d9be63" stroke="#856e23" stroke-width="0.35"/><circle cx="62.5" cy="42.5" r="0.85" fill="#0b2e19"/>' +
        /* Beige SMD MLCC decoupling capacitor between Pin 3 (GND) & Pin 2 (VDD) */
        '<rect x="52.8" y="51.4" width="9.4" height="6.2" rx="0.9" fill="#9ca3af" opacity="0.55"/>' +
        '<rect x="53.0" y="51.5" width="2.2" height="6.0" rx="0.4" fill="#dfe4ea" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="59.8" y="51.5" width="2.2" height="6.0" rx="0.4" fill="#dfe4ea" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="55.0" y="51.5" width="5.0" height="6.0" rx="0.3" fill="#c7b58d" stroke="#8c7a53" stroke-width="0.35"/>' +
        /* Big gold "1" directly above Pin 1 (SCL) */
        '<text x="72.5" y="53.0" text-anchor="middle" dominant-baseline="central" font-size="11.5" font-weight="900" font-family="sans-serif" fill="#dfd084">1</text>' +
        /* Gold square test pad at bottom-right */
        '<rect x="80.5" y="61.5" width="9.5" height="10.5" rx="0.8" fill="#c8b367" stroke="#85712b" stroke-width="0.5"/>' +
        '<rect x="81.6" y="62.6" width="7.3" height="8.3" rx="0.4" fill="#d9c67c" opacity="0.55"/>' +
        /* 4. Black 4-pin header block with scalloped dividers & 4 metallic pins */
        '<rect x="37.5" y="62.0" width="40.0" height="13.0" rx="1.5" fill="#181b20" stroke="#080a0c" stroke-width="0.8"/>' +
        '<line x1="47.5" y1="62.2" x2="47.5" y2="74.8" stroke="#080a0c" stroke-width="0.7"/>' +
        '<line x1="57.5" y1="62.2" x2="57.5" y2="74.8" stroke="#080a0c" stroke-width="0.7"/>' +
        '<line x1="67.5" y1="62.2" x2="67.5" y2="74.8" stroke="#080a0c" stroke-width="0.7"/>' +
        '<path d="M40.5,62.0 Q42.5,64.2 44.5,62.0 M50.5,62.0 Q52.5,64.2 54.5,62.0 M60.5,62.0 Q62.5,64.2 64.5,62.0 M70.5,62.0 Q72.5,64.2 74.5,62.0" fill="none" stroke="#2c313a" stroke-width="0.55"/>' +
        pinsSvg;

      var infoRegions = [
        {
          id: 'sdp_pcb_bottom',
          label: 'SDP810 밑면 핀 쪽 (실물 사진 기준)',
          x: 24.0, y: 26.0, w: 70.0, h: 35.0,
          tooltip: 'SENSIRION 위 · 1230319 왼쪽 · 숫자 1 오른쪽 기준 좌→우: 4번(SDA) · 3번(GND) · 2번(VDD, +5V) · 1번(SCL) | 2·3번 사이 SMD 콘덴서 = VDD↔GND 디커플링 | 핀 간격 2.0mm라 2.54mm 점퍼선 삽입 시 접촉 불량·간섭 주의'
        },
        {
          id: 'sdp_pin1_mark',
          label: 'Pin 1 기준 표시 (SCL)',
          x: 68.0, y: 45.5, w: 9.0, h: 14.0,
          tooltip: '노란 숫자 "1" 바로 아래 오른쪽 끝 핀이 1번(SCL)입니다. (오른쪽 금색 사각 패드는 미연결)'
        }
      ];

      return {
        kind: 'sdp810',
        name: 'SDP810 차압 센서',
        shortName: 'SDP810',
        category: 'sensor',
        badge: 'I2C 0x25 · ±125Pa',
        w: 118,
        h: 94,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return sdpSvgCache; }
      };
    })(),
    mq135: (function () {
      var PITCH = 8.636; // 2.54 mm × 3.4 px/mm (matches Uno R3 / Sensor Shield / RPi4 / PPD42NS / PM-G7)
      var CX = 44.0;
      var pinX = function (i) { return +(CX - 1.5 * PITCH + i * PITCH).toFixed(2); };

      // Front (Mesh side, pins up) left → right: AO · DO · GND · VCC
      // (Rear silkscreen reversed: VCC · GND · DO · AO)
      // Preserves legacy pin IDs (AOUT, DOUT, GND, VCC_5V) for starter wire w_13 & saved JSON
      var pins = [
        {
          id: 'AOUT', label: 'AO', x: pinX(0), y: 14.5,
          role: 'analog', voltage: '0~5V', side: 'top', pinStyle: 'male_pin',
          protocol: 'AO (Analog Output): 가스·공기질 농도 비례 아날로그 전압 출력 (0~5V → 아두이노 A0~A5 연결 권장, 라즈베리파이 직결 시 ADC·레벨 변환 필요)'
        },
        {
          id: 'DOUT', label: 'DO', x: pinX(1), y: 14.5,
          role: 'digital', voltage: '5V', optional: true, side: 'top', pinStyle: 'male_pin',
          protocol: 'DO (Digital Output): 뒷면 파란 가변저항(3362) 임계값 초과 시 LOW 출력 (선택 연결 — 아날로그만 쓸 경우 미연결 가능)'
        },
        {
          id: 'GND', label: 'GND', x: pinX(2), y: 14.5,
          role: 'gnd', voltage: '0V', side: 'top', pinStyle: 'male_pin',
          protocol: 'GND: 0V 공통 접지'
        },
        {
          id: 'VCC_5V', label: 'VCC', x: pinX(3), y: 14.5,
          role: 'power_5v', voltage: '5V', side: 'top', pinStyle: 'male_pin',
          protocol: 'VCC: DC 5V 전원 입력 (내부 히터 약 150~180 mA 소모 — 예열 시 발열 정상, 다수 센서 사용 시 외부 5V 전원 레일 권장)'
        }
      ];

      var topPinsSvg = '';
      var topPadsSvg = '';
      for (var i = 0; i < 4; i++) {
        var px = pinX(i);
        topPinsSvg +=
          '<rect x="' + (px - 1.3).toFixed(2) + '" y="9.7" width="2.6" height="32.3" rx="0.4" fill="#cfd6dd" stroke="#495057" stroke-width="0.45"/>' +
          '<rect x="' + (px - 0.55).toFixed(2) + '" y="10.5" width="1.1" height="30.7" fill="#f8fafc" opacity="0.88"/>';
        topPadsSvg +=
          '<circle cx="' + px + '" cy="48.5" r="2.5" fill="#d8e0e8" stroke="#64748b" stroke-width="0.45"/>' +
          '<circle cx="' + px + '" cy="48.5" r="1.05" fill="#0d2552"/>';
      }

      var mqSvgCache =
        '<defs>' +
          '<linearGradient id="mq135-ring-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#E6ECF2"/>' +
            '<stop offset="35%" stop-color="#AEB8C4"/>' +
            '<stop offset="70%" stop-color="#6F7A86"/>' +
            '<stop offset="100%" stop-color="#D6DCE3"/>' +
          '</linearGradient>' +
          '<radialGradient id="mq135-dome-grad" cx="38%" cy="32%" r="68%">' +
            '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.52"/>' +
            '<stop offset="48%" stop-color="#c8d2dc" stop-opacity="0.12"/>' +
            '<stop offset="82%" stop-color="#2b333d" stop-opacity="0.34"/>' +
            '<stop offset="100%" stop-color="#11161c" stop-opacity="0.62"/>' +
          '</radialGradient>' +
          '<pattern id="mq135-mesh-pat" width="4" height="4" patternUnits="userSpaceOnUse">' +
            '<rect width="4" height="4" fill="#909aa6"/>' +
            '<path d="M0 2 L2 0 L4 2 L2 4 Z" fill="#464f59" stroke="#cfd6de" stroke-width="0.5"/>' +
          '</pattern>' +
        '</defs>' +
        /* 1. Top protruding 4 straight silver male pins (~9.5 mm) */
        topPinsSvg +
        /* 2. Cobalt navy PCB (20 × 32 mm) */
        '<rect x="10.0" y="42.0" width="68.0" height="108.8" rx="2.0" fill="#113C8A" stroke="#0A2457" stroke-width="1.6"/>' +
        /* Subtle light-blue copper traces */
        '<g fill="none" stroke="#1D56BA" stroke-width="1.15" opacity="0.68" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M31 51 V62 M40 51 V62 M48 51 V62 M57 51 V62"/>' +
          '<path d="M18 66 H25 L30 74 V86"/>' +
          '<path d="M57 58 L65.5 67 V74"/>' +
        '</g>' +
        /* 4 Corner Ø 3 mm mounting holes (silver ring + white through-hole) */
        '<circle cx="18.0" cy="49.5" r="5.8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.8"/><circle cx="18.0" cy="49.5" r="3.6" fill="#f8fafc"/>' +
        '<circle cx="70.0" cy="49.5" r="5.8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.8"/><circle cx="70.0" cy="49.5" r="3.6" fill="#f8fafc"/>' +
        '<circle cx="17.0" cy="143.5" r="5.4" fill="#d8e0e8" stroke="#64748b" stroke-width="0.75"/><circle cx="17.0" cy="143.5" r="3.4" fill="#f8fafc"/>' +
        '<circle cx="71.0" cy="143.5" r="5.4" fill="#d8e0e8" stroke="#64748b" stroke-width="0.75"/><circle cx="71.0" cy="143.5" r="3.4" fill="#f8fafc"/>' +
        /* Top 4 circular solder pads + front-view labels (AO · DO · GND · VCC) */
        topPadsSvg +
        '<text x="' + pinX(0) + '" y="58.5" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">AO</text>' +
        '<text x="' + pinX(1) + '" y="58.5" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">DO</text>' +
        '<text x="' + pinX(2) + '" y="58.5" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">GND</text>' +
        '<text x="' + pinX(3) + '" y="58.5" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="sans-serif" fill="#f8fafc">VCC</text>' +
        /* Upper-mid Flying-Fish silkscreen + 2 rear trimmer solder pads */
        '<text x="40.5" y="69.5" text-anchor="middle" dominant-baseline="central" font-size="6.4" font-weight="800" font-family="sans-serif" fill="#f8fafc" letter-spacing="0.15">Flying-Fish</text>' +
        '<circle cx="65.5" cy="67.0" r="2.0" fill="#d8e0e8" stroke="#64748b" stroke-width="0.4"/><circle cx="65.5" cy="67.0" r="0.85" fill="#0d2552"/>' +
        '<circle cx="65.5" cy="74.0" r="2.0" fill="#d8e0e8" stroke="#64748b" stroke-width="0.4"/><circle cx="65.5" cy="74.0" r="0.85" fill="#0d2552"/>' +
        /* 3. Bottom large circular stainless steel mesh sensor head (Ø ~19.5 mm) */
        '<circle cx="44.0" cy="113.8" r="33.2" fill="#07193A" opacity="0.5"/>' +
        '<circle cx="44.0" cy="113.0" r="33.0" fill="url(#mq135-ring-grad)" stroke="#495057" stroke-width="0.9"/>' +
        '<circle cx="44.0" cy="113.0" r="29.2" fill="none" stroke="#f8fafc" stroke-width="0.65" opacity="0.55"/>' +
        '<circle cx="44.0" cy="113.0" r="26.8" fill="#2c333b" stroke="#6c757d" stroke-width="0.6"/>' +
        '<circle cx="44.0" cy="113.0" r="26.3" fill="url(#mq135-mesh-pat)"/>' +
        '<circle cx="44.0" cy="113.0" r="26.3" fill="url(#mq135-dome-grad)"/>';

      var infoRegions = [
        {
          id: 'mesh_head',
          label: 'MQ-135 센서 메쉬 헤드',
          x: 11.0, y: 80.0, w: 66.0, h: 66.0,
          tooltip: '내부 히터 특성상 전원 인가 후 예열 시간 필요(초기 안정화 수 분~장기 에이징)'
        },
        {
          id: 'pin_order_note',
          label: 'Flying-Fish 핀 배열 주의',
          x: 16.0, y: 63.0, w: 54.0, h: 13.0,
          tooltip: '뒷면 기준 핀 인쇄는 VCC-GND-DO-AO, 앞면(메쉬 쪽) 기준 왼쪽부터 AO-DO-GND-VCC 순서 주의'
        }
      ];

      return {
        kind: 'mq135',
        name: 'MQ-135 유해가스',
        shortName: 'MQ-135',
        category: 'sensor',
        badge: '5V · AO/DO',
        w: 88,
        h: 158,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return mqSvgCache; }
      };
    })(),
    dht11: (function () {
      var pins = [
        { id:'VCC',  label:'VCC (+)',    x:134, y:25, role:'power_5v', voltage:'3.3~5V', side:'right', pinStyle:'male_pin', protocol:'DC 3.3V~5V 전원 입력' },
        { id:'DATA', label:'DATA (OUT)', x:134, y:34, role:'digital',  voltage:'5V',     side:'right', pinStyle:'male_pin', protocol:'단선 디지털 통신 (아두이노 디지털 핀 연결, 내장 10kΩ 풀업 저항 포함, 샘플링 주기 ≥ 1~2초)' },
        { id:'GND',  label:'GND (-)',    x:134, y:43, role:'gnd',      voltage:'0V',     side:'right', pinStyle:'male_pin', protocol:'0V 공통 접지' }
      ];
      var gridSvg = '';
      for (var r = 0; r < 4; r++) {
        for (var c = 0; c < 4; c++) {
          gridSvg += '<rect x="' + (18 + c * 10.5) + '" y="' + (15 + r * 9.5) + '" width="8" height="6.8" rx="0.9" fill="#0d4f7a" stroke="#1c78ad" stroke-width="0.5"/>';
        }
      }
      var svgCache =
        '<defs><linearGradient id="dht-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#174596"/><stop offset="100%" stop-color="#0D2B61"/></linearGradient></defs>' +
        '<rect x="6" y="10" width="108.8" height="47.6" rx="5" fill="url(#dht-pcb)" stroke="#082452" stroke-width="1.6"/>' +
        // Center M3 mounting hole
        '<circle cx="76" cy="34" r="6.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.6"/>' +
        '<circle cx="76" cy="34" r="4.1" fill="#ffffff"/>' +
        // Signature sky-blue DHT11 cage (4x4 grid)
        '<rect x="12" y="9" width="52.7" height="49.6" rx="2.6" fill="#2FA4E7" stroke="#14699C" stroke-width="1.3"/>' +
        '<rect x="14.5" y="11.5" width="47.7" height="44.6" rx="1.6" fill="#38B2F5" stroke="#1b80ba" stroke-width="0.6"/>' +
        gridSvg +
        // 10k pull-up resistor + red SMD power LED
        '<rect x="87" y="20" width="10.5" height="5.2" rx="0.6" fill="#181c22" stroke="#cbd5e1" stroke-width="0.45"/><text x="92.25" y="23.7" text-anchor="middle" font-size="2.9" font-weight="700" fill="#f8fafc">103</text>' +
        '<rect x="87" y="42.5" width="9.5" height="5.2" rx="0.6" fill="#f8fafc" stroke="#64748b" stroke-width="0.45"/><rect x="89.2" y="43.6" width="5.1" height="3.0" fill="#ef4444"/>' +
        '<text x="76" y="17.5" text-anchor="middle" font-size="4.8" font-weight="800" fill="#ffffff">DHT11</text>' +
        '<text x="76" y="51.5" text-anchor="middle" font-size="3.4" font-weight="700" fill="#bfdbfe">±2°C · 5%RH</text>' +
        // Right 3-pin labels + 90° male header
        '<text x="103.5" y="25" text-anchor="end" dominant-baseline="central" font-size="3.8" font-weight="800" fill="#fde68a">+</text>' +
        '<text x="103.5" y="34" text-anchor="end" dominant-baseline="central" font-size="3.4" font-weight="800" fill="#f8fafc">OUT</text>' +
        '<text x="103.5" y="43" text-anchor="end" dominant-baseline="central" font-size="4.2" font-weight="800" fill="#cbd5e1">−</text>' +
        '<rect x="106.5" y="19.5" width="8.5" height="29" rx="0.8" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.6"/>' +
        '<rect x="115" y="23.2" width="21" height="3.6" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="115" y="32.2" width="21" height="3.6" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="115" y="41.2" width="21" height="3.6" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      return {
        kind: 'dht11', name: 'DHT11 온습도', shortName: 'DHT11', category: 'sensor', badge: '3.3~5V · 1-Wire',
        w: 144, h: 68, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    sht31: (function () {
      var pins = [
        { id:'VIN', label:'VIN (VCC)', x:26, y:72, role:'power_5v', voltage:'2.4~5.5V', side:'bottom', pinStyle:'male_pin', protocol:'DC 2.4V~5.5V 전원 입력 (3.3V·5V 호환)' },
        { id:'GND', label:'GND',       x:38, y:72, role:'gnd',      voltage:'0V',       side:'bottom', pinStyle:'male_pin', protocol:'0V 공통 접지' },
        { id:'SCL', label:'SCL',       x:50, y:72, role:'i2c_scl',  voltage:'3.3/5V',   side:'bottom', pinStyle:'male_pin', protocol:'I2C 클럭 (기본 주소 0x44, ADR=HIGH 시 0x45)' },
        { id:'SDA', label:'SDA',       x:62, y:72, role:'i2c_sda',  voltage:'3.3/5V',   side:'bottom', pinStyle:'male_pin', protocol:'I2C 데이터 (고정밀 ±0.2°C / ±2% RH)' }
      ];
      var svgCache =
        '<defs><linearGradient id="sht31-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6B3499"/><stop offset="100%" stop-color="#4A216E"/></linearGradient></defs>' +
        '<rect x="13" y="8" width="62" height="54" rx="5.5" fill="url(#sht31-pcb)" stroke="#2F1347" stroke-width="1.6"/>' +
        // 2 M2.5 gold-ring mounting holes
        '<circle cx="21" cy="16" r="4.2" fill="#D4AF37" stroke="#8a6f24" stroke-width="0.6"/><circle cx="21" cy="16" r="2.4" fill="#fff"/>' +
        '<circle cx="67" cy="16" r="4.2" fill="#D4AF37" stroke="#8a6f24" stroke-width="0.6"/><circle cx="67" cy="16" r="2.4" fill="#fff"/>' +
        '<text x="44" y="16.5" text-anchor="middle" dominant-baseline="central" font-size="6.0" font-weight="800" fill="#ffffff">SHT31-D</text>' +
        // Pull-up resistors + bypass cap
        '<rect x="20" y="31" width="9" height="4.8" rx="0.5" fill="#181c22" stroke="#cbd5e1" stroke-width="0.4"/><text x="24.5" y="34.4" text-anchor="middle" font-size="2.5" font-weight="700" fill="#f8fafc">103</text>' +
        '<rect x="59" y="31" width="9" height="4.8" rx="0.5" fill="#181c22" stroke="#cbd5e1" stroke-width="0.4"/><text x="63.5" y="34.4" text-anchor="middle" font-size="2.5" font-weight="700" fill="#f8fafc">103</text>' +
        '<rect x="22" y="40" width="7" height="4.2" rx="0.4" fill="#c9a27b" stroke="#6b5239" stroke-width="0.35"/>' +
        // SHT31-D MEMS chip with white PTFE filter membrane window
        '<rect x="36.5" y="29.5" width="15" height="15" rx="1.2" fill="#1b1f24" stroke="#64748b" stroke-width="0.6"/>' +
        '<rect x="39.5" y="32.5" width="9" height="9" rx="1.0" fill="#e9ecef" stroke="#94a3b8" stroke-width="0.5"/>' +
        '<rect x="41.2" y="34.2" width="5.6" height="5.6" rx="0.5" fill="#f8fafc"/>' +
        // Aux ADR / ALR pad hints
        '<circle cx="19" cy="52" r="2.0" fill="#d8e0e8"/><text x="19" y="47.5" text-anchor="middle" font-size="2.6" font-weight="700" fill="#e9d5ff">ADR</text>' +
        '<circle cx="69" cy="52" r="2.0" fill="#d8e0e8"/><text x="69" y="47.5" text-anchor="middle" font-size="2.6" font-weight="700" fill="#e9d5ff">ALR</text>' +
        // Bottom 4-pin header labels + protruding pins
        '<text x="26" y="53" text-anchor="middle" font-size="3.1" font-weight="800" fill="#fde68a">VIN</text>' +
        '<text x="38" y="53" text-anchor="middle" font-size="3.1" font-weight="800" fill="#f8fafc">GND</text>' +
        '<text x="50" y="53" text-anchor="middle" font-size="3.1" font-weight="800" fill="#f8fafc">SCL</text>' +
        '<text x="62" y="53" text-anchor="middle" font-size="3.1" font-weight="800" fill="#f8fafc">SDA</text>' +
        '<rect x="20" y="56.5" width="48" height="6.8" rx="0.8" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.55"/>' +
        '<rect x="24.2" y="63.3" width="3.6" height="10.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="36.2" y="63.3" width="3.6" height="10.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="48.2" y="63.3" width="3.6" height="10.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="60.2" y="63.3" width="3.6" height="10.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      return {
        kind: 'sht31', name: 'SHT31 정밀 온습도', shortName: 'SHT31', category: 'sensor', badge: 'I2C 0x44 · ±0.2°C',
        w: 88, h: 80, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    ntc10k: (function () {
      var pins = [
        { id:'VCC', label:'VCC', x:148, y:19.8, role:'power_5v', voltage:'3.3~5V', side:'right', pinStyle:'male_pin', protocol:'DC 3.3V~5V 전원 입력' },
        { id:'GND', label:'GND', x:148, y:28.6, role:'gnd',      voltage:'0V',     side:'right', pinStyle:'male_pin', aliases:['LEAD_B'], protocol:'0V 공통 접지' },
        { id:'DO',  label:'DO',  x:148, y:37.4, role:'digital',  voltage:'3.3~5V', side:'right', pinStyle:'male_pin', optional:true, protocol:'임계 온도 초과 시 디지털 출력 (미연결 가능)' },
        { id:'AO',  label:'AO',  x:148, y:46.2, role:'analog',   voltage:'0~5V',   side:'right', pinStyle:'male_pin', aliases:['LEAD_A'], protocol:'온도 비례 아날로그 전압 출력 → 아두이노 A0~A15 연결, 스테인하트-하트(Steinhart-Hart) 공식 환산' }
      ];
      var svgCache =
        '<defs><linearGradient id="ntc-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#154496"/><stop offset="100%" stop-color="#0C2A61"/></linearGradient></defs>' +
        // Left axial leads + glossy teardrop NTC 10k bead
        '<line x1="16" y1="27" x2="29" y2="29" stroke="#cbd5e1" stroke-width="1.6"/>' +
        '<line x1="16" y1="39" x2="29" y2="37" stroke="#cbd5e1" stroke-width="1.6"/>' +
        '<ellipse cx="12.5" cy="33" rx="6.8" ry="8.4" fill="#1e3a5f" stroke="#0f172a" stroke-width="1.0"/>' +
        '<ellipse cx="10.2" cy="29.6" rx="2.0" ry="2.8" fill="#60a5fa" opacity="0.55"/>' +
        // Cobalt blue LM393 PCB (32 × 14 mm)
        '<rect x="27" y="9" width="104" height="48" rx="4.5" fill="url(#ntc-pcb)" stroke="#082452" stroke-width="1.6"/>' +
        // Center mounting hole
        '<circle cx="51" cy="33" r="5.6" fill="#cbd5e1" stroke="#64748b" stroke-width="0.55"/>' +
        '<circle cx="51" cy="33" r="3.4" fill="#ffffff"/>' +
        // Blue 3362 square trimmer potentiometer
        '<rect x="61" y="21" width="23" height="24" rx="1.6" fill="#1875D1" stroke="#0E4D8C" stroke-width="1"/>' +
        '<circle cx="72.5" cy="33" r="7.2" fill="#e9ecef" stroke="#0E4D8C" stroke-width="0.6"/>' +
        '<path d="M68.2,33 H76.8 M72.5,28.7 V37.3" stroke="#d97706" stroke-width="2.1" stroke-linecap="round"/>' +
        // 8-pin black LM393 IC
        '<g fill="#d5dce3"><rect x="92" y="22" width="2.2" height="2.0"/><rect x="92" y="27" width="2.2" height="2.0"/><rect x="92" y="32" width="2.2" height="2.0"/><rect x="92" y="37" width="2.2" height="2.0"/><rect x="106.8" y="22" width="2.2" height="2.0"/><rect x="106.8" y="27" width="2.2" height="2.0"/><rect x="106.8" y="32" width="2.2" height="2.0"/><rect x="106.8" y="37" width="2.2" height="2.0"/></g>' +
        '<rect x="94" y="19.5" width="13" height="22" rx="0.8" fill="#1a1e24" stroke="#495057" stroke-width="0.55"/>' +
        '<text x="100.5" y="30.5" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" fill="#cbd5e1" transform="rotate(-90 100.5 30.5)">LM393</text>' +
        // PWR & DO SMD LEDs
        '<rect x="90" y="46" width="8" height="4.4" rx="0.5" fill="#f8fafc"/><rect x="91.8" y="46.9" width="4.4" height="2.6" fill="#22c55e"/>' +
        '<rect x="102" y="46" width="8" height="4.4" rx="0.5" fill="#f8fafc"/><rect x="103.8" y="46.9" width="4.4" height="2.6" fill="#ef4444"/>' +
        '<text x="72.5" y="15.2" text-anchor="middle" font-size="4.2" font-weight="800" fill="#ffffff">NTC 10k</text>' +
        // Right 4-pin header labels + pins
        '<text x="121.5" y="19.8" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#fde68a">VCC</text>' +
        '<text x="121.5" y="28.6" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#f8fafc">GND</text>' +
        '<text x="121.5" y="37.4" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#f8fafc">DO</text>' +
        '<text x="121.5" y="46.2" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#e0f2fe">AO</text>' +
        '<rect x="123.5" y="14.5" width="7.8" height="37" rx="0.8" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.55"/>' +
        '<rect x="131.3" y="18.1" width="18.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="131.3" y="26.9" width="18.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="131.3" y="35.7" width="18.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="131.3" y="44.5" width="18.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      return {
        kind: 'ntc10k', name: 'NTC 10k 써미스터', shortName: 'NTC 10k', category: 'sensor', badge: '3.3~5V · AO/DO',
        w: 156, h: 66, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    bh1750: (function () {
      // YUROBOT BH1750 4-pin module (24 × 20 mm, 3.4 px/mm) — right pins top → bottom: SCL · SDA · VCC · GND
      var pins = [
        {
          id: 'SCL', label: 'SCL', x: 110.5, y: 25.0,
          role: 'i2c_scl', voltage: '3.3/5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'SCL: I2C 클럭 (Arduino Uno A5 / Mega D21 / Sensor Shield IIC-SCL / Raspberry Pi GPIO3)'
        },
        {
          id: 'SDA', label: 'SDA', x: 110.5, y: 33.7,
          role: 'i2c_sda', voltage: '3.3/5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'SDA: I2C 데이터 (Arduino Uno A4 / Mega D20 / Sensor Shield IIC-SDA / Raspberry Pi GPIO2)'
        },
        {
          id: 'VCC', label: 'VCC', x: 110.5, y: 42.3,
          role: 'power_5v', voltage: '3.3~5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'VCC: DC 3.3V ~ 5V 전원 입력 (보드 내 3.3V LDO 및 I2C 레벨 시프터 내장 — 아두이노 5V·라즈베리파이 3.3V 모두 호환)'
        },
        {
          id: 'GND', label: 'GND', x: 110.5, y: 51.0,
          role: 'gnd', voltage: '0V', side: 'right', pinStyle: 'male_pin',
          protocol: 'GND: 0V 공통 접지'
        }
      ];

      function renderSilverHole(cx, cy) {
        return '' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="6.6" fill="#C8CFD8" stroke="#8F99A6" stroke-width="0.6"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="4.6" fill="#f8fafc" stroke="#64748b" stroke-width="0.35"/>';
      }

      function renderChipRes(cx, cy, code) {
        var x = +(cx - 1.7).toFixed(2);
        var y = +(cy - 2.8).toFixed(2);
        return '' +
          '<rect x="' + x + '" y="' + y + '" width="3.4" height="5.6" rx="0.4" fill="#1b1f25" stroke="#3d444f" stroke-width="0.25"/>' +
          '<rect x="' + x + '" y="' + y + '" width="3.4" height="1.05" rx="0.2" fill="#d5dce3"/>' +
          '<rect x="' + x + '" y="' + (y + 4.55).toFixed(2) + '" width="3.4" height="1.05" rx="0.2" fill="#d5dce3"/>' +
          '<text x="' + cx + '" y="' + cy + '" text-anchor="middle" dominant-baseline="central" font-size="1.45" font-weight="700" font-family="monospace" fill="#d0d7de">' + code + '</text>';
      }

      function renderCerCap(cx, cy) {
        var x = +(cx - 1.6).toFixed(2);
        var y = +(cy - 2.7).toFixed(2);
        return '' +
          '<rect x="' + x + '" y="' + y + '" width="3.2" height="5.4" rx="0.4" fill="#b88652" stroke="#75522d" stroke-width="0.25"/>' +
          '<rect x="' + x + '" y="' + y + '" width="3.2" height="1.05" rx="0.2" fill="#d5dce3"/>' +
          '<rect x="' + x + '" y="' + (y + 4.35).toFixed(2) + '" width="3.2" height="1.05" rx="0.2" fill="#d5dce3"/>';
      }

      function renderSot23(cx, cy) {
        var x = +(cx - 2.0).toFixed(2);
        var y = +(cy - 3.2).toFixed(2);
        return '' +
          '<g fill="#d5dce3">' +
            '<rect x="' + (x - 1.0).toFixed(2) + '" y="' + (cy - 0.5).toFixed(2) + '" width="1.1" height="1.0"/>' +
            '<rect x="' + (x + 3.9).toFixed(2) + '" y="' + (cy - 2.3).toFixed(2) + '" width="1.1" height="1.0"/>' +
            '<rect x="' + (x + 3.9).toFixed(2) + '" y="' + (cy + 1.3).toFixed(2) + '" width="1.1" height="1.0"/>' +
          '</g>' +
          '<rect x="' + x + '" y="' + y + '" width="4.0" height="6.4" rx="0.4" fill="#171b21" stroke="#495057" stroke-width="0.3"/>' +
          '<circle cx="' + (x + 0.9).toFixed(2) + '" cy="' + (y + 1.0).toFixed(2) + '" r="0.35" fill="#868e96"/>';
      }

      var rows = [28.4, 38.0, 47.6];
      var smdSvg =
        renderChipRes(33.4, rows[0], '102') +
        renderCerCap(33.4, rows[1]) +
        renderChipRes(33.4, rows[2], '472') +
        renderChipRes(39.2, rows[0], '472') +
        renderChipRes(39.2, rows[1], '472') +
        renderCerCap(39.2, rows[2]) +
        renderSot23(46.4, rows[0]) +
        renderSot23(46.4, rows[1]) +
        renderSot23(46.4, rows[2]) +
        renderChipRes(53.6, rows[0], '472') +
        renderChipRes(53.6, rows[1], '472') +
        renderCerCap(53.6, rows[2]);

      var headerRows = [
        { label: 'SCL', y: 25.0 },
        { label: 'SDA', y: 33.7 },
        { label: 'VCC', y: 42.3 },
        { label: 'GND', y: 51.0 }
      ];
      var pinLabelsSvg = headerRows.map(function (r) {
        return '' +
          '<text x="71.6" y="' + r.y + '" text-anchor="end" dominant-baseline="central" font-size="4.2" font-weight="800" font-family="sans-serif" fill="#eef2f6">' + r.label + '</text>' +
          '<line x1="73.8" y1="' + (r.y - 2.6).toFixed(2) + '" x2="73.8" y2="' + (r.y + 2.6).toFixed(2) + '" stroke="#eef2f6" stroke-width="0.65" stroke-linecap="round"/>';
      }).join('');

      var malePinsSvg = headerRows.map(function (r) {
        var py = +(r.y - 1.2).toFixed(2);
        return '' +
          '<polygon points="84.6,' + py + ' 113.0,' + py + ' 114.5,' + r.y + ' 113.0,' + (py + 2.4).toFixed(2) + ' 84.6,' + (py + 2.4).toFixed(2) + '" fill="url(#bh1750-gold-pin)" stroke="#8c7538" stroke-width="0.35"/>';
      }).join('');

      // YUROBOT white vector logo (squared-rounded U, robot-face O) within x: 12.0..55.0, y: 58.6..66.8
      var yurobotSvg =
        '<g transform="translate(12.2, 59.0)" fill="none" stroke="#eef2f6" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">' +
          /* Y */
          '<path d="M0.4,0.4 L2.6,3.7 L4.8,0.4 M2.6,3.7 L2.6,7.0"/>' +
          /* U (squared-rounded) */
          '<path d="M6.8,0.4 L6.8,5.6 Q6.8,7.0 8.2,7.0 L9.8,7.0 Q11.2,7.0 11.2,5.6 L11.2,0.4"/>' +
          /* R */
          '<path d="M13.4,7.0 L13.4,0.4 L16.2,0.4 Q17.6,0.4 17.6,2.1 Q17.6,3.8 16.2,3.8 L13.4,3.8 M15.6,3.8 L17.6,7.0"/>' +
          /* O (robot face) */
          '<rect x="19.6" y="0.4" width="5.2" height="6.6" rx="2.3"/>' +
          '<circle cx="21.3" cy="2.8" r="0.55" fill="#eef2f6" stroke="none"/>' +
          '<circle cx="23.1" cy="2.8" r="0.55" fill="#eef2f6" stroke="none"/>' +
          '<path d="M21.0,4.8 Q22.2,5.7 23.4,4.8" stroke-width="0.8"/>' +
          /* B */
          '<path d="M26.9,7.0 L26.9,0.4 L29.7,0.4 Q31.1,0.4 31.1,2.0 Q31.1,3.5 29.5,3.6 L26.9,3.6 M29.5,3.6 Q31.3,3.7 31.3,5.3 Q31.3,7.0 29.7,7.0 L26.9,7.0"/>' +
          /* O */
          '<rect x="33.3" y="0.4" width="4.8" height="6.6" rx="2.3"/>' +
          /* T */
          '<path d="M39.6,0.4 L43.4,0.4 M41.5,0.4 L41.5,7.0"/>' +
        '</g>';

      var bhSvgCache =
        '<defs>' +
          '<linearGradient id="bh1750-gold-pin" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#EAD798"/>' +
            '<stop offset="45%" stop-color="#D4BE7A"/>' +
            '<stop offset="100%" stop-color="#A89150"/>' +
          '</linearGradient>' +
          '<linearGradient id="bh1750-die-grad" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#4e627a"/>' +
            '<stop offset="45%" stop-color="#1b2633"/>' +
            '<stop offset="100%" stop-color="#0d1117"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 1. Glossy jet-black rounded PCB (24 × 20 mm, r = 2.5 mm) */
        '<rect x="4" y="4" width="81.6" height="68" rx="8.5" ry="8.5" fill="#14161A" stroke="#060709" stroke-width="1.5"/>' +
        /* Subtle dark-gray PCB traces */
        '<g fill="none" stroke="#242830" stroke-width="1.0" stroke-linecap="round">' +
          '<path d="M22 36 H31 M22 44 H31 M36 28 H43 M36 38 H43 M36 48 H43"/>' +
          '<path d="M49 28 H59 V25 H76 M49 38 H59 V34 H76 M56 42 H76 M56 51 H76"/>' +
        '</g>' +
        /* 2. Two smooth silver/tin M3 mounting holes (no gold via-rings) */
        renderSilverHole(66.8, 13.4) +
        renderSilverHole(66.8, 62.6) +
        /* 3. Left-top horizontal white lightbulb icon (x: 8.5..27.6, y: 9.5..23.5) */
        '<g fill="none" stroke="#eef2f6" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round">' +
          /* 5 short light rays on left */
          '<line x1="8.8" y1="16.5" x2="11.0" y2="16.5"/>' +
          '<line x1="10.1" y1="12.6" x2="11.8" y2="13.8"/>' +
          '<line x1="10.1" y1="20.4" x2="11.8" y2="19.2"/>' +
          '<line x1="13.1" y1="10.0" x2="14.1" y2="11.7"/>' +
          '<line x1="13.1" y1="23.0" x2="14.1" y2="21.3"/>' +
          /* glass globe + tapered neck */
          '<path d="M21.0,13.9 A4.4,4.4 0 1,0 21.0,19.1 L23.5,18.7 L23.5,14.3 Z"/>' +
          /* internal C filament */
          '<path d="M18.6,14.7 A2.0,2.0 0 1,0 18.6,18.3" stroke-width="0.8"/>' +
          /* screw base threads & rounded contact tip */
          '<line x1="24.5" y1="14.2" x2="24.5" y2="18.8"/>' +
          '<line x1="25.6" y1="14.5" x2="25.6" y2="18.5"/>' +
          '<path d="M26.4,15.3 A1.2,1.2 0 0,1 26.4,17.7"/>' +
        '</g>' +
        /* 4. Left-mid bold white circle + BH1750FVI 6-pin WSOF6 optical sensor chip */
        '<circle cx="17.2" cy="40.0" r="10.6" fill="#14161A" stroke="#eef2f6" stroke-width="1.5"/>' +
        '<g fill="#d5dce3">' +
          '<rect x="14.9" y="33.4" width="1.1" height="1.5"/>' +
          '<rect x="16.65" y="33.4" width="1.1" height="1.5"/>' +
          '<rect x="18.4" y="33.4" width="1.1" height="1.5"/>' +
          '<rect x="14.9" y="45.1" width="1.1" height="1.5"/>' +
          '<rect x="16.65" y="45.1" width="1.1" height="1.5"/>' +
          '<rect x="18.4" y="45.1" width="1.1" height="1.5"/>' +
        '</g>' +
        '<rect x="14.4" y="34.8" width="5.6" height="10.4" rx="0.6" fill="#1e1917" stroke="#5a4d46" stroke-width="0.45"/>' +
        '<rect x="15.5" y="37.0" width="3.4" height="6.0" rx="0.3" fill="url(#bh1750-die-grad)" stroke="#6c757d" stroke-width="0.25"/>' +
        '<line x1="15.9" y1="37.7" x2="18.4" y2="40.2" stroke="#dcefff" stroke-opacity="0.45" stroke-width="0.45"/>' +
        /* 5. Top-center silkscreen BH1750 / Sensor */
        '<text x="43.5" y="10.6" text-anchor="middle" dominant-baseline="central" font-size="5.6" font-weight="800" font-family="sans-serif" fill="#eef2f6">BH1750</text>' +
        '<text x="43.5" y="18.6" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="700" font-family="sans-serif" fill="#eef2f6">Sensor</text>' +
        /* 6. Central 4-col × 3-row SMD array */
        smdSvg +
        /* 7. Bottom left~center YUROBOT logo */
        yurobotSvg +
        /* 8. Right pin labels & 4 short vertical white divider segments */
        pinLabelsSvg +
        /* 9. Right 1×4 black header base & 4 light-gold male pins */
        '<rect x="76.2" y="20.6" width="8.4" height="34.8" rx="0.8" fill="#1c2026" stroke="#3c434d" stroke-width="0.45"/>' +
        '<g stroke="#2d333c" stroke-width="0.5">' +
          '<line x1="76.5" y1="29.35" x2="84.3" y2="29.35"/>' +
          '<line x1="76.5" y1="38.0"  x2="84.3" y2="38.0"/>' +
          '<line x1="76.5" y1="46.65" x2="84.3" y2="46.65"/>' +
        '</g>' +
        malePinsSvg;

      var infoRegions = [
        {
          id: 'bh1750_addr',
          label: 'BH1750FVI 수광 칩 (0x23)',
          x: 6.0, y: 28.5, w: 22.5, h: 23.0,
          tooltip: '기본 I2C 주소: 0x23 (ADD 핀 미노출 모듈 — 다중 연결 시 I2C 멀티플렉서 필요)'
        },
        {
          id: 'bh1750_pin_order',
          label: 'BH1750 핀 배열 주의',
          x: 60.0, y: 20.5, w: 25.0, h: 35.0,
          tooltip: '핀 순서 주의: 이 모듈은 SCL-SDA-VCC-GND 순서이므로 Sensor Shield V5.0의 IIC 헤더(SCL-SDA-GND-VCC)에 일자 4핀 케이블로 그대로 꽂으면 VCC/GND가 뒤바뀜! 개별 점퍼선으로 교차 연결 필수'
        }
      ];

      return {
        kind: 'bh1750',
        name: 'BH1750 조도 센서',
        shortName: 'BH1750',
        category: 'sensor',
        badge: 'I2C 0x23 · 3.3~5V',
        w: 118,
        h: 76,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return bhSvgCache; }
      };
    })(),
    hcsr04: (function () {
      var pins = [
        { id:'VCC_5V', label:'VCC',  x:70,  y:88, role:'power_5v', voltage:'5V', side:'bottom', pinStyle:'male_pin', protocol:'DC 5V 전원 입력 (3.3V에서 오작동 가능)' },
        { id:'TRIG',   label:'Trig', x:80,  y:88, role:'digital',  voltage:'5V', side:'bottom', pinStyle:'male_pin', protocol:'초음파 발사 트리거 입력 (10µs HIGH 펄스 → 아두이노 디지털 출력 핀)' },
        { id:'ECHO',   label:'Echo', x:90,  y:88, role:'digital',  voltage:'5V', side:'bottom', pinStyle:'male_pin', protocol:'반사파 수신 출력 (5V 펄스 폭으로 거리 계산: 2~400 cm — 라즈베리파이 3.3V 직결 시 분압 저항 필수)' },
        { id:'GND',    label:'GND',  x:100, y:88, role:'gnd',      voltage:'0V', side:'bottom', pinStyle:'male_pin', protocol:'0V 공통 접지' }
      ];
      function renderTransducer(cx, cy, tag) {
        return '<circle cx="' + cx + '" cy="' + cy + '" r="27" fill="url(#hc-rim)" stroke="#495057" stroke-width="1.2"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="23.2" fill="url(#hc-mesh)" stroke="#64748b" stroke-width="0.7"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="10.5" fill="#181c22" opacity="0.62"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="5.5" fill="#2d333b" opacity="0.8"/>' +
          '<text x="' + (tag === 'T' ? cx - 31 : cx + 31) + '" y="' + (cy + 25) + '" text-anchor="middle" font-size="6.0" font-weight="800" fill="#ffffff">' + tag + '</text>';
      }
      var svgCache =
        '<defs>' +
          '<linearGradient id="hc-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#174596"/><stop offset="100%" stop-color="#0D2B61"/></linearGradient>' +
          '<linearGradient id="hc-rim" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#eef2f6"/><stop offset="50%" stop-color="#aeb8c4"/><stop offset="100%" stop-color="#6c757d"/></linearGradient>' +
          '<pattern id="hc-mesh" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#9aa4b0"/><circle cx="2" cy="2" r="1.2" fill="#2c323a"/></pattern>' +
        '</defs>' +
        '<rect x="8.5" y="7" width="153" height="68" rx="4.5" fill="url(#hc-pcb)" stroke="#082452" stroke-width="1.6"/>' +
        // 4 corner mounting holes
        '<circle cx="14.5" cy="13" r="3.4" fill="#cbd5e1"/><circle cx="14.5" cy="13" r="1.9" fill="#fff"/>' +
        '<circle cx="155.5" cy="13" r="3.4" fill="#cbd5e1"/><circle cx="155.5" cy="13" r="1.9" fill="#fff"/>' +
        '<circle cx="14.5" cy="69" r="3.4" fill="#cbd5e1"/><circle cx="14.5" cy="69" r="1.9" fill="#fff"/>' +
        '<circle cx="155.5" cy="69" r="3.4" fill="#cbd5e1"/><circle cx="155.5" cy="69" r="1.9" fill="#fff"/>' +
        // Two symmetric Ø16 mm ultrasonic transducers
        renderTransducer(46, 41, 'T') +
        renderTransducer(124, 41, 'R') +
        // Center oval 4.000 MHz crystal + HC-SR04 silkscreen
        '<rect x="77" y="13.5" width="16" height="30" rx="8" fill="url(#hc-rim)" stroke="#495057" stroke-width="0.9"/>' +
        '<text x="85" y="28.5" text-anchor="middle" dominant-baseline="central" font-size="3.4" font-weight="800" fill="#334155" transform="rotate(-90 85 28.5)">4.000MHz</text>' +
        '<text x="85" y="54.5" text-anchor="middle" font-size="5.6" font-weight="800" fill="#ffffff">HC-SR04</text>' +
        // Bottom 4-pin header labels + protruding pins
        '<text x="70" y="64" text-anchor="middle" font-size="3.0" font-weight="800" fill="#fde68a">Vcc</text>' +
        '<text x="80" y="64" text-anchor="middle" font-size="3.0" font-weight="800" fill="#f8fafc">Trig</text>' +
        '<text x="90" y="64" text-anchor="middle" font-size="3.0" font-weight="800" fill="#f8fafc">Echo</text>' +
        '<text x="100" y="64" text-anchor="middle" font-size="3.0" font-weight="800" fill="#cbd5e1">Gnd</text>' +
        '<rect x="65" y="68" width="40" height="7" rx="0.8" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.55"/>' +
        '<rect x="68.3" y="75" width="3.4" height="14.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="78.3" y="75" width="3.4" height="14.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="88.3" y="75" width="3.4" height="14.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="98.3" y="75" width="3.4" height="14.5" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      return {
        kind: 'hcsr04', name: 'HC-SR04 초음파', shortName: 'HC-SR04', category: 'sensor', badge: '5V · 2~400cm',
        w: 170, h: 96, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    rc522: (function () {
      var pins = [
        { id:'SDA_SS',  label:'SDA (SS)', x:34,  y:140, role:'spi',       voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'SPI Chip Select (Mega D53 / Uno D10) — 3.3V 로직 전용!' },
        { id:'SCK',     label:'SCK',      x:56,  y:140, role:'spi',       voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'SPI 클럭 (Mega D52 / Uno D13) — 3.3V 로직 전용!' },
        { id:'MOSI',    label:'MOSI',     x:78,  y:140, role:'spi',       voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'SPI MOSI (Mega D51 / Uno D11) — 3.3V 로직 전용!' },
        { id:'MISO',    label:'MISO',     x:100, y:140, role:'spi',       voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'SPI MISO (Mega D50 / Uno D12)' },
        { id:'IRQ',     label:'IRQ',      x:122, y:140, role:'digital',   voltage:'3.3V', maxV:3.3, optional:true, side:'bottom', pinStyle:'male_pin', protocol:'인터럽트 출력 (일반 사용 시 미연결 가능)' },
        { id:'GND',     label:'GND',      x:144, y:140, role:'gnd',       voltage:'0V',             side:'bottom', pinStyle:'male_pin', protocol:'0V 공통 접지' },
        { id:'RST',     label:'RST',      x:166, y:140, role:'digital',   voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'하드웨어 리셋 (아두이노 디지털 핀 연결, 3.3V 로직)' },
        { id:'VCC_3V3', label:'3.3V',     x:188, y:140, role:'power_3v3', voltage:'3.3V', maxV:3.3, side:'bottom', pinStyle:'male_pin', protocol:'반드시 3.3V 전원만 연결! 5V 연결 시 MFRC522 칩 즉시 파손' }
      ];
      var pinLbls = pins.map(function (p) {
        var txt = p.id === 'SDA_SS' ? 'SDA' : (p.id === 'VCC_3V3' ? '3.3V' : p.id);
        return '<text x="' + p.x + '" y="121.5" text-anchor="middle" font-size="4.4" font-weight="800" fill="' + (p.id === 'VCC_3V3' ? '#fca5a5' : '#f8fafc') + '">' + txt + '</text>' +
               '<rect x="' + (p.x - 1.9) + '" y="131.5" width="3.8" height="11" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      }).join('');
      var qfnPins = '';
      for (var qi = 0; qi < 8; qi++) {
        var off = 3.2 + qi * 3.1;
        qfnPins += '<rect x="' + (153 + off) + '" y="46.5" width="1.6" height="2.6" fill="#d8e0e8"/>' +
                   '<rect x="' + (153 + off) + '" y="76.9" width="1.6" height="2.6" fill="#d8e0e8"/>' +
                   '<rect x="150.5" y="' + (48 + off) + '" width="2.6" height="1.6" fill="#d8e0e8"/>' +
                   '<rect x="181.9" y="' + (48 + off) + '" width="2.6" height="1.6" fill="#d8e0e8"/>';
      }
      var svgCache =
        '<defs><linearGradient id="rc-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#154496"/><stop offset="100%" stop-color="#0C2A61"/></linearGradient></defs>' +
        '<rect x="10" y="6" width="204" height="126" rx="7" fill="url(#rc-pcb)" stroke="#082452" stroke-width="1.8"/>' +
        // 4 corner mounting holes
        '<circle cx="20" cy="16" r="5" fill="#cbd5e1"/><circle cx="20" cy="16" r="3.1" fill="#fff"/>' +
        '<circle cx="204" cy="16" r="5" fill="#cbd5e1"/><circle cx="204" cy="16" r="3.1" fill="#fff"/>' +
        '<circle cx="20" cy="120" r="5" fill="#cbd5e1"/><circle cx="20" cy="120" r="3.1" fill="#fff"/>' +
        '<circle cx="204" cy="120" r="5" fill="#cbd5e1"/><circle cx="204" cy="120" r="3.1" fill="#fff"/>' +
        // 4-turn square spiral 13.56 MHz PCB coil antenna (left ~60%)
        '<g fill="none" stroke="#60a5fa" stroke-width="2.1" opacity="0.85">' +
          '<rect x="28" y="20" width="102" height="84" rx="7"/>' +
          '<rect x="34" y="26" width="90" height="72" rx="5.5"/>' +
          '<rect x="40" y="32" width="78" height="60" rx="4.5"/>' +
          '<rect x="46" y="38" width="66" height="48" rx="3.5"/>' +
        '</g>' +
        // White RF wave icon + RFID-RC522 silkscreen + 3.3V warning
        '<g fill="none" stroke="#ffffff" stroke-width="2.0" stroke-linecap="round">' +
          '<path d="M68,61 A15,15 0 0,1 90,61"/>' +
          '<path d="M72.5,65.5 A9.5,9.5 0 0,1 85.5,65.5"/>' +
        '</g>' +
        '<circle cx="79" cy="69" r="2.2" fill="#ffffff"/>' +
        '<text x="79" y="51" text-anchor="middle" font-size="8.0" font-weight="800" fill="#ffffff">RFID-RC522</text>' +
        '<rect x="55" y="75" width="48" height="10" rx="2.5" fill="#7f1d1d" stroke="#fca5a5" stroke-width="0.6"/>' +
        '<text x="79" y="80" text-anchor="middle" dominant-baseline="central" font-size="4.6" font-weight="800" fill="#fef08a">3.3V ONLY</text>' +
        // Right circuitry: 32-pin QFN MFRC522 + 27.12 MHz crystal + red LED
        qfnPins +
        '<rect x="153" y="49" width="29" height="28" rx="1.6" fill="#181c22" stroke="#475569" stroke-width="0.7"/>' +
        '<text x="167.5" y="61" text-anchor="middle" font-size="4.2" font-weight="700" fill="#cbd5e1">MFRC522</text>' +
        '<text x="167.5" y="67.5" text-anchor="middle" font-size="3.2" fill="#94a3b8">13.56MHz</text>' +
        '<rect x="148" y="22" width="38" height="16" rx="8" fill="#d8e0e8" stroke="#64748b" stroke-width="0.9"/>' +
        '<text x="167" y="30" text-anchor="middle" dominant-baseline="central" font-size="3.8" font-weight="800" fill="#334155">27.12MHz</text>' +
        '<rect x="190" y="92" width="11" height="6" rx="0.7" fill="#f8fafc"/><rect x="192.5" y="93.3" width="6" height="3.4" fill="#ef4444"/>' +
        '<text x="195.5" y="89" text-anchor="middle" font-size="3.3" font-weight="700" fill="#fca5a5">PWR</text>' +
        // Bottom 8-pin header bar
        '<rect x="27" y="125" width="168" height="7" rx="0.9" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.6"/>' +
        pinLbls;
      return {
        kind: 'rc522', name: 'RC522 RFID 리더', shortName: 'RC522', category: 'sensor', badge: '3.3V 전용 · SPI',
        w: 224, h: 150, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    reed_sw: (function () {
      var pins = [
        { id:'VCC', label:'VCC', x:146, y:22.5, role:'power_5v', voltage:'3.3~5V', side:'right', pinStyle:'male_pin', protocol:'DC 3.3V~5V 전원 입력' },
        { id:'GND', label:'GND', x:146, y:32.0, role:'gnd',      voltage:'0V',     side:'right', pinStyle:'male_pin', aliases:['SW_2'], protocol:'0V 공통 접지' },
        { id:'DO',  label:'DO',  x:146, y:41.5, role:'digital',  voltage:'3.3~5V', side:'right', pinStyle:'male_pin', aliases:['SW_1'], protocol:'자석(출입문 닫힘) 감지 시 LOW 출력 → 아두이노 디지털 입력 핀 (클린룸 도어 개폐 인터록용)' }
      ];
      var svgCache =
        '<defs>' +
          '<linearGradient id="reed-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#154496"/><stop offset="100%" stop-color="#0C2A61"/></linearGradient>' +
          '<linearGradient id="reed-glass" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.92"/><stop offset="50%" stop-color="#bae6fd" stop-opacity="0.45"/><stop offset="100%" stop-color="#7dd3fc" stop-opacity="0.72"/></linearGradient>' +
        '</defs>' +
        // Left protruding glass magnetic reed tube + overlapping silver blades
        '<line x1="25" y1="32" x2="35" y2="32" stroke="#cbd5e1" stroke-width="1.8"/>' +
        '<rect x="6" y="25" width="22" height="14" rx="7" fill="url(#reed-glass)" stroke="#64748b" stroke-width="0.9"/>' +
        '<line x1="6" y1="32" x2="19.5" y2="30.8" stroke="#e2e8f0" stroke-width="1.6"/>' +
        '<line x1="28" y1="32" x2="14.5" y2="33.2" stroke="#94a3b8" stroke-width="1.6"/>' +
        '<line x1="10" y1="27.5" x2="22" y2="27.5" stroke="#ffffff" stroke-width="0.8" opacity="0.85"/>' +
        // Cobalt blue PCB (32 × 14 mm)
        '<rect x="31" y="9" width="99" height="46" rx="4.5" fill="url(#reed-pcb)" stroke="#082452" stroke-width="1.6"/>' +
        '<circle cx="52" cy="32" r="5.4" fill="#cbd5e1" stroke="#64748b" stroke-width="0.55"/>' +
        '<circle cx="52" cy="32" r="3.3" fill="#ffffff"/>' +
        // Blue 103 trimmer pot + 8-pin LM393 IC
        '<rect x="62" y="20" width="22" height="24" rx="1.6" fill="#1875D1" stroke="#0E4D8C" stroke-width="1"/>' +
        '<circle cx="73" cy="32" r="6.8" fill="#e9ecef" stroke="#0E4D8C" stroke-width="0.6"/>' +
        '<path d="M68.8,32 H77.2 M73,27.8 V36.2" stroke="#d97706" stroke-width="2.0" stroke-linecap="round"/>' +
        '<g fill="#d5dce3"><rect x="91" y="21.5" width="2.2" height="2"/><rect x="91" y="26.5" width="2.2" height="2"/><rect x="91" y="31.5" width="2.2" height="2"/><rect x="91" y="36.5" width="2.2" height="2"/><rect x="105.8" y="21.5" width="2.2" height="2"/><rect x="105.8" y="26.5" width="2.2" height="2"/><rect x="105.8" y="31.5" width="2.2" height="2"/><rect x="105.8" y="36.5" width="2.2" height="2"/></g>' +
        '<rect x="93" y="19" width="13" height="22" rx="0.8" fill="#1a1e24" stroke="#495057" stroke-width="0.55"/>' +
        '<text x="99.5" y="30" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" fill="#cbd5e1" transform="rotate(-90 99.5 30)">LM393</text>' +
        '<rect x="90" y="45" width="7.8" height="4.2" rx="0.5" fill="#f8fafc"/><rect x="91.7" y="45.8" width="4.4" height="2.6" fill="#22c55e"/>' +
        '<rect x="101.5" y="45" width="7.8" height="4.2" rx="0.5" fill="#f8fafc"/><rect x="103.2" y="45.8" width="4.4" height="2.6" fill="#ef4444"/>' +
        '<text x="73" y="15.0" text-anchor="middle" font-size="4.3" font-weight="800" fill="#ffffff">REED SW</text>' +
        // Right 3-pin labels + header
        '<text x="120.5" y="22.5" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#fde68a">VCC</text>' +
        '<text x="120.5" y="32.0" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#f8fafc">GND</text>' +
        '<text x="120.5" y="41.5" text-anchor="end" dominant-baseline="central" font-size="3.3" font-weight="800" fill="#e0f2fe">DO</text>' +
        '<rect x="122.5" y="17.5" width="7.8" height="29" rx="0.8" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.55"/>' +
        '<rect x="130.3" y="20.8" width="17.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="130.3" y="30.3" width="17.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>' +
        '<rect x="130.3" y="39.8" width="17.7" height="3.4" rx="0.4" fill="#d8e0e8" stroke="#475569" stroke-width="0.35"/>';
      return {
        kind: 'reed_sw', name: '도어 리드 스위치', shortName: '리드 스위치', category: 'sensor', badge: '3.3~5V · 인터록',
        w: 154, h: 64, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    ov5647: {
      kind: 'ov5647', name: 'OV5647 카메라', shortName: 'OV5647', category: 'sensor', badge: 'Pi CSI',
      w: 96, h: 86,
      pins: [
        { id:'CSI', label:'CSI', x:48, y:78, role:'csi', voltage:'3.3V', protocol:'CSI 리본', maxV:3.3, side:'bottom' }
      ],
      svg: function () {
        return '<rect x="12" y="8" width="72" height="68" rx="6" fill="#2f9e44" stroke="#1b5e28" stroke-width="2"/>' +
          '<rect x="30" y="22" width="36" height="36" rx="4" fill="#212529"/>' +
          '<circle cx="48" cy="40" r="12" fill="#495057" stroke="#adb5bd" stroke-width="2"/>' +
          '<circle cx="48" cy="40" r="5" fill="#1971c2"/>' +
          '<text x="48" y="69" text-anchor="middle" font-size="7" font-weight="700" fill="#fff">OV5647</text>';
      }
    },
    sound_dfr0034: (function () {
      // Gravity 3-Pin (JST PH2.0-3P) top → bottom: GND(3) · VCC(2) · A/OUT(1)
      var pins = [
        {
          id: 'GND', label: 'GND (3)', x: 108.0, y: 34.9,
          role: 'gnd', voltage: '0V', side: 'right', pinStyle: 'male_pin',
          protocol: 'Pin 3 (GND, 검정선): 0V 공통 접지'
        },
        {
          id: 'VCC', label: 'VCC (2)', x: 108.0, y: 43.4,
          role: 'power_5v', voltage: '3.3~5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'Pin 2 (VCC, 빨강선): DC 3.3V ~ 5V 전원 입력 (아두이노 5V 권장)'
        },
        {
          id: 'AOUT', label: 'A / OUT (1)', x: 108.0, y: 51.9,
          role: 'analog', voltage: '0~5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'Pin 1 (Analog Signal, 파랑/녹색선): 주변 소음·음압 크기에 비례한 아날로그 전압 출력 → 아두이노 A0~A5 연결 (Sensor Shield V5.0의 G·V·S 아날로그 헤더와 핀 순서 일치)'
        }
      ];

      function renderGoldViaHole(cx, cy) {
        var out =
          '<circle cx="' + cx + '" cy="' + cy + '" r="8.4" fill="#C8B372" stroke="#9C8544" stroke-width="0.7"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="5.1" fill="#f8fafc"/>';
        for (var i = 0; i < 8; i++) {
          var a = (i / 8) * Math.PI * 2;
          var vx = +(cx + Math.cos(a) * 6.8).toFixed(2);
          var vy = +(cy + Math.sin(a) * 6.8).toFixed(2);
          out += '<circle cx="' + vx + '" cy="' + vy + '" r="0.85" fill="#14161A" stroke="#7d682d" stroke-width="0.25"/>';
        }
        return out;
      }

      function renderTantalum(x, y) {
        return '' +
          '<rect x="' + x + '" y="' + y + '" width="11.5" height="5.8" rx="0.7" fill="#D8A334" stroke="#9E7218" stroke-width="0.55"/>' +
          '<rect x="' + (x + 8.9).toFixed(2) + '" y="' + (y + 0.3).toFixed(2) + '" width="2.3" height="5.2" fill="#8C5E12"/>' +
          '<text x="' + (x + 4.4).toFixed(2) + '" y="' + (y + 3.0).toFixed(2) + '" text-anchor="middle" dominant-baseline="central" font-size="2.3" font-weight="700" font-family="monospace" fill="#5e3e08">+475C</text>';
      }

      var pillLabels = [
        { y: 34.9, t: 'GND' },
        { y: 43.4, t: 'VCC' },
        { y: 51.9, t: 'A (OUT)' }
      ];
      var pillsSvg = pillLabels.map(function (p) {
        return '<rect x="118.5" y="' + (p.y - 3.3).toFixed(2) + '" width="22.0" height="6.6" rx="1.4" fill="#1e242c" stroke="#94a3b8" stroke-width="0.45"/>' +
          '<text x="129.5" y="' + p.y + '" text-anchor="middle" dominant-baseline="central" font-size="3.8" font-weight="800" font-family="sans-serif" fill="#f8fafc">' + p.t + '</text>';
      }).join('');

      var soundSvgCache =
        '<defs>' +
          '<linearGradient id="dfr0034-mic-grad" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#8C96A2"/>' +
            '<stop offset="28%" stop-color="#F1F5F9"/>' +
            '<stop offset="62%" stop-color="#B4BEC9"/>' +
            '<stop offset="100%" stop-color="#697380"/>' +
          '</linearGradient>' +
        '</defs>' +
        /* 1. Jet-black rounded PCB (30 × 22 mm, r=2.5 mm) with left center U-notch (11 × 8 mm) */
        '<path d="M22.5 6.0 H107.5 A8.5 8.5 0 0 1 116.0 14.5 V72.3 A8.5 8.5 0 0 1 107.5 80.8 H22.5 A8.5 8.5 0 0 1 14.0 72.3 V62.1 H41.2 V24.7 H14.0 V14.5 A8.5 8.5 0 0 1 22.5 6.0 Z" fill="#14161A" stroke="#060709" stroke-width="1.5" stroke-linejoin="round"/>' +
        /* Subtle dark-gray PCB traces */
        '<g fill="none" stroke="#242830" stroke-width="1.2" stroke-linecap="round">' +
          '<path d="M41 36 H50 M41 50 H50 M63 38 H77 M63 43 H77 M63 49 H77"/>' +
          '<path d="M54 24 V34 M50 56 V66 H85"/>' +
        '</g>' +
        /* 2 ENIG gold 8-via M3 mounting holes */
        renderGoldViaHole(71.12, 20.96) +
        renderGoldViaHole(71.12, 65.84) +
        /* 2. Left horizontal cylindrical electret condenser mic (Ø 9.7 mm) */
        '<rect x="35.5" y="34.9" width="6.2" height="3.2" fill="#d5dce3" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="35.5" y="48.7" width="6.2" height="3.2" fill="#d5dce3" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="8.2" y="26.9" width="27.3" height="33.0" rx="1.6" fill="url(#dfr0034-mic-grad)" stroke="#495057" stroke-width="0.8"/>' +
        '<rect x="5.8" y="27.4" width="2.8" height="32.0" rx="0.8" fill="#141518" stroke="#2b303a" stroke-width="0.4"/>' +
        '<text x="40.5" y="30.5" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#e9ecef">+</text>' +
        /* 3. Left-top silkscreen */
        '<circle cx="19.5" cy="18.6" r="1.4" fill="#eef2f6"/>' +
        '<text x="23.0" y="11.8" text-anchor="start" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#eef2f6">Analog Sound</text>' +
        '<text x="23.0" y="18.6" text-anchor="start" dominant-baseline="central" font-size="4.4" font-weight="700" font-family="sans-serif" fill="#eef2f6">Sensor V2.2</text>' +
        /* 3b. Left-bottom DFRobot white robot face icon */
        '<g fill="none" stroke="#eef2f6" stroke-width="1.05" stroke-linecap="round" stroke-linejoin="round">' +
          '<line x1="29.5" y1="64.0" x2="29.5" y2="66.8"/>' +
          '<circle cx="29.5" cy="63.4" r="0.9" fill="#eef2f6" stroke="none"/>' +
          '<polygon points="24.5,67.5 34.5,67.5 36.2,71.0 34.5,74.8 24.5,74.8 22.8,71.0"/>' +
          '<line x1="20.6" y1="71.0" x2="22.8" y2="71.0"/><line x1="36.2" y1="71.0" x2="38.4" y2="71.0"/>' +
          '<circle cx="27.2" cy="70.2" r="0.9" fill="#eef2f6" stroke="none"/>' +
          '<circle cx="31.8" cy="70.2" r="0.9" fill="#eef2f6" stroke="none"/>' +
          '<path d="M27.4 72.4 Q29.5 74.1 31.6 72.4"/>' +
        '</g>' +
        /* 4. Central amplifier circuitry: 8-pin SOIC Op-Amp + 2 yellow tantalum caps + SMDs */
        '<g fill="#d5dce3">' +
          '<rect x="47.8" y="36.6" width="2.2" height="1.8"/><rect x="47.8" y="40.6" width="2.2" height="1.8"/><rect x="47.8" y="44.6" width="2.2" height="1.8"/><rect x="47.8" y="48.6" width="2.2" height="1.8"/>' +
          '<rect x="63.0" y="36.6" width="2.2" height="1.8"/><rect x="63.0" y="40.6" width="2.2" height="1.8"/><rect x="63.0" y="44.6" width="2.2" height="1.8"/><rect x="63.0" y="48.6" width="2.2" height="1.8"/>' +
        '</g>' +
        '<rect x="50.0" y="34.5" width="13.0" height="17.8" rx="0.9" fill="#1e2228" stroke="#495057" stroke-width="0.6"/>' +
        '<circle cx="52.2" cy="36.8" r="0.8" fill="#868e96"/>' +
        renderTantalum(48.0, 24.8) +
        renderTantalum(44.0, 55.6) +
        /* Clean small SMD resistors / ceramic caps */
        '<rect x="43.5" y="40.0" width="2.8" height="4.8" fill="#1a1e24" stroke="#adb5bd" stroke-width="0.3"/>' +
        '<rect x="43.5" y="46.6" width="2.8" height="4.8" fill="#c9a27b" stroke="#6b5239" stroke-width="0.3"/>' +
        '<rect x="68.5" y="39.8" width="5.2" height="2.8" fill="#1a1e24" stroke="#adb5bd" stroke-width="0.3"/>' +
        '<rect x="68.5" y="45.2" width="5.2" height="2.8" fill="#1a1e24" stroke="#adb5bd" stroke-width="0.3"/>' +
        /* 5. Right-top ear & 2 downward sound wave arcs icon */
        '<g fill="none" stroke="#eef2f6" stroke-width="1.05" stroke-linecap="round">' +
          '<path d="M90.5 14.5 C90.5 10.6 96.5 10.6 96.5 14.8 C96.5 17.5 93.8 18.0 93.8 20.0 C93.8 21.4 91.5 21.8 90.8 20.4"/>' +
          '<path d="M92.3 14.5 C92.3 12.6 94.8 12.6 94.8 14.8 C94.8 16.0 93.4 16.5 93.0 17.6"/>' +
          '<path d="M87.8 22.0 Q93.5 24.4 99.2 22.0"/>' +
          '<path d="M86.2 24.0 Q93.5 26.8 100.8 24.0"/>' +
        '</g>' +
        /* 5b. Right-bottom white A analog badge */
        '<rect x="89.0" y="64.8" width="11.0" height="10.6" rx="1.6" fill="#eef2f6"/>' +
        '<text x="94.5" y="70.2" text-anchor="middle" dominant-baseline="central" font-size="7.2" font-weight="900" font-family="sans-serif" fill="#14161A">A</text>' +
        /* 5c. Right-center white 3-pin JST PH2.0-3P right-angle shrouded connector */
        '<g fill="#d5dce3" stroke="#64748b" stroke-width="0.35">' +
          '<rect x="77.5" y="33.8" width="4.8" height="2.2"/>' +
          '<rect x="77.5" y="42.3" width="4.8" height="2.2"/>' +
          '<rect x="77.5" y="50.8" width="4.8" height="2.2"/>' +
        '</g>' +
        '<rect x="82.0" y="27.0" width="30.0" height="32.8" rx="1.4" fill="#F2F4F7" stroke="#B8C0CC" stroke-width="0.95"/>' +
        '<rect x="83.6" y="28.6" width="26.8" height="29.6" rx="0.8" fill="none" stroke="#dce2e8" stroke-width="0.6"/>' +
        '<rect x="98.5" y="29.6" width="13.5" height="27.6" rx="0.6" fill="#2b303a"/>' +
        /* 3 metallic pins inside right recessed cavity */
        '<rect x="100.5" y="33.8" width="9.8" height="2.2" rx="0.3" fill="#e2e8f0" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="100.5" y="42.3" width="9.8" height="2.2" rx="0.3" fill="#e2e8f0" stroke="#64748b" stroke-width="0.35"/>' +
        '<rect x="100.5" y="50.8" width="9.8" height="2.2" rx="0.3" fill="#e2e8f0" stroke="#64748b" stroke-width="0.35"/>' +
        /* Right-side clear pill labels (GND · VCC · A (OUT)) */
        pillsSvg;

      var infoRegions = [
        {
          id: 'mic_capsule',
          label: '일렉트릿 마이크 (DFR0034)',
          x: 5.5, y: 26.5, w: 31.0, h: 34.0,
          tooltip: 'DFRobot Gravity 3-Pin (JST PH2.0) 아날로그 출력 전용 — 별도 가변저항/디지털 출력(DO) 없음, 코드에서 아날로그 값 변동폭(Peak-to-Peak)으로 소음 크기 측정'
        }
      ];

      return {
        kind: 'sound_dfr0034',
        name: 'Analog Sound Sensor V2.2 (DFRobot)',
        shortName: 'Sound V2.2',
        category: 'sensor',
        badge: '3.3~5V · Analog',
        w: 144,
        h: 86,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return soundSvgCache; }
      };
    })(),
    fan_120: (function () {
      var pins = [
        { id:'GND',  label:'GND',           x:38, y:122, role:'gnd',       voltage:'0V',  side:'bottom', pinStyle:'male_pin', protocol:'12V 전원 및 신호 공통 GND (반드시 아두이노 GND와 공통 접지)' },
        { id:'12V',  label:'+12V',          x:58, y:122, role:'power_12v', voltage:'12V', side:'bottom', pinStyle:'male_pin', protocol:'DC 12V 전용 전원 입력 (아두이노 5V 직결 불가 — 외부 12V 어댑터 연결)' },
        { id:'TACH', label:'TACH (Sense)',  x:78, y:122, role:'digital',   voltage:'5V',  side:'bottom', pinStyle:'male_pin', protocol:'회전수(RPM) 펄스 출력 (오픈 드레인, 아두이노 INPUT_PULLUP 디지털 핀 연결)' },
        { id:'PWM',  label:'PWM (Control)', x:98, y:122, role:'pwm',       voltage:'5V',  side:'bottom', pinStyle:'male_pin', protocol:'25kHz PWM 속도 제어 입력 (아두이노 PWM 핀 연결, 3.3V~5V 호환)' }
      ];
      var blades = '';
      for (var i = 0; i < 5; i++) {
        blades += '<path d="M68,54 C74,34 92,26 102,32 C100,44 86,52 74,56 Z" fill="#2d333b" stroke="#0d1117" stroke-width="0.9" transform="rotate(' + (i * 72) + ' 68 54)"/>';
      }
      var svgCache =
        '<rect x="18" y="4" width="100" height="100" rx="10" fill="#1C1F24" stroke="#0b0d11" stroke-width="1.8"/>' +
        // 4 corner mounting holes (105 mm spacing ratio)
        '<circle cx="27" cy="13" r="4.6" fill="#0d1117" stroke="#475569" stroke-width="0.8"/><circle cx="27" cy="13" r="2.7" fill="#fff"/>' +
        '<circle cx="109" cy="13" r="4.6" fill="#0d1117" stroke="#475569" stroke-width="0.8"/><circle cx="109" cy="13" r="2.7" fill="#fff"/>' +
        '<circle cx="27" cy="95" r="4.6" fill="#0d1117" stroke="#475569" stroke-width="0.8"/><circle cx="27" cy="95" r="2.7" fill="#fff"/>' +
        '<circle cx="109" cy="95" r="4.6" fill="#0d1117" stroke="#475569" stroke-width="0.8"/><circle cx="109" cy="95" r="2.7" fill="#fff"/>' +
        // Dark bore + rear 4 radial struts hint
        '<circle cx="68" cy="54" r="43" fill="#0f1216" stroke="#343a40" stroke-width="1.4"/>' +
        '<g stroke="#262b33" stroke-width="3.2"><line x1="68" y1="12" x2="68" y2="96"/><line x1="26" y1="54" x2="110" y2="54"/></g>' +
        // Outer pressure stabilizer ring + 5 swept matte-black blades
        blades +
        '<circle cx="68" cy="54" r="39.5" fill="none" stroke="#373e47" stroke-width="2.6"/>' +
        // Central hub with ARCTIC logo
        '<circle cx="68" cy="54" r="15.5" fill="#181c22" stroke="#495057" stroke-width="1.1"/>' +
        '<text x="68" y="52.5" text-anchor="middle" font-size="6.1" font-weight="800" letter-spacing="0.4" fill="#f8fafc">ARCTIC</text>' +
        '<text x="68" y="59.2" text-anchor="middle" font-size="4.0" font-weight="700" fill="#94a3b8">P12 Pro</text>' +
        // 4-wire black cable + 4-pin PWM connector
        '<path d="M38,104 V116 M58,104 V116 M78,104 V116 M98,104 V116" stroke="#1f242c" stroke-width="2.4"/>' +
        '<rect x="28" y="115" width="80" height="12" rx="1.6" fill="#212529" stroke="#0b0d11" stroke-width="0.9"/>' +
        '<text x="38" y="111.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#334155">GND</text>' +
        '<text x="58" y="111.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#1971c2">+12V</text>' +
        '<text x="78" y="111.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#2f9e44">TACH</text>' +
        '<text x="98" y="111.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#e8590c">PWM</text>';
      return {
        kind: 'fan_120', name: 'ARCTIC P12 Pro 팬', shortName: 'P12 Pro 팬', category: 'actuator', badge: '12V 4핀 PWM',
        w: 136, h: 132, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    fan_80: (function () {
      var pins = [
        { id:'VCC_5V', label:'VCC (+)', x:41, y:105, role:'power_5v', voltage:'5V', side:'bottom', pinStyle:'male_pin', protocol:'DC 팬 전원(+) — catalog 기준 5V (외부 5V 전원 또는 MOSFET OUT+ 연결)' },
        { id:'GND',    label:'GND (-)', x:61, y:105, role:'gnd',      voltage:'0V', side:'bottom', pinStyle:'male_pin', protocol:'DC 팬 전원(-) — MOSFET OUT- 또는 공통 GND 연결' },
        { id:'PWM',    label:'PWM',     x:81, y:105, role:'pwm',      voltage:'5V', optional:true, side:'bottom', pinStyle:'male_pin', protocol:'선택 제어 신호 (2선 5V 블로워 사용 시 미연결 가능)' }
      ];
      var blades = '';
      for (var i = 0; i < 12; i++) {
        blades += '<path d="M56,30 Q62,36 58,42" stroke="#94a3b8" stroke-width="1.8" fill="none" transform="rotate(' + (i * 30) + ' 56 50)"/>';
      }
      var svgCache =
        // Snail-scroll blower housing (80×80 mm proportion)
        '<path d="M22,50 A34,34 0 1,1 56,84 L106,84 L106,52 L90,52 A34,34 0 0,0 56,16 A34,34 0 0,0 22,50 Z" fill="#1E2228" stroke="#0b0d11" stroke-width="1.8" stroke-linejoin="round"/>' +
        // Exhaust duct lip
        '<rect x="98" y="52" width="12" height="32" rx="1.5" fill="#2b303a" stroke="#0b0d11" stroke-width="1.2"/>' +
        '<rect x="103" y="55" width="6" height="26" fill="#0f1216"/>' +
        // 3 mounting ears
        '<circle cx="23" cy="24" r="6" fill="#252a32" stroke="#0b0d11" stroke-width="1"/><circle cx="23" cy="24" r="2.7" fill="#fff"/>' +
        '<circle cx="90" cy="24" r="6" fill="#252a32" stroke="#0b0d11" stroke-width="1"/><circle cx="90" cy="24" r="2.7" fill="#fff"/>' +
        '<circle cx="32" cy="82" r="6" fill="#252a32" stroke="#0b0d11" stroke-width="1"/><circle cx="32" cy="82" r="2.7" fill="#fff"/>' +
        // Circular intake + multi-blade sirocco impeller
        '<circle cx="56" cy="50" r="24" fill="#0f1216" stroke="#3c434d" stroke-width="1.4"/>' +
        blades +
        '<circle cx="56" cy="50" r="10.5" fill="#181c22" stroke="#495057" stroke-width="0.9"/>' +
        '<text x="56" y="49" text-anchor="middle" font-size="3.9" font-weight="800" fill="#63e6be">80mm</text>' +
        '<text x="56" y="54.2" text-anchor="middle" font-size="3.0" font-weight="700" fill="#cbd5e1">5V BLOW</text>' +
        // 2+1 wire cable down to bottom connector
        '<path d="M41,84 V99" stroke="#e03131" stroke-width="2.4"/><path d="M61,84 V99" stroke="#1f242c" stroke-width="2.4"/><path d="M81,84 V99" stroke="#e8590c" stroke-width="1.6" stroke-dasharray="3 2"/>' +
        '<rect x="33" y="98" width="56" height="11" rx="1.6" fill="#212529" stroke="#0b0d11" stroke-width="0.8"/>' +
        '<text x="41" y="93.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#e03131">5V+</text>' +
        '<text x="61" y="93.5" text-anchor="middle" font-size="4.2" font-weight="800" fill="#334155">GND</text>' +
        '<text x="81" y="93.5" text-anchor="middle" font-size="4.0" font-weight="700" fill="#e8590c">PWM</text>';
      return {
        kind: 'fan_80', name: '80mm 5V 블로워 팬', shortName: '80mm 블로워', category: 'actuator', badge: '5V · 블로워',
        w: 122, h: 114, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    peltier_kit: (function () {
      var pins = [
        { id:'TEC+', label:'12V+ (빨강)', x:50, y:95, role:'load_out', voltage:'12V', side:'bottom', pinStyle:'male_pin', protocol:'DC 12V 고전류 입력 (최대 4~6A) — 반드시 별도 12V 10A 어댑터 및 MOSFET(HW-532) OUT+ 경유 연결' },
        { id:'TEC-', label:'12V- (검정)', x:92, y:95, role:'gnd',      voltage:'0V',  side:'bottom', pinStyle:'male_pin', protocol:'DC 12V 부하(-) — MOSFET(HW-532) OUT- 연결 (방열판 없이 5초 이상 통전 시 과열 파손 주의)' }
      ];
      var fins = '';
      for (var i = 0; i < 11; i++) fins += '<rect x="' + (15 + i * 10.4) + '" y="9" width="5.2" height="58" rx="0.8" fill="#cbd5e1" stroke="#64748b" stroke-width="0.45"/>';
      var svgCache =
        '<defs><linearGradient id="tec-al" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#e2e8f0"/><stop offset="100%" stop-color="#94a3b8"/></linearGradient></defs>' +
        // Aluminum finned heatsink base
        '<rect x="10" y="6" width="122" height="64" rx="4" fill="url(#tec-al)" stroke="#475569" stroke-width="1.4"/>' +
        fins +
        // Semiconductor pellet sandwich shadow edge + white ceramic TEC1-12706 plate
        '<rect x="33" y="54" width="76" height="8" rx="0.8" fill="#1e293b" stroke="#0f172a" stroke-width="0.6"/>' +
        '<rect x="33" y="16" width="76" height="40" rx="2.2" fill="#F2F4F7" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<text x="71" y="33" text-anchor="middle" font-size="8.2" font-weight="800" fill="#1e293b">TEC1-12706</text>' +
        '<text x="71" y="45" text-anchor="middle" font-size="4.8" font-weight="700" fill="#dc2626">12V · MAX 6A</text>' +
        '<text x="71" y="67.5" text-anchor="middle" font-size="4.0" font-weight="700" fill="#0f172a">방열판 필수 (무방열 5초 파손)</text>' +
        // Thick silicone red/black power leads
        '<path d="M50,62 V89" stroke="#e03131" stroke-width="4.2" stroke-linecap="round"/>' +
        '<path d="M92,62 V89" stroke="#1f242c" stroke-width="4.2" stroke-linecap="round"/>' +
        '<text x="50" y="83" text-anchor="middle" font-size="4.6" font-weight="800" fill="#dc2626" dx="-14">12V+</text>' +
        '<text x="92" y="83" text-anchor="middle" font-size="4.6" font-weight="800" fill="#1e293b" dx="14">12V−</text>' +
        '<circle cx="50" cy="95" r="4.2" fill="#e03131" stroke="#7f1d1d" stroke-width="0.8"/>' +
        '<circle cx="92" cy="95" r="4.2" fill="#1f242c" stroke="#475569" stroke-width="0.8"/>';
      return {
        kind: 'peltier_kit', name: '펠티어 키트 (TEC1-12706)', shortName: 'TEC1 펠티어', category: 'actuator', badge: '12V 6A',
        w: 142, h: 104, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    humidifier: (function () {
      var pins = [
        { id:'VCC', label:'5V (VCC)', x:32, y:83, role:'power_5v', voltage:'5V', side:'bottom', pinStyle:'male_pin', protocol:'DC 5V 전원 입력 (약 300mA — 아두이노 핀 직결 금지, MOSFET 또는 릴레이로 외부 5V 제어)' },
        { id:'GND', label:'GND',      x:58, y:83, role:'gnd',      voltage:'0V', side:'bottom', pinStyle:'male_pin', protocol:'0V 공통 접지' }
      ];
      var meshDots = '';
      for (var r = -1; r <= 1; r++) {
        for (var c = -1; c <= 1; c++) {
          meshDots += '<circle cx="' + (122 + c * 3.0) + '" cy="' + (42 + r * 3.0) + '" r="0.7" fill="#334155"/>';
        }
      }
      var svgCache =
        '<defs><linearGradient id="hum-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#1E8E57"/><stop offset="100%" stop-color="#13613B"/></linearGradient></defs>' +
        // Left emerald-green mist driver PCB (35×20 mm)
        '<rect x="8" y="16" width="76" height="48" rx="4.5" fill="url(#hum-pcb)" stroke="#0d4228" stroke-width="1.5"/>' +
        // USB-C port on left edge
        '<rect x="4" y="31" width="9" height="18" rx="1.8" fill="#cbd5e1" stroke="#475569" stroke-width="0.9"/>' +
        // Round black boost inductor coil + 8-pin IC + tactile button
        '<circle cx="34" cy="36" r="10.5" fill="#181c22" stroke="#475569" stroke-width="0.9"/>' +
        '<circle cx="34" cy="36" r="6.4" fill="#2c313a" stroke="#64748b" stroke-width="0.5"/>' +
        '<rect x="49" y="25" width="12" height="16" rx="0.8" fill="#1a1e24" stroke="#495057" stroke-width="0.5"/>' +
        '<rect x="20" y="50" width="9" height="8" rx="1" fill="#d8e0e8" stroke="#475569" stroke-width="0.5"/><circle cx="24.5" cy="54" r="2.3" fill="#1f2328"/>' +
        '<text x="46" y="22" text-anchor="middle" font-size="3.9" font-weight="800" fill="#ffffff">5V MIST</text>' +
        // White 2-pin PH2.0 socket on right edge of PCB
        '<rect x="68" y="30" width="14" height="20" rx="1" fill="#f1f5f9" stroke="#94a3b8" stroke-width="0.8"/>' +
        '<rect x="75" y="34" width="5" height="3" fill="#475569"/><rect x="75" y="43" width="5" height="3" fill="#475569"/>' +
        // 2-wire cable to Ø20 mm piezo mist disc
        '<path d="M82,36 C90,36 90,38 98,38" fill="none" stroke="#e03131" stroke-width="2.0"/>' +
        '<path d="M82,44 C90,44 90,46 98,46" fill="none" stroke="#1f242c" stroke-width="2.0"/>' +
        // Ultrasonic piezo disc (silicone outer ring + stainless + ceramic + micro mesh)
        '<circle cx="122" cy="42" r="24" fill="#f1f5f9" stroke="#cbd5e1" stroke-width="1.6"/>' +
        '<circle cx="122" cy="42" r="19" fill="#cbd5e1" stroke="#64748b" stroke-width="0.9"/>' +
        '<circle cx="122" cy="42" r="14" fill="#f8fafc" stroke="#94a3b8" stroke-width="0.7"/>' +
        '<circle cx="122" cy="42" r="6.8" fill="#94a3b8" stroke="#475569" stroke-width="0.5"/>' +
        meshDots +
        '<text x="122" y="75" text-anchor="middle" font-size="4.0" font-weight="700" fill="#334155">Ø20mm 진동자</text>' +
        // Bottom 5V / GND power pads
        '<line x1="32" y1="64" x2="32" y2="79" stroke="#e03131" stroke-width="2.6"/>' +
        '<line x1="58" y1="64" x2="58" y2="79" stroke="#1f242c" stroke-width="2.6"/>' +
        '<text x="32" y="74" text-anchor="middle" font-size="4.2" font-weight="800" fill="#dc2626" dx="-10">5V</text>' +
        '<text x="58" y="74" text-anchor="middle" font-size="4.2" font-weight="800" fill="#1e293b" dx="12">GND</text>';
      return {
        kind: 'humidifier', name: '초음파 가습 모듈', shortName: '가습 모듈', category: 'actuator', badge: '5V 300mA',
        w: 152, h: 92, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    servo_sg90: (function () {
      var pins = [
        { id:'SIG',    label:'SIG (주황선)',  x:58, y:102, role:'pwm',      voltage:'5V',   side:'bottom', pinStyle:'male_pin', protocol:'50Hz PWM 제어 신호 (0°~180°, 아두이노 PWM 핀 연결)' },
        { id:'VCC_5V', label:'VCC (빨강선)',  x:72, y:102, role:'power_5v', voltage:'4.8~6V', side:'bottom', pinStyle:'male_pin', protocol:'DC 4.8V~6V 전원 (기동 시 최대 500~700mA — 센서 실드 외부 5V 터미널 사용 권장)' },
        { id:'GND',    label:'GND (갈색선)',  x:86, y:102, role:'gnd',      voltage:'0V',   side:'bottom', pinStyle:'male_pin', protocol:'0V 공통 접지' }
      ];
      var svgCache =
        '<defs><linearGradient id="sg90-blue" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#3898EC"/><stop offset="100%" stop-color="#1463B0"/></linearGradient></defs>' +
        // 3-wire ribbon cable (orange-red-brown) exiting right side to female DuPont connector
        '<path d="M104,58 C118,58 118,86 58,86 V96" fill="none" stroke="#f97316" stroke-width="2.6"/>' +
        '<path d="M104,61 C122,61 122,89 72,89 V96" fill="none" stroke="#dc2626" stroke-width="2.6"/>' +
        '<path d="M104,64 C126,64 126,92 86,92 V96" fill="none" stroke="#78350f" stroke-width="2.6"/>' +
        // Mounting wings (left & right ears with screw holes)
        '<rect x="10" y="34" width="124" height="12" rx="2.5" fill="#186ec4" stroke="#0d4a85" stroke-width="1.1"/>' +
        '<circle cx="19" cy="40" r="3.4" fill="#fff" stroke="#0d4a85" stroke-width="0.7"/>' +
        '<circle cx="125" cy="40" r="3.4" fill="#fff" stroke="#0d4a85" stroke-width="0.7"/>' +
        // Translucent blue SG90 body with internal white gear silhouette hint
        '<rect x="28" y="20" width="88" height="54" rx="5" fill="url(#sg90-blue)" stroke="#0d4a85" stroke-width="1.5" fill-opacity="0.90"/>' +
        '<circle cx="48" cy="37" r="10.5" fill="#e2e8f0" opacity="0.22"/><circle cx="62" cy="40" r="7.5" fill="#e2e8f0" opacity="0.18"/>' +
        // Side TowerPro label
        '<rect x="35" y="49" width="74" height="20" rx="2" fill="#ffffff" fill-opacity="0.15" stroke="#bfdbfe" stroke-width="0.5"/>' +
        '<text x="72" y="56" text-anchor="middle" font-size="4.4" font-weight="800" fill="#ffffff">TowerPro</text>' +
        '<text x="72" y="63.5" text-anchor="middle" font-size="4.2" font-weight="700" fill="#e0f2fe">Micro Servo 9g SG90</text>' +
        // Eccentric gear boss + white single-arm horn
        '<circle cx="51" cy="24" r="14" fill="#1c7ed6" stroke="#0d4a85" stroke-width="1.1"/>' +
        '<path d="M43,19 A10,10 0 0,0 43,29 L98,27.5 A5,5 0 0,0 98,20.5 Z" fill="#f8fafc" stroke="#94a3b8" stroke-width="1"/>' +
        '<circle cx="51" cy="24" r="3.2" fill="#cbd5e1" stroke="#475569" stroke-width="0.6"/>' +
        '<circle cx="72" cy="24" r="1.4" fill="#64748b"/><circle cx="80" cy="24" r="1.4" fill="#64748b"/><circle cx="88" cy="24" r="1.4" fill="#64748b"/><circle cx="96" cy="24" r="1.4" fill="#64748b"/>' +
        // Bottom 3-pin black female DuPont connector
        '<rect x="49" y="95" width="46" height="12" rx="1.4" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.9"/>' +
        '<text x="58" y="81.5" text-anchor="middle" font-size="3.9" font-weight="800" fill="#c2410c">SIG</text>' +
        '<text x="72" y="81.5" text-anchor="middle" font-size="3.9" font-weight="800" fill="#dc2626">5V</text>' +
        '<text x="86" y="81.5" text-anchor="middle" font-size="3.9" font-weight="800" fill="#78350f">GND</text>';
      return {
        kind: 'servo_sg90', name: 'SG90 서보모터', shortName: 'SG90 서보', category: 'actuator', badge: '4.8~6V · PWM',
        w: 144, h: 112, pins: pins, svg: function () { return svgCache; }
      };
    })(),
    rgb_led: (function () {
      // YUROBOT LED-RGB Common Anode module (24 × 20 mm, 3.4 px/mm) — right pins top → bottom: V · R · G · B
      var pins = [
        {
          id: 'V', label: 'V', x: 110.5, y: 25.0,
          role: 'power_5v', voltage: '3.3~5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'V (VCC / 공통 양극): DC 5V (또는 3.3V) 전원 연결 — GND가 아니라 VCC에 연결하는 Common Anode 방식'
        },
        {
          id: 'R', label: 'R', x: 110.5, y: 33.7,
          role: 'pwm', voltage: '5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'R (Red): 빨강 채널 (220Ω 저항 내장 — 아두이노 PWM 핀 연결, Active-LOW: LOW/0일 때 점등, HIGH/255일 때 소등)'
        },
        {
          id: 'G', label: 'G', x: 110.5, y: 42.3,
          role: 'pwm', voltage: '5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'G (Green): 초록 채널 (220Ω 저항 내장 — 아두이노 PWM 핀 연결, Active-LOW: LOW/0일 때 점등)'
        },
        {
          id: 'B', label: 'B', x: 110.5, y: 51.0,
          role: 'pwm', voltage: '5V', side: 'right', pinStyle: 'male_pin',
          protocol: 'B (Blue): 파랑 채널 (220Ω 저항 내장 — 아두이노 PWM 핀 연결, Active-LOW: LOW/0일 때 점등)'
        }
      ];

      function renderSilverHole(cx, cy) {
        return '' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="6.6" fill="#C8CFD8" stroke="#8F99A6" stroke-width="0.6"/>' +
          '<circle cx="' + cx + '" cy="' + cy + '" r="4.6" fill="#f8fafc" stroke="#64748b" stroke-width="0.35"/>';
      }

      function renderRes221(cx, cy) {
        var x = +(cx - 5.3).toFixed(2);
        var y = +(cy - 2.6).toFixed(2);
        return '' +
          '<rect x="' + x + '" y="' + y + '" width="10.6" height="5.2" rx="0.5" fill="#171b21" stroke="#3c434f" stroke-width="0.3"/>' +
          '<rect x="' + x + '" y="' + y + '" width="1.7" height="5.2" rx="0.25" fill="#d5dce3"/>' +
          '<rect x="' + (x + 8.9).toFixed(2) + '" y="' + y + '" width="1.7" height="5.2" rx="0.25" fill="#d5dce3"/>' +
          '<text x="' + cx + '" y="' + cy + '" text-anchor="middle" dominant-baseline="central" font-size="3.1" font-weight="700" font-family="monospace" fill="#eef2f6">221</text>';
      }

      var headerRows = [
        { label: 'V', y: 25.0 },
        { label: 'R', y: 33.7 },
        { label: 'G', y: 42.3 },
        { label: 'B', y: 51.0 }
      ];
      var pinLabelsSvg = headerRows.map(function (r) {
        return '' +
          '<text x="70.8" y="' + r.y + '" text-anchor="end" dominant-baseline="central" font-size="4.6" font-weight="800" font-family="sans-serif" fill="#eef2f6">' + r.label + '</text>' +
          '<line x1="73.6" y1="' + (r.y - 2.6).toFixed(2) + '" x2="73.6" y2="' + (r.y + 2.6).toFixed(2) + '" stroke="#eef2f6" stroke-width="0.65" stroke-linecap="round"/>';
      }).join('');

      var malePinsSvg = headerRows.map(function (r) {
        var py = +(r.y - 1.2).toFixed(2);
        return '' +
          '<polygon points="84.6,' + py + ' 113.0,' + py + ' 114.5,' + r.y + ' 113.0,' + (py + 2.4).toFixed(2) + ' 84.6,' + (py + 2.4).toFixed(2) + '" fill="url(#rgbled-gold-pin)" stroke="#8c7538" stroke-width="0.35"/>';
      }).join('');

      // YUROBOT white vector logo (matching BH1750 family)
      var yurobotSvg =
        '<g transform="translate(12.2, 59.0)" fill="none" stroke="#eef2f6" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">' +
          '<path d="M0.4,0.4 L2.6,3.7 L4.8,0.4 M2.6,3.7 L2.6,7.0"/>' +
          '<path d="M6.8,0.4 L6.8,5.6 Q6.8,7.0 8.2,7.0 L9.8,7.0 Q11.2,7.0 11.2,5.6 L11.2,0.4"/>' +
          '<path d="M13.4,7.0 L13.4,0.4 L16.2,0.4 Q17.6,0.4 17.6,2.1 Q17.6,3.8 16.2,3.8 L13.4,3.8 M15.6,3.8 L17.6,7.0"/>' +
          '<rect x="19.6" y="0.4" width="5.2" height="6.6" rx="2.3"/>' +
          '<circle cx="21.3" cy="2.8" r="0.55" fill="#eef2f6" stroke="none"/>' +
          '<circle cx="23.1" cy="2.8" r="0.55" fill="#eef2f6" stroke="none"/>' +
          '<path d="M21.0,4.8 Q22.2,5.7 23.4,4.8" stroke-width="0.8"/>' +
          '<path d="M26.9,7.0 L26.9,0.4 L29.7,0.4 Q31.1,0.4 31.1,2.0 Q31.1,3.5 29.5,3.6 L26.9,3.6 M29.5,3.6 Q31.3,3.7 31.3,5.3 Q31.3,7.0 29.7,7.0 L26.9,7.0"/>' +
          '<rect x="33.3" y="0.4" width="4.8" height="6.6" rx="2.3"/>' +
          '<path d="M39.6,0.4 L43.4,0.4 M41.5,0.4 L41.5,7.0"/>' +
        '</g>';

      var rgbSvgCache =
        '<defs>' +
          '<linearGradient id="rgbled-gold-pin" x1="0%" y1="0%" x2="0%" y2="100%">' +
            '<stop offset="0%" stop-color="#EAD798"/>' +
            '<stop offset="45%" stop-color="#D4BE7A"/>' +
            '<stop offset="100%" stop-color="#A89150"/>' +
          '</linearGradient>' +
          '<radialGradient id="rgbled-dome-grad" cx="38%" cy="34%" r="68%">' +
            '<stop offset="0%" stop-color="#FFFFFF"/>' +
            '<stop offset="42%" stop-color="#EEF2F7"/>' +
            '<stop offset="76%" stop-color="#DCE3EC"/>' +
            '<stop offset="100%" stop-color="#B5C0CE"/>' +
          '</radialGradient>' +
        '</defs>' +
        /* 1. Glossy jet-black rounded PCB (24 × 20 mm, r = 2.5 mm) */
        '<rect x="4" y="4" width="81.6" height="68" rx="8.5" ry="8.5" fill="#14161A" stroke="#060709" stroke-width="1.5"/>' +
        /* Horizontal dark-gray copper traces (V direct to LED; R/G/B through 221 resistors) */
        '<g fill="none" stroke="#2c313c" stroke-width="1.3" stroke-linecap="round">' +
          '<path d="M35.0,28.5 L42.0,25.0 L76.2,25.0"/>' +
          '<path d="M38.8,33.7 L76.2,33.7"/>' +
          '<path d="M38.8,42.3 L76.2,42.3"/>' +
          '<path d="M35.0,47.5 L42.0,51.0 L76.2,51.0"/>' +
        '</g>' +
        /* 2. Two smooth silver/tin M3 mounting holes (no gold vias) */
        renderSilverHole(66.8, 13.4) +
        renderSilverHole(66.8, 62.6) +
        /* 3. Left-top white silhouette LED icon (pointing left: 3 rays + dome + flange + 2 legs) */
        '<g fill="none" stroke="#eef2f6" stroke-width="0.95" stroke-linecap="round" stroke-linejoin="round">' +
          '<line x1="8.6" y1="14.1" x2="10.8" y2="14.1"/>' +
          '<line x1="9.6" y1="10.9" x2="11.4" y2="12.1"/>' +
          '<line x1="9.6" y1="17.3" x2="11.4" y2="16.1"/>' +
          '<path d="M19.8,11.1 L15.4,11.1 A3.0,3.0 0 0,0 15.4,17.1 L19.8,17.1 Z" fill="#eef2f6" stroke="none"/>' +
          '<rect x="19.8" y="10.3" width="1.2" height="7.6" rx="0.3" fill="#eef2f6" stroke="none"/>' +
          '<line x1="21.0" y1="12.7" x2="26.0" y2="12.7" stroke-width="1.05"/>' +
          '<line x1="21.0" y1="15.5" x2="25.2" y2="15.5" stroke-width="1.05"/>' +
        '</g>' +
        /* 4. Top-center title LED-RGB */
        '<text x="42.5" y="14.2" text-anchor="middle" dominant-baseline="central" font-size="5.8" font-weight="800" font-family="sans-serif" fill="#eef2f6">LED-RGB</text>' +
        /* 5. Left-mid milky-white diffused 8 mm RGB LED (flange with subtle right D-flat + convex radial dome) */
        '<path d="M38.5,32.4 A14.8,14.8 0 1,0 38.5,43.6 L38.5,32.4 Z" fill="#C8D1DC" stroke="#8E99A8" stroke-width="0.7" stroke-linejoin="round"/>' +
        '<circle cx="24.8" cy="38.0" r="13.0" fill="url(#rgbled-dome-grad)" stroke="#aeb9c7" stroke-width="0.45"/>' +
        /* Faint internal silver lead-frame silhouette inside frosted dome */
        '<g fill="#7c8796" opacity="0.16">' +
          '<rect x="19.6" y="34.2" width="3.2" height="7.6" rx="0.6"/>' +
          '<rect x="23.8" y="32.2" width="2.2" height="11.6" rx="0.5"/>' +
          '<rect x="27.0" y="34.6" width="2.6" height="6.8" rx="0.5"/>' +
        '</g>' +
        /* Soft upper-left diffused specular glint */
        '<ellipse cx="20.6" cy="33.4" rx="4.0" ry="2.4" fill="#FFFFFF" opacity="0.72" transform="rotate(-28 20.6 33.4)"/>' +
        /* 6. Three 220 Ω (221) SMD current-limiting resistors on R, G, B lines ONLY (V is direct!) */
        renderRes221(52.0, 33.7) +
        renderRes221(52.0, 42.3) +
        renderRes221(52.0, 51.0) +
        /* 7. Bottom left~center YUROBOT logo */
        yurobotSvg +
        /* 8. Right pin labels (V · R · G · B) & 4 short vertical white divider segments */
        pinLabelsSvg +
        /* 9. Right 1×4 black header base & 4 light-gold male pins */
        '<rect x="76.2" y="20.6" width="8.4" height="34.8" rx="0.8" fill="#1c2026" stroke="#3c434d" stroke-width="0.45"/>' +
        '<g stroke="#2d333c" stroke-width="0.5">' +
          '<line x1="76.5" y1="29.35" x2="84.3" y2="29.35"/>' +
          '<line x1="76.5" y1="38.0"  x2="84.3" y2="38.0"/>' +
          '<line x1="76.5" y1="46.65" x2="84.3" y2="46.65"/>' +
        '</g>' +
        malePinsSvg;

      var infoRegions = [
        {
          id: 'rgb_led_dome',
          label: '확산형 8mm RGB LED (공통 양극)',
          x: 10.0, y: 23.0, w: 30.0, h: 30.0,
          tooltip: 'YUROBOT LED-RGB는 공통 양극(Common Anode, V=VCC) 모듈 — R/G/B 핀에 별도 외부 저항 불필요(221=220Ω 내장), 코드 제어 시 digitalWrite(pin, LOW) 또는 analogWrite(pin, 255 - brightness)로 반전 구동'
        },
        {
          id: 'rgb_led_resistors',
          label: '220Ω(221) 전류 제한 저항 ×3',
          x: 46.0, y: 30.5, w: 12.0, h: 24.0,
          tooltip: 'R·G·B 채널 각각에 220Ω(221) SMD 전류 제한 저항 내장 — V(공통 양극) 핀은 LED 양극에 직결'
        }
      ];

      return {
        kind: 'rgb_led',
        name: 'RGB 상태 LED',
        shortName: 'LED-RGB',
        category: 'actuator',
        badge: 'Common Anode · V/R/G/B',
        w: 118,
        h: 76,
        pins: pins,
        infoRegions: infoRegions,
        svg: function () { return rgbSvgCache; }
      };
    })(),

    /* ===== Colleague v4.6 New Electrical Parts (Additive Only) ===== */
    mega_sensor_shield_v2: (function () {
      // Arduino Mega Sensor Shield V2.0 — exact Uno R3 / Mega 2560 scale S = 34 px/cm (3.4 px/mm)
      // PCB 100 × 58 mm (340 × 197.2 px) with Mega 2560 stepped right notch (+2.5 mm)
      // Main 2D wiring hub: 18 G/V/S blocks (216 pins) + EXT_GND/EXT_VCC screw terminal = 218 clickable pins
      var w = 360, h = 212;
      var f = function (v) { return +v.toFixed(2); };
      var pins = [];

      var GVS_BASE_TIP = 'G=GND, V=5V 레일(PWR_SEL 연동), S=신호 — 점퍼선 색상이 아니라 기판 G·V·S 인쇄 순서 확인';
      var EXT_PWR_TIP = '서보·다수 센서용 외부 안정화 5V 입력 (내장 레귤레이터 없음 — 절대 9V/12V 인가 금지! 외부 5V 사용 시 PWR_SEL 점퍼 캡 반드시 제거하여 메가 5V와 전원 충돌 방지)';

      function megaPinMeta(key) {
        if (key === 'AREF') return { id: 'AREF', role: 'analog', volt: '0~5V', fn: '아날로그 기준 전압 입력 (AREF)' };
        if (key === 'GND')  return { id: 'GND',  role: 'gnd',    volt: '0V',   fn: '공통 접지 (GND)' };
        if (key.charAt(0) === 'A') {
          return { id: key, role: 'analog', volt: '0~5V', fn: '10-bit 아날로그 입력 (0~5V, MQ-135·사운드 센서 등 연결)' };
        }
        var n = parseInt(key, 10);
        var id = 'D' + n;
        if (n === 0)  return { id: id, role: 'uart_rx', volt: '5V', fn: 'Serial0 (RX0 — USB 업로드·모니터 공유 — 일반 센서 비권장)' };
        if (n === 1)  return { id: id, role: 'uart_tx', volt: '5V', fn: 'Serial0 (TX0 — USB 업로드·모니터 공유 — 일반 센서 비권장)' };
        if (n === 14) return { id: id, role: 'uart_tx', volt: '5V', fn: 'Serial3 TX3 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 15) return { id: id, role: 'uart_rx', volt: '5V', fn: 'Serial3 RX3 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 16) return { id: id, role: 'uart_tx', volt: '5V', fn: 'Serial2 TX2 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 17) return { id: id, role: 'uart_rx', volt: '5V', fn: 'Serial2 RX2 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 18) return { id: id, role: 'uart_tx', volt: '5V', fn: 'Serial1 TX1 / INT5 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 19) return { id: id, role: 'uart_rx', volt: '5V', fn: 'Serial1 RX1 / INT4 — 하드웨어 UART (5V 로직 — PM-G7/HC-06 등 3.3V RX 직결 주의)' };
        if (n === 20) return { id: id, role: 'i2c_sda', volt: '5V', fn: '하드웨어 I2C SDA (내부 10kΩ 5V 풀업 — SDP810/BH1750/SHT31 등 연결)' };
        if (n === 21) return { id: id, role: 'i2c_scl', volt: '5V', fn: '하드웨어 I2C SCL (내부 10kΩ 5V 풀업 — SDP810/BH1750/SHT31 등 연결)' };
        if (n === 50) return { id: id, role: 'spi',     volt: '5V', fn: '하드웨어 SPI (MISO)' };
        if (n === 51) return { id: id, role: 'spi',     volt: '5V', fn: '하드웨어 SPI (MOSI)' };
        if (n === 52) return { id: id, role: 'spi',     volt: '5V', fn: '하드웨어 SPI (SCK)' };
        if (n === 53) return { id: id, role: 'spi',     volt: '5V', fn: '하드웨어 SPI (SS/CS)' };
        if ((n >= 2 && n <= 13) || (n >= 44 && n <= 46)) {
          return { id: id, role: 'pwm', volt: '5V', fn: 'PWM (~) 출력 지원' + (n === 13 ? ' · 내장 L LED' : '') };
        }
        return { id: id, role: 'digital', volt: '5V', fn: '디지털 입출력 (5V 로직)' };
      }

      // Reusable miniature SVG component renderers (Uno R3 / Sensor Shield V5.0 visual language)
      function renderMaleBlock(x0, y0, cols, rows, px, py, tintRows) {
        var bw = f(cols * px), bh = f(rows * py);
        var out = '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + bw + '" height="' + bh + '" rx="0.9" fill="#181c22" stroke="#0b0d11" stroke-width="0.65"/>';
        if (tintRows) {
          // Subtle row separator lines so G / V / S rows read clearly without loud cartoon stripes
          out += '<rect x="' + f(x0 + 0.5) + '" y="' + f(y0 + py) + '" width="' + f(bw - 1) + '" height="' + f(py) + '" fill="#3d1d22" opacity="0.55"/>';
          out += '<rect x="' + f(x0 + 0.5) + '" y="' + f(y0 + py * 2) + '" width="' + f(bw - 1) + '" height="' + f(py - 0.5) + '" fill="#1d2b3f" opacity="0.5"/>';
        }
        for (var gx = 1; gx < cols; gx++) {
          var lx = f(x0 + gx * px);
          out += '<line x1="' + lx + '" y1="' + f(y0 + 0.4) + '" x2="' + lx + '" y2="' + f(y0 + bh - 0.4) + '" stroke="#0b0d11" stroke-width="0.45"/>';
        }
        for (var gz = 1; gz < rows; gz++) {
          var ly = f(y0 + gz * py);
          out += '<line x1="' + f(x0 + 0.4) + '" y1="' + ly + '" x2="' + f(x0 + bw - 0.4) + '" y2="' + ly + '" stroke="#0b0d11" stroke-width="0.45"/>';
        }
        for (var ix = 0; ix < cols; ix++) {
          for (var iz = 0; iz < rows; iz++) {
            var cx = f(x0 + (ix + 0.5) * px);
            var cy = f(y0 + (iz + 0.5) * py);
            out +=
              '<rect x="' + f(cx - 1.95) + '" y="' + f(cy - 1.95) + '" width="3.9" height="3.9" rx="0.3" fill="#adb5bd" stroke="#2d333b" stroke-width="0.4"/>' +
              '<rect x="' + f(cx - 1.1) + '" y="' + f(cy - 1.1) + '" width="2.2" height="2.2" rx="0.18" fill="#f1f5f9"/>' +
              '<rect x="' + f(cx - 0.9) + '" y="' + f(cy - 0.9) + '" width="0.9" height="0.9" fill="#ffffff" opacity="0.92"/>';
          }
        }
        return out;
      }

      function renderPadRow(xStart, y, count, step, labels, lblY, lblFs, headerText, headerY) {
        var halfW = ((count - 1) * step) / 2;
        var out = '';
        out += '<rect x="' + f(xStart - 4.0) + '" y="' + f(y - 3.6) + '" width="' + f(halfW * 2 + 8.0) + '" height="7.2" rx="0.8" fill="none" stroke="#e2e8f0" stroke-width="0.6" opacity="0.88"/>';
        if (headerText) {
          out += '<text x="' + f(xStart + halfW) + '" y="' + f(headerY) + '" text-anchor="middle" font-size="3.7" font-weight="700" font-family="sans-serif" fill="#f1f5f9" opacity="0.92">' + headerText + '</text>';
        }
        for (var i = 0; i < count; i++) {
          var px = f(xStart + i * step);
          out +=
            '<circle cx="' + px + '" cy="' + f(y) + '" r="2.2" fill="#d8e0e8" stroke="#64748b" stroke-width="0.4"/>' +
            '<circle cx="' + px + '" cy="' + f(y) + '" r="0.95" fill="#0d2552"/>';
          if (labels && labels[i]) {
            out += '<text x="' + px + '" y="' + f(lblY) + '" text-anchor="middle" dominant-baseline="central" font-size="' + (lblFs || 3.0) + '" font-weight="700" font-family="sans-serif" fill="#f8fafc" opacity="0.95">' + labels[i] + '</text>';
          }
        }
        return out;
      }

      function renderFemaleSocketRow(x0, y0, count, pitch) {
        var bw = f(count * pitch), bh = 7.4;
        var cy = y0 + bh / 2;
        var ho = 2.4, hi = 1.05;
        var out = '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + bw + '" height="' + bh + '" rx="0.9" fill="#232629" stroke="#101214" stroke-width="0.65"/>';
        for (var i = 0; i < count; i++) {
          var cx = x0 + (i + 0.5) * pitch;
          out +=
            '<polygon points="' + f(cx - ho) + ',' + f(cy - ho) + ' ' + f(cx + ho) + ',' + f(cy - ho) + ' ' + f(cx + hi) + ',' + f(cy - hi) + ' ' + f(cx - hi) + ',' + f(cy - hi) + '" fill="#151719"/>' +
            '<polygon points="' + f(cx - ho) + ',' + f(cy - ho) + ' ' + f(cx - hi) + ',' + f(cy - hi) + ' ' + f(cx - hi) + ',' + f(cy + hi) + ' ' + f(cx - ho) + ',' + f(cy + ho) + '" fill="#34373a"/>' +
            '<polygon points="' + f(cx + ho) + ',' + f(cy - ho) + ' ' + f(cx + ho) + ',' + f(cy + ho) + ' ' + f(cx + hi) + ',' + f(cy + hi) + ' ' + f(cx + hi) + ',' + f(cy - hi) + '" fill="#464a4f"/>' +
            '<polygon points="' + f(cx - ho) + ',' + f(cy + ho) + ' ' + f(cx - hi) + ',' + f(cy + hi) + ' ' + f(cx + hi) + ',' + f(cy + hi) + ' ' + f(cx + ho) + ',' + f(cy + ho) + '" fill="#64686d"/>' +
            '<rect x="' + f(cx - hi) + '" y="' + f(cy - hi) + '" width="' + f(hi * 2) + '" height="' + f(hi * 2) + '" fill="#090a0c"/>';
        }
        return out;
      }

      // 1. Top Mega 2560 pass-through solder pads (3 blocks × 8 pins)
      var topPadsSvg =
        renderPadRow(76,  14.2, 8, 8.0, ['AREF','GND','13','12','11','10','9','8'], 21.8, 2.75) +
        renderPadRow(150, 14.2, 8, 8.0, ['7','6','5','4','3','2','TX0','RX0'], 21.8, 2.95) +
        renderPadRow(224, 14.2, 8, 8.0, ['TX3','RX3','TX2','RX2','TX1','RX1','SDA','SCL'], 21.8, 2.75) +
        // PWM bracket underline spanning 13..2
        '<path d="M90.5,25.0 V26.6 H191.5 V25.0" fill="none" stroke="#f8fafc" stroke-width="0.65" opacity="0.9"/>' +
        '<text x="141" y="29.6" text-anchor="middle" font-size="3.6" font-weight="800" font-family="sans-serif" fill="#f8fafc">PWM</text>';

      // 2. Central 3 rows × 6 blocks G/V/S male header matrix (18 blocks × 12 = 216 clickable pins)
      var PX = 8.4, PY = 8.4; // strictly > 8.2px hit target in circuit.js (zero hitbox overlap!)
      var blockX0 = [72.0, 112.4, 152.8, 193.2, 233.6, 274.0];
      var matrixRows = [
        {
          y0: 33.5,
          blocks: [
            ['AREF', 'GND', '13', '12'],
            ['11',   '10',  '9',  '8'],
            ['7',    '6',   '5',  '4'],
            ['3',    '2',   '1',  '0'],
            ['14',   '15',  '16', '17'],
            ['18',   '19',  '20', '21']
          ],
          secLbl: 'DIGITAL', secX: 190, secY: 70.6
        },
        {
          y0: 75.5,
          blocks: [
            ['22', '23', '24', '25'],
            ['26', '27', '28', '29'],
            ['30', '31', '32', '33'],
            ['34', '35', '36', '37'],
            ['38', '39', '40', '41'],
            ['42', '43', '44', '45']
          ],
          secLbl: 'ANALOG', secX: 230, secY: 112.6
        },
        {
          y0: 117.5,
          blocks: [
            ['46',  '47',  '48',  '49'],
            ['50',  '51',  '52',  '53'],
            ['A0',  'A1',  'A2',  'A3'],
            ['A4',  'A5',  'A6',  'A7'],
            ['A8',  'A9',  'A10', 'A11'],
            ['A12', 'A13', 'A14', 'A15']
          ],
          secLbl: null
        }
      ];

      var matrixSvg = '';
      matrixRows.forEach(function (mr) {
        ['G', 'V', 'S'].forEach(function (rk, ri) {
          var ry = f(mr.y0 + (ri + 0.5) * PY);
          var rFill = rk === 'G' ? '#cbd5e1' : (rk === 'V' ? '#fca5a5' : '#fde68a');
          matrixSvg += '<text x="66.0" y="' + ry + '" text-anchor="middle" dominant-baseline="central" font-size="4.4" font-weight="800" font-family="sans-serif" fill="' + rFill + '">' + rk + '</text>';
        });
        mr.blocks.forEach(function (cols, bi) {
          var bx0 = blockX0[bi];
          matrixSvg += renderMaleBlock(bx0, mr.y0, 4, 3, PX, PY, true);
          cols.forEach(function (key, ci) {
            var px = f(bx0 + (ci + 0.5) * PX);
            var meta = megaPinMeta(key);
            var lblFs = (key === 'AREF' || key === 'GND' || key.length >= 3) ? 2.95 : 3.9;
            matrixSvg += '<text x="' + px + '" y="' + f(mr.y0 + 3 * PY + 4.9) + '" text-anchor="middle" dominant-baseline="central" font-size="' + lblFs + '" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + key + '</text>';

            // 1st row G (GND)
            pins.push({
              id: meta.id + '_G', label: meta.id + ' G',
              x: px, y: f(mr.y0 + 0.5 * PY),
              role: 'gnd', voltage: '0V', side: 'top', pinStyle: 'male_pin',
              protocol: 'GND (0V 공통 접지) · ' + GVS_BASE_TIP
            });
            // 2nd row V (5V / EXT VCC rail via PWR_SEL)
            pins.push({
              id: meta.id + '_V', label: meta.id + ' V',
              x: px, y: f(mr.y0 + 1.5 * PY),
              role: 'power_5v', voltage: '5V', side: 'top', pinStyle: 'male_pin',
              protocol: '5V 전원 레일 (PWR_SEL 연동 — 외부 5V 사용 시 점퍼 제거) · ' + GVS_BASE_TIP
            });
            // 3rd row S (Signal)
            pins.push({
              id: meta.id, label: meta.id + ' S',
              x: px, y: f(mr.y0 + 2.5 * PY),
              role: meta.role, voltage: meta.volt, side: 'top', pinStyle: 'male_pin',
              protocol: meta.fn + ' · ' + GVS_BASE_TIP
            });
          });
        });
        if (mr.secLbl) {
          matrixSvg += '<text x="' + mr.secX + '" y="' + mr.secY + '" text-anchor="middle" font-size="4.4" font-weight="800" font-family="sans-serif" letter-spacing="1.8" fill="#dbeafe" opacity="0.92">' + mr.secLbl + '</text>';
        }
      });

      // 3. Left vertical control/power column (PWR_SEL, blue 2-pin terminal, RESET, logo, ICSP)
      pins.push({
        id: 'EXT_GND', label: 'EXT GND', x: 38, y: 78,
        role: 'gnd', voltage: '0V', side: 'left', pinStyle: 'male_pin',
        protocol: '외부 5V 전원 GND (-) · ' + EXT_PWR_TIP
      });
      pins.push({
        id: 'EXT_VCC', label: 'EXT VCC', x: 38, y: 98,
        role: 'power_5v', voltage: '5V', side: 'left', pinStyle: 'male_pin',
        protocol: '외부 5V 전원 VCC (+) · ' + EXT_PWR_TIP
      });

      var leftColSvg =
        // Top SMD resistor + cap above PWR_SEL
        '<rect x="24" y="33" width="11" height="5" rx="0.7" fill="#181c22" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<text x="29.5" y="36.6" text-anchor="middle" font-size="2.7" font-weight="700" fill="#e2e8f0">102</text>' +
        '<rect x="39" y="33" width="10" height="5" rx="0.7" fill="#b48a5a" stroke="#d8e0e8" stroke-width="0.6"/>' +
        // PWR_SEL 2-pin black jumper cap
        '<rect x="26" y="42.5" width="22" height="10.5" rx="1.2" fill="#1b1f24" stroke="#0b0d11" stroke-width="0.8"/>' +
        '<rect x="28.5" y="44.8" width="17" height="5.9" rx="0.6" fill="#2c313a" stroke="#495057" stroke-width="0.5"/>' +
        '<text x="37" y="59.0" text-anchor="middle" font-size="4.0" font-weight="800" font-family="sans-serif" fill="#fde68a">PWR_SEL</text>' +
        // Blue 2-pin screw terminal block (GND top, VCC bottom)
        '<text x="15.2" y="79.2" text-anchor="middle" font-size="3.3" font-weight="800" font-family="sans-serif" fill="#f8fafc" transform="rotate(-90 15.2 79.2)">GND</text>' +
        '<text x="15.2" y="99.2" text-anchor="middle" font-size="3.3" font-weight="800" font-family="sans-serif" fill="#fde68a" transform="rotate(-90 15.2 99.2)">VCC</text>' +
        '<rect x="22" y="68" width="32" height="40" rx="1.8" fill="#1F82D6" stroke="#0F4F8A" stroke-width="1.2"/>' +
        '<rect x="22" y="72" width="6.5" height="12" rx="0.8" fill="#0d2542" opacity="0.85"/>' +
        '<rect x="22" y="92" width="6.5" height="12" rx="0.8" fill="#0d2542" opacity="0.85"/>' +
        '<circle cx="38" cy="78" r="6.4" fill="#d8e0e8" stroke="#64748b" stroke-width="0.7"/>' +
        '<path d="M34.2,78 H41.8 M38,74.2 V81.8" stroke="#475569" stroke-width="1.2" stroke-linecap="round"/>' +
        '<circle cx="38" cy="98" r="6.4" fill="#d8e0e8" stroke="#64748b" stroke-width="0.7"/>' +
        '<path d="M34.2,98 H41.8 M38,94.2 V101.8" stroke="#475569" stroke-width="1.2" stroke-linecap="round"/>' +
        '<line x1="22.8" y1="88" x2="53.2" y2="88" stroke="#0F4F8A" stroke-width="0.8" opacity="0.75"/>' +
        // RESET 6x6mm tactile switch
        '<text x="36" y="118.4" text-anchor="middle" font-size="4.0" font-weight="800" font-family="sans-serif" fill="#f8fafc">RESET</text>' +
        '<rect x="25.8" y="122.4" width="20.4" height="20.4" rx="1.5" fill="#d2d9e0" stroke="#475569" stroke-width="0.8"/>' +
        '<rect x="23.5" y="124.2" width="2.6" height="3.2" fill="#cbd5e1"/><rect x="45.9" y="124.2" width="2.6" height="3.2" fill="#cbd5e1"/>' +
        '<rect x="23.5" y="137.8" width="2.6" height="3.2" fill="#cbd5e1"/><rect x="45.9" y="137.8" width="2.6" height="3.2" fill="#cbd5e1"/>' +
        '<circle cx="36" cy="132.6" r="5.9" fill="#1f2328" stroke="#0b0d11" stroke-width="0.7"/>' +
        '<circle cx="34.5" cy="131.1" r="2.0" fill="#475569" opacity="0.4"/>' +
        // Main brand silkscreen
        '<text x="36" y="152.2" text-anchor="middle" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#ffffff">Arduino MEGA</text>' +
        '<text x="36" y="158.2" text-anchor="middle" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#e0f2fe">Sensor Shield</text>' +
        '<text x="36" y="164.0" text-anchor="middle" font-size="4.4" font-weight="800" font-family="sans-serif" fill="#fde68a">v2.0</text>' +
        // ICSP 2x3 male header
        renderMaleBlock(24.6, 170.5, 3, 2, 7.6, 7.6, false) +
        '<circle cx="22.0" cy="174.3" r="1.2" fill="#f8fafc"/>' +
        '<text x="36" y="191.8" text-anchor="middle" font-size="3.9" font-weight="800" font-family="sans-serif" fill="#f8fafc">ICSP</text>';

      // 4. Bottom dedicated peripheral headers + Mega pass-through solder pads
      var sdPinsSvg = '';
      for (var sdi = 0; sdi < 6; sdi++) {
        var sdx = f(158.6 + sdi * 7.0);
        sdPinsSvg += '<rect x="' + f(sdx - 1.0) + '" y="166.5" width="2.0" height="8.5" rx="0.3" fill="#e2e8f0" stroke="#475569" stroke-width="0.35"/>';
      }
      var bottomSvg =
        // Bluetooth 6-pin male header
        '<text x="123" y="158.4" text-anchor="middle" font-size="3.7" font-weight="700" font-family="sans-serif" fill="#f8fafc">Bluetooth</text>' +
        '<text x="148.5" y="167.2" text-anchor="middle" font-size="4.4" font-weight="800" fill="#fde68a">+</text>' +
        renderMaleBlock(102, 162.0, 6, 1, 7.0, 7.4, false) +
        // SD Card 6-pin 90° right-angle male header
        '<text x="176" y="158.4" text-anchor="middle" font-size="3.7" font-weight="700" font-family="sans-serif" fill="#f8fafc">SD Card</text>' +
        '<text x="200.5" y="166.8" text-anchor="middle" font-size="4.4" font-weight="800" fill="#fde68a">+</text>' +
        '<rect x="155" y="161.5" width="42.2" height="5.2" rx="0.7" fill="#181c22" stroke="#0b0d11" stroke-width="0.65"/>' +
        sdPinsSvg +
        // APC220 7-pin female beveled socket header
        '<text x="232.5" y="158.4" text-anchor="middle" font-size="3.7" font-weight="700" font-family="sans-serif" fill="#f8fafc">APC220</text>' +
        '<text x="261.2" y="167.2" text-anchor="middle" font-size="4.8" font-weight="800" fill="#fca5a5">−</text>' +
        renderFemaleSocketRow(208, 162.0, 7, 7.0) +
        // PWR green SMD LED + 102 resistor
        '<text x="282" y="158.4" text-anchor="middle" font-size="3.6" font-weight="800" font-family="sans-serif" fill="#bbf7d0">PWR</text>' +
        '<rect x="272" y="162.4" width="9" height="5.4" rx="0.7" fill="#f8fafc" stroke="#64748b" stroke-width="0.5"/>' +
        '<rect x="274" y="163.5" width="5" height="3.2" rx="0.4" fill="#22c55e"/>' +
        '<rect x="285" y="162.6" width="9" height="5.0" rx="0.6" fill="#181c22" stroke="#94a3b8" stroke-width="0.5"/>' +
        '<text x="289.5" y="166.1" text-anchor="middle" font-size="2.5" font-weight="700" fill="#e2e8f0">102</text>' +
        // URF01 4-pin male header
        '<text x="94" y="182.8" text-anchor="middle" font-size="3.4" font-weight="700" font-family="sans-serif" fill="#f8fafc">URF01</text>' +
        '<text x="76.2" y="191.2" text-anchor="middle" font-size="4.2" font-weight="800" fill="#fde68a">+</text>' +
        renderMaleBlock(80, 186.2, 4, 1, 7.0, 7.4, false) +
        // Bottom 3 Mega pass-through solder pad blocks
        renderPadRow(123, 191.2, 6, 7.0, ['RST','3V3','5V','GND','GND','VIN'], 184.2, 2.55) +
        renderPadRow(172, 191.2, 8, 7.0, ['0','1','2','3','4','5','6','7'], 184.2, 2.85, 'ANALOG IN', 179.5) +
        renderPadRow(235, 191.2, 8, 7.0, ['8','9','10','11','12','13','14','15'], 184.2, 2.75);

      // 5. Right-edge Mega 2×18 (36-pin) pass-through solder pad block (matches Arduino Mega 2560 exact pinout: 5V/5V, 22..53, GND/GND)
      var rightPadsSvg =
        '<text x="311.2" y="101.5" text-anchor="middle" font-size="3.6" font-weight="800" font-family="sans-serif" letter-spacing="1.4" fill="#dbeafe" transform="rotate(-90 311.2 101.5)">DIGITAL</text>' +
        '<rect x="317.8" y="17.5" width="15.8" height="162.8" rx="1.0" fill="none" stroke="#e2e8f0" stroke-width="0.6" opacity="0.9"/>';
      for (var ri = 0; ri < 18; ri++) {
        var ry = f(22.8 + ri * 8.95);
        var lLbl = ri === 0 ? '5V' : (ri === 17 ? 'GND' : String(20 + ri * 2));
        var rLbl = ri === 0 ? '5V' : (ri === 17 ? 'GND' : String(21 + ri * 2));
        rightPadsSvg +=
          '<circle cx="321.6" cy="' + ry + '" r="2.15" fill="#d8e0e8" stroke="#64748b" stroke-width="0.4"/>' +
          '<circle cx="321.6" cy="' + ry + '" r="0.95" fill="#0d2552"/>' +
          '<circle cx="329.8" cy="' + ry + '" r="2.15" fill="#d8e0e8" stroke="#64748b" stroke-width="0.4"/>' +
          '<circle cx="329.8" cy="' + ry + '" r="0.95" fill="#0d2552"/>' +
          '<text x="316.5" y="' + ry + '" text-anchor="end" dominant-baseline="central" font-size="' + (lLbl === 'GND' ? 2.25 : 2.65) + '" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + lLbl + '</text>' +
          '<text x="334.7" y="' + ry + '" text-anchor="start" dominant-baseline="central" font-size="' + (rLbl === 'GND' ? 2.25 : 2.65) + '" font-weight="700" font-family="sans-serif" fill="#f8fafc">' + rLbl + '</text>';
      }

      // 4 Mounting holes (white hole + silver/pale-gold ring)
      var holesSvg = [[22, 17], [312, 17], [68, 192], [330, 193]].map(function (hp) {
        return '<circle cx="' + hp[0] + '" cy="' + hp[1] + '" r="5.0" fill="#cbd5e1" stroke="#64748b" stroke-width="0.65"/>' +
               '<circle cx="' + hp[0] + '" cy="' + hp[1] + '" r="3.1" fill="#ffffff" stroke="#94a3b8" stroke-width="0.5"/>';
      }).join('');

      var svgCache =
        '<defs>' +
          '<linearGradient id="msv2-pcb" x1="0%" y1="0%" x2="100%" y2="100%">' +
            '<stop offset="0%" stop-color="#174596"/>' +
            '<stop offset="55%" stop-color="#123A80"/>' +
            '<stop offset="100%" stop-color="#0D2B61"/>' +
          '</linearGradient>' +
        '</defs>' +
        // Mega 2560 stepped-notch PCB outline (100 × 58 mm)
        '<polygon points="10,6 341.5,6 341.5,67.2 350,75.7 350,176.0 341.5,184.5 341.5,203.2 10,203.2" fill="url(#msv2-pcb)" stroke="#082452" stroke-width="1.8" stroke-linejoin="round"/>' +
        // Subtle cobalt PCB routing traces
        '<g stroke="#1F56B3" stroke-width="0.85" fill="none" opacity="0.55">' +
          '<path d="M54,48 H72 M54,88 H72 M54,132 H72"/>' +
          '<path d="M84,25 V33.5 M164,25 V33.5 M244,25 V33.5"/>' +
          '<path d="M308,48 H323 M308,88 H323 M308,132 H323"/>' +
          '<path d="M88,148 V186 M140,148 V186 M200,148 V186 M260,148 V186"/>' +
        '</g>' +
        holesSvg +
        topPadsSvg +
        leftColSvg +
        matrixSvg +
        bottomSvg +
        rightPadsSvg;

      return {
        kind: 'mega_sensor_shield_v2',
        name: 'Arduino Mega Sensor Shield V2.0',
        shortName: 'Mega 쉴드 V2.0',
        category: 'control',
        badge: 'Mega 허브 · 216 G/V/S',
        w: w, h: h,
        pins: pins,
        infoRegions: [
          { id: 'msv2_pwr_sel', label: 'PWR_SEL 점퍼', x: 24, y: 41, w: 26, h: 19, tooltip: EXT_PWR_TIP },
          { id: 'msv2_icsp',    label: 'ICSP (2×3)',   x: 23, y: 170, w: 25, h: 20, tooltip: 'SPI 프로그래밍 헤더 (D50 MISO / D51 MOSI / D52 SCK / RESET 공유 — 선택 단자)' },
          { id: 'msv2_bt',      label: 'Bluetooth (6P)', x: 101, y: 155, w: 49, h: 17, tooltip: '보조 블루투스 통신 헤더 (TX0/RX0 또는 Serial 공유 — 선택 단자, HC-06 RXD 3.3V 주의)' },
          { id: 'msv2_sd',      label: 'SD Card (6P 90°)', x: 154, y: 155, w: 48, h: 21, tooltip: 'SPI SD 카드 직각 헤더 (D50~D53 공유 — 선택 단자)' },
          { id: 'msv2_apc',     label: 'APC220 (7P 소켓)', x: 207, y: 155, w: 56, h: 17, tooltip: 'APC220 무선 모듈 전용 암 소켓 (선택 단자)' },
          { id: 'msv2_urf',     label: 'URF01 (4P)',   x: 78, y: 179, w: 32, h: 16, tooltip: 'URF01 초음파/아날로그 센서 보조 헤더 (선택 단자)' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    aht20_bmp280: (function () {
      var w = 114, h = 88;
      var pins = [
        { id: 'VIN', label: 'VIN', x: 24, y: 78, role: 'power_3v3', maxV: 3.3, voltage: '3.3V 전용 (5V 금지!)', side: 'bottom', pinStyle: 'male_pin', protocol: '라즈베리파이 물리 1번 (3.3V) 연결 · 5V 절대 금지' },
        { id: 'GND', label: 'GND', x: 46, y: 78, role: 'gnd', voltage: '0V', side: 'bottom', pinStyle: 'male_pin', protocol: '라즈베리파이 물리 9번 (GND) 연결' },
        { id: 'SCL', label: 'SCL', x: 68, y: 78, role: 'i2c_scl', voltage: '3.3V', side: 'bottom', pinStyle: 'male_pin', protocol: '라즈베리파이 물리 5번 (GPIO3 SCL)' },
        { id: 'SDA', label: 'SDA', x: 90, y: 78, role: 'i2c_sda', voltage: '3.3V', side: 'bottom', pinStyle: 'male_pin', protocol: '라즈베리파이 물리 3번 (GPIO2 SDA)' }
      ];
      var svgCache =
        '<defs><linearGradient id="aht20-pcb" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6741d9"/><stop offset="100%" stop-color="#4c2a85"/></linearGradient></defs>' +
        '<rect x="6" y="6" width="102" height="72" rx="8" fill="url(#aht20-pcb)" stroke="#2e1654" stroke-width="1.8"/>' +
        '<circle cx="18" cy="18" r="5" fill="#e5c86b" stroke="#8a6f24"/><circle cx="18" cy="18" r="2.8" fill="#f8fafc"/>' +
        '<circle cx="96" cy="18" r="5" fill="#e5c86b" stroke="#8a6f24"/><circle cx="96" cy="18" r="2.8" fill="#f8fafc"/>' +
        '<rect x="26" y="28" width="24" height="24" rx="2" fill="#f8f9fa" stroke="#adb5bd"/><rect x="33" y="35" width="10" height="10" rx="1" fill="#212529"/>' +
        '<rect x="68" y="31" width="18" height="16" rx="2" fill="#ced4da" stroke="#6c757d"/><circle cx="77" cy="39" r="2.2" fill="#1e293b"/>' +
        '<text x="57" y="18" text-anchor="middle" font-size="8.2" font-weight="800" fill="#fff">AHT20+BMP280</text>' +
        '<text x="57" y="60" text-anchor="middle" font-size="6.4" font-weight="700" fill="#fde047">3.3V 전용 (5V 금지)</text>' +
        '<text x="24" y="70" text-anchor="middle" font-size="6" font-weight="700" fill="#fff">VIN</text>' +
        '<text x="46" y="70" text-anchor="middle" font-size="6" font-weight="700" fill="#fff">GND</text>' +
        '<text x="68" y="70" text-anchor="middle" font-size="6" font-weight="700" fill="#fff">SCL</text>' +
        '<text x="90" y="70" text-anchor="middle" font-size="6" font-weight="700" fill="#fff">SDA</text>';
      return {
        kind: 'aht20_bmp280', name: 'AHT20+BMP280 온습도·기압', shortName: 'AHT20+BMP280',
        category: 'sensor', badge: '3.3V · 온습도+절대기압', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'aht_abs_p', label: '절대기압(hPa) vs 차압(Pa)', x: 22, y: 26, w: 66, h: 28,
            tooltip: '결정 107(v5.0): 파이 4가 BMP280 절대기압(hPa)을 읽어 기록·표시. 목표 +10~15Pa 양압 제어는 반드시 S9 SDP810 차압 센서를 사용.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    lcd1602_i2c: (function () {
      var w = 186, h = 92;
      var pins = [
        { id: 'GND', label: 'GND', x: 10, y: 24, role: 'gnd',      voltage: '0V', side: 'left', pinStyle: 'male_pin', protocol: '센서 레일(MB-102) − 연결' },
        { id: 'VCC', label: 'VCC', x: 10, y: 39, role: 'power_5v', voltage: '5V', side: 'left', pinStyle: 'male_pin', protocol: '센서 레일(MB-102) +5V 연결 (약 0.05A)' },
        { id: 'SDA', label: 'SDA', x: 10, y: 54, role: 'i2c_sda',  voltage: '5V', side: 'left', pinStyle: 'male_pin', protocol: 'v5.0: #2 안쪽 모형 RC522 위(정면 창 뒤) D47 S (115cm) / #3 들어가기(RC522 #1 위) D31 S (65cm)' },
        { id: 'SCL', label: 'SCL', x: 10, y: 69, role: 'i2c_scl',  voltage: '5V', side: 'left', pinStyle: 'male_pin', protocol: 'v5.0: #2 안쪽 모형 RC522 위(정면 창 뒤) D48 S (115cm) / #3 들어가기(RC522 #1 위) D32 S (65cm)' }
      ];
      var svgCache =
        '<defs><linearGradient id="lcd1602-scr" x1="0%" y1="0%" x2="0%" y2="100%"><stop offset="0%" stop-color="#1971c2"/><stop offset="100%" stop-color="#0b4ea2"/></linearGradient></defs>' +
        '<rect x="16" y="6" width="164" height="80" rx="6" fill="#1e6f50" stroke="#10422f" stroke-width="1.8"/>' +
        '<rect x="30" y="16" width="138" height="58" rx="3" fill="#1b1f24" stroke="#495057" stroke-width="1.2"/>' +
        '<rect x="38" y="24" width="122" height="42" rx="2" fill="url(#lcd1602-scr)" stroke="#093878"/>' +
        '<text x="99" y="40" text-anchor="middle" font-family="monospace" font-size="11" font-weight="700" fill="#e7f5ff">READY</text>' +
        '<text x="99" y="57" text-anchor="middle" font-family="monospace" font-size="9.5" font-weight="700" fill="#cfe9ff">TAP CARD</text>' +
        '<text x="99" y="82" text-anchor="middle" font-size="6.8" font-weight="700" fill="#d3f9d8">LCD1602 + I2C 백팩 (PCF8574)</text>' +
        '<text x="20" y="26" font-size="5.6" font-weight="700" fill="#fff">G</text>' +
        '<text x="20" y="41" font-size="5.6" font-weight="700" fill="#ffd8d8">V</text>' +
        '<text x="20" y="56" font-size="5.6" font-weight="700" fill="#b2f2bb">D</text>' +
        '<text x="20" y="71" font-size="5.6" font-weight="700" fill="#ffec99">C</text>';
      return {
        kind: 'lcd1602_i2c', name: 'LCD1602 + I2C 백팩', shortName: 'LCD1602 I2C',
        category: 'actuator', badge: '5V · SW-I2C 안내', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'lcd_bl', label: 'PCF8574 백팩 / v5.0 안내 문구', x: 36, y: 20, w: 126, h: 48,
            tooltip: 'v5.0(결정 95·96·97·105): #2 안쪽 모형 RC522 위·정면 투명 창 뒤(D47/48 · 115cm), #3 들어가기 RC522 #1 위(D31/32 · 65cm). 문구: READY/TAP CARD · ENTER · WAIT · ERROR/CALL STAFF. 백라이트 미점등 시 LED 점퍼 캡 확인.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    servo_sf006c: (function () {
      var w = 112, h = 88;
      var pins = [
        { id: 'SIG',    label: 'SIG', x: 24, y: 78, role: 'pwm',      voltage: '5V', side: 'bottom', protocol: '주황선 — 서보 보드 H5(D28 안쪽 문) / H6(D29 바깥문)' },
        { id: 'VCC_5V', label: '5V',  x: 56, y: 78, role: 'power_5v', voltage: '5V', side: 'bottom', protocol: '빨강선 — 서보 보드(COK-2310) 5V 전용' },
        { id: 'GND',    label: 'GND', x: 88, y: 78, role: 'gnd',      voltage: '0V', side: 'bottom', protocol: '갈색선 — 서보 보드 GND' }
      ];
      var svgCache =
        '<rect x="10" y="16" width="92" height="54" rx="5" fill="#2b303a" stroke="#111418" stroke-width="1.8"/>' +
        '<rect x="4" y="28" width="104" height="10" rx="2" fill="#3b4250" stroke="#111418" stroke-width="1"/>' +
        '<rect x="20" y="42" width="60" height="18" rx="3" fill="#f59f00" stroke="#b07100" stroke-width="0.9"/>' +
        '<text x="50" y="54" text-anchor="middle" font-size="8" font-weight="800" fill="#1a1d21">SF006C</text>' +
        '<circle cx="78" cy="24" r="10" fill="#495057" stroke="#adb5bd" stroke-width="1.2"/>' +
        '<rect x="74" y="20" width="30" height="8" rx="4" fill="#f8f9fa" stroke="#ced4da"/>' +
        '<text x="56" y="12" text-anchor="middle" font-size="6.4" font-weight="700" fill="#334155">클러치 디지털 서보</text>';
      return {
        kind: 'servo_sf006c', name: 'SF006C 디지털 서보 (클러치)', shortName: 'SF006C 서보',
        category: 'actuator', badge: '5V · D28/D29', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'sf_clutch', label: '과부하 클러치 보호', x: 18, y: 40, w: 66, h: 22,
            tooltip: '문이 걸리면 내부 클러치가 미끄러져 기어를 보호하며, 5초 이상 구속 시 자체 전류 차단(스톨 ≤550mA).' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    fan_80_12v: (function () {
      var w = 104, h = 98;
      var pins = [
        { id: 'VCC_12V',  label: '+12V', x: 30, y: 88, role: 'power_12v', voltage: '12V', side: 'bottom', protocol: '빨강선 — 팬 보드 PCT-213 구멍 2 (+12V) · 1N4007 은색 띠 쪽은 AOD4184 #3 ①에 직접 물림 (결정 114)' },
        { id: 'GND_LOAD', label: '−(FET)', x: 74, y: 88, role: 'gnd',     voltage: '12V 스위칭', side: 'bottom', protocol: '검정선 — AOD4184 #3 파란 단자 ② 부하 − (1N4007 띠 없는 쪽 직접 물림 · 140cm 16AWG 선은 자리 확정 후 PCT-212 연결)' }
      ];
      var svgCache =
        '<rect x="10" y="8" width="84" height="72" rx="8" fill="#1e293b" stroke="#0f172a" stroke-width="1.8"/>' +
        '<circle cx="52" cy="44" r="28" fill="#0f172a" stroke="#334155" stroke-width="1.5"/>' +
        '<circle cx="52" cy="44" r="10" fill="#1f5fb0" stroke="#74c0fc" stroke-width="1"/>' +
        '<path d="M52,34 C60,24 72,26 68,38 M62,44 C72,52 70,64 58,60 M52,54 C44,64 32,62 36,50 M42,44 C32,36 34,24 46,28" fill="none" stroke="#60a5fa" stroke-width="3.2" stroke-linecap="round"/>' +
        '<text x="52" y="47" text-anchor="middle" font-size="6.4" font-weight="800" fill="#fff">12V</text>' +
        '<text x="52" y="75" text-anchor="middle" font-size="5.6" font-weight="700" fill="#bae6fd">JDC 80mm 0.2A · 1N4007</text>';
      return {
        kind: 'fan_80_12v', name: '가습실 12V 팬 80mm (2선)', shortName: '가습실 12V 팬',
        category: 'actuator', badge: 'v5.1 · 12V · D6', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'f80_diode', label: '1N4007 장착 위치 (결정 114)', x: 14, y: 12, w: 76, h: 64,
            tooltip: '결정 114: 1N4007은 선 중간 납땜 대신 AOD4184 #3 파란 단자에 직접 물림(은색 띠→① 전원 +, 반대→② 부하 −). 140cm 16AWG 선은 팬 자리 확정 후 재단해 PCT-212 2개로 연결.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    leak_copper: (function () {
      var w = 114, h = 64;
      var pins = [
        { id: 'SIG', label: 'A3 S', x: 18, y: 20, role: 'analog', voltage: '5V (INPUT_PULLUP)', side: 'left', protocol: '구리선 1 → 쉴드 A3 S (1초에 1ms 풀업 · 젖으면 전압 하강)' },
        { id: 'GND', label: 'A3 G', x: 18, y: 44, role: 'gnd',    voltage: '0V', side: 'left', protocol: '구리선 2 → 쉴드 A3 G (물받이 바닥 1cm 간격)' }
      ];
      var svgCache =
        '<rect x="16" y="8" width="90" height="48" rx="6" fill="#ece8df" stroke="#a69c88" stroke-width="1.5"/>' +
        '<line x1="20" y1="20" x2="98" y2="20" stroke="#c87533" stroke-width="4.5" stroke-linecap="round"/>' +
        '<line x1="20" y1="44" x2="98" y2="44" stroke="#c87533" stroke-width="4.5" stroke-linecap="round"/>' +
        '<text x="59" y="34" text-anchor="middle" font-size="7" font-weight="800" fill="#6b4226">S13 맨 구리선 (1cm 간격)</text>';
      return {
        kind: 'leak_copper', name: '누수 감지선 (맨 구리선 S13)', shortName: 'S13 누수선',
        category: 'sensor', badge: 'A3 · INPUT_PULLUP', w: w, h: h, pins: pins,
        svg: function () { return svgCache; }
      };
    })(),

    estop_button: (function () {
      var w = 118, h = 86;
      var pins = [
        { id: 'V', label: 'V', x: 10, y: 24, role: 'power_5v', voltage: '5V', side: 'left', pinStyle: 'male_pin', protocol: '쉴드 D33 V (5V) 직결 · 센서 레일에 잇지 않음' },
        { id: 'G', label: 'G', x: 10, y: 43, role: 'gnd',      voltage: '0V', side: 'left', pinStyle: 'male_pin', protocol: '쉴드 D33 G (GND) 직결' },
        { id: 'S', label: 'S', x: 10, y: 62, role: 'digital',  voltage: '5V (LOW=누름)', side: 'left', pinStyle: 'male_pin', protocol: '쉴드 D33 S — 누르면 LOW(30ms 디바운스), 관제 리셋 전까지 비상 정지 유지' }
      ];
      var svgCache =
        '<defs>' +
          '<radialGradient id="estop-cap" cx="38%" cy="32%" r="65%">' +
            '<stop offset="0%" stop-color="#ff6b6b"/>' +
            '<stop offset="55%" stop-color="#e03131"/>' +
            '<stop offset="100%" stop-color="#991b1b"/>' +
          '</radialGradient>' +
        '</defs>' +
        '<rect x="16" y="6" width="96" height="74" rx="7" fill="#181c24" stroke="#0b0e13" stroke-width="1.8"/>' +
        '<circle cx="24" cy="14" r="3.2" fill="#e5c86b" stroke="#8a6f24"/><circle cx="24" cy="14" r="1.5" fill="#f8fafc"/>' +
        '<circle cx="104" cy="14" r="3.2" fill="#e5c86b" stroke="#8a6f24"/><circle cx="104" cy="14" r="1.5" fill="#f8fafc"/>' +
        '<circle cx="24" cy="72" r="3.2" fill="#e5c86b" stroke="#8a6f24"/><circle cx="24" cy="72" r="1.5" fill="#f8fafc"/>' +
        '<circle cx="104" cy="72" r="3.2" fill="#e5c86b" stroke="#8a6f24"/><circle cx="104" cy="72" r="1.5" fill="#f8fafc"/>' +
        '<rect x="46" y="21" width="44" height="44" rx="5" fill="#343a40" stroke="#64748b" stroke-width="1.2"/>' +
        '<circle cx="68" cy="43" r="18" fill="url(#estop-cap)" stroke="#7f1d1d" stroke-width="1.2"/>' +
        '<ellipse cx="62" cy="36" rx="6" ry="3.4" fill="#fff" opacity="0.38" transform="rotate(-24 62 36)"/>' +
        '<rect x="33" y="37" width="8" height="12" rx="1" fill="#111418" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<text x="24" y="26" font-size="6.4" font-weight="800" fill="#ff8787">V</text>' +
        '<text x="24" y="45" font-size="6.4" font-weight="800" fill="#cbd5e1">G</text>' +
        '<text x="24" y="64" font-size="6.4" font-weight="800" fill="#69db7c">S</text>' +
        '<text x="68" y="16" text-anchor="middle" font-size="6.2" font-weight="800" fill="#fde68a">YFROBOT A2 · D33</text>' +
        '<text x="68" y="76" text-anchor="middle" font-size="5.6" font-weight="700" fill="#fca5a5">비상 정지 (LOW=누름)</text>';
      return {
        kind: 'estop_button', name: '비상 정지 버튼 (YFROBOT A2)', shortName: '비상 버튼 A2',
        category: 'sensor', badge: 'D33 · V/G/S · LOW=누름', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'estop_note', label: '비상 정지 시연 버튼 (결정 106)', x: 46, y: 21, w: 44, h: 44,
            tooltip: 'v5.0: 총 3개 중 바깥벽 1개만 D33에 실배선(안쪽 2개는 모형). 메가 코드로 읽는 시연용이라 단선 시 안 누름 처리 — 전원 차단은 멀티탭 전체 스위치 사용.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    door_foil_contact: (function () {
      var w = 114, h = 64;
      var pins = [
        { id: 'SIG', label: 'S', x: 18, y: 22, role: 'digital', voltage: '5V (INPUT_PULLUP)', side: 'left', protocol: '은박지 조각 1 → S14(D22 S) / S15(D24 S) · LOW=닫힘' },
        { id: 'GND', label: 'G', x: 18, y: 42, role: 'gnd',     voltage: '0V', side: 'left', protocol: '은박지 조각 2 → 같은 핀 G' }
      ];
      var svgCache =
        '<rect x="16" y="8" width="90" height="48" rx="6" fill="#495057" stroke="#212529" stroke-width="1.5"/>' +
        '<rect x="24" y="15" width="32" height="34" rx="2" fill="#dee2e6" stroke="#868e96"/>' +
        '<rect x="66" y="15" width="32" height="34" rx="2" fill="#dee2e6" stroke="#868e96"/>' +
        '<text x="61" y="35" text-anchor="middle" font-size="8" font-weight="800" fill="#ffd43b">‖</text>' +
        '<text x="61" y="54" text-anchor="middle" font-size="5.8" font-weight="700" fill="#f8f9fa">은박지 접점 (LOW=닫힘)</text>';
      return {
        kind: 'door_foil_contact', name: '문 닫힘 은박지 접점 (S14/S15)', shortName: '문 은박지 접점',
        category: 'sensor', badge: 'D22/D24 · LOW=닫힘', w: w, h: h, pins: pins,
        svg: function () { return svgCache; }
      };
    })(),

    imx477_hq_cam: (function () {
      var w = 112, h = 92;
      var pins = [
        { id: 'CSI', label: 'CSI', x: 56, y: 84, role: 'csi', voltage: 'MIPI CSI', side: 'bottom', protocol: '전시용 별도 비전 라즈베리파이 4 CSI 리본 연결' }
      ];
      var svgCache =
        '<rect x="14" y="8" width="84" height="72" rx="6" fill="#1f5132" stroke="#0f2d1b" stroke-width="1.8"/>' +
        '<circle cx="56" cy="44" r="24" fill="#16191d" stroke="#adb5bd" stroke-width="1.6"/>' +
        '<circle cx="56" cy="44" r="14" fill="#1d4ed8" stroke="#93c5fd" stroke-width="1.2"/>' +
        '<circle cx="51" cy="39" r="3.5" fill="#fff" opacity="0.4"/>' +
        '<text x="56" y="75" text-anchor="middle" font-size="6.4" font-weight="800" fill="#d3f9d8">IMX477 HQ 6mm</text>';
      return {
        kind: 'imx477_hq_cam', name: 'HQ 카메라 IMX477 (6mm 렌즈)', shortName: 'IMX477 HQ',
        category: 'sensor', badge: '비전 Pi CSI', w: w, h: h, pins: pins,
        svg: function () { return svgCache; }
      };
    })(),

    fan_board_12v: (function () {
      var w = 232, h = 152;
      var pins = [
        { id: 'IN_12V',     label: '+12V',   x: 12,  y: 28,  role: 'power_12v', voltage: '12V (2A퓨즈)', side: 'left',   protocol: '상단 7열 2~5행: 12V 5A(DS651205C) 점선(+) → PCT-212(결정 115) → ATO 2A 퓨즈(문제 시 3A) → +12V 줄' },
        { id: 'IN_GND',     label: '−12V',   x: 12,  y: 50,  role: 'gnd',       voltage: '0V',          side: 'left',   protocol: '상단 5열 2~5행: 12V 5A 글씨 쪽(−) → PCT-212(결정 115) → − 줄 (470µF 35V 띠 쪽)' },
        { id: 'COMMON_GND', label: '공통GND', x: 12,  y: 72,  role: 'gnd',       voltage: '0V',          side: 'left',   protocol: '44행 1~4열 수 핀 4개(결정 111) — 1번: 쉴드 D13 G · 2번: 서보 보드 57행 · 3번: 센서 레일 − · 4번: 예비' },
        { id: 'HUMID_12V',  label: '가습12V', x: 12,  y: 122, role: 'power_12v', voltage: '12V (퓨즈뒤)', side: 'left',   protocol: '하단 54~57행 (16AWG 파랑·검정): 가습실 12V 팬/AOD4184 #3용 · 1N4007은 AOD4184 #3 ①/② 직접 물림(결정 114)' },
        { id: 'D11_PWM',    label: 'D11',    x: 46,  y: 144, role: 'pwm',       voltage: '5V (330Ω)',   side: 'bottom', protocol: '16열 13행 · 330Ω 보호 #1 → 메가 D11 S (F1·F2는 11열 14·24행 앞면 수 핀 점퍼선 연결 · 결정 110)' },
        { id: 'D12_PWM',    label: 'D12',    x: 82,  y: 144, role: 'pwm',       voltage: '5V (330Ω)',   side: 'bottom', protocol: '15열 33행 · 330Ω 보호 #2 → 메가 D12 S / 우노 D10 [S] (Timer1 OC1B 25kHz · F3 전용)' },
        { id: 'PU_5V',      label: 'PU 5V',  x: 118, y: 144, role: 'power_5v',  voltage: '5V (10kΩ×3)', side: 'bottom', protocol: '17열 40행 풀업 줄(표기 D18 V) → 메가 D18 V / 우노 D2 [V] (5V 전용 · +12V 절대 금지!)' },
        { id: 'D18_T1',     label: 'D18',    x: 152, y: 144, role: 'digital',   voltage: '5V',          side: 'bottom', protocol: '15열 16행 · F1 직렬 10kΩ → 메가 D18 S / 우노 D2 [S] (INT0)' },
        { id: 'D19_T2',     label: 'D19',    x: 180, y: 144, role: 'digital',   voltage: '5V',          side: 'bottom', protocol: '15열 26행 · F2 직렬 10kΩ → 메가 D19 S / 우노 D3 [S] (INT1)' },
        { id: 'D2_T3',      label: 'D2',     x: 208, y: 144, role: 'digital',   voltage: '5V',          side: 'bottom', protocol: '15열 36행 · F3 직렬 10kΩ → 메가 D2 S / 우노 D4 [S] (PCINT20)' },
        { id: 'F1_12V',  label: 'F1+', x: 46,  y: 10, role: 'power_12v', voltage: '12V', side: 'top', protocol: '14행 7열: F1 챔버 P12 Pro #1 2번 (+12V)' },
        { id: 'F1_GND',  label: 'F1−', x: 62,  y: 10, role: 'gnd',       voltage: '0V',  side: 'top', protocol: '14행 6열(검정 점): F1 챔버 P12 Pro #1 1번 (GND)' },
        { id: 'F1_TACH', label: 'F1T', x: 78,  y: 10, role: 'digital',   voltage: '5V',  side: 'top', protocol: '14행 8열: F1 챔버 P12 Pro #1 3번 (TACH)' },
        { id: 'F1_PWM',  label: 'F1P', x: 94,  y: 10, role: 'pwm',       voltage: '5V',  side: 'top', protocol: '14행 9열: F1 PWM · 11열 14행 앞면 수 핀 → F2 11열 24행 점퍼선 연결(결정 110)' },
        { id: 'F2_12V',  label: 'F2+', x: 118, y: 10, role: 'power_12v', voltage: '12V', side: 'top', protocol: '24행 7열: F2 챔버 P12 Pro #2 2번 (+12V)' },
        { id: 'F2_GND',  label: 'F2−', x: 134, y: 10, role: 'gnd',       voltage: '0V',  side: 'top', protocol: '24행 6열(검정 점): F2 챔버 P12 Pro #2 1번 (GND)' },
        { id: 'F2_TACH', label: 'F2T', x: 150, y: 10, role: 'digital',   voltage: '5V',  side: 'top', protocol: '24행 8열: F2 챔버 P12 Pro #2 3번 (TACH)' },
        { id: 'F2_PWM',  label: 'F2P', x: 166, y: 10, role: 'pwm',       voltage: '5V',  side: 'top', protocol: '24행 9열: F2 PWM · 11열 24행 앞면 수 핀 ↔ F1 11열 14행 암-암 점퍼선(결정 110)' },
        { id: 'F3_12V',  label: 'F3+', x: 186, y: 10, role: 'power_12v', voltage: '12V', side: 'top', protocol: '34행 7열: F3 에어샤워 P12 Pro #3 2번 (+12V)' },
        { id: 'F3_GND',  label: 'F3−', x: 199, y: 10, role: 'gnd',       voltage: '0V',  side: 'top', protocol: '34행 6열(검정 점): F3 에어샤워 P12 Pro #3 1번 (GND)' },
        { id: 'F3_TACH', label: 'F3T', x: 212, y: 10, role: 'digital',   voltage: '5V',  side: 'top', protocol: '34행 8열: F3 에어샤워 P12 Pro #3 3번 (TACH)' },
        { id: 'F3_PWM',  label: 'F3P', x: 224, y: 10, role: 'pwm',       voltage: '5V',  side: 'top', protocol: '34행 9열: F3 에어샤워 P12 Pro #3 4번 (PWM)' }
      ];
      var svgCache =
        '<rect x="16" y="14" width="212" height="124" rx="8" fill="#2f6f44" stroke="#183f25" stroke-width="2"/>' +
        '<rect x="28" y="34" width="46" height="28" rx="4" fill="#1e2228" stroke="#868e96"/>' +
        '<text x="51" y="51" text-anchor="middle" font-size="6.8" font-weight="800" fill="#fcc419">ATO 2A</text>' +
        '<circle cx="51" cy="88" r="14" fill="#1b1f24" stroke="#ced4da" stroke-width="1.2"/>' +
        '<text x="51" y="90" text-anchor="middle" font-size="6" font-weight="700" fill="#fff">470µF</text>' +
        '<text x="51" y="98" text-anchor="middle" font-size="5.2" fill="#adb5bd">35V</text>' +
        '<rect x="86" y="42" width="130" height="22" rx="3" fill="#e3c598" stroke="#8c6d3f"/>' +
        '<text x="151" y="56" text-anchor="middle" font-size="7" font-weight="800" fill="#2b2112">10kΩ ×6 (TACH 직렬+풀업)</text>' +
        '<rect x="86" y="74" width="130" height="22" rx="3" fill="#339af0" stroke="#1864ab"/>' +
        '<text x="151" y="88" text-anchor="middle" font-size="7" font-weight="800" fill="#fff">330Ω ×2 (D11·D12 PWM 보호)</text>' +
        '<text x="151" y="116" text-anchor="middle" font-size="9" font-weight="800" fill="#d3f9d8">12V 5A 팬 보드 (만능기판 #2)</text>' +
        '<text x="151" y="128" text-anchor="middle" font-size="5.8" fill="#b2f2bb">v5.1 · 11열점퍼 · 44행GND 4핀 · PCT-212</text>';
      return {
        kind: 'fan_board_12v', name: '12V 5A 팬 보드 (만능기판 #2)', shortName: '12V 팬 보드',
        category: 'control', badge: 'v5.1 · 330Ω×2 · 44행GND · PCT212', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'fb_330', label: 'v5.1 PWM 보호 330Ω ×2 · 점퍼핀', x: 86, y: 74, w: 130, h: 22,
            tooltip: '결정 93: 330Ω 직렬 삽입으로 12V 오접촉 시 MCU 핀 전류 ≤34mA 보호. 결정 110: F1(11열 14행)과 F2(11열 24행) 속도 선은 앞면 수 핀 2개 + 암-암 점퍼선으로 연결.' },
          { id: 'fb_humid_warn', label: '하단 54~57행 가습실 팬 선 절연 주의', x: 20, y: 108, w: 62, h: 26,
            tooltip: 'P12 Pro만 우노로 테스트할 때 7열 파랑 선(+12V)은 PCT-213 구멍에 꽂아 레버를 닫고, 5열 검정 선(−) 끝은 절연 테이프로 감아 단락을 막으세요.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    fan_board_12v_perf: (function () {
      var P = 11, OX = 32, OY = 36, COLS = 18, ROWS = 58;
      var BW = COLS * P, BH = ROWS * P; // 198 x 638
      var w = 390, h = 720;
      var hx = function (c) { return +(OX + (c - 0.5) * P).toFixed(1); };
      var hy = function (r) { return +(OY + (r - 0.5) * P).toFixed(1); };
      var colMap = { P: '#d02b2b', N: '#343a40', S: '#6741d9', T: '#0b7285', V: '#d98200' };

      // Helper: 4-band axial resistor drawn between (c1, r) and (c2, r)
      function drawResistor(c1, c2, r, bands, lbl) {
        var x1 = hx(c1), x2 = hx(c2), y = hy(r);
        var bx = x1 + 6, bw = (x2 - x1) - 12, bh = 8.4;
        var out = '<line x1="' + x1 + '" y1="' + y + '" x2="' + x2 + '" y2="' + y + '" stroke="#7a7f85" stroke-width="2"/>' +
          '<rect x="' + bx.toFixed(1) + '" y="' + (y - bh / 2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + bh + '" rx="3" fill="#e8d3a6" stroke="#8a6a2a" stroke-width="1"/>';
        bands.forEach(function (bc, idx) {
          out += '<rect x="' + (bx + 4 + idx * 6.4).toFixed(1) + '" y="' + (y - bh / 2).toFixed(1) + '" width="3.1" height="' + bh + '" fill="' + bc + '"/>';
        });
        out += '<circle cx="' + x1 + '" cy="' + y + '" r="2.2" fill="#495057" stroke="#fff" stroke-width="0.6"/>' +
          '<circle cx="' + x2 + '" cy="' + y + '" r="2.2" fill="#495057" stroke="#fff" stroke-width="0.6"/>';
        if (lbl) {
          out += '<text x="' + (x1 - 4).toFixed(1) + '" y="' + (y + 2.4).toFixed(1) + '" text-anchor="end" font-size="6" font-weight="700" fill="#495057">' + lbl + '</text>';
        }
        return out;
      }

      // Helper: 4-pin black fan header at (cols 6..9, row r)
      function drawHeader(r, tag, sub) {
        var x0 = hx(6) - P / 2, y0 = hy(r) - P / 2;
        var pinColors = [colMap.N, colMap.P, colMap.T, colMap.S];
        var out = '<rect x="' + x0.toFixed(1) + '" y="' + y0.toFixed(1) + '" width="' + (4 * P) + '" height="' + P + '" rx="2" fill="#2b2f33" stroke="#000" stroke-width="0.9"/>' +
          '<circle cx="' + (x0 - 4.2).toFixed(1) + '" cy="' + hy(r) + '" r="2" fill="#111"/>';
        pinColors.forEach(function (pc, i) {
          out += '<circle cx="' + hx(6 + i) + '" cy="' + hy(r) + '" r="3.1" fill="' + pc + '" stroke="#f8f9fa" stroke-width="1.1"/>';
        });
        out += '<text x="' + (x0 - 8).toFixed(1) + '" y="' + (hy(r) - 1.5).toFixed(1) + '" text-anchor="end" font-size="6.8" font-weight="800" fill="#1e293b">' + tag + '</text>' +
          '<text x="' + (x0 - 8).toFixed(1) + '" y="' + (hy(r) + 5.8).toFixed(1) + '" text-anchor="end" font-size="5.2" font-weight="700" fill="#64748b">' + sub + '</text>';
        return out;
      }

      // Build hole grid + labels
      var holesSvg = '';
      var labelsSvg = '';
      for (var c = 1; c <= COLS; c++) {
        var lc = c === 5 ? colMap.N : (c === 7 ? colMap.P : '#868e96');
        var fw = (c === 5 || c === 7) ? '800' : '600';
        labelsSvg += '<text x="' + hx(c) + '" y="' + (OY - 6) + '" text-anchor="middle" font-size="6.2" font-weight="' + fw + '" fill="' + lc + '">' + c + '</text>';
        labelsSvg += '<text x="' + hx(c) + '" y="' + (OY + BH + 9) + '" text-anchor="middle" font-size="6.2" font-weight="' + fw + '" fill="' + lc + '">' + c + '</text>';
      }
      var showRows = { 2:1, 5:1, 9:1, 10:1, 13:1, 14:1, 15:1, 16:1, 18:1, 20:1, 24:1, 25:1, 26:1, 28:1, 30:1, 33:1, 34:1, 35:1, 36:1, 38:1, 40:1, 44:1, 45:1, 50:1, 54:1, 55:1, 57:1 };
      for (var r = 1; r <= ROWS; r++) {
        if (showRows[r]) {
          var isKey = (r === 14 || r === 24 || r === 34 || r === 40 || r === 44 || r === 9 || r === 54);
          labelsSvg += '<text x="' + (OX - 5) + '" y="' + (hy(r) + 2.2).toFixed(1) + '" text-anchor="end" font-size="' + (isKey ? '6.6' : '5.6') + '" font-weight="' + (isKey ? '800' : '600') + '" fill="' + (isKey ? '#1e293b' : '#868e96') + '">' + r + '</text>';
        }
        for (var cc = 1; cc <= COLS; cc++) {
          if ((cc === 1 && r === 1) || (cc === 1 && r === ROWS)) {
            holesSvg += '<circle cx="' + hx(cc) + '" cy="' + hy(r) + '" r="4.4" fill="#fff" stroke="#334155" stroke-width="1.2"/>';
          } else {
            holesSvg += '<circle cx="' + hx(cc) + '" cy="' + hy(r) + '" r="2.9" fill="#fff" stroke="#c3bba6" stroke-width="0.9"/>';
          }
        }
      }

      // Translucent backside solder traces (X-ray overlay matching gen_solder.py)
      var traceSvg =
        '<g opacity="0.34" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
          // 5열 - bus & 7열 +12V bus
          '<line x1="' + hx(5) + '" y1="' + hy(2) + '" x2="' + hx(5) + '" y2="' + hy(57) + '" stroke="' + colMap.N + '" stroke-width="6.2"/>' +
          '<line x1="' + hx(7) + '" y1="' + hy(2) + '" x2="' + hx(7) + '" y2="' + hy(57) + '" stroke="' + colMap.P + '" stroke-width="6.2"/>' +
          // Row 44 GND bus (cols 2..5)
          '<line x1="' + hx(2) + '" y1="' + hy(44) + '" x2="' + hx(5) + '" y2="' + hy(44) + '" stroke="' + colMap.N + '" stroke-width="6.2"/>' +
          '<line x1="' + hx(2) + '" y1="' + hy(44) + '" x2="' + hx(4) + '" y2="' + hy(44) + '" stroke="#e8a13a" stroke-width="2.4" opacity="0.9"/>' +
          // 17열 5V pullup rail (rows 18..40)
          '<line x1="' + hx(17) + '" y1="' + hy(18) + '" x2="' + hx(17) + '" y2="' + hy(40) + '" stroke="' + colMap.V + '" stroke-width="4.2"/>' +
          // Per-header traces (F1=14, F2=24, F3=34)
          [14, 24, 34].map(function (hr) {
            return '' +
              '<line x1="' + hx(5) + '" y1="' + hy(hr) + '" x2="' + hx(6) + '" y2="' + hy(hr) + '" stroke="' + colMap.N + '" stroke-width="4.8"/>' +
              '<polyline points="' + hx(8) + ',' + hy(hr) + ' ' + hx(8) + ',' + hy(hr + 2) + ' ' + hx(10) + ',' + hy(hr + 2) + ' ' + hx(10) + ',' + hy(hr + 4) + '" stroke="' + colMap.T + '" stroke-width="4"/>' +
              '<line x1="' + hx(14) + '" y1="' + hy(hr + 2) + '" x2="' + hx(15) + '" y2="' + hy(hr + 2) + '" stroke="' + colMap.T + '" stroke-width="4"/>' +
              '<line x1="' + hx(14) + '" y1="' + hy(hr + 4) + '" x2="' + hx(17) + '" y2="' + hy(hr + 4) + '" stroke="' + colMap.V + '" stroke-width="4"/>' +
              '<line x1="' + hx(9) + '" y1="' + hy(hr) + '" x2="' + hx(hr < 30 ? 12 : 11) + '" y2="' + hy(hr) + '" stroke="' + colMap.S + '" stroke-width="4"/>';
          }).join('') +
          // F1/F2 PWM jumper (12,14) <-> (12,24) and 330R exit stubs
          '<line x1="' + hx(12) + '" y1="' + hy(14) + '" x2="' + hx(12) + '" y2="' + hy(24) + '" stroke="' + colMap.S + '" stroke-width="3.2" stroke-dasharray="4 3"/>' +
          '<line x1="' + hx(16) + '" y1="' + hy(14) + '" x2="' + hx(16) + '" y2="' + hy(13) + '" stroke="' + colMap.S + '" stroke-width="4"/>' +
          '<line x1="' + hx(15) + '" y1="' + hy(34) + '" x2="' + hx(15) + '" y2="' + hy(33) + '" stroke="' + colMap.S + '" stroke-width="4"/>' +
        '</g>';

      var R10K = ['#6b3f1d', '#111111', '#e07a1f', '#c9a227'];
      var R330 = ['#e07a1f', '#e07a1f', '#6b3f1d', '#c9a227'];

      // Exiting signal leads from exact perfboard holes -> right pin strip (x=378)
      function exitLead(col, row, color, line1, line2) {
        var x0 = hx(col), y0 = hy(row);
        return '' +
          '<line x1="' + x0 + '" y1="' + y0 + '" x2="378" y2="' + y0 + '" stroke="' + color + '" stroke-width="2.6" stroke-linecap="round"/>' +
          '<circle cx="' + x0 + '" cy="' + y0 + '" r="3.2" fill="' + color + '" stroke="#fff" stroke-width="1"/>' +
          '<rect x="234" y="' + (y0 - 11.5).toFixed(1) + '" width="136" height="21" rx="4" fill="#ffffff" fill-opacity="0.93" stroke="' + color + '" stroke-width="1"/>' +
          '<text x="239" y="' + (y0 - 2.2).toFixed(1) + '" font-size="6.1" font-weight="800" fill="' + color + '">' + line1 + '</text>' +
          '<text x="239" y="' + (y0 + 6.3).toFixed(1) + '" font-size="5.6" font-weight="700" fill="#334155">' + line2 + '</text>';
      }

      var svgCache =
        // Header Title Bar above perfboard
        '<rect x="2" y="2" width="386" height="20" rx="5" fill="#1e293b"/>' +
        '<text x="195" y="15" text-anchor="middle" font-size="8.4" font-weight="800" fill="#f8fafc">12V 5A 팬 보드 타공판 상세 (앞면 · 뒷면 동박 투시 · 1~18열 × 1~58행)</text>' +
        // Perfboard cream PCB body
        '<rect x="' + OX + '" y="' + OY + '" width="' + BW + '" height="' + BH + '" fill="#faf7ee" stroke="#334155" stroke-width="1.6"/>' +
        '<line x1="' + (OX + BW) + '" y1="' + OY + '" x2="' + (OX + BW) + '" y2="' + (OY + BH) + '" stroke="#64748b" stroke-width="1.4" stroke-dasharray="4 4"/>' +
        // Faint dashed note on omitted right edge
        '<text x="' + (OX + BW + 4) + '" y="68" font-size="5.4" fill="#64748b" font-weight="700">19~37열 생략</text>' +
        // Backside solder traces (translucent)
        traceSvg +
        // Perfboard holes & row/col labels
        holesSvg +
        labelsSvg +
        // Top 12V & GND leads (cols 7 & 5, rows 2..5)
        '<line x1="' + hx(7) + '" y1="14" x2="' + hx(7) + '" y2="' + hy(5) + '" stroke="' + colMap.P + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '<line x1="' + hx(5) + '" y1="14" x2="' + hx(5) + '" y2="' + hy(5) + '" stroke="' + colMap.N + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '<rect x="' + (hx(10) - 2) + '" y="' + (hy(2) - 2) + '" width="102" height="24" rx="4" fill="#fff8e1" stroke="#f59e0b" stroke-width="0.9"/>' +
        '<text x="' + (hx(10) + 3) + '" y="' + (hy(2) + 8) + '" font-size="5.9" font-weight="800" fill="#92400e">상단 2~5행 전원 입력</text>' +
        '<text x="' + (hx(10) + 3) + '" y="' + (hy(2) + 17) + '" font-size="5.3" font-weight="700" fill="#334155">7열 +12V(2A퓨즈) · 5열 −</text>' +
        // 470uF 35V Electrolytic Capacitor (row 9, col 6, - stripe on col 5, + on col 7)
        '<circle cx="' + hx(6) + '" cy="' + hy(9) + '" r="20.5" fill="#dfe7f2" stroke="#33506f" stroke-width="1.4"/>' +
        '<path d="M ' + (hx(6) - 11.5).toFixed(1) + ' ' + (hy(9) - 16.9).toFixed(1) + ' A 20.5 20.5 0 0 0 ' + (hx(6) - 11.5).toFixed(1) + ' ' + (hy(9) + 16.9).toFixed(1) + ' Z" fill="#7d8790"/>' +
        '<circle cx="' + hx(5) + '" cy="' + hy(9) + '" r="2.7" fill="' + colMap.N + '" stroke="#fff" stroke-width="0.9"/>' +
        '<circle cx="' + hx(7) + '" cy="' + hy(9) + '" r="2.7" fill="' + colMap.P + '" stroke="#fff" stroke-width="0.9"/>' +
        '<text x="' + (hx(6) + 25) + '" y="' + (hy(9) - 2) + '" font-size="6.4" font-weight="800" fill="#1e293b">470µF 35V</text>' +
        '<text x="' + (hx(6) + 25) + '" y="' + (hy(9) + 6.5) + '" font-size="5.3" font-weight="700" fill="#475569">띠 5열(−) · 긴다리 7열(+)</text>' +
        // Section mini-labels above F1/F2/F3
        '<text x="234" y="' + (hy(12) + 2) + '" font-size="6.8" font-weight="800" fill="#0f172a">F1 챔버 P12 Pro #1 (14행)</text>' +
        '<text x="234" y="' + (hy(22) + 2) + '" font-size="6.8" font-weight="800" fill="#0f172a">F2 챔버 P12 Pro #2 (24행)</text>' +
        '<text x="234" y="' + (hy(24) + 2) + '" font-size="5.6" font-weight="700" fill="' + colMap.S + '">↳ 속도: 12열 점퍼로 F1(D11)과 이음</text>' +
        '<text x="234" y="' + (hy(31) + 4) + '" font-size="6.8" font-weight="800" fill="#0f172a">F3 에어샤워 P12 Pro #3 (34행)</text>' +
        // F1, F2, F3 Headers
        drawHeader(14, 'F1', '14행') +
        drawHeader(24, 'F2', '24행') +
        drawHeader(34, 'F3', '34행') +
        // 330Ω protection resistors (2)
        drawResistor(12, 16, 14, R330, '330Ω') +
        drawResistor(11, 15, 34, R330, '330Ω') +
        // 10kΩ TACH series & pullup resistors (6)
        drawResistor(10, 14, 16, R10K, '10k') +
        drawResistor(10, 14, 18, R10K, '10k') +
        drawResistor(10, 14, 26, R10K, '10k') +
        drawResistor(10, 14, 28, R10K, '10k') +
        drawResistor(10, 14, 36, R10K, '10k') +
        drawResistor(10, 14, 38, R10K, '10k') +
        // Inline hole callout for pullup column 17
        '<text x="' + (hx(17) - 3) + '" y="' + (hy(21)) + '" transform="rotate(-90 ' + (hx(17) - 3) + ' ' + hy(21) + ')" text-anchor="middle" font-size="5.2" font-weight="800" fill="#b45309">17열 풀업 5V</text>' +
        // Row 44 dashed common GND lead from 2~4열 44행 -> right exit pin
        '<line x1="' + hx(2) + '" y1="' + hy(44) + '" x2="' + hx(4) + '" y2="' + hy(44) + '" stroke="#e8a13a" stroke-width="2.6" stroke-linecap="round"/>' +
        '<line x1="' + hx(4) + '" y1="' + hy(44) + '" x2="234" y2="' + hy(44) + '" stroke="' + colMap.N + '" stroke-width="2.4" stroke-dasharray="5 3" stroke-linecap="round"/>' +
        // Right exiting signal leads with exact hole + Mega->Uno label boxes
        exitLead(16, 13, colMap.S, '16열 13행 · D11(330Ω) → 우노 D9[S]',  'F1·F2 공용 25kHz PWM (OC1A)') +
        exitLead(15, 16, colMap.T, '15열 16행 · D18(10kΩ) → 우노 D2[S]',  'F1 TACH 회전수 (INT0)') +
        exitLead(15, 26, colMap.T, '15열 26행 · D19(10kΩ) → 우노 D3[S]',  'F2 TACH 회전수 (INT1)') +
        exitLead(15, 33, colMap.S, '15열 33행 · D12(330Ω) → 우노 D10[S]', 'F3 에어샤워 25kHz PWM (OC1B)') +
        exitLead(15, 36, colMap.T, '15열 36행 · D2(10kΩ) → 우노 D4[S]',   'F3 TACH 회전수 (PCINT20)') +
        exitLead(17, 40, colMap.V, '17열 40행 · D18 V → 우노 D2[V]',      '풀업 5V 전용 (+12V 절대 금지!)') +
        exitLead(4,  44, colMap.N, '2~4열 44행 · 공통GND → 우노 D9[G]',   '뒷면 5열 연결 · 별도 분기 불필요') +
        // Bottom 54~57행 Humidifier fan split warning
        '<line x1="' + hx(7) + '" y1="' + hy(54) + '" x2="' + hx(7) + '" y2="698" stroke="#1971c2" stroke-width="3.6" stroke-linecap="round"/>' +
        '<line x1="' + hx(5) + '" y1="' + hy(54) + '" x2="' + hx(5) + '" y2="698" stroke="#212529" stroke-width="3.6" stroke-linecap="round"/>' +
        '<rect x="234" y="' + (hy(55) - 12).toFixed(1) + '" width="144" height="36" rx="5" fill="#fffbeb" stroke="#d97706" stroke-width="1.2"/>' +
        '<text x="240" y="' + (hy(55) - 1).toFixed(1) + '" font-size="6.1" font-weight="800" fill="#92400e">하단 54~57행 가습실 팬 선</text>' +
        '<text x="240" y="' + (hy(55) + 9).toFixed(1) + '" font-size="5.5" font-weight="700" fill="#78350f">7열 파랑 → PCT-213 레버 닫음</text>' +
        '<text x="240" y="' + (hy(55) + 18).toFixed(1) + '" font-size="5.5" font-weight="700" fill="#78350f">5열 검정 → 끝 절연 테이프 마감</text>' +
        // Legend strip below perfboard
        '<text x="131" y="712" text-anchor="middle" font-size="5.5" font-weight="700" fill="#475569">● 헤더 왼쪽 검정 점 = 1번 핀(GND) · 반투명 줄 = 뒷면 납땜 동박</text>';

      var pins = [
        // Top power input
        { id: 'IN_12V',     label: '+12V (7열 2~5행)',  x: hx(7), y: 14,     role: 'power_12v', voltage: '12V (2A퓨즈)', side: 'top',    protocol: '상단 7열 2~5행: 12V 5A 어댑터 + → ATO 2A 방수 퓨즈 → +12V 줄' },
        { id: 'IN_GND',     label: '− GND (5열 2~5행)', x: hx(5), y: 14,     role: 'gnd',       voltage: '0V',          side: 'top',    protocol: '상단 5열 2~5행: 12V 5A 어댑터 − 줄 (470µF 35V 띠 쪽)' },
        // Bottom humidifier output
        { id: 'HUMID_12V',  label: '가습12V (7열 54~57행)', x: hx(7), y: 698, role: 'power_12v', voltage: '12V (퓨즈뒤)', side: 'bottom', protocol: '하단 54~57행 7열 파랑 선: P12 Pro 테스트 시 PCT-213에 꽂고 레버 닫음' },
        // Right exiting signal & common GND leads (exact row heights!)
        { id: 'D11_PWM',    label: 'D11 (16열13행)',    x: 378,   y: hy(13), role: 'pwm',       voltage: '5V (330Ω)',   side: 'right',  protocol: '16열 13행 · 330Ω 보호 #1 → 우노 D9 [S] (Timer1 OC1A 25kHz · F1/F2 공용)' },
        { id: 'D18_T1',     label: 'D18 (15열16행)',    x: 378,   y: hy(16), role: 'digital',   voltage: '5V',          side: 'right',  protocol: '15열 16행 · F1 직렬 10kΩ → 우노 D2 [S] (INT0 · F1 회전수)' },
        { id: 'D19_T2',     label: 'D19 (15열26행)',    x: 378,   y: hy(26), role: 'digital',   voltage: '5V',          side: 'right',  protocol: '15열 26행 · F2 직렬 10kΩ → 우노 D3 [S] (INT1 · F2 회전수)' },
        { id: 'D12_PWM',    label: 'D12 (15열33행)',    x: 378,   y: hy(33), role: 'pwm',       voltage: '5V (330Ω)',   side: 'right',  protocol: '15열 33행 · 330Ω 보호 #2 → 우노 D10 [S] (Timer1 OC1B 25kHz · F3 전용)' },
        { id: 'D2_T3',      label: 'D2 (15열36행)',     x: 378,   y: hy(36), role: 'digital',   voltage: '5V',          side: 'right',  protocol: '15열 36행 · F3 직렬 10kΩ → 우노 D4 [S] (PCINT20 · F3 회전수)' },
        { id: 'PU_5V',      label: 'PU 5V (17열40행)',  x: 378,   y: hy(40), role: 'power_5v',  voltage: '5V (10kΩ×3)', side: 'right',  protocol: '17열 40행 풀업 줄(표기 D18 V) → 우노 D2 [V] (5V 전용 · +12V 절대 금지!)' },
        { id: 'COMMON_GND', label: '공통GND (44행)',    x: 378,   y: hy(44), role: 'gnd',       voltage: '0V',          side: 'right',  protocol: '뒷면 2~4열 44행 검정 공통 GND → 우노 D9 [G] (별도 PCT-213 분기 불필요)' },
        // F1 4-pin header (row 14, cols 6..9)
        { id: 'F1_GND',     label: 'F1-1 GND',          x: hx(6), y: hy(14), role: 'gnd',       voltage: '0V',          side: 'left',   pinStyle: 'male_pin', protocol: '14행 6열(검정 점): F1 챔버 P12 Pro #1 1번 (GND)' },
        { id: 'F1_12V',     label: 'F1-2 +12V',         x: hx(7), y: hy(14), role: 'power_12v', voltage: '12V',         side: 'left',   pinStyle: 'male_pin', protocol: '14행 7열: F1 챔버 P12 Pro #1 2번 (+12V)' },
        { id: 'F1_TACH',    label: 'F1-3 TACH',         x: hx(8), y: hy(14), role: 'digital',   voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '14행 8열: F1 챔버 P12 Pro #1 3번 (TACH)' },
        { id: 'F1_PWM',     label: 'F1-4 PWM',          x: hx(9), y: hy(14), role: 'pwm',       voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '14행 9열: F1 챔버 P12 Pro #1 4번 (PWM)' },
        // F2 4-pin header (row 24, cols 6..9)
        { id: 'F2_GND',     label: 'F2-1 GND',          x: hx(6), y: hy(24), role: 'gnd',       voltage: '0V',          side: 'left',   pinStyle: 'male_pin', protocol: '24행 6열(검정 점): F2 챔버 P12 Pro #2 1번 (GND)' },
        { id: 'F2_12V',     label: 'F2-2 +12V',         x: hx(7), y: hy(24), role: 'power_12v', voltage: '12V',         side: 'left',   pinStyle: 'male_pin', protocol: '24행 7열: F2 챔버 P12 Pro #2 2번 (+12V)' },
        { id: 'F2_TACH',    label: 'F2-3 TACH',         x: hx(8), y: hy(24), role: 'digital',   voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '24행 8열: F2 챔버 P12 Pro #2 3번 (TACH)' },
        { id: 'F2_PWM',     label: 'F2-4 PWM',          x: hx(9), y: hy(24), role: 'pwm',       voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '24행 9열: F2 챔버 P12 Pro #2 4번 (PWM)' },
        // F3 4-pin header (row 34, cols 6..9)
        { id: 'F3_GND',     label: 'F3-1 GND',          x: hx(6), y: hy(34), role: 'gnd',       voltage: '0V',          side: 'left',   pinStyle: 'male_pin', protocol: '34행 6열(검정 점): F3 에어샤워 P12 Pro #3 1번 (GND)' },
        { id: 'F3_12V',     label: 'F3-2 +12V',         x: hx(7), y: hy(34), role: 'power_12v', voltage: '12V',         side: 'left',   pinStyle: 'male_pin', protocol: '34행 7열: F3 에어샤워 P12 Pro #3 2번 (+12V)' },
        { id: 'F3_TACH',    label: 'F3-3 TACH',         x: hx(8), y: hy(34), role: 'digital',   voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '34행 8열: F3 에어샤워 P12 Pro #3 3번 (TACH)' },
        { id: 'F3_PWM',     label: 'F3-4 PWM',          x: hx(9), y: hy(34), role: 'pwm',       voltage: '5V',          side: 'left',   pinStyle: 'male_pin', protocol: '34행 9열: F3 에어샤워 P12 Pro #3 4번 (PWM)' }
      ];

      return {
        kind: 'fan_board_12v_perf',
        name: '12V 5A 팬 보드 타공판 (상세)',
        shortName: '12V 팬보드(타공판)',
        category: 'control',
        badge: '18×58 구멍 상세 · 우노 매핑',
        w: w,
        h: h,
        pins: pins,
        infoRegions: [
          { id: 'fbp_pullup', label: '17열 5V 풀업 줄 (18~40행)', x: hx(17) - 5, y: hy(18) - 4, w: 10, h: hy(40) - hy(18) + 8,
            tooltip: 'F1(18행)·F2(28행)·F3(38행) 10kΩ 풀업 저항 오른쪽이 모두 17열 줄로 모이고, 40행에서 쉴드 D2 [V](5V)로 나갑니다. +12V(7열)와 절대 닿으면 안 됩니다.' },
          { id: 'fbp_humid', label: '하단 54~57행 가습실 팬 선', x: 234, y: hy(55) - 12, w: 144, h: 36,
            tooltip: 'P12 Pro만 테스트할 때는 7열 파랑(+12V)을 PCT-213 구멍에 꽂아 레버를 닫고, 5열 검정(−) 끝은 절연 테이프로 감아 단락을 방지하세요.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    servo_board_5v: (function () {
      var w = 188, h = 152;
      var pins = [
        { id: 'IN_5V',      label: '5V IN',   x: 10,  y: 26,  role: 'power_5v', voltage: '5V (COK-2310)', side: 'left',   protocol: 'COK-2310 5V 3.1A USB-A 탈피선 빨강(+)' },
        { id: 'IN_GND',     label: 'GND IN',  x: 10,  y: 48,  role: 'gnd',      voltage: '0V',            side: 'left',   protocol: 'COK-2310 검정(−)' },
        { id: 'COMMON_GND', label: '공통GND', x: 10,  y: 74,  role: 'gnd',      voltage: '0V',            side: 'left',   protocol: '57행 공통 GND 핀 1번 ↔ 팬 보드 44행 2번 핀 암-암 점퍼선 연결 (결정 111)' },
        { id: 'SRV_5V',     label: 'SRV 5V',  x: 10,  y: 106, role: 'power_5v', voltage: '5V',            side: 'left',   protocol: '서보 전원 레일(5V) 분배' },
        { id: 'SRV_GND',    label: 'SRV GND', x: 10,  y: 126, role: 'gnd',      voltage: '0V',            side: 'left',   protocol: '서보 GND 레일 분배' },
        { id: 'H1_IN', label: 'H1(26)', x: 40,  y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D26 S → H1 외기 문 SG90' },
        { id: 'H2_IN', label: 'H2(27)', x: 64,  y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D27 S → H2 리턴 플랩 1 SG90' },
        { id: 'H3_IN', label: 'H3(38)', x: 88,  y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D38 S → H3 리턴 플랩 2 SG90' },
        { id: 'H4_IN', label: 'H4(39)', x: 112, y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D39 S → H4 리턴 플랩 3 SG90' },
        { id: 'H5_IN', label: 'H5(28)', x: 136, y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D28 S → H5 안쪽 문 SF006C' },
        { id: 'H6_IN', label: 'H6(29)', x: 160, y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D29 S → H6 바깥문 SF006C' },
        { id: 'H7_IN', label: 'H7(30)', x: 178, y: 144, role: 'pwm', voltage: '5V', side: 'bottom', protocol: '쉴드 D30 S → H7 가습실 문 SG90' },
        { id: 'H1_OUT', label: 'H1', x: 40,  y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H1 → 외기 문 SG90' },
        { id: 'H2_OUT', label: 'H2', x: 64,  y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H2 → 리턴 플랩 1 SG90' },
        { id: 'H3_OUT', label: 'H3', x: 88,  y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H3 → 리턴 플랩 2 SG90' },
        { id: 'H4_OUT', label: 'H4', x: 112, y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H4 → 리턴 플랩 3 SG90' },
        { id: 'H5_OUT', label: 'H5', x: 136, y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H5 → 안쪽 문 SF006C' },
        { id: 'H6_OUT', label: 'H6', x: 160, y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H6 → 바깥문 SF006C' },
        { id: 'H7_OUT', label: 'H7', x: 178, y: 10, role: 'pwm', voltage: '5V', side: 'top', protocol: 'H7 → 가습실 문 SG90' }
      ];
      var svgCache =
        '<rect x="14" y="14" width="168" height="124" rx="8" fill="#2f6f44" stroke="#183f25" stroke-width="2"/>' +
        '<g fill="#1c2b4a" stroke="#ced4da" stroke-width="1">' +
        '<circle cx="44" cy="48" r="11"/><circle cx="72" cy="48" r="11"/><circle cx="100" cy="48" r="11"/><circle cx="128" cy="48" r="11"/>' +
        '</g>' +
        '<text x="86" y="72" text-anchor="middle" font-size="6.4" font-weight="700" fill="#ffe066">470µF 25V ×4 (합 1,880µF)</text>' +
        '<text x="98" y="96" text-anchor="middle" font-size="9.5" font-weight="800" fill="#d3f9d8">5V 3A 서보 보드</text>' +
        '<text x="98" y="110" text-anchor="middle" font-size="6.5" fill="#b2f2bb">COK-2310 · H1~H7 5핀 · 공통 GND 헤더</text>';
      return {
        kind: 'servo_board_5v', name: '5V 3A 서보 보드 (만능기판 #1)', shortName: '5V 서보 보드',
        category: 'control', badge: '5V 3.1A · H1~H7', w: w, h: h, pins: pins,
        svg: function () { return svgCache; }
      };
    })(),

    sensor_rail_5v: (function () {
      var w = 176, h = 112;
      var pins = [
        { id: 'IN_5V',      label: '+5V IN', x: 10,  y: 26, role: 'power_5v', voltage: '5V (SRM05020)', side: 'left',   protocol: 'SRM05020 5V 2A 빨강(+)' },
        { id: 'IN_GND',     label: '− IN',   x: 10,  y: 52, role: 'gnd',      voltage: '0V',            side: 'left',   protocol: 'SRM05020 검정(−)' },
        { id: 'COMMON_GND', label: '공통GND', x: 10,  y: 80, role: 'gnd',      voltage: '0V',            side: 'left',   protocol: '센서 레일 − (4번 구멍) ↔ 팬 보드 44행 3번 핀 암-수 점퍼선 연결 (결정 111 · +5V는 쉴드 V와 절대 잇지 않음)' },
        { id: 'OUT_5V_1',   label: '5V ①',  x: 166, y: 20, role: 'power_5v', voltage: '5V', side: 'right', protocol: '센서 레일 +5V (센서·LCD 분배)' },
        { id: 'OUT_5V_2',   label: '5V ②',  x: 166, y: 40, role: 'power_5v', voltage: '5V', side: 'right', protocol: '센서 레일 +5V (센서·LCD 분배)' },
        { id: 'OUT_5V_3',   label: '5V ③',  x: 166, y: 60, role: 'power_5v', voltage: '5V', side: 'right', protocol: '센서 레일 +5V (센서·LCD 분배)' },
        { id: 'OUT_GND_1',  label: 'GND①',  x: 166, y: 78, role: 'gnd',      voltage: '0V', side: 'right', protocol: '센서 레일 −GND' },
        { id: 'OUT_GND_2',  label: 'GND②',  x: 166, y: 92, role: 'gnd',      voltage: '0V', side: 'right', protocol: '센서 레일 −GND' },
        { id: 'OUT_GND_3',  label: 'GND③',  x: 166, y: 104,role: 'gnd',      voltage: '0V', side: 'right', protocol: '센서 레일 −GND' }
      ];
      var svgCache =
        '<rect x="14" y="6" width="148" height="100" rx="6" fill="#f1f5f9" stroke="#64748b" stroke-width="1.8"/>' +
        '<line x1="20" y1="20" x2="156" y2="20" stroke="#e03131" stroke-width="3"/>' +
        '<line x1="20" y1="92" x2="156" y2="92" stroke="#1971c2" stroke-width="3"/>' +
        '<rect x="24" y="48" width="128" height="14" rx="2" fill="#cbd5e1"/>' +
        '<text x="88" y="38" text-anchor="middle" font-size="8.6" font-weight="800" fill="#1e293b">5V 2A 센서 레일</text>' +
        '<text x="88" y="74" text-anchor="middle" font-size="6.4" font-weight="700" fill="#475569">MB-102 · 100µF 50V + 0.1µF</text>' +
        '<text x="88" y="85" text-anchor="middle" font-size="5.2" fill="#64748b">센서 8개(PM-G7 제외) + LCD×2 + 황색등×2 (~0.6A)</text>';
      return {
        kind: 'sensor_rail_5v', name: '5V 2A 센서 레일 (MB-102)', shortName: '센서 레일 5V',
        category: 'control', badge: 'v5.3 · 25구멍 (~0.6A)', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'sr_pinmap_v53', label: 'MB-102 위쪽 25구멍 핀맵 (v5.3 · 결정 119)', x: 18, y: 12, w: 140, h: 88,
            tooltip: '5번 구멍: S8 PPD42NS 단독, 4번 구멍: 공통 GND → 팬 보드 44행 3번, 21번: 빈칸. S7 PM-G7은 5V 한 줄 간섭(20% 고착) 방지를 위해 쉴드 D17 V/G로 분리(총 ~0.6A). +5V는 쉴드 V와 절대 직결 금지.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    fuse_block_12v: (function () {
      var w = 152, h = 104;
      var pins = [
        { id: 'PSU_12V',    label: 'PSU+',    x: 10,  y: 26, role: 'power_12v', voltage: '12V 10A', side: 'left',  protocol: '12V 10A 어댑터 + → PCT-212 → 16AWG 파랑 (결정 109)' },
        { id: 'PSU_GND',    label: 'PSU−',    x: 10,  y: 74, role: 'gnd',       voltage: '0V',      side: 'left',  protocol: '12V 10A 어댑터 − (공통 GND에 묶지 않음!)' },
        { id: 'TEC_12V',    label: 'TEC+7.5A',x: 142, y: 22, role: 'load_out',  voltage: '12V (7.5A)', side: 'right', protocol: '방수 ATO 7.5A → PCT-214 → TEC1-12706 빨강 (16AWG 파랑)' },
        { id: 'FAN_2A_12V', label: '팬+2A',   x: 142, y: 52, role: 'power_12v', voltage: '12V (2A)',   side: 'right', protocol: 'ATO 2A 팬 퓨즈(결정 94) → 키트 팬 + & AOD4184 ① (끊기면 TEC도 정지)' },
        { id: 'KIT_GND',    label: 'KIT−',    x: 142, y: 80, role: 'gnd',       voltage: '0V (분리)',  side: 'right', protocol: 'PCT-213 → AOD4184 ③ & 키트 팬 − (16AWG 검정 · 공통 GND 분리)' }
      ];
      var svgCache =
        '<rect x="14" y="8" width="124" height="88" rx="7" fill="#343a40" stroke="#111418" stroke-width="1.8"/>' +
        '<rect x="24" y="18" width="60" height="24" rx="3" fill="#a66321" stroke="#ffd8a8" stroke-width="1"/>' +
        '<text x="54" y="33" text-anchor="middle" font-size="7.2" font-weight="800" fill="#fff">ATO 7.5A</text>' +
        '<rect x="24" y="48" width="60" height="20" rx="3" fill="#868e96" stroke="#e9ecef" stroke-width="1"/>' +
        '<text x="54" y="61" text-anchor="middle" font-size="6.8" font-weight="800" fill="#fff">팬 ATO 2A</text>' +
        '<rect x="92" y="20" width="38" height="60" rx="4" fill="#adb5bd" stroke="#495057"/>' +
        '<rect x="98" y="28" width="26" height="10" rx="2" fill="#e8590c"/>' +
        '<rect x="98" y="45" width="26" height="10" rx="2" fill="#e8590c"/>' +
        '<rect x="98" y="62" width="26" height="10" rx="2" fill="#e8590c"/>' +
        '<text x="76" y="88" text-anchor="middle" font-size="6.2" font-weight="700" fill="#fde047">16AWG · 공통 GND 분리 (PC817)</text>';
      return {
        kind: 'fuse_block_12v', name: '12V 10A 퓨즈·레버 분배 (7.5A+2A)', shortName: '12V 퓨즈/PCT',
        category: 'control', badge: 'v4.6 · 7.5A+2A퓨즈', w: w, h: h, pins: pins,
        infoRegions: [
          { id: 'fb_2a_fuse', label: '키트 팬 2A 퓨즈 (결정 94)', x: 24, y: 48, w: 60, h: 20,
            tooltip: '결정 94: 홀더 없이 팬 + 선에 ATO 2A 직결. AOD4184 ①도 이 퓨즈 뒤에서 공급되어, 팬 퓨즈가 끊기면 TEC1-12706도 함께 차단됩니다.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    mini_breadboard_170: (function () {
      var w = 176, h = 178;
      var rows = [
        { r: 1,  lbl: '1행',  side: 's11', col: '#e03131' },
        { r: 5,  lbl: '5행',  side: 's11', col: '#ae3ec9' },
        { r: 8,  lbl: '8행',  side: 's11', col: '#212529' },
        { r: 10, lbl: '10행', side: 's12', col: '#e03131' },
        { r: 14, lbl: '14행', side: 's12', col: '#1971c2' },
        { r: 17, lbl: '17행', side: 's12', col: '#212529' }
      ];
      var rowY = function (r) { return +(16 + (r - 1) * 7.8).toFixed(1); };

      var pins = [
        { id: 'A0_V',  label: '1행 V',   x: 10,  y: rowY(1),  role: 'power_5v', voltage: '5V',   side: 'left',  protocol: '쉴드 A0 V (5V) → 미니 브레드보드 1행 (S11 10kΩ 한쪽 · 결정 113)' },
        { id: 'A0_S',  label: '5행 S',   x: 10,  y: rowY(5),  role: 'analog',   voltage: '0~5V', side: 'left',  protocol: '쉴드 A0 S → 미니 브레드보드 5행 (10kΩ 다른 쪽 + S11 NTC 다리 1)' },
        { id: 'A0_G',  label: '8행 G',   x: 10,  y: rowY(8),  role: 'gnd',      voltage: '0V',   side: 'left',  protocol: '쉴드 A0 G → 미니 브레드보드 8행 (S11 NTC 다리 2)' },
        { id: 'A1_V',  label: '10행 V',  x: 10,  y: rowY(10), role: 'power_5v', voltage: '5V',   side: 'left',  protocol: '쉴드 A1 V (5V) → 미니 브레드보드 10행 (S12 10kΩ 한쪽 · 결정 113)' },
        { id: 'A1_S',  label: '14행 S',  x: 10,  y: rowY(14), role: 'analog',   voltage: '0~5V', side: 'left',  protocol: '쉴드 A1 S → 미니 브레드보드 14행 (10kΩ 다른 쪽 + S12 NTC 다리 1)' },
        { id: 'A1_G',  label: '17행 G',  x: 10,  y: rowY(17), role: 'gnd',      voltage: '0V',   side: 'left',  protocol: '쉴드 A1 G → 미니 브레드보드 17행 (S12 NTC 다리 2)' },
        { id: 'S11_A', label: 'S11 ①',   x: 166, y: rowY(5),  role: 'analog',   voltage: '0~5V', side: 'right', protocol: '5행 → S11 제습 NTC 긴 선 2 (110cm · 극성 없음)' },
        { id: 'S11_B', label: 'S11 ②',   x: 166, y: rowY(8),  role: 'gnd',      voltage: '0V',   side: 'right', protocol: '8행 → S11 제습 NTC 긴 선 1 (110cm · 극성 없음)' },
        { id: 'S12_A', label: 'S12 ①',   x: 166, y: rowY(14), role: 'analog',   voltage: '0~5V', side: 'right', protocol: '14행 → S12 재가열 NTC 긴 선 2 (100cm · 극성 없음)' },
        { id: 'S12_B', label: 'S12 ②',   x: 166, y: rowY(17), role: 'gnd',      voltage: '0V',   side: 'right', protocol: '17행 → S12 재가열 NTC 긴 선 1 (100cm · 극성 없음)' }
      ];

      var holesSvg = '';
      var leftX = [36, 46, 56, 66, 76];
      var rightX = [100, 110, 120, 130, 140];
      for (var r = 1; r <= 17; r++) {
        var ry = rowY(r);
        leftX.concat(rightX).forEach(function (hx) {
          holesSvg += '<rect x="' + (hx - 2.1) + '" y="' + (ry - 2.1) + '" width="4.2" height="4.2" rx="0.6" fill="#2b303a"/>';
        });
      }
      var rowLabelsSvg = rows.map(function (rw) {
        return '<text x="27" y="' + (rowY(rw.r) + 2.2) + '" text-anchor="end" font-size="5.6" font-weight="800" fill="' + rw.col + '">' + rw.r + '</text>';
      }).join('');

      function drawVertRes10k(cx, r1, r2) {
        var y1 = rowY(r1), y2 = rowY(r2), ym = (y1 + y2) / 2;
        return '' +
          '<line x1="' + cx + '" y1="' + y1 + '" x2="' + cx + '" y2="' + y2 + '" stroke="#94a3b8" stroke-width="2.2"/>' +
          '<rect x="' + (cx - 5.2) + '" y="' + (ym - 10.5) + '" width="10.4" height="21" rx="3" fill="#e8d3a6" stroke="#8a6a2a" stroke-width="0.9"/>' +
          '<rect x="' + (cx - 5.0) + '" y="' + (ym - 7.5) + '" width="10.0" height="2.4" fill="#6b3f1d"/>' +
          '<rect x="' + (cx - 5.0) + '" y="' + (ym - 3.2) + '" width="10.0" height="2.4" fill="#18181b"/>' +
          '<rect x="' + (cx - 5.0) + '" y="' + (ym + 1.1) + '" width="10.0" height="2.4" fill="#e8590c"/>' +
          '<rect x="' + (cx - 5.0) + '" y="' + (ym + 5.6) + '" width="10.0" height="2.2" fill="#d4af37"/>';
      }

      var svgCache =
        '<defs>' +
          '<linearGradient id="minibb-body" x1="0%" y1="0%" x2="100%" y2="0%">' +
            '<stop offset="0%" stop-color="#f7f3ea"/>' +
            '<stop offset="100%" stop-color="#ebe4d6"/>' +
          '</linearGradient>' +
        '</defs>' +
        '<rect x="16" y="4" width="144" height="148" rx="6" fill="url(#minibb-body)" stroke="#8a8172" stroke-width="1.6"/>' +
        // Zone highlight bands
        '<rect x="29" y="10" width="118" height="66" rx="3" fill="#ae3ec9" opacity="0.09"/>' +
        '<rect x="29" y="80" width="118" height="66" rx="3" fill="#1971c2" opacity="0.09"/>' +
        // Center DIP trench
        '<rect x="83" y="8" width="10" height="140" rx="2" fill="#ddd5c5" stroke="#b9b09f" stroke-width="0.9"/>' +
        // Side rail tie hints on key rows
        '<line x1="16" y1="' + rowY(1) + '" x2="36" y2="' + rowY(1) + '" stroke="#e03131" stroke-width="1.2"/>' +
        '<line x1="16" y1="' + rowY(5) + '" x2="36" y2="' + rowY(5) + '" stroke="#ae3ec9" stroke-width="1.2"/>' +
        '<line x1="16" y1="' + rowY(8) + '" x2="36" y2="' + rowY(8) + '" stroke="#212529" stroke-width="1.2"/>' +
        '<line x1="16" y1="' + rowY(10) + '" x2="36" y2="' + rowY(10) + '" stroke="#e03131" stroke-width="1.2"/>' +
        '<line x1="16" y1="' + rowY(14) + '" x2="36" y2="' + rowY(14) + '" stroke="#1971c2" stroke-width="1.2"/>' +
        '<line x1="16" y1="' + rowY(17) + '" x2="36" y2="' + rowY(17) + '" stroke="#212529" stroke-width="1.2"/>' +
        '<line x1="140" y1="' + rowY(5) + '" x2="160" y2="' + rowY(5) + '" stroke="#ae3ec9" stroke-width="1.2"/>' +
        '<line x1="140" y1="' + rowY(8) + '" x2="160" y2="' + rowY(8) + '" stroke="#212529" stroke-width="1.2"/>' +
        '<line x1="140" y1="' + rowY(14) + '" x2="160" y2="' + rowY(14) + '" stroke="#1971c2" stroke-width="1.2"/>' +
        '<line x1="140" y1="' + rowY(17) + '" x2="160" y2="' + rowY(17) + '" stroke="#212529" stroke-width="1.2"/>' +
        holesSvg +
        rowLabelsSvg +
        drawVertRes10k(56, 1, 5) +
        drawVertRes10k(56, 10, 14) +
        '<text x="120" y="34" text-anchor="middle" font-size="6.4" font-weight="800" fill="#7048e8">S11 (A0)</text>' +
        '<text x="120" y="42" text-anchor="middle" font-size="5.3" font-weight="700" fill="#495057">1·5·8행 · 10kΩ</text>' +
        '<text x="120" y="106" text-anchor="middle" font-size="6.4" font-weight="800" fill="#1864ab">S12 (A1)</text>' +
        '<text x="120" y="114" text-anchor="middle" font-size="5.3" font-weight="700" fill="#495057">10·14·17행 · 10kΩ</text>' +
        // Warning banner at bottom
        '<rect x="16" y="156" width="144" height="18" rx="4" fill="#5c1d1d" stroke="#e03131" stroke-width="1"/>' +
        '<text x="88" y="168" text-anchor="middle" font-size="6.0" font-weight="800" fill="#ffc9c9">⚠ 쉴드 5V 전용 · 12V 금지</text>';

      return {
        kind: 'mini_breadboard_170',
        name: '미니 브레드보드 170구 (NTC 10kΩ×2)',
        shortName: '미니 브레드보드',
        category: 'control',
        badge: 'v5.1 · 17행 · 10kΩ×2',
        w: w,
        h: h,
        pins: pins,
        infoRegions: [
          { id: 'minibb_s11', label: 'S11 제습 NTC 분압 (1·5·8행)', x: 29, y: 10, w: 118, h: 66,
            tooltip: '결정 113: 1행(A0 V) → 10kΩ → 5행(A0 S + S11 NTC 다리 1) → 8행(A0 G + S11 NTC 다리 2). NTC 머리에 서멀 구리스 + 테이프로 제습 작은 방열판 부착.' },
          { id: 'minibb_s12', label: 'S12 재가열 NTC 분압 (10·14·17행)', x: 29, y: 80, w: 118, h: 66,
            tooltip: '결정 113: 10행(A1 V) → 10kΩ → 14행(A1 S + S12 NTC 다리 1) → 17행(A1 G + S12 NTC 다리 2). 재가열 큰 방열판 부착.' },
          { id: 'minibb_warn', label: '12V 연결 절대 금지', x: 16, y: 156, w: 144, h: 18,
            tooltip: '이 미니 브레드보드에는 쉴드 5V(A0/A1 V)만 연결합니다. 12V 선을 꽂으면 메가 아날로그 핀이 즉시 손상됩니다.' }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    psu_12v: (function () {
      var w = 188, h = 120;
      var pins = [
        { id: 'V12_OUT', label: '+12V (빨강/점선선)', x: 132, y: 10, role: 'power_12v', voltage: '12V', side: 'top',
          protocol: '12V 어댑터 + 선 (1가닥) → ARCTIC P12 Pro 2번 핀(+12V) 단독 연결 (아두이노 5V·쉴드 V·EXT_5V 연결 절대 금지!)' },
        { id: 'GND_OUT', label: '− GND (검정선)', x: 178, y: 62, role: 'gnd', voltage: '0V', side: 'right',
          protocol: '12V 어댑터 − 선 (1가닥) → 공통 GND 분기 커넥터(PCT-213 3구 / 브레드보드 −줄)로 연결' }
      ];
      var svgCache =
        '<rect x="10" y="18" width="156" height="94" rx="9" fill="#212529" stroke="#0d0f12" stroke-width="2"/>' +
        '<rect x="16" y="24" width="144" height="82" rx="6" fill="#2b303a" stroke="#495057" stroke-width="0.9"/>' +
        /* Top-right +12V wire boot (no screw cross on GND) */
        '<rect x="112" y="6" width="40" height="18" rx="4" fill="#1971c2" stroke="#74c0fc" stroke-width="1.2"/>' +
        '<line x1="132" y1="10" x2="132" y2="24" stroke="#e7f5ff" stroke-width="2.6" stroke-linecap="round"/>' +
        '<text x="132" y="34" text-anchor="middle" font-size="7.2" font-weight="800" fill="#74c0fc">+12V</text>' +
        /* Right-side − GND wire boot (plain minus label only, no Phillips cross) */
        '<rect x="158" y="48" width="22" height="28" rx="4" fill="#343a40" stroke="#868e96" stroke-width="1.2"/>' +
        '<line x1="158" y1="62" x2="178" y2="62" stroke="#ced4da" stroke-width="2.6" stroke-linecap="round"/>' +
        '<text x="152" y="64" text-anchor="end" font-size="7.0" font-weight="800" fill="#e9ecef">− GND</text>' +
        /* Body silkscreen */
        '<text x="80" y="51" text-anchor="middle" font-size="10.5" font-weight="800" fill="#f8fafc">12V DC 어댑터</text>' +
        '<text x="80" y="65" text-anchor="middle" font-size="6.1" font-weight="600" fill="#adb5bd">2가닥 출력 (+12V / − GND)</text>' +
        /* Warning pill */
        '<rect x="20" y="77" width="136" height="24" rx="4" fill="#5c1d1d" stroke="#f03e3e" stroke-width="0.9"/>' +
        '<text x="88" y="91.5" text-anchor="middle" font-size="5.9" font-weight="800" fill="#ffc9c9">⚠ 쉴드 V(5V) · EXT_5V 연결 금지!</text>';
      return {
        kind: 'psu_12v',
        name: '12V DC 어댑터 전원 (2가닥)',
        shortName: '12V DC 어댑터',
        category: 'control',
        badge: '2가닥 (+12V / − GND)',
        w: w,
        h: h,
        pins: pins,
        infoRegions: [
          {
            id: 'psu_warn',
            label: '12V 극성 확인 주의',
            x: 20, y: 77, w: 136, h: 24,
            tooltip: '두 가닥 모두 검정 피복인 경우(예: DS651205C) 연결 전에 멀티미터(DC V)로 +12V와 − GND 극성을 반드시 확인하세요.'
          }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    gnd_splitter_3: (function () {
      var w = 128, h = 88;
      var pins = [
        { id: 'P1', label: '1번 (어댑터 −)', x: 12,  y: 44, role: 'gnd', voltage: '0V', side: 'left',
          protocol: 'PCT-213 1번 구멍 (또는 브레드보드 −줄): 12V 어댑터 − 선 입력' },
        { id: 'P2', label: '2번 (팬 GND)',   x: 64,  y: 12, role: 'gnd', voltage: '0V', side: 'top',
          protocol: 'PCT-213 2번 구멍 (또는 브레드보드 −줄): ARCTIC P12 Pro 1번(GND) 출력' },
        { id: 'P3', label: '3번 (쉴드 G)',   x: 116, y: 44, role: 'gnd', voltage: '0V', side: 'right',
          protocol: 'PCT-213 3번 구멍 (또는 브레드보드 −줄): Sensor Shield V5.0 D9 [G] 공통 접지' }
      ];
      var svgCache =
        /* Compact PCT-213 3-port Wago-style lever connector body */
        '<rect x="16" y="16" width="96" height="62" rx="7" fill="#dee2e6" stroke="#495057" stroke-width="1.8"/>' +
        '<rect x="20" y="20" width="88" height="54" rx="4" fill="#edf2f7" stroke="#adb5bd" stroke-width="0.8"/>' +
        /* Internal copper bus bar bridging all 3 ports */
        '<path d="M16 44 H112 M64 16 V44" stroke="#b08968" stroke-width="4.2" stroke-linecap="round"/>' +
        '<circle cx="64" cy="44" r="3.6" fill="#7f5539"/>' +
        /* 3 orange lever tabs */
        '<rect x="23" y="24" width="18" height="11" rx="2" fill="#e8590c" stroke="#9c3605" stroke-width="0.8"/>' +
        '<text x="32" y="32" text-anchor="middle" font-size="6.4" font-weight="800" fill="#ffffff">1</text>' +
        '<rect x="55" y="24" width="18" height="11" rx="2" fill="#e8590c" stroke="#9c3605" stroke-width="0.8"/>' +
        '<text x="64" y="32" text-anchor="middle" font-size="6.4" font-weight="800" fill="#ffffff">2</text>' +
        '<rect x="87" y="24" width="18" height="11" rx="2" fill="#e8590c" stroke="#9c3605" stroke-width="0.8"/>' +
        '<text x="96" y="32" text-anchor="middle" font-size="6.4" font-weight="800" fill="#ffffff">3</text>' +
        /* Clear bottom silkscreen */
        '<text x="64" y="59" text-anchor="middle" font-size="7.8" font-weight="800" fill="#1e293b">공통 GND 분기</text>' +
        '<text x="64" y="69.5" text-anchor="middle" font-size="5.3" font-weight="700" fill="#495057">PCT-213 · 브레드보드 −줄</text>';
      return {
        kind: 'gnd_splitter_3',
        name: '공통 GND 분기 (PCT-213 3구 / 브레드보드)',
        shortName: '공통 GND 분기',
        category: 'control',
        badge: '3구 일체형 · 0V 공통',
        w: w,
        h: h,
        pins: pins,
        infoRegions: [
          {
            id: 'gnd_bus_info',
            label: '구멍 3개 내부 일체형',
            x: 20, y: 38, w: 88, h: 36,
            tooltip: 'PCT-213 3구 레버 커넥터 또는 MB-102 브레드보드 파란색(−) 한 줄에 어댑터 −, 팬 1번(GND), 쉴드 D9 [G] 3가닥을 함께 묶습니다.'
          }
        ],
        svg: function () { return svgCache; }
      };
    })(),

    ppd42_cable_4p: (function () {
      var w = 168, h = 124;
      var pins = [
        { id: 'OUT_GND', label: '1번 구멍 (검정 GND)', x: 14, y: 34, role: 'gnd',      voltage: '0V', side: 'left',  pinStyle: 'female_socket',
          protocol: '전용 4핀 1번 구멍(검정 GND): 수-수(M-M) 점퍼선으로 5V 2A 센서 레일 −(GND)에 연결 (센서 레일 −는 쉴드 D2 [G]와 공통 연결)' },
        { id: 'OUT_VCC', label: '2번 구멍 (빨강 5V)',  x: 14, y: 54, role: 'power_5v', voltage: '5V', side: 'left',  pinStyle: 'female_socket',
          protocol: '전용 4핀 2번 구멍(빨강 +5V): 수-수(M-M) 점퍼선으로 5V 2A 센서 레일 +5V에 독립 연결 (쉴드 D2 [V] 연결 금지!)' },
        { id: 'OUT_P1',  label: '4번 구멍 (노랑 P1)',  x: 14, y: 94, role: 'digital',  voltage: '5V', side: 'left',  pinStyle: 'female_socket',
          protocol: '전용 4핀 4번 구멍(노랑 P1, 3번 빈칸 건너뜀): 수-암(M-F) 점퍼선 수핀을 꽂아 Sensor Shield V5.0 D2 [S](INT0)에 연결' },
        { id: 'IN_GND',  label: 'CN1←1 (검정 GND)',     x: 154, y: 34, role: 'gnd',      voltage: '0V', side: 'right',
          protocol: '전용 케이블 내부 연결(기장착): PPD42NS CN1 1번(▲) 검정선 → 4핀 1번' },
        { id: 'IN_VCC',  label: 'CN1←3 (빨강 +5V)',     x: 154, y: 54, role: 'power_5v', voltage: '5V', side: 'right',
          protocol: '전용 케이블 내부 연결(기장착): PPD42NS CN1 3번 빨강선 → 4핀 2번' },
        { id: 'IN_P1',   label: 'CN1←4 (노랑 P1)',      x: 154, y: 94, role: 'digital',  voltage: '5V', side: 'right',
          protocol: '전용 케이블 내부 연결(기장착): PPD42NS CN1 4번 노랑선 → 4핀 4번 (3번 빈칸 NC)' }
      ];
      var svgCache =
        /* Wire leads exiting right (towards PPD42NS CN1) */
        '<line x1="112" y1="34" x2="152" y2="34" stroke="#212529" stroke-width="3.6" stroke-linecap="round"/>' +
        '<line x1="112" y1="54" x2="152" y2="54" stroke="#e03131" stroke-width="3.6" stroke-linecap="round"/>' +
        '<line x1="112" y1="94" x2="152" y2="94" stroke="#f08c00" stroke-width="3.6" stroke-linecap="round"/>' +
        /* Guide lines from left socket holes (M-F jumper entry) */
        '<line x1="16" y1="34" x2="42" y2="34" stroke="#212529" stroke-width="2.0" stroke-dasharray="3 2" opacity="0.7"/>' +
        '<line x1="16" y1="54" x2="42" y2="54" stroke="#e03131" stroke-width="2.0" stroke-dasharray="3 2" opacity="0.7"/>' +
        '<line x1="16" y1="94" x2="42" y2="94" stroke="#f08c00" stroke-width="2.0" stroke-dasharray="3 2" opacity="0.7"/>' +
        /* Top title & orientation hints */
        '<text x="84" y="13" text-anchor="middle" font-size="6.4" font-weight="800" fill="#1e293b">PPD42 전용 4핀 (반대쪽)</text>' +
        '<text x="27" y="21" text-anchor="middle" font-size="4.4" font-weight="700" fill="#495057">M-F 수핀</text>' +
        '<text x="136" y="21" text-anchor="middle" font-size="4.4" font-weight="700" fill="#495057">센서 쪽</text>' +
        /* White 4-pin female Grove-style housing (LHE / 1N) */
        '<rect x="42" y="22" width="76" height="86" rx="4" fill="#f8f9fa" stroke="#adb5bd" stroke-width="1.6"/>' +
        '<rect x="42" y="22" width="12" height="86" rx="2" fill="#e9ecef" stroke="#ced4da" stroke-width="0.9"/>' +
        /* Molding rib dividers between the 4 slots */
        '<line x1="42" y1="44" x2="118" y2="44" stroke="#ced4da" stroke-width="1.1"/>' +
        '<line x1="42" y1="64" x2="118" y2="64" stroke="#ced4da" stroke-width="1.1"/>' +
        '<line x1="42" y1="84" x2="118" y2="84" stroke="#ced4da" stroke-width="1.1"/>' +
        /* Slot 1: Black GND with silver crimp terminal */
        '<rect x="57" y="27" width="46" height="14" rx="2" fill="#dee2e6" stroke="#868e96" stroke-width="0.8"/>' +
        '<rect x="61" y="29.5" width="22" height="9" rx="1" fill="#ced4da" stroke="#495057" stroke-width="0.7"/>' +
        '<line x1="65" y1="30" x2="65" y2="38" stroke="#6c757d" stroke-width="0.6"/>' +
        '<line x1="70" y1="30" x2="70" y2="38" stroke="#6c757d" stroke-width="0.6"/>' +
        '<rect x="83" y="31.5" width="18" height="5" rx="0.8" fill="#212529"/>' +
        '<text x="48" y="36.5" text-anchor="middle" font-size="6.0" font-weight="800" fill="#212529">1</text>' +
        '<text x="110.5" y="36" text-anchor="middle" font-size="3.9" font-weight="700" fill="#212529">GND</text>' +
        /* Slot 2: Red +5V with silver crimp terminal */
        '<rect x="57" y="47" width="46" height="14" rx="2" fill="#dee2e6" stroke="#868e96" stroke-width="0.8"/>' +
        '<rect x="61" y="49.5" width="22" height="9" rx="1" fill="#ced4da" stroke="#495057" stroke-width="0.7"/>' +
        '<line x1="65" y1="50" x2="65" y2="58" stroke="#6c757d" stroke-width="0.6"/>' +
        '<line x1="70" y1="50" x2="70" y2="58" stroke="#6c757d" stroke-width="0.6"/>' +
        '<rect x="83" y="51.5" width="18" height="5" rx="0.8" fill="#e03131"/>' +
        '<text x="48" y="56.5" text-anchor="middle" font-size="6.0" font-weight="800" fill="#c92a2a">2</text>' +
        '<text x="110.5" y="56" text-anchor="middle" font-size="3.9" font-weight="700" fill="#c92a2a">5V</text>' +
        /* Slot 3: EMPTY (no crimp pin / NC) */
        '<rect x="57" y="67" width="46" height="14" rx="2" fill="#f1f3f5" stroke="#adb5bd" stroke-width="0.9" stroke-dasharray="2.5 2"/>' +
        '<text x="80" y="76" text-anchor="middle" font-size="5.0" font-weight="700" fill="#868e96">빈칸 (NC)</text>' +
        '<text x="48" y="76.5" text-anchor="middle" font-size="6.0" font-weight="800" fill="#868e96">3</text>' +
        '<text x="110.5" y="76" text-anchor="middle" font-size="3.9" font-weight="700" fill="#868e96">비움</text>' +
        /* Slot 4: Yellow P1 with silver crimp terminal */
        '<rect x="57" y="87" width="46" height="14" rx="2" fill="#dee2e6" stroke="#868e96" stroke-width="0.8"/>' +
        '<rect x="61" y="89.5" width="22" height="9" rx="1" fill="#ced4da" stroke="#495057" stroke-width="0.7"/>' +
        '<line x1="65" y1="90" x2="65" y2="98" stroke="#6c757d" stroke-width="0.6"/>' +
        '<line x1="70" y1="90" x2="70" y2="98" stroke="#6c757d" stroke-width="0.6"/>' +
        '<rect x="83" y="91.5" width="18" height="5" rx="0.8" fill="#f08c00"/>' +
        '<text x="48" y="96.5" text-anchor="middle" font-size="6.0" font-weight="800" fill="#d9480f">4</text>' +
        '<text x="110.5" y="96" text-anchor="middle" font-size="3.9" font-weight="700" fill="#d9480f">P1</text>' +
        /* Bottom embossed markings matching photo 3 */
        '<text x="64" y="117" text-anchor="middle" font-size="5.0" font-weight="700" fill="#868e96" letter-spacing="0.4">LHE · 1N</text>' +
        '<text x="108" y="117" text-anchor="middle" font-size="4.6" font-weight="700" fill="#495057">3번 건너뜀</text>';
      return {
        kind: 'ppd42_cable_4p',
        name: 'PPD42NS 전용 4핀 커넥터 (LHE / 1N)',
        shortName: 'PPD42 4핀',
        category: 'control',
        badge: '1:G · 2:5V · 3:NC · 4:P1',
        w: w,
        h: h,
        pins: pins,
        infoRegions: [
          {
            id: 'ppd_slot3_nc',
            label: '3번 구멍 빈칸 (NC)',
            x: 54, y: 65, w: 52, h: 18,
            tooltip: '첨부 사진처럼 3번 칸에는 금속 단자(크림프)와 전선이 없습니다. 점퍼선을 꽂지 말고 4번(노랑 P1)으로 건너뛰세요.'
          },
          {
            id: 'ppd_mf_tip',
            label: '점퍼선 연결 방법 (5V 레일 분리)',
            x: 16, y: 24, w: 28, h: 80,
            tooltip: '1·2번(전원)은 수-수 점퍼선으로 5V 2A 센서 레일에 연결하고(쉴드 D2[V] 비움!), 4번(P1 신호)만 수-암 점퍼선으로 쉴드 D2[S]에 연결하세요.'
          }
        ],
        svg: function () { return svgCache; }
      };
    })()
  };

  CP.getList = function () {
    return CP.ORDER.map(function (k) { return CP.DEFS[k]; }).filter(Boolean);
  };

  CP.getDef = function (kind) {
    return CP.DEFS[kind] || null;
  };

  // Thumbnail SVGs for the 3-column right drawer (both 3D catalog items and circuit parts)
  CP.getThumbnailSVG = function (kind, color) {
    var def = CP.DEFS[kind];
    if (def) {
      return '<svg viewBox="0 0 ' + def.w + ' ' + def.h + '" class="thumb-svg">' + def.svg() + '</svg>';
    }
    var c = color || '#9fd8ff';
    if (kind === 'basic_box') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<polygon points="30,5 48,14 30,23 12,14" fill="#ff6b6b" stroke="#a61e22" stroke-width="1"/>' +
        '<polygon points="12,14 30,23 30,39 12,30" fill="#e03131" stroke="#a61e22" stroke-width="1"/>' +
        '<polygon points="30,23 48,14 48,30 30,39" fill="#c92a2a" stroke="#a61e22" stroke-width="1"/>' +
        '</svg>';
    }
    if (kind === 'basic_cyl') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<path d="M16,13 L16,32 A14,6 0 0,0 44,32 L44,13 Z" fill="#f76707" stroke="#b54402" stroke-width="1"/>' +
        '<path d="M30,19 L30,38 A14,6 0 0,0 44,32 L44,13 Z" fill="#e8590c" opacity="0.55"/>' +
        '<ellipse cx="30" cy="13" rx="14" ry="6" fill="#ffa94d" stroke="#b54402" stroke-width="1"/>' +
        '</svg>';
    }
    if (kind === 'basic_sphere') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<defs><radialGradient id="tc-sph-g" cx="35%" cy="30%" r="65%"><stop offset="0%" stop-color="#74c0fc"/><stop offset="65%" stop-color="#1c7ed6"/><stop offset="100%" stop-color="#1864ab"/></radialGradient></defs>' +
        '<circle cx="30" cy="22" r="16" fill="url(#tc-sph-g)" stroke="#1864ab" stroke-width="0.9"/>' +
        '<ellipse cx="24" cy="15" rx="4.5" ry="2.6" fill="#fff" opacity="0.45" transform="rotate(-28 24 15)"/>' +
        '</svg>';
    }
    if (kind === 'basic_wedge') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<polygon points="10,33 26,11 40,33" fill="#40c057" stroke="#1b6e2d" stroke-width="1"/>' +
        '<polygon points="26,11 42,10 52,27 40,33" fill="#2b8a3e" stroke="#1b6e2d" stroke-width="1"/>' +
        '<polygon points="10,33 40,33 52,27 22,27" fill="#51cf66" opacity="0.3"/>' +
        '</svg>';
    }
    if (kind === 'wall' || kind === 'acrylic_wall') {
      var op = kind === 'acrylic_wall' ? '0.45' : '0.95';
      var topC = kind === 'acrylic_wall' ? '#d0ebff' : '#f1f5f9';
      var sideC = kind === 'acrylic_wall' ? '#74c0fc' : '#cbd5e1';
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<polygon points="11,10 43,10 43,38 11,38" fill="' + c + '" fill-opacity="' + op + '" stroke="#4b7ea8" stroke-width="1.3"/>' +
        '<polygon points="11,10 19,5 50,5 43,10" fill="' + topC + '" stroke="#4b7ea8" stroke-width="1.1"/>' +
        '<polygon points="43,10 50,5 50,32 43,38" fill="' + sideC + '" fill-opacity="' + op + '" stroke="#4b7ea8" stroke-width="1.1"/>' +
        '<rect x="20" y="18" width="14" height="12" rx="1.5" fill="#fff" fill-opacity="0.35" stroke="#339af0" stroke-dasharray="2 2"/>' +
        '</svg>';
    }
    if (kind === 'floor_panel' || kind === 'access_floor') {
      var dots = '';
      if (kind === 'access_floor') {
        for (var r = 0; r < 3; r++) for (var cl = 0; cl < 5; cl++) dots += '<circle cx="' + (16 + cl * 7) + '" cy="' + (18 + r * 5) + '" r="1.4" fill="#475569"/>';
      }
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><polygon points="6,26 24,14 54,14 36,26" fill="' + c + '" stroke="#3b6e94" stroke-width="1.2"/><polygon points="6,26 36,26 36,31 6,31" fill="#94a3b8" stroke="#3b6e94" stroke-width="1"/><polygon points="36,26 54,14 54,19 36,31" fill="#64748b" stroke="#3b6e94" stroke-width="1"/>' + dots + '</svg>';
    }
    if (kind === 'hinge_door') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><polygon points="17,5 41,5 41,39 17,39" fill="#ffd43b" fill-opacity="0.7" stroke="#d97706" stroke-width="1.4"/><polygon points="41,5 46,8 46,36 41,39" fill="#f59f00" stroke="#d97706" stroke-width="1"/><circle cx="35" cy="22" r="2.2" fill="#1e293b"/><rect x="15" y="10" width="3" height="6" rx="1" fill="#334155"/><rect x="15" y="28" width="3" height="6" rx="1" fill="#334155"/></svg>';
    }
    if (kind === 'alu_column') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><polygon points="22,7 34,7 34,40 22,40" fill="#cbd5e1" stroke="#475569" stroke-width="1.2"/><polygon points="22,7 27,3 39,3 34,7" fill="#f1f5f9" stroke="#475569" stroke-width="1"/><polygon points="34,7 39,3 39,36 34,40" fill="#94a3b8" stroke="#475569" stroke-width="1"/><line x1="26" y1="7" x2="26" y2="40" stroke="#64748b"/><line x1="30" y1="7" x2="30" y2="40" stroke="#64748b"/></svg>';
    }
    if (kind === 'gasket_frame') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="8" y="10" width="44" height="24" rx="2" fill="none" stroke="#3f4650" stroke-width="4"/></svg>';
    }
    if (kind === 'zone') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="12" y="8" width="36" height="28" rx="2" fill="#7db7e8" fill-opacity="0.28" stroke="#0ea5e9" stroke-width="1.5" stroke-dasharray="3 2"/></svg>';
    }
    if (kind === 'hepa_paper_16mm') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">'
        + '<polygon points="6,25 13,13 20,25 27,13 34,25 41,13 48,25 54,15 54,23 48,33 41,21 34,33 27,21 20,33 13,21 6,33" fill="#f8fafc" stroke="#475569" stroke-width="1.25" stroke-linejoin="round"/>'
        + '<polyline points="6,25 13,13 20,25 27,13 34,25 41,13 48,25 54,15" fill="none" stroke="#94a3b8" stroke-width="0.9"/>'
        + '</svg>';
    }
    if (kind === 'hepa_filter' || kind === 'prefilter') {
      var lns = '';
      for (var k = 0; k < 7; k++) lns += '<line x1="' + (13 + k * 5.6) + '" y1="12" x2="' + (13 + k * 5.6) + '" y2="32" stroke="#94a3b8" stroke-width="1.3"/>';
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="8" y="10" width="44" height="24" rx="2" fill="' + c + '" stroke="#475569" stroke-width="1.5"/>' + lns + '</svg>';
    }
    if (kind === 'water_bottle') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="24" y="4" width="12" height="5" rx="1" fill="#1c7ed6"/><rect x="20" y="9" width="20" height="31" rx="4" fill="#74c0fc" fill-opacity="0.65" stroke="#1c7ed6" stroke-width="1.5"/></svg>';
    }
    if (kind === 'duct_cyl' || kind === 'cable_tube') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><ellipse cx="30" cy="10" rx="11" ry="4" fill="#74c0fc" stroke="#1971c2" stroke-width="1.4"/><rect x="19" y="10" width="22" height="24" fill="' + c + '" fill-opacity="0.7" stroke="#1971c2" stroke-width="1.2"/><ellipse cx="30" cy="34" rx="11" ry="4" fill="' + c + '" stroke="#1971c2" stroke-width="1.4"/></svg>';
    }
    if (kind === 'control_box') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="10" y="9" width="40" height="28" rx="3" fill="#64748b" fill-opacity="0.35" stroke="#475569" stroke-width="1.5"/><rect x="16" y="20" width="12" height="10" fill="#00979c"/><rect x="33" y="20" width="11" height="10" fill="#2b8a3e"/></svg>';
    }
    if (kind === 'humid_wick') {
      return '<svg viewBox="0 0 60 44" class="thumb-svg">' +
        '<rect x="12" y="6" width="36" height="32" rx="3" fill="#f1f5f9" stroke="#64748b" stroke-width="1.2"/>' +
        '<rect x="17" y="7" width="4" height="30" rx="1.5" fill="#e2ddd2" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<rect x="24" y="7" width="4" height="30" rx="1.5" fill="#e2ddd2" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<rect x="31" y="7" width="4" height="30" rx="1.5" fill="#e2ddd2" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<rect x="38" y="7" width="4" height="30" rx="1.5" fill="#e2ddd2" stroke="#94a3b8" stroke-width="0.6"/>' +
        '<line x1="12" y1="15" x2="48" y2="15" stroke="#94a3b8" stroke-width="1.2"/>' +
        '<line x1="12" y1="29" x2="48" y2="29" stroke="#94a3b8" stroke-width="1.2"/>' +
        '</svg>';
    }
    return '<svg viewBox="0 0 60 44" class="thumb-svg"><rect x="14" y="9" width="32" height="26" rx="4" fill="' + c + '" stroke="#475569" stroke-width="1.4"/></svg>';
  };

  // Starter cleanroom circuit + 12-step wiring guide
  CP.createDefaultCircuit = function () {
    var nodes = [
      { id: 'c_mega', kind: 'arduino_mega', x: 340, y: 240, rot: 0, flipX: false, label: 'Arduino Mega 2560', memo: '메인 센서·PWM 제어' },
      { id: 'c_pi',   kind: 'rpi4',         x: 720, y: 240, rot: 0, flipX: false, label: 'Raspberry Pi 4',    memo: '관제 서버 · GPIO 3.3V' },
      { id: 'c_mos',  kind: 'mosfet_hw532', x: 340, y: 60,  rot: 0, flipX: false, label: 'MOSFET HW-532',     memo: '제습 D3 PWM' },
      { id: 'c_tec',  kind: 'peltier_kit',  x: 520, y: 56,  rot: 0, flipX: false, label: '펠티어 키트 (제습)', memo: '12V 6A' },
      { id: 'c_fan1', kind: 'fan_120',      x: 110, y: 60,  rot: 0, flipX: false, label: 'FFU 팬 #1 (P12 Pro)', memo: '12V PWM · D11' },
      { id: 'c_dht',  kind: 'dht11',        x: 90,  y: 260, rot: 0, flipX: false, label: 'DHT11 (청정구역)',  memo: 'D23' },
      { id: 'c_sdp',  kind: 'sdp810',       x: 90,  y: 390, rot: 0, flipX: false, label: 'SDP810 차압',       memo: 'I2C D20/D21' },
      { id: 'c_mq',   kind: 'mq135',        x: 240, y: 470, rot: 0, flipX: false, label: 'MQ-135 유해가스',   memo: 'A2' },
      { id: 'c_pm',   kind: 'pm_g7',        x: 410, y: 470, rot: 0, flipX: false, label: 'PM-G7 미세먼지',    memo: 'RX 3.3V 주의' },
      { id: 'c_us',   kind: 'hcsr04',       x: 590, y: 470, rot: 0, flipX: false, label: 'HC-SR04 초음파',    memo: 'D34/D35' },
      { id: 'c_srv',  kind: 'servo_sg90',   x: 750, y: 470, rot: 0, flipX: false, label: 'SG90 서보 (외기)',  memo: 'D26' },
      { id: 'c_rgb',  kind: 'rgb_led',      x: 890, y: 470, rot: 0, flipX: false, label: 'RGB 상태 LED',      memo: 'D41~D43' },
      { id: 'c_rfid', kind: 'rc522',        x: 740, y: 56,  rot: 0, flipX: false, label: 'RC522 RFID (3.3V)', memo: 'Pi SPI · 5V 금지' }
    ];

    var wires = [
      { id: 'w_01', from: { node: 'c_mega', pin: 'USB_SER' }, to: { node: 'c_pi', pin: 'USB_SER' }, color: '#0c8599', style: 'curved', note: 'Mega ↔ Pi4 USB' },
      { id: 'w_02', from: { node: 'c_mega', pin: 'D11' },  to: { node: 'c_fan1', pin: 'PWM' }, color: '#e8590c', style: 'curved', note: 'FFU 팬 #1 PWM' },
      { id: 'w_03', from: { node: 'c_mega', pin: 'D18' },  to: { node: 'c_fan1', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'FFU 팬 #1 TACH' },
      { id: 'w_04', from: { node: 'c_mega', pin: 'D3' },   to: { node: 'c_mos',  pin: 'PWM' }, color: '#e8590c', style: 'curved', note: '제습 MOSFET PWM' },
      { id: 'w_05', from: { node: 'c_mega', pin: 'GND_1' },to: { node: 'c_mos',  pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '공통 GND' },
      { id: 'w_06', from: { node: 'c_mos',  pin: 'VOUT+' },to: { node: 'c_tec',  pin: 'TEC+' }, color: '#1971c2', style: 'curved', note: '펠티어 12V+' },
      { id: 'w_07', from: { node: 'c_mos',  pin: 'VOUT-' },to: { node: 'c_tec',  pin: 'TEC-' }, color: '#212529', style: 'curved', note: '펠티어 스위칭-' },
      { id: 'w_08', from: { node: 'c_mega', pin: '5V_1' }, to: { node: 'c_dht',  pin: 'VCC' }, color: '#e03131', style: 'curved', note: 'DHT11 5V' },
      { id: 'w_09', from: { node: 'c_mega', pin: 'D23' },  to: { node: 'c_dht',  pin: 'DATA' }, color: '#2f9e44', style: 'curved', note: 'DHT11 데이터' },
      { id: 'w_10', from: { node: 'c_mega', pin: 'GND_2' },to: { node: 'c_dht',  pin: 'GND' }, color: '#212529', style: 'curved', note: 'DHT11 GND' },
      { id: 'w_11', from: { node: 'c_mega', pin: 'D20(SDA)' }, to: { node: 'c_sdp', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'SDP810 SDA' },
      { id: 'w_12', from: { node: 'c_mega', pin: 'D21(SCL)' }, to: { node: 'c_sdp', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'SDP810 SCL' },
      { id: 'w_13', from: { node: 'c_mega', pin: 'A2' },   to: { node: 'c_mq',   pin: 'AOUT' }, color: '#e8590c', style: 'curved', note: 'MQ-135 AO' },
      { id: 'w_14', from: { node: 'c_mega', pin: 'D17(RX2)' }, to: { node: 'c_pm', pin: 'TX_3V3' }, color: '#0c8599', style: 'curved', note: 'PM-G7 TX → RX2' },
      { id: 'w_15', from: { node: 'c_mega', pin: 'D34' },  to: { node: 'c_us',   pin: 'TRIG' }, color: '#2f9e44', style: 'curved', note: 'HC-SR04 TRIG' },
      { id: 'w_16', from: { node: 'c_mega', pin: 'D35' },  to: { node: 'c_us',   pin: 'ECHO' }, color: '#f08c00', style: 'curved', note: 'HC-SR04 ECHO' },
      { id: 'w_17', from: { node: 'c_mega', pin: 'D26' },  to: { node: 'c_srv',  pin: 'SIG' }, color: '#e8590c', style: 'curved', note: 'SG90 서보 신호' },
      { id: 'w_18', from: { node: 'c_mega', pin: 'D41' },  to: { node: 'c_rgb',  pin: 'R' }, color: '#e03131', style: 'curved', note: 'RGB R' },
      { id: 'w_19', from: { node: 'c_pi',   pin: '3V3' },  to: { node: 'c_rfid', pin: 'VCC_3V3' }, color: '#7048e8', style: 'curved', note: 'RC522 3.3V 전원' },
      { id: 'w_20', from: { node: 'c_pi',   pin: 'GND_1' },to: { node: 'c_rfid', pin: 'GND' }, color: '#212529', style: 'curved', note: 'RC522 GND' },
      { id: 'w_21', from: { node: 'c_pi',   pin: 'GPIO10(MOSI)' }, to: { node: 'c_rfid', pin: 'MOSI' }, color: '#0c8599', style: 'curved', note: 'SPI MOSI' },
      { id: 'w_22', from: { node: 'c_pi',   pin: 'GPIO9(MISO)' },  to: { node: 'c_rfid', pin: 'MISO' }, color: '#2f9e44', style: 'curved', note: 'SPI MISO' },
      { id: 'w_23', from: { node: 'c_pi',   pin: 'GPIO11(SCLK)' }, to: { node: 'c_rfid', pin: 'SCK' }, color: '#f08c00', style: 'curved', note: 'SPI SCK' },
      { id: 'w_24', from: { node: 'c_pi',   pin: 'GPIO8(CE0)' },   to: { node: 'c_rfid', pin: 'SDA_SS' }, color: '#7048e8', style: 'curved', note: 'SPI CE0' },
      { id: 'w_25', from: { node: 'c_pi',   pin: 'GPIO25(RST)' },  to: { node: 'c_rfid', pin: 'RST' }, color: '#e8590c', style: 'curved', note: 'RC522 RST' }
    ];
    // Fix starter wire w_01 to use valid Mega pin (keep USB serial note on guide)
    wires.shift();

    return { nodes: nodes, wires: wires };
  };

  CP.GUIDE_STEPS = [
    { id: 'g01', wireId: 'w_02', title: '1단계 · FFU 팬 #1 PWM 신호', desc: 'Mega D11 핀을 ARCTIC P12 Pro 팬의 PWM 핀에 연결하세요 (주황색).' },
    { id: 'g02', wireId: 'w_03', title: '2단계 · FFU 팬 #1 TACH 피드백', desc: 'Mega D18 핀을 팬의 TACH 핀에 연결해 회전수를 읽으세요 (초록색).' },
    { id: 'g03', wireId: 'w_04', title: '3단계 · 제습 MOSFET PWM 입력', desc: 'Mega D3 핀을 HW-532의 PWM 입력 핀에 연결하세요.' },
    { id: 'g04', wireId: 'w_05', title: '4단계 · 공통 접지(GND) 연결', desc: 'Mega GND_1과 HW-532 GND_IN을 검정선으로 연결해 기준 전위를 맞추세요.' },
    { id: 'g05', wireId: 'w_06', title: '5단계 · 펠티어 12V 출력(+)', desc: 'HW-532 OUT+에서 펠티어 키트 TEC+로 파란선(12V 6A용 16AWG 권장) 연결.' },
    { id: 'g06', wireId: 'w_08', title: '6단계 · DHT11 전원(5V) 공급', desc: 'Mega 5V_1 → DHT11 VCC (빨강). 극성 반전에 주의하세요.' },
    { id: 'g07', wireId: 'w_09', title: '7단계 · DHT11 데이터 연결', desc: 'Mega D23 → DHT11 DATA (초록).' },
    { id: 'g08', wireId: 'w_11', title: '8단계 · SDP810 차압 I2C SDA', desc: 'Mega D20(SDA) → SDP810 SDA. 양압(+5~15Pa) 차압 통신선입니다.' },
    { id: 'g09', wireId: 'w_12', title: '9단계 · SDP810 차압 I2C SCL', desc: 'Mega D21(SCL) → SDP810 SCL (노랑).' },
    { id: 'g10', wireId: 'w_14', title: '10단계 · PM-G7 미세먼지 TX→RX2', desc: 'PM-G7 TX_3V3 → Mega D17(RX2). PM-G7 RX 핀에는 절대 5V를 직결하지 마세요!' },
    { id: 'g11', wireId: 'w_19', title: '11단계 · RC522 RFID 3.3V 전원', desc: 'Raspberry Pi 4 3V3 → RC522 3.3V (보라). 5V 연결 시 손상 위험!' },
    { id: 'g12', wireId: 'w_21', title: '12단계 · RC522 SPI MOSI 연결', desc: 'Raspberry Pi 4 GPIO10(MOSI) → RC522 MOSI. 이어서 MISO·SCK·CE0·RST 연결.' }
  ];

  /* ===== Non-Destructive Colleague v4.6 Circuit Presets ===== */
  function buildPresetPower12V() {
    var nodes = [
      { id: 'v_shield', kind: 'mega_sensor_shield_v2', x: 380, y: 270, rot: 0, flipX: false, label: 'Mega 쉴드 V2.0 (v5.1)', memo: 'v5.1 기준 · 330Ω×2 · D18 V 풀업 · 미니BB NTC' },
      { id: 'v_fb1',    kind: 'fuse_block_12v',        x: 60,  y: 40,  rot: 0, flipX: false, label: '12V 10A #1 (제습 7.5A+2A)', memo: '멀티탭 1번 · 공통 GND 분리 · 16AWG' },
      { id: 'v_mos1',   kind: 'mosfet_hw532',          x: 260, y: 46,  rot: 0, flipX: false, label: 'AOD4184 #1 (제습 D3)', memo: 'PC817 광절연 · ~490Hz' },
      { id: 'v_tec1',   kind: 'peltier_kit',           x: 440, y: 46,  rot: 0, flipX: false, label: '제습 TEC1-12706', memo: '16AWG 파랑/검정 · 최대 6A' },
      { id: 'v_minibb', kind: 'mini_breadboard_170',   x: 170, y: 265, rot: 0, flipX: false, label: '미니 브레드보드 170구 (NTC)', memo: '결정 113 · S11(1·5·8행) / S12(10·14·17행) 10kΩ×2' },
      { id: 'v_ntc1',   kind: 'ntc10k',                x: 20,  y: 250, rot: 0, flipX: false, label: 'S11 NTC (제습 · 충돌주의)', memo: '내모델 4핀 / 동료 MF5A-3 2핀(미니BB 5·8행)' },
      { id: 'v_fb2',    kind: 'fuse_block_12v',        x: 620, y: 40,  rot: 0, flipX: false, label: '12V 10A #2 (재가열 7.5A+2A)', memo: '멀티탭 2번 · 최대 30% · 16AWG' },
      { id: 'v_mos2',   kind: 'mosfet_hw532',          x: 820, y: 46,  rot: 0, flipX: false, label: 'AOD4184 #2 (재가열 D5)', memo: 'PC817 광절연 · 최대 30%' },
      { id: 'v_tec2',   kind: 'peltier_kit',           x: 1000,y: 46,  rot: 0, flipX: false, label: '재가열 TEC1-12706', memo: '결로 방지 최대 30%' },
      { id: 'v_ntc2',   kind: 'ntc10k',                x: 20,  y: 390, rot: 0, flipX: false, label: 'S12 NTC (재가열 · 충돌주의)', memo: '내모델 4핀 / 동료 MF5A-3 2핀(미니BB 14·17행)' },
      { id: 'v_fanbd',  kind: 'fan_board_12v',         x: 820, y: 270, rot: 0, flipX: false, label: '12V 5A 팬 보드 (#2 · v5.1)', memo: '11열점퍼 · 44행GND 4핀 · PCT-212 입력' },
      { id: 'v_fan1',   kind: 'fan_120',               x: 780, y: 520, rot: 0, flipX: false, label: '챔버 P12 Pro #1 (F1)', memo: 'D11 PWM · D18 TACH' },
      { id: 'v_fan2',   kind: 'fan_120',               x: 930, y: 520, rot: 0, flipX: false, label: '챔버 P12 Pro #2 (F2)', memo: 'D11 PWM · D19 TACH' },
      { id: 'v_fan3',   kind: 'fan_120',               x: 1080,y: 520, rot: 0, flipX: false, label: '에어샤워 P12 Pro #3 (F3)', memo: 'D12 PWM · D2 TACH' },
      { id: 'v_mos3',   kind: 'mosfet_hw532',          x: 560, y: 540, rot: 0, flipX: false, label: 'AOD4184 #3 (가습 팬 D6)', memo: '1N4007 역기전력 방지' },
      { id: 'v_hfan',   kind: 'fan_80_12v',            x: 380, y: 530, rot: 0, flipX: false, label: '가습실 12V 팬 80mm', memo: '0.2A 2선 · 1N4007' }
    ];
    var wires = [
      // #1 Dehumidify kit (isolated GND!)
      { id: 'vp_01', from: { node: 'v_fb1', pin: 'FAN_2A_12V' }, to: { node: 'v_mos1', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: '2A 퓨즈 뒤 → AOD4184 #1 ①' },
      { id: 'vp_02', from: { node: 'v_fb1', pin: 'KIT_GND' },    to: { node: 'v_mos1', pin: 'VIN-' }, color: '#212529', style: 'curved', note: '키트 #1 − (공통 GND 분리)' },
      { id: 'vp_03', from: { node: 'v_fb1', pin: 'TEC_12V' },    to: { node: 'v_tec1', pin: 'TEC+' }, color: '#1971c2', style: 'curved', note: '7.5A 퓨즈 → 제습 TEC+ (16AWG)' },
      { id: 'vp_04', from: { node: 'v_mos1', pin: 'VOUT-' },     to: { node: 'v_tec1', pin: 'TEC-' }, color: '#212529', style: 'curved', note: 'AOD4184 #1 ② → 제습 TEC-' },
      { id: 'vp_05', from: { node: 'v_shield', pin: 'D3' },      to: { node: 'v_mos1', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'D3 S → 제습 PWM (~490Hz)' },
      { id: 'vp_06', from: { node: 'v_shield', pin: 'D13_G' },   to: { node: 'v_mos1', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '신호측 GND (PC817 절연)' },
      { id: 'vp_07a', from: { node: 'v_shield', pin: 'A0_V' },    to: { node: 'v_minibb', pin: 'A0_V' }, color: '#e03131', style: 'curved', note: '쉴드 A0 V(5V) → 미니BB 1행 (S11 10kΩ · 결정 113)' },
      { id: 'vp_07b', from: { node: 'v_shield', pin: 'A0' },      to: { node: 'v_minibb', pin: 'A0_S' }, color: '#ae3ec9', style: 'curved', note: '쉴드 A0 S → 미니BB 5행 (10kΩ+NTC)' },
      { id: 'vp_07c', from: { node: 'v_shield', pin: 'A0_G' },    to: { node: 'v_minibb', pin: 'A0_G' }, color: '#212529', style: 'curved', note: '쉴드 A0 G → 미니BB 8행' },
      { id: 'vp_07',  from: { node: 'v_minibb', pin: 'S11_A' },   to: { node: 'v_ntc1', pin: 'LEAD_A' }, color: '#ae3ec9', style: 'curved', note: '미니BB 5행 → S11 NTC (충돌: 내모델 4핀)' },
      { id: 'vp_08',  from: { node: 'v_minibb', pin: 'S11_B' },   to: { node: 'v_ntc1', pin: 'LEAD_B' }, color: '#212529', style: 'curved', note: '미니BB 8행 → S11 NTC (충돌: 내모델 4핀)' },
      // #2 Reheat kit (isolated GND!)
      { id: 'vp_09', from: { node: 'v_fb2', pin: 'FAN_2A_12V' }, to: { node: 'v_mos2', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: '2A 퓨즈 뒤 → AOD4184 #2 ①' },
      { id: 'vp_10', from: { node: 'v_fb2', pin: 'KIT_GND' },    to: { node: 'v_mos2', pin: 'VIN-' }, color: '#212529', style: 'curved', note: '키트 #2 − (공통 GND 분리)' },
      { id: 'vp_11', from: { node: 'v_fb2', pin: 'TEC_12V' },    to: { node: 'v_tec2', pin: 'TEC+' }, color: '#1971c2', style: 'curved', note: '7.5A 퓨즈 → 재가열 TEC+ (16AWG)' },
      { id: 'vp_12', from: { node: 'v_mos2', pin: 'VOUT-' },     to: { node: 'v_tec2', pin: 'TEC-' }, color: '#212529', style: 'curved', note: 'AOD4184 #2 ② → 재가열 TEC-' },
      { id: 'vp_13', from: { node: 'v_shield', pin: 'D5' },      to: { node: 'v_mos2', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'D5 S → 재가열 PWM (최대 30%)' },
      { id: 'vp_14', from: { node: 'v_shield', pin: 'D13_G' },   to: { node: 'v_mos2', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '신호측 GND (PC817 절연)' },
      { id: 'vp_07d', from: { node: 'v_shield', pin: 'A1_V' },    to: { node: 'v_minibb', pin: 'A1_V' }, color: '#e03131', style: 'curved', note: '쉴드 A1 V(5V) → 미니BB 10행 (S12 10kΩ · 결정 113)' },
      { id: 'vp_07e', from: { node: 'v_shield', pin: 'A1' },      to: { node: 'v_minibb', pin: 'A1_S' }, color: '#ae3ec9', style: 'curved', note: '쉴드 A1 S → 미니BB 14행 (10kΩ+NTC)' },
      { id: 'vp_07f', from: { node: 'v_shield', pin: 'A1_G' },    to: { node: 'v_minibb', pin: 'A1_G' }, color: '#212529', style: 'curved', note: '쉴드 A1 G → 미니BB 17행' },
      { id: 'vp_15',  from: { node: 'v_minibb', pin: 'S12_A' },   to: { node: 'v_ntc2', pin: 'LEAD_A' }, color: '#ae3ec9', style: 'curved', note: '미니BB 14행 → S12 NTC (충돌: 내모델 4핀)' },
      { id: 'vp_16',  from: { node: 'v_minibb', pin: 'S12_B' },   to: { node: 'v_ntc2', pin: 'LEAD_B' }, color: '#212529', style: 'curved', note: '미니BB 17행 → S12 NTC (충돌: 내모델 4핀)' },
      // #3 Fan board (v5.1 330Ω PWM protection + 11열 jumper + row 44 GND + humid fan)
      { id: 'vp_17', from: { node: 'v_shield', pin: 'D11' },     to: { node: 'v_fanbd', pin: 'D11_PWM' }, color: '#e8590c', style: 'curved', note: 'D11 → 330Ω #1 → F1/F2 점퍼핀 (결정 110)' },
      { id: 'vp_18', from: { node: 'v_shield', pin: 'D12' },     to: { node: 'v_fanbd', pin: 'D12_PWM' }, color: '#e8590c', style: 'curved', note: 'D12 → 330Ω #2 → F3 PWM' },
      { id: 'vp_19', from: { node: 'v_shield', pin: 'D18_V' },   to: { node: 'v_fanbd', pin: 'PU_5V' },   color: '#e03131', style: 'curved', note: 'D18 V(5V) → TACH 10kΩ×3 풀업' },
      { id: 'vp_20', from: { node: 'v_shield', pin: 'D18' },     to: { node: 'v_fanbd', pin: 'D18_T1' },  color: '#2f9e44', style: 'curved', note: 'F1 TACH (10kΩ 직렬)' },
      { id: 'vp_21', from: { node: 'v_shield', pin: 'D19' },     to: { node: 'v_fanbd', pin: 'D19_T2' },  color: '#2f9e44', style: 'curved', note: 'F2 TACH (10kΩ 직렬)' },
      { id: 'vp_22', from: { node: 'v_shield', pin: 'D2' },      to: { node: 'v_fanbd', pin: 'D2_T3' },   color: '#2f9e44', style: 'curved', note: 'F3 TACH (10kΩ 직렬)' },
      { id: 'vp_23', from: { node: 'v_shield', pin: 'D13_G' },   to: { node: 'v_fanbd', pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '팬 보드 44행 1번 핀 ↔ 쉴드 D13 G (결정 111)' },
      { id: 'vp_24', from: { node: 'v_fanbd', pin: 'F1_12V' },   to: { node: 'v_fan1', pin: '12V' },  color: '#1971c2', style: 'curved', note: 'F1 +12V' },
      { id: 'vp_25', from: { node: 'v_fanbd', pin: 'F1_GND' },   to: { node: 'v_fan1', pin: 'GND' },  color: '#212529', style: 'curved', note: 'F1 GND' },
      { id: 'vp_26', from: { node: 'v_fanbd', pin: 'F1_TACH' },  to: { node: 'v_fan1', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F1 TACH' },
      { id: 'vp_27', from: { node: 'v_fanbd', pin: 'F1_PWM' },   to: { node: 'v_fan1', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'F1 PWM' },
      { id: 'vp_28', from: { node: 'v_fanbd', pin: 'F2_12V' },   to: { node: 'v_fan2', pin: '12V' },  color: '#1971c2', style: 'curved', note: 'F2 +12V' },
      { id: 'vp_29', from: { node: 'v_fanbd', pin: 'F2_GND' },   to: { node: 'v_fan2', pin: 'GND' },  color: '#212529', style: 'curved', note: 'F2 GND' },
      { id: 'vp_30', from: { node: 'v_fanbd', pin: 'F2_TACH' },  to: { node: 'v_fan2', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F2 TACH' },
      { id: 'vp_31', from: { node: 'v_fanbd', pin: 'F2_PWM' },   to: { node: 'v_fan2', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'F2 PWM' },
      { id: 'vp_32', from: { node: 'v_fanbd', pin: 'F3_12V' },   to: { node: 'v_fan3', pin: '12V' },  color: '#1971c2', style: 'curved', note: 'F3 +12V' },
      { id: 'vp_33', from: { node: 'v_fanbd', pin: 'F3_GND' },   to: { node: 'v_fan3', pin: 'GND' },  color: '#212529', style: 'curved', note: 'F3 GND' },
      { id: 'vp_34', from: { node: 'v_fanbd', pin: 'F3_TACH' },  to: { node: 'v_fan3', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F3 TACH' },
      { id: 'vp_35', from: { node: 'v_fanbd', pin: 'F3_PWM' },   to: { node: 'v_fan3', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'F3 PWM' },
      // Humidifier 12V fan + AOD4184 #3
      { id: 'vp_36', from: { node: 'v_shield', pin: 'D6' },      to: { node: 'v_mos3', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'D6 S → AOD4184 #3 PWM' },
      { id: 'vp_37', from: { node: 'v_shield', pin: 'D13_G' },   to: { node: 'v_mos3', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '신호측 GND' },
      { id: 'vp_38', from: { node: 'v_fanbd', pin: 'HUMID_12V' },to: { node: 'v_mos3', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: '팬 보드 퓨즈 뒤 → AOD4184 #3 ①' },
      { id: 'vp_39', from: { node: 'v_fanbd', pin: 'IN_GND' },   to: { node: 'v_mos3', pin: 'VIN-' }, color: '#212529', style: 'curved', note: '팬 보드 − → AOD4184 #3 ③' },
      { id: 'vp_40', from: { node: 'v_fanbd', pin: 'HUMID_12V' },to: { node: 'v_hfan', pin: 'VCC_12V' }, color: '#1971c2', style: 'curved', note: 'PCT-213 → 가습실 12V 팬 +' },
      { id: 'vp_41', from: { node: 'v_mos3', pin: 'VOUT-' },     to: { node: 'v_hfan', pin: 'GND_LOAD' }, color: '#212529', style: 'curved', note: 'AOD4184 #3 ② → 가습실 팬 − · 1N4007 ①/② 직접 물림 (결정 114)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  function buildPresetServoSensor() {
    var nodes = [
      { id: 's_shield', kind: 'mega_sensor_shield_v2', x: 430, y: 260, rot: 0, flipX: false, label: 'Mega 쉴드 V2.0', memo: 'v5.3 신호·PM-G7 전원 분리 기준' },
      { id: 's_srvbd',  kind: 'servo_board_5v',        x: 920, y: 260, rot: 0, flipX: false, label: '5V 3A 서보 보드 (#1)', memo: 'COK-2310 · 470µF×4' },
      { id: 's_sg_oa',  kind: 'servo_sg90',            x: 880, y: 40,  rot: 0, flipX: false, label: 'H1 외기 문 (SG90)', memo: 'D26' },
      { id: 's_sf_in',  kind: 'servo_sf006c',          x: 1020,y: 40,  rot: 0, flipX: false, label: 'H5 안쪽 문 (SF006C)', memo: 'D28 · 클러치' },
      { id: 's_sf_out', kind: 'servo_sf006c',          x: 1160,y: 40,  rot: 0, flipX: false, label: 'H6 바깥문 (SF006C)', memo: 'D29 · 클러치' },
      { id: 's_sg_f1',  kind: 'servo_sg90',            x: 960, y: 490, rot: 0, flipX: false, label: 'H2 리턴 플랩 1 (SG90)', memo: 'D27' },
      { id: 's_sg_f2',  kind: 'servo_sg90',            x: 1100,y: 490, rot: 0, flipX: false, label: 'H3 리턴 플랩 2 (SG90)', memo: 'D38' },
      { id: 's_rail',   kind: 'sensor_rail_5v',        x: 80,  y: 260, rot: 0, flipX: false, label: '5V 2A 센서 레일', memo: 'SRM05020 · MB-102 25구멍 (~0.6A · PM-G7 제외)' },
      { id: 's_dht2',   kind: 'dht11',                 x: 60,  y: 40,  rot: 0, flipX: false, label: 'S2 DHT11 (청정예비)', memo: 'D23' },
      { id: 's_sdp',    kind: 'sdp810',                x: 200, y: 40,  rot: 0, flipX: false, label: 'S9 SDP810 차압', memo: 'I2C D20/D21 · 선 75cm (핀순서 확인)' },
      { id: 's_ppd',    kind: 'ppd42ns',               x: 320, y: 40,  rot: 0, flipX: false, label: 'S8 PPD42NS (센서레일 5V 단독)', memo: '결정 119 · D25 S · 5V 레일 5번 · 수직+앞면 차광 · 145cm' },
      { id: 's_pm',     kind: 'pm_g7',                 x: 40,  y: 470, rot: 0, flipX: false, label: 'S7 PM-G7 (쉴드 D17 V/G/S)', memo: '결정 119 · 5V 레일 분리 · RX 비움' },
      { id: 's_lcd2',   kind: 'lcd1602_i2c',           x: 340, y: 540, rot: 0, flipX: false, label: 'LCD1602 #2 (안쪽 모형 RC522 위)', memo: 'D47/D48 SW-I2C · 정면 창 뒤 · 115cm' },
      { id: 's_lcd3',   kind: 'lcd1602_i2c',           x: 560, y: 540, rot: 0, flipX: false, label: 'LCD1602 #3 (들어가기 RC522 #1 위)', memo: 'D31/D32 SW-I2C · 선 65cm' },
      { id: 's_leak',   kind: 'leak_copper',           x: 280, y: 420, rot: 0, flipX: false, label: 'S13 누수선 (가습실)', memo: 'A3 S/G' },
      { id: 's_f14',    kind: 'door_foil_contact',     x: 740, y: 40,  rot: 0, flipX: false, label: 'S14 바깥문 접점', memo: 'D22 S/G' },
      { id: 's_f15',    kind: 'door_foil_contact',     x: 590, y: 40,  rot: 0, flipX: false, label: 'S15 안쪽 문 접점', memo: 'D24 S/G' },
      { id: 's_yl1',    kind: 'rgb_led',               x: 30,  y: 605, rot: 0, flipX: false, label: '황색등 #1 (YwRobot LED-RGB)', memo: '결정 112 · 청정 천장 앞쪽 · 메가 핀 미사용 · R+G→GND' },
      { id: 's_yl2',    kind: 'rgb_led',               x: 180, y: 605, rot: 0, flipX: false, label: '황색등 #2 (YwRobot LED-RGB)', memo: '결정 112 · 청정 천장 앞쪽 · 메가 핀 미사용 · R+G→GND' }
    ];
    var wires = [
      { id: 'vs_01', from: { node: 's_shield', pin: 'D13_G' }, to: { node: 's_srvbd', pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '공통 GND (팬 보드 44행 2번 핀 경유 · 결정 111)' },
      { id: 'vs_02', from: { node: 's_shield', pin: 'D13_G' }, to: { node: 's_rail',  pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '공통 GND (팬 보드 44행 3번 핀 경유 · 결정 111)' },
      { id: 'vs_03', from: { node: 's_shield', pin: 'D26' },   to: { node: 's_srvbd', pin: 'H1_IN' }, color: '#e8590c', style: 'curved', note: 'D26→H1' },
      { id: 'vs_04', from: { node: 's_shield', pin: 'D27' },   to: { node: 's_srvbd', pin: 'H2_IN' }, color: '#e8590c', style: 'curved', note: 'D27→H2' },
      { id: 'vs_05', from: { node: 's_shield', pin: 'D38' },   to: { node: 's_srvbd', pin: 'H3_IN' }, color: '#e8590c', style: 'curved', note: 'D38→H3' },
      { id: 'vs_06', from: { node: 's_shield', pin: 'D28' },   to: { node: 's_srvbd', pin: 'H5_IN' }, color: '#e8590c', style: 'curved', note: 'D28→H5 (SF006C)' },
      { id: 'vs_07', from: { node: 's_shield', pin: 'D29' },   to: { node: 's_srvbd', pin: 'H6_IN' }, color: '#e8590c', style: 'curved', note: 'D29→H6 (SF006C)' },
      { id: 'vs_08', from: { node: 's_srvbd', pin: 'H1_OUT' }, to: { node: 's_sg_oa', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '외기 문 서보' },
      { id: 'vs_09', from: { node: 's_srvbd', pin: 'H5_OUT' }, to: { node: 's_sf_in', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '안쪽 문 SF006C' },
      { id: 'vs_10', from: { node: 's_srvbd', pin: 'H6_OUT' }, to: { node: 's_sf_out', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '바깥문 SF006C' },
      { id: 'vs_11', from: { node: 's_srvbd', pin: 'H2_OUT' }, to: { node: 's_sg_f1', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '플랩 1 서보' },
      { id: 'vs_12', from: { node: 's_srvbd', pin: 'H3_OUT' }, to: { node: 's_sg_f2', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '플랩 2 서보' },
      { id: 'vs_13', from: { node: 's_srvbd', pin: 'SRV_5V' }, to: { node: 's_sg_oa', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '서보보드 5V' },
      { id: 'vs_14', from: { node: 's_srvbd', pin: 'SRV_5V' }, to: { node: 's_sf_in', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '서보보드 5V' },
      { id: 'vs_15', from: { node: 's_srvbd', pin: 'SRV_5V' }, to: { node: 's_sf_out', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '서보보드 5V' },
      { id: 'vs_16', from: { node: 's_srvbd', pin: 'SRV_5V' }, to: { node: 's_sg_f1', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '서보보드 5V' },
      { id: 'vs_17', from: { node: 's_srvbd', pin: 'SRV_5V' }, to: { node: 's_sg_f2', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '서보보드 5V' },
      { id: 'vs_18', from: { node: 's_srvbd', pin: 'SRV_GND' }, to: { node: 's_sg_oa', pin: 'GND' }, color: '#212529', style: 'curved', note: '서보보드 GND' },
      { id: 'vs_19', from: { node: 's_srvbd', pin: 'SRV_GND' }, to: { node: 's_sf_in', pin: 'GND' }, color: '#212529', style: 'curved', note: '서보보드 GND' },
      { id: 'vs_20', from: { node: 's_srvbd', pin: 'SRV_GND' }, to: { node: 's_sf_out', pin: 'GND' }, color: '#212529', style: 'curved', note: '서보보드 GND' },
      { id: 'vs_21', from: { node: 's_srvbd', pin: 'SRV_GND' }, to: { node: 's_sg_f1', pin: 'GND' }, color: '#212529', style: 'curved', note: '서보보드 GND' },
      { id: 'vs_22', from: { node: 's_srvbd', pin: 'SRV_GND' }, to: { node: 's_sg_f2', pin: 'GND' }, color: '#212529', style: 'curved', note: '서보보드 GND' },
      // Sensor rail + LCD1602 + contacts
      { id: 'vs_23', from: { node: 's_rail', pin: 'OUT_5V_1' },  to: { node: 's_dht2', pin: 'VCC' }, color: '#e03131', style: 'curved', note: '센서레일 5V' },
      { id: 'vs_24', from: { node: 's_rail', pin: 'OUT_GND_1' }, to: { node: 's_dht2', pin: 'GND' }, color: '#212529', style: 'curved', note: '센서레일 GND' },
      { id: 'vs_25', from: { node: 's_shield', pin: 'D23' },     to: { node: 's_dht2', pin: 'DATA' }, color: '#2f9e44', style: 'curved', note: 'S2 DHT11 DATA' },
      { id: 'vs_26', from: { node: 's_rail', pin: 'OUT_5V_1' },  to: { node: 's_sdp', pin: 'VDD' }, color: '#e03131', style: 'curved', note: 'SDP810 5V' },
      { id: 'vs_27', from: { node: 's_rail', pin: 'OUT_GND_1' }, to: { node: 's_sdp', pin: 'GND' }, color: '#212529', style: 'curved', note: 'SDP810 GND' },
      { id: 'vs_28', from: { node: 's_shield', pin: 'D20' },     to: { node: 's_sdp', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'SDP810 SDA (단독 버스)' },
      { id: 'vs_29', from: { node: 's_shield', pin: 'D21' },     to: { node: 's_sdp', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'SDP810 SCL (단독 버스)' },
      { id: 'vs_30', from: { node: 's_shield', pin: 'D17_V' },  to: { node: 's_pm', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '쉴드 D17 V(5V) → PM-G7 VCC (결정 119: PPD42NS와 5V 분리)' },
      { id: 'vs_31', from: { node: 's_shield', pin: 'D17_G' },  to: { node: 's_pm', pin: 'GND' }, color: '#212529', style: 'curved', note: '쉴드 D17 G → PM-G7 GND (결정 119)' },
      { id: 'vs_32', from: { node: 's_shield', pin: 'D17' },    to: { node: 's_pm', pin: 'TX_3V3' }, color: '#0c8599', style: 'curved', note: 'PM-G7 TX → D17 RX2 (RX 비움)' },
      { id: 'vs_33', from: { node: 's_rail', pin: 'OUT_5V_3' },  to: { node: 's_lcd2', pin: 'VCC' }, color: '#e03131', style: 'curved', note: 'LCD #2 5V' },
      { id: 'vs_34', from: { node: 's_rail', pin: 'OUT_GND_3' }, to: { node: 's_lcd2', pin: 'GND' }, color: '#212529', style: 'curved', note: 'LCD #2 GND' },
      { id: 'vs_35', from: { node: 's_shield', pin: 'D47' },     to: { node: 's_lcd2', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'LCD #2 SDA' },
      { id: 'vs_36', from: { node: 's_shield', pin: 'D48' },     to: { node: 's_lcd2', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'LCD #2 SCL' },
      { id: 'vs_37', from: { node: 's_rail', pin: 'OUT_5V_3' },  to: { node: 's_lcd3', pin: 'VCC' }, color: '#e03131', style: 'curved', note: 'LCD #3 5V' },
      { id: 'vs_38', from: { node: 's_rail', pin: 'OUT_GND_3' }, to: { node: 's_lcd3', pin: 'GND' }, color: '#212529', style: 'curved', note: 'LCD #3 GND' },
      { id: 'vs_39', from: { node: 's_shield', pin: 'D31' },     to: { node: 's_lcd3', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'LCD #3 SDA' },
      { id: 'vs_40', from: { node: 's_shield', pin: 'D32' },     to: { node: 's_lcd3', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'LCD #3 SCL' },
      { id: 'vs_41', from: { node: 's_shield', pin: 'A3' },      to: { node: 's_leak', pin: 'SIG' }, color: '#ae3ec9', style: 'curved', note: 'S13 누수 A3 S' },
      { id: 'vs_42', from: { node: 's_shield', pin: 'A3_G' },    to: { node: 's_leak', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S13 누수 A3 G' },
      { id: 'vs_43', from: { node: 's_shield', pin: 'D22' },     to: { node: 's_f14', pin: 'SIG' }, color: '#2f9e44', style: 'curved', note: 'S14 바깥문 D22 S' },
      { id: 'vs_44', from: { node: 's_shield', pin: 'D22_G' },   to: { node: 's_f14', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S14 바깥문 D22 G' },
      { id: 'vs_45', from: { node: 's_shield', pin: 'D24' },     to: { node: 's_f15', pin: 'SIG' }, color: '#2f9e44', style: 'curved', note: 'S15 안쪽 문 D24 S' },
      { id: 'vs_46', from: { node: 's_shield', pin: 'D24_G' },   to: { node: 's_f15', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S15 안쪽 문 D24 G' },
      // Cleanroom yellow lights x2 (v5.1 decision 112 — sensor rail 5V only, no Mega pins, B empty)
      { id: 'vs_47', from: { node: 's_rail', pin: 'OUT_5V_2' },  to: { node: 's_yl1', pin: 'V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V → 황색등 #1 V (결정 112 · 135cm)' },
      { id: 'vs_48', from: { node: 's_rail', pin: 'OUT_GND_2' }, to: { node: 's_yl1', pin: 'R' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #1 R (B 비움)' },
      { id: 'vs_49', from: { node: 's_rail', pin: 'OUT_GND_2' }, to: { node: 's_yl1', pin: 'G' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #1 G (R+G=황색)' },
      { id: 'vs_50', from: { node: 's_rail', pin: 'OUT_5V_2' },  to: { node: 's_yl2', pin: 'V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V → 황색등 #2 V (결정 112 · 135cm)' },
      { id: 'vs_51', from: { node: 's_rail', pin: 'OUT_GND_2' }, to: { node: 's_yl2', pin: 'R' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #2 R (B 비움)' },
      { id: 'vs_52', from: { node: 's_rail', pin: 'OUT_GND_2' }, to: { node: 's_yl2', pin: 'G' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #2 G (R+G=황색)' },
      // S8 PPD42NS stays on sensor rail 5V (v5.3 decision 119 — separated from PM-G7)
      { id: 'vs_53', from: { node: 's_rail',   pin: 'OUT_5V_2' },  to: { node: 's_ppd', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V(5번) → PPD42NS +5V (결정 119)' },
      { id: 'vs_54', from: { node: 's_rail',   pin: 'OUT_GND_2' }, to: { node: 's_ppd', pin: 'GND' },    color: '#212529', style: 'curved', note: '센서레일 −GND(5번) → PPD42NS GND' },
      { id: 'vs_55', from: { node: 's_shield', pin: 'D25' },       to: { node: 's_ppd', pin: 'P1' },     color: '#f08c00', style: 'curved', note: '쉴드 D25 S ← PPD42NS P1 (145cm)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  function buildPresetPiMega() {
    var nodes = [
      { id: 'p_pi',     kind: 'rpi4',                  x: 80,  y: 190, rot: 0, flipX: false, label: 'Raspberry Pi 4 (제어부)', memo: 'W&T 5V 3A · GPIO 3.3V' },
      { id: 'p_aht',    kind: 'aht20_bmp280',          x: 100, y: 40,  rot: 0, flipX: false, label: 'S1 AHT20+BMP280', memo: '3.3V · 온습도+절대기압' },
      { id: 'p_rfid1',  kind: 'rc522',                 x: 470, y: 40,  rot: 0, flipX: false, label: 'RC522 #1 (입실 CE0)', memo: '3.3V 전용 · SPI 0.0' },
      { id: 'p_rfid2',  kind: 'rc522',                 x: 690, y: 40,  rot: 0, flipX: false, label: 'RC522 #2 (퇴실 CE1)', memo: '3.3V · #1 데이지체인 40cm · 총 ~100cm' },
      { id: 'p_shield', kind: 'mega_sensor_shield_v2', x: 470, y: 240, rot: 0, flipX: false, label: 'Mega 쉴드 V2.0 (USB 연결)', memo: '파이 USB-A ↔ 메가 USB-B' },
      { id: 'p_rgb',    kind: 'rgb_led',               x: 640, y: 500, rot: 0, flipX: false, label: 'RGB LED #1 (충돌: 공통양극 vs 음극)', memo: '내 모델 V=5V/220Ω · 동료 G=GND/330Ω' },
      { id: 'p_estop',  kind: 'estop_button',          x: 880, y: 310, rot: 0, flipX: false, label: '비상 정지 시연 버튼 (D33)', memo: 'YFROBOT A2 · V/G/S · LOW=누름 · 40cm' }
    ];
    var wires = [
      { id: 'pm_01', from: { node: 'p_pi', pin: '3V3' },          to: { node: 'p_aht', pin: 'VIN' }, color: '#7048e8', style: 'curved', note: '파이 물리 1번(3.3V) → S1' },
      { id: 'pm_02', from: { node: 'p_pi', pin: 'GND_1' },        to: { node: 'p_aht', pin: 'GND' }, color: '#212529', style: 'curved', note: '파이 물리 9번 GND' },
      { id: 'pm_03', from: { node: 'p_pi', pin: 'GPIO2(SDA)' },   to: { node: 'p_aht', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: '파이 물리 3번 SDA' },
      { id: 'pm_04', from: { node: 'p_pi', pin: 'GPIO3(SCL)' },   to: { node: 'p_aht', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: '파이 물리 5번 SCL' },
      { id: 'pm_05', from: { node: 'p_pi', pin: '3V3_2' },        to: { node: 'p_rfid1', pin: 'VCC_3V3' }, color: '#7048e8', style: 'curved', note: '파이 물리 17번(3.3V) → RC522 #1' },
      { id: 'pm_06', from: { node: 'p_pi', pin: 'GND_2' },        to: { node: 'p_rfid1', pin: 'GND' }, color: '#212529', style: 'curved', note: '파이 GND → RC522 #1' },
      { id: 'pm_07', from: { node: 'p_pi', pin: 'GPIO8(CE0)' },   to: { node: 'p_rfid1', pin: 'SDA_SS' }, color: '#7048e8', style: 'curved', note: 'CE0 → #1 SDA(CS)' },
      { id: 'pm_08', from: { node: 'p_pi', pin: 'GPIO11(SCLK)' }, to: { node: 'p_rfid1', pin: 'SCK' }, color: '#f08c00', style: 'curved', note: 'SCLK → #1 SCK' },
      { id: 'pm_09', from: { node: 'p_pi', pin: 'GPIO10(MOSI)' }, to: { node: 'p_rfid1', pin: 'MOSI' }, color: '#0c8599', style: 'curved', note: 'MOSI → #1 MOSI' },
      { id: 'pm_10', from: { node: 'p_pi', pin: 'GPIO9(MISO)' },  to: { node: 'p_rfid1', pin: 'MISO' }, color: '#2f9e44', style: 'curved', note: 'MISO → #1 MISO' },
      { id: 'pm_11', from: { node: 'p_pi', pin: 'GPIO25(RST)' },  to: { node: 'p_rfid1', pin: 'RST' }, color: '#e8590c', style: 'curved', note: 'RST → #1 RST' },
      // RC522 #2 daisy-chained from #1 (CE1 from Pi) — matches colleague 5V3A_라즈베리파이_메가.md
      { id: 'pm_12', from: { node: 'p_pi',    pin: 'GPIO7' },    to: { node: 'p_rfid2', pin: 'SDA_SS' }, color: '#7048e8', style: 'curved', note: 'CE1(GPIO7) → #2 CS' },
      { id: 'pm_13', from: { node: 'p_rfid1', pin: 'VCC_3V3' },  to: { node: 'p_rfid2', pin: 'VCC_3V3' }, color: '#7048e8', style: 'curved', note: '#1 3.3V → #2 3.3V' },
      { id: 'pm_14', from: { node: 'p_rfid1', pin: 'GND' },      to: { node: 'p_rfid2', pin: 'GND' }, color: '#212529', style: 'curved', note: '#1 GND → #2 GND' },
      { id: 'pm_15', from: { node: 'p_rfid1', pin: 'SCK' },      to: { node: 'p_rfid2', pin: 'SCK' }, color: '#f08c00', style: 'curved', note: '#1 SCK → #2 SCK' },
      { id: 'pm_16', from: { node: 'p_rfid1', pin: 'MOSI' },     to: { node: 'p_rfid2', pin: 'MOSI' }, color: '#0c8599', style: 'curved', note: '#1 MOSI → #2 MOSI' },
      { id: 'pm_17', from: { node: 'p_rfid1', pin: 'MISO' },     to: { node: 'p_rfid2', pin: 'MISO' }, color: '#2f9e44', style: 'curved', note: '#1 MISO → #2 MISO' },
      { id: 'pm_18', from: { node: 'p_rfid1', pin: 'RST' },      to: { node: 'p_rfid2', pin: 'RST' }, color: '#e8590c', style: 'curved', note: '#1 RST → #2 RST' },
      // RGB LED #1 (keeps user's Common Anode V pin with explicit conflict note)
      { id: 'pm_19', from: { node: 'p_shield', pin: 'D41' },     to: { node: 'p_rgb', pin: 'R' }, color: '#e03131', style: 'curved', note: 'D41 → R (동료는 외부 330Ω)' },
      { id: 'pm_20', from: { node: 'p_shield', pin: 'D42' },     to: { node: 'p_rgb', pin: 'G' }, color: '#2f9e44', style: 'curved', note: 'D42 → G (동료는 외부 330Ω)' },
      { id: 'pm_21', from: { node: 'p_shield', pin: 'D43' },     to: { node: 'p_rgb', pin: 'B' }, color: '#1971c2', style: 'curved', note: 'D43 → B (동료는 외부 330Ω)' },
      { id: 'pm_22', from: { node: 'p_shield', pin: 'D41_V' },   to: { node: 'p_rgb', pin: 'V' }, color: '#e03131', style: 'curved', note: '충돌주의: 내 모델 공통양극 V=5V / 동료 공통음극 D41_G' },
      // Emergency stop demo button (v5.0 decision 106 -> Shield D33 V/G/S)
      { id: 'pm_23', from: { node: 'p_shield', pin: 'D33_V' },   to: { node: 'p_estop', pin: 'V' }, color: '#e03131', style: 'curved', note: 'D33 V(5V) → 비상 버튼 V' },
      { id: 'pm_24', from: { node: 'p_shield', pin: 'D33_G' },   to: { node: 'p_estop', pin: 'G' }, color: '#212529', style: 'curved', note: 'D33 G → 비상 버튼 G' },
      { id: 'pm_25', from: { node: 'p_shield', pin: 'D33' },     to: { node: 'p_estop', pin: 'S' }, color: '#2f9e44', style: 'curved', note: 'D33 S → 비상 버튼 S (LOW=누름)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  function buildPresetV46Full() {
    var nodes = [
      // Center controllers
      { id: 'f_shield', kind: 'mega_sensor_shield_v2', x: 520, y: 310, rot: 0, flipX: false, label: 'Mega 쉴드 V2.0 (v5.3)', memo: '39핀 신호 · D17 PM-G7 5V 분리 · D33 비상버튼 · 330Ω×2 · 미니BB NTC' },
      { id: 'f_pi',     kind: 'rpi4',                  x: 1120,y: 260, rot: 0, flipX: false, label: 'Raspberry Pi 4 (제어부)', memo: 'W&T 5V 3A · USB↔메가' },
      // Top row: 12V 10A #1/#2 & Pi sensors
      { id: 'f_fb1',    kind: 'fuse_block_12v',        x: 40,  y: 40,  rot: 0, flipX: false, label: '12V 10A #1 (7.5A+2A)', memo: '제습 키트 · 공통 GND 분리' },
      { id: 'f_mos1',   kind: 'mosfet_hw532',          x: 220, y: 46,  rot: 0, flipX: false, label: 'AOD4184 #1 (제습 D3)', memo: '~490Hz' },
      { id: 'f_tec1',   kind: 'peltier_kit',           x: 380, y: 46,  rot: 0, flipX: false, label: '제습 TEC1-12706', memo: '16AWG' },
      { id: 'f_fb2',    kind: 'fuse_block_12v',        x: 540, y: 40,  rot: 0, flipX: false, label: '12V 10A #2 (7.5A+2A)', memo: '재가열 키트 · 최대 30%' },
      { id: 'f_mos2',   kind: 'mosfet_hw532',          x: 720, y: 46,  rot: 0, flipX: false, label: 'AOD4184 #2 (재가열 D5)', memo: '최대 30%' },
      { id: 'f_tec2',   kind: 'peltier_kit',           x: 880, y: 46,  rot: 0, flipX: false, label: '재가열 TEC1-12706', memo: '최대 30%' },
      { id: 'f_aht',    kind: 'aht20_bmp280',          x: 1080,y: 50,  rot: 0, flipX: false, label: 'S1 AHT20+BMP280', memo: '3.3V · 온습도+절대기압' },
      { id: 'f_rfid1',  kind: 'rc522',                 x: 1240,y: 40,  rot: 0, flipX: false, label: 'RC522 #1 (CE0)', memo: '3.3V SPI' },
      { id: 'f_rfid2',  kind: 'rc522',                 x: 1420,y: 40,  rot: 0, flipX: false, label: 'RC522 #2 (퇴실 CE1)', memo: '3.3V 데이지체인 40cm · 총 ~100cm' },
      // Left side: Sensor rail & sensors
      { id: 'f_rail',   kind: 'sensor_rail_5v',        x: 40,  y: 260, rot: 0, flipX: false, label: '5V 2A 센서 레일', memo: 'SRM05020 · 25구멍 (~0.6A · PM-G7 제외)' },
      { id: 'f_dht2',   kind: 'dht11',                 x: 40,  y: 410, rot: 0, flipX: false, label: 'S2 DHT11 (예비)', memo: 'D23' },
      { id: 'f_sdp',    kind: 'sdp810',                x: 160, y: 410, rot: 0, flipX: false, label: 'S9 SDP810 차압', memo: 'I2C 단독 D20/D21 · 선 75cm' },
      { id: 'f_pm',     kind: 'pm_g7',                 x: 290, y: 410, rot: 0, flipX: false, label: 'S7 PM-G7 (쉴드 D17 V/G/S)', memo: '결정 119 · 5V 레일 분리 · TX→D17 RX2' },
      { id: 'f_minibb', kind: 'mini_breadboard_170',   x: 300, y: 195, rot: 0, flipX: false, label: '미니 브레드보드 170구 (NTC)', memo: '결정 113 · S11(1·5·8) / S12(10·14·17)' },
      { id: 'f_ntc1',   kind: 'ntc10k',                x: 40,  y: 165, rot: 0, flipX: false, label: 'S11 NTC (제습 · 충돌주의)', memo: '내모델 4핀 / 동료 2핀(미니BB 5·8행)' },
      { id: 'f_ntc2',   kind: 'ntc10k',                x: 160, y: 165, rot: 0, flipX: false, label: 'S12 NTC (재가열 · 충돌주의)', memo: '내모델 4핀 / 동료 2핀(미니BB 14·17행)' },
      { id: 'f_lcd2',   kind: 'lcd1602_i2c',           x: 40,  y: 620, rot: 0, flipX: false, label: 'LCD1602 #2 (안쪽 모형 RC522 위)', memo: 'D47/48 · 정면 창 뒤 · 115cm' },
      { id: 'f_lcd3',   kind: 'lcd1602_i2c',           x: 260, y: 620, rot: 0, flipX: false, label: 'LCD1602 #3 (들어가기 RC522 #1 위)', memo: 'D31/32 · 65cm' },
      { id: 'f_yl1',    kind: 'rgb_led',               x: 40,  y: 745, rot: 0, flipX: false, label: '황색등 #1 (YwRobot LED-RGB)', memo: '결정 112 · 센서레일 5V 전용 · R+G→GND' },
      { id: 'f_yl2',    kind: 'rgb_led',               x: 185, y: 745, rot: 0, flipX: false, label: '황색등 #2 (YwRobot LED-RGB)', memo: '결정 112 · 센서레일 5V 전용 · R+G→GND' },
      { id: 'f_ppd',    kind: 'ppd42ns',               x: 340, y: 745, rot: 0, flipX: false, label: 'S8 PPD42NS (센서레일 5V 단독)', memo: '결정 119 · D25 S · 5V 레일 5번 · 수직+차광 · 145cm' },
      { id: 'f_leak',   kind: 'leak_copper',           x: 490, y: 600, rot: 0, flipX: false, label: 'S13 누수선', memo: 'A3 S/G' },
      { id: 'f_f14',    kind: 'door_foil_contact',     x: 630, y: 600, rot: 0, flipX: false, label: 'S14 바깥문 접점', memo: 'D22' },
      { id: 'f_f15',    kind: 'door_foil_contact',     x: 770, y: 600, rot: 0, flipX: false, label: 'S15 안쪽 문 접점', memo: 'D24' },
      // Right/Bottom: Fan board + Servo board + RGB
      { id: 'f_fanbd',  kind: 'fan_board_12v',         x: 920, y: 550, rot: 0, flipX: false, label: '12V 5A 팬 보드 (#2)', memo: '330Ω×2 · 2A퓨즈' },
      { id: 'f_fan1',   kind: 'fan_120',               x: 1190,y: 530, rot: 0, flipX: false, label: 'P12 Pro #1 (F1)', memo: 'D11/D18' },
      { id: 'f_fan2',   kind: 'fan_120',               x: 1330,y: 530, rot: 0, flipX: false, label: 'P12 Pro #2 (F2)', memo: 'D11/D19' },
      { id: 'f_fan3',   kind: 'fan_120',               x: 1470,y: 530, rot: 0, flipX: false, label: 'P12 Pro #3 (F3)', memo: 'D12/D2' },
      { id: 'f_mos3',   kind: 'mosfet_hw532',          x: 960, y: 740, rot: 0, flipX: false, label: 'AOD4184 #3 (D6)', memo: '가습 팬 스위칭' },
      { id: 'f_hfan',   kind: 'fan_80_12v',            x: 1140,y: 736, rot: 0, flipX: false, label: '가습실 12V 팬', memo: '0.2A · 문 열림 시 가동 · 140cm' },
      { id: 'f_srvbd',  kind: 'servo_board_5v',        x: 1460,y: 230, rot: 0, flipX: false, label: '5V 3A 서보 보드 (#1)', memo: 'COK-2310 · H1~H7' },
      { id: 'f_sf_in',  kind: 'servo_sf006c',          x: 1680,y: 180, rot: 0, flipX: false, label: 'H5 안쪽 문 SF006C', memo: 'D28' },
      { id: 'f_sf_out', kind: 'servo_sf006c',          x: 1680,y: 300, rot: 0, flipX: false, label: 'H6 바깥문 SF006C', memo: 'D29' },
      { id: 'f_rgb',    kind: 'rgb_led',               x: 520, y: 720, rot: 0, flipX: false, label: 'RGB LED #1 (충돌주의)', memo: '내모델 공통양극 V=5V / 동료 공통음극' },
      { id: 'f_estop',  kind: 'estop_button',          x: 700, y: 720, rot: 0, flipX: false, label: '비상 정지 시연 버튼 (D33)', memo: 'YFROBOT A2 · V/G/S · LOW=누름' }
    ];
    var wires = [
      // 12V 10A #1/#2
      { id: 'vf_01', from: { node: 'f_fb1', pin: 'FAN_2A_12V' }, to: { node: 'f_mos1', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: '2A 퓨즈 → AOD4184 #1 ①' },
      { id: 'vf_02', from: { node: 'f_fb1', pin: 'KIT_GND' },    to: { node: 'f_mos1', pin: 'VIN-' }, color: '#212529', style: 'curved', note: '공통GND 분리' },
      { id: 'vf_03', from: { node: 'f_fb1', pin: 'TEC_12V' },    to: { node: 'f_tec1', pin: 'TEC+' }, color: '#1971c2', style: 'curved', note: '7.5A → 제습 TEC+' },
      { id: 'vf_04', from: { node: 'f_mos1', pin: 'VOUT-' },     to: { node: 'f_tec1', pin: 'TEC-' }, color: '#212529', style: 'curved', note: '제습 TEC-' },
      { id: 'vf_05', from: { node: 'f_shield', pin: 'D3' },      to: { node: 'f_mos1', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'D3 PWM' },
      { id: 'vf_06', from: { node: 'f_shield', pin: 'D13_G' },   to: { node: 'f_mos1', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '절연 GND' },
      { id: 'vf_07', from: { node: 'f_fb2', pin: 'FAN_2A_12V' }, to: { node: 'f_mos2', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: '2A 퓨즈 → AOD4184 #2 ①' },
      { id: 'vf_08', from: { node: 'f_fb2', pin: 'KIT_GND' },    to: { node: 'f_mos2', pin: 'VIN-' }, color: '#212529', style: 'curved', note: '공통GND 분리' },
      { id: 'vf_09', from: { node: 'f_fb2', pin: 'TEC_12V' },    to: { node: 'f_tec2', pin: 'TEC+' }, color: '#1971c2', style: 'curved', note: '7.5A → 재가열 TEC+' },
      { id: 'vf_10', from: { node: 'f_mos2', pin: 'VOUT-' },     to: { node: 'f_tec2', pin: 'TEC-' }, color: '#212529', style: 'curved', note: '재가열 TEC-' },
      { id: 'vf_11', from: { node: 'f_shield', pin: 'D5' },      to: { node: 'f_mos2', pin: 'PWM' },  color: '#e8590c', style: 'curved', note: 'D5 PWM (최대 30%)' },
      { id: 'vf_12', from: { node: 'f_shield', pin: 'D13_G' },   to: { node: 'f_mos2', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '절연 GND' },
      { id: 'vf_13a', from: { node: 'f_shield', pin: 'A0_V' },   to: { node: 'f_minibb', pin: 'A0_V' }, color: '#e03131', style: 'curved', note: '쉴드 A0 V(5V) → 미니BB 1행 (결정 113)' },
      { id: 'vf_13b', from: { node: 'f_shield', pin: 'A0' },     to: { node: 'f_minibb', pin: 'A0_S' }, color: '#ae3ec9', style: 'curved', note: '쉴드 A0 S → 미니BB 5행' },
      { id: 'vf_13c', from: { node: 'f_shield', pin: 'A0_G' },   to: { node: 'f_minibb', pin: 'A0_G' }, color: '#212529', style: 'curved', note: '쉴드 A0 G → 미니BB 8행' },
      { id: 'vf_13',  from: { node: 'f_minibb', pin: 'S11_A' },  to: { node: 'f_ntc1', pin: 'LEAD_A' }, color: '#ae3ec9', style: 'curved', note: '미니BB 5행 → S11 NTC (충돌: 내모델 4핀)' },
      { id: 'vf_14',  from: { node: 'f_minibb', pin: 'S11_B' },  to: { node: 'f_ntc1', pin: 'LEAD_B' }, color: '#212529', style: 'curved', note: '미니BB 8행 → S11 NTC (충돌: 내모델 4핀)' },
      { id: 'vf_13d', from: { node: 'f_shield', pin: 'A1_V' },   to: { node: 'f_minibb', pin: 'A1_V' }, color: '#e03131', style: 'curved', note: '쉴드 A1 V(5V) → 미니BB 10행 (결정 113)' },
      { id: 'vf_13e', from: { node: 'f_shield', pin: 'A1' },     to: { node: 'f_minibb', pin: 'A1_S' }, color: '#ae3ec9', style: 'curved', note: '쉴드 A1 S → 미니BB 14행' },
      { id: 'vf_13f', from: { node: 'f_shield', pin: 'A1_G' },   to: { node: 'f_minibb', pin: 'A1_G' }, color: '#212529', style: 'curved', note: '쉴드 A1 G → 미니BB 17행' },
      { id: 'vf_15',  from: { node: 'f_minibb', pin: 'S12_A' },  to: { node: 'f_ntc2', pin: 'LEAD_A' }, color: '#ae3ec9', style: 'curved', note: '미니BB 14행 → S12 NTC (충돌: 내모델 4핀)' },
      { id: 'vf_16',  from: { node: 'f_minibb', pin: 'S12_B' },  to: { node: 'f_ntc2', pin: 'LEAD_B' }, color: '#212529', style: 'curved', note: '미니BB 17행 → S12 NTC (충돌: 내모델 4핀)' },
      // Fan board + P12 Pro + Humid fan
      { id: 'vf_17', from: { node: 'f_shield', pin: 'D11' },     to: { node: 'f_fanbd', pin: 'D11_PWM' }, color: '#e8590c', style: 'curved', note: '330Ω 보호 #1 · 11열 14/24행 점퍼핀 (결정 110)' },
      { id: 'vf_18', from: { node: 'f_shield', pin: 'D12' },     to: { node: 'f_fanbd', pin: 'D12_PWM' }, color: '#e8590c', style: 'curved', note: '330Ω 보호 #2' },
      { id: 'vf_19', from: { node: 'f_shield', pin: 'D18_V' },   to: { node: 'f_fanbd', pin: 'PU_5V' },   color: '#e03131', style: 'curved', note: '10kΩ 풀업 5V' },
      { id: 'vf_20', from: { node: 'f_shield', pin: 'D18' },     to: { node: 'f_fanbd', pin: 'D18_T1' },  color: '#2f9e44', style: 'curved', note: 'F1 TACH' },
      { id: 'vf_21', from: { node: 'f_shield', pin: 'D19' },     to: { node: 'f_fanbd', pin: 'D19_T2' },  color: '#2f9e44', style: 'curved', note: 'F2 TACH' },
      { id: 'vf_22', from: { node: 'f_shield', pin: 'D2' },      to: { node: 'f_fanbd', pin: 'D2_T3' },   color: '#2f9e44', style: 'curved', note: 'F3 TACH' },
      { id: 'vf_23', from: { node: 'f_shield', pin: 'D13_G' },   to: { node: 'f_fanbd', pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '팬 보드 44행 1번 핀 ↔ 쉴드 D13 G (결정 111)' },
      { id: 'vf_24', from: { node: 'f_fanbd', pin: 'F1_12V' },   to: { node: 'f_fan1', pin: '12V' }, color: '#1971c2', style: 'curved', note: 'F1 +12V' },
      { id: 'vf_25', from: { node: 'f_fanbd', pin: 'F1_GND' },   to: { node: 'f_fan1', pin: 'GND' }, color: '#212529', style: 'curved', note: 'F1 GND' },
      { id: 'vf_26', from: { node: 'f_fanbd', pin: 'F1_TACH' },  to: { node: 'f_fan1', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F1 TACH' },
      { id: 'vf_27', from: { node: 'f_fanbd', pin: 'F1_PWM' },   to: { node: 'f_fan1', pin: 'PWM' }, color: '#e8590c', style: 'curved', note: 'F1 PWM' },
      { id: 'vf_28', from: { node: 'f_fanbd', pin: 'F2_12V' },   to: { node: 'f_fan2', pin: '12V' }, color: '#1971c2', style: 'curved', note: 'F2 +12V' },
      { id: 'vf_29', from: { node: 'f_fanbd', pin: 'F2_GND' },   to: { node: 'f_fan2', pin: 'GND' }, color: '#212529', style: 'curved', note: 'F2 GND' },
      { id: 'vf_30', from: { node: 'f_fanbd', pin: 'F2_TACH' },  to: { node: 'f_fan2', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F2 TACH' },
      { id: 'vf_31', from: { node: 'f_fanbd', pin: 'F2_PWM' },   to: { node: 'f_fan2', pin: 'PWM' }, color: '#e8590c', style: 'curved', note: 'F2 PWM' },
      { id: 'vf_32', from: { node: 'f_fanbd', pin: 'F3_12V' },   to: { node: 'f_fan3', pin: '12V' }, color: '#1971c2', style: 'curved', note: 'F3 +12V' },
      { id: 'vf_33', from: { node: 'f_fanbd', pin: 'F3_GND' },   to: { node: 'f_fan3', pin: 'GND' }, color: '#212529', style: 'curved', note: 'F3 GND' },
      { id: 'vf_34', from: { node: 'f_fanbd', pin: 'F3_TACH' },  to: { node: 'f_fan3', pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: 'F3 TACH' },
      { id: 'vf_35', from: { node: 'f_fanbd', pin: 'F3_PWM' },   to: { node: 'f_fan3', pin: 'PWM' }, color: '#e8590c', style: 'curved', note: 'F3 PWM' },
      { id: 'vf_36', from: { node: 'f_shield', pin: 'D6' },      to: { node: 'f_mos3', pin: 'PWM' }, color: '#e8590c', style: 'curved', note: 'D6 PWM' },
      { id: 'vf_37', from: { node: 'f_shield', pin: 'D13_G' },   to: { node: 'f_mos3', pin: 'GND_IN' }, color: '#212529', style: 'curved', note: '신호 GND' },
      { id: 'vf_38', from: { node: 'f_fanbd', pin: 'HUMID_12V' },to: { node: 'f_mos3', pin: 'VIN+' }, color: '#1971c2', style: 'curved', note: 'AOD4184 #3 ①' },
      { id: 'vf_39', from: { node: 'f_fanbd', pin: 'IN_GND' },   to: { node: 'f_mos3', pin: 'VIN-' }, color: '#212529', style: 'curved', note: 'AOD4184 #3 ③' },
      { id: 'vf_40', from: { node: 'f_fanbd', pin: 'HUMID_12V' },to: { node: 'f_hfan', pin: 'VCC_12V' }, color: '#1971c2', style: 'curved', note: '가습 12V+' },
      { id: 'vf_41', from: { node: 'f_mos3', pin: 'VOUT-' },     to: { node: 'f_hfan', pin: 'GND_LOAD' }, color: '#212529', style: 'curved', note: '가습 12V− · 1N4007 AOD4184 #3 ①/② 직접 물림 (결정 114)' },
      // Servo board & SF006C doors
      { id: 'vf_42', from: { node: 'f_fanbd', pin: 'COMMON_GND' }, to: { node: 'f_srvbd', pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '팬 보드 44행 2번 핀 ↔ 서보 보드 57행 GND (결정 111)' },
      { id: 'vf_43', from: { node: 'f_shield', pin: 'D28' },     to: { node: 'f_srvbd', pin: 'H5_IN' }, color: '#e8590c', style: 'curved', note: 'D28→H5' },
      { id: 'vf_44', from: { node: 'f_shield', pin: 'D29' },     to: { node: 'f_srvbd', pin: 'H6_IN' }, color: '#e8590c', style: 'curved', note: 'D29→H6' },
      { id: 'vf_45', from: { node: 'f_srvbd', pin: 'H5_OUT' },   to: { node: 'f_sf_in', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '안쪽 문 SF006C' },
      { id: 'vf_46', from: { node: 'f_srvbd', pin: 'H6_OUT' },   to: { node: 'f_sf_out', pin: 'SIG' }, color: '#e8590c', style: 'curved', note: '바깥문 SF006C' },
      { id: 'vf_47', from: { node: 'f_srvbd', pin: 'SRV_5V' },   to: { node: 'f_sf_in', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '5V' },
      { id: 'vf_48', from: { node: 'f_srvbd', pin: 'SRV_5V' },   to: { node: 'f_sf_out', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '5V' },
      { id: 'vf_49', from: { node: 'f_srvbd', pin: 'SRV_GND' },  to: { node: 'f_sf_in', pin: 'GND' }, color: '#212529', style: 'curved', note: 'GND' },
      { id: 'vf_50', from: { node: 'f_srvbd', pin: 'SRV_GND' },  to: { node: 'f_sf_out', pin: 'GND' }, color: '#212529', style: 'curved', note: 'GND' },
      // Sensor rail + sensors + LCD1602 + contacts
      { id: 'vf_51', from: { node: 'f_fanbd', pin: 'COMMON_GND' }, to: { node: 'f_rail', pin: 'COMMON_GND' }, color: '#212529', style: 'curved', note: '팬 보드 44행 3번 핀 ↔ 센서 레일 − (결정 111)' },
      { id: 'vf_52', from: { node: 'f_rail', pin: 'OUT_5V_1' },  to: { node: 'f_dht2', pin: 'VCC' }, color: '#e03131', style: 'curved', note: '5V' },
      { id: 'vf_53', from: { node: 'f_rail', pin: 'OUT_GND_1' }, to: { node: 'f_dht2', pin: 'GND' }, color: '#212529', style: 'curved', note: 'GND' },
      { id: 'vf_54', from: { node: 'f_shield', pin: 'D23' },     to: { node: 'f_dht2', pin: 'DATA' }, color: '#2f9e44', style: 'curved', note: 'S2 DHT11' },
      { id: 'vf_55', from: { node: 'f_rail', pin: 'OUT_5V_1' },  to: { node: 'f_sdp', pin: 'VDD' }, color: '#e03131', style: 'curved', note: '5V' },
      { id: 'vf_56', from: { node: 'f_rail', pin: 'OUT_GND_1' }, to: { node: 'f_sdp', pin: 'GND' }, color: '#212529', style: 'curved', note: 'GND' },
      { id: 'vf_57', from: { node: 'f_shield', pin: 'D20' },     to: { node: 'f_sdp', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'SDP810 SDA' },
      { id: 'vf_58', from: { node: 'f_shield', pin: 'D21' },     to: { node: 'f_sdp', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'SDP810 SCL' },
      { id: 'vf_59', from: { node: 'f_shield', pin: 'D17_V' },  to: { node: 'f_pm', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '쉴드 D17 V(5V) → PM-G7 VCC (결정 119)' },
      { id: 'vf_60', from: { node: 'f_shield', pin: 'D17_G' },  to: { node: 'f_pm', pin: 'GND' }, color: '#212529', style: 'curved', note: '쉴드 D17 G → PM-G7 GND (결정 119)' },
      { id: 'vf_61', from: { node: 'f_shield', pin: 'D17' },    to: { node: 'f_pm', pin: 'TX_3V3' }, color: '#0c8599', style: 'curved', note: 'PM-G7 TX→RX2 (RX 비움)' },
      { id: 'vf_62', from: { node: 'f_rail', pin: 'OUT_5V_3' },  to: { node: 'f_lcd2', pin: 'VCC' }, color: '#e03131', style: 'curved', note: 'LCD #2 5V' },
      { id: 'vf_63', from: { node: 'f_rail', pin: 'OUT_GND_3' }, to: { node: 'f_lcd2', pin: 'GND' }, color: '#212529', style: 'curved', note: 'LCD #2 GND' },
      { id: 'vf_64', from: { node: 'f_shield', pin: 'D47' },     to: { node: 'f_lcd2', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'LCD #2 SDA' },
      { id: 'vf_65', from: { node: 'f_shield', pin: 'D48' },     to: { node: 'f_lcd2', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'LCD #2 SCL' },
      { id: 'vf_66', from: { node: 'f_rail', pin: 'OUT_5V_3' },  to: { node: 'f_lcd3', pin: 'VCC' }, color: '#e03131', style: 'curved', note: 'LCD #3 5V' },
      { id: 'vf_67', from: { node: 'f_rail', pin: 'OUT_GND_3' }, to: { node: 'f_lcd3', pin: 'GND' }, color: '#212529', style: 'curved', note: 'LCD #3 GND' },
      { id: 'vf_68', from: { node: 'f_shield', pin: 'D31' },     to: { node: 'f_lcd3', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'LCD #3 SDA' },
      { id: 'vf_69', from: { node: 'f_shield', pin: 'D32' },     to: { node: 'f_lcd3', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'LCD #3 SCL' },
      { id: 'vf_70', from: { node: 'f_shield', pin: 'A3' },      to: { node: 'f_leak', pin: 'SIG' }, color: '#ae3ec9', style: 'curved', note: 'S13 A3 S' },
      { id: 'vf_71', from: { node: 'f_shield', pin: 'A3_G' },    to: { node: 'f_leak', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S13 A3 G' },
      { id: 'vf_72', from: { node: 'f_shield', pin: 'D22' },     to: { node: 'f_f14', pin: 'SIG' }, color: '#2f9e44', style: 'curved', note: 'S14 D22 S' },
      { id: 'vf_73', from: { node: 'f_shield', pin: 'D22_G' },   to: { node: 'f_f14', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S14 D22 G' },
      { id: 'vf_74', from: { node: 'f_shield', pin: 'D24' },     to: { node: 'f_f15', pin: 'SIG' }, color: '#2f9e44', style: 'curved', note: 'S15 D24 S' },
      { id: 'vf_75', from: { node: 'f_shield', pin: 'D24_G' },   to: { node: 'f_f15', pin: 'GND' }, color: '#212529', style: 'curved', note: 'S15 D24 G' },
      // Pi 4 + AHT20 + RC522 #1/#2
      { id: 'vf_76', from: { node: 'f_pi', pin: '3V3' },          to: { node: 'f_aht', pin: 'VIN' }, color: '#7048e8', style: 'curved', note: 'Pi 3.3V → S1' },
      { id: 'vf_77', from: { node: 'f_pi', pin: 'GND_1' },        to: { node: 'f_aht', pin: 'GND' }, color: '#212529', style: 'curved', note: 'Pi GND' },
      { id: 'vf_78', from: { node: 'f_pi', pin: 'GPIO2(SDA)' },   to: { node: 'f_aht', pin: 'SDA' }, color: '#2f9e44', style: 'curved', note: 'GPIO2 SDA' },
      { id: 'vf_79', from: { node: 'f_pi', pin: 'GPIO3(SCL)' },   to: { node: 'f_aht', pin: 'SCL' }, color: '#f08c00', style: 'curved', note: 'GPIO3 SCL' },
      { id: 'vf_80', from: { node: 'f_pi', pin: '3V3_2' },        to: { node: 'f_rfid1', pin: 'VCC_3V3' }, color: '#7048e8', style: 'curved', note: 'Pi 3.3V → #1' },
      { id: 'vf_81', from: { node: 'f_pi', pin: 'GND_2' },        to: { node: 'f_rfid1', pin: 'GND' }, color: '#212529', style: 'curved', note: 'Pi GND → #1' },
      { id: 'vf_82', from: { node: 'f_pi', pin: 'GPIO8(CE0)' },   to: { node: 'f_rfid1', pin: 'SDA_SS' }, color: '#7048e8', style: 'curved', note: 'CE0' },
      { id: 'vf_83', from: { node: 'f_pi', pin: 'GPIO11(SCLK)' }, to: { node: 'f_rfid1', pin: 'SCK' }, color: '#f08c00', style: 'curved', note: 'SCK' },
      { id: 'vf_84', from: { node: 'f_pi', pin: 'GPIO10(MOSI)' }, to: { node: 'f_rfid1', pin: 'MOSI' }, color: '#0c8599', style: 'curved', note: 'MOSI' },
      { id: 'vf_85', from: { node: 'f_pi', pin: 'GPIO9(MISO)' },  to: { node: 'f_rfid1', pin: 'MISO' }, color: '#2f9e44', style: 'curved', note: 'MISO' },
      { id: 'vf_86', from: { node: 'f_pi', pin: 'GPIO25(RST)' },  to: { node: 'f_rfid1', pin: 'RST' }, color: '#e8590c', style: 'curved', note: 'RST' },
      { id: 'vf_87', from: { node: 'f_pi',    pin: 'GPIO7' },     to: { node: 'f_rfid2', pin: 'SDA_SS' }, color: '#7048e8', style: 'curved', note: 'CE1' },
      { id: 'vf_88', from: { node: 'f_rfid1', pin: 'VCC_3V3' },   to: { node: 'f_rfid2', pin: 'VCC_3V3' }, color: '#7048e8', style: 'curved', note: '데이지체인 3.3V' },
      { id: 'vf_89', from: { node: 'f_rfid1', pin: 'GND' },       to: { node: 'f_rfid2', pin: 'GND' }, color: '#212529', style: 'curved', note: '데이지체인 GND' },
      { id: 'vf_90', from: { node: 'f_rfid1', pin: 'SCK' },       to: { node: 'f_rfid2', pin: 'SCK' }, color: '#f08c00', style: 'curved', note: '데이지체인 SCK' },
      { id: 'vf_91', from: { node: 'f_rfid1', pin: 'MOSI' },      to: { node: 'f_rfid2', pin: 'MOSI' }, color: '#0c8599', style: 'curved', note: '데이지체인 MOSI' },
      { id: 'vf_92', from: { node: 'f_rfid1', pin: 'MISO' },      to: { node: 'f_rfid2', pin: 'MISO' }, color: '#2f9e44', style: 'curved', note: '데이지체인 MISO' },
      { id: 'vf_93', from: { node: 'f_rfid1', pin: 'RST' },       to: { node: 'f_rfid2', pin: 'RST' }, color: '#e8590c', style: 'curved', note: '데이지체인 RST' },
      // RGB LED #1 (conflict noted)
      { id: 'vf_94', from: { node: 'f_shield', pin: 'D41' },      to: { node: 'f_rgb', pin: 'R' }, color: '#e03131', style: 'curved', note: 'D41→R' },
      { id: 'vf_95', from: { node: 'f_shield', pin: 'D42' },      to: { node: 'f_rgb', pin: 'G' }, color: '#2f9e44', style: 'curved', note: 'D42→G' },
      { id: 'vf_96', from: { node: 'f_shield', pin: 'D43' },      to: { node: 'f_rgb', pin: 'B' }, color: '#1971c2', style: 'curved', note: 'D43→B' },
      { id: 'vf_97', from: { node: 'f_shield', pin: 'D41_V' },    to: { node: 'f_rgb', pin: 'V' }, color: '#e03131', style: 'curved', note: '충돌주의: 내모델 공통양극' },
      // Emergency stop demo button (v5.0 decision 106 -> Shield D33 V/G/S)
      { id: 'vf_98', from: { node: 'f_shield', pin: 'D33_V' },    to: { node: 'f_estop', pin: 'V' }, color: '#e03131', style: 'curved', note: 'D33 V(5V) → 비상 버튼 V' },
      { id: 'vf_99', from: { node: 'f_shield', pin: 'D33_G' },    to: { node: 'f_estop', pin: 'G' }, color: '#212529', style: 'curved', note: 'D33 G → 비상 버튼 G' },
      { id: 'vf_100',from: { node: 'f_shield', pin: 'D33' },      to: { node: 'f_estop', pin: 'S' }, color: '#2f9e44', style: 'curved', note: 'D33 S → 비상 버튼 S (LOW=누름)' },
      // Cleanroom yellow lights x2 (v5.1 decision 112 — sensor rail 5V only, no Mega pins, B empty)
      { id: 'vf_101',from: { node: 'f_rail', pin: 'OUT_5V_2' },   to: { node: 'f_yl1', pin: 'V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V → 황색등 #1 V (결정 112 · 135cm)' },
      { id: 'vf_102',from: { node: 'f_rail', pin: 'OUT_GND_2' },  to: { node: 'f_yl1', pin: 'R' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #1 R (B 비움)' },
      { id: 'vf_103',from: { node: 'f_rail', pin: 'OUT_GND_2' },  to: { node: 'f_yl1', pin: 'G' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #1 G (R+G=황색)' },
      { id: 'vf_104',from: { node: 'f_rail', pin: 'OUT_5V_2' },   to: { node: 'f_yl2', pin: 'V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V → 황색등 #2 V (결정 112 · 135cm)' },
      { id: 'vf_105',from: { node: 'f_rail', pin: 'OUT_GND_2' },  to: { node: 'f_yl2', pin: 'R' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #2 R (B 비움)' },
      { id: 'vf_106',from: { node: 'f_rail', pin: 'OUT_GND_2' },  to: { node: 'f_yl2', pin: 'G' }, color: '#212529', style: 'curved', note: '센서레일 −GND → 황색등 #2 G (R+G=황색)' },
      // S8 PPD42NS stays on sensor rail 5V (v5.3 decision 119 — separated from PM-G7)
      { id: 'vf_107',from: { node: 'f_rail',   pin: 'OUT_5V_2' },  to: { node: 'f_ppd', pin: 'VCC_5V' }, color: '#e03131', style: 'curved', note: '센서레일 +5V(5번) → PPD42NS +5V (결정 119)' },
      { id: 'vf_108',from: { node: 'f_rail',   pin: 'OUT_GND_2' }, to: { node: 'f_ppd', pin: 'GND' },    color: '#212529', style: 'curved', note: '센서레일 −GND(5번) → PPD42NS GND' },
      { id: 'vf_109',from: { node: 'f_shield', pin: 'D25' },       to: { node: 'f_ppd', pin: 'P1' },     color: '#f08c00', style: 'curved', note: '쉴드 D25 S ← PPD42NS P1 (145cm)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  var V46_GUIDE_POWER = [
    { id: 'v46p1', wireId: 'vp_01', title: '1단계 · 키트 팬 2A 퓨즈 → AOD4184 #1 (결정 94)', desc: '2A 퓨즈 뒤에서 팬 +와 AOD4184 ①을 함께 공급해야 팬이 멈출 때 TEC1도 차단됩니다.' },
    { id: 'v46p2', wireId: 'vp_03', title: '2단계 · 7.5A 방수 퓨즈 → 제습 TEC1+ (16AWG)', desc: '6A가 흐르는 TEC1 구간은 반드시 홀더 포함 7.5A 퓨즈와 16AWG 실리콘 선을 사용합니다.' },
    { id: 'v46p3', wireId: 'vp_17', title: '3단계 · 팬 보드 D11 PWM 330Ω 보호 (결정 93)', desc: '쉴드 D11 S → 330Ω 저항 → F1/F2 4번 핀. 12V 오접촉 시 메가 핀 전류를 ≤34mA로 제한합니다.' },
    { id: 'v46p4', wireId: 'vp_18', title: '4단계 · 팬 보드 D12 PWM 330Ω 보호 (결정 93)', desc: '쉴드 D12 S → 330Ω 저항 → F3(에어샤워) 4번 핀.' },
    { id: 'v46p5', wireId: 'vp_19', title: '5단계 · TACH 풀업 10kΩ×3 (5V 전용!)', desc: '반드시 쉴드 D18 V(5V)에 연결하세요. +12V 연결 시 메가 핀 즉시 손상!' },
    { id: 'v46p6', wireId: 'vp_40', title: '6단계 · 가습실 12V 팬 + 1N4007 (결정 114)', desc: 'AOD4184 #3 D6 스위칭 · 1N4007은 AOD4184 #3 파란 단자에 직접 물립니다(은색 띠→① 전원 +, 반대→② 부하 −).' },
    { id: 'v46p7', wireId: 'vp_07a', title: '7단계 · NTC 10kΩ 미니 브레드보드 170구 (결정 113)', desc: '쉴드 A0(1·5·8행)/A1(10·14·17행) V/S/G → 미니 브레드보드(10kΩ×2). 12V 선 연결 절대 금지!' }
  ];

  var V46_GUIDE_FULL = [
    { id: 'v46f1', wireId: 'vf_01', title: '1단계 · 12V 10A #1 키트 팬 2A 퓨즈 (결정 94)', desc: '공통 GND와 분리하고(PC817 절연), AOD4184 #1 ①도 2A 퓨즈 뒤에서 공급하세요.' },
    { id: 'v46f2', wireId: 'vf_17', title: '2단계 · 팬 보드 330Ω 보호 · 11열 점퍼 · 44행 GND (v5.1)', desc: 'D11 → 330Ω #1 → 11열 14·24행 점퍼핀(결정 110), 44행 1~4열 수 핀에 공통 GND 연결(결정 111).' },
    { id: 'v46f3', wireId: 'vf_45', title: '3단계 · 문 서보 SF006C (D28/D29)', desc: 'COK-2310 5V 3.1A 서보 보드 H5(안쪽 문 D28), H6(바깥문 D29)에 SF006C를 연결하세요.' },
    { id: 'v46f4', wireId: 'vf_64', title: '4단계 · LCD1602 #2/#3 SW-I2C 안내 (v5.0)', desc: '#2 안쪽 모형 RC522 위·정면 창 뒤(D47/48 · 115cm), #3 들어가기 RC522 #1 위(D31/32 · 65cm) · 이상 시 ERROR / CALL STAFF.' },
    { id: 'v46f5', wireId: 'vf_76', title: '5단계 · S1 AHT20+BMP280 (Pi 3.3V 전용)', desc: '파이 물리 1번(3.3V)/9번(GND)/3번(SDA)/5번(SCL) 연결 · 5V 절대 금지! (절대기압 hPa 지원, 차압은 S9)' },
    { id: 'v46f6', wireId: 'vf_80', title: '6단계 · RC522 #1/#2 SPI 데이지체인', desc: '3.3V 전용, #2는 CE1(GPIO7)만 파이 직결하고 나머지 핀은 #1에서 이어 연결(40cm, 총 ~100cm).' },
    { id: 'v46f7', wireId: 'vf_100', title: '7단계 · 비상 정지 시연 버튼 (D33 · 결정 106)', desc: 'YFROBOT A2 빨간 버튼을 쉴드 D33의 V/G/S에 직결(40cm, LOW=누름). 시연용으로 정식 전원 차단은 멀티탭 스위치.' },
    { id: 'v46f8', wireId: 'vf_13a', title: '8단계 · NTC 미니 브레드보드 170구 (결정 113)', desc: 'S11(A0: 1·5·8행) / S12(A1: 10·14·17행) 10kΩ×2 분압. 쉴드 5V 전용(12V 선 금지).' },
    { id: 'v46f9', wireId: 'vf_101', title: '9단계 · 청정 구역 황색등 ×2 (결정 112)', desc: 'YwRobot LED-RGB 2개를 센서 레일 +5V(V)와 −GND(R·G, B 비움)에만 연결(메가 핀 미사용, +0.05A).' },
    { id: 'v46f10', wireId: 'vf_59', title: '10단계 · 먼지 센서 2종 5V 전원 분리 (v5.3 · 결정 119)', desc: 'S7 PM-G7 VCC/GND는 메가 쉴드 D17 V/G로 분리(TX→D17 S, RX 비움). S8 PPD42NS는 5V 2A 센서 레일(5번 구멍)에 두고 P1→D25 S. +5V끼리 직결 금지, GND는 팬 보드 44행으로 공통 연결!' }
  ];

  var V46_GUIDE_SERVO_SENSOR = [
    { id: 'v46s1', wireId: 'vs_06', title: '1단계 · 안쪽 문 SF006C (D28→H5)', desc: '서보 보드(COK-2310) 5핀 헤더 H5에 안쪽 문 SF006C 신호선을 연결합니다.' },
    { id: 'v46s2', wireId: 'vs_07', title: '2단계 · 바깥문 SF006C (D29→H6)', desc: '서보 보드 H6에 바깥문 SF006C를 연결합니다 (클러치 과부하 보호).' },
    { id: 'v46s3', wireId: 'vs_28', title: '3단계 · S9 SDP810 차압 I2C 단독 버스', desc: 'Mega D20(SDA)/D21(SCL)은 SDP810 전용으로 사용합니다 (LCD와 분리, 선 75cm).' },
    { id: 'v46s4', wireId: 'vs_30', title: '4단계 · S7 PM-G7 쉴드 D17 V/G/S 분리 (v5.3 · 결정 119)', desc: 'PM-G7 VCC/GND를 센서 레일에서 빼 쉴드 D17 V/G에 꽂고, TX→D17(RX2) S. RX 핀에는 절대 5V를 넣지 마세요.' },
    { id: 'v46s5', wireId: 'vs_35', title: '5단계 · LCD1602 #2/#3 SW-I2C (v5.0)', desc: '#2 안쪽 모형 RC522 위·정면 창 뒤(D47/48 · 115cm), #3 들어가기 RC522 #1 위(D31/32 · 65cm) · 이상 시 ERROR / CALL STAFF.' },
    { id: 'v46s6', wireId: 'vs_41', title: '6단계 · S13 누수선 · S14/S15 문 접점', desc: 'S13(A3 S/G), S14(D22 S/G), S15(D24 S/G) 모두 INPUT_PULLUP 사용.' },
    { id: 'v46s7', wireId: 'vs_47', title: '7단계 · 청정 구역 황색등 ×2 (결정 112)', desc: 'YwRobot LED-RGB 2개를 센서 레일 +5V(V)와 −GND(R·G, B 비움)에 연결(135cm, 레일 합 ~0.6A).' },
    { id: 'v46s8', wireId: 'vs_53', title: '8단계 · S8 PPD42NS 센서 레일 5V 단독 유지 (결정 119)', desc: 'PPD42NS +5V/GND는 MB-102 5번 구멍, P1→쉴드 D25 S(145cm). PM-G7과 +5V 직결 금지, GND는 팬 보드 44행으로 공통 연결!' }
  ];

  var V46_GUIDE_PI_MEGA = [
    { id: 'v46m1', wireId: 'pm_01', title: '1단계 · S1 AHT20+BMP280 (3.3V 전용)', desc: '파이 물리 1번(3.3V) → VIN · 5V 연결 절대 금지! (절대기압 hPa 지원, 차압은 S9)' },
    { id: 'v46m2', wireId: 'pm_03', title: '2단계 · S1 I2C (GPIO2 SDA / GPIO3 SCL)', desc: '파이 물리 3번(SDA), 5번(SCL)에 연결합니다.' },
    { id: 'v46m3', wireId: 'pm_05', title: '3단계 · RC522 #1 3.3V 전원', desc: '파이 물리 17번(3.3V) → RC522 #1 3.3V (CE0 입실).' },
    { id: 'v46m4', wireId: 'pm_12', title: '4단계 · RC522 #2 SPI 데이지체인 (CE1)', desc: 'GPIO7(CE1, 75cm)만 #2에 직결하고 나머지 6핀은 #1에서 이어 연결(40cm, 총 ~100cm).' },
    { id: 'v46m5', wireId: 'pm_19', title: '5단계 · RGB LED #1 (충돌 확인!)', desc: '동료는 공통음극(G→D41_G, 330Ω×3), 내 모델은 YUROBOT 공통양극(V=5V, 220Ω 내장).' },
    { id: 'v46m6', wireId: 'pm_25', title: '6단계 · 비상 정지 시연 버튼 (D33 · 결정 106)', desc: 'YFROBOT A2를 쉴드 D33의 V/G/S에 직결(40cm, LOW=누름). 단선 시 안 누름 처리 주의.' }
  ];

  function buildPresetUnoP12Pro() {
    var nodes = [
      { id: 'u_psu',    kind: 'psu_12v',          x: 40,  y: 280, rot: 0, flipX: false, label: '12V DC 어댑터 (2가닥)',               memo: '+12V 1가닥 · − GND 1가닥' },
      { id: 'u_gnd',    kind: 'gnd_splitter_3',   x: 260, y: 298, rot: 0, flipX: false, label: '공통 GND 분기 (PCT-213 / 브레드보드)', memo: '어댑터− · 팬GND · 쉴드G 3가닥 묶음' },
      { id: 'u_fan',    kind: 'fan_120',          x: 280, y: 40,  rot: 0, flipX: false, label: 'ARCTIC P12 Pro 팬 (4핀 PWM)',         memo: '1:GND · 2:+12V · 3:TACH · 4:PWM' },
      { id: 'u_shield', kind: 'sensor_shield_v5', x: 450, y: 230, rot: 0, flipX: false, label: 'Arduino Uno R3 + Sensor Shield V5.0', memo: 'Uno R3 위 적층 · USB 5V · SEL 점퍼 유지' }
    ];
    var wires = [
      { id: 'up_01', from: { node: 'u_psu',    pin: 'V12_OUT' }, to: { node: 'u_fan',    pin: '12V' },  color: '#1971c2', style: 'curved', note: '어댑터 +12V (1가닥) → P12 Pro 2번(+12V) 단독 연결 · 쉴드 V(5V) 금지' },
      { id: 'up_02', from: { node: 'u_psu',    pin: 'GND_OUT' }, to: { node: 'u_gnd',    pin: 'P1' },   color: '#212529', style: 'curved', note: '어댑터 − (1가닥) → 공통 GND 분기 1번 (PCT-213 또는 브레드보드 −줄)' },
      { id: 'up_03', from: { node: 'u_gnd',    pin: 'P2' },      to: { node: 'u_fan',    pin: 'GND' },  color: '#212529', style: 'curved', note: '공통 GND 분기 2번 → P12 Pro 1번(GND)' },
      { id: 'up_04', from: { node: 'u_gnd',    pin: 'P3' },      to: { node: 'u_shield', pin: 'D9_G' }, color: '#212529', style: 'curved', note: '공통 GND 분기 3번 → 쉴드 D9 [G] (공통 접지 필수!)' },
      { id: 'up_05', from: { node: 'u_shield', pin: 'D9_S' },    to: { node: 'u_fan',    pin: 'PWM' },  color: '#e8590c', style: 'curved', note: '쉴드 D9 [S] → P12 Pro 4번(PWM, Timer1 25kHz · 330Ω 보호저항 권장)' },
      { id: 'up_06', from: { node: 'u_shield', pin: 'D2_S' },    to: { node: 'u_fan',    pin: 'TACH' }, color: '#2f9e44', style: 'curved', note: '쉴드 D2 [S](INT0) ← P12 Pro 3번(TACH, INPUT_PULLUP · 10kΩ 보호저항 권장)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  var GUIDE_UNO_P12PRO = [
    { id: 'up1', wireId: 'up_01', title: '1단계 · 어댑터 +12V (1가닥) → P12 Pro 2번 (+12V)', desc: 'USB와 12V 어댑터를 모두 분리한 상태에서 연결 전 멀티미터로 +/− 극성을 확인하세요. +12V는 팬 2번 핀에만 단독 연결하고, Sensor Shield V5.0의 V(5V) 핀이나 파란 EXT_5V 단자에는 절대 연결하지 마세요!' },
    { id: 'up2', wireId: 'up_02', title: '2단계 · 어댑터 − (1가닥) → 공통 GND 분기 1번', desc: '12V 어댑터 − 선 1가닥을 PCT-213 3구 레버 커넥터 1번 구멍(또는 브레드보드 파란 − 레일)에 꽂습니다.' },
    { id: 'up3', wireId: 'up_03', title: '3단계 · 공통 GND 분기 2번 → P12 Pro 1번 (GND)', desc: '같은 PCT-213 2번 구멍(또는 브레드보드 −줄)에서 ARCTIC P12 Pro 1번 핀(GND)으로 연결합니다.' },
    { id: 'up4', wireId: 'up_04', title: '4단계 · 공통 GND 분기 3번 → 쉴드 D9 [G]', desc: '같은 PCT-213 3번 구멍(또는 브레드보드 −줄)에서 Sensor Shield V5.0 D9 맨 윗줄 [G]로 연결합니다. 공통 접지가 필수이며 Uno는 USB 5V로 구동하고 SEL 점퍼 캡은 유지하세요.' },
    { id: 'up5', wireId: 'up_05', title: '5단계 · PWM 속도 제어: 쉴드 D9 [S] → 팬 4번 (PWM)', desc: 'D9 맨 아랫줄 [S]를 팬 4번(PWM)에 연결합니다. Uno Timer1으로 25kHz PWM을 출력하며, 중간에 330Ω 저항을 직렬로 넣으면 오배선 시 Uno 핀을 보호할 수 있습니다. (D9 가운데 [V] 5V 핀은 비움!)' },
    { id: 'up6', wireId: 'up_06', title: '6단계 · RPM 측정: 쉴드 D2 [S] ← 팬 3번 (TACH)', desc: 'D2 맨 아랫줄 [S](INT0 인터럽트 핀)를 팬 3번(TACH)에 연결합니다. 코드에서 INPUT_PULLUP을 사용하며 10kΩ 직렬 저항을 추가하면 더욱 안전합니다. (D2 가운데 [V] 5V 핀은 비움!)' }
  ];

  function buildPresetUnoFanBoard12V() {
    var nodes = [
      { id: 'ufb_psu',    kind: 'psu_12v',            x: 20,  y: 10,  rot: 0, flipX: false, label: '12V 5A 어댑터 (2A 퓨즈 경유)',            memo: '상단 2~5행 연결 · +12V=7열 / −=5열' },
      { id: 'ufb_fan1',   kind: 'fan_120',            x: 30,  y: 155, rot: 0, flipX: false, label: 'F1 챔버 P12 Pro #1 (14행)',                memo: '4핀 헤더 F1 · PWM=우노 D9 / TACH=D2' },
      { id: 'ufb_fan2',   kind: 'fan_120',            x: 30,  y: 275, rot: 0, flipX: false, label: 'F2 챔버 P12 Pro #2 (24행)',                memo: '4핀 헤더 F2 · PWM=F1과 공용(D9) / TACH=D3' },
      { id: 'ufb_fan3',   kind: 'fan_120',            x: 30,  y: 395, rot: 0, flipX: false, label: 'F3 에어샤워 P12 Pro #3 (34행)',            memo: '4핀 헤더 F3 · PWM=우노 D10 / TACH=D4' },
      { id: 'ufb_board',  kind: 'fan_board_12v_perf', x: 270, y: 20,  rot: 0, flipX: false, label: '12V 5A 팬 보드 타공판 (만능기판 #2)',      memo: '18×58 구멍 상세 · 뒷면 동박 투시' },
      { id: 'ufb_shield', kind: 'sensor_shield_v5',   x: 750, y: 250, rot: 0, flipX: false, label: 'Arduino Uno R3 + Sensor Shield V5.0',      memo: 'USB 5V 전원 · SEL 점퍼 유지 · EXT_5V 12V 금지' }
    ];
    var wires = [
      // 12V 5A Power input (top rows 2~5)
      { id: 'ufb_01', from: { node: 'ufb_psu',   pin: 'V12_OUT' },    to: { node: 'ufb_board',  pin: 'IN_12V' },     color: '#1971c2', style: 'curved', note: '12V 5A 어댑터 + → ATO 2A 방수 퓨즈 → 팬보드 7열 2~5행 (+12V 줄)' },
      { id: 'ufb_02', from: { node: 'ufb_psu',   pin: 'GND_OUT' },    to: { node: 'ufb_board',  pin: 'IN_GND' },     color: '#212529', style: 'curved', note: '12V 5A 어댑터 − → 팬보드 5열 2~5행 (− 줄)' },
      // Fan board -> Arduino Uno R3 + Sensor Shield V5.0 (7 wires)
      { id: 'ufb_03', from: { node: 'ufb_board', pin: 'COMMON_GND' }, to: { node: 'ufb_shield', pin: 'D9_G' },       color: '#212529', style: 'curved', note: '뒷면 2~4열 44행 검정 공통 GND → 쉴드 D9 [G] (별도 PCT-213 분기 불필요)' },
      { id: 'ufb_04', from: { node: 'ufb_board', pin: 'PU_5V' },      to: { node: 'ufb_shield', pin: 'D2_V' },       color: '#d98200', style: 'curved', note: '17열 40행 풀업 줄(표기 D18 V, 노랑) → 쉴드 D2 [V] (5V 전용 · +12V 절대 금지!)' },
      { id: 'ufb_05', from: { node: 'ufb_board', pin: 'D11_PWM' },    to: { node: 'ufb_shield', pin: 'D9_S' },       color: '#6741d9', style: 'curved', note: '16열 13행(표기 D11, 330Ω 보호, 보라) → 쉴드 D9 [S] (우노 OC1A 25kHz · F1/F2 공용)' },
      { id: 'ufb_06', from: { node: 'ufb_board', pin: 'D12_PWM' },    to: { node: 'ufb_shield', pin: 'D10_S' },      color: '#6741d9', style: 'curved', note: '15열 33행(표기 D12, 330Ω 보호, 보라) → 쉴드 D10 [S] (우노 OC1B 25kHz · F3 전용)' },
      { id: 'ufb_07', from: { node: 'ufb_board', pin: 'D18_T1' },     to: { node: 'ufb_shield', pin: 'D2_S' },       color: '#0b7285', style: 'curved', note: '15열 16행(표기 D18, 10kΩ 직렬, 청록) → 쉴드 D2 [S] (우노 INT0 · F1 TACH)' },
      { id: 'ufb_08', from: { node: 'ufb_board', pin: 'D19_T2' },     to: { node: 'ufb_shield', pin: 'D3_S' },       color: '#0b7285', style: 'curved', note: '15열 26행(표기 D19, 10kΩ 직렬, 청록) → 쉴드 D3 [S] (우노 INT1 · F2 TACH)' },
      { id: 'ufb_09', from: { node: 'ufb_board', pin: 'D2_T3' },      to: { node: 'ufb_shield', pin: 'D4_S' },       color: '#0b7285', style: 'curved', note: '15열 36행(표기 D2, 10kΩ 직렬, 청록) → 쉴드 D4 [S] (우노 PCINT20 · F3 TACH)' },
      // F1 header (row 14) -> P12 Pro #1
      { id: 'ufb_10', from: { node: 'ufb_board', pin: 'F1_12V' },     to: { node: 'ufb_fan1',   pin: '12V' },        color: '#1971c2', style: 'curved', note: 'F1(14행 7열) → P12 Pro #1 2번(+12V)' },
      { id: 'ufb_11', from: { node: 'ufb_board', pin: 'F1_GND' },     to: { node: 'ufb_fan1',   pin: 'GND' },        color: '#212529', style: 'curved', note: 'F1(14행 6열 검정점) → P12 Pro #1 1번(GND)' },
      { id: 'ufb_12', from: { node: 'ufb_board', pin: 'F1_TACH' },    to: { node: 'ufb_fan1',   pin: 'TACH' },       color: '#0b7285', style: 'curved', note: 'F1(14행 8열, 청록) → P12 Pro #1 3번(TACH)' },
      { id: 'ufb_13', from: { node: 'ufb_board', pin: 'F1_PWM' },     to: { node: 'ufb_fan1',   pin: 'PWM' },        color: '#6741d9', style: 'curved', note: 'F1(14행 9열, 보라) → P12 Pro #1 4번(PWM)' },
      // F2 header (row 24) -> P12 Pro #2
      { id: 'ufb_14', from: { node: 'ufb_board', pin: 'F2_12V' },     to: { node: 'ufb_fan2',   pin: '12V' },        color: '#1971c2', style: 'curved', note: 'F2(24행 7열) → P12 Pro #2 2번(+12V)' },
      { id: 'ufb_15', from: { node: 'ufb_board', pin: 'F2_GND' },     to: { node: 'ufb_fan2',   pin: 'GND' },        color: '#212529', style: 'curved', note: 'F2(24행 6열 검정점) → P12 Pro #2 1번(GND)' },
      { id: 'ufb_16', from: { node: 'ufb_board', pin: 'F2_TACH' },    to: { node: 'ufb_fan2',   pin: 'TACH' },       color: '#0b7285', style: 'curved', note: 'F2(24행 8열, 청록) → P12 Pro #2 3번(TACH)' },
      { id: 'ufb_17', from: { node: 'ufb_board', pin: 'F2_PWM' },     to: { node: 'ufb_fan2',   pin: 'PWM' },        color: '#6741d9', style: 'curved', note: 'F2(24행 9열, 보라) → P12 Pro #2 4번(PWM)' },
      // F3 header (row 34) -> P12 Pro #3
      { id: 'ufb_18', from: { node: 'ufb_board', pin: 'F3_12V' },     to: { node: 'ufb_fan3',   pin: '12V' },        color: '#1971c2', style: 'curved', note: 'F3(34행 7열) → P12 Pro #3 2번(+12V)' },
      { id: 'ufb_19', from: { node: 'ufb_board', pin: 'F3_GND' },     to: { node: 'ufb_fan3',   pin: 'GND' },        color: '#212529', style: 'curved', note: 'F3(34행 6열 검정점) → P12 Pro #3 1번(GND)' },
      { id: 'ufb_20', from: { node: 'ufb_board', pin: 'F3_TACH' },    to: { node: 'ufb_fan3',   pin: 'TACH' },       color: '#0b7285', style: 'curved', note: 'F3(34행 8열, 청록) → P12 Pro #3 3번(TACH)' },
      { id: 'ufb_21', from: { node: 'ufb_board', pin: 'F3_PWM' },     to: { node: 'ufb_fan3',   pin: 'PWM' },        color: '#6741d9', style: 'curved', note: 'F3(34행 9열, 보라) → P12 Pro #3 4번(PWM)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  var GUIDE_UNO_FAN_BOARD_12V = [
    { id: 'ufb1',  wireId: 'ufb_01', title: '1단계 · 사전 점검 후 +12V 입력 (상단 7열 2~5행)', desc: 'USB와 12V 어댑터를 분리한 뒤 멀티미터로 5열↔7열·7열↔17열이 단락되지 않았는지 먼저 확인하세요. 어댑터 + 선을 2A 방수 퓨즈를 거쳐 팬보드 7열 2~5행(+12V 줄)에 연결합니다.' },
    { id: 'ufb2',  wireId: 'ufb_02', title: '2단계 · 어댑터 − 입력 (상단 5열 2~5행)', desc: '12V 5A 어댑터 − 선을 팬보드 5열 2~5행(− 줄, 470µF 35V 회색 띠 쪽)에 연결합니다.' },
    { id: 'ufb3',  wireId: 'ufb_03', title: '3단계 · 공통 GND (44행 검정 선) → 쉴드 D9 [G]', desc: '뒷면 2~4열 44행에서 나온 검정 선을 Sensor Shield V5.0 D9 맨 윗줄 [G]에 꽂습니다. 팬보드 5열에 어댑터−와 F1~F3 GND가 이미 묶여 있어 별도 PCT-213 분기가 필요 없습니다.' },
    { id: 'ufb4',  wireId: 'ufb_04', title: '4단계 · 풀업 5V 줄 (17열 40행) → 쉴드 D2 [V]', desc: '기판 표기 "D18의 V" 선을 우노 쉴드 D2 가운데 [V](5V)에 꽂습니다. +12V에 꽂으면 우노가 즉시 손상되니 반드시 5V [V] 줄인지 확인하세요.' },
    { id: 'ufb5',  wireId: 'ufb_05', title: '5단계 · F1/F2 PWM (16열 13행 · "D11") → 쉴드 D9 [S]', desc: '기판의 330Ω 보호저항을 거친 D11 선을 우노 쉴드 D9 맨 아래 [S](Timer1 OC1A 25kHz)에 꽂습니다. F1과 F2가 이 선으로 함께 제어됩니다.' },
    { id: 'ufb6',  wireId: 'ufb_06', title: '6단계 · F3 PWM (15열 33행 · "D12") → 쉴드 D10 [S]', desc: '에어샤워 팬 F3의 330Ω 보호 D12 선을 우노 쉴드 D10 맨 아래 [S](Timer1 OC1B 25kHz)에 꽂습니다. F3를 아직 시험하지 않으면 비워 둬도 됩니다.' },
    { id: 'ufb7',  wireId: 'ufb_07', title: '7단계 · F1 TACH (15열 16행 · "D18") → 쉴드 D2 [S]', desc: 'F1 직렬 10kΩ 뒤에서 나온 D18 선을 우노 쉴드 D2 맨 아래 [S](INT0 인터럽트)에 꽂습니다.' },
    { id: 'ufb8',  wireId: 'ufb_08', title: '8단계 · F2 TACH (15열 26행 · "D19") → 쉴드 D3 [S]', desc: 'F2 직렬 10kΩ 뒤에서 나온 D19 선을 우노 쉴드 D3 맨 아래 [S](INT1 인터럽트)에 꽂습니다.' },
    { id: 'ufb9',  wireId: 'ufb_09', title: '9단계 · F3 TACH (15열 36행 · "D2") → 쉴드 D4 [S]', desc: '우노는 외부 인터럽트가 D2·D3 두 개뿐이라 F3 회전수(기판 표기 D2)는 우노 쉴드 D4 맨 아래 [S](PCINT20)에 꽂습니다.' },
    { id: 'ufb10', wireId: 'ufb_10', title: '10단계 · F1~F3 4핀 팬 꽂기 & 54~57행 절연 확인', desc: '14행(F1)·24행(F2)·34행(F3) 헤더의 6열 검정 점에 팬 1번(GND)을 맞춰 꽂습니다. 하단 54~57행 가습실 팬 선 중 파랑(+12V)은 PCT-213에 꽂아 레버를 닫고 검정(−) 끝은 절연 테이프로 감아 두세요. Uno는 USB 5V + SEL 점퍼 유지!' }
  ];

  function buildPresetUnoDustSensors() {
    var nodes = [
      { id: 'ud_pm',     kind: 'pm_g7',            x: 20,   y: 175, rot: 0, flipX: false, label: 'S7 PM-G7 레이저 먼지 (P3 4핀)',        memo: '우노 USB 5V 전원 · RX 3.3V 절대 미연결' },
      { id: 'ud_shield', kind: 'sensor_shield_v5', x: 285,  y: 165, rot: 0, flipX: false, label: 'Arduino Uno R3 + Sensor Shield V5.0',    memo: 'USB 5V(PM-G7) · D2 [V] 비움! · D2 [G] 공통GND 필수' },
      { id: 'ud_rail',   kind: 'sensor_rail_5v',   x: 555,  y: 70,  rot: 0, flipX: false, label: '5V 2A 센서 레일 (PPD42 전용 전원)',     memo: 'SRM05020 5V 2A · +5V는 PPD42만 / GND는 쉴드 D2[G]와 공통 연결' },
      { id: 'ud_cable',  kind: 'ppd42_cable_4p',   x: 790,  y: 175, rot: 0, flipX: false, label: 'PPD42 전용 4핀 커넥터 (교수님 케이블)', memo: '1·2번←센서레일(수-수) · 3번 빈칸 · 4번→D2 [S](수-암)' },
      { id: 'ud_ppd',    kind: 'ppd42ns',          x: 1020, y: 150, rot: 0, flipX: false, label: 'S8 PPD42NS 광학 먼지 (교수님 제공)',    memo: '은색 덮개 위로 수직 · 파란 VR 회전 금지' }
    ];
    var wires = [
      // PM-G7 -> Sensor Shield V5.0 D10 (F-F jumpers, 3 wires, powered by Uno USB 5V)
      { id: 'ud_01', from: { node: 'ud_pm',    pin: 'GND' },        to: { node: 'ud_shield', pin: 'D10_G' },   color: '#212529', style: 'curved', note: '암-암 점퍼선(검정) · PM-G7 P3-1 GND → 쉴드 D10 [G]' },
      { id: 'ud_02', from: { node: 'ud_pm',    pin: 'VCC_5V' },     to: { node: 'ud_shield', pin: 'D10_V' },   color: '#e03131', style: 'curved', note: '암-암 점퍼선(빨강) · PM-G7 P3-2 VCC → 쉴드 D10 [V] (우노 USB 5V)' },
      { id: 'ud_03', from: { node: 'ud_pm',    pin: 'TX_3V3' },     to: { node: 'ud_shield', pin: 'D10_S' },   color: '#2f9e44', style: 'curved', note: '암-암 점퍼선(초록) · PM-G7 P3-4 TX → 쉴드 D10 [S] (SoftwareSerial RX · P3-3 RX는 미연결!)' },
      // PPD42NS CN1 -> Professor's dedicated 4-pin cable (pre-crimped, 3 wires)
      { id: 'ud_04', from: { node: 'ud_ppd',   pin: 'GND' },        to: { node: 'ud_cable',  pin: 'IN_GND' },  color: '#212529', style: 'curved', note: '전용 케이블(검정 · 기장착) · CN1 1번(▲) → 4핀 1번' },
      { id: 'ud_05', from: { node: 'ud_ppd',   pin: 'VCC_5V' },     to: { node: 'ud_cable',  pin: 'IN_VCC' },  color: '#e03131', style: 'curved', note: '전용 케이블(빨강 · 기장착) · CN1 3번 → 4핀 2번' },
      { id: 'ud_06', from: { node: 'ud_ppd',   pin: 'P1' },         to: { node: 'ud_cable',  pin: 'IN_P1' },   color: '#f08c00', style: 'curved', note: '전용 케이블(노랑 · 기장착) · CN1 4번 → 4핀 4번 (CN1 2·5번 및 4핀 3번 빈칸)' },
      // Dedicated 5V 2A Sensor Rail -> PPD42NS power (M-M jumpers, 2 wires)
      { id: 'ud_07', from: { node: 'ud_rail',  pin: 'OUT_GND_1' },  to: { node: 'ud_cable',  pin: 'OUT_GND' }, color: '#212529', style: 'curved', note: '수-수 점퍼선(검정) · 5V 2A 센서 레일 −(GND) → 4핀 1번 구멍' },
      { id: 'ud_08', from: { node: 'ud_rail',  pin: 'OUT_5V_1' },   to: { node: 'ud_cable',  pin: 'OUT_VCC' }, color: '#e03131', style: 'curved', note: '수-수 점퍼선(빨강) · 5V 2A 센서 레일 +5V → 4핀 2번 구멍 (쉴드 D2[V] 비움!)' },
      // Common GND (REQUIRED) + P1 signal -> Sensor Shield V5.0 D2 (M-F jumpers, 2 wires)
      { id: 'ud_09', from: { node: 'ud_rail',  pin: 'COMMON_GND' }, to: { node: 'ud_shield', pin: 'D2_G' },    color: '#212529', style: 'curved', note: '수-암 점퍼선(검정) · 5V 2A 센서 레일 공통GND → 쉴드 D2 [G] (필수!)' },
      { id: 'ud_10', from: { node: 'ud_cable', pin: 'OUT_P1' },     to: { node: 'ud_shield', pin: 'D2_S' },    color: '#f08c00', style: 'curved', note: '수-암 점퍼선(노랑) · 4핀 4번 구멍(3번 빈칸 건너뜀) → 쉴드 D2 [S] (INT0)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  var GUIDE_UNO_DUST_SENSORS = [
    { id: 'ud1', wireId: 'ud_01', title: '1단계 · 전원 분리 원칙 (USB 5V vs 5V 2A 레일)', desc: '배선 전 USB와 5V 2A 어댑터를 모두 빼세요. PM-G7은 우노 USB 5V에서, PPD42NS는 동료의 5V 2A 센서 레일(SRM05020)에서 전원을 따로 받습니다. 두 +5V는 절대 직결하지 말고(쉴드 D2[V] 비움!), GND(−)만 반드시 공통 연결하세요.' },
    { id: 'ud2', wireId: 'ud_01', title: '2단계 · PM-G7 P3-1 (GND) → 쉴드 D10 [G]', desc: '암-암(F-F) 점퍼선(검정)으로 PM-G7 P3-1(GND)을 쉴드 D10 맨 윗줄 [G]에 꽂습니다.' },
    { id: 'ud3', wireId: 'ud_02', title: '3단계 · PM-G7 P3-2 (VCC) → 쉴드 D10 [V]', desc: '암-암(F-F) 점퍼선(빨강)으로 PM-G7 P3-2(VCC)를 쉴드 D10 가운데 [V](우노 USB 5V)에 꽂습니다.' },
    { id: 'ud4', wireId: 'ud_03', title: '4단계 · PM-G7 P3-4 (TX) → 쉴드 D10 [S] (RX 미연결!)', desc: '암-암(F-F) 점퍼선(초록)으로 PM-G7 P3-4(TX)를 쉴드 D10 맨 아래 [S](SoftwareSerial RX)에 연결합니다. P3-3(RX)은 3.3V 전용이므로 미연결 유지! COM(UART) 단자도 비워 둡니다.' },
    { id: 'ud5', wireId: 'ud_04', title: '5단계 · 교수님 PPD42NS 전용 케이블 색상 확인', desc: '센서 본체 CN1(5핀)은 1번(▲) 검정(GND) · 2번 빈칸 · 3번 빨강(+5V) · 4번 노랑(P1) · 5번 빈칸, 반대쪽 4핀(LHE/1N)은 1번 검정 · 2번 빨강 · 3번 빈칸(NC) · 4번 노랑입니다.' },
    { id: 'ud6', wireId: 'ud_07', title: '6단계 · 5V 2A 센서 레일 −(GND) → 4핀 1번(검정)', desc: '수-수(M-M) 점퍼선(검정)으로 동료의 5V 2A 센서 레일(MB-102) 파란(−) 줄에서 전용 4핀 커넥터 1번 구멍(검정선)으로 연결합니다.' },
    { id: 'ud7', wireId: 'ud_08', title: '7단계 · 5V 2A 센서 레일 +5V → 4핀 2번(빨강) · D2[V] 비움!', desc: '수-수(M-M) 점퍼선(빨강)으로 5V 2A 센서 레일 빨간(+) 줄에서 4핀 2번 구멍(빨강선)으로 연결합니다. 우노 쉴드 D2 가운데 [V](5V)는 반드시 비워 두세요! (+5V 충돌 방지)' },
    { id: 'ud8', wireId: 'ud_09', title: '8단계 · 공통 GND 필수: 센서 레일 − → 쉴드 D2 [G]', desc: '수-암(M-F) 점퍼선(검정)으로 5V 2A 센서 레일 −(GND) 줄에서 쉴드 D2 맨 윗줄 [G]로 1가닥 연결합니다. 공통 GND가 없으면 D2 신호가 읽히지 않거나 100% LOW로 튈 수 있습니다.' },
    { id: 'ud9', wireId: 'ud_10', title: '9단계 · 4핀 4번(노랑, 3번 건너뜀) → 쉴드 D2 [S] + 설치 주의', desc: '3번 빈칸(NC)을 건너뛰고 4번 구멍(노랑선)에 수-암 점퍼선(노랑) 수핀을 꽂아 쉴드 D2 맨 아래 [S](INT0)에 연결합니다. PPD42NS는 은색 덮개가 위를 향하게 수직으로 세우고 파란 VR 트리머는 돌리지 마세요. 전원 인가 후 PM-G7 30초, PPD42NS 1~2분 예열 후 확인!' }
  ];

  function buildPresetUnoSdp810Pi() {
    var nodes = [
      { id: 'usp_pc',     kind: 'pc_laptop',        x: 35,  y: 120, rot: 0, flipX: false, label: '내 노트북 (PC · USB 시리얼)',              memo: 'USB-A ↔ 우노 USB-B (5V 전원 + 9600bps 시리얼 · 집에서는 라즈베리파이 4에 동일 연결)' },
      { id: 'usp_shield', kind: 'sensor_shield_v5', x: 380, y: 125, rot: 0, flipX: false, label: 'Arduino Uno R3 + Sensor Shield V5.0',       memo: '노트북 USB 5V 전원 · SEL 점퍼 유지 · IIC=A4/A5 공유 · COM 비움' },
      { id: 'usp_sdp',    kind: 'sdp810',           x: 685, y: 115, rot: 0, flipX: false, label: 'S9 SDP810-125Pa 차압 센서 (양압 측정)',      memo: 'I2C 0x25 · 2.7~5.5V · 밑면(핀 쪽 · 숫자 1 오른쪽) 좌→우: SDA(4)-GND(3)-VDD(2)-SCL(1) · 2.0mm 피치' }
    ];
    var wires = [
      { id: 'usp_01', from: { node: 'usp_shield', pin: 'IIC_GND' }, to: { node: 'usp_sdp', pin: 'GND' },     color: '#212529', style: 'curved', note: '암-암 점퍼선(검정) · 쉴드 IIC −(GND) → SDP810 3번(GND)' },
      { id: 'usp_02', from: { node: 'usp_shield', pin: 'IIC_5V' },  to: { node: 'usp_sdp', pin: 'VDD' },     color: '#e03131', style: 'curved', note: '암-암 점퍼선(빨강) · 쉴드 IIC +(5V) → SDP810 2번(VDD, 2.7~5.5V 직결)' },
      { id: 'usp_03', from: { node: 'usp_shield', pin: 'IIC_SDA' }, to: { node: 'usp_sdp', pin: 'SDA' },     color: '#2f9e44', style: 'curved', note: '암-암 점퍼선(초록) · 쉴드 IIC SDA(A4 공유) → SDP810 4번(SDA, I2C 0x25)' },
      { id: 'usp_04', from: { node: 'usp_shield', pin: 'IIC_SCL' }, to: { node: 'usp_sdp', pin: 'SCL' },     color: '#f08c00', style: 'curved', note: '암-암 점퍼선(노랑) · 쉴드 IIC SCL(A5 공유) → SDP810 1번(SCL, I2C 0x25)' },
      { id: 'usp_05', from: { node: 'usp_shield', pin: 'USB_SER' }, to: { node: 'usp_pc',  pin: 'USB_SER' }, color: '#0c8599', style: 'curved', note: 'USB A-B 케이블 1줄 · 하단 우노 USB-B ↔ 내 노트북 USB-A (5V 전원 + 9600bps 시리얼 통신)' }
    ];
    return { nodes: nodes, wires: wires };
  }

  var GUIDE_UNO_SDP810_PI = [
    { id: 'usp1', wireId: 'usp_01', title: '1단계 · 전원 분리 & 밑면 핀 배열 확인 (실물 사진 기준)', desc: '배선 전 모든 전원을 분리하세요. 초록 PCB의 SENSIRION 글자가 위, 1230319가 왼쪽, 숫자 1이 오른쪽에 보이도록 밑면 핀 쪽을 볼 때 좌→우 [4:SDA · 3:GND · 2:VDD · 1:SCL]입니다. 가운데 콘덴서 양쪽이 GND(3)와 VDD(2)입니다. Sensor Shield V5.0 IIC 헤더는 [SCL · SDA · −(GND) · +(5V)]로 순서가 다르므로 일자 4핀 케이블 직결 금지! (핀 피치 2.0mm라 2.54mm 점퍼선 간섭 주의)' },
    { id: 'usp2', wireId: 'usp_01', title: '2단계 · 쉴드 IIC −(GND) → SDP810 3번 (GND)', desc: '검정 암-암(F-F) 점퍼선으로 쉴드 IIC 헤더의 −(GND) 핀을 SDP810 밑면 사진 기준 왼쪽에서 2번째(가운데 콘덴서 왼쪽)인 3번(GND) 핀에 연결합니다.' },
    { id: 'usp3', wireId: 'usp_02', title: '3단계 · 쉴드 IIC +(5V) → SDP810 2번 (VDD)', desc: '빨강 암-암(F-F) 점퍼선으로 쉴드 IIC 헤더의 +(5V) 핀을 SDP810 밑면 사진 기준 오른쪽에서 2번째(가운데 콘덴서 오른쪽)인 2번(VDD) 핀에 연결합니다. (2.7~5.5V 지원 · 약 5mA, SEL 점퍼 유지, 파란 EXT_5V 비움)' },
    { id: 'usp4', wireId: 'usp_03', title: '4단계 · 쉴드 IIC SDA → SDP810 4번 (SDA)', desc: '초록 암-암(F-F) 점퍼선으로 쉴드 IIC 헤더의 SDA 핀을 SDP810 밑면 사진 기준 왼쪽 끝(1230319 옆)인 4번(SDA) 핀에 연결합니다. A4[S]와 내부 공유되므로 A4[S]는 비워 둡니다.' },
    { id: 'usp5', wireId: 'usp_04', title: '5단계 · 쉴드 IIC SCL → SDP810 1번 (SCL) · I2C 0x25', desc: '노랑 암-암(F-F) 점퍼선으로 쉴드 IIC 헤더의 SCL 핀을 SDP810 밑면 사진 기준 오른쪽 끝(숫자 1 바로 아래, 금색 사각 패드 왼쪽)인 1번(SCL) 핀에 연결합니다. A5[S]와 내부 공유되므로 A5[S]는 비워 둡니다. (장거리 30cm+ 끊김 시 4.7k~10kΩ 풀업 참고)' },
    { id: 'usp6', wireId: 'usp_05', title: '6단계 · 우노 USB-B ↔ 내 노트북 USB-A (시리얼 확인)', desc: 'USB A-B 케이블 1줄로 하단 우노의 USB-B와 내 노트북 USB-A를 연결합니다. Arduino IDE에서 Sdp810UnoTest.ino를 업로드한 뒤, 상단 [🔌 아두이노 연결] → [📟 시리얼](✨ 쉽게 보기 · 차압 센서)에서 실시간 Pa 값과 영점(ZERO)을 바로 확인하세요! (쉴드 COM 단자는 비움 · 집에서는 같은 USB 케이블을 라즈베리파이 4 USB-A에 그대로 꽂아 사용)' }
  ];

  CP.CIRCUIT_PRESETS = [
    { id: 'default_starter',            label: '기본 스타터 회로 (내 기존)',                     build: CP.createDefaultCircuit,   guideSteps: CP.GUIDE_STEPS },
    { id: 'uno_p12pro_test',            label: '빈 작업판 · Uno+Shield V5.0 ↔ P12 Pro 팬 구동',  build: buildPresetUnoP12Pro,      guideSteps: GUIDE_UNO_P12PRO },
    { id: 'uno_fan_board_12v',          label: '12V 팬보드(만능기판 #2) ↔ Uno+Shield V5.0',      build: buildPresetUnoFanBoard12V, guideSteps: GUIDE_UNO_FAN_BOARD_12V },
    { id: 'uno_dust_sensors',           label: '미세먼지 2종 (PM-G7 + PPD42NS · 5V레일 분리) ↔ Uno+Shield V5.0', build: buildPresetUnoDustSensors, guideSteps: GUIDE_UNO_DUST_SENSORS },
    { id: 'uno_sdp810_pi',              label: '차압 센서 (SDP810-125Pa) ↔ Uno+Shield V5.0 ↔ 내 노트북 (USB)', build: buildPresetUnoSdp810Pi, guideSteps: GUIDE_UNO_SDP810_PI },
    { id: 'empty_circuit',              label: '빈 회로판 (모두 비우고 직접 배선)',               build: function () { return { nodes: [], wires: [] }; }, guideSteps: [] },
    { id: 'colleague_v46_full',         label: '동료 v5.3 전체 통합 배선도',                      build: buildPresetV46Full,        guideSteps: V46_GUIDE_FULL },
    { id: 'colleague_v46_power12v',     label: 'v5.3 ①②③ 12V 키트·팬보드·NTC미니BB',              build: buildPresetPower12V,       guideSteps: V46_GUIDE_POWER },
    { id: 'colleague_v46_servo_sensor', label: 'v5.3 ④⑤ 서보보드·센서레일·PM-G7/PPD분리·황색등',   build: buildPresetServoSensor,    guideSteps: V46_GUIDE_SERVO_SENSOR },
    { id: 'colleague_v46_pi_mega',      label: 'v5.3 ⑥ 파이4·메가·AHT20·RC522·RGB·비상버튼',      build: buildPresetPiMega,         guideSteps: V46_GUIDE_PI_MEGA }
  ];

  CP.getCircuitPreset = function (id) {
    for (var i = 0; i < CP.CIRCUIT_PRESETS.length; i++) {
      if (CP.CIRCUIT_PRESETS[i].id === id) return CP.CIRCUIT_PRESETS[i];
    }
    return CP.CIRCUIT_PRESETS[0];
  };

  CP.getGuideSteps = function (presetId) {
    var pr = CP.getCircuitPreset(presetId);
    return (pr && Array.isArray(pr.guideSteps)) ? pr.guideSteps : CP.GUIDE_STEPS;
  };
})(window);
