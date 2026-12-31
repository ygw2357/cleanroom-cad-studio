/* 클린룸 하드웨어 CAD 스튜디오 — 기본 템플릿 및 레거시 JSON 변환기 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var C = CRStudio.createItemFromCatalog;

  /* 치수·좌표는 모두 js/cleanroom_params.js 의 청정 구역 기준값에서 계산합니다. */
  function layout() { return CRStudio.CleanroomDesign.derive(); }

  function n2(v) { return CRStudio.round(v, 3); }

  function mid(a, b) { return n2((a + b) / 2); }

  function flow(x, y, z, dx, dy, dz, len, color) {
    return { p: [n2(x), n2(y), n2(z)], d: [dx, dy, dz], len: n2(len), color: color };
  }

  function cleanFlows(L) {
    var out = [];
    [0.25, 0.5, 0.75].forEach(function (fx) {
      [-0.3, 0, 0.3].forEach(function (fz) {
        out.push(flow(L.W * fx, L.cleanTop - 0.6, L.D * fz, 0, -1, 0, L.H - 2, '#22d3ee'));
      });
    });
    [L.fanX1, L.fanX2].forEach(function (x) {
      out.push(flow(x, L.plateBot - 0.3, 0, 0, -1, 0, L.distH - 0.8, '#22d3ee'));
    });
    [-0.3, 0.25].forEach(function (fz) {
      out.push(flow(L.W * 0.8, L.ductLowY, L.D * fz, -1, 0, 0, L.W * 0.6, '#60a5fa'));
    });
    return out;
  }

  function filletPath(pts, r) {
    var out = [pts[0].map(n2)];
    for (var i = 1; i < pts.length - 1; i++) {
      var p = pts[i], a = pts[i - 1], b = pts[i + 1];
      var la = Math.hypot(a[0] - p[0], a[1] - p[1], a[2] - p[2]);
      var lb = Math.hypot(b[0] - p[0], b[1] - p[1], b[2] - p[2]);
      var ra = Math.min(r, la * 0.48), rb = Math.min(r, lb * 0.48);
      var s = [0, 1, 2].map(function (k) { return p[k] + (a[k] - p[k]) * ra / la; });
      var e = [0, 1, 2].map(function (k) { return p[k] + (b[k] - p[k]) * rb / lb; });
      for (var j = 0; j <= 6; j++) {
        var u = j / 6;
        out.push([0, 1, 2].map(function (k) {
          return n2((1 - u) * (1 - u) * s[k] + 2 * u * (1 - u) * p[k] + u * u * e[k]);
        }));
      }
    }
    out.push(pts[pts.length - 1].map(n2));
    return out;
  }

  function sdpBackCutout(L, panelX, panelY) {
    return {
      id: 'c_sdp_port',
      shape: 'circle',
      u: n2(19.0 - panelX),
      v: n2(L.senseY - panelY),
      diameter: 0.5,
      label: 'SDP810 차압 호스 구멍 (바닥 위 10cm)'
    };
  }

  function pushColleagueCleanSensors(items, L, p) {
    var white = 'formax_white_5t';
    /* S1 AHT20+BMP280 (B 뒷벽 팔/받침판) */
    items.push(C('wall', {
      id: p + 's1_arm', name: 'S1 뒷벽 팔',
      x: 16.3, y: n2(L.floorTop + 9.0), z: n2(L.zB + 0.85), sx: 0.5, sy: 4.0, sz: 1.7,
      material: white, color: '#dce4ee',
      memo: 'S1/S2 온습도 센서를 뒷벽에서 2~3cm 띄우는 짧은 팔'
    }));
    items.push(C('wall', {
      id: p + 's1_plate', name: 'S1 받침판',
      x: 16.3, y: n2(L.floorTop + 8.0), z: n2(L.zB + 1.95), sx: 4.0, sy: 7.6, sz: 0.5,
      material: white, color: '#e6ebf2',
      memo: 'S1·S2 장착판 (벽 온도 간섭 방지)'
    }));
    items.push(C('aht20_bmp280', {
      id: p + 'aht', name: 'S1 AHT20+BMP280 (온습도·기압 메인)',
      x: 15.4, y: n2(L.floorTop + 10.0), z: n2(L.zB + 2.42), sx: 2.0, sy: 0.45, sz: 1.6,
      rx: 90, ry: 0, rz: 0, rotOrder: 'XYZ',
      pin: 'Pi I2C 3.3V',
      memo: 'B 바닥 위 10cm · 받침판 전면 밀착 · AHT20 창/BMP280 포트(+Z) 청정구역 정면 (3.3V 전용)'
    }));

    /* S2 DHT11 (S1 옆 예비) */
    items.push(C('dht11', {
      id: p + 'dht_b', name: 'S2 DHT11 (청정 예비 온습도)',
      x: 17.4, y: n2(L.floorTop + 10.0), z: n2(L.zB + 2.60), sx: 3.2, sy: 1.4, sz: 0.8,
      rx: 0, ry: 0, rz: -90, rotOrder: 'XYZ',
      pin: 'D23',
      memo: 'B 바닥 위 10cm · S1 바로 옆 세로 장착 · 청색 통기창(+Z) 청정구역 정면'
    }));

    /* S6 MQ-135 (B 바닥 리턴 플랩 3 옆) */
    items.push(C('mq135', {
      id: p + 'mq_in', name: 'S6 MQ-135 (청정 유해가스)',
      x: 5.2, y: n2(L.floorTop + 1.18), z: -3.5, sx: 2.0, sy: 2.36, sz: 3.2,
      rx: 0, ry: 90, rz: 0, rotOrder: 'XYZ',
      pin: 'A4',
      memo: 'B 바닥 · 리턴 플랩 3 옆 · 원형 금속망(+Y) 하강 층류 상향 (실리콘 금지)'
    }));

    /* S7 PM-G7 (B 중앙 높이 11cm + 받침/가림판/기둥) */
    items.push(C('wall', {
      id: p + 'pmg7_stand', name: 'S7 PM-G7 받침 기둥',
      x: 12.0, y: n2(L.floorTop + 5.2), z: 1.0, sx: 0.5, sy: 10.4, sz: 0.5,
      material: white, color: '#dce4ee',
      memo: 'B 중앙 PM-G7 높이 11cm 지지 기둥'
    }));
    items.push(C('floor_panel', {
      id: p + 'pmg7_cover', name: 'S7 PM-G7 상단 가림판',
      x: 12.0, y: n2(L.floorTop + 13.35), z: 1.0, sx: 5.0, sy: 0.5, sz: 4.0,
      material: white, color: '#e6ebf2',
      memo: '하강 기류 직격 방지용 작은 가림판'
    }));
    items.push(C('wall', {
      id: p + 'pmg7_post1', name: 'S7 가림판 기둥 #1',
      x: 9.4, y: n2(L.floorTop + 12.0), z: 1.0, sx: 0.3, sy: 3.2, sz: 0.3,
      material: white, color: '#dce4ee'
    }));
    items.push(C('wall', {
      id: p + 'pmg7_post2', name: 'S7 가림판 기둥 #2',
      x: 14.6, y: n2(L.floorTop + 12.0), z: 1.0, sx: 0.3, sy: 3.2, sz: 0.3,
      material: white, color: '#dce4ee'
    }));
    items.push(C('pm_g7', {
      id: p + 'pmg7', name: 'S7 PM-G7 (청정 미세먼지 메인)',
      x: 12.0, y: n2(L.floorTop + 11.0), z: 1.0, sx: 4.7, sy: 1.2, sz: 3.6,
      rx: 0, ry: 180, rz: 0, rotOrder: 'XYZ',
      pin: 'D17',
      memo: 'B 중앙 바닥 위 11cm · 상단 가림판 · 흡기/배기구 및 P3 점퍼핀(+Z) 전방 개방'
    }));

    /* S9 SDP810 (B 뒷벽 외부 호스 구멍 바로 아래 · 노즐 +Y 상향) */
    items.push(C('sdp810', {
      id: p + 'sdp', name: 'S9 SDP810 (차압 센서)',
      x: 18.5, y: n2(L.floorTop + 7.85), z: n2(L.outB - 0.9), sx: 2.8, sy: 2.4, sz: 1.8,
      rx: 0, ry: 180, rz: 0, rotOrder: 'XYZ',
      pin: 'I2C D20/21',
      memo: 'B 뒷벽 밖 호스 구멍 바로 아래 · SENSIRION 전면(-Z) · 바브 노즐(+Y) 상향 · 목표 양압 +10~15Pa'
    }));
    items.push({
      id: p + 'sdp_tube_in', kind: 'pipe_path', name: 'S9 SDP810 내측 차압 호스 (청정 B)',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.5, sy: 0.5, sz: 0.5, rx: 0, ry: 0, rz: 0,
      diameter: 0.5, smooth: true, color: '#7fd0ee', opacity: 0.65, pin: '고압측(+)',
      matesWith: [p + 'sdp'],
      memo: 'B 뒷벽 바닥 위 10cm 구멍을 통과해 청정 구역 내부 압력 측정',
      points: [
        [19.0, n2(L.floorTop + 8.85), n2(L.outB - 0.9)],
        [19.0, L.senseY, n2(L.outB - 0.9)],
        [19.0, L.senseY, n2(L.zB + 0.4)]
      ],
      visible: true, locked: false
    });
    items.push({
      id: p + 'sdp_tube_out', kind: 'pipe_path', name: 'S9 SDP810 외측 기준 호스 (대기)',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.5, sy: 0.5, sz: 0.5, rx: 0, ry: 0, rz: 0,
      diameter: 0.5, smooth: true, color: '#7fd0ee', opacity: 0.65, pin: '저압측(−)',
      matesWith: [p + 'sdp'],
      memo: '외부 대기 기준 압력 개방 호스',
      points: [
        [18.0, n2(L.floorTop + 8.85), n2(L.outB - 0.9)],
        [18.0, L.senseY, n2(L.outB - 0.9)],
        [18.0, L.senseY, n2(L.outB - 2.6)]
      ],
      visible: true, locked: false
    });
  }

  var WALL_TIERS = {
    L: { tag: '[L 하단]', color: '#dfe6f0' },
    M: { tag: '[M 중단]', color: '#a3b8d0' },
    T: { tag: '[T 상단]', color: '#ebf0f6' }
  };

  function tierWall(tier, y0, y1, o) {
    var y = mid(y0, y1);
    return C('wall', Object.assign({}, o, {
      y: y, sy: n2(y1 - y0),
      material: 'formax_white_5t', color: WALL_TIERS[tier].color,
      cutouts: o.cutouts ? o.cutouts(y) : [],
      memo: WALL_TIERS[tier].tag + ' ' + o.memo
    }));
  }

  function pushHepaLedge(items, L, prefix) {
    var lip = L.spec.hepaLip;
    var sideD = n2(L.D - lip * 2);
    [
      ['front', '앞', L.W / 2, n2(L.zF - lip / 2), L.W, lip],
      ['back', '뒤', L.W / 2, n2(L.zB + lip / 2), L.W, lip],
      ['left', '왼쪽', lip / 2, 0, lip, sideD],
      ['right', '오른쪽', n2(L.W - lip / 2), 0, lip, sideD]
    ].forEach(function (b) {
      items.push(C('floor_panel', {
        id: prefix + 'hepa_ledge_' + b[0], name: 'HEPA 받침 틀 ' + b[1],
        x: b[2], y: mid(L.cleanTop, L.deckTop), z: b[3], sx: b[4], sy: L.t, sz: b[5],
        material: 'formax_white_5t', color: '#8fa6c0',
        memo: 'B구역 안벽 둘레 폭 ' + lip * 10 + 'mm 띠 · 위에 하부 폼 패킹과 HEPA를 얹음 · 모서리 이음매는 글루건으로 막음 (실리콘 금지)'
      }));
    });
  }

  function pushCoreFilterStack(items, L, ids) {
    var s = L.spec;
    var p = ids.prefix || '';
    items.push(C('floor_panel', {
      id: ids.floorLedge, name: '바닥판 받침 틀',
      x: L.W / 2, y: L.floorBot - L.t / 2, z: 0, sx: L.W, sy: L.t, sz: L.D,
      material: 'formax_white_5t', color: '#c3ccd8',
      cutouts: [{ id: 'c_ledge', shape: 'rect', u: 0, v: 0, w: L.hepaOpenW, h: L.hepaOpenD, label: '리턴 개구부' }],
      memo: 'B 바닥판을 얹는 폭 10mm 턱 · 앞판 B를 떼면 바닥판 점검 가능'
    }));
    items.push(C('floor_panel', {
      id: ids.floor, name: 'B구역 바닥판 (리턴 플랩 3개 타공)',
      x: L.W / 2, y: mid(L.floorBot, L.floorTop), z: 0, sx: L.W, sy: s.perfT, sz: L.D,
      material: 'formax_white_5t', color: '#dfe6f0',
      cutouts: [
        { id: 'c_flap_1', shape: 'rect', u: n2(4.5 - L.W / 2), v: -6.5, w: 6, h: 5, label: '리턴 플랩 1' },
        { id: 'c_flap_2', shape: 'rect', u: n2(15.0 - L.W / 2), v: -6.5, w: 6, h: 5, label: '리턴 플랩 2' },
        { id: 'c_flap_3', shape: 'rect', u: n2(10.5 - L.W / 2), v: 3.5, w: 6, h: 5, label: '리턴 플랩 3' }
      ],
      memo: '동료 v5.3 리턴 플랩 3개 개구부 (6×5cm) · floor_panel v = panelZ - worldZ'
    }));
    /* 리턴 플랩 ×3 + 하부 SG90 서보 ×3 (D27/D38/D39) */
    [
      { idx: 1, name: '리턴 플랩 1 (닫힘)', fx: 4.5, fy: n2(L.floorBot - 0.7), fz: 6.5, rz: 0, sx: 5.3, sz: 1.71, pin: 'D27' },
      { idx: 2, name: '리턴 플랩 2 (반 열림 45°)', fx: 15.09, fy: n2(L.floorBot - 0.49), fz: 6.5, rz: -45, sx: 15.8, sz: 1.71, pin: 'D38' },
      { idx: 3, name: '리턴 플랩 3 (열림 70°)', fx: 10.7, fy: n2(L.floorBot - 0.42), fz: -3.5, rz: -70, sx: 11.3, sz: -8.29, pin: 'D39' }
    ].forEach(function (fl) {
      items.push(C('floor_panel', {
        id: p + 'flap_' + fl.idx, name: fl.name,
        x: fl.fx, y: fl.fy, z: fl.fz, sx: 5.8, sy: 0.5, sz: 4.8,
        rz: fl.rz, rotOrder: 'XYZ',
        material: 'formax_white_5t', color: '#e8891c', opacity: 0.9,
        memo: '동료 v5.3 리턴 플랩 · 서보 ' + fl.pin + ' 연동으로 차압(+10~15Pa) 조절'
      }));
      items.push(C('servo_sg90', {
        id: p + 'srv_flap_' + fl.idx, name: '리턴 플랩 ' + fl.idx + ' 서보 (SG90)',
        x: fl.sx, y: n2(L.floorBot - 0.7), z: fl.sz, sx: 2.3, sy: 2.9, sz: 1.2,
        rx: -90, ry: 0, rz: -180, rotOrder: 'XYZ',
        pin: fl.pin, memo: 'B 바닥 밑 리턴 플랩 ' + fl.idx + ' 구동 서보'
      }));
    });
    items.push(C('gasket_frame', {
      id: ids.gasketLow, name: 'HEPA 하부 폼 패킹',
      x: L.W / 2, y: mid(L.deckTop, L.hepaBot), z: 0, sx: L.hepaW, sy: s.gasketT, sz: L.hepaD,
      frameBar: 0.9, memo: '필터 둘레 우회 누설 방지 · 비실리콘 폼 사용 (MQ-135 보호)'
    }));
    items.push(C('hepa_filter', {
      id: ids.hepa, name: 'HEPA H11 필터',
      x: L.W / 2, y: mid(L.hepaBot, L.hepaTop), z: 0, sx: L.hepaW, sy: s.hepaT, sz: L.hepaD,
      memo: 'ISO Class 8 이하 청정 유지용 메인 필터 · 300×400×10mm 원판을 재단 · 실물 두께 확인 후 확정'
    }));
    items.push(C('gasket_frame', {
      id: ids.gasketTop, name: 'HEPA 상부 누름 패킹',
      x: L.W / 2, y: mid(L.hepaTop, L.hepaPackTop), z: 0, sx: L.hepaW, sy: s.gasketT, sz: L.hepaD,
      frameBar: 0.9, memo: '필터 누름 틀 · 앞쪽 HEPA 점검판을 떼면 필터 교체 가능'
    }));
    items.push(C('floor_panel', {
      id: ids.fanLedge, name: '팬 판 받침 틀',
      x: L.W / 2, y: L.plateBot - L.t / 2, z: 0, sx: L.W, sy: L.t, sz: L.D,
      material: 'formax_white_5t', color: '#c3ccd8',
      cutouts: [{ id: 'c_fan_ledge', shape: 'rect', u: 0, v: 0, w: L.W - 0.8, h: L.hepaOpenD, label: '송풍 개구부' }],
      memo: '팬 판을 얹는 턱 · 팬 판과의 사이에 폼 패킹'
    }));
    items.push(C('floor_panel', {
      id: ids.fanPlate, name: 'FFU 팬 판 (12×12×2 타공)',
      x: L.W / 2, y: mid(L.plateBot, L.plateTop), z: 0, sx: L.hepaW, sy: L.t, sz: L.hepaD,
      material: 'formax_white_5t', color: '#dfe6f0',
      cutouts: [
        { id: 'c_ffu_1', shape: 'circle', u: -s.fan.w / 2, v: 0, diameter: s.fan.bore, label: '120mm FFU 팬홀 #1' },
        { id: 'c_ffu_2', shape: 'circle', u: s.fan.w / 2, v: 0, diameter: s.fan.bore, label: '120mm FFU 팬홀 #2' }
      ],
      memo: '상류 챔버 ↔ 분배 공간 경계 · 나사 구멍은 실물 팬에 맞춰 뚫음'
    }));
  }

  function buildModularCleanroom() {
    var L = layout();
    var s = L.spec;
    var t = L.t;
    var W = L.W, D = L.D;
    var items = [];
    var white = 'formax_white_5t';
    var backCenterY = mid(L.baseTop, L.roofBot);
    var backH = n2(L.roofBot - L.baseTop);
    var rightX = n2(L.dR + t / 2);
    var doorOpenW = n2(s.doorW - s.doorLap * 2);
    var doorOpenH = n2(s.doorH - s.doorLap * 2);

    /* --- 1. 구조 · 벽체 (동료 v5.3 전폭 A 상류 챔버 구조 통일) --- */
    items.push(C('floor_panel', {
      id: 'w_floor_base', name: '하부 베이스 바닥판',
      x: L.outX, y: t / 2, z: L.shellZ, sx: L.outW, sy: t, sz: L.shellD,
      material: 'formax_dark_5t', color: '#3b4452', memo: '전체 하부 기밀 바닥판'
    }));
    items.push(C('floor_panel', {
      id: 'w_floor_d', name: 'D구역 에어샤워 바닥판',
      x: L.dX, y: L.floorTop - t / 2, z: 0, sx: s.airshowerW, sy: t, sz: D,
      material: white, color: '#dfe6f0',
      memo: '에어샤워실 바닥 (B구역 바닥판 윗면과 같은 높이 Y=8.0)'
    }));
    pushHepaLedge(items, L, 'w_');
    items.push(C('floor_panel', {
      id: 'w_ceiling_d', name: 'L7 D구역 에어샤워 천장판',
      x: L.dX, y: mid(L.cleanTop, L.deckTop), z: 0, sx: s.airshowerW, sy: t, sz: D,
      material: white, color: '#e6ebf2',
      memo: '[L 하단] 에어샤워실 천장 (구멍 없음) · 위쪽 중단 오른쪽(x 24.5~38.5)은 막힌 빈 공간'
    }));
    items.push(C('floor_panel', {
      id: 'w_a_right_floor', name: 'A 상류 챔버 우측 바닥판',
      x: L.dX, y: mid(L.plateBot, L.plateTop), z: 0, sx: s.airshowerW, sy: t, sz: D,
      material: white, color: '#dfe6f0',
      memo: 'FFU 팬 판(Y=35.0~35.5)과 수평을 이루는 전폭 A 상류 챔버 우측 바닥'
    }));
    items.push(C('floor_panel', {
      id: 'w_roof', name: '상단 천장판',
      x: L.outX, y: mid(L.roofBot, L.roofTop), z: L.shellZ, sx: L.outW, sy: t, sz: L.shellD,
      material: white, color: '#e6ebf2',
      cutouts: [
        { id: 'c_intake', shape: 'rect', u: n2(L.dX - L.outX), v: L.shellZ, w: s.intake, h: s.intake, label: '외기 흡입구' }
      ],
      memo: '외기 필터 카세트 12×12cm 장착 천장'
    }));

    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_back_l', name: 'L2 뒷벽 하단', x: L.outX, z: L.backZ, sx: L.outW, sz: t,
      cutouts: function (y) {
        return [
          { id: 'c_cable_back', shape: 'circle', u: n2(12.0 - L.outX), v: n2(22.0 - y), diameter: 1.6, label: '카메라/센서 그로밋' },
          { id: 'c_as_fan', shape: 'circle', u: n2(L.dX - L.outX), v: n2(L.showerY - y), diameter: s.fan.bore, label: '에어샤워 P12 Pro 측면 송풍구' },
          sdpBackCutout(L, L.outX, y)
        ];
      },
      memo: 'B 청정 구역 + D 에어샤워 + C 리턴 뒷벽 · 선 구멍 P-D, P-C는 배선할 때 실물에 맞춰 뚫음'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_left_l', name: 'L3 왼벽 하단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_duct_low', shape: 'rect', u: -L.ductZ, v: n2(L.ductLowY - y), w: s.ductW, h: s.ductD, label: '리턴 통로 하' }
        ];
      },
      memo: 'C 하부 리턴 → 재순환 납작 통로 연결 벽'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_right_l', name: 'L4 오른벽 하단 (에어샤워 외문)', x: rightX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_out_door', shape: 'rect', u: 0, v: n2(L.doorY - y), w: doorOpenW, h: doorOpenH, label: '외부 출입문' },
          { id: 'c_exhaust_1', shape: 'rect', u: 7.4, v: n2(L.floorTop + 4.4 - y), w: 4.0, h: 8.0, label: '에어샤워 배기 그릴 뒤' },
          { id: 'c_exhaust_2', shape: 'rect', u: -7.7, v: n2(L.floorTop + 2.4 - y), w: 3.4, h: 4.0, label: '에어샤워 배기 그릴 앞' }
        ];
      },
      memo: '에어샤워실 외부 출입문 개구부 · 문 양옆 배기 그릴로 분사 공기 배출'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_partition_bd', name: 'L5 B↔D 내부 칸막이 (에어샤워 내문)', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_in_door', shape: 'rect', u: 0, v: n2(L.doorY - y), w: doorOpenW, h: doorOpenH, label: '내부 출입문' }
        ];
      },
      memo: '청정 구역과 에어샤워실 분리 칸막이 · 위 끝은 M5와 맞닿음'
    }));

    items.push(tierWall('M', L.seamDeck, L.seamPlate, {
      id: 'w_back_m', name: 'M2 뒷벽 중단', x: L.outX, z: L.backZ, sx: L.outW, sz: t,
      memo: 'HEPA·분배 공간 뒷벽 · 선 구멍 P-M(팬 판 위)은 배선할 때 실물에 맞춰 뚫음'
    }));
    items.push(tierWall('M', L.seamDeck, L.seamPlate, {
      id: 'w_left_m', name: 'M3 왼벽 중단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      memo: 'HEPA·분배 공간 왼벽 (구멍 없음) · 바깥쪽에 재순환 통로가 밀착'
    }));
    items.push(tierWall('M', L.seamDeck, L.seamPlate, {
      id: 'w_right_m', name: 'M4 오른벽 중단', x: rightX, z: 0, sx: D, sz: t, ry: 90,
      memo: '중단 오른쪽 막힌 빈 공간 바깥벽 (구멍 없음)'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'w_partition_ffu', name: 'M5 분배 공간 칸막이', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      memo: '팬 가압 쪽(분배 공간)과 오른쪽 x 24.5~38.5 막힌 빈 공간을 나누는 기밀 칸막이'
    }));

    items.push(tierWall('T', L.seamPlate, L.roofBot, {
      id: 'w_back_t', name: 'T2 뒷벽 상단', x: L.outX, z: L.backZ, sx: L.outW, sz: t,
      memo: 'A 상류 챔버 뒷벽 · 선 구멍 P-A(가습실 뒤)는 배선할 때 실물에 맞춰 뚫음'
    }));
    items.push(tierWall('T', L.seamPlate, L.roofBot, {
      id: 'w_left_t', name: 'T3 왼벽 상단 (덕트·가습 배관 타공)', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_duct_hi', shape: 'rect', u: -L.ductZ, v: n2(L.ductHighY - y), w: s.ductW, h: 2.8, label: '리턴 통로 상' },
          { id: 'c_humid_feed', shape: 'circle', u: 4.5, v: n2(51.0 - y), diameter: 1.2, label: '가습 급수관' },
          { id: 'c_humid_over', shape: 'circle', u: -5.8, v: n2(48.0 - y), diameter: 1.0, label: '가습 넘침 호스' }
        ];
      },
      memo: '재순환 통로 상부 연결 및 급수·넘침 배관 벽'
    }));
    items.push(tierWall('T', L.seamPlate, L.roofBot, {
      id: 'w_right_t', name: 'T4 오른벽 상단 (제습·재가열 타공)', x: rightX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_kit_dry', shape: 'rect', u: 0, v: n2(L.kitDryY - y), w: s.peltier.openW, h: s.peltier.openH, label: '제습 키트 JK-A-CH1 관통' },
          { id: 'c_kit_heat', shape: 'rect', u: 0, v: n2(L.kitHeatY - y), w: s.peltier.openW, h: s.peltier.openH, label: '재가열 키트 JK-A-CH1 관통' }
        ];
      },
      memo: '동료 v5.3 우측 벽 제습(Y=60)·재가열(Y=45) 펠티어 장착 벽'
    }));

    pushCoreFilterStack(items, L, {
      prefix: 'w_',
      floorLedge: 'w_floor_ledge', floor: 'w_access_floor', gasketLow: 'gasket_mid', hepa: 'hepa_main',
      gasketTop: 'gasket_top', fanLedge: 'w_fan_ledge', fanPlate: 'w_ffu_deck'
    });

    function frontPanel(id, name, x0, x1, y0, y1, color, memo, cutouts) {
      items.push(C('acrylic_wall', {
        id: id, name: name,
        x: mid(x0, x1), y: mid(y0, y1), z: L.frontZ, sx: n2(x1 - x0), sy: n2(y1 - y0), sz: L.ta,
        material: 'acrylic_3t', color: color, opacity: 0.18, memo: memo, cutouts: cutouts || []
      }));
    }
    frontPanel('w_front_c', '앞판 C 하부 리턴 (아크릴 3T)', L.outL, L.outR, 0, L.seamFloor, '#9fd8ff', '하부 챔버 전면 기밀판');
    frontPanel('w_front_b', '앞판 B 청정 구역 (아크릴 3T)', L.outL, L.partX, L.seamFloor, L.seamDeck, '#a5d8ff', '청정 구역 전면 관찰용 아크릴 (내부 센서 편집 시 눈 아이콘으로 숨김 가능)');
    frontPanel('w_front_d', '앞판 D 에어샤워 (아크릴 3T)', L.partX, L.outR, L.seamFloor, L.seamDeck, '#ffd8a8', '에어샤워실 전면 관찰용 아크릴');
    frontPanel('w_front_hepa', '앞판 HEPA 점검판 (아크릴 3T)', L.outL, L.outR, L.seamDeck, L.seamPlate, '#9fd8ff', '전폭 HEPA·분배 공간 점검판 · 떼어 내고 필터 교체');
    frontPanel('w_front_a', '앞판 A 상류 챔버 (아크릴 3T)', L.outL, L.outR, L.seamPlate, L.roofTop, '#9fd8ff', '전폭 상류 챔버 투명 아크릴 (가습실·제습·재가열·프리필터 관찰)');

    items.push(C('hinge_door', {
      id: 'door_outer', name: '에어샤워 바깥문 (경첩)',
      x: n2(L.outR + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90,
      openAngle: 25, color: '#e8891c', opacity: 0.65,
      memo: '외부 출입문 · 서보 SF006C D29 연동 · 문틀과 사방 3mm 겹침'
    }));
    items.push(C('hinge_door', {
      id: 'door_inner', name: '에어샤워 안쪽문 (경첩)',
      x: n2(L.dL + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90,
      openAngle: 15, color: '#f59f00', opacity: 0.65,
      memo: '청정실 연결문 · 서보 SF006C D28 연동 (이중문 인터록) · 문틀과 사방 3mm 겹침'
    }));

    /* 재순환 통로 */
    var ductH = backH;
    items.push(C('wall', {
      id: 'duct_outer', name: '재순환 통로 바깥판',
      x: L.ductOutX, y: backCenterY, z: L.ductZ, sx: n2(s.ductW + t * 2), sy: ductH, sz: t, ry: 90,
      material: white, color: '#cfe3f7', opacity: 0.55,
      memo: '하부 C리턴 → 상류 프리필터 위 · 안쪽 단면 ' + s.ductW + '×' + s.ductD + 'cm'
    }));
    [
      ['duct_back', '재순환 통로 뒤 옆판', n2(L.ductZ - s.ductW / 2 - t / 2)],
      ['duct_front', '재순환 통로 앞 옆판', n2(L.ductZ + s.ductW / 2 + t / 2)]
    ].forEach(function (d) {
      items.push(C('wall', {
        id: d[0], name: d[1], x: L.ductX, y: backCenterY, z: d[2], sx: s.ductD, sy: ductH, sz: t,
        material: white, color: '#cfe3f7', opacity: 0.75, memo: '왼벽에 폼 패킹으로 밀착'
      }));
    });
    [
      ['duct_bottom', '재순환 통로 아래 막음판', n2(L.baseTop + t / 2)],
      ['duct_top', '재순환 통로 위 막음판', n2(L.roofBot - t / 2)]
    ].forEach(function (d) {
      items.push(C('floor_panel', {
        id: d[0], name: d[1], x: L.ductX, y: d[2], z: L.ductZ, sx: s.ductD, sy: t, sz: s.ductW,
        material: white, color: '#cfe3f7', memo: '통로 끝 막음'
      }));
    });

    /* 구역 안내 (치수선·기류 표시 기준) */
    function zone(id, name, x0, x1, y0, y1, z0, z1, color, extra) {
      items.push(C('zone', Object.assign({
        id: id, name: name, x: mid(x0, x1), y: mid(y0, y1), z: mid(z0, z1),
        sx: n2(x1 - x0), sy: n2(y1 - y0), sz: n2(z1 - z0), color: color, opacity: 0.08, visible: false
      }, extra || {})));
    }
    var midZ = n2(L.zB + D * 0.33);
    zone('z_a', 'A 상류 챔버 구역', 0, L.dR, L.plateTop, L.roofBot, L.zB, L.zF, '#74c0fc', {
      memo: '전폭 상류 챔버 (프리필터 + 왼쪽 기화식 가습실 + 오른쪽 제습·재가열 키트)',
      flows: [
        flow(1.5, L.ductHighY, L.ductZ, 1, 0, 0, L.dR * 0.65, '#60a5fa'),
        flow(L.dX, L.roofTop + 5, 0, 0, -1, 0, 5.0, '#34d399'),
        flow(L.inX, L.prefilterY - 1.5, midZ, 0, -1, 0, 6, '#60a5fa'),
        flow(15.5, L.humidY, 0, 1, 0, 0, 6, '#38bdf8'),
        flow(L.dX - 2, L.kitHeatY, 0, -1, 0, 0, 10, '#f0907a'),
        flow(L.fanX2, L.fanTop + 5, 0, 0, -1, 0, 4.4, '#22d3ee'),
        flow(L.fanX1, L.fanTop + 5, 0, 0, -1, 0, 4.4, '#22d3ee')
      ]
    });
    zone('z_p', 'P 분배·HEPA 구역', 0, W, L.deckTop, L.plateBot, L.zB, L.zF, '#91a7ff', { memo: '팬 바람을 펴서 HEPA 전면에 고르게 누르는 공간' });
    zone('z_b', 'B 청정 구역', 0, W, L.floorTop, L.cleanTop, L.zB, L.zF, '#4dabf7', {
      memo: '순수 내부 유효 공간 ' + W * 10 + '×' + D * 10 + '×' + L.H * 10 + 'mm · ' + L.volumeL + 'L',
      flows: cleanFlows(L)
    });
    zone('z_c', 'C 하부 리턴 구역', 0, W, L.baseTop, L.floorBot, L.zB, L.zF, '#74c0fc', { memo: '리턴 플랩 아래 공기 회수 공간' });
    zone('z_d', 'D 에어샤워 구역', L.dL, L.dR, L.floorTop, L.cleanTop, L.zB, L.zF, '#ffd43b', {
      flows: [-4, 0, 4].reduce(function (acc, dy) {
        [-3, 3].forEach(function (dx) {
          acc.push(flow(L.dX + dx, L.showerY + dy, L.zB + 0.4, 0, 0, 1, D * 0.8, '#fbbf24'));
        });
        return acc;
      }, [])
    });
    var upLen = n2((L.ductHighY - L.ductLowY - 6) / 3);
    zone('z_r', 'R 재순환 통로 구역', n2(L.ductX - s.ductD / 2), L.outL, n2(L.baseTop + t), n2(L.roofBot - t), n2(L.ductZ - s.ductW / 2), n2(L.ductZ + s.ductW / 2), '#4dabf7', {
      outerT: t,
      flows: [0, 1, 2].map(function (i) {
        return flow(L.ductX, L.ductLowY + 2 + i * (upLen + 1), L.ductZ, 0, 1, 0, upLen, '#60a5fa');
      })
    });
    zone('z_out', '본체 외곽 기준', L.outL, L.outR, 0, L.roofTop, L.outB, L.outF, '#adb5bd', { opacity: 0.03, memo: '재순환 통로·팬 상자·제어부를 뺀 본체 바깥 치수' });

    /* --- 2. 공조 · 구동 (동료 v5.3 전폭 A 상류 챔버 배치 통일) --- */
    items.push(C('fan_120', {
      id: 'fan_ffu_1', name: 'FFU 주 송풍팬 #1 (12×12cm)',
      x: L.fanX1, y: L.fanY, z: 0, sx: s.fan.w, sy: s.fan.h, sz: s.fan.d,
      pin: 'D11 PWM', memo: '12×12cm 정압 팬 #1 (좌) · TACH D18 · 2개 밀착 배치'
    }));
    items.push(C('fan_120', {
      id: 'fan_ffu_2', name: 'FFU 주 송풍팬 #2 (12×12cm)',
      x: L.fanX2, y: L.fanY, z: 0, sx: s.fan.w, sy: s.fan.h, sz: s.fan.d,
      pin: 'D12 PWM', memo: '12×12cm 정압 팬 #2 (우) · TACH D19 · 2개 밀착 배치'
    }));
    items.push(C('fan_120', {
      id: 'fan_airshower', name: '에어샤워 측면 팬 (P12 Pro · 전신 분사)',
      x: L.dX, y: L.showerY, z: L.showerFanZ, sx: s.fan.w, sy: s.fan.h, sz: s.fan.d, rx: -90,
      pin: 'D12 PWM', memo: '에어샤워실 측면(뒷벽) 부착 P12 Pro — 필터를 거쳐 서 있는 사람 전신(상·중·하체)에 수평 분사 · TACH D2'
    }));
    items.push(C('hepa_filter', {
      id: 'hepa_airshower', name: '에어샤워 측면 HEPA 필터',
      x: L.dX, y: L.showerY, z: L.showerFilterZ, sx: 12, sy: s.shower.filterT, sz: 12, rx: -90,
      memo: '에어샤워 측면 P12 Pro 팬 앞 12×12cm 필터 (팬 → 필터 → 전신 수평 분사)'
    }));
    var boxHalf = s.shower.inner / 2 + t / 2;
    [
      ['as_plenum_top', '에어샤워 팬 상자 상판', n2(L.showerY + boxHalf)],
      ['as_plenum_bot', '에어샤워 팬 상자 하판', n2(L.showerY - boxHalf)]
    ].forEach(function (p) {
      items.push(C('floor_panel', {
        id: p[0], name: p[1], x: L.dX, y: p[2], z: L.showerBoxZ, sx: n2(s.shower.inner + t * 2), sy: t, sz: L.showerDepth,
        material: white, color: '#e6ebf2', opacity: 0.65, memo: '측면 에어샤워 P12 Pro + 필터 수납 상자'
      }));
    });
    [
      ['as_plenum_left', '에어샤워 팬 상자 좌측판', n2(L.dX - boxHalf)],
      ['as_plenum_right', '에어샤워 팬 상자 우측판', n2(L.dX + boxHalf)]
    ].forEach(function (p) {
      items.push(C('wall', {
        id: p[0], name: p[1], x: p[2], y: L.showerY, z: L.showerBoxZ, sx: L.showerDepth, sy: s.shower.inner, sz: t, ry: 90,
        material: white, color: '#e6ebf2', opacity: 0.65, memo: '측면 에어샤워 P12 Pro + 필터 수납 상자'
      }));
    });

    /* ① 외기 흡입구 필터 + 외기 문 + 서보 D26 */
    items.push(C('prefilter', {
      id: 'intake_filter', name: '외기 흡입 필터 카세트',
      x: L.dX, y: 71.5, z: 0, sx: 12, sy: 1.5, sz: 12,
      memo: '천장 외기 흡입구 1차 필터 카세트'
    }));
    items.push(C('wall', {
      id: 'door_intake', name: '외기 문 (바깥으로 열림)',
      x: n2(L.dX - 0.8), y: 75.5, z: 0, sx: 12, sy: 0.5, sz: 12, rz: 30, rotOrder: 'XYZ',
      material: white, color: '#f59f00', opacity: 0.85,
      memo: '외기 흡입구 덮개 문 · 서보 SG90 D26 연동'
    }));
    items.push(C('servo_sg90', {
      id: 'srv_intake', name: '외기 댐퍼 서보 (SG90)',
      x: L.dX, y: 73.1, z: -8.5, sx: 2.3, sy: 2.9, sz: 1.2, rx: 90, rotOrder: 'XYZ',
      pin: 'D26', memo: '외기 흡입구 개폐 서보'
    }));

    /* ③ 프리필터 서랍 (전폭 37cm) */
    items.push(C('prefilter', {
      id: 'prefilter_top', name: '상류 프리필터 서랍 (전폭)',
      x: L.inX, y: L.prefilterY, z: 0, sx: n2(L.dR - 1.0), sy: s.prefilterT, sz: n2(D - 1.0),
      memo: '동료 v5.3 전폭 1차 부직포 여과 서랍 · 리턴 공기와 외기가 모두 통과 · 앞으로 빼서 교체'
    }));
    items.push(C('wall', {
      id: 'prefilter_handle', name: '프리필터 서랍 손잡이',
      x: L.inX, y: L.prefilterY, z: n2(L.outF + 0.5), sx: 6.0, sy: 0.8, sz: 0.8,
      material: 'formax_dark_5t', color: '#2b303a',
      memo: '전면 프리필터 서랍 손잡이'
    }));

    /* ⑨ 기화식 가습실 (A 상류 챔버 왼쪽 X: 1.5~15.0, Y: 49~61) */
    items.push(C('wall', {
      id: 'humid_leg_back', name: '가습실 다리판 뒤',
      x: 8.0, y: 41.0, z: -8.7, sx: 14.0, sy: 11.0, sz: 1.0,
      material: white, color: '#e8d8b0', memo: '가습실 물받이 지지 다리 (뒤)'
    }));
    items.push(C('wall', {
      id: 'humid_leg_front', name: '가습실 다리판 앞',
      x: 8.0, y: 41.0, z: 8.7, sx: 14.0, sy: 11.0, sz: 1.0,
      material: white, color: '#e8d8b0', memo: '가습실 물받이 지지 다리 (앞)'
    }));
    items.push(C('floor_panel', {
      id: 'humid_drip_pan', name: '가습실 물받이 판',
      x: 8.1, y: n2(L.humidFloorY - 0.5), z: 0, sx: 15.8, sy: 1.0, sz: 19.6,
      material: white, color: '#8fd0ff', opacity: 0.85,
      memo: '가습실 밑 물받이 (S13 누수 감지선 배치)'
    }));
    /* 가습실 투명 인클로저 (우측 X=15.0 개방 → 가습실 문) */
    items.push(C('acrylic_wall', {
      id: 'humid_box_bot', name: '가습실 바닥판',
      x: 8.25, y: 49.0, z: 0, sx: 13.5, sy: 0.3, sz: 18.0,
      panelPlane: 'xz', material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.22
    }));
    items.push(C('acrylic_wall', {
      id: 'humid_box_top', name: '가습실 천장판',
      x: 8.25, y: 61.0, z: 0, sx: 13.5, sy: 0.3, sz: 18.0,
      panelPlane: 'xz', material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.22
    }));
    items.push(C('acrylic_wall', {
      id: 'humid_box_back', name: '가습실 뒷벽',
      x: 8.25, y: L.humidY, z: -9.0, sx: 13.5, sy: 12.0, sz: 0.3,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.16
    }));
    items.push(C('acrylic_wall', {
      id: 'humid_box_front', name: '가습실 앞벽',
      x: 8.25, y: L.humidY, z: 9.0, sx: 13.5, sy: 12.0, sz: 0.3,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.16
    }));
    items.push(C('acrylic_wall', {
      id: 'humid_box_left', name: '가습실 왼벽 (80mm 팬홀)',
      x: 1.5, y: L.humidY, z: 0, sx: 18.0, sy: 12.0, sz: 0.3, ry: 90,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.22,
      cutouts: [{ id: 'c_humid_fan', shape: 'circle', u: 0, v: 1.0, diameter: 7.6, label: '가습실 80mm 팬 홀' }]
    }));
    items.push(C('floor_panel', {
      id: 'humid_water_tray', name: '가습실 물 트레이 (수위 유지)',
      x: 9.3, y: 50.1, z: 0, sx: 10.2, sy: 1.8, sz: 14.5,
      material: 'acrylic_3t', color: '#67b7f7', opacity: 0.65,
      memo: '이음매 없는 플라스틱 물통 (기화식 심지 8장 침수)'
    }));
    [6.3, 4.5, 2.7, 0.9, -0.9, -2.7, -4.5, -6.3].forEach(function (wz, wi) {
      items.push(C('humid_wick', {
        id: 'humid_wick_' + (wi + 1), name: '가습 심지 ' + (wi + 1),
        x: 9.3, y: 54.7, z: wz, sx: 9.6, sy: 10.0, sz: 0.8,
        memo: '기화식 부직포+면필터 심지 (총 8장)'
      }));
    });
    /* ⑩ 가습실 12V 80mm 팬 */
    items.push(C('fan_80_12v', {
      id: 'fan_humid', name: '가습실 12V 팬 (80×80mm)',
      x: 2.5, y: 56.0, z: 0, sx: 8.0, sy: 2.0, sz: 8.0, rx: 90, ry: 0, rz: 90, rotOrder: 'XYZ',
      pin: 'D6 MOSFET (12V)', memo: '기화식 가습실 문이 열릴 때만 가동 (12V 2선)'
    }));
    /* ⑧ 가습실 문(40° 열림) + 서보 D30 */
    items.push(C('wall', {
      id: 'humid_door', name: '가습실 문 (열림 40°)',
      x: 18.7, y: 55.2, z: 0, sx: 0.5, sy: 10.0, sz: 12.0, rz: 40, rotOrder: 'XYZ',
      material: white, color: '#f59f00', opacity: 0.85,
      memo: '위쪽 경첩 바깥 열림 · 공기 유도판 · 서보 D30 연동'
    }));
    items.push(C('servo_sg90', {
      id: 'srv_humid_door', name: '가습실 문 서보 (SG90)',
      x: 15.5, y: 59.5, z: -7.45, sx: 2.3, sy: 2.9, sz: 1.2, rx: 90, ry: -90, rz: 0, rotOrder: 'XYZ',
      pin: 'D30', memo: '가습실 문 개폐 서보'
    }));
    /* ⑪ 급수병 500ml + 선반 기둥 + 급수관 + 넘침 병 + 넘침 호스 */
    items.push(C('wall', {
      id: 'feed_stand', name: '급수병 선반 기둥',
      x: -10.0, y: 23.85, z: -4.5, sx: 8.5, sy: 47.7, sz: 8.5,
      material: white, color: '#e8d8b0', opacity: 0.85,
      memo: '책상~급수병 높이 지지 기둥'
    }));
    items.push(C('water_bottle', {
      id: 'bottle_feed', name: '급수병 500ml (수위 유지)',
      x: -10.0, y: 58.6, z: -4.5, sx: 6.5, sy: 21.0, sz: 6.5,
      memo: '가습실 자동 수위 유지용 급수병 (공기 빨대 원리)'
    }));
    items.push({
      id: 'pipe_feed', kind: 'pipe_path', name: '가습 급수관',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.6, sy: 0.6, sz: 0.6, rx: 0, ry: 0, rz: 0,
      diameter: 0.6, smooth: true, color: '#38bdf8', opacity: 0.85, pin: '호스',
      memo: '급수병 → 가습실 물 트레이',
      points: [[-10.0, 49.5, -4.5], [-0.5, 51.0, -4.5], [4.5, 50.8, -4.5]],
      visible: true, locked: false
    });
    items.push(C('water_bottle', {
      id: 'bottle_overflow', name: '넘침 병 500ml (빈 병)',
      x: -9.3, y: 10.5, z: 5.8, sx: 6.5, sy: 21.0, sz: 6.5,
      memo: '가습실 물받이 넘침 대비 빈 병'
    }));
    items.push({
      id: 'pipe_overflow', kind: 'pipe_path', name: '가습 넘침 호스',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.6, sy: 0.6, sz: 0.6, rx: 0, ry: 0, rz: 0,
      diameter: 0.6, smooth: true, color: '#60a5fa', opacity: 0.85, pin: '호스',
      memo: '가습실 물받이 → 넘침 병',
      points: [[0.5, 48.0, 5.8], [-2.6, 48.0, 5.8], [-2.6, 23.0, 5.8], [-9.3, 20.5, 5.8]],
      visible: true, locked: false
    });

    /* ④ 제습 쿨링 키트 + 제습 통로 + ⑤ 막이판 서랍(5°) + ⑥ 응결수 병 (오른쪽 상단) */
    items.push(C('peltier_kit', {
      id: 'peltier_dehum', name: '제습 펠티어 키트 (JK-A-CH1)',
      x: n2(L.outR + 0.9), y: L.kitDryY, z: 0, sx: s.peltier.w, sy: s.peltier.h, sz: s.peltier.d,
      rx: 0, ry: -90, rz: 0, rotOrder: 'XYZ',
      color: '#4dabf7', pin: 'D3 MOSFET',
      memo: '작은 냉각 방열판은 안쪽(-X), 큰 방열판+팬은 오른벽 바깥(+X)'
    }));
    items.push(C('acrylic_wall', {
      id: 'dehum_duct', name: '제습 통로 (아크릴 관찰)',
      x: 35.2, y: 61.2, z: 0, sx: 6.4, sy: 8.6, sz: 10.0,
      material: 'acrylic_3t', color: '#cfe3f7', opacity: 0.18,
      memo: '공기 일부만 천천히 제습 냉각핀으로 통과'
    }));
    items.push(C('floor_panel', {
      id: 'w_drip_tray', name: '제습 막이판 서랍 (5° 경사)',
      x: 31.3, y: L.dehumTrayY, z: 1.75, sx: 13.6, sy: 0.5, sz: 16.5,
      rx: 5, rotOrder: 'XYZ',
      material: white, color: '#e6ebf2',
      memo: '5° 앞쪽 경사 응결수 물받이 서랍'
    }));
    items.push(C('wall', {
      id: 'dehum_baffle', name: '제습 물방울 막이판',
      x: 25.2, y: 57.5, z: 1.75, sx: 0.5, sy: 5.0, sz: 15.5,
      rx: 5, rotOrder: 'XYZ',
      material: white, color: '#d7e0ea',
      memo: '물방울이 팬·HEPA 쪽으로 튀는 것 방지'
    }));
    items.push(C('wall', {
      id: 'dehum_leg_1', name: '제습 서랍 받침 기둥 1',
      x: 24.8, y: 45.0, z: -6.0, sx: 0.6, sy: 19.0, sz: 0.6,
      material: white, color: '#c3ccd8'
    }));
    items.push(C('wall', {
      id: 'dehum_leg_2', name: '제습 서랍 받침 기둥 2',
      x: 24.8, y: 45.0, z: 9.0, sx: 0.6, sy: 19.0, sz: 0.6,
      material: white, color: '#c3ccd8'
    }));
    items.push(C('water_bottle', {
      id: 'bottle_drain', name: '응결수 병 500ml',
      x: 50.0, y: 10.5, z: 15.0, sx: 6.5, sy: 21.0, sz: 6.5,
      memo: '제습 응결수 수집 병 (물 막음 3cm)'
    }));
    items.push({
      id: 'pipe_drain', kind: 'pipe_path', name: '응결수 배수 호스 Ø8',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.8, sy: 0.8, sz: 0.8, rx: 0, ry: 0, rz: 0,
      diameter: 0.8, smooth: true, color: '#16a34a', opacity: 0.85, pin: '호스',
      memo: '막이판 서랍 앞 니플 → 응결수 병 · 계속 내리막 경사',
      points: [[36.7, 53.9, 10.0], [36.7, 53.5, 11.5], [50.0, 29.0, 15.0], [50.0, 20.5, 15.0]],
      visible: true, locked: false
    });

    /* ⑦ 재가열 쿨링 키트 (오른쪽 하단) */
    items.push(C('peltier_kit', {
      id: 'peltier_heat', name: '재가열 펠티어 키트 (JK-A-CH1)',
      x: n2(L.dR - 0.9), y: L.kitHeatY, z: 0, sx: s.peltier.w, sy: s.peltier.h, sz: s.peltier.d,
      rx: 0, ry: 90, rz: 0, rotOrder: 'XYZ',
      color: '#f0907a', pin: 'D5 MOSFET',
      memo: '큰 가열 방열판+팬은 안쪽(-X), 작은 냉각 방열판은 오른벽 바깥(+X) · 최대 30%'
    }));

    /* 에어샤워 이중문 서보 · 안내 LCD ×2 · 비상정지 버튼 · 황색등 ×2 */
    items.push(C('servo_sf006c', {
      id: 'srv_door_in', name: '안쪽 문 서보 (SF006C)',
      x: 22.8, y: 23.75, z: -3.5, sx: 3.25, sy: 2.73, sz: 1.63,
      rx: -180, ry: -90, rz: 0, rotOrder: 'XYZ',
      pin: 'D28', memo: '안쪽 자동문 클러치 서보'
    }));
    items.push(C('servo_sf006c', {
      id: 'srv_door_out', name: '바깥문 서보 (SF006C)',
      x: 37.3, y: 23.75, z: -3.5, sx: 3.25, sy: 2.73, sz: 1.63,
      rx: -180, ry: -90, rz: 0, rotOrder: 'XYZ',
      pin: 'D29', memo: '바깥문 클러치 서보'
    }));
    items.push(C('lcd1602_i2c', {
      id: 'lcd_exit', name: 'LCD1602 #2 (나가기 안내 · 안쪽)',
      x: 19.8, y: 22.8, z: 8.65, sx: 8.0, sy: 3.6, sz: 1.9, rotOrder: 'XYZ',
      pin: 'D47/48', memo: '나가기 모형 RFID 위 안내 LCD'
    }));
    items.push(C('lcd1602_i2c', {
      id: 'lcd_enter', name: 'LCD1602 #3 (들어가기 안내 · 바깥)',
      x: n2(L.outR + 0.95), y: 24.6, z: 6.0, sx: 8.0, sy: 3.6, sz: 1.9, ry: 90, rotOrder: 'XYZ',
      pin: 'D31/32', memo: '들어가기 RFID #1 위 안내 LCD'
    }));
    items.push(C('estop_button', {
      id: 'btn_estop_out', name: '비상 정지 시연 버튼 (YFROBOT A2)',
      x: n2(L.outR + 0.35), y: 18.2, z: -7.4, sx: 3.0, sy: 1.5, sz: 2.2,
      rx: -90, ry: 0, rz: -90, rotOrder: 'XYZ',
      pin: 'D33', memo: 'LOW=누름 · 비상 정지 시연 버튼'
    }));
    items.push(C('rgb_led', {
      id: 'led_yellow_1', name: '황색등 1 (RGB LED)',
      x: 7.0, y: 26.8, z: 9.07, sx: 2.4, sy: 1.26, sz: 2.0,
      rx: 90, ry: 0, rz: 180, rotOrder: 'XYZ',
      pin: '센서 레일 5V', memo: '청정 구역 천장 앞쪽 황색등 1'
    }));
    items.push(C('rgb_led', {
      id: 'led_yellow_2', name: '황색등 2 (RGB LED)',
      x: 17.0, y: 26.8, z: 9.07, sx: 2.4, sy: 1.26, sz: 2.0,
      rx: 90, ry: 0, rz: 180, rotOrder: 'XYZ',
      pin: '센서 레일 5V', memo: '청정 구역 천장 앞쪽 황색등 2'
    }));

    /* --- 3. 센서 (동료분 v5.3 자리·방향·핀 동기화) --- */
    pushColleagueCleanSensors(items, L, 's_');
    items.push(C('dht11', {
      id: 's_dht_a', name: 'S3 DHT11 (HEPA 앞 온습도)',
      x: 20.0, y: n2(L.plateTop + 2.9), z: n2(L.zF - 1.5), sx: 3.2, sy: 1.4, sz: 0.8,
      rx: 0, ry: 180, rz: 0, rotOrder: 'XYZ',
      pin: 'D36', memo: 'A 상류 챔버 바닥(팬 판 위) · 청색 통기창(-Z) HEPA 앞 기류 내부 방향'
    }));
    items.push(C('dht11', {
      id: 's_dht_out', name: 'S4 DHT11 (외기 비교 온습도)',
      x: 21.0, y: n2(L.roofTop + 0.4), z: 7.5, sx: 3.2, sy: 1.4, sz: 0.8,
      rx: -90, ry: 0, rz: 0, rotOrder: 'XYZ',
      pin: 'D40', memo: '윗면 외기 흡입구 옆 · 청색 통기창(+Y) 상단 외기 상향'
    }));
    items.push(C('mq135', {
      id: 's_mq_out', name: 'S5 MQ-135 (외기 기준 유해가스)',
      x: 20.0, y: n2(L.roofTop + 1.18), z: -8.0, sx: 2.0, sy: 2.36, sz: 3.2,
      rx: 0, ry: 90, rz: 0, rotOrder: 'XYZ',
      pin: 'A2', memo: '윗면 외기 흡입구 옆 · 원형 금속망(+Y) 상단 외기 상향 (실리콘 금지)'
    }));
    items.push(C('ppd42ns', {
      id: 's_ppd', name: 'S8 PPD42NS (외기 광학 먼지)',
      x: 8.0, y: n2(L.roofTop + 2.95), z: -8.0, sx: 4.4, sy: 5.9, sz: 1.6,
      rx: 0, ry: 0, rz: 0, rotOrder: 'XYZ',
      pin: 'D25', memo: '윗면 외기 흡입구 옆 · 열대류 히터 수직 설치 · 전면 광학부(+Z)'
    }));
    items.push(C('hcsr04', {
      id: 's_us', name: 'S10 HC-SR04 (에어샤워 재실 감지)',
      x: n2(L.dL + 2.6), y: n2(L.floorTop + 7.0), z: n2(L.zF - 0.8), sx: 4.5, sy: 2.0, sz: 1.5,
      rx: 0, ry: 180, rz: 0, rotOrder: 'XYZ',
      pin: 'D34/35', memo: '에어샤워실 정면 벽 · 안쪽 문 옆 · 초음파 캔(-Z) 사람 서는 자리 지향'
    }));
    items.push(C('ntc10k', {
      id: 's_ntc1', name: 'S11 NTC 10k (제습 방열판 온도)',
      x: n2(L.dR - 0.6), y: n2(L.kitDryY - 1.6), z: 3.5, sx: 3.2, sy: 0.8, sz: 1.4,
      rx: 0, ry: -90, rz: 0, rotOrder: 'XYZ',
      pin: 'A0', memo: '제습 키트 작은(냉각) 방열판 · 얼음/팬 멈춤 감지'
    }));
    items.push(C('ntc10k', {
      id: 's_ntc2', name: 'S12 NTC 10k (재가열 방열판 온도)',
      x: n2(L.dR - 0.6), y: n2(L.kitHeatY - 3.0), z: 5.5, sx: 3.2, sy: 0.8, sz: 1.4,
      rx: 0, ry: -90, rz: 0, rotOrder: 'XYZ',
      pin: 'A1', memo: '재가열 키트 큰 방열판 · 과열 보호 감지'
    }));
    items.push(C('leak_copper', {
      id: 's_leak', name: 'S13 누수 감지 (가습실 물받이)',
      x: 5.2, y: n2(L.humidFloorY + 0.15), z: -4.0, sx: 3.0, sy: 0.25, sz: 1.4,
      pin: 'A3', memo: '가습실 밑 물받이 바닥 맨 구리선 2가닥 1cm 간격 · 1초당 1ms INPUT_PULLUP'
    }));
    items.push(C('door_foil_contact', {
      id: 's_door_out', name: 'S14 문 닫힘 접점 (바깥문)',
      x: n2(L.dR + 0.2), y: n2(L.floorTop + 7.0), z: 5.2, sx: 0.25, sy: 2.5, sz: 1.0,
      pin: 'D22', memo: '바깥문 문틀 턱 은박지 접점 (INPUT_PULLUP · LOW=닫힘)'
    }));
    items.push(C('door_foil_contact', {
      id: 's_door_in', name: 'S15 문 닫힘 접점 (안쪽 문)',
      x: n2(L.partX + 0.2), y: n2(L.floorTop + 7.0), z: 5.2, sx: 0.25, sy: 2.5, sz: 1.0,
      pin: 'D24', memo: '안쪽 문 문틀 턱 은박지 접점 (INPUT_PULLUP · LOW=닫힘)'
    }));
    items.push(C('rc522', {
      id: 's_rfid', name: 'RC522 #1 (입실 RFID 리더)',
      x: n2(L.outR + 0.25), y: n2(L.floorTop + 8.0), z: 8.0, sx: 6.0, sy: 4.0, sz: 0.5,
      rx: 90, ry: 90, rz: 0, rotOrder: 'XYZ',
      pin: 'Pi SPI CE0', memo: '바깥문 옆 외부 세로 부착 · 입실 인증'
    }));
    items.push(C('rc522', {
      id: 's_rfid_2', name: 'RC522 #2 (퇴실 RFID 리더)',
      x: 20.5, y: 4.0, z: n2(L.outF + 0.25), sx: 6.0, sy: 4.0, sz: 0.5,
      rx: 0, ry: 0, rz: 0, rotOrder: 'XYZ',
      pin: 'Pi SPI CE1', memo: '앞판 외부 하단 부착 · 퇴실 인증'
    }));
    items.push(C('ov5647', {
      id: 's_cam', name: 'OV5647 (청정 구역 카메라)',
      x: 1.55, y: n2(L.floorTop + 17.5), z: -8.4, sx: 2.5, sy: 2.4, sz: 0.9,
      rx: 0, ry: 90, rz: 0, rotOrder: 'XYZ',
      pin: 'Pi CSI', memo: 'B 좌상단 뒷모서리 · 청정 구역 내부 영상 모니터링'
    }));

    /* --- 4. 제어부 2층 (오른쪽 뒤 · 왼쪽 물과 분리 · 동료 v5.3 통일) --- */
    items.push(C('floor_panel', {
      id: 'ctrl_shelf_bot', name: '제어부 아래층 판',
      x: 54.0, y: 0.25, z: -15.0, sx: 20.0, sy: 0.5, sz: 12.0,
      material: white, color: '#dfe6f0', memo: '동료 v5.3 제어부 2층 선반 하판 (오른쪽 뒤 · 물과 분리)'
    }));
    items.push(C('floor_panel', {
      id: 'ctrl_shelf_top', name: '제어부 위층 판',
      x: 54.0, y: 5.5, z: -15.0, sx: 20.0, sy: 0.5, sz: 12.0,
      material: white, color: '#dfe6f0', memo: '동료 v5.3 제어부 2층 선반 상판'
    }));
    [
      [44.3, -20.7], [63.7, -20.7], [44.3, -9.3], [63.7, -9.3]
    ].forEach(function (cp, ci) {
      items.push(C('wall', {
        id: 'ctrl_post_' + (ci + 1), name: '제어부 기둥 ' + (ci + 1),
        x: cp[0], y: 2.85, z: cp[1], sx: 0.5, sy: 5.1, sz: 0.5,
        material: white, color: '#c3ccd8'
      }));
    });
    items.push(C('control_box', {
      id: 'ctrl_box', name: '제어부 외곽 (20×12×11)',
      x: 54.0, y: 5.5, z: -15.0, sx: 20.0, sy: 11.0, sz: 12.0, opacity: 0.14,
      memo: '동료 v5.3 오른쪽 뒤 2층 제어부 외곽 · 왼쪽 급수/넘침 물통과 분리'
    }));
    /* 위층: Mega + Shield V2.0 + Pi4 + 센서 레일 + 미니 브레드보드 */
    items.push(C('arduino_mega', {
      id: 'ctrl_mega', name: 'Arduino Mega 2560',
      x: 49.6, y: 6.4, z: -12.0, sx: 10.15, sy: 1.26, sz: 5.33,
      pin: 'USB Serial', memo: '메인 센서 수집·제어 (제어부 위층)'
    }));
    items.push(C('mega_sensor_shield_v2', {
      id: 'ctrl_mega_shield', name: 'Mega Sensor Shield V2.0',
      x: 49.6, y: 8.0, z: -12.0, sx: 10.0, sy: 2.0, sz: 5.8,
      pin: 'Mega 적층', memo: 'G·V·S 헤더 확장 쉴드'
    }));
    items.push(C('rpi4', {
      id: 'ctrl_pi', name: 'Raspberry Pi 4 (관제)',
      x: 59.3, y: 6.7, z: -12.0, sx: 8.5, sy: 1.95, sz: 5.6,
      pin: '5V 3A', memo: '중앙 관제·웹 대시보드 (제어부 위층)'
    }));
    items.push(C('sensor_rail_5v', {
      id: 'ctrl_sensor_rail', name: '5V 2A 센서 레일 (MB-102)',
      x: 53.25, y: 6.2, z: -17.8, sx: 16.5, sy: 0.9, sz: 5.5,
      pin: '5V 2A', memo: '동료 v5.3 센서 레일'
    }));
    items.push(C('mini_breadboard_170', {
      id: 'ctrl_mini_bb', name: '미니 브레드보드 170구 (NTC 10kΩ×2)',
      x: 41.6, y: 6.2, z: -12.0, sx: 3.5, sy: 0.9, sz: 4.6,
      pin: 'A0/A1', memo: 'S11/S12 NTC 10kΩ 분압 저항용'
    }));
    /* 아래층: 팬 보드 #2 + 서보 보드 #1 + MOSFET ×3 + 퓨즈·레버 블록 */
    items.push(C('fan_board_12v', {
      id: 'ctrl_fan_board', name: '12V 5A 팬 보드 (만능기판 #2)',
      x: 49.0, y: 1.4, z: -17.2, sx: 9.0, sy: 1.5, sz: 7.0,
      pin: '12V 5A', memo: 'FFU·에어샤워·가습실 팬 분배 보드'
    }));
    items.push(C('servo_board_5v', {
      id: 'ctrl_servo_board', name: '5V 3A 서보 보드 (만능기판 #1)',
      x: 59.0, y: 1.4, z: -17.2, sx: 9.0, sy: 1.5, sz: 7.0,
      pin: '5V 3.1A', memo: '서보 7개 분배 보드'
    }));
    [
      [1, 46.4, 'D3 제습'], [2, 50.6, 'D5 재가열'], [3, 54.8, 'D6 가습 팬']
    ].forEach(function (mf) {
      items.push(C('mosfet_hw532', {
        id: 'ctrl_mosfet_' + mf[0], name: 'AOD4184 MOSFET #' + mf[0] + ' (' + mf[2] + ')',
        x: mf[1], y: 1.1, z: -11.4, sx: 3.4, sy: 1.2, sz: 1.7,
        pin: mf[2], memo: 'PWM 스위칭 모듈'
      }));
    });
    items.push(C('fuse_block_12v', {
      id: 'ctrl_fuse_block', name: '12V 10A 퓨즈·레버 분배',
      x: 60.8, y: 1.3, z: -11.4, sx: 5.4, sy: 1.6, sz: 3.2,
      pin: '12V 10A', memo: 'ATO 7.5A/2A 퓨즈·PCT 레버 커넥터'
    }));

    return items;
  }

  function buildCompactChamber() {
    var L = layout();
    var s = L.spec;
    var t = L.t;
    var W = L.W, D = L.D;
    var items = [];
    var outW = n2(W + t * 2);
    var frontW = outW;

    items.push(C('floor_panel', { id: 'cw_base', name: '바닥판 (포맥스 5T)', x: W / 2, y: t / 2, z: L.shellZ, sx: outW, sy: t, sz: L.shellD, material: 'formax_dark_5t', color: '#343b46' }));
    pushHepaLedge(items, L, 'cw_');
    pushCoreFilterStack(items, L, {
      prefix: 'cw_',
      floorLedge: 'cw_floor_ledge', floor: 'cw_acc', gasketLow: 'cw_gasket_low', hepa: 'cw_hepa',
      gasketTop: 'cw_gasket_top', fanLedge: 'cw_fan_ledge', fanPlate: 'cw_roof'
    });
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'cw_back_l', name: 'L2 뒷벽 하단', x: W / 2, z: L.backZ, sx: outW, sz: t,
      cutouts: function (y) { return [sdpBackCutout(L, W / 2, y)]; },
      memo: 'B 청정 구역 + C 리턴 뒷벽'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_back_m', name: 'M2 뒷벽 중단', x: W / 2, z: L.backZ, sx: outW, sz: t,
      memo: 'HEPA·분배 공간 뒷벽 (구멍 없음)'
    }));
    items.push(C('acrylic_wall', { id: 'cw_front', name: '앞벽 (투명 아크릴 3T)', x: W / 2, y: L.seamDeck / 2, z: L.frontZ, sx: frontW, sy: L.seamDeck, sz: L.ta, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(C('acrylic_wall', { id: 'cw_front_hepa', name: 'HEPA 점검판 (투명 아크릴 3T)', x: W / 2, y: mid(L.seamDeck, L.plateTop), z: L.frontZ, sx: frontW, sy: n2(L.plateTop - L.seamDeck), sz: L.ta, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'cw_left_l', name: 'L3 왼벽 하단 (케이블홀 타공)', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'cc_grom', shape: 'circle', u: n2(D * 0.35), v: n2(L.senseY - y), diameter: 1.6, label: '케이블 그로밋' },
          { id: 'cc_return', shape: 'rect', u: -L.ductZ, v: n2(L.ductLowY - y), w: s.ductW, h: s.ductD, label: '리턴 통로 연결구' }
        ];
      },
      memo: 'B 청정 구역 + C 리턴 왼벽'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_left_m', name: 'M3 왼벽 중단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      memo: 'HEPA·분배 공간 왼벽 (구멍 없음)'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'cw_right_l', name: 'L5 오른벽 하단 (출입문 개구부)', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'cc_door', shape: 'rect', u: 0, v: n2(L.doorY - y), w: n2(s.doorW - s.doorLap * 2), h: n2(s.doorH - s.doorLap * 2), label: '출입문' }
        ];
      },
      memo: 'B 청정 구역 + C 리턴 오른벽'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_right_m', name: 'M5 오른벽 중단', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      memo: 'HEPA·분배 공간 오른벽 (구멍 없음)'
    }));
    items.push(C('hinge_door', { id: 'cw_door', name: '출입문 (경첩)', x: n2(L.dL + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90, openAngle: 20 }));

    items.push(C('zone', { id: 'cw_z_b', name: 'B 청정 구역', x: W / 2, y: mid(L.floorTop, L.cleanTop), z: 0, sx: W, sy: L.H, sz: D, color: '#4dabf7', opacity: 0.08, visible: false, flows: cleanFlows(L), memo: '순수 내부 유효 공간 ' + W * 10 + '×' + D * 10 + '×' + L.H * 10 + 'mm · ' + L.volumeL + 'L' }));
    items.push(C('zone', { id: 'cw_z_c', name: 'C 하부 리턴 구역', x: W / 2, y: mid(L.baseTop, L.floorBot), z: 0, sx: W, sy: s.returnH, sz: D, color: '#74c0fc', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_p', name: 'P 분배·HEPA 구역', x: W / 2, y: mid(L.deckTop, L.plateBot), z: 0, sx: W, sy: n2(L.plateBot - L.deckTop), sz: D, color: '#91a7ff', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_out', name: '본체 외곽 기준', x: W / 2, y: L.fanTop / 2, z: mid(L.outB, L.outF), sx: outW, sy: L.fanTop, sz: L.outD, color: '#adb5bd', opacity: 0.03, visible: false }));

    items.push(C('fan_120', { id: 'cw_fan_1', name: 'FFU 팬 #1 (12×12cm)', x: L.fanX1, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D11 PWM' }));
    items.push(C('fan_120', { id: 'cw_fan_2', name: 'FFU 팬 #2 (12×12cm)', x: L.fanX2, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D12 PWM' }));

    pushColleagueCleanSensors(items, L, 'cw_');
    items.push(C('arduino_mega', { id: 'cw_mega', name: 'Arduino Mega 2560', x: n2(L.dL + 16), y: 1, z: 0 }));
    items.push(C('rpi4', { id: 'cw_pi', name: 'Raspberry Pi 4', x: n2(L.dL + 16), y: 1.2, z: -7 }));

    return items;
  }

  function buildEmptyWorkbench() {
    return [
      C('floor_panel', {
        id: 'wb_plate', name: '작업 베이스판 (60×60)',
        x: 30, y: 0.25, z: 0, sx: 60, sy: 0.5, sz: 60,
        material: 'formax_dark_5t', color: '#2b3440', opacity: 0.75,
        memo: '자유 설계용 작업 베이스판'
      })
    ];
  }

  CRStudio.isNonSensorAccessoryName = function (name) {
    return /받침|포트|뒷벽 팔|보정 자리|가림판|기둥|구리선 2|은박지 조각 2|은박지 띠/.test(String(name || ''));
  };

  CRStudio.formatSensorDisplayName = function (name, kind, partOrMemo) {
    var raw = String(name || '').trim();
    if (/(?:센서|리더|카메라)\)$/.test(raw)) return raw;

    if (/aht20\s*\+\s*bmp280/i.test(raw)) return 'AHT20+BMP280 (온습도·기압 센서)';
    if (/^dht11\b/i.test(raw)) return 'DHT11 (온습도 센서)';
    if (/^sht31\b/i.test(raw)) return 'SHT31 (정밀 온습도 센서)';
    if (/^pm-?g7\b/i.test(raw)) return 'PM-G7 (미세먼지 센서)';
    if (/^ppd42ns\b/i.test(raw)) return 'PPD42NS (광학 먼지 센서)';
    if (/^sdp810\b/i.test(raw)) return 'SDP810 (차압 센서)';
    if (/^mq-?135\b/i.test(raw)) return 'MQ-135 (유해가스 센서)';
    if (/^ntc\s*10k/i.test(raw)) return 'NTC 10k (온도 센서)';
    if (/^ntc\b/i.test(raw)) return 'NTC (온도 센서)';
    if (/^bh1750\b/i.test(raw)) return 'BH1750 (조도 센서)';
    if (/^hc-?sr04\b/i.test(raw)) return 'HC-SR04 (초음파 센서)';
    if (/rc522.*#2|#2.*rc522/i.test(raw)) return 'RC522 #2 (RFID 출입 센서)';
    if (/rc522/i.test(raw)) return 'RC522 (RFID 출입 센서)';
    if (/리드\s*스위치/.test(raw)) return '리드 스위치 (문 닫힘 센서)';
    if (/은박지\s*조각\s*1/.test(raw)) return '은박지 접점 (문 닫힘 센서)';
    if (/맨\s*구리선\s*1/.test(raw)) return '구리선 전극 (누수 감지 센서)';
    if (/ov5647|카메라\s*보드/i.test(raw)) return 'OV5647 (카메라 센서)';

    if (kind === 'dht11') return 'DHT11 (온습도 센서)';
    if (kind === 'sht31') return 'SHT31 (정밀 온습도 센서)';
    if (kind === 'pm_g7') return 'PM-G7 (미세먼지 센서)';
    if (kind === 'ppd42ns') return 'PPD42NS (광학 먼지 센서)';
    if (kind === 'sdp810') return 'SDP810 (차압 센서)';
    if (kind === 'mq135') return 'MQ-135 (유해가스 센서)';
    if (kind === 'ntc10k') return 'NTC 10k (온도 센서)';
    if (kind === 'bh1750') return 'BH1750 (조도 센서)';
    if (kind === 'hcsr04') return 'HC-SR04 (초음파 센서)';
    if (kind === 'rc522') return 'RC522 (RFID 출입 센서)';
    if (kind === 'reed_sw') return '리드 스위치 (문 닫힘 센서)';
    if (kind === 'ov5647') return 'OV5647 (카메라 센서)';
    return raw;
  };

  function guessCategoryFromLegacy(obj) {
    var part = (obj.part || '');
    var name = (obj.name || '');
    if (obj.type === 'zone') return 'zone';
    if (/^S\d+\s|^18(?:-2)?\s/.test(part)) {
      if (CRStudio.isNonSensorAccessoryName(name)) return 'structure';
      return 'sensor';
    }
    if (/^22\s/.test(part) && /카메라/.test(name)) return 'sensor';
    if (/^23\s|^24\s|^27\s|^2\s|^6\s|^30\s/.test(part)) return 'control';
    if (/^26\s/.test(part)) return 'actuator';
    if (/^(1|3|4|7|8|9|10|11|12|14|20)\s/.test(part)) {
      if (/팬 판|벽|통로|칼라|덧판|받침|다리|띠|주름 \d|꼬치|노즐|상자.*판|틀/.test(name)) return 'structure';
      return 'actuator';
    }
    return 'structure';
  }

  function guessKindFromLegacy(obj) {
    var txt = ((obj.name || '') + ' ' + (obj.part || '')).toLowerCase();
    if (obj.type === 'zone') return 'zone';
    if (/pm-g7|pms/.test(txt)) return 'pm_g7';
    if (/ppd/.test(txt)) return 'ppd42ns';
    if (/sdp/.test(txt)) return 'sdp810';
    if (/mq/.test(txt)) return 'mq135';
    if (/dht|온습/.test(txt)) return 'dht11';
    if (/ntc/.test(txt)) return 'ntc10k';
    if (/bh1750|조도/.test(txt)) return 'bh1750';
    if (/초음파|hc-sr04/.test(txt)) return 'hcsr04';
    if (/rfid|rc522/.test(txt)) return 'rc522';
    if (/카메라|ov5647/.test(txt)) return 'ov5647';
    if (/서보/.test(txt)) return 'servo_sg90';
    if (/p12|팬/.test(txt)) return 'fan_120';
    if (/hepa/.test(txt)) return 'hepa_filter';
    if (/프리필터/.test(txt)) return 'prefilter';
    if (/펠티어|제습|재가열/.test(txt)) return 'peltier_kit';
    if (/병|물통/.test(txt)) return 'water_bottle';
    if (obj.type === 'cyl') return 'duct_cyl';
    return 'wall';
  }

  function guessPinFromPart(part) {
    var s = part || '';
    var m = s.match(/(?:메가|서보|파이)[^)]*?\b(D\d+|A\d+|I2C)\b/);
    if (m) return m[1];
    m = s.match(/(?:^|[^A-Za-z0-9])(D\d+|A\d+|I2C)\b/);
    return m ? m[1] : '';
  }

  var SHAPE_KIND_MAP = {
    mega: 'arduino_mega',
    mega_shield: 'mega_sensor_shield_v2',
    rpi4: 'rpi4',
    fan_board: 'fan_board_12v',
    servo_board: 'servo_board_5v',
    sensor_rail: 'sensor_rail_5v',
    mini_breadboard: 'mini_breadboard_170',
    fuse_block: 'fuse_block_12v',
    aod4184: 'mosfet_hw532',
    lcd1602: 'lcd1602_i2c',
    sg90: 'servo_sg90',
    sg90_cut: 'servo_sg90',
    sf006c: 'servo_sf006c',
    button_a2: 'estop_button',
    rgb_led: 'rgb_led',
    bottle: 'water_bottle',
    bottle_open: 'water_bottle',
    wick: 'humid_wick',
    imx477: 'imx477_hq_cam',
    hepa: 'hepa_filter',
    fan_axial: 'fan_80_12v',
    fan_120: 'fan_120',
    rc522: 'rc522',
    dht11: 'dht11',
    mq135: 'mq135',
    pm_g7: 'pm_g7',
    ppd42ns: 'ppd42ns',
    sdp810: 'sdp810',
    hcsr04: 'hcsr04',
    ov5647: 'ov5647',
    aht20_bmp280: 'aht20_bmp280'
  };

  var SHAPE_VARIANT_PROPS = {
    sg90_cut: { hornless: true },
    bottle_open: { capless: true },
    fan_axial: { flowArrow: false },
    fan_120: { flowArrow: false }
  };

  function readVec3(v) {
    if (!Array.isArray(v) || v.length < 3) return null;
    var out = [Number(v[0]), Number(v[1]), Number(v[2])];
    return out.every(isFinite) ? out : null;
  }

  function eulerQuat(rx, ry, rz, order) {
    var k = Math.PI / 180;
    return new THREE.Quaternion().setFromEuler(new THREE.Euler(
      (Number(rx) || 0) * k, (Number(ry) || 0) * k, (Number(rz) || 0) * k, order
    ));
  }

  function resolveShapePose(o) {
    var s = o && o.shape;
    if (!s || !s.k || !Object.prototype.hasOwnProperty.call(SHAPE_KIND_MAP, s.k)) return null;
    var kind = SHAPE_KIND_MAP[s.k];
    var size = readVec3(s.s);
    var center = readVec3([o.x, o.y, o.z]);
    if (!size || !center || Math.min(size[0], size[1], size[2]) <= 0 || !CRStudio.findCatalogItem(kind)) return null;

    var rot = readVec3(s.r) || [0, 0, 0];
    var off = readVec3(s.o) || [0, 0, 0];
    var made = readVec3(s.b);
    var now = readVec3([o.sx, o.sy, o.sz]);
    var ratio = [0, 1, 2].map(function (i) {
      return made && now && made[i] > 0 && now[i] > 0 ? now[i] / made[i] : 1;
    });

    var shapeQ = eulerQuat(rot[0], rot[1], rot[2], 'XYZ');
    var objQ = eulerQuat(o.rx, o.ry, o.rz, 'XYZ');
    var fitted = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(function (a, i) {
      var v = new THREE.Vector3(a[0], a[1], a[2]).applyQuaternion(shapeQ);
      return size[i] * Math.hypot(v.x * ratio[0], v.y * ratio[1], v.z * ratio[2]);
    });
    var shift = new THREE.Vector3(off[0] * ratio[0], off[1] * ratio[1], off[2] * ratio[2]).applyQuaternion(objQ);

    if (Number(o.rx) || Number(o.ry) || Number(o.rz)) {
      var e = new THREE.Euler().setFromQuaternion(objQ.clone().multiply(shapeQ), 'XYZ');
      rot = [e.x, e.y, e.z].map(function (v) { return v * 180 / Math.PI; });
    }
    return {
      kind: kind,
      key: s.k,
      place: {
        x: n2(center[0] + shift.x), y: n2(center[1] + shift.y), z: n2(center[2] + shift.z),
        sx: n2(fitted[0]), sy: n2(fitted[1]), sz: n2(fitted[2]),
        rx: n2(rot[0]), ry: n2(rot[1]), rz: n2(rot[2]),
        rotOrder: 'XYZ'
      },
      extra: SHAPE_VARIANT_PROPS[s.k] || {}
    };
  }

  function placeCovers(place, o) {
    var p = new THREE.Vector3(Number(o.x) - place.x, Number(o.y) - place.y, Number(o.z) - place.z)
      .applyQuaternion(eulerQuat(place.rx, place.ry, place.rz, place.rotOrder).invert());
    return Math.abs(p.x) <= place.sx / 2 + 0.3 &&
           Math.abs(p.y) <= place.sy / 2 + 0.3 &&
           Math.abs(p.z) <= place.sz / 2 + 0.3;
  }

  function planShapes(objects) {
    var poses = objects.map(resolveShapePose);
    var absorbed = objects.map(function (o) {
      if (!o || !o.shape || o.shape.k !== '') return false;
      return poses.some(function (pose, i) {
        return pose && objects[i].part === o.part && placeCovers(pose.place, o);
      });
    });
    return { poses: poses, absorbed: absorbed };
  }

  function guessPinFromObject(o) {
    return guessPinFromPart(o.badge) || guessPinFromPart(o.dim) || guessPinFromPart(o.part);
  }

  function buildShapeItem(o, pose, isHidden, idx) {
    var name = o.name || ('부품 ' + (idx + 1));
    var op = o.op !== undefined ? Number(o.op) : 1;
    var item = C(pose.kind, Object.assign({
      id: o.id || ('shape_' + idx),
      name: name,
      part: o.part || '',
      pin: guessPinFromObject(o),
      visible: !isHidden,
      memo: [o.dim, o.part].filter(Boolean).join(' · ')
    }, pose.place, pose.extra));
    if (CRStudio.isNonSensorAccessoryName(name)) item.category = 'structure';
    if (op > 0 && op < 0.4) item.ghostOpacity = op;
    return item;
  }

  function sameFacing(spec, place) {
    var dist = Math.hypot(spec.x - place.x, spec.y - place.y, spec.z - place.z);
    var turn = eulerQuat(spec.rx, spec.ry, spec.rz, spec.rotOrder || 'YXZ')
      .angleTo(eulerQuat(place.rx, place.ry, place.rz, place.rotOrder));
    return dist < 1 && turn < 0.05;
  }

  function buildLegacySensorItem(o, isHidden, pose) {
    if (!o || CRStudio.isNonSensorAccessoryName(o.name)) return null;
    var part = o.part || '';
    var rawName = o.name || '';
    var spec = null;

    if (/^S1\b/.test(part) && /AHT20/i.test(rawName)) {
      spec = { kind: 'aht20_bmp280', x: 15.2, y: 18.0, z: -7.55, sx: 2.0, sy: 0.45, sz: 1.6, rx: 90, ry: 0, rz: 0, note: '받침판 전면 밀착 · AHT20 창/BMP280 포트(+Z) 청정구역 정면' };
    } else if (/^S2\b/.test(part) && /^DHT11/i.test(rawName)) {
      spec = { kind: 'dht11', x: 17.3, y: 17.2, z: -7.40, sx: 3.2, sy: 1.4, sz: 0.8, rx: 0, ry: 0, rz: -90, note: 'S1 옆 세로 장착 · 청색 통기창(+Z) 청정구역 정면' };
    } else if (/^S3\b/.test(part) && /^DHT11/i.test(rawName)) {
      spec = { kind: 'dht11', x: Number(o.x), y: Number(o.y), z: 9.2, sx: 3.2, sy: 1.4, sz: 0.8, rx: 0, ry: 180, rz: 0, note: '청색 통기창(-Z) HEPA 앞 기류 내부 방향' };
    } else if (/^S4\b/.test(part) && /^DHT11/i.test(rawName)) {
      spec = { kind: 'dht11', x: Number(o.x), y: 73.1, z: Number(o.z), sx: 3.2, sy: 1.4, sz: 0.8, rx: -90, ry: 0, rz: 0, note: '청색 통기창(+Y) 상단 외기 상향' };
    } else if (/^S5\b/.test(part) && /^MQ-135/i.test(rawName)) {
      spec = { kind: 'mq135', x: Number(o.x), y: 73.7, z: Number(o.z), sx: 2.0, sy: 2.36, sz: 3.2, rx: 0, ry: 0, rz: 0, note: '원형 금속망(+Y) 상단 외기 상향' };
    } else if (/^S6\b/.test(part) && /^MQ-135/i.test(rawName)) {
      spec = { kind: 'mq135', x: Number(o.x), y: 9.2, z: Number(o.z), sx: 2.0, sy: 2.36, sz: 3.2, rx: 0, ry: 0, rz: 0, note: '원형 금속망(+Y) B 청정 하강 층류 상향' };
    } else if (/^S7\b/.test(part) && /^PM-G7/i.test(rawName)) {
      spec = { kind: 'pm_g7', x: Number(o.x), y: Number(o.y), z: Number(o.z), sx: 4.7, sy: 1.2, sz: 3.6, rx: 0, ry: 180, rz: 0, note: '흡기/배기구 및 P3 점퍼핀(+Z) 청정구역 전방 개방' };
    } else if (/^S8\b/.test(part) && /^PPD42NS/i.test(rawName)) {
      spec = { kind: 'ppd42ns', x: Number(o.x), y: Number(o.y), z: Number(o.z), sx: 4.4, sy: 5.9, sz: 1.6, rx: 0, ry: 0, rz: 0, note: '열대류 히터 수직 설치 · 전면 광학부(+Z)' };
    } else if (/^S9\b/.test(part) && /^SDP810/i.test(rawName)) {
      spec = { kind: 'sdp810', x: Number(o.x), y: Number(o.y), z: Number(o.z), sx: 2.8, sy: 2.4, sz: 1.8, rx: 0, ry: 180, rz: 0, note: '외부 뒷벽 · SENSIRION 전면(-Z) · 바브 노즐(+Y) 상향' };
    } else if (/^S10\b/.test(part) && /^HC-SR04/i.test(rawName)) {
      spec = { kind: 'hcsr04', x: 31.0, y: 23.8, z: -9.0, sx: 4.5, sy: 2.0, sz: 1.5, rx: 0, ry: 0, rz: 0, note: '에어샤워 뒷벽 상단 · 초음파 캔(+Z) 서는 자리 정면 감지' };
    } else if (/^S11\b/.test(part) && /^NTC/i.test(rawName)) {
      spec = { kind: 'ntc10k', x: 37.4, y: 58.4, z: 4.3, sx: 3.2, sy: 0.8, sz: 1.4, rx: 0, ry: -90, rz: 0, note: '서미스터 비드(-Z) 제습 냉각 방열판 탭 밀착' };
    } else if (/^S12\b/.test(part) && /^NTC/i.test(rawName)) {
      spec = { kind: 'ntc10k', x: 37.4, y: 42.0, z: 6.5, sx: 3.2, sy: 0.8, sz: 1.4, rx: 0, ry: -90, rz: 0, note: '서미스터 비드(-Z) 재가열 방열판 가장자리 밀착' };
    } else if (/^18\s/.test(part) && /RC522/i.test(rawName)) {
      spec = { kind: 'rc522', x: 38.55, y: Number(o.y), z: Number(o.z), sx: 6.0, sy: 4.0, sz: 0.5, rx: 0, ry: 90, rz: 0, note: 'RF 코일(+X) 바깥문 옆 외부 정면' };
    } else if (/^18-2\s/.test(part) && /RC522/i.test(rawName)) {
      spec = { kind: 'rc522', x: Number(o.x), y: Number(o.y), z: 10.45, sx: 6.0, sy: 4.0, sz: 0.5, rx: 0, ry: 0, rz: 0, note: 'RF 코일(+Z) 전면 외부 정면' };
    } else if (/^22\s/.test(part) && /카메라/i.test(rawName)) {
      spec = { kind: 'ov5647', x: 1.4, y: 25.5, z: -8.4, sx: 2.5, sy: 2.4, sz: 0.9, rx: 32, ry: 50, rz: 0, rotOrder: 'YXZ', note: '렌즈 B 청정구역 중심(12,16,0) 대각선 부감 지향' };
    } else if (/^26\s/.test(part) && /RGB LED/i.test(rawName)) {
      if (/#2/.test(rawName)) {
        spec = { kind: 'rgb_led', x: 23.4, y: Number(o.y), z: Number(o.z), sx: 2.4, sy: 1.26, sz: 2.0, rx: 0, ry: 0, rz: 90, note: '유백색 돔(-X) B 청정구역 안쪽 정면' };
      } else {
        spec = { kind: 'rgb_led', x: 38.6, y: Number(o.y), z: Number(o.z), sx: 2.4, sy: 1.26, sz: 2.0, rx: 0, ry: 0, rz: -90, note: '유백색 돔(+X) 바깥쪽 정면' };
      }
    }

    if (!spec) return null;
    if (pose && pose.kind === spec.kind) {
      spec = Object.assign({}, spec, pose.place, { note: sameFacing(spec, pose.place) ? spec.note : '' });
    }
    var displayName = CRStudio.formatSensorDisplayName(rawName, spec.kind, part);
    var memoParts = [];
    if (displayName !== rawName) memoParts.push(rawName);
    if (spec.note) memoParts.push(spec.note);
    if (o.dim) memoParts.push(o.dim);
    if (part) memoParts.push(part);
    return C(spec.kind, {
      id: o.id,
      name: displayName,
      part: part,
      x: spec.x, y: spec.y, z: spec.z,
      sx: spec.sx, sy: spec.sy, sz: spec.sz,
      rx: spec.rx, ry: spec.ry, rz: spec.rz,
      rotOrder: spec.rotOrder || 'YXZ',
      pin: guessPinFromPart(part),
      visible: !isHidden,
      memo: memoParts.join(' · ')
    });
  }

  function convertV35ToItems(jsonData) {
    if (!jsonData || !Array.isArray(jsonData.objects)) return null;
    var hiddenSet = {};
    if (Array.isArray(jsonData.hidden)) {
      jsonData.hidden.forEach(function (hp) { hiddenSet[hp] = true; });
    }
    // Skip blade cylinders that are merged into interactive single-piece fan models (supports v3.6, v4.2~v4.7, v5.0, v5.1 & v5.3 IDs)
    var verNum = Number(jsonData.v) || 0;
    var isV51 = verNum >= 51;
    var isV50 = verNum >= 50 && !isV51;
    var isV42 = verNum >= 40 && verNum < 50;
    var skipIds = isV51
      ? { o169: true, o198: true, o200: true, o362: true }
      : (isV50
        ? { o169: true, o198: true, o200: true, o358: true }
        : (isV42
          ? { o154: true, o176: true, o178: true, o323: true }
          : { o116: true, o129: true, o131: true, o168: true }));
    var fanPlateId = (isV51 || isV50) ? 'o196' : (isV42 ? 'o174' : 'o127');
    var ffu1Id = (isV51 || isV50) ? 'o197' : (isV42 ? 'o175' : 'o128');
    var ffu2Id = (isV51 || isV50) ? 'o199' : (isV42 ? 'o177' : 'o130');
    var airFanId = isV51 ? 'o361' : (isV50 ? 'o357' : (isV42 ? 'o322' : 'o167'));
    var humidFanId = (isV51 || isV50) ? 'o168' : (isV42 ? 'o153' : 'o115');

    var plan = planShapes(jsonData.objects);
    var out = [];
    jsonData.objects.forEach(function (o, idx) {
      if (plan.absorbed[idx] || (skipIds[o.id] && !o.shape)) return;
      var isHidden = Boolean(hiddenSet[o.part]);
      var pose = plan.poses[idx];
      var posed = pose ? Object.assign({}, pose.place, pose.extra) : {};

      // Replace FFU fan plate with real cutout-editable panel matching the two flush 12x12cm fans
      if (o.id === fanPlateId) {
        out.push(C('floor_panel', {
          id: o.id,
          name: '팬 판 (우드락 5T · 12×12×2 타공)',
          x: Number(o.x) || 12,
          y: Number(o.y) || 35.25,
          z: Number(o.z) || 0,
          sx: Number(o.sx) || 23.6,
          sy: Number(o.sy) || 0.5,
          sz: Number(o.sz) || 19.6,
          material: 'formax_white_5t',
          color: o.color || '#d5d9de',
          rotOrder: 'XYZ',
          part: o.part || '',
          cutouts: [
            { id: 'c_ffu_1', shape: 'circle', u: -6, v: 0, diameter: 11.2, label: 'P12 Pro #1 홀' },
            { id: 'c_ffu_2', shape: 'circle', u:  6, v: 0, diameter: 11.2, label: 'P12 Pro #2 홀' }
          ],
          visible: !isHidden,
          memo: (o.dim ? o.dim + ' · ' : '') + (o.part || '') + ' (두 팬 12×12cm 밀착 배치)'
        }));
        return;
      }

      // FFU P12 Pro #1 & #2 -> two flush 12x12cm fans touching at X=12 (total 24cm), directly draggable
      if (o.id === ffu1Id) {
        out.push(C('fan_120', Object.assign({
          id: 'fan_ffu_1',
          name: 'P12 Pro #1 (FFU 좌 · 12×12cm)',
          x: Number(o.x) || 6, y: Number(o.y) || 36.25, z: Number(o.z) || 0,
          sx: 12, sy: 2.5, sz: 12,
          color: o.color || '#1f5fb0',
          rotOrder: 'XYZ',
          pin: 'D11 PWM',
          part: o.part || '',
          visible: !isHidden,
          memo: 'FFU P12 Pro #1 (12×12cm · #2와 밀착) · 클릭/드래그로 위치 이동 가능'
        }, posed)));
        return;
      }
      if (o.id === ffu2Id) {
        out.push(C('fan_120', Object.assign({
          id: 'fan_ffu_2',
          name: 'P12 Pro #2 (FFU 우 · 12×12cm)',
          x: Number(o.x) || 18, y: Number(o.y) || 36.25, z: Number(o.z) || 0,
          sx: 12, sy: 2.5, sz: 12,
          color: o.color || '#1f5fb0',
          rotOrder: 'XYZ',
          pin: 'D12 PWM',
          part: o.part || '',
          visible: !isHidden,
          memo: 'FFU P12 Pro #2 (12×12cm · #1과 밀착) · 클릭/드래그로 위치 이동 가능'
        }, posed)));
        return;
      }

      // Airshower vertical wall-mounted P12 Pro fan (exact v4.2 / v3.6 position)
      if (o.id === airFanId) {
        out.push(C('fan_120', Object.assign({
          id: 'fan_airshower',
          name: '에어샤워 측면 팬 P12 Pro (12×12cm · 전신 분사)',
          x: Number(o.x) || 31, y: Number(o.y) || 14.5, z: Number(o.z) || -18.25,
          sx: 12, sy: 2.5, sz: 12,
          rx: -90,
          color: o.color || '#1f5fb0',
          opacity: 1,
          rotOrder: 'XYZ',
          pin: 'D12 PWM',
          part: o.part || '',
          visible: !isHidden,
          memo: (o.part || '20 에어샤워 팬 상자 P12 Pro') + ' (뒷벽 측면 부착 · 서 있는 사람 전신 수평 분사)'
        }, posed)));
        return;
      }

      // Humidifier 80mm vertical fan
      if (o.id === humidFanId) {
        out.push(C(pose ? pose.kind : 'fan_80', Object.assign({
          id: 'fan_humid',
          name: '가습실 12V 팬 (80×80mm)',
          x: Number(o.x) || 1.5, y: Number(o.y) || 53.5, z: Number(o.z) || 0,
          sx: 8, sy: 2.0, sz: 8,
          rz: 90,
          color: o.color || '#1f5fb0',
          rotOrder: 'XYZ',
          pin: 'D6 MOSFET',
          part: o.part || '',
          visible: !isHidden,
          memo: o.part || '10 가습실 팬 (80mm)'
        }, posed, pose ? { directDrag: true } : {})));
        return;
      }

      var upgradedSensor = buildLegacySensorItem(o, isHidden, pose);
      if (upgradedSensor) {
        out.push(upgradedSensor);
        return;
      }

      if (pose) {
        out.push(buildShapeItem(o, pose, isHidden, idx));
        return;
      }

      var cat = guessCategoryFromLegacy(o);
      var isZone = o.type === 'zone';
      var isFov = (o.name || '').indexOf('촬영 범위') !== -1;
      var pin = guessPinFromPart(o.part);
      var rawName = o.name || ('부품 ' + (idx + 1));
      var displayName = (cat === 'sensor')
        ? CRStudio.formatSensorDisplayName(rawName, guessKindFromLegacy(o), o.part)
        : rawName;
      var memoParts = [];
      if (displayName !== rawName) memoParts.push(rawName);
      if (o.dim) memoParts.push(o.dim);
      if (o.part) memoParts.push(o.part);
      out.push({
        id: o.id || ('v42_' + idx),
        kind: 'v35_prim',
        shapeType: o.type || 'box',
        name: displayName,
        category: isZone ? 'zone' : cat,
        part: o.part || '',
        x: Number(o.x) || 0,
        y: Number(o.y) || 0,
        z: Number(o.z) || 0,
        sx: Math.max(0.05, Number(o.sx) || 1),
        sy: Math.max(0.05, Number(o.sy) || 1),
        sz: Math.max(0.05, Number(o.sz) || 1),
        rx: Number(o.rx) || 0,
        ry: Number(o.ry) || 0,
        rz: Number(o.rz) || 0,
        rotOrder: 'XYZ',
        material: isZone ? 'zone_tint' : '',
        color: o.color || '#868e96',
        opacity: o.op !== undefined ? Number(o.op) : (isZone ? 0.14 : 1),
        pin: pin,
        memo: memoParts.join(' · '),
        supportsCutouts: false,
        ignoreHit: isZone || isFov,
        visible: !isHidden,
        locked: false
      });
    });
    return out;
  }

  function buildV42Exact() {
    if (CRStudio.SEED_V42 && Array.isArray(CRStudio.SEED_V42.objects)) {
      return convertV35ToItems(CRStudio.SEED_V42);
    }
    return buildModularCleanroom();
  }

  function buildV46Colleague() {
    if (CRStudio.SEED_V46 && Array.isArray(CRStudio.SEED_V46.objects)) {
      return convertV35ToItems(CRStudio.SEED_V46);
    }
    return buildV42Exact();
  }

  function buildV47Colleague() {
    if (CRStudio.SEED_V47 && Array.isArray(CRStudio.SEED_V47.objects)) {
      return convertV35ToItems(CRStudio.SEED_V47);
    }
    return buildV46Colleague();
  }

  function buildV50Colleague() {
    if (CRStudio.SEED_V50 && Array.isArray(CRStudio.SEED_V50.objects)) {
      return convertV35ToItems(CRStudio.SEED_V50);
    }
    return buildV47Colleague();
  }

  function buildV51Colleague() {
    if (CRStudio.SEED_V51 && Array.isArray(CRStudio.SEED_V51.objects)) {
      return convertV35ToItems(CRStudio.SEED_V51);
    }
    return buildV50Colleague();
  }

  function buildV53Colleague() {
    if (CRStudio.SEED_V53 && Array.isArray(CRStudio.SEED_V53.objects)) {
      return convertV35ToItems(CRStudio.SEED_V53);
    }
    return buildV51Colleague();
  }

  CRStudio.Templates = {
    list: [
      { id: 'colleague_sync',  label: '동료분 동기화 모델', desc: '동료 v5.3 (PM-G7·PPD42NS 5V 전원 분리 · SDP810 호스 상향 · 필름 0.2mm)' },
      { id: 'my_full_model',   label: '내 모델 (전체)' },
      { id: 'clean_zone',      label: '청정 구역' },
      { id: 'uno_fan_board',   label: '12V 팬보드 · 우노 연결' },
      { id: 'uno_dust_sensors', label: '미세먼지 2종 · 우노 연결' },
      { id: 'uno_sdp810_pi',    label: '차압 센서(SDP810) · 우노 연결' },
      { id: 'empty_workbench', label: '빈 작업판' }
    ],
    getColleagueVersion: function () {
      return (CRStudio.SEED_V53 && CRStudio.SEED_V53.rev && CRStudio.SEED_V53.rev.ver) ||
             (CRStudio.SEED_V51 && CRStudio.SEED_V51.rev && CRStudio.SEED_V51.rev.ver) ||
             (CRStudio.SEED_V50 && CRStudio.SEED_V50.rev && CRStudio.SEED_V50.rev.ver) || 'v5.3';
    },
    get: function (id) {
      if (id === 'colleague_sync' || id === 'v53_colleague') return buildV53Colleague();
      if (id === 'v51_colleague') return buildV51Colleague();
      if (id === 'v50_colleague') return buildV50Colleague();
      if (id === 'my_full_model' || id === 'modular_cleanroom') return buildModularCleanroom();
      if (id === 'clean_zone' || id === 'compact_chamber') return buildCompactChamber();
      if (id === 'uno_fan_board' || id === 'uno_dust_sensors' || id === 'uno_sdp810_pi' || id === 'empty_workbench') return buildEmptyWorkbench();
      if (id === 'v47_colleague') return buildV47Colleague();
      if (id === 'v46_colleague') return buildV46Colleague();
      if (id === 'v42_exact') return buildV42Exact();
      return buildV53Colleague();
    },
    importLegacyV35: function (jsonData) {
      return convertV35ToItems(jsonData);
    }
  };
})(window);
