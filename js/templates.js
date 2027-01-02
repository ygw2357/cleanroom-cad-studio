/* 클린룸 하드웨어 CAD 스튜디오 — 기본 템플릿 및 레거시 JSON 변환기 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var C = CRStudio.createItemFromCatalog;

  /* 치수·좌표는 모두 js/cleanroom_params.js 의 청정 구역 기준값에서 계산합니다. */
  function layout() { return CRStudio.CleanroomDesign.derive(); }

  function n2(v) { return CRStudio.round(v, 3); }

  function mid(a, b) { return n2((a + b) / 2); }

  var WHITE = 'formax_white_5t';
  var MOVING = '#e8891c';
  var WET = '#cfe6f2';
  var WOOD = '#c9a26b';

  function put(items, kind, id, name, pos, size, extra) {
    items.push(C(kind, Object.assign({
      id: id, name: name,
      x: n2(pos[0]), y: n2(pos[1]), z: n2(pos[2]),
      sx: n2(size[0]), sy: n2(size[1]), sz: n2(size[2])
    }, extra || {})));
  }

  function plate(items, id, name, pos, size, extra) {
    put(items, 'wall', id, name, pos, size, Object.assign({ material: WHITE, color: '#e6ebf2' }, extra || {}));
  }

  function sidePlate(items, id, name, pos, size, extra) {
    plate(items, id, name, pos, size, Object.assign({ ry: 90 }, extra || {}));
  }

  function flatPlate(items, id, name, pos, size, extra) {
    put(items, 'floor_panel', id, name, pos, size, Object.assign({ material: WHITE, color: '#e6ebf2' }, extra || {}));
  }

  function skewer(items, id, name, pos, length, extra) {
    put(items, 'basic_cyl', id, name, pos, [0.3, length, 0.3], Object.assign({ category: 'structure', color: WOOD }, extra || {}));
  }

  function flow(x, y, z, dx, dy, dz, len, color) {
    return { p: [n2(x), n2(y), n2(z)], d: [dx, dy, dz], len: n2(len), color: color };
  }

  function cleanFlows(L) {
    var out = [];
    [0.25, 0.5, 0.75].forEach(function (fx) {
      [-0.3, 0, 0.3].forEach(function (fz) {
        var overCover = fx === 0.5 && fz === 0;
        out.push(flow(L.W * fx, L.cleanTop - 0.6, L.D * fz, 0, -1, 0, overCover ? L.H - 14.6 : L.H - 2, '#22d3ee'));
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

  function hose(items, id, name, pts, diameter, radius, extra) {
    items.push(Object.assign({
      id: id, kind: 'pipe_path', name: name, category: 'control',
      x: 0, y: 0, z: 0, sx: diameter, sy: diameter, sz: diameter, rx: 0, ry: 0, rz: 0,
      diameter: diameter, smooth: true, points: filletPath(pts, radius),
      visible: true, locked: false
    }, extra || {}));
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

  function topY(L, v) { return n2(L.floorTop + v + Math.min(0, L.H - 20)); }

  function grommetCutout(L, panelX, panelY) {
    return { id: 'c_cable_24', shape: 'rect', u: n2(L.W / 2 - panelX), v: n2(topY(L, 14) - panelY), w: 8, h: 3, label: '24번 케이블 관통부' };
  }

  function pushCleanZoneParts(items, L, p) {
    var fy = L.floorTop, zB = L.zB, zF = L.zF, W = L.W, cx = L.W / 2, hangY = topY(L, 17.6);

    sidePlate(items, p + 's1_arm', 'S1 뒷벽 팔', [cx + 4.3, fy + 9, zB + 0.85], [1.7, 4, 0.5], {
      color: '#dce4ee', memo: 'S1을 뒷벽에서 띄워 벽 온도를 덜 타게 하는 짧은 팔'
    });
    plate(items, p + 's1_plate', 'S1 받침판', [cx + 4.3, fy + 9, zB + 1.95], [3, 4, 0.5], {
      memo: 'DHT11(S2)이 빠져 4×7.6에서 3×4로 줄인 받침판 (v6.2)'
    });
    put(items, 'aht20_bmp280', p + 'aht', 'S1 AHT20+BMP280 (청정 온습도·기압 센서)', [cx + 4.3, fy + 10, zB + 2.42], [2, 0.45, 1.6], {
      rx: 90, rotOrder: 'XYZ', pin: '파이 GPIO2·3 (I2C 3.3V)',
      memo: 'B 바닥 위 10cm · 측정 면(+Z)이 청정 구역 가운데를 봄 · 하강 기류와 나란함 · 선은 24번 관통부 90cm'
    });

    put(items, 'mq135', p + 'mq_in', 'S6 MQ-135 (청정 유해가스 센서)', [5.2, fy + 1.24, -3.5], [2, 2.36, 3.2], {
      ry: 90, rotOrder: 'XYZ', pin: 'A4',
      memo: 'B 바닥, 리턴 플랩 3 왼쪽 · 금속망(+Y)이 위를 봄 · S5와 비율로 비교 · 선은 24번 관통부 105cm · 실리콘 금지'
    });

    plate(items, p + 'pmg7_stand', 'S7 PM-G7 받침 기둥', [cx, fy + 5.2, 1], [0.5, 10.4, 0.5], {
      color: '#dce4ee', memo: 'PM-G7을 바닥 위 11cm에 받치는 기둥'
    });
    flatPlate(items, p + 'pmg7_cover', 'S7 PM-G7 가림판', [cx, fy + 13.35, 1], [5, 0.5, 4], {
      memo: 'HEPA 바람이 센서에 바로 닿지 않게 하는 판 · 청정 구역 단면의 약 4%'
    });
    [-2.65, 2.65].forEach(function (dx, i) {
      skewer(items, p + 'pmg7_post' + (i + 1), 'S7 가림판 기둥 (꼬치 Ø3mm)', [cx + dx, fy + 12, 1], 3.2, { memo: '가림판 옆면에 붙임' });
    });
    put(items, 'pm_g7', p + 'pmg7', 'S7 PM-G7 (청정 미세먼지 센서)', [cx, fy + 11, 1], [4.7, 1.2, 3.6], {
      ry: 180, rotOrder: 'XYZ', pin: 'D17 (RX2)',
      memo: 'B 가운데 바닥 위 11cm · 흡기구와 배기구를 가림판 아래에서 열어 둠 · 선은 24번 관통부 125cm'
    });

    var sdpZ = n2(L.outB - 0.9);
    put(items, 'sdp810', p + 'sdp', 'S9 SDP810 (차압 센서)', [18.5, fy + 7.85, sdpZ], [2.8, 2.4, 1.8], {
      ry: 180, rotOrder: 'XYZ', pin: 'I2C D20/21',
      memo: 'B 뒷벽 밖, 호스 구멍 바로 아래 · 노즐 2개가 위(+Y)를 봄 · 목표 차압 +10~15Pa'
    });
    hose(items, p + 'sdp_tube_in', 'S9 SDP810 안쪽 차압 호스 (청정 B)', [
      [19, n2(fy + 8.85), sdpZ], [19, L.senseY, sdpZ], [19, L.senseY, n2(L.outB - 0.2)], [19, L.senseY, n2(zB + 0.4)]
    ], 0.5, 0.4, {
      color: '#7fd0ee', opacity: 0.65, pin: '고압측(+)', matesWith: [p + 'sdp', p === 's_' ? 'w_back_l' : 'cw_back_l'],
      memo: 'B 뒷벽 바닥 위 10cm 구멍으로 청정 구역 압력을 읽음'
    });
    hose(items, p + 'sdp_tube_out', 'S9 SDP810 바깥 기준 호스 (대기)', [
      [18, n2(fy + 8.85), sdpZ], [18, L.senseY, sdpZ], [18, L.senseY, n2(L.outB - 2.6)]
    ], 0.5, 0.4, {
      color: '#7fd0ee', opacity: 0.65, pin: '저압측(−)', matesWith: [p + 'sdp'],
      memo: '방 공기 압력을 읽는 쪽 · 끝을 열어 둠'
    });

    put(items, 'ov5647', p + 'cam', 'OV5647 (모형 카메라)', [0.43, n2(hangY - 0.1), zB + 1.6], [2.5, 2.4, 0.9], {
      ry: 90, rotOrder: 'XYZ', pin: '연결 안 함 (모형)',
      memo: 'B 왼쪽 벽 뒤 위에 붙임 (v6.2는 벽에서 1.1cm 떨어짐) · 전원과 리본을 잇지 않음 (v6.2 결정 74)'
    });

    [
      [1, 4.5, 'D49', -90, -180],
      [2, n2(W - 4.5), 'D4', 90, 0]
    ].forEach(function (lamp) {
      put(items, 'rgbled_yf', p + 'lamp_' + lamp[0], '황색등 ' + lamp[0] + ' (YFROBOT RGBLED)', [lamp[1], hangY, zB + 0.5], [3, 1, 2.2], {
        category: 'actuator', color: '#ffb000', rx: lamp[3], rz: lamp[4], rotOrder: 'XYZ', pin: lamp[2],
        memo: 'B 뒷벽 위쪽 · 빛이 앞(+Z)을 봄 · 소켓이 24번 관통부 쪽 · v6.2보다 1.5cm 바깥 (2번을 S1 바로 위에서 뺌) · 선 90cm'
      });
    });
    put(items, 'ky012', p + 'buzzer', '부저 KY-012 (조치 경보)', [cx, hangY, zB + 0.6], [1.9, 1.2, 1.5], {
      category: 'actuator', color: '#141619', rx: 90, rotOrder: 'XYZ', pin: '파이 GPIO17 (3.3V)',
      memo: 'B 뒷벽 위쪽 가운데, 24번 관통부 바로 위 · 소리 구멍(+Z)이 앞을 봄 · 선 80cm'
    });

    put(items, 'lcd1602_i2c', p + 'lcd_exit', 'LCD1602 #2 (나가기 안내)', [W - 1, fy + 16.1, zF - 4.2], [8, 3.6, 1.9], {
      ry: -90, rotOrder: 'XYZ', pin: 'D47/48',
      memo: '안쪽 문 칸막이의 청정 구역 쪽 · 화면이 안(-X)을 봄 · 모형 RC522 바로 위 · 선은 24번 관통부 110cm'
    });
    put(items, 'rc522', p + 'rfid_mock', '나가기 RFID 모형 (RC522 · 선 없음)', [W - 0.25, fy + 10, zF - 2.2], [6, 4, 0.5], {
      category: 'structure', rx: -90, ry: -90, rotOrder: 'XYZ', pin: '연결 안 함 (모형)',
      memo: '실제 공장이라면 나가는 카드를 대는 자리 · 읽는 것은 조작부의 RC522 #2'
    });
    sidePlate(items, p + 'estop_mock_base', '비상 정지 모형 바탕판 (청정 구역)', [W - 0.25, fy + 5.7, zF - 2.2], [1.7, 1.7, 0.5], {
      color: '#ffd43b', memo: '노란 판 1.7×1.7 · 모형이라 선 없음'
    });
    put(items, 'basic_cyl', p + 'estop_mock_cap', '비상 정지 모형 단추 (Ø11)', [W - 0.65, fy + 5.7, zF - 2.2], [1.1, 0.3, 1.1], {
      category: 'structure', color: '#d92626', rz: 90, memo: '직접 만든 모형 · 연결 안 함'
    });

    put(items, 'gasket_frame', p + 'grommet_24', '24번 케이블 그로밋', [cx, topY(L, 14), L.backZ], [8, 0.6, 3], {
      rx: 90, frameBar: 0.4, color: '#2b303a',
      memo: 'S1 · S6 · S7 · LCD #2 · 안쪽 문 서보 · 황색등 · 부저 선 25가닥 · 선을 넣은 뒤 글루건으로 막음'
    });
  }

  function pushDoorSet(items, L, o) {
    var d = L.spec.door, t = L.t, fy = L.floorTop;
    var outFace = n2(o.x + t / 2);
    items.push(C('hinge_door', {
      id: o.door, name: o.name, x: o.x, y: L.leafY, z: d.z,
      sx: d.leafW, sy: d.leafH, sz: t, rx: 180, ry: -90, openAngle: o.angle,
      material: WHITE, color: MOVING, opacity: 1,
      plainLeaf: true, sealFilm: true, magnet: true, matesWith: [o.wall],
      memo: o.memo + ' · 문짝 4.8×7.4 + 투명 필름 6×8 · 왼쪽(-X)으로 열림 · 바깥면에 자석 Ø10'
    }));
    sidePlate(items, o.sill, o.name + ' 문턱', [o.x, fy + t / 2, d.z], [d.w, t, t], {
      memo: '문 구멍 아래에만 두는 턱 · 지나는 자리 5×7.5'
    });
    put(items, 'servo_sf006c', o.servo, o.name + ' 서보 (SF006C)', [o.x - 1.07, fy + 9.95, d.z - 1.5], [3.25, 2.73, 1.63], {
      rx: -180, ry: -90, rotOrder: 'XYZ', pin: o.pin,
      memo: '문 구멍 위, 경첩 바로 위 · 축이 아래를 봄 · 클러치 서보'
    });
    sidePlate(items, o.reedBase, o.reedName.split(' ')[0] + ' KY-021 5T 받침', [outFace + t / 2, fy + 3.18, d.z + 3.45], [1.5, 1.9, t], {
      color: '#dce4ee', memo: 'KY-021을 5mm 띄워 유리관과 자석 높이를 맞추는 받침 (내 CAD 보완)'
    });
    put(items, 'ky021', o.reed, o.reedName, [outFace + t + 0.3, fy + 3.18, d.z + 3.45], [1.9, 0.6, 1.5], {
      category: 'sensor', color: '#17191e', rx: -180, rz: -90, rotOrder: 'XYZ', pin: o.reedPin,
      memo: '문 구멍 옆, 유리관 높이 12.25 = 자석 높이 · 닫히면 LOW (INPUT_PULLUP) · v6.2보다 1.07cm 내리고 5mm 띄움 · ' + o.reedWire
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
    var lip = s.hepaLip, backZ = n2(L.zB + lip / 2), frontZ = n2(L.zF - lip / 2), rightX = n2(L.W - lip);
    [
      ['left', '왼쪽', 0, lip, 0, L.D],
      ['right', '오른쪽', rightX, L.W, 0, L.D],
      ['front_1', '앞 가운데', 8.05, 11.45, frontZ, lip],
      ['front_2', '앞 오른쪽', 18.55, rightX, frontZ, lip],
      ['back_1', '뒤 왼쪽', lip, 9.95, backZ, lip],
      ['back_2', '뒤 오른쪽', 12.65, rightX, backZ, lip]
    ].forEach(function (b) {
      flatPlate(items, ids.floorLedge + '_' + b[0], '바닥판 받침 틀 ' + b[1], [mid(b[2], b[3]), L.floorBot - L.t / 2, b[4]], [n2(b[3] - b[2]), L.t, b[5]], {
        color: '#c3ccd8', memo: 'B 바닥판을 얹는 폭 10mm 턱 · 플랩 문틀과 플랩 3 서보 자리는 비움'
      });
    });
    items.push(C('floor_panel', {
      id: ids.floor, name: 'B구역 바닥판 (리턴 플랩 3개 타공)',
      x: L.W / 2, y: mid(L.floorBot, L.floorTop), z: 0, sx: L.W, sy: s.perfT, sz: L.D,
      material: 'formax_white_5t', color: '#dfe6f0',
      cutouts: [
        { id: 'c_flap_1', shape: 'rect', u: n2(4.5 - L.W / 2), v: -6.5, w: 6, h: 5, label: '리턴 플랩 1' },
        { id: 'c_flap_2', shape: 'rect', u: n2(15.0 - L.W / 2), v: -6.5, w: 6, h: 5, label: '리턴 플랩 2' },
        { id: 'c_flap_3', shape: 'rect', u: n2(10.5 - L.W / 2), v: 3.5, w: 6, h: 5, label: '리턴 플랩 3' }
      ],
      memo: '동료 v6.2 리턴 플랩 3개 개구부 (6×5cm) · floor_panel v = panelZ - worldZ'
    }));
    /* 리턴 플랩 ×3 + 하부 SG90 서보 ×3 (D27/D38/D39) */
    [
      { idx: 1, name: '리턴 플랩 1 (닫힘)', cx: 4.5, cz: 6.5, open: 0, pin: 'D27' },
      { idx: 2, name: '리턴 플랩 2 (반 열림 45°)', cx: 15, cz: 6.5, open: 45, pin: 'D38' },
      { idx: 3, name: '리턴 플랩 3 (열림 70°)', cx: 10.5, cz: -3.5, open: 70, pin: 'D39' }
    ].forEach(function (fl) {
      var id = p + 'flap_' + fl.idx, tag = '플랩 ' + fl.idx;
      var axisX = n2(fl.cx + 0.3), axisY = n2(L.floorBot - 0.7), a = fl.open * Math.PI / 180;
      var frame = { color: '#c3ccd8', memo: '플랩이 닫히는 틀 · 바닥판 밑에 붙임 (v6.2)' };
      var stop = { color: '#aab6c5', memo: '닫힐 때 플랩의 넓은 쪽이 닿는 턱 · 윗면에 스펀지 띠 2.5mm (v6.2)' };
      flatPlate(items, id, fl.name, [axisX - 0.3 * Math.cos(a), axisY + 0.3 * Math.sin(a), fl.cz], [5.8, 0.5, 4.8], {
        rz: -fl.open, rotOrder: 'XYZ', color: MOVING, opacity: 0.9,
        memo: '동료 v6.2 리턴 플랩 · 축은 가운데에서 3mm 치우침 · 서보 ' + fl.pin + ' 연동으로 차압(+10~15Pa) 조절'
      });
      put(items, 'servo_sg90', p + 'srv_flap_' + fl.idx, '리턴 플랩 ' + fl.idx + ' 서보 (SG90)', [axisX + 0.5, axisY, fl.cz - 4.95], [2.3, 2.9, 1.2], {
        rx: -90, rz: -180, rotOrder: 'XYZ', hornless: true,
        pin: fl.pin, memo: 'B 바닥 밑 리턴 플랩 ' + fl.idx + ' 구동 서보 · 축이 플랩 축과 일직선 · 선은 P-C 구멍으로 나감'
      });
      skewer(items, p + 'flap_axis_' + fl.idx, '플랩 축 (꼬치 Ø3mm)', [axisX, axisY, fl.cz - 0.28], 6.56, {
        rx: 90, matesWith: [id], memo: '플랩 속에 심어 서보 혼과 잇는 축 · 문틀의 축 구멍을 지남'
      });
      [[-1, '왼쪽', '뒤'], [1, '오른쪽', '앞']].forEach(function (k, i) {
        sidePlate(items, id + '_side_' + (i + 1), tag + ' 문틀 ' + k[1], [fl.cx + k[0] * 3.25, L.floorBot - 0.6, fl.cz], [5, 1.2, 0.5], frame);
        plate(items, id + '_end_' + (i + 1), tag + ' 문틀 ' + k[2], [fl.cx, L.floorBot - 0.6, fl.cz + k[0] * 2.75], [7, 1.2, 0.5], Object.assign({}, frame, {
          cutouts: [{ id: 'c_axis', shape: 'circle', u: 0.3, v: -0.1, diameter: 0.4, label: '축 구멍' }]
        }));
        flatPlate(items, id + '_stop_' + (i + 1), tag + ' 스토퍼 ' + k[2], [fl.cx - 1.4, L.floorBot - 1.45, fl.cz + k[0] * 2.55], [2.4, 0.5, 0.9], stop);
      });
      flatPlate(items, id + '_stop_3', tag + ' 스토퍼 끝', [fl.cx - 3.05, L.floorBot - 1.45, fl.cz], [0.9, 0.5, 6], stop);
    });
    items.push(C('gasket_frame', {
      id: ids.gasketLow, name: 'HEPA 하부 폼 패킹',
      x: L.W / 2, y: mid(L.deckTop, L.hepaBot), z: 0, sx: L.hepaW, sy: s.gasketT, sz: L.hepaD,
      frameBar: 0.9, memo: '필터 둘레 우회 누설 방지 · 비실리콘 폼 사용 (MQ-135 보호)'
    }));
    items.push(C('hepa_filter', {
      id: ids.hepa, name: 'HEPA 필터',
      x: L.W / 2, y: mid(L.hepaBot, L.hepaTop), z: 0, sx: L.hepaW, sy: s.hepaT, sz: L.hepaD,
      memo: 'ISO Class 8 이하 청정 유지용 메인 필터 · 300×400×10mm 원판을 재단 · 등급과 실물 두께는 확인 필요'
    }));
    items.push(C('gasket_frame', {
      id: ids.gasketTop, name: 'HEPA 상부 누름 패킹',
      x: L.W / 2, y: mid(L.hepaTop, L.hepaPackTop), z: 0, sx: L.hepaW, sy: s.gasketT, sz: L.hepaD,
      frameBar: 0.9, memo: '필터 누름 틀 · 앞쪽 HEPA 점검판을 떼면 필터 교체 가능'
    }));
    items.push(C('floor_panel', {
      id: ids.fanLedge, name: '팬 판 받침 틀 (5T 2겹)',
      x: L.W / 2, y: n2(L.plateBot - s.fanLedgeT / 2), z: 0, sx: L.W, sy: s.fanLedgeT, sz: L.D,
      material: 'formax_white_5t', color: '#c3ccd8',
      cutouts: [{ id: 'c_fan_ledge', shape: 'rect', u: 0, v: 0, w: L.W - 0.8, h: n2(L.D - s.fanLedgeD * 2), label: '송풍 개구부' }],
      memo: '팬 판과 가습실 다리를 받치는 턱 · 앞뒤 폭 15mm · 팬 판과의 사이에 폼 패킹'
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

  function pushHumidifier(items, L, yA) {
    var D = L.D, half = D / 2;

    [
      ['humid_leg_back', '가습실 다리판 뒤 (5T 2겹)', -1, [{ id: 'c_ffu_wire', shape: 'rect', u: 4, v: n2(-4.05), w: 2, h: 1, label: 'P12 Pro 선 홈' }]],
      ['humid_leg_front', '가습실 다리판 앞 (5T 2겹)', 1, []]
    ].forEach(function (g) {
      plate(items, g[0], g[1], [8, yA(40.35), g[2] * (half - 1.3)], [14, 9.7, 1], {
        color: '#e8d8b0', cutouts: g[3], memo: '팬 판 가운데가 아니라 받침 틀 위에 서서 가습실 무게를 받음'
      });
    });
    sidePlate(items, 'humid_leg_brace', '가습실 다리 가로대 (5T 2겹)', [0.7, yA(42.7), 0], [D - 3.6, 5, 1], {
      color: '#e8d8b0', memo: '다리판 흔들림 막이'
    });

    flatPlate(items, 'humid_drip_pan', '가습실 바깥 물받이 (5T 2겹 + 필름)', [8.1, yA(45.7), 0], [15.8, 1, D - 0.4], {
      color: WET, memo: '안쪽 물받이가 샐 때를 위한 두 번째 겹 · 왼쪽 뒤에 S13'
    });
    [-1, 1].forEach(function (k) {
      plate(items, 'humid_pan_rim_' + (k < 0 ? 'back' : 'front'), '바깥 물받이 턱 ' + (k < 0 ? '뒤' : '앞'), [8.1, yA(46.95), k * (half - 0.45)], [15.8, 1.5, 0.5], { color: WET, memo: '턱 높이 1.5' });
    });
    [['left', '왼쪽', 0.45], ['right', '오른쪽', 15.75]].forEach(function (r) {
      sidePlate(items, 'humid_pan_rim_' + r[0], '바깥 물받이 턱 ' + r[1], [r[2], yA(46.95), 0], [D - 1.4, 1.5, 0.5], { color: WET, memo: '턱 높이 1.5' });
    });
    [-6, 6].forEach(function (z, i) {
      skewer(items, 'humid_tray_skewer_' + (i + 1), '안쪽 물받이 굄대 (꼬치 Ø3mm)', [8.3, yA(46.35), z], 13.8, { rz: 90, memo: '안쪽 물받이를 3mm 띄움' });
    });
    flatPlate(items, 'humid_inner_tray', '가습실 안쪽 물받이 (5T + 필름)', [8.3, yA(46.75), 0], [14.2, 0.5, D - 1.6], {
      color: WET, memo: '물통의 물을 혼자 다 받는 첫 번째 겹 · 약 370mL (v6.2 계산)'
    });
    [-1, 1].forEach(function (k) {
      plate(items, 'humid_tray_rim_' + (k < 0 ? 'back' : 'front'), '안쪽 물받이 턱 ' + (k < 0 ? '뒤' : '앞'), [8.3, yA(47.95), k * (half - 1.05)], [14.2, 1.9, 0.5], { color: WET, memo: '턱 높이 1.9' });
    });
    [['left', '왼쪽', 1.45], ['right', '오른쪽', 15.15]].forEach(function (r) {
      sidePlate(items, 'humid_tray_rim_' + r[0], '안쪽 물받이 턱 ' + r[1], [r[2], yA(47.95), 0], [D - 2.6, 1.9, 0.5], { color: WET, memo: '턱 높이 1.9' });
    });
    [3, 13].forEach(function (x, i) {
      sidePlate(items, 'humid_foot_' + (i + 1), '가습실 받침 띠 ' + (i + 1) + ' (5T 2겹)', [x, yA(48), 0], [D - 3, 2, 1], { memo: '안쪽 물받이 안에서 가습실을 받침' });
    });

    var shell = { color: '#dbe9f5', opacity: 0.5 };
    flatPlate(items, 'humid_box_bot', '가습실 바닥판', [8.25, yA(49.25), 0], [13.5, 0.5, 18], Object.assign({}, shell, {
      cutouts: [[6, 7.9], [11, 7.9], [6, -7.9], [11, -7.9]].map(function (h, i) {
        return { id: 'c_drain_' + (i + 1), shape: 'circle', u: n2(h[0] - 8.25), v: h[1], diameter: 1, label: '흘린 물 구멍 ' + (i + 1) };
      }),
      memo: '흘린 물이 안쪽 물받이로 내려가는 Ø1 구멍 4개'
    }));
    flatPlate(items, 'humid_box_top', '가습실 천장판', [8.25, yA(60.75), 0], [13.5, 0.5, 18], shell);
    plate(items, 'humid_box_back', '가습실 뒷판', [8.25, yA(55), -8.75], [13.5, 11, 0.5], Object.assign({}, shell, {
      cutouts: [{ id: 'c_humid_fan_wire', shape: 'circle', u: -3.5, v: 4.4, diameter: 0.8, label: '가습실 팬 선' }],
      memo: '팬 선 구멍 Ø0.8은 v6.2 표에 없어 추가 · 선은 P-A 구멍으로 나감'
    }));
    put(items, 'acrylic_wall', 'humid_box_front', '가습실 앞판 (아크릴 3T)', [8.25, yA(55), 8.85], [13.5, 11, 0.3], {
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.18,
      cutouts: [{ id: 'c_chute', shape: 'rect', u: 3.95, v: -0.9, w: 3.8, h: 3, label: '물길 구멍' }],
      memo: '물통의 채움 선(빨간 테이프)이 앞에서 보임 · 투명이라 확인 창 7×10을 따로 내지 않음'
    });
    sidePlate(items, 'humid_box_left', '가습실 왼판 (팬 구멍)', [1.75, yA(55), 0.1], [17.2, 11, 0.5], Object.assign({}, shell, {
      cutouts: [{ id: 'c_humid_fan', shape: 'circle', u: 0.1, v: 1, diameter: 7.2, label: '가습실 팬 구멍' }],
      memo: '팬이 왼쪽 벽과의 틈에서 공기를 빨아들임'
    }));
    sidePlate(items, 'humid_box_right', '가습실 오른판 (문 구멍)', [14.75, yA(55), 0.1], [17.2, 11, 0.5], Object.assign({}, shell, {
      cutouts: [{ id: 'c_humid_door', shape: 'rect', u: 0.1, v: -1, w: 10, h: 8, label: '가습실 문 구멍' }],
      memo: '문 구멍 둘레에 스펀지 띠를 붙여 닫았을 때 습한 공기가 새지 않게 함'
    }));

    put(items, 'water_tub', 'humid_water_tray', '가습실 물통 (이음매 없는 통)', [9.3, yA(50.6), 0], [10.2, 2.2, 14.5], {
      category: 'actuator', color: '#cfe8ff', fillH: 1.6, pin: '비전기 기구물',
      memo: '빨간 채움 선까지 약 200mL · 물 채우는 구멍으로 손으로 부음'
    });
    [5.5, 3.8, 2.1, 0.4, -1.3, -3.0, -4.7, -6.4].forEach(function (wz, wi) {
      put(items, 'humid_wick', 'humid_wick_' + (wi + 1), '가습 심지 ' + (wi + 1), [9.3, yA(54.7), wz], [9.6, 10, 0.8], {
        matesWith: ['humid_water_tray'],
        memo: '기화식 부직포+면필터 심지 8장 · 바람과 나란히 1.7cm 간격 · 맨 앞 1.1cm는 물이 떨어지는 자리'
      });
    });
    put(items, 'fan_80_12v', 'fan_humid', '가습실 12V 팬 (80×80mm)', [3.06, yA(56), 0], [8, 2, 8], {
      rx: 90, rz: 90, rotOrder: 'XYZ', flowArrow: false,
      pin: 'D6 AOD4184 #3 (12V)', memo: '가습실 문이 열려 있을 때만 켬 · 심지 사이로 +X 방향 · 선은 P-A 구멍으로 140cm'
    });
    sidePlate(items, 'humid_door', '가습실 문 (열림 40°)', [18.71, yA(55.17), 0], [12, 10, 0.5], {
      rx: -40, color: MOVING, opacity: 0.9,
      memo: '위쪽 경첩, 바깥으로 열림 · 습한 공기를 아래 팬 쪽으로 돌리는 유도판 · 서보 D30'
    });
    put(items, 'servo_sg90', 'srv_humid_door', '가습실 문 서보 (SG90)', [15.6, yA(59.5), -7.58], [2.3, 2.9, 1.2], {
      rx: 90, ry: -90, rotOrder: 'XYZ', pin: 'D30', memo: '가습실 오른판에 붙임 · 축이 문 경첩과 나란함 · 선은 P-A 구멍으로 135cm'
    });

    flatPlate(items, 'fill_chute', '물길 바닥 (얇게 깎은 판 + 필름)', [12.2, yA(52.53), 8.15], [3.6, 0.2, 3.74], {
      rx: -27.94, color: WET, memo: '물 채우는 구멍 → 물통 · 28° 기울임 · 가습실 앞판에만 붙임 · v6.2보다 3mm 낮춰 앞판 구멍과 맞춤'
    });
    [-1.7, 1.7].forEach(function (dx, i) {
      sidePlate(items, 'fill_chute_rim_' + (i + 1), '물길 옆 턱 ' + (i + 1), [12.2 + dx, yA(52.53) + 0.5 * Math.cos(27.94 * Math.PI / 180), 8.15 - 0.5 * Math.sin(27.94 * Math.PI / 180)], [3.74, 0.8, 0.2], {
        rx: -27.94, rotOrder: 'XYZ', color: WET, memo: '물이 옆으로 넘치지 않게 함'
      });
    });
    plate(items, 'fill_lid', '물 채우는 구멍 뚜껑', [12.2, yA(55), L.outF + 0.25], [5.4, 4.4, 0.5], {
      color: MOVING, memo: '구멍 4×3을 덮음 · 안쪽 둘레에 스펀지 띠 · 물을 채울 때만 뺌'
    });
    put(items, 'basic_box', 'fill_lid_knob', '물 채우는 구멍 손잡이', [12.2, yA(55), L.outF + 0.9], [2.4, 0.6, 0.8], {
      category: 'structure', color: '#2b303a', memo: '뚜껑 손잡이'
    });
  }

  function pushKits(items, L, xA, yA) {
    var s = L.spec;
    var kit = [s.peltier.w, s.peltier.h, s.peltier.d];

    put(items, 'peltier_kit_ch1', 'peltier_dehum', '제습 키트 (JK-A-CH1)', [xA(39.4), L.kitDryY, 0], kit, {
      category: 'actuator', ry: -90, rotOrder: 'XYZ', color: '#4dabf7', pin: 'D3 (TEC) · D7 (작은 팬)',
      matesWith: ['w_right_t', 'w_right_t_in', 'dehum_duct_1', 'dehum_duct_2', 'dehum_duct_3', 'dehum_eave', 'drip_tray_rim_2', 's_ntc1'],
      memo: '차가운 작은 방열판이 안, 뜨거운 큰 방열판과 팬이 밖 · 핀이 세로라 물방울이 아래로 흐름'
    });
    [-2.35, 2.35].forEach(function (z, i) {
      plate(items, 'dehum_duct_' + (i + 1), '제습 통로 ' + (i ? '앞' : '뒤') + ' 판', [xA(36.85), yA(62), z], [2.3, 7, 0.5], {
        memo: '핀만 좁게 감싸는 굴뚝 · 위아래는 열어 둠'
      });
    });
    sidePlate(items, 'dehum_duct_3', '제습 통로 왼쪽 판 (작은 팬 위)', [xA(35.45), yA(64.28), 0], [5.2, 2.45, 0.5], { memo: '작은 팬 바로 위를 막아 핀 사이로만 바람이 지나게 함' });
    put(items, 'basic_box', 'dehum_eave', '필름 처마 (투명 필름)', [xA(37.25), yA(56.82), 0], [2, 0.1, 7.6], {
      category: 'structure', color: '#bfe3ff', opacity: 0.6, rz: 37, matesWith: ['drip_tray_rim_2'],
      memo: '벽 구멍을 타고 온 물을 물받이로 떨어뜨림 · v6.2의 2.2cm는 벽과 겹쳐 2.0cm로 줄이고 구멍 아래 모서리에 걸침'
    });
    flatPlate(items, 'dehum_shield', '더운 바람 가림판', [xA(42), yA(69.5), 0], [6, 0.5, 12], { memo: '제습 키트의 더운 바람이 외기 문으로 들어가지 않게 옆으로 돌림' });
    [-5.75, 5.75].forEach(function (z, i) {
      plate(items, 'dehum_shield_leg_' + (i + 1), '더운 바람 가림판 받침 ' + (i + 1), [xA(40.5), yA(68.5), z], [3, 1.5, 0.5], { memo: '오른벽 바깥면에 붙임' });
    });

    var rad = 5 * Math.PI / 180, cos5 = Math.cos(rad), sin5 = Math.sin(rad);
    function onTray(lx, ly, lz) {
      return [xA(30.8) + lx, yA(54.5) + ly * cos5 - lz * sin5, 2.06 + ly * sin5 + lz * cos5];
    }
    var tilt = { rx: 5, rotOrder: 'XYZ', color: WET };
    flatPlate(items, 'w_drip_tray', '막이판 서랍 물받이 (5° 경사)', onTray(0, 0, 0), [13.6, 0.4, 16.5], Object.assign({}, tilt, {
      memo: '제습 통로 아래 · 앞으로 5° 기울임 · 필름 한 장을 깖 · 앞 끝에는 턱이 없음'
    }));
    [-6.6, 6.6].forEach(function (lx, i) {
      sidePlate(items, 'drip_tray_rim_' + (i + 1), '막이판 서랍 옆 턱 ' + (i + 1), onTray(lx, 0.8, -0.06), [16.38, 1.2, 0.4], Object.assign({}, tilt, { memo: '턱 높이 1.2' }));
    });
    plate(items, 'drip_tray_rim_3', '막이판 서랍 뒤 턱', onTray(0, 0.8, -8.05), [12.8, 1.2, 0.4], Object.assign({}, tilt, { memo: '턱 높이 1.2' }));
    sidePlate(items, 'dehum_baffle', '제습 물방울 막이판', onTray(-5.8, 2.7, 0), [15.5, 5, 0.4], Object.assign({}, tilt, {
      memo: '물방울이 FFU 팬 쪽으로 튀는 것을 막음 · 서랍에 붙어 함께 빠짐'
    }));
    put(items, 'acrylic_wall', 'drip_tray_front', '막이판 서랍 앞판 (아크릴 3T)', [xA(30.8), yA(56.18), L.outF + L.ta / 2], [14.6, 7.5, L.ta], {
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.3,
      cutouts: [{ id: 'c_drain', shape: 'circle', u: 5.4, v: -2.3, diameter: 0.9, label: '배수 호스 구멍' }],
      memo: 'v6.2의 높이 3.5로는 5cm 막이판이 못 빠져서 7.5로 키움 · 투명이라 통로가 보임'
    });
    [[24.6, '왼쪽'], [37.7, '오른쪽']].forEach(function (r, i) {
      sidePlate(items, 'drip_rail_' + (i + 1), '막이판 서랍 레일 ' + r[1], onTray(r[0] - 30.8, -0.45, -0.15), [16, 0.5, 0.6], { rx: 5, rotOrder: 'XYZ', color: '#c3ccd8', memo: i ? '오른벽 안쪽에 붙임' : '받침 기둥 2개 위에 붙임' });
    });
    [[-5, 54.38], [7.5, 53.28]].forEach(function (g, i) {
      plate(items, 'dehum_leg_' + (i + 1), '막이판 서랍 받침 기둥 ' + (i + 1), [xA(24.6), mid(L.plateTop, yA(g[1])), g[0]], [0.8, n2(yA(g[1]) - L.plateTop), 0.8], { color: '#c3ccd8', memo: '중단 칸막이(M5) 바로 오른쪽에 섬' });
    });

    hose(items, 'pipe_drain', '응결수 배수 호스 Ø9', [
      [xA(36.2), yA(53.88), L.outF], [xA(36.2), yA(53.88), L.outF + 0.8], [xA(36.2), yA(53.88), L.outF + 1.9], [xA(50), 29, 15], [xA(50), 2.5, 15]
    ], 0.9, 1.5, {
      color: '#16a34a', opacity: 0.85, pin: '호스', matesWith: ['bottle_drain', 'w_drip_tray'],
      memo: '서랍의 가장 낮은 앞 구석 → 응결수 병 · 계속 내리막 · 끝을 물에 1.2cm 담가 공기가 거꾸로 들어오지 않게 함'
    });
    put(items, 'water_bottle', 'bottle_drain', '응결수 병 500ml', [xA(50), 10.8, 15], [6.5, 21, 6.5], { memo: '처음에 물 3cm를 넣음 · 뚜껑에 호스 구멍과 공기 구멍' });
    flatPlate(items, 'bottle_tray', '응결수 병 쟁반', [xA(50), 0.25, 15], [8, 0.5, 8], { color: WET, memo: '안쪽에 필름 한 장' });
    [-1, 1].forEach(function (k, i) {
      plate(items, 'bottle_tray_rim_' + (i + 1), '응결수 병 쟁반 턱 ' + (k < 0 ? '뒤' : '앞'), [xA(50), 1.25, 15 + k * 3.75], [8, 1.5, 0.5], { color: WET, memo: '턱 높이 1.5' });
      sidePlate(items, 'bottle_tray_rim_' + (i + 3), '응결수 병 쟁반 턱 ' + (k < 0 ? '왼쪽' : '오른쪽'), [xA(50) + k * 3.75, 1.25, 15], [7, 1.5, 0.5], { color: WET, memo: '턱 높이 1.5' });
    });

    put(items, 'peltier_kit_ch1', 'peltier_heat', '재가열 키트 (JK-A-CH1)', [xA(37.6), L.kitHeatY, 0], kit, {
      category: 'actuator', ry: 90, rz: 90, rotOrder: 'XYZ', color: '#f0907a', pin: 'D5 (TEC)',
      matesWith: ['w_right_t', 'w_right_t_in', 'dew_tray', 'dew_tray_rim_1', 'dew_tray_rim_2', 'dew_tray_rim_3', 's_ntc2'],
      memo: '뜨거운 큰 방열판이 안, 차가운 작은 방열판이 밖 · 90° 돌려 핀이 가로 · 더운 바람이 앞뒤로 나가 위의 물받이를 데우지 않음 · 최대 30%'
    });
    flatPlate(items, 'dew_tray', '재가열 키트 이슬 받이', [xA(41.25), yA(40.75), 0], [4.5, 0.5, 8], { color: WET, memo: '바깥 작은 방열판에 맺힌 이슬이 LCD #3과 RC522 #1로 떨어지지 않게 받음' });
    [-1, 1].forEach(function (k, i) {
      plate(items, 'dew_tray_rim_' + (i + 1), '이슬 받이 턱 ' + (k < 0 ? '뒤' : '앞'), [xA(41.25), yA(41.25), k * 3.75], [4.5, 0.5, 0.5], { color: WET, memo: '턱 높이 0.5' });
      sidePlate(items, 'dew_tray_rim_' + (i + 3), '이슬 받이 턱 ' + (k < 0 ? '왼쪽' : '오른쪽'), [xA(41.25) + k * 2, yA(41.25), 0], [7, 0.5, 0.5], { color: WET, memo: '턱 높이 0.5' });
    });

    put(items, 'ntc_bead', 's_ntc1', 'S11 NTC (제습 방열판 온도 센서)', [xA(38.1), yA(59.4), 2.95], [0.6, 0.6, 0.6], {
      category: 'sensor', color: '#1b1e23', pin: 'A0',
      memo: '제습 키트 작은 방열판의 볼트 탭에 붙임 · 얼음과 팬 멈춤을 알아챔 · 선은 P-K4 구멍 110cm'
    });
    put(items, 'ntc_bead', 's_ntc2', 'S12 NTC (재가열 방열판 온도 센서)', [xA(37.65), yA(42), 4.95], [0.6, 0.6, 0.6], {
      category: 'sensor', color: '#1b1e23', pin: 'A1',
      memo: '재가열 키트 큰 방열판 옆면에 붙임 · 과열을 알아챔 · 선은 P-K7 구멍 100cm'
    });
  }

  function pushAirShower(items, L) {
    var s = L.spec, sh = s.shower, t = L.t, cx = L.dX, cy = L.showerY;
    var outer = n2(sh.inner + t * 2), edge = n2(sh.inner / 2 + t / 2);

    [
      ['as_inner', '에어샤워 안쪽 통', L.showerInnerZ, sh.innerDepth, '바람이 노즐 벽 전체로 퍼지는 2cm 공간'],
      ['as_frame', '에어샤워 필터 틀', L.showerFrameZ, sh.frameT, '마스크 필터를 끼우는 틀 · 앞뒤 이음매는 글루건으로 막음'],
      ['as_outer', '에어샤워 바깥 통', L.showerOuterZ, sh.outerDepth, 'P12 Pro가 뒤에 들어가는 통 · 필터를 갈 때 뒤로 뺌']
    ].forEach(function (b) {
      flatPlate(items, b[0] + '_top', b[1] + ' 위', [cx, cy + edge, b[2]], [outer, t, b[3]], { opacity: 0.65, memo: b[4] });
      flatPlate(items, b[0] + '_bot', b[1] + ' 아래', [cx, cy - edge, b[2]], [outer, t, b[3]], { opacity: 0.65, memo: b[4] });
      sidePlate(items, b[0] + '_left', b[1] + ' 왼쪽', [cx - edge, cy, b[2]], [b[3], sh.inner, t], { opacity: 0.65, memo: b[4] });
      sidePlate(items, b[0] + '_right', b[1] + ' 오른쪽', [cx + edge, cy, b[2]], [b[3], sh.inner, t], { opacity: 0.65, memo: b[4] });
    });
    var stopZ = n2(L.outB - sh.innerDepth - sh.frameT - 1), stopEdge = n2(sh.inner / 2 - t / 2);
    [-1, 1].forEach(function (k) {
      flatPlate(items, 'as_stop_' + (k < 0 ? 'bot' : 'top'), '팬 앞 받침 띠 ' + (k < 0 ? '아래' : '위'), [cx, cy + k * stopEdge, stopZ], [sh.inner, t, 2], { memo: '팬과 필터 사이를 2cm 벌림' });
      sidePlate(items, 'as_stop_' + (k < 0 ? 'left' : 'right'), '팬 앞 받침 띠 ' + (k < 0 ? '왼쪽' : '오른쪽'), [cx + k * stopEdge, cy, stopZ], [2, n2(sh.inner - t * 2), t], { memo: '팬과 필터 사이를 2cm 벌림' });
    });
    put(items, 'mask_filter', 'hepa_airshower', '에어샤워 마스크 필터 (덴탈 마스크 한 장)', [cx, cy, L.showerMaskZ], [sh.inner, sh.maskT, sh.inner], {
      category: 'actuator', color: '#eef6fb', rx: 90, pin: '패시브',
      memo: '팬이 미는 쪽에 평평하게 끼움 · 구멍에서 약 1.6~1.9m/s (v6.2 계산)'
    });
    put(items, 'fan_120', 'fan_airshower', '에어샤워 팬 (P12 Pro #3)', [cx, cy, L.showerFanZ], [s.fan.w, s.fan.h, s.fan.d], {
      rx: -90, flowArrow: false, cableStub: false, pin: 'D12 PWM', memo: '뒷벽 밖 상자 맨 바깥 · 팬 → 마스크 → 노즐 25개 → 서는 자리 · TACH D2'
    });
    [-3.5, 3.5].forEach(function (dy, i) {
      skewer(items, 'as_guard_' + (i + 1), '팬 막음 꼬치 (Ø3mm)', [cx, cy + dy, n2(L.outB - L.showerDepth - 0.15)], 13.2, { rz: 90, memo: '팬이 뒤로 빠지지 않게 하고 손가락을 막음' });
    });
    var legH = n2(cy - edge - t / 2);
    [-5.6, 5.6].forEach(function (dx, i) {
      sidePlate(items, 'as_leg_' + (i + 1), '팬 상자 다리판 ' + (i ? '오른쪽' : '왼쪽') + ' (5T 2겹)', [cx + dx, legH / 2, L.showerOuterZ], [sh.outerDepth, legH, 1], { memo: '책상에서 팬 상자를 받침' });
    });
    plate(items, 'as_leg_brace', '팬 상자 다리 가로대 (5T 2겹)', [cx, 3, L.showerOuterZ], [10.2, 3, 1], { memo: '다리판 흔들림 막이' });

    [[-1, '왼쪽', L.dL + 0.5], [1, '오른쪽', L.dR - 0.5]].forEach(function (b, i) {
      sidePlate(items, 'd_floor_rail_' + (i + 1), 'D 바닥 받침 ' + b[1] + ' (5T 2겹)', [b[2], L.floorBot - 0.5, 0], [L.D - 0.4, 1, 1], { memo: '에어샤워실 바닥판을 양옆에서 받침' });
    });
    sidePlate(items, 'd_floor_rib', 'D 바닥 받침 가운데 (5T 2겹)', [cx, mid(L.baseTop, L.floorBot), -1.4], [L.D - 3.2, n2(L.floorBot - L.baseTop), 1], { memo: '바닥 처짐 막기 · 앞 3cm는 조작부 선이 지나는 자리' });

    [
      ['rear', '뒤', -7.4, 12.4, 4, 8, [-0.667, 0.667]],
      ['front', '앞', 7.7, 11.9, 3.4, 7, [0]]
    ].forEach(function (g) {
      var gy = n2(L.floorTop + g[3] - 8);
      g[6].forEach(function (dz, i) {
        skewer(items, 'grille_' + g[0] + '_bar_' + (i + 1), '배기 그릴 살 ' + g[1] + ' (꼬치 Ø3mm)', [L.outR - t / 2, gy, g[2] + dz], g[5], { memo: '그릴 구멍에 세로로 끼움' });
      });
      put(items, 'mask_filter', 'grille_' + g[0] + '_mask', '배기 그릴 겉감 ' + g[1] + ' (마스크 겉감 한 겹)', [L.outR + 0.05, gy, g[2]], [g[5] + 0.6, 0.1, g[4] + 0.6], {
        category: 'structure', color: '#cfe8ff', rz: -90, memo: '그릴보다 사방 0.3cm 넓게 바깥면에 붙임 · 가운데 필터와 안감은 뺌'
      });
    });
    put(items, 'basic_box', 'd_stand_mark', '서는 자리 표시 (스티커)', [L.dL + 2.6, L.floorTop + 0.05, 0.5], [4, 0.1, 4.5], {
      category: 'structure', color: '#ffd43b', memo: '사람 모형이 서는 4×4.5 자리 · S10이 보는 곳 · 바깥문이 닿지 않음'
    });

    flatPlate(items, 's_us_shelf', 'S10 선반', [L.dL + 2.9, L.floorTop + 2.75, L.zF - 0.925], [5.8, 0.5, 1.25], {
      memo: '초음파 면 앞으로 나오지 않게 깊이를 1.7에서 1.25로 줄임 · 앞판과 3mm 벌려 핀과 커넥터가 내려감'
    });
    sidePlate(items, 's_us_post', 'S10 선반 받침', [L.dL + 5.55, L.floorTop + 1.25, L.zF - 0.925], [1.25, 2.5, 0.5], { memo: '선반을 오른쪽으로 늘린 만큼 바닥에서 받침' });
    put(items, 'hcsr04', 's_us', 'S10 HC-SR04 (에어샤워 재실 센서)', [L.dL + 3.5, L.floorTop + 4, L.zF - 0.8], [4.5, 2, 1.5], {
      ry: 180, rotOrder: 'XYZ', pin: 'D34/35', matesWith: ['s_us_shelf'],
      memo: 'D 바닥 위 4cm · 초음파 면(-Z)이 서는 자리를 봄 · S15 기판 메아리를 줄이려고 v6.2보다 오른쪽으로 0.9cm · 선은 P-D 구멍 95cm'
    });
    put(items, 'estop_button', 'btn_estop_mock', '비상 정지 버튼 모형 (에어샤워실)', [L.dL + 0.63, L.floorTop + 10.2, L.zF - 2], [3, 1.5, 2.2], {
      category: 'structure', rx: -180, rz: -90, rotOrder: 'XYZ', pin: '연결 안 함 (모형)',
      memo: '안쪽 문 옆 칸막이 · 단추가 에어샤워실(+X)을 봄'
    });
  }

  function pushDoorway(items, L) {
    var zP = n2(L.zF + L.t), y = 4;
    plate(items, 'w_ctrl_panel', '조작부 판 (에어샤워실 바닥 아래 정면)', [mid(L.partX, L.outR), L.seamFloor / 2, L.zF + L.t / 2], [L.outR - L.partX, L.seamFloor, L.t], {
      color: '#f1f3f5',
      cutouts: [
        { id: 'c_rfid2', shape: 'rect', u: n2(L.dX - 1.15 - mid(L.partX, L.outR)), v: n2(y - L.seamFloor / 2), w: 0.5, h: 2.2, label: 'RC522 #2 선 구멍' },
        { id: 'c_estop', shape: 'rect', u: n2(L.dX + 1.1 - mid(L.partX, L.outR)), v: n2(2.15 - L.seamFloor / 2), w: 1.2, h: 0.5, label: '비상 정지 버튼 선 구멍' },
        { id: 'c_touch', shape: 'rect', u: n2(L.dX + 4.5 - mid(L.partX, L.outR)), v: n2(2.3 - L.seamFloor / 2), w: 1.0, h: 0.5, label: '터치 센서 선 구멍' }
      ],
      memo: '[L 하단] RC522 #2 · 비상 정지 버튼 · 터치 센서를 모으는 판 · 구멍은 실물을 대 보고 확정'
    });
    put(items, 'rc522', 's_rfid_2', 'RC522 #2 (나가기 RFID 리더)', [L.dX - 3.5, y, zP + 0.25], [6, 4, 0.5], {
      rz: 90, rotOrder: 'XYZ', pin: '파이 GPIO7 (CE1)',
      memo: '조작부 맨 왼쪽 · 안테나 면(+Z)이 앞 · 6가닥은 24-3 구멍으로 #1에서 이음 55cm, CE1은 24-2 구멍 65cm'
    });
    put(items, 'estop_button', 'btn_estop_out', '비상 정지 시연 버튼 (YFROBOT A2)', [L.dX + 1.1, y, zP + 0.63], [3, 1.5, 2.2], {
      rx: 90, ry: 90, rotOrder: 'XYZ', pin: 'D33', memo: '조작부 두 번째 · 단추(+Z)가 앞 · LOW = 누름 · 선은 24-2 구멍 60cm'
    });
    put(items, 'touch_smartkit', 's_touch', '터치 SMARTKIT (황색등 전환 센서)', [L.dX + 4.5, y, zP + 0.45], [2.4, 0.9, 2], {
      category: 'sensor', color: '#1c5fb0', rx: 90, ry: 90, rotOrder: 'XYZ', pin: 'D37', memo: '조작부 세 번째 · 손대면 황색등이 켜지고 꺼짐 · 선은 24-2 구멍 60cm'
    });
    put(items, 'rc522', 's_rfid', 'RC522 #1 (들어가기 RFID 리더)', [L.outR + 0.25, L.floorTop + 11.3, L.zF - 4], [6, 4, 0.5], {
      rx: 90, ry: 90, rotOrder: 'XYZ', pin: '파이 SPI (CE0)',
      memo: '바깥문 옆 바깥면 · 안테나 면(+X)이 밖 · LCD #3 바로 아래, 앞 배기 그릴 위 · 선 60cm'
    });
    put(items, 'lcd1602_i2c', 'lcd_enter', 'LCD1602 #3 (들어가기 안내)', [L.outR + 1, L.floorTop + 16.6, L.zF - 4], [8, 3.6, 1.9], {
      ry: 90, rotOrder: 'XYZ', pin: 'D31/32', memo: '바깥문 옆 바깥면 · 화면이 밖(+X)을 봄 · 백팩 두께만큼 2×3.6 받침으로 띄움 · 선 65cm'
    });
  }

  function pushControlBox(items, L) {
    function X(v) { return n2(L.outR + v - 39); }
    flatPlate(items, 'ctrl_shelf_bot', '제어부 아래층 판', [X(54), 0.25, -15], [20, 0.5, 12], { color: '#dfe6f0', memo: '오른쪽 뒤, 물과 떨어진 자리' });
    flatPlate(items, 'ctrl_shelf_top', '제어부 위층 판', [X(54), 5.5, -15], [20, 0.5, 12], { color: '#dfe6f0', memo: '제어부 2층 선반' });
    [
      [44.3, -20.7], [63.7, -20.7], [44.3, -9.3], [63.7, -9.3]
    ].forEach(function (cp, ci) {
      plate(items, 'ctrl_post_' + (ci + 1), '제어부 기둥 ' + (ci + 1), [X(cp[0]), 2.875, cp[1]], [0.5, 4.75, 0.5], { color: '#c3ccd8', memo: '아래층과 위층 사이' });
    });
    put(items, 'control_box', 'ctrl_box', '제어부 외곽 (20×12×11)', [X(54), 5.5, -15], [20, 11, 12], {
      opacity: 0.14, ignoreHit: true, memo: '제어부가 차지하는 자리 표시 (실물 상자 없음) · 물이 지나는 곳과 분리'
    });
    put(items, 'arduino_mega', 'ctrl_mega', 'Arduino Mega 2560', [X(49.6), 6.4, -12], [10.15, 1.26, 5.33], { pin: 'USB Serial', memo: '센서 수집과 제어 (제어부 위층)' });
    put(items, 'mega_sensor_shield_v2', 'ctrl_mega_shield', 'Mega Sensor Shield V2.0', [X(49.6), 8.0, -12], [10, 2, 5.8], { pin: 'Mega 적층', memo: 'V·G·S 헤더 확장 쉴드' });
    put(items, 'rpi4', 'ctrl_pi', 'Raspberry Pi 4 (관제)', [X(59.3), 6.73, -12], [8.5, 1.95, 5.6], { pin: '5V 3A', memo: '관제 화면, S1, RC522 #1·#2, 부저 (제어부 위층)' });
    put(items, 'sensor_rail_5v', 'ctrl_sensor_rail', '5V 2A 센서 레일 (MB-102)', [X(53.25), 6.2, -17.8], [16.5, 0.9, 5.5], { pin: '5V 2A', memo: '센서와 LCD 2개의 5V' });
    flatPlate(items, 'ctrl_bb_shelf', '미니 브레드보드 받침', [X(41.6), 5.5, -12], [4.8, 0.5, 5], { color: '#dfe6f0', memo: '위층 판 왼쪽에 덧댄 판' });
    put(items, 'mini_breadboard_170', 'ctrl_mini_bb', '미니 브레드보드 170구 (NTC 10kΩ×2)', [X(41.6), 6.2, -12], [3.5, 0.9, 4.6], { pin: 'A0/A1', memo: 'S11·S12 분압 저항 자리' });
    put(items, 'fan_board_12v', 'ctrl_fan_board', '12V 5A 팬 보드 (만능기판 #2)', [X(49.1), 1.25, -17.2], [9, 1.5, 7], { pin: '12V 5A', memo: 'FFU·에어샤워·가습실 팬 분배 보드' });
    put(items, 'servo_board_5v', 'ctrl_servo_board', '5V 3A 서보 보드 (만능기판 #1)', [X(58.9), 1.25, -17.2], [9, 1.5, 7], { pin: '5V 3.1A', memo: '서보 7개 분배 보드' });
    [
      [1, 46.1, 'D3 제습 TEC'], [2, 49.4, 'D5 재가열 TEC'], [3, 52.7, 'D6 가습실 팬'], [4, 56.0, 'D7 제습 작은 팬']
    ].forEach(function (mf) {
      put(items, 'mosfet_hw532', 'ctrl_mosfet_' + mf[0], 'AOD4184 #' + mf[0] + ' (' + mf[2] + ')', [X(mf[1]), 1.1, -11.3], [3.4, 1.2, 1.7], {
        ry: -90, pin: mf[2], memo: '90° 돌려 4개를 한 줄로 둠 · v6.2의 4번은 퓨즈 자리와 겹쳐 옮김'
      });
    });
    put(items, 'fuse_block_12v', 'ctrl_fuse_block', '12V 10A 퓨즈·레버 분배', [X(60.8), 1.3, -11.4], [5.4, 1.6, 3.2], { pin: '12V 10A', memo: 'ATO 7.5A와 2A 퓨즈, PCT 레버 커넥터' });
    plate(items, 'ctrl_led_plate', '상태 표시등 받침판', [X(62.6), 8.125, -8.75], [2.4, 5.75, 0.5], { memo: '위층 판 앞 모서리에 붙임 · 파이의 단자 자리를 피함' });
    put(items, 'rgb_led', 'ctrl_led', '상태 표시등 (RGB LED)', [X(62.6), 9.9, -7.8], [2.4, 1.26, 2], { rx: 90, rotOrder: 'XYZ', pin: 'D41~D43', memo: '제어부 앞면 · 정상, 주의, 정지 색 표시' });
  }

  function buildModularCleanroom() {
    var L = layout();
    var s = L.spec;
    var t = L.t;
    var W = L.W, D = L.D;
    var items = [];
    var white = WHITE;
    var rightX = n2(L.dR + t / 2);
    function yA(v) { return n2(L.plateTop + v - 35.5); }
    function xA(v) { return n2(L.aR + v - 38); }
    function yB(v) { return n2(L.floorTop + v - 8); }

    /* --- 1. 구조 · 벽체 (동료 v6.2 배치 · 내 L/M/T 3단 외벽) --- */
    items.push(C('floor_panel', {
      id: 'w_floor_base', name: '하부 베이스 바닥판',
      x: L.outX, y: t / 2, z: L.shellZ, sx: L.outW, sy: t, sz: L.shellD,
      material: 'formax_dark_5t', color: '#3b4452', memo: '전체 하부 기밀 바닥판'
    }));
    items.push(C('floor_panel', {
      id: 'w_floor_d', name: 'D구역 에어샤워 바닥판',
      x: L.dX, y: L.floorTop - t / 2, z: 0, sx: s.airshowerW, sy: t, sz: D,
      material: white, color: '#dfe6f0',
      memo: '구멍 없는 평평한 바닥 (B구역 바닥판 윗면과 같은 높이 Y=8.0)'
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
        { id: 'c_intake', shape: 'rect', u: n2(L.intakeX - L.outX), v: L.shellZ, w: s.intake, h: s.intake, label: '외기 흡입구' }
      ],
      memo: '외기 필터 카세트 12×12가 밑에서 받치는 10×10 흡입구'
    }));

    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_back_l', name: 'L2 뒷벽 하단', x: L.outX, z: L.backZ, sx: L.outW, sz: t,
      cutouts: function (y) {
        var list = [
          grommetCutout(L, L.outX, y),
          sdpBackCutout(L, L.outX, y),
          { id: 'c_cable_24_2', shape: 'rect', u: n2(L.dX + 3 - L.outX), v: n2(2.5 - y), w: 3, h: 2, label: '24-2번 조작부 선 구멍' },
          { id: 'c_cable_pd', shape: 'rect', u: n2(L.dX + 4 - L.outX), v: n2(yB(22) - y), w: 2, h: 1, label: 'P-D 선 구멍' },
          { id: 'c_cable_pc', shape: 'rect', u: n2(W / 2 - L.outX), v: n2(4 - y), w: 2, h: 1, label: 'P-C 선 구멍' }
        ];
        for (var j = 0; j < 5; j++) {
          for (var i = 0; i < 5; i++) {
            list.push({ id: 'c_nozzle_' + (j * 5 + i + 1), shape: 'circle', u: n2(L.dX - 5.1 + i * 1.8 - L.outX), v: n2(L.showerY - 5 + j * 2.5 - y), diameter: 1, label: '노즐 ' + (j * 5 + i + 1) });
          }
        }
        return list;
      },
      memo: 'B 청정 구역 + D 에어샤워 + C 리턴 뒷벽 · 에어샤워 노즐 Ø1 25개(가로 1.8, 세로 2.5 간격)'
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
          { id: 'c_out_door', shape: 'rect', u: -s.door.z, v: n2(L.doorY - y), w: s.door.w, h: s.door.h, label: '바깥문' },
          { id: 'c_exhaust_1', shape: 'rect', u: 7.4, v: n2(yB(12.4) - y), w: 4.0, h: 8.0, label: '에어샤워 배기 그릴 뒤' },
          { id: 'c_exhaust_2', shape: 'rect', u: -7.7, v: n2(yB(11.9) - y), w: 3.4, h: 7.0, label: '에어샤워 배기 그릴 앞' },
          { id: 'c_cable_24_3', shape: 'rect', u: -5.2, v: n2(4 - y), w: 2, h: 1, label: '24-3번 RC522 이음 선 구멍' }
        ];
      },
      memo: '바깥문 구멍 5×8과 문 양옆 배기 그릴 · 24-3번은 바닥 아래 공간으로 이어짐'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'w_partition_bd', name: 'L5 B↔D 내부 칸막이 (에어샤워 내문)', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_in_door', shape: 'rect', u: -s.door.z, v: n2(L.doorY - y), w: s.door.w, h: s.door.h, label: '안쪽 문' }
        ];
      },
      memo: '청정 구역과 에어샤워실 분리 칸막이 · 위 끝은 M5와 맞닿음'
    }));

    items.push(tierWall('M', L.seamDeck, L.seamPlate, {
      id: 'w_back_m', name: 'M2 뒷벽 중단', x: L.outX, z: L.backZ, sx: L.outW, sz: t,
      memo: 'HEPA·분배 공간 뒷벽 (구멍 없음) · P-M 선 구멍은 이음선 위 T2에 있음'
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
      cutouts: function (y) {
        return [
          { id: 'c_cable_pa', shape: 'rect', u: n2(8 - L.outX), v: n2(yA(52) - y), w: 2, h: 1, label: 'P-A 선 구멍 (가습실 뒤)' },
          { id: 'c_cable_pm', shape: 'rect', u: n2(W / 2 - L.outX), v: n2(yA(36.3) - y), w: 2, h: 1, label: 'P-M 선 구멍 (팬 판 위)' }
        ];
      },
      memo: 'A 상류 챔버 뒷벽 · P-A는 D6·D30·S13, P-M은 P12 Pro 2개의 선'
    }));
    items.push(tierWall('T', L.seamPlate, L.roofBot, {
      id: 'w_left_t', name: 'T3 왼벽 상단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'c_duct_hi', shape: 'rect', u: -L.ductZ, v: n2(L.ductHighY - y), w: s.ductW, h: s.ductTopHoleH, label: '리턴 통로 상' }
        ];
      },
      memo: '재순환 통로 위쪽 연결 벽 · 급수관과 넘침 호스 구멍은 v6.2에서 없어짐'
    }));
    [
      ['w_right_t', 'T4 오른벽 상단 (키트 벽 바깥 겹)', rightX, L.seamPlate],
      ['w_right_t_in', 'T4 오른벽 상단 (키트 벽 안쪽 겹)', n2(L.aR + t / 2), L.plateTop]
    ].forEach(function (k) {
      items.push(tierWall('T', k[3], L.roofBot, {
        id: k[0], name: k[1], x: k[2], z: 0, sx: D, sz: t, ry: 90,
        cutouts: function (y) {
          return [
            { id: 'c_kit_dry', shape: 'rect', u: 0, v: n2(L.kitDryY - y), w: s.peltier.holeLong, h: s.peltier.holeShort, label: '제습 키트 구멍' },
            { id: 'c_kit_heat', shape: 'rect', u: 0, v: n2(L.kitHeatY - y), w: s.peltier.holeShort, h: s.peltier.holeLong, label: '재가열 키트 구멍 (90° 돌림)' },
            { id: 'c_cable_pk4', shape: 'rect', u: 7, v: n2(L.kitDryY - y), w: 2, h: 1, label: 'P-K4 선 구멍' },
            { id: 'c_cable_pk7', shape: 'rect', u: 6, v: n2(L.kitHeatY - y), w: 2, h: 1, label: 'P-K7 선 구멍' }
          ];
        },
        memo: '키트 2개의 무게를 받는 5T 두 겹 벽 · 두 장을 겹쳐 한 번에 뚫음 · 구멍은 스펀지 실물을 재고 확정'
      }));
    });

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
    frontPanel('w_front_c', '앞판 C 하부 리턴 (아크릴 3T)', L.outL, L.partX, 0, L.seamFloor, '#9fd8ff', '하부 챔버 전면 기밀판 · 오른쪽 끝에서 조작부 판과 맞닿음');
    frontPanel('w_front_b', '앞판 B 청정 구역 (아크릴 3T)', L.outL, L.partX, L.seamFloor, L.seamDeck, '#a5d8ff', '청정 구역 전면 관찰용 아크릴 (내부 센서 편집 시 눈 아이콘으로 숨김 가능)');
    frontPanel('w_front_d', '앞판 D 에어샤워 (아크릴 3T)', L.partX, L.outR, L.seamFloor, L.seamDeck, '#ffd8a8', '에어샤워실 전면 관찰용 아크릴');
    frontPanel('w_front_hepa', '앞판 HEPA 점검판 (아크릴 3T)', L.outL, L.outR, L.seamDeck, L.seamPlate, '#9fd8ff', '전폭 HEPA·분배 공간 점검판 · 떼어 내고 필터 교체');
    var aY = mid(L.seamPlate, L.roofTop);
    frontPanel('w_front_a', '앞판 A 상류 챔버 (아크릴 3T)', L.outL, L.outR, L.seamPlate, L.roofTop, '#9fd8ff', '전폭 상류 챔버 투명 아크릴 · 프리필터 서랍, 막이판 서랍, 물 채우는 구멍을 앞에서 씀', [
      { id: 'c_prefilter', shape: 'rect', u: n2(L.inX - L.outX), v: n2(L.prefilterY - aY), w: n2(L.aR - 0.8), h: 2.2, label: '프리필터 서랍 구멍' },
      { id: 'c_drip_drawer', shape: 'rect', u: n2(xA(30.8) - L.outX), v: n2(yA(56.2) - aY), w: 13.8, h: 6.6, label: '막이판 서랍 구멍' },
      { id: 'c_fill', shape: 'rect', u: n2(12.2 - L.outX), v: n2(yA(55) - aY), w: 4, h: 3, label: '물 채우는 구멍' }
    ]);

    /* 재순환 통로 */
    var ductMidY = n2(L.ductTop / 2);
    items.push(C('wall', {
      id: 'duct_outer', name: '재순환 통로 바깥판',
      x: L.ductOutX, y: ductMidY, z: L.ductZ, sx: n2(s.ductW + t * 2), sy: L.ductTop, sz: t, ry: 90,
      material: white, color: '#cfe3f7', opacity: 0.55,
      memo: '하부 C리턴 → 상류 프리필터 위 · 안쪽 단면 ' + s.ductW + '×' + s.ductD + 'cm · 책상에서 바로 섬'
    }));
    [
      ['duct_back', '재순환 통로 뒤 옆판', n2(L.ductZ - s.ductW / 2 - t / 2)],
      ['duct_front', '재순환 통로 앞 옆판', n2(L.ductZ + s.ductW / 2 + t / 2)]
    ].forEach(function (d) {
      items.push(C('wall', {
        id: d[0], name: d[1], x: L.ductX, y: ductMidY, z: d[2], sx: s.ductD, sy: L.ductTop, sz: t,
        material: white, color: '#cfe3f7', opacity: 0.75, memo: '왼벽에 폼 패킹으로 밀착'
      }));
    });
    [
      ['duct_bottom', '재순환 통로 아래 막음판', n2(t / 2)],
      ['duct_top', '재순환 통로 위 막음판', n2(L.ductTop - t / 2)]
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
    zone('z_a', 'A 상류 챔버 구역', 0, L.aR, L.plateTop, L.roofBot, L.zB, L.zF, '#74c0fc', {
      memo: '전폭 상류 챔버 (프리필터 + 왼쪽 기화식 가습실 + 오른쪽 제습·재가열 키트)',
      flows: [
        flow(-0.8, L.ductHighY, L.ductZ, 1, 0, 0, L.aR * 0.6, '#60a5fa'),
        flow(L.intakeX + 6.5, L.roofTop + 2.6, 0, -0.82, -0.57, 0, 4.6, '#34d399'),
        flow(L.intakeX, L.roofTop, 0, 0, -1, 0, 3.2, '#34d399'),
        flow(20.5, L.prefilterY - 1.6, 3, 0, -1, 0, 9, '#60a5fa'),
        flow(30, L.prefilterY - 1.6, -4, 0, -1, 0, 7, '#60a5fa'),
        flow(4.2, yA(56), 0, 1, 0, 0, 9.5, '#38bdf8'),
        flow(15.2, yA(53.5), 0, 0.77, -0.64, 0, 5.5, '#38bdf8'),
        flow(xA(30.5), L.kitDryY, 0, 1, 0, 0, 4, '#74c0fc'),
        flow(xA(36.85), yA(65.7), 0, 0, 1, 0, 1.2, '#74c0fc'),
        flow(xA(36.85), yA(58.3), 0, 0, -1, 0, 2.6, '#74c0fc'),
        flow(xA(27), L.kitHeatY, 0, 1, 0, 0, 5.6, '#f0907a'),
        flow(xA(36.4), L.kitHeatY, 4.9, 0, 0, 1, 4, '#f0907a'),
        flow(xA(36.4), L.kitHeatY, -4.9, 0, 0, -1, 4, '#f0907a'),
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
      flows: [-5, 0, 5].reduce(function (acc, dy) {
        [-3.3, 0.3].forEach(function (dx) {
          acc.push(flow(L.dX + dx, L.showerY + dy, L.zB + 0.4, 0, 0, 1, D * 0.75, '#fbbf24'));
        });
        return acc;
      }, []).concat([
        flow(L.dR - 1, yB(12.4), -7.4, 1, 0, 0, 5.5, '#fbbf24'),
        flow(L.dR - 1, yB(11.9), 7.7, 1, 0, 0, 5.5, '#fbbf24')
      ])
    });
    var upLen = n2((L.ductHighY - L.ductLowY - 6) / 3);
    zone('z_r', 'R 재순환 통로 구역', n2(L.ductX - s.ductD / 2), L.outL, t, n2(L.ductTop - t), n2(L.ductZ - s.ductW / 2), n2(L.ductZ + s.ductW / 2), '#4dabf7', {
      outerT: t,
      flows: [0, 1, 2].map(function (i) {
        return flow(L.ductX, L.ductLowY + 2 + i * (upLen + 1), L.ductZ, 0, 1, 0, upLen, '#60a5fa');
      })
    });
    zone('z_out', '본체 외곽 기준', L.outL, L.outR, 0, L.roofTop, L.outB, L.outF, '#adb5bd', { opacity: 0.03, memo: '재순환 통로·팬 상자·제어부를 뺀 본체 바깥 치수' });

    /* --- 2. 공조 · 구동 (동료 v6.2 배치) --- */
    [[1, L.fanX1, 'D18'], [2, L.fanX2, 'D19']].forEach(function (f) {
      put(items, 'fan_120', 'fan_ffu_' + f[0], 'FFU 주 송풍팬 #' + f[0] + ' (P12 Pro)', [f[1], L.fanY, 0], [s.fan.w, s.fan.h, s.fan.d], {
        pin: 'D11 PWM', matesWith: ['w_fan_ledge', 'w_ffu_deck'],
        memo: '두 팬이 D11 하나로 함께 돎 · TACH ' + f[2] + ' · 선은 P-M 구멍으로 100cm'
      });
    });
    pushAirShower(items, L);

    put(items, 'prefilter', 'intake_filter', '외기 흡입 필터 카세트', [L.intakeX, L.roofBot - 1, 0], [12, 2, 12], { memo: '천장 10×10 구멍을 밑에서 덮는 1차 필터 카세트' });
    flatPlate(items, 'door_intake', '외기 문 (바깥으로 열림)', [L.intakeX - 0.8, L.roofTop + 3.25, 0], [12, 0.5, 12], {
      rz: 30, rotOrder: 'XYZ', color: MOVING, opacity: 0.9, memo: '외기 흡입구를 덮는 12×12 문 · 서보 D26으로 여는 만큼 외기 양이 바뀜'
    });
    put(items, 'servo_sg90', 'srv_intake', '외기 문 서보 (SG90)', [L.intakeX, L.roofTop + 0.6, L.zB + 1.5], [2.3, 2.9, 1.2], {
      rx: 90, rotOrder: 'XYZ', pin: 'D26', memo: '천장 위 뒤쪽 · 선 115cm'
    });

    put(items, 'prefilter', 'prefilter_top', '상류 프리필터 서랍 (전폭)', [L.inX, L.prefilterY, mid(L.zB + 0.5, L.outF)], [n2(L.aR - 1), s.prefilterT, n2(L.outF - L.zB - 0.5)], {
      memo: '1차 부직포 여과 · 리턴 공기와 외기가 모두 지남 · 앞으로 빼서 교체'
    });
    put(items, 'basic_box', 'prefilter_handle', '프리필터 서랍 손잡이', [L.inX, L.prefilterY, L.outF + 0.4], [6, 0.8, 0.8], { category: 'structure', color: '#2b303a', memo: '프리필터 서랍 손잡이' });
    var railY = n2(L.prefilterY - s.prefilterT / 2 - t / 2);
    [[0.6, '왼쪽'], [n2(L.aR - 0.6), '오른쪽']].forEach(function (r, i) {
      flatPlate(items, 'prefilter_rail_' + (i + 1), '프리필터 받침 띠 ' + r[1], [r[0], railY, 0], [1.2, t, D], { color: '#c3ccd8', memo: '서랍을 받치고 옆 틈 0.5cm를 막음 (내 CAD 보완) · 윗면에 스펀지 띠' });
    });
    flatPlate(items, 'prefilter_rail_3', '프리필터 받침 띠 뒤', [L.inX, railY, L.zB + 0.6], [n2(L.aR - 2.4), t, 1.2], { color: '#c3ccd8', memo: '서랍 뒤 틈 0.5cm를 막음 (내 CAD 보완) · 윗면에 스펀지 띠' });

    pushHumidifier(items, L, yA);
    pushKits(items, L, xA, yA);

    /* --- 3. 센서 · 문 · 표시 (동료 v6.2 자리와 핀 · 일부 위치 보완) --- */
    pushCleanZoneParts(items, L, 's_');
    pushDoorSet(items, L, {
      x: rightX, wall: 'w_right_l', door: 'door_outer', name: '에어샤워 바깥문', sill: 'door_outer_sill', angle: 25,
      servo: 'srv_door_out', pin: 'D29', memo: '들어가기 쪽 문 · 한 번에 한 문만 열리는 상태로 표시',
      reedBase: 's_door_out_base', reed: 's_door_out', reedName: 'S14 KY-021 (바깥문 닫힘 센서)', reedPin: 'D22', reedWire: '선 65cm'
    });
    pushDoorSet(items, L, {
      x: L.partX, wall: 'w_partition_bd', door: 'door_inner', name: '에어샤워 안쪽 문', sill: 'door_inner_sill', angle: 0,
      servo: 'srv_door_in', pin: 'D28', memo: '청정 구역 연결문 · 바깥문이 열려 있는 동안 닫힘',
      reedBase: 's_door_in_base', reed: 's_door_in', reedName: 'S15 KY-021 (안쪽 문 닫힘 센서)', reedPin: 'D24', reedWire: '선은 P-D 구멍 90cm'
    });
    pushDoorway(items, L);
    put(items, 'mq135', 's_mq_out', 'S5 MQ-135 (외기 유해가스 센서)', [20, L.roofTop + 1.24, L.zB + 2], [2, 2.36, 3.2], {
      ry: 90, rotOrder: 'XYZ', pin: 'A2', memo: '윗면 외기 흡입구 옆 · 금속망(+Y)이 위를 봄 · 선 130cm · 실리콘 금지'
    });
    put(items, 'ppd42ns', 's_ppd', 'S8 PPD42NS (외기 먼지 센서)', [8, L.roofTop + 3.01, L.zB + 2], [4.4, 5.9, 1.6], {
      rotOrder: 'XYZ', pin: 'D25', memo: '윗면 외기 흡입구 옆 · 히터가 공기를 올리므로 세워서 둠 · 위아래 구멍은 열고 앞(+Z)의 바깥빛은 가림 · 선 145cm'
    });
    put(items, 'water_sensor', 's_leak', 'S13 Water Sensor (가습실 누수 센서)', [0.92, yA(49.25), -7], [2, 6, 0.4], {
      category: 'sensor', color: '#c2182b', ry: 90, rotOrder: 'XYZ', pin: 'A3', memo: '바깥 물받이 왼쪽 뒤에 세움 · 줄무늬 끝이 바닥에 닿음 · 젖으면 안쪽 물받이가 샌 것 · 선은 P-A 구멍 130cm'
    });

    /* --- 4. 제어부 2층 (오른쪽 뒤 · 물과 분리) --- */
    pushControlBox(items, L);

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
      cutouts: function (y) {
        return [
          grommetCutout(L, W / 2, y),
          sdpBackCutout(L, W / 2, y),
          { id: 'c_cable_pc', shape: 'rect', u: 0, v: n2(4 - y), w: 2, h: 1, label: 'P-C 선 구멍' }
        ];
      },
      memo: 'B 청정 구역 + C 리턴 뒷벽 · 센서 선은 24번, 플랩 서보 선은 P-C로 나감'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_back_m', name: 'M2 뒷벽 중단', x: W / 2, z: L.backZ, sx: outW, sz: t,
      memo: 'HEPA·분배 공간 뒷벽 (구멍 없음)'
    }));
    items.push(C('acrylic_wall', { id: 'cw_front', name: '앞벽 (투명 아크릴 3T)', x: W / 2, y: L.seamDeck / 2, z: L.frontZ, sx: frontW, sy: L.seamDeck, sz: L.ta, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(C('acrylic_wall', { id: 'cw_front_hepa', name: 'HEPA 점검판 (투명 아크릴 3T)', x: W / 2, y: mid(L.seamDeck, L.plateTop), z: L.frontZ, sx: frontW, sy: n2(L.plateTop - L.seamDeck), sz: L.ta, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'cw_left_l', name: 'L3 왼벽 하단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'cc_return', shape: 'rect', u: -L.ductZ, v: n2(L.ductLowY - y), w: s.ductW, h: s.ductD, label: '리턴 통로 연결구' }
        ];
      },
      memo: 'B 청정 구역 + C 리턴 왼벽 · 선 구멍은 뒷벽 24번으로 옮김'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_left_m', name: 'M3 왼벽 중단', x: -t / 2, z: 0, sx: D, sz: t, ry: 90,
      memo: 'HEPA·분배 공간 왼벽 (구멍 없음)'
    }));
    items.push(tierWall('L', L.baseTop, L.seamDeck, {
      id: 'cw_right_l', name: 'L5 오른벽 하단 (출입문 개구부)', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      cutouts: function (y) {
        return [
          { id: 'cc_door', shape: 'rect', u: -s.door.z, v: n2(L.doorY - y), w: s.door.w, h: s.door.h, label: '출입문' }
        ];
      },
      memo: 'B 청정 구역 + C 리턴 오른벽'
    }));
    items.push(tierWall('M', L.seamDeck, L.plateTop, {
      id: 'cw_right_m', name: 'M5 오른벽 중단', x: L.partX, z: 0, sx: D, sz: t, ry: 90,
      memo: 'HEPA·분배 공간 오른벽 (구멍 없음)'
    }));

    items.push(C('zone', { id: 'cw_z_b', name: 'B 청정 구역', x: W / 2, y: mid(L.floorTop, L.cleanTop), z: 0, sx: W, sy: L.H, sz: D, color: '#4dabf7', opacity: 0.08, visible: false, flows: cleanFlows(L), memo: '순수 내부 유효 공간 ' + W * 10 + '×' + D * 10 + '×' + L.H * 10 + 'mm · ' + L.volumeL + 'L' }));
    items.push(C('zone', { id: 'cw_z_c', name: 'C 하부 리턴 구역', x: W / 2, y: mid(L.baseTop, L.floorBot), z: 0, sx: W, sy: s.returnH, sz: D, color: '#74c0fc', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_p', name: 'P 분배·HEPA 구역', x: W / 2, y: mid(L.deckTop, L.plateBot), z: 0, sx: W, sy: n2(L.plateBot - L.deckTop), sz: D, color: '#91a7ff', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_out', name: '본체 외곽 기준', x: W / 2, y: L.fanTop / 2, z: mid(L.outB, L.outF), sx: outW, sy: L.fanTop, sz: L.outD, color: '#adb5bd', opacity: 0.03, visible: false }));

    items.push(C('fan_120', { id: 'cw_fan_1', name: 'FFU 팬 #1 (12×12cm)', x: L.fanX1, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D11 PWM', matesWith: ['cw_fan_ledge', 'cw_roof'], memo: 'TACH D18' }));
    items.push(C('fan_120', { id: 'cw_fan_2', name: 'FFU 팬 #2 (12×12cm)', x: L.fanX2, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D11 PWM', matesWith: ['cw_fan_ledge', 'cw_roof'], memo: 'TACH D19 · 두 팬이 D11 하나로 함께 돎' }));

    pushCleanZoneParts(items, L, 'cw_');
    pushDoorSet(items, L, {
      x: L.partX, wall: 'cw_right_l', door: 'cw_door', name: '출입문', sill: 'cw_door_sill', angle: 0,
      servo: 'cw_srv_door', pin: 'D28', memo: '에어샤워실과 이어지는 안쪽 문',
      reedBase: 'cw_door_in_base', reed: 'cw_door_in', reedName: 'S15 KY-021 (안쪽 문 닫힘 센서)', reedPin: 'D24', reedWire: '에어샤워실 쪽 면'
    });
    items.push(C('arduino_mega', { id: 'cw_mega', name: 'Arduino Mega 2560', x: n2(L.dL + 16), y: 0.63, z: 0 }));
    items.push(C('rpi4', { id: 'cw_pi', name: 'Raspberry Pi 4', x: n2(L.dL + 16), y: 0.975, z: -7 }));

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
      { id: 'my_full_model_wired', label: '내 모델 전체 (점퍼선 고려 버전)' },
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
      if (id === 'my_full_model_wired') return CRStudio.WiredModel.build();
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
