(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var WM = CRStudio.WiredModel = { ID: 'my_full_model_wired', BASE_ID: 'my_full_model' };

  function n3(v) { return CRStudio.round(v, 3); }

  WM.PORTS = {
    hcsr04: { p: [0, -0.945, -0.68], d: [0, -1, 0], r: [1, 0, 0], n: 4 },
    mq135: { p: [0, -0.81, -1.585], d: [0, 0, -1], r: [1, 0, 0], n: 4 },
    sdp810: { p: [0, -0.93, -0.66], d: [0, -1, 0], r: [1, 0, 0], n: 4 },
    rc522: { p: [0, -1.78, 0.22], d: [0, 0, 1], r: [1, 0, 0], n: 8 },
    pm_g7: { p: [1.78, -0.235, -2.475], d: [0, 0, -1], r: [1, 0, 0], n: 4 },
    aht20_bmp280: { p: [0, 0.1735, 0.576], d: [0, 1, 0], r: [1, 0, 0], n: 4, pitch: 0.24 },
    lcd1602_i2c: { p: [-0.96, -0.069, -0.58], d: [0, 0, -1], r: [0, 1, 0], n: 4 },
    water_sensor: { p: [0, 2.765, 0.08], d: [0, 1, 0], r: [1, 0, 0], n: 3 },
    estop_button: { p: [-1.17, -0.2, 0], d: [0, 1, 0], r: [0, 0, 1], n: 3 },
    rgb_led: { p: [1.185, -0.345, 0], d: [1, 0, 0], r: [0, 0, 1], n: 4 },
    ppd42ns: { p: [-2.14, 1.48, -0.34], d: [-1, 0, 0], r: [0, 1, 0], n: 5, pitch: 0.25 },
    rgbled_yf: { p: [-1.36, -0.05, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3 },
    ky021: { p: [-0.875, -0.01, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3 },
    ky012: { p: [-0.875, -0.31, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3 },
    touch_smartkit: { p: [-1.125, -0.16, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3 },
    servo_sg90: { p: [-1.5, -0.928, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3, pitch: 0.09, cable: 1 },
    servo_sf006c: { p: [-1.63, -0.874, 0], d: [-1, 0, 0], r: [0, 0, 1], n: 3, pitch: 0.09, cable: 1 }
  };
  WM.LCD_SIDE_PORT = { p: [-1.37, -0.069, -0.45], d: [-1, 0, 0], r: [0, 1, 0], n: 4 };

  WM.CTRL = {
    x0: 43.5, x1: 64, z0: -21, z1: -7.5, shelfY: 6.5, top: 11,
    t0: { y: 5.4, z: -11.5, w: 4, h: 2 },
    t0p: { y: 3, z: -18.25, w: 3, h: 1.2 },
    riser: { x: 44.6, z: -11.5, w: 1.6, d: 5.4 },
    mega: [58.3, 1.63, -10.7], shield: [58.3, 2.36, -10.7], pi: [59.3, 7.98, -12],
    fan: [48.2, 1.25, -11.1], servo: [50.1, 7.75, -11.1], rail: [55.65, 7.45, -18.15], bb: [45.35, 7.45, -18.2],
    aod: [54.5, 57.1, 59.7, 62.3], aodY: 1.1, aodZ: -18.1, fuse: [46.9, 1.3, -19.1], led: [62.6, 9.9, -6.3]
  };

  function patchControl(by, drop, out) {
    var C = WM.CTRL, T = CRStudio.createItemFromCatalog;
    var w = n3(C.x1 - C.x0), d = n3(C.z1 - C.z0), cx = n3((C.x0 + C.x1) / 2), cz = n3((C.z0 + C.z1) / 2);
    var y2 = n3(C.shelfY + 0.5), postH = n3(C.shelfY - 0.5);
    function set(id, o) { Object.assign(by[id], o); }
    function at(id, p, o) { set(id, Object.assign({ x: n3(p[0]), y: n3(p[1]), z: n3(p[2]) }, o || {})); }

    at('ctrl_shelf_bot', [cx, 0.25, cz], { sx: w, sz: d, memo: '폭 20 → 20.5, 깊이 12 → 13.5 · AOD4184 단자의 16AWG 꺾임 1.2cm와 신호 커넥터 2.4cm를 확보' });
    at('ctrl_shelf_top', [cx, C.shelfY + 0.25, cz], {
      sx: w, sz: d, supportsCutouts: true,
      cutouts: [{ id: 'c_riser', shape: 'rect', u: n3(C.riser.x - cx), v: n3(cz - C.riser.z), w: C.riser.w, h: C.riser.d, label: '층간 선 구멍' }],
      memo: '아랫면 높이 5.25 → 6.5 · 쉴드 핀 위로 커넥터 1.4 + 꺾임 1.0~1.5 + 지나가는 다발 1.0cm · 왼쪽 구멍으로 위층 선 53가닥이 올라감'
    });
    drop.ctrl_post_1 = drop.ctrl_post_3 = drop.ctrl_bb_shelf = true;
    at('ctrl_post_2', [63.7, 0.5 + postH / 2, C.z0 + 0.3], { sy: postH });
    at('ctrl_post_4', [63.7, 0.5 + postH / 2, C.z1 - 0.3], { sy: postH });
    at('ctrl_box', [n3((C.x0 - 0.5 + C.x1) / 2), C.top / 2, cz], { name: '제어부 외곽 (21×13.5×11)', sx: n3(w + 0.5), sz: d, memo: '제어부가 차지하는 자리 · 왼쪽 옆판에 선 진입구 T0과 T0-P · 앞뒤와 오른쪽은 열려 있음' });

    out.push(T('wall', {
      id: 'ctrl_side_l', name: '제어부 왼쪽 옆판 (선 진입구 T0 · T0-P)', x: n3(C.x0 - 0.25), y: C.top / 2, z: cz, sx: d, sy: C.top, sz: 0.5, ry: 90,
      material: 'formax_white_5t', color: '#dfe6f0',
      cutouts: [
        { id: 'c_t0', shape: 'rect', u: n3(cz - C.t0.z), v: n3(C.t0.y - C.top / 2), w: C.t0.w, h: C.t0.h, label: 'T0 신호선 진입구 (100가닥)' },
        { id: 'c_t0p', shape: 'rect', u: n3(cz - C.t0p.z), v: n3(C.t0p.y - C.top / 2), w: C.t0p.w, h: C.t0p.h, label: 'T0-P 12V 전원선 진입구 (16AWG 10 + 얇은 선 1)' }
      ],
      memo: '새로 추가 · 왼쪽 기둥 2개를 대신해 위층을 받침 · 신호선과 12V 전원선이 서로 다른 구멍으로 들어감'
    }));

    at('ctrl_mega', C.mega, { ry: 180, memo: '제어부 아래층 오른쪽 · 180° 돌려 USB-B가 오른쪽 바깥을 봄 · 5mm 서포트 위 · 전원과 통신은 파이 USB-A에서 받음' });
    at('ctrl_mega_shield', C.shield, { ry: 180, matesWith: ['ctrl_mega'], memo: '메가 헤더에 끝까지 꽂은 높이 · 핀 위 여유 3.78cm · USB-B 윗면과 0.05cm라 절연 테이프를 붙임 · V 단자에 다른 5V를 잇지 않음' });
    [[-3.96, -2.32], [-3.26, 2.32], [3.74, -2.3], [3.77, 2.3]].forEach(function (h, i) {
      out.push(T('basic_cyl', { id: 'ctrl_mega_foot_' + (i + 1), name: '메가 받침 서포트 5mm', category: 'structure', x: n3(C.mega[0] - h[0]), y: 0.75, z: n3(C.mega[2] - h[1]), sx: 0.5, sy: 0.5, sz: 0.5, color: '#f1f3f5', matesWith: ['ctrl_mega'], memo: 'M3 플라스틱 서포트' }));
    });
    at('ctrl_pi', C.pi, { memo: '관제 화면, S1, RC522 #1·#2, 부저 (제어부 위층) · 앞뒤 좌우 자리는 그대로, 위층 판과 함께 1.25cm 올라감' });
    at('ctrl_sensor_rail', C.rail, { memo: '센서와 LCD 2개의 5V · 위층 뒤 · 서보 보드 5V와 쉴드 V에 잇지 않음' });
    at('ctrl_mini_bb', C.bb, { memo: 'S11·S12 분압 저항 자리 · 상자 밖 덧판에서 위층 안으로 옮겨 하네스가 내려오는 통로를 비움' });
    at('ctrl_fan_board', C.fan, { ry: 180, memo: 'FFU·에어샤워·가습실 팬 분배 보드 · 아래층 왼쪽 앞 · F1~F3 헤더가 앞을 봄' });
    at('ctrl_servo_board', C.servo, { memo: '서보 7개 분배 보드 · 메가와 층을 바꿔 위층 왼쪽 앞 · 5V는 COK-2310에서만 받음' });
    C.aod.forEach(function (x, i) {
      at('ctrl_mosfet_' + (i + 1), [x, C.aodY, C.aodZ], { ry: 90, memo: '아래층 뒷줄 · 신호 핀은 앞(쉴드 쪽), 16AWG 단자는 뒤 · 방열판 쪽은 비움' });
    });
    at('ctrl_fuse_block', C.fuse, { memo: 'ATO 7.5A와 2A 퓨즈, PCT 레버 커넥터 · 아래층 왼쪽 뒤, T0-P 바로 옆 · 16AWG만 사용' });
    at('ctrl_led_plate', [62.6, 8.75, C.z1 + 0.25], { sy: 4.5 });
    at('ctrl_led', C.led, {});
    ['fan_ffu_1', 'fan_ffu_2', 'fan_airshower'].forEach(function (id) { by[id].cableStub = false; });
  }

  function patchParts(by) {
    function set(id, o) { Object.assign(by[id], o); }
    function hole(id, cut, o) { by[id].cutouts = by[id].cutouts.map(function (c) { return c.id === cut ? Object.assign({}, c, o) : c; }); }
    ['s_lcd_exit', 'lcd_enter'].forEach(function (id) {
      set(id, { i2cSide: true, portOverride: WM.LCD_SIDE_PORT });
      by[id].memo += ' · I2C 핀을 옆으로 꺾인 헤더로 바꿈 (벽까지 0.42cm뿐)';
    });
    set('s_door_in_base', { y: 13.32, memo: 'KY-021을 5mm 띄우는 받침 · 센서와 함께 2.14cm 올림' });
    set('s_door_in', { y: 13.32, rx: 0, memo: '180° 돌려 핀이 위를 봄 (아래로는 바닥까지 2.31cm뿐) · 유리관 높이 12.25는 그대로라 자석과 맞음 · 닫히면 LOW · 선은 P-D 구멍' });
    set('s_us_shelf', { z: 9.025, sz: 1.15, memo: '핀과 커넥터가 내려가게 깊이를 1.25에서 1.15로 줄임 · 앞판과 4mm' });
    set('s_us', { z: 9.15 });
    by.s_us.memo += ' · 커넥터가 앞판에 닿지 않게 0.5mm 뒤로';
    ['btn_estop_mock', 's_rfid_mock'].forEach(function (id) { set(id, { bomSplit: true }); });
    set('s_touch', { y: 5 });
    by.s_touch.memo = '조작부 세 번째 · 1cm 올려 핀 아래에 커넥터와 꺾임 자리를 둠 · 손대면 황색등이 켜지고 꺼짐 · 선은 24-2 구멍';
    var P = by.w_ctrl_panel;
    hole('w_ctrl_panel', 'c_rfid2', { u: n3(30.95 - P.x), w: 0.6 });
    hole('w_ctrl_panel', 'c_estop', { v: n3(1.5 - P.y) });
    hole('w_ctrl_panel', 'c_touch', { v: n3(1.5 - P.y) });
    P.memo = '[L 하단] RC522 #2 · 비상 정지 버튼 · 터치 센서를 모으는 판 · 선 구멍 3개를 커넥터가 꺾이는 자리로 옮김';
    by.s_grommet_24.memo = 'S1 · S6 · S7 · LCD #2 · 안쪽 문 서보 · 황색등 · 부저 선 25가닥 · 청정 구역의 하나뿐인 선 구멍 · 글루건 밀봉 (실리콘 금지)';
  }

  WM.worldPort = function (it) {
    var P = it.portOverride || WM.PORTS[it.kind], k = Math.PI / 180;
    var q = new THREE.Quaternion().setFromEuler(new THREE.Euler((it.rx || 0) * k, (it.ry || 0) * k, (it.rz || 0) * k, it.rotOrder || 'YXZ'));
    function R(a) { return new THREE.Vector3(a[0], a[1], a[2]).applyQuaternion(q); }
    function A(v) { return [n3(v.x), n3(v.y), n3(v.z)]; }
    var p = R(P.p).add(new THREE.Vector3(it.x, it.y, it.z)), d = R(P.d).normalize(), r = R(P.r).normalize(), pins = [], step = P.pitch || 0.254;
    for (var i = 0; i < P.n; i++) pins.push(A(p.clone().addScaledVector(r, (i - (P.n - 1) / 2) * step)));
    return { p: A(p), d: A(d), row: A(r), pins: pins, cable: !!P.cable };
  };

  WM.holeAt = function (panel, cutId) {
    var c = panel.cutouts.filter(function (o) { return o.id === cutId; })[0];
    return panel.ry === 90 ?
      { side: true, x: panel.x, y: n3(panel.y + c.v), z: n3(panel.z - c.u), w: c.w, h: c.h } :
      { side: false, x: n3(panel.x + c.u), y: n3(panel.y + c.v), z: panel.z, w: c.w, h: c.h };
  };

  WM.buildParts = function () {
    var items = CRStudio.Templates.get(WM.BASE_ID), by = {}, drop = {}, extra = [];
    items.forEach(function (it) { by[it.id] = it; });
    patchControl(by, drop, extra);
    patchParts(by);
    return items.filter(function (it) { return !drop[it.id]; }).concat(extra);
  };

  WM.build = function () {
    var items = WM.buildParts();
    return items.concat(CRStudio.WiredRoutes ? CRStudio.WiredRoutes.build(items) : []);
  };
})(window);
