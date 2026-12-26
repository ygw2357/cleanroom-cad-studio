/* 클린룸 하드웨어 CAD 스튜디오 — 기본 템플릿 및 레거시 JSON 변환기 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var C = CRStudio.createItemFromCatalog;

  function buildModularCleanroom() {
    var items = [];
    // Dimensions (cm): X=[0..40], Z=[-13..13], Y=[0..80.5]
    // B Clean Zone X=[0..26], D Airshower X=[26..40]
    // Y layers: 0(floor), 6(access floor), 36(B top / HEPA), 43(FFU deck), 80.5(roof)

    /* --- 1. 구조 · 벽체 (실제 편집/타공 가능한 패널) --- */
    items.push(C('floor_panel', {
      id: 'w_floor_base', name: '하부 베이스 바닥판',
      x: 20, y: 0.25, z: 0, sx: 40, sy: 0.5, sz: 26,
      material: 'formax_dark_5t', color: '#3b4452', memo: '전체 하부 기밀 바닥판'
    }));
    items.push(C('access_floor', {
      id: 'w_access_floor', name: 'B구역 타공판 Access Floor',
      x: 13, y: 6, z: 0, sx: 25.4, sy: 0.3, sz: 25.0,
      material: 'perforated_3t', color: '#cfd7e0', memo: '수직 층류 하부 리턴 타공 바닥'
    }));
    items.push(C('floor_panel', {
      id: 'w_hepa_deck', name: 'HEPA 격벽판 (y=36)',
      x: 20, y: 36, z: 0, sx: 40, sy: 0.5, sz: 26,
      material: 'formax_white_5t', color: '#e6ebf2',
      cutouts: [
        { id: 'c_hepa', shape: 'rect', u: -7, v: 0, w: 22, h: 22, label: 'HEPA 개구부' }
      ],
      memo: 'B 청정 구역 ↔ 분배 공간 경계판'
    }));
    items.push(C('floor_panel', {
      id: 'w_ffu_deck', name: 'FFU 팬 데크 (y=43)',
      x: 20, y: 43, z: 0, sx: 40, sy: 0.5, sz: 26,
      material: 'formax_white_5t', color: '#dfe6f0',
      cutouts: [
        { id: 'c_ffu_1', shape: 'circle', u: -13, v: 0, diameter: 11.5, label: '120mm FFU 팬홀 #1' },
        { id: 'c_ffu_2', shape: 'circle', u: -1,  v: 0, diameter: 11.5, label: '120mm FFU 팬홀 #2' }
      ],
      memo: '상류 챔버 ↔ 분배 공간 FFU 12×12cm 팬 2개 장착판'
    }));
    items.push(C('floor_panel', {
      id: 'w_roof', name: '상단 천장판 (y=80.5)',
      x: 20, y: 80.5, z: 0, sx: 40, sy: 0.5, sz: 26,
      material: 'formax_white_5t', color: '#e6ebf2',
      cutouts: [
        { id: 'c_intake', shape: 'rect', u: 13, v: 0, w: 12, h: 12, label: '외기 흡입구' }
      ],
      memo: '외기 필터 카세트 12×12cm 장착 천장'
    }));

    // Back wall (full)
    items.push(C('wall', {
      id: 'w_back', name: '뒷벽 (포맥스 5T)',
      x: 20, y: 40.25, z: -13, sx: 40, sy: 80.5, sz: 0.5,
      material: 'formax_white_5t', color: '#dce4ee',
      cutouts: [
        { id: 'c_cable_back', shape: 'circle', u: 0, v: -13, diameter: 1.6, label: '카메라/센서 그로밋' }
      ],
      memo: '후면 구조 벽체'
    }));

    // Left wall (full with Ø50 duct cutouts)
    items.push(C('wall', {
      id: 'w_left', name: '왼벽 (포맥스 5T · 덕트 타공)',
      x: 0, y: 40.25, z: 0, sx: 26, sy: 80.5, sz: 0.5, ry: 90,
      material: 'formax_white_5t', color: '#e6ebf2',
      cutouts: [
        { id: 'c_duct_low', shape: 'circle', u: -5, v: -36.5, diameter: 5.0, label: '리턴 덕트 하' },
        { id: 'c_duct_hi',  shape: 'circle', u: -5, v: 35.5,  diameter: 5.0, label: '리턴 덕트 상' }
      ],
      memo: '좌측 재순환 주름관 Ø50 연결 벽'
    }));

    // Right wall lower (airshower outer door cutout)
    items.push(C('wall', {
      id: 'w_right_low', name: '오른벽 하단 (에어샤워 외문)',
      x: 40, y: 21.5, z: 0, sx: 26, sy: 43, sz: 0.5, ry: 90,
      material: 'formax_white_5t', color: '#e6ebf2',
      cutouts: [
        { id: 'c_out_door', shape: 'rect', u: 0, v: -7.5, w: 10, h: 16, label: '외부 출입문 10×16' }
      ],
      memo: '에어샤워실 외부 출입문 개구부'
    }));
    // Right wall upper (acrylic)
    items.push(C('acrylic_wall', {
      id: 'w_right_hi', name: '오른벽 상단 (투명 아크릴 3T)',
      x: 40, y: 61.75, z: 0, sx: 26, sy: 37.5, sz: 0.3, ry: 90,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.22,
      memo: '상류 챔버 측면 관찰용 아크릴'
    }));

    // Internal partition B <-> D with inner door cutout
    items.push(C('wall', {
      id: 'w_partition_bd', name: 'B↔D 내부 격벽 (에어샤워 내문)',
      x: 26, y: 18, z: 0, sx: 26, sy: 36, sz: 0.5, ry: 90,
      material: 'formax_white_5t', color: '#d7e0ea',
      cutouts: [
        { id: 'c_in_door', shape: 'rect', u: 0, v: -4, w: 10, h: 16, label: '내부 출입문 10×16' }
      ],
      memo: '청정 구역과 에어샤워실 분리 격벽'
    }));

    // Front transparent acrylic panels (split so user can toggle each individually)
    items.push(C('acrylic_wall', {
      id: 'w_front_a', name: '앞판 A 상류 챔버 (아크릴 3T)',
      x: 20, y: 61.75, z: 13, sx: 40, sy: 37.5, sz: 0.3,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.2,
      memo: '상류 챔버 전면 투명 아크릴'
    }));
    items.push(C('acrylic_wall', {
      id: 'w_front_b', name: '앞판 B 청정 구역 (아크릴 3T)',
      x: 13, y: 21, z: 13, sx: 26, sy: 30, sz: 0.3,
      material: 'acrylic_3t', color: '#a5d8ff', opacity: 0.18,
      memo: '청정 구역 전면 관찰용 아크릴 (내부 센서 편집 시 눈 아이콘으로 숨김 가능)'
    }));
    items.push(C('acrylic_wall', {
      id: 'w_front_d', name: '앞판 D 에어샤워 (아크릴 3T)',
      x: 33, y: 21, z: 13, sx: 14, sy: 30, sz: 0.3,
      material: 'acrylic_3t', color: '#ffd8a8', opacity: 0.18,
      memo: '에어샤워실 전면 관찰용 아크릴'
    }));

    // Hinged Airshower Doors
    items.push(C('hinge_door', {
      id: 'door_outer', name: '에어샤워 바깥문 (경첩)',
      x: 40.3, y: 14, z: 0, sx: 10, sy: 16, sz: 0.4, ry: -90,
      openAngle: 25, color: '#e8891c', opacity: 0.65,
      memo: '외부 출입문 · 서보 D28 연동'
    }));
    items.push(C('hinge_door', {
      id: 'door_inner', name: '에어샤워 안쪽문 (경첩)',
      x: 26.3, y: 14, z: 0, sx: 10, sy: 16, sz: 0.4, ry: -90,
      openAngle: 15, color: '#f59f00', opacity: 0.65,
      memo: '청정실 연결문 · 서보 D27 연동 (이중문 인터록)'
    }));

    // Gasket frames at module boundaries
    items.push(C('gasket_frame', {
      id: 'gasket_mid', name: '하단↔중단 실리콘 패킹',
      x: 20, y: 36.25, z: 0, sx: 40.2, sy: 0.4, sz: 26.2,
      frameBar: 0.8, memo: '양압 기밀 패킹 (하↔중)'
    }));
    items.push(C('gasket_frame', {
      id: 'gasket_top', name: '중단↔상단 실리콘 패킹',
      x: 20, y: 43.25, z: 0, sx: 40.2, sy: 0.4, sz: 26.2,
      frameBar: 0.8, memo: '양압 기밀 패킹 (중↔상)'
    }));

    // Translucent Zone Guides (initially hidden so real walls stand out)
    items.push(C('zone', { id: 'z_a', name: 'A 상류 챔버 구역', x: 20, y: 61.75, z: 0, sx: 39, sy: 37, sz: 25, color: '#74c0fc', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'z_b', name: 'B 청정 구역',      x: 13, y: 21,    z: 0, sx: 25, sy: 29, sz: 25, color: '#4dabf7', opacity: 0.08, visible: false }));
    items.push(C('zone', { id: 'z_d', name: 'D 에어샤워 구역',  x: 33, y: 21,    z: 0, sx: 13, sy: 29, sz: 25, color: '#ffd43b', opacity: 0.08, visible: false }));

    /* --- 2. 공조 · 구동 --- */
    items.push(C('fan_120', {
      id: 'fan_ffu_1', name: 'FFU 주 송풍팬 #1 (12×12cm)',
      x: 7, y: 41.5, z: 0, sx: 12, sy: 2.5, sz: 12,
      pin: 'D11 PWM', memo: '12×12cm 정압 팬 #1 (좌) · TACH D18 · 2개 밀착 배치'
    }));
    items.push(C('fan_120', {
      id: 'fan_ffu_2', name: 'FFU 주 송풍팬 #2 (12×12cm)',
      x: 19, y: 41.5, z: 0, sx: 12, sy: 2.5, sz: 12,
      pin: 'D12 PWM', memo: '12×12cm 정압 팬 #2 (우) · TACH D19 · 2개 밀착 배치'
    }));
    items.push(C('fan_120', {
      id: 'fan_airshower', name: '에어샤워 송풍팬 (P12 Pro)',
      x: 33, y: 34.5, z: 0, sx: 12, sy: 2.5, sz: 12,
      pin: 'D12 PWM', memo: '에어샤워 수직 분사 팬 · TACH D19'
    }));
    items.push(C('hepa_filter', {
      id: 'hepa_main', name: 'HEPA H11 필터',
      x: 13, y: 37.5, z: 0, sx: 24, sy: 2.5, sz: 24,
      memo: 'ISO Class 8 이하 청정 유지용 메인 필터'
    }));
    items.push(C('prefilter', {
      id: 'prefilter_top', name: '상류 프리필터 서랍',
      x: 20, y: 74, z: 0, sx: 38.5, sy: 2, sz: 24.5,
      memo: '1차 부직포 여과 서랍'
    }));
    items.push(C('peltier_kit', {
      id: 'peltier_dehum', name: '제습 펠티어 키트',
      x: 11, y: 56, z: -6, sx: 10, sy: 8, sz: 10,
      color: '#4dabf7', pin: 'D3 MOSFET', memo: '냉각면 결로 제습'
    }));
    items.push(C('peltier_kit', {
      id: 'peltier_heat', name: '재가열 펠티어 키트',
      x: 29, y: 56, z: -6, sx: 10, sy: 8, sz: 10,
      color: '#f0907a', pin: 'D5 MOSFET', memo: '제습 후 항온 재가열'
    }));
    items.push(C('humidifier', {
      id: 'humid_box', name: '가습실 챔버',
      x: 8, y: 54, z: 5.5, sx: 12, sy: 10, sz: 10,
      memo: '초음파 가습 모듈'
    }));
    items.push(C('fan_80', {
      id: 'fan_humid', name: '가습실 보조 팬 80mm',
      x: 8, y: 60.2, z: 5.5, sx: 8, sy: 2, sz: 8,
      pin: 'D6 MOSFET', memo: '가습 확산용 5V 팬'
    }));
    items.push(C('water_bottle', {
      id: 'bottle_feed', name: '급수 물통 500ml',
      x: -7, y: 10.5, z: 6, sx: 6.5, sy: 21, sz: 6.5,
      memo: '가습 급수 / 응축 드레인'
    }));
    items.push(C('servo_sg90', {
      id: 'srv_intake', name: '외기 댐퍼 서보 (SG90)',
      x: 33, y: 81.9, z: -8, sx: 2.3, sy: 2.9, sz: 1.2,
      pin: 'D26', memo: '외기 흡입구 개폐 서보'
    }));
    items.push(C('rgb_led', {
      id: 'led_status', name: '상태 RGB LED (청정실)',
      x: 13, y: 34.5, z: 12.1, sx: 2, sy: 1.5, sz: 0.8,
      pin: 'D41~D43', memo: '청정도/양압 상태 표시'
    }));

    /* --- 3. 센서 (벽면 부착·자유 이동 가능) --- */
    items.push(C('pm_g7', {
      id: 's_pmg7', name: 'PM-G7 (미세먼지 센서)',
      x: 13, y: 18, z: -11.9, sx: 4.8, sy: 1.2, sz: 3.7, rx: 90,
      pin: 'D17', memo: '실내 청정구역 · ISO Class 8 이하 판정 주 센서'
    }));
    items.push(C('ppd42ns', {
      id: 's_ppd', name: 'PPD42NS (광학 먼지 센서)',
      x: -1.8, y: 20, z: 4, sx: 5.9, sy: 4.5, sz: 2.2, ry: -90,
      pin: 'D25', memo: '외부 비교 · 외부 입자 농도 기준'
    }));
    items.push(C('sdp810', {
      id: 's_sdp', name: 'SDP810 (차압 센서)',
      x: 2, y: 29, z: -11.8, sx: 3.2, sy: 2.0, sz: 1.2,
      pin: 'I2C D20/21', memo: '양압(+5~15Pa) 차압 모니터링'
    }));
    items.push(C('mq135', {
      id: 's_mq_in', name: 'MQ-135 (유해가스 센서)',
      x: 5, y: 12, z: -11.5, sx: 3.2, sy: 2.2, sz: 2.0, rx: 90,
      pin: 'A2', memo: '실내 · 청정구역 실내 유해가스'
    }));
    items.push(C('mq135', {
      id: 's_mq_out', name: 'MQ-135 (유해가스 센서)',
      x: 33, y: 82.2, z: 0, sx: 3.2, sy: 2.2, sz: 2.0,
      pin: 'A3', memo: '외기 흡입 · 상단 외기 유입 가스 감지'
    }));
    items.push(C('dht11', {
      id: 's_dht_b', name: 'DHT11 (온습도 센서)',
      x: 19, y: 25, z: -12.3, sx: 1.6, sy: 1.2, sz: 0.6,
      pin: 'D22', memo: '#1 B 청정구역 온습도'
    }));
    items.push(C('dht11', {
      id: 's_dht_a', name: 'DHT11 (온습도 센서)',
      x: 20, y: 66, z: -12.3, sx: 1.6, sy: 1.2, sz: 0.6,
      pin: 'D23', memo: '#2 A 상류챔버 온습도'
    }));
    items.push(C('dht11', {
      id: 's_dht_d', name: 'DHT11 (온습도 센서)',
      x: 33, y: 25, z: -12.3, sx: 1.6, sy: 1.2, sz: 0.6,
      pin: 'D24', memo: '#3 D 에어샤워실 온습도'
    }));
    items.push(C('sht31', {
      id: 's_sht', name: 'SHT31 (정밀 온습도 센서)',
      x: 13, y: 27, z: -12.4, sx: 1.8, sy: 1.5, sz: 0.4,
      pin: 'I2C 0x44', memo: '항온·항습 제어 기준 (22~23°C, 40~45%RH)'
    }));
    items.push(C('bh1750', {
      id: 's_bh', name: 'BH1750 (조도 센서)',
      x: 23, y: 20, z: -12.4, sx: 1.8, sy: 1.4, sz: 0.4,
      pin: 'I2C 0x23', memo: '청정실 내부 조도'
    }));
    items.push(C('ntc10k', {
      id: 's_ntc1', name: 'NTC 10k (온도 센서)',
      x: 11, y: 60.5, z: -3.5, sx: 0.6, sy: 2.5, sz: 0.6,
      pin: 'A0', memo: '제습부 · 냉각 블록 온도 감시'
    }));
    items.push(C('hcsr04', {
      id: 's_us', name: 'HC-SR04 (초음파 센서)',
      x: 33, y: 28, z: -11.9, sx: 4.5, sy: 2.0, sz: 1.5,
      pin: 'D34/35', memo: '에어샤워 · 출입자/시편 진입 감지'
    }));
    items.push(C('rc522', {
      id: 's_rfid', name: 'RC522 (RFID 출입 센서)',
      x: 40.5, y: 18, z: 9, sx: 6.0, sy: 4.0, sz: 0.4, ry: 90,
      pin: 'Pi SPI', memo: '외부 출입 인증 리더기'
    }));
    items.push(C('ov5647', {
      id: 's_cam', name: 'OV5647 (카메라 센서)',
      x: 13, y: 31, z: -12.1, sx: 2.5, sy: 2.4, sz: 0.9,
      pin: 'Pi CSI', memo: '청정 구역 내부 영상 모니터링'
    }));

    /* --- 4. 배관 · 제어 --- */
    items.push(C('control_box', {
      id: 'ctrl_box', name: '제어함 (전장 케이스)',
      x: 56, y: 6.5, z: 0, sx: 22, sy: 12, sz: 18,
      memo: 'Mega + Pi4 + 어댑터 수납 케이스'
    }));
    items.push(C('arduino_mega', {
      id: 'ctrl_mega', name: 'Arduino Mega 2560',
      x: 51, y: 1.5, z: 2, sx: 10.16, sy: 1.5, sz: 5.33,
      pin: 'USB Serial', memo: '메인 센서 수집·제어'
    }));
    items.push(C('rpi4', {
      id: 'ctrl_pi', name: 'Raspberry Pi 4',
      x: 61, y: 1.7, z: -2, sx: 8.5, sy: 1.7, sz: 5.6,
      pin: '5V 3A', memo: '중앙 관제·웹 대시보드'
    }));

    // Recirculation Duct Path (Ø5cm)
    items.push({
      id: 'pipe_recirc',
      kind: 'pipe_path',
      name: '재순환 주름관 Ø50',
      category: 'control',
      x: 0, y: 0, z: 0, sx: 5, sy: 5, sz: 5,
      rx: 0, ry: 0, rz: 0,
      diameter: 5.0,
      color: '#4dabf7',
      opacity: 0.65,
      pin: '덕트',
      memo: '하부 C리턴 → 상류 챔버 순환 덕트',
      points: [
        [0, 3.8, -5],
        [-4.2, 3.8, -5],
        [-4.2, 75.5, -5],
        [0, 75.5, -5]
      ],
      visible: true,
      locked: false
    });

    return items;
  }

  function buildCompactChamber() {
    var items = [];
    // 24×20×20cm compact cleanroom chamber (two flush 12×12cm FFU fans)
    items.push(C('floor_panel', { id: 'cw_base', name: '바닥판 (포맥스 5T)', x: 12, y: 0.25, z: 0, sx: 24, sy: 0.5, sz: 20, material: 'formax_dark_5t', color: '#343b46' }));
    items.push(C('access_floor', { id: 'cw_acc', name: '타공판 Access Floor', x: 12, y: 3.5, z: 0, sx: 23, sy: 0.3, sz: 19, material: 'perforated_3t', color: '#cfd7e0' }));
    items.push(C('floor_panel', {
      id: 'cw_roof', name: '천장 FFU 판 (12×12×2 타공)', x: 12, y: 20, z: 0, sx: 24, sy: 0.5, sz: 20,
      material: 'acrylic_3t', color: '#9fd8ff', opacity: 0.35,
      cutouts: [
        { id: 'cc_ffu_1', shape: 'circle', u: -6, v: 0, diameter: 11.2, label: '120mm FFU #1' },
        { id: 'cc_ffu_2', shape: 'circle', u:  6, v: 0, diameter: 11.2, label: '120mm FFU #2' }
      ]
    }));
    items.push(C('wall', { id: 'cw_back', name: '뒷벽 (포맥스 5T)', x: 12, y: 10, z: -10, sx: 24, sy: 20, sz: 0.5, material: 'formax_white_5t' }));
    items.push(C('acrylic_wall', { id: 'cw_front', name: '앞벽 (투명 아크릴 3T)', x: 12, y: 10, z: 10, sx: 24, sy: 20, sz: 0.3, material: 'acrylic_3t', opacity: 0.2 }));
    items.push(C('wall', { id: 'cw_left', name: '왼벽 (케이블홀 타공)', x: 0, y: 10, z: 0, sx: 20, sy: 20, sz: 0.5, ry: 90, cutouts: [{ id: 'cc_grom', shape: 'circle', u: -5, v: -4, diameter: 1.6, label: '케이블 그로밋' }] }));
    items.push(C('wall', { id: 'cw_right', name: '오른벽 (출입문 개구부)', x: 24, y: 10, z: 0, sx: 20, sy: 20, sz: 0.5, ry: 90, cutouts: [{ id: 'cc_door', shape: 'rect', u: 0, v: -2, w: 9, h: 12, label: '출입문 9×12' }] }));
    items.push(C('hinge_door', { id: 'cw_door', name: '출입문 (경첩)', x: 24.3, y: 8, z: 0, sx: 9, sy: 12, sz: 0.4, ry: -90, openAngle: 20 }));

    items.push(C('fan_120', { id: 'cw_fan_1', name: 'FFU 팬 #1 (12×12cm)', x: 6, y: 21.5, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D11 PWM' }));
    items.push(C('fan_120', { id: 'cw_fan_2', name: 'FFU 팬 #2 (12×12cm)', x: 18, y: 21.5, z: 0, sx: 12, sy: 2.5, sz: 12, pin: 'D12 PWM' }));
    items.push(C('hepa_filter', { id: 'cw_hepa', name: 'HEPA H11 필터', x: 12, y: 18.6, z: 0, sx: 22, sy: 2.0, sz: 18 }));

    items.push(C('pm_g7', { id: 'cw_pm', name: 'PM-G7 (미세먼지 센서)', x: 8, y: 10, z: -8.9, rx: 90, pin: 'D17' }));
    items.push(C('sht31', { id: 'cw_sht', name: 'SHT31 (정밀 온습도 센서)', x: 15, y: 12, z: -9.4, pin: 'I2C 0x44' }));
    items.push(C('sdp810', { id: 'cw_sdp', name: 'SDP810 (차압 센서)', x: 4, y: 14, z: -9.0, pin: 'I2C D20/21' }));
    items.push(C('bh1750', { id: 'cw_bh', name: 'BH1750 (조도 센서)', x: 19, y: 10, z: -9.4, pin: 'I2C 0x23' }));
    items.push(C('arduino_mega', { id: 'cw_mega', name: 'Arduino Mega 2560', x: 34, y: 1, z: 0 }));
    items.push(C('rpi4', { id: 'cw_pi', name: 'Raspberry Pi 4', x: 34, y: 1.2, z: -7 }));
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

  function convertV35ToItems(jsonData) {
    if (!jsonData || !Array.isArray(jsonData.objects)) return null;
    var hiddenSet = {};
    if (Array.isArray(jsonData.hidden)) {
      jsonData.hidden.forEach(function (hp) { hiddenSet[hp] = true; });
    }
    // Skip blade cylinders that are merged into interactive single-piece fan models (supports both v3.6 & v4.2 IDs)
    var isV42 = Number(jsonData.v) >= 40;
    var skipIds = isV42
      ? { o154: true, o176: true, o178: true, o323: true }
      : { o116: true, o129: true, o131: true, o168: true };
    var fanPlateId = isV42 ? 'o174' : 'o127';
    var ffu1Id = isV42 ? 'o175' : 'o128';
    var ffu2Id = isV42 ? 'o177' : 'o130';
    var airFanId = isV42 ? 'o322' : 'o167';
    var humidFanId = isV42 ? 'o153' : 'o115';

    var out = [];
    jsonData.objects.forEach(function (o, idx) {
      if (skipIds[o.id]) return;
      var isHidden = Boolean(hiddenSet[o.part]);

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
        out.push(C('fan_120', {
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
        }));
        return;
      }
      if (o.id === ffu2Id) {
        out.push(C('fan_120', {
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
        }));
        return;
      }

      // Airshower vertical wall-mounted P12 Pro fan (exact v4.2 / v3.6 position)
      if (o.id === airFanId) {
        out.push(C('fan_120', {
          id: 'fan_airshower',
          name: '에어샤워 팬 P12 Pro (12×12cm)',
          x: Number(o.x) || 31, y: Number(o.y) || 14.5, z: Number(o.z) || -18.25,
          sx: 12, sy: 2.5, sz: 12,
          rx: 90,
          color: o.color || '#1f5fb0',
          opacity: 1,
          rotOrder: 'XYZ',
          pin: 'D12 PWM',
          part: o.part || '',
          visible: !isHidden,
          memo: o.part || '20 에어샤워 팬 상자 P12 Pro'
        }));
        return;
      }

      // Humidifier 80mm vertical fan
      if (o.id === humidFanId) {
        out.push(C('fan_80', {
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
        }));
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

  CRStudio.Templates = {
    list: [
      { id: 'v42_exact',         label: '청정구역 24×20×20 최신 (v4.2 · 434개 · FFU 12×12×2)' },
      { id: 'v46_colleague',     label: '동료 v4.6 모델 (426개 · LCD1602 · SF006C)' },
      { id: 'v47_colleague',     label: '동료 v4.7 최신 모델 (426개 · LCD→RFID 위)' },
      { id: 'modular_cleanroom', label: '단순화 3단 클린룸 (벽체 타공 편집용)' },
      { id: 'compact_chamber',   label: '컴팩트 챔버 (24×20×20)' },
      { id: 'empty_workbench',   label: '빈 작업판 (60×60)' }
    ],
    get: function (id) {
      if (id === 'v47_colleague') return buildV47Colleague();
      if (id === 'v46_colleague') return buildV46Colleague();
      if (id === 'modular_cleanroom') return buildModularCleanroom();
      if (id === 'compact_chamber') return buildCompactChamber();
      if (id === 'empty_workbench') return buildEmptyWorkbench();
      return buildV42Exact();
    },
    importLegacyV35: function (jsonData) {
      return convertV35ToItems(jsonData);
    }
  };
})(window);
