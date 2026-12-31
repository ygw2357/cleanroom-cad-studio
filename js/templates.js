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

  function pressureTapLayout(L) {
    var T = { bendR: 6.0, offset: 0.8, lead: 0.3, doubler: 0.3, gasket: 0.1, hexHead: 0.4, elbowAxis: 0.6, block: 1.0 };
    T.tapX = 5.0;
    T.tapY = L.senseY;
    T.inZ = L.zF;
    T.outZ = L.outF;
    T.elbowZ = n2(T.outZ + T.doubler + T.gasket + T.hexHead + T.elbowAxis);
    T.sensorZ = n2(T.outZ + T.block + 0.9);
    T.portZ = n2(T.sensorZ - 0.45);
    T.highX = n2(T.tapX + T.offset);
    T.sensorX = n2(T.highX + 0.63);
    T.lowX = n2(T.sensorX + 0.63);

    var dz = T.portZ - T.elbowZ;
    var d = Math.hypot(T.offset, dz);
    var run = Math.sqrt(4 * T.bendR * d - d * d);
    var th = Math.asin(run / (2 * T.bendR));
    var y0 = T.tapY + 1.35 + T.lead;
    T.portTipY = n2(y0 + run + T.lead);
    T.portSeatY = n2(T.portTipY + 0.965);
    T.sensorY = n2(T.portTipY + 1.3525);

    function at(side, y) {
      return [n2(T.tapX + T.offset * side / d), n2(y), n2(T.elbowZ + dz * side / d)];
    }
    var pts = [at(0, T.tapY + 1.35 - 0.6), at(0, T.tapY + 1.35), at(0, y0)];
    var i, a;
    for (i = 1; i <= 8; i++) {
      a = th * i / 8;
      pts.push(at(T.bendR * (1 - Math.cos(a)), y0 + T.bendR * Math.sin(a)));
    }
    for (i = 7; i >= 0; i--) {
      a = th * i / 8;
      pts.push(at(d - T.bendR * (1 - Math.cos(a)), y0 + run - T.bendR * Math.sin(a)));
    }
    pts.push(at(d, T.portTipY), at(d, T.portTipY + 0.48), at(d, T.portSeatY));
    T.tubePts = pts;
    T.wireStart = [T.sensorX, n2(T.sensorY + 1.875), n2(T.sensorZ + 0.275)];
    return T;
  }

  function sensorWithTube(id, L, memo) {
    var T = pressureTapLayout(L);
    return C('sdp810', {
      id: id, name: 'SDP810 (차압 센서)',
      x: T.sensorX, y: T.sensorY, z: T.sensorZ, sx: 2.9, sy: 2.705, sz: 1.8, rx: 180, ry: 0, rz: 0,
      portSpec: 'sdp81x_v1_1', wireCap: true,
      pin: 'I2C D20/21', memo: memo
    });
  }

  function tapCutout(L, panelX, panelY) {
    var T = pressureTapLayout(L);
    return { id: 'c_sdp_tap', shape: 'circle', u: n2(T.tapX - panelX), v: n2(T.tapY - panelY), diameter: 0.72, label: '차압 측정구 하혈 (M8×0.75 탭)' };
  }

  function pushPressureTapKit(items, L, prefix, sensorId, wireRoute, mates) {
    var T = pressureTapLayout(L);
    var fit = prefix + 'fitting', tube = prefix + 'tube', mount = prefix + 'mount', wire = prefix + 'wire';
    items.push(C('acrylic_wall', {
      id: prefix + 'doubler', name: '압력 탭 보강판 (아크릴 3T)',
      x: T.tapX, y: T.tapY, z: n2(T.outZ + T.doubler / 2), sx: 2.5, sy: 2.5, sz: T.doubler,
      material: 'acrylic_3t', color: '#8fd0ff', opacity: 0.34, sdpKit: true,
      cutouts: [{ id: 'c_doubler_tap', shape: 'circle', u: 0, v: 0, diameter: 0.72, label: 'M8×0.75 탭 하혈 (벽과 함께 가공)' }],
      memo: '벽 외면에 전면 접착해 두께 6mm 확보 · 접착 후 벽과 함께 Ø7.2 드릴 → M8×0.75 탭 · 실물 피팅으로 시험 가공 후 적용'
    }));
    items.push(C('bulkhead_tap_m5', {
      id: fit, name: '차압 측정구 벌크헤드 피팅 (M-5E + M-5HL-6)',
      category: 'control', x: T.tapX, y: n2(T.tapY + 0.35), z: n2(T.inZ + 1.05), sx: 1.3, sy: 2.0, sz: 2.1,
      color: '#c9ced4', sdpKit: true, matesWith: [tube], pin: '압력',
      memo: 'SMC M-5E를 외부에서 6T(벽 3T + 보강판 3T)에 체결 · EPDM 와셔 8×12×1t · 끝면이 내벽과 평평 · M-5HL-6 호스 엘보에 튜브 고정'
    }));
    items.push({
      id: tube, kind: 'pipe_path', name: '차압 측정 투명 PVC 튜브 4×6mm',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.6, sy: 0.6, sz: 0.6, rx: 0, ry: 0, rz: 0,
      diameter: 0.6, innerDiameter: 0.4, smooth: true, sdpKit: true,
      endFit: [[0, 0.206], [0.14, 0.214], [0.27, 0.27], [0.35, 0.27], [0.48, 0.242], [0.64, 0.208], [0.76, 0.2]],
      color: '#7fd0ee', opacity: 0.5, pin: '고압측(+)',
      matesWith: [sensorId, fit],
      memo: '내부 압력 → SDP810 High 포트 1곳만 연결 · 내경 4 / 외경 6 / 두께 1mm · 최소 굽힘 반경 60mm로 배치 · 1m 구매 후 재단',
      points: T.tubePts, visible: true, locked: false
    });
    items.push(C('sdp810_mount', {
      id: mount, name: '차압 센서 외부 고정 블록 (아크릴 10T)',
      category: 'structure', x: T.sensorX, y: n2(T.sensorY + 0.4875), z: n2(T.outZ + 1.525), sx: 3.2, sy: 1.2, sz: 3.05,
      color: '#7cc4ea', opacity: 0.5, holeDy: -0.095, sdpKit: true, matesWith: [sensorId],
      memo: '벽 외면에 접착(벽 관통 나사 없음) · M2.5×25 나사 2개를 정면에서 풀어 센서 교체 · 나사 구멍은 깊이 8mm 막힌 구멍 · 조임 0.1N·m'
    }));
    items.push({
      id: wire, kind: 'pipe_path', name: '차압 센서 전선 (I2C 4심)',
      category: 'control', x: 0, y: 0, z: 0, sx: 0.3, sy: 0.3, sz: 0.3, rx: 0, ry: 0, rz: 0,
      diameter: 0.3, smooth: true, sdpKit: true, color: '#2b3038', opacity: 1, pin: 'I2C D20/21',
      matesWith: [sensorId].concat(mates || []),
      memo: '전 구간 청정 구역 외부 · SCL/VDD/GND/SDA · 20cm를 넘는 I2C 배선이므로 저속(100kHz 이하)·풀업 확인 필요',
      points: filletPath([T.wireStart].concat(wireRoute(T)), 1.0), visible: true, locked: false
    });
  }

  function pushCoreFilterStack(items, L, ids) {
    var s = L.spec;
    var a = L.air;
    items.push(C('floor_panel', {
      id: ids.floorLedge, name: '타공판 받침 틀',
      x: L.W / 2, y: L.floorBot - L.t / 2, z: 0, sx: L.W, sy: L.t, sz: L.D,
      material: 'formax_white_5t', color: '#c3ccd8',
      cutouts: [{ id: 'c_ledge', shape: 'rect', u: 0, v: 0, w: L.hepaOpenW, h: L.hepaOpenD, label: '리턴 개구부' }],
      memo: '타공판을 얹는 폭 10mm 턱 · 앞판 B를 떼면 타공판이 앞으로 빠짐'
    }));
    items.push(C('access_floor', {
      id: ids.floor, name: 'B구역 타공판 Access Floor',
      x: L.W / 2, y: mid(L.floorBot, L.floorTop), z: 0, sx: L.hepaW, sy: s.perfT, sz: L.hepaD,
      material: 'perforated_3t', color: '#cfd7e0',
      memo: '초기 개공 면적 약 ' + a.floorOpenCm2 + 'cm² (Ø4mm 약 ' + a.floorHoles4mm + '개) · 풍량 ' + a.flow + 'm³/h, 차압 ' + a.targetDp + 'Pa 가정 계산값, 실측 후 구멍을 막거나 넓혀 조정'
    }));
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
      x: L.W / 2, y: L.hepaTop + s.gasketT / 2, z: 0, sx: L.hepaW, sy: s.gasketT, sz: L.hepaD,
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
    var rightLowH = n2(L.seamDeck - L.baseTop);
    var rightLowY = mid(L.baseTop, L.seamDeck);
    var rightHiH = n2(L.roofBot - L.seamDeck);
    var leftFrontW = n2(L.partX - L.outL);
    var rightFrontW = n2(L.outR - L.partX);
    var leftFrontX = mid(L.outL, L.partX);
    var rightFrontX = mid(L.partX, L.outR);
    var doorOpenW = n2(s.doorW - s.doorLap * 2);
    var doorOpenH = n2(s.doorH - s.doorLap * 2);
    var kitHeatX = W / 2;
    var drainX = n2(L.dL + 2.5);
    var drainY = n2(L.trayTop + 0.5);

    /* --- 1. 구조 · 벽체 --- */
    items.push(C('floor_panel', {
      id: 'w_floor_base', name: '하부 베이스 바닥판',
      x: L.outX, y: t / 2, z: L.shellZ, sx: L.outW, sy: t, sz: L.shellD,
      material: 'formax_dark_5t', color: '#3b4452', memo: '전체 하부 기밀 바닥판'
    }));
    items.push(C('floor_panel', {
      id: 'w_floor_d', name: 'D구역 에어샤워 바닥판',
      x: L.dX, y: L.floorTop - t / 2, z: 0, sx: s.airshowerW, sy: t, sz: D,
      material: white, color: '#dfe6f0',
      memo: '에어샤워실 바닥 (B구역 타공판 윗면과 같은 높이)'
    }));
    items.push(C('floor_panel', {
      id: 'w_hepa_deck', name: 'HEPA 격벽판 (청정 구역 천장)',
      x: L.inX, y: mid(L.cleanTop, L.deckTop), z: 0, sx: L.dR, sy: t, sz: D,
      material: white, color: '#e6ebf2',
      cutouts: [
        { id: 'c_hepa', shape: 'rect', u: n2(W / 2 - L.inX), v: 0, w: L.hepaOpenW, h: L.hepaOpenD, label: 'HEPA 개구부' }
      ],
      memo: 'B 청정 구역 ↔ 분배 공간 경계판 · 필터를 얹는 턱 폭 10mm · 오른쪽은 가습·제습 칸 바닥'
    }));
    items.push(C('floor_panel', {
      id: 'w_divider', name: '혼합 공간 바닥판 (프리필터 자리)',
      x: L.inX, y: mid(L.dividerBot, L.dividerTop), z: 0, sx: L.dR, sy: t, sz: D,
      material: white, color: '#dfe6f0',
      cutouts: [
        { id: 'c_prefilter', shape: 'rect', u: n2(L.dX - L.inX), v: 0, w: n2(s.airshowerW - 2), h: n2(D - 2), label: '프리필터 개구부' }
      ],
      memo: '리턴 공기와 외기가 모두 프리필터 → 제습·가습 칸 → 재가열 → 팬 순서로 지나게 하는 판'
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

    items.push(C('wall', {
      id: 'w_back', name: '뒷벽 (포맥스 5T)',
      x: L.outX, y: backCenterY, z: L.backZ, sx: L.outW, sy: backH, sz: t,
      material: white, color: '#dce4ee',
      cutouts: [
        { id: 'c_cable_back', shape: 'circle', u: n2(W * 0.7 - L.outX), v: n2(L.cleanTop - 5 - backCenterY), diameter: 1.6, label: '카메라/센서 그로밋' },
        { id: 'c_as_fan', shape: 'circle', u: n2(L.dX - L.outX), v: n2(L.showerY - backCenterY), diameter: s.fan.bore, label: '에어샤워 P12 Pro 측면 송풍구' },
        { id: 'c_kit_dry', shape: 'rect', u: n2(L.dX - L.outX), v: n2(L.kitDryY - backCenterY), w: s.peltier.openW, h: s.peltier.openH, label: '제습 키트 관통 (실물 측정 후 확정)' },
        { id: 'c_kit_heat', shape: 'rect', u: n2(kitHeatX - L.outX), v: n2(L.kitHeatY - backCenterY), w: s.peltier.openW, h: s.peltier.openH, label: '재가열 키트 관통 (실물 측정 후 확정)' },
        { id: 'c_drain', shape: 'circle', u: n2(drainX - L.outX), v: n2(drainY - backCenterY), diameter: 1.0, label: '결로수 호스' }
      ],
      memo: '후면 구조 벽체 · 키트의 버리는 열과 냉기는 뒤쪽 바깥으로 배출'
    }));
    items.push(C('wall', {
      id: 'w_left', name: '왼벽 (포맥스 5T · 덕트 타공)',
      x: -t / 2, y: backCenterY, z: 0, sx: D, sy: backH, sz: t, ry: 90,
      material: white, color: '#e6ebf2',
      cutouts: [
        { id: 'c_duct_low', shape: 'rect', u: -L.ductZ, v: n2(L.ductLowY - backCenterY), w: s.ductW, h: s.ductD, label: '리턴 통로 하' },
        { id: 'c_duct_hi', shape: 'rect', u: -L.ductZ, v: n2(L.ductHighY - backCenterY), w: s.ductW, h: s.ductD, label: '리턴 통로 상' }
      ],
      memo: '좌측 재순환 납작 통로 연결 벽'
    }));
    items.push(C('wall', {
      id: 'w_right_low', name: '오른벽 하단 (에어샤워 외문)',
      x: n2(L.dR + t / 2), y: rightLowY, z: 0, sx: D, sy: rightLowH, sz: t, ry: 90,
      material: white, color: '#e6ebf2',
      cutouts: [
        { id: 'c_out_door', shape: 'rect', u: 0, v: n2(L.doorY - rightLowY), w: doorOpenW, h: doorOpenH, label: '외부 출입문' },
        { id: 'c_exhaust_1', shape: 'rect', u: 7.75, v: n2(L.floorTop + 5.2 - rightLowY), w: 3, h: 8, label: '에어샤워 배기 그릴' },
        { id: 'c_exhaust_2', shape: 'rect', u: -7.75, v: n2(L.floorTop + 3.2 - rightLowY), w: 3, h: 4, label: '에어샤워 배기 그릴' }
      ],
      memo: '에어샤워실 외부 출입문 개구부 · 문 양옆 배기 그릴로 분사 공기 배출'
    }));
    items.push(C('acrylic_wall', {
      id: 'w_right_hi', name: '오른벽 상단 (투명 아크릴 3T)',
      x: n2(L.dR + L.ta / 2), y: mid(L.seamDeck, L.roofBot), z: 0, sx: D, sy: rightHiH, sz: L.ta, ry: 90,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.22,
      memo: '제습·가습 칸과 혼합 공간 관찰용 아크릴'
    }));
    items.push(C('wall', {
      id: 'w_partition_bd', name: 'B↔D 내부 격벽 (에어샤워 내문)',
      x: L.partX, y: mid(L.baseTop, L.cleanTop), z: 0, sx: D, sy: n2(L.cleanTop - L.baseTop), sz: t, ry: 90,
      material: white, color: '#d7e0ea',
      cutouts: [
        { id: 'c_in_door', shape: 'rect', u: 0, v: n2(L.doorY - mid(L.baseTop, L.cleanTop)), w: doorOpenW, h: doorOpenH, label: '내부 출입문' }
      ],
      memo: '청정 구역과 에어샤워실 분리 격벽'
    }));
    items.push(C('wall', {
      id: 'w_partition_ffu', name: '분배 공간 격벽',
      x: L.partX, y: mid(L.deckTop, L.plateTop), z: 0, sx: D, sy: n2(L.plateTop - L.deckTop), sz: t, ry: 90,
      material: white, color: '#d7e0ea',
      memo: '팬 가압 쪽(분배 공간)과 흡입 쪽(제습·가습 칸)을 나누는 기밀 격벽'
    }));

    pushCoreFilterStack(items, L, {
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
    frontPanel('w_front_b', '앞판 B 청정 구역 (아크릴 3T)', L.outL, L.partX, L.seamFloor, L.seamDeck, '#a5d8ff', '청정 구역 전면 관찰용 아크릴 (내부 센서 편집 시 눈 아이콘으로 숨김 가능)', [tapCutout(L, mid(L.outL, L.partX), mid(L.seamFloor, L.seamDeck))]);
    frontPanel('w_front_d', '앞판 D 에어샤워 (아크릴 3T)', L.partX, L.outR, L.seamFloor, L.seamDeck, '#ffd8a8', '에어샤워실 전면 관찰용 아크릴');
    frontPanel('w_front_hepa', '앞판 HEPA 점검판 (아크릴 3T)', L.outL, L.partX, L.seamDeck, L.seamPlate, '#9fd8ff', '떼어 내고 HEPA 필터를 앞으로 교체');
    frontPanel('w_front_a', '앞판 A 상류 챔버 (아크릴 3T)', L.outL, L.partX, L.seamPlate, L.roofTop, '#9fd8ff', '상류 챔버 전면 투명 아크릴 · 떼어 내고 팬 점검');
    frontPanel('w_front_bay', '앞판 제습·가습 칸 (아크릴 3T)', L.partX, L.outR, L.seamDeck, L.roofTop, '#9fd8ff', '떼어 내고 가습실과 프리필터 점검');
    [
      ['w_seam_low', L.plateTop, L.dividerBot],
      ['w_seam_high', L.dividerTop, L.roofBot]
    ].forEach(function (b) {
      items.push(C('wall', {
        id: b[0], name: '앞판 이음 받침대',
        x: n2(L.dL - 0.625), y: mid(b[1], b[2]), z: n2(L.zF - t / 2), sx: 1.25, sy: n2(b[2] - b[1]), sz: t,
        material: white, color: '#c3ccd8', memo: '앞판 A와 제습·가습 칸 앞판의 세로 이음선을 받치는 띠'
      }));
    });

    items.push(C('hinge_door', {
      id: 'door_outer', name: '에어샤워 바깥문 (경첩)',
      x: n2(L.outR + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90,
      openAngle: 25, color: '#e8891c', opacity: 0.65,
      memo: '외부 출입문 · 서보 D28 연동 · 문틀과 사방 3mm 겹침'
    }));
    items.push(C('hinge_door', {
      id: 'door_inner', name: '에어샤워 안쪽문 (경첩)',
      x: n2(L.dL + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90,
      openAngle: 15, color: '#f59f00', opacity: 0.65,
      memo: '청정실 연결문 · 서보 D27 연동 (이중문 인터록) · 문틀과 사방 3mm 겹침'
    }));

    /* 재순환 통로 */
    var ductH = backH;
    items.push(C('wall', {
      id: 'duct_outer', name: '재순환 통로 바깥판',
      x: L.ductOutX, y: backCenterY, z: L.ductZ, sx: n2(s.ductW + t * 2), sy: ductH, sz: t, ry: 90,
      material: white, color: '#cfe3f7', opacity: 0.55,
      memo: '하부 C리턴 → 상류 혼합 공간 · 안쪽 단면 ' + s.ductW + '×' + s.ductD + 'cm'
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
      memo: '혼합 공간 + 재가열·팬 흡입 공간',
      flows: [
        flow(1.5, L.ductHighY, L.ductZ, 1, 0, 0, W * 0.75, '#60a5fa'),
        flow(L.dX, L.roofTop + 6, 0, 0, -1, 0, 5.5, '#34d399'),
        flow(L.dX - 3, L.dividerBot - 0.3, midZ, 0, -1, 0, 6, '#60a5fa'),
        flow(L.dX + 3, L.dividerBot - 0.3, midZ, 0, -1, 0, 6, '#60a5fa'),
        flow(L.dX - 2, L.fanTop + 5.5, midZ, -1, 0, 0, 10, '#60a5fa'),
        flow(L.fanX2, L.fanTop + 5, 0, 0, -1, 0, 4.4, '#22d3ee'),
        flow(L.fanX1, L.fanTop + 5, 0, 0, -1, 0, 4.4, '#22d3ee')
      ]
    });
    zone('z_p', 'P 분배·HEPA 구역', 0, W, L.deckTop, L.plateBot, L.zB, L.zF, '#91a7ff', { memo: '팬 바람을 펴서 HEPA 전면에 고르게 누르는 공간' });
    zone('z_e', '제습·가습 칸', L.dL, L.dR, L.deckTop, L.dividerBot, L.zB, L.zF, '#63e6be', { memo: '에어샤워실 위 빈 공간을 활용한 공기 처리 칸' });
    zone('z_b', 'B 청정 구역', 0, W, L.floorTop, L.cleanTop, L.zB, L.zF, '#4dabf7', {
      memo: '순수 내부 유효 공간 ' + W * 10 + '×' + D * 10 + '×' + L.H * 10 + 'mm · ' + L.volumeL + 'L',
      flows: cleanFlows(L)
    });
    zone('z_c', 'C 하부 리턴 구역', 0, W, L.baseTop, L.floorBot, L.zB, L.zF, '#74c0fc', { memo: '타공판 아래 공기 회수 공간' });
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
    zone('z_out', '본체 외곽 기준', L.outL, L.outR, 0, L.roofTop, L.outB, L.outF, '#adb5bd', { opacity: 0.03, memo: '재순환 통로·팬 상자·제어함을 뺀 본체 바깥 치수' });

    /* --- 2. 공조 · 구동 --- */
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
    items.push(C('prefilter', {
      id: 'prefilter_top', name: '상류 프리필터 서랍',
      x: L.dX, y: n2(L.dividerTop + s.prefilterT / 2), z: 0, sx: n2(s.airshowerW - 0.2), sy: s.prefilterT, sz: L.hepaD,
      memo: '1차 부직포 여과 서랍 · 리턴 공기와 외기가 모두 통과 · 앞으로 빼서 교체'
    }));
    items.push(C('peltier_kit', {
      id: 'peltier_dehum', name: '제습 펠티어 키트',
      x: L.dX, y: L.kitDryY, z: n2(L.outB - 0.4), sx: s.peltier.w, sy: s.peltier.h, sz: s.peltier.d,
      color: '#4dabf7', pin: 'D3 MOSFET', memo: '냉각면은 안쪽, 큰 방열판과 팬은 뒷벽 바깥 · 키트 실물 치수 확인 필요'
    }));
    items.push(C('peltier_kit', {
      id: 'peltier_heat', name: '재가열 펠티어 키트',
      x: kitHeatX, y: L.kitHeatY, z: n2(L.zB + 0.4), sx: s.peltier.w, sy: s.peltier.h, sz: s.peltier.d, ry: 180,
      color: '#f0907a', pin: 'D5 MOSFET', memo: '큰 방열판(가열면)은 안쪽, 냉각면은 뒷벽 바깥 · 키트 실물 치수 확인 필요'
    }));
    items.push(C('floor_panel', {
      id: 'w_drip_tray', name: '제습 결로 받이',
      x: L.dX, y: n2(L.deckTop + t / 2), z: n2(L.zB + 2.4), sx: 11, sy: t, sz: 4.4,
      material: white, color: '#a5d8ff', memo: '냉각핀 아래 받이 · 윗면에 방수 필름과 턱을 붙임 · 팬과 HEPA 위가 아닌 자리'
    }));
    items.push(C('humidifier', {
      id: 'humid_box', name: '가습실 챔버',
      x: L.dX, y: n2(L.deckTop + s.humidifier.h / 2), z: n2(L.zF - 0.5 - s.humidifier.d / 2), sx: s.humidifier.w, sy: s.humidifier.h, sz: s.humidifier.d,
      memo: '초음파 가습 모듈 · 물이 새도 팬과 HEPA로 떨어지지 않는 칸'
    }));
    items.push(C('fan_80', {
      id: 'fan_humid', name: '가습실 보조 팬 80mm',
      x: L.dX, y: n2(L.deckTop + s.humidifier.h + s.humidFanH / 2), z: n2(L.zF - 0.5 - s.humidifier.d / 2), sx: 8, sy: s.humidFanH, sz: 8,
      pin: 'D6 MOSFET', memo: '가습 확산용 5V 팬'
    }));
    var bottleX = n2(L.ductMinX - 0.3 - 3.25);
    var bottleZ = -6;
    items.push(C('water_bottle', {
      id: 'bottle_feed', name: '급수 물통 500ml',
      x: bottleX, y: 10.5, z: bottleZ, sx: 6.5, sy: 21, sz: 6.5,
      memo: '가습 급수 / 응축 드레인 · 제어함과 반대쪽에 배치'
    }));
    items.push(C('servo_sg90', {
      id: 'srv_intake', name: '외기 댐퍼 서보 (SG90)',
      x: L.dX, y: n2(L.roofTop + 1.45), z: n2(-s.intake / 2 - 2), sx: 2.3, sy: 2.9, sz: 1.2,
      pin: 'D26', memo: '외기 흡입구 개폐 서보'
    }));
    items.push(C('rgb_led', {
      id: 'led_status', name: '상태 RGB LED (청정실)',
      x: W / 2, y: n2(L.cleanTop - 1.5), z: n2(L.zF - 0.7), sx: 2.4, sy: 1.26, sz: 2.0, rx: 90, ry: 0, rz: 0,
      pin: 'D41~D43', memo: '청정도/양압 상태 표시 (전면 아크릴 밖 +Z 방향)'
    }));

    /* --- 3. 센서 (벽면 부착·측정면 지향 정렬) --- */
    items.push(C('floor_panel', {
      id: 'pmg7_bracket', name: 'PM-G7 벽면 받침대',
      x: W / 2, y: n2(L.senseY - 0.85), z: n2(L.zB + 1.9), sx: 4.6, sy: 0.5, sz: 3.8,
      material: white, color: '#e6ebf2',
      memo: 'PM-G7 수평 설치 받침 (흡기/배기구 전방 개방)'
    }));
    items.push(C('pm_g7', {
      id: 's_pmg7', name: 'PM-G7 (미세먼지 센서)',
      x: W / 2, y: L.senseY, z: n2(L.zB + 1.9), sx: 4.7, sy: 1.2, sz: 3.6, rx: 0, ry: 180, rz: 0,
      pin: 'D17', memo: '실내 청정구역 바닥 위 10cm · 흡기/배기구 및 P3 점퍼핀(+Z) 전방 개방'
    }));
    items.push(C('ppd42ns', {
      id: 's_ppd', name: 'PPD42NS (광학 먼지 센서)',
      x: n2(L.outL - 0.96), y: L.senseY, z: n2(L.zF - 2.4), sx: 4.4, sy: 5.9, sz: 1.6, rx: 0, ry: -90, rz: 0,
      pin: 'D25', memo: '외부 비교 · 열대류 히터 수직 설치 · 전면 광학부(-X) 외기 개방'
    }));
    items.push(sensorWithTube('s_sdp', L, '양압(+5~15Pa) 차압 모니터링 · 앞 아크릴 외부 설치 · High(+) = 청정 구역 내부, Low(−) = 외부 대기 개방 · 포트 하향'));
    items.push(C('mq135', {
      id: 's_mq_in', name: 'MQ-135 (유해가스 센서)',
      x: 4, y: n2(L.floorTop + 5), z: n2(L.zB + 1.26), sx: 2.0, sy: 2.36, sz: 3.2, rx: 90, ry: 0, rz: 0,
      pin: 'A2', memo: '실내 · 청정구역 실내 유해가스 (원형 금속망 +Z 정면)'
    }));
    items.push(C('mq135', {
      id: 's_mq_out', name: 'MQ-135 (유해가스 센서)',
      x: n2(L.dX - s.intake / 2 - 2), y: n2(L.roofTop + 1.26), z: 0, sx: 2.0, sy: 2.36, sz: 3.2, rx: 0, ry: 0, rz: 0,
      pin: 'A3', memo: '외기 흡입 · 상단 외기 흡입구 옆 지붕 안착 (금속망 +Y 상향)'
    }));
    items.push(C('dht11', {
      id: 's_dht_b', name: 'DHT11 (온습도 센서)',
      x: n2(W - 4.5), y: L.senseY, z: n2(L.zB + 0.4), sx: 3.2, sy: 1.4, sz: 0.8, rx: 0, ry: 0, rz: 0,
      pin: 'D22', memo: '#1 B 청정구역 온습도 (청색 통기창 +Z · 바닥 위 10cm)'
    }));
    items.push(C('dht11', {
      id: 's_dht_a', name: 'DHT11 (온습도 센서)',
      x: n2(W - 2.5), y: n2(L.fanTop + 5.4), z: n2(L.zB + 0.4), sx: 3.2, sy: 1.4, sz: 0.8, rx: 0, ry: 0, rz: 0,
      pin: 'D23', memo: '#2 A 상류챔버 온습도 (청색 통기창 +Z)'
    }));
    items.push(C('dht11', {
      id: 's_dht_d', name: 'DHT11 (온습도 센서)',
      x: L.dX, y: n2(L.cleanTop - 1.5), z: n2(L.zB + 0.4), sx: 3.2, sy: 1.4, sz: 0.8, rx: 0, ry: 0, rz: 0,
      pin: 'D24', memo: '#3 D 에어샤워실 온습도 (청색 통기창 +Z)'
    }));
    items.push(C('sht31', {
      id: 's_sht', name: 'SHT31 (정밀 온습도 센서)',
      x: n2(W / 2 - 4.5), y: L.senseY, z: n2(L.zB + 0.2), sx: 1.8, sy: 1.3, sz: 0.4, rx: 0, ry: 0, rz: 0,
      pin: 'I2C 0x44', memo: '항온·항습 제어 기준 (22~23°C, 40~45%RH · PTFE 창 +Z · 바닥 위 10cm)'
    }));
    items.push(C('ntc10k', {
      id: 's_ntc1', name: 'NTC 10k (온도 센서)',
      x: L.dX, y: n2(L.kitDryY + 2.56), z: n2(L.outB + 3.2), sx: 3.2, sy: 0.8, sz: 1.4, rx: 0, ry: -90, rz: 0,
      pin: 'A0', memo: '제습부 · 냉각 방열판 상단 밀착 (서미스터 비드 -Z 코어 접촉)'
    }));
    items.push(C('hcsr04', {
      id: 's_us', name: 'HC-SR04 (초음파 센서)',
      x: L.dX, y: n2(L.cleanTop - 4.5), z: n2(L.zB + 0.8), sx: 4.5, sy: 2.0, sz: 1.5, rx: 0, ry: 0, rz: 0,
      pin: 'D34/35', memo: '에어샤워 · 측면 팬 상단에서 +Z 방향 재실자 감지'
    }));
    items.push(C('rc522', {
      id: 's_rfid', name: 'RC522 (RFID 출입 센서)',
      x: n2(L.outR + 0.25), y: n2(L.senseY + 1), z: 7.8, sx: 6.0, sy: 4.0, sz: 0.5, rx: 0, ry: 90, rz: 90,
      pin: 'Pi SPI', memo: '외부 출입 인증 리더기 (문 옆 세로 부착 · RF 코일 +X 바깥면 정면)'
    }));
    items.push(C('ov5647', {
      id: 's_cam', name: 'OV5647 (카메라 센서)',
      x: W / 2, y: n2(L.cleanTop - 2.6), z: n2(L.zB + 0.85), sx: 2.5, sy: 2.4, sz: 0.9, rx: 22, ry: 0, rz: 0, rotOrder: 'YXZ',
      pin: 'Pi CSI', memo: '청정 구역 내부 영상 모니터링 (렌즈 하향 22° 부감)'
    }));

    /* --- 4. 배관 · 제어 --- */
    var cb = s.controlBox;
    var cbZ = n2(L.outB - 0.5 - cb.d / 2);
    items.push(C('control_box', {
      id: 'ctrl_box', name: '제어함 (전장 케이스)',
      x: W / 2, y: cb.h / 2, z: cbZ, sx: cb.w, sy: cb.h, sz: cb.d,
      memo: 'Mega + Pi4 + 어댑터 수납 케이스 · 청정 구역 뒤에 세워 배치 · 뒤쪽에서 점검'
    }));
    items.push(C('arduino_mega', {
      id: 'ctrl_mega', name: 'Arduino Mega 2560',
      x: n2(W / 2 - 4.7), y: 12, z: n2(L.outB - 2.2), sx: 10.16, sy: 1.5, sz: 5.33, rx: -90,
      pin: 'USB Serial', memo: '메인 센서 수집·제어 · 제어함 안쪽 벽에 세워 고정'
    }));
    items.push(C('rpi4', {
      id: 'ctrl_pi', name: 'Raspberry Pi 4',
      x: n2(W / 2 + 6), y: 12, z: n2(L.outB - 2.2), sx: 8.5, sy: 1.7, sz: 5.6, rx: -90,
      pin: '5V 3A', memo: '중앙 관제·웹 대시보드 · 제어함 안쪽 벽에 세워 고정'
    }));
    items.push({
      id: 'pipe_drain',
      kind: 'pipe_path',
      name: '결로수 배수 호스 Ø8',
      category: 'control',
      x: 0, y: 0, z: 0, sx: 0.8, sy: 0.8, sz: 0.8,
      rx: 0, ry: 0, rz: 0,
      diameter: 0.8,
      color: '#38bdf8',
      opacity: 0.8,
      pin: '호스',
      memo: '결로 받이 → 물통 · 계속 내려가는 경사로 배치',
      points: [
        [drainX, drainY, n2(L.zB + 0.6)],
        [drainX, n2(drainY - 0.2), n2(L.outB - 0.8)],
        [bottleX, n2(drainY - 3.5), n2(L.outB - 0.8)],
        [bottleX, n2(drainY - 4), bottleZ],
        [bottleX, 20.5, bottleZ]
      ],
      visible: true,
      locked: false
    });

    pushPressureTapKit(items, L, 'sdp_', 's_sdp', function (T) {
      var wx = n2(L.outL - 0.5), dx = n2(L.ductMinX - 0.5);
      var dz = n2(L.ductZ + s.ductW / 2 + t + 0.5), bz = n2(L.outB - 0.5);
      var boxL = n2(W / 2 - cb.w / 2);
      return [
        [T.sensorX, n2(L.seamDeck - 0.5), n2(T.sensorZ + 0.275)],
        [wx, n2(L.seamDeck - 0.5), n2(L.outF + 0.5)],
        [wx, n2(L.seamDeck - 1), dz],
        [dx, n2(L.seamDeck - 2), dz],
        [dx, n2(L.seamDeck - 4), bz],
        [n2(boxL - 0.8), 17, bz],
        [n2(boxL - 0.8), 16, n2(cbZ + cb.d / 2 - 2)],
        [boxL, 16, n2(cbZ + cb.d / 2 - 2)]
      ];
    });

    return items;
  }

  function buildCompactChamber() {
    var L = layout();
    var s = L.spec;
    var t = L.t;
    var W = L.W, D = L.D;
    var items = [];
    var outW = n2(W + t * 2);
    var wallH = n2(L.plateTop - L.baseTop);
    var wallY = mid(L.baseTop, L.plateTop);
    var frontW = outW;

    items.push(C('floor_panel', { id: 'cw_base', name: '바닥판 (포맥스 5T)', x: W / 2, y: t / 2, z: L.shellZ, sx: outW, sy: t, sz: L.shellD, material: 'formax_dark_5t', color: '#343b46' }));
    items.push(C('floor_panel', {
      id: 'cw_deck', name: 'HEPA 격벽판 (청정 구역 천장)', x: W / 2, y: mid(L.cleanTop, L.deckTop), z: 0, sx: W, sy: t, sz: D,
      material: 'formax_white_5t', color: '#e6ebf2',
      cutouts: [{ id: 'cc_hepa', shape: 'rect', u: 0, v: 0, w: L.hepaOpenW, h: L.hepaOpenD, label: 'HEPA 개구부' }]
    }));
    pushCoreFilterStack(items, L, {
      floorLedge: 'cw_floor_ledge', floor: 'cw_acc', gasketLow: 'cw_gasket_low', hepa: 'cw_hepa',
      gasketTop: 'cw_gasket_top', fanLedge: 'cw_fan_ledge', fanPlate: 'cw_roof'
    });
    items.push(C('wall', { id: 'cw_back', name: '뒷벽 (포맥스 5T)', x: W / 2, y: wallY, z: L.backZ, sx: outW, sy: wallH, sz: t, material: 'formax_white_5t' }));
    items.push(C('acrylic_wall', { id: 'cw_front', name: '앞벽 (투명 아크릴 3T)', x: W / 2, y: L.seamDeck / 2, z: L.frontZ, sx: frontW, sy: L.seamDeck, sz: L.ta, material: 'acrylic_3t', opacity: 0.2, cutouts: [tapCutout(L, W / 2, L.seamDeck / 2)] }));
    items.push(C('acrylic_wall', { id: 'cw_front_hepa', name: 'HEPA 점검판 (투명 아크릴 3T)', x: W / 2, y: mid(L.seamDeck, L.plateTop), z: L.frontZ, sx: frontW, sy: n2(L.plateTop - L.seamDeck), sz: L.ta, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(C('wall', {
      id: 'cw_left', name: '왼벽 (케이블홀 타공)', x: -t / 2, y: wallY, z: 0, sx: D, sy: wallH, sz: t, ry: 90,
      cutouts: [
        { id: 'cc_grom', shape: 'circle', u: n2(D * 0.35), v: n2(L.senseY - wallY), diameter: 1.6, label: '케이블 그로밋' },
        { id: 'cc_return', shape: 'rect', u: -L.ductZ, v: n2(L.ductLowY - wallY), w: s.ductW, h: s.ductD, label: '리턴 통로 연결구' }
      ]
    }));
    items.push(C('wall', {
      id: 'cw_right', name: '오른벽 (출입문 개구부)', x: L.partX, y: wallY, z: 0, sx: D, sy: wallH, sz: t, ry: 90,
      cutouts: [{ id: 'cc_door', shape: 'rect', u: 0, v: n2(L.doorY - wallY), w: n2(s.doorW - s.doorLap * 2), h: n2(s.doorH - s.doorLap * 2), label: '출입문' }]
    }));
    items.push(C('hinge_door', { id: 'cw_door', name: '출입문 (경첩)', x: n2(L.dL + 0.25), y: L.doorY, z: 0, sx: s.doorW, sy: s.doorH, sz: L.ta, ry: -90, openAngle: 20 }));

    items.push(C('zone', { id: 'cw_z_b', name: 'B 청정 구역', x: W / 2, y: mid(L.floorTop, L.cleanTop), z: 0, sx: W, sy: L.H, sz: D, color: '#4dabf7', opacity: 0.08, visible: false, flows: cleanFlows(L), memo: '순수 내부 유효 공간 ' + W * 10 + '×' + D * 10 + '×' + L.H * 10 + 'mm · ' + L.volumeL + 'L' }));
    items.push(C('zone', { id: 'cw_z_c', name: 'C 하부 리턴 구역', x: W / 2, y: mid(L.baseTop, L.floorBot), z: 0, sx: W, sy: s.returnH, sz: D, color: '#74c0fc', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_p', name: 'P 분배·HEPA 구역', x: W / 2, y: mid(L.deckTop, L.plateBot), z: 0, sx: W, sy: n2(L.plateBot - L.deckTop), sz: D, color: '#91a7ff', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'cw_z_out', name: '본체 외곽 기준', x: W / 2, y: L.fanTop / 2, z: mid(L.outB, L.outF), sx: outW, sy: L.fanTop, sz: L.outD, color: '#adb5bd', opacity: 0.03, visible: false }));

    items.push(C('fan_120', { id: 'cw_fan_1', name: 'FFU 팬 #1 (12×12cm)', x: L.fanX1, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D11 PWM' }));
    items.push(C('fan_120', { id: 'cw_fan_2', name: 'FFU 팬 #2 (12×12cm)', x: L.fanX2, y: L.fanY, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D12 PWM' }));

    items.push(C('floor_panel', {
      id: 'cw_pm_shelf', name: 'PM-G7 벽면 받침대',
      x: W / 2, y: n2(L.senseY - 0.85), z: n2(L.zB + 1.9), sx: 4.6, sy: 0.5, sz: 3.8,
      material: 'formax_white_5t', color: '#e6ebf2',
      memo: 'PM-G7 수평 설치 받침 (흡기/배기구 전방 개방)'
    }));
    items.push(C('pm_g7', { id: 'cw_pm', name: 'PM-G7 (미세먼지 센서)', x: W / 2, y: L.senseY, z: n2(L.zB + 1.9), sx: 4.7, sy: 1.2, sz: 3.6, rx: 0, ry: 180, rz: 0, pin: 'D17', memo: '흡기/배기구 및 P3 점퍼핀(+Z) 챔버 중앙 개방' }));
    items.push(C('sht31', { id: 'cw_sht', name: 'SHT31 (정밀 온습도 센서)', x: n2(W / 2 - 4.5), y: L.senseY, z: n2(L.zB + 0.2), sx: 1.8, sy: 1.3, sz: 0.4, rx: 0, ry: 0, rz: 0, pin: 'I2C 0x44', memo: 'PTFE 투과창(+Z) 챔버 내부' }));
    items.push(sensorWithTube('cw_sdp', L, '앞 아크릴 외부 설치 · High(+) = 청정 구역 내부, Low(−) = 외부 대기 개방 · 포트 하향'));
    items.push(C('arduino_mega', { id: 'cw_mega', name: 'Arduino Mega 2560', x: n2(L.dL + 16), y: 1, z: 0 }));
    items.push(C('rpi4', { id: 'cw_pi', name: 'Raspberry Pi 4', x: n2(L.dL + 16), y: 1.2, z: -7 }));

    pushPressureTapKit(items, L, 'cw_sdp_', 'cw_sdp', function (T) {
      var ex = n2(W + t - 0.4), megaL = n2(L.dL + 16 - 5.7);
      return [
        [T.sensorX, n2(L.seamDeck - 0.5), n2(T.sensorZ + 0.275)],
        [ex, n2(L.seamDeck - 0.5), n2(L.outF + 0.3)],
        [ex, 0.4, n2(L.outF + 0.3)],
        [n2(ex + 2.5), 0.4, n2(L.outF + 0.3)],
        [n2(megaL - 2.5), 0.4, 6],
        [n2(megaL - 2.5), 1, 1.8],
        [megaL, 1, 1.8]
      ];
    }, ['cw_mega']);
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
