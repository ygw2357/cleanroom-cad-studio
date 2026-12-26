/* 클린룸 하드웨어 CAD 스튜디오 — 재질/타공 프리셋 및 부품 카탈로그 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};

  CRStudio.CATEGORY_META = {
    basic:     { label: '기본 도형',   short: '도형', color: '#e8590c', order: 0 },
    structure: { label: '구조 · 벽체', short: '구조', color: '#6ea8fe', order: 1 },
    sensor:    { label: '센서',       short: '센서', color: '#20c997', order: 2 },
    actuator:  { label: '공조 · 구동', short: '구동', color: '#f59f00', order: 3 },
    control:   { label: '배관 · 제어', short: '제어', color: '#b197fc', order: 4 },
    zone:      { label: '구역 (참고)', short: '구역', color: '#74c0fc', order: 5 }
  };

  CRStudio.MATERIALS = {
    acrylic_3t: {
      id: 'acrylic_3t',
      label: '투명 아크릴 3T',
      thickness: 0.3,
      color: '#9fd8ff',
      opacity: 0.28,
      transparent: true,
      metalness: 0.1,
      roughness: 0.15,
      perforated: false
    },
    acrylic_2t: {
      id: 'acrylic_2t',
      label: '투명 아크릴 2T',
      thickness: 0.2,
      color: '#b4e2ff',
      opacity: 0.24,
      transparent: true,
      metalness: 0.08,
      roughness: 0.15,
      perforated: false
    },
    formax_white_5t: {
      id: 'formax_white_5t',
      label: '포맥스 5T (화이트)',
      thickness: 0.5,
      color: '#e6ebf2',
      opacity: 1,
      transparent: false,
      metalness: 0.02,
      roughness: 0.7,
      perforated: false
    },
    formax_dark_5t: {
      id: 'formax_dark_5t',
      label: '포맥스 5T (차콜)',
      thickness: 0.5,
      color: '#343b46',
      opacity: 1,
      transparent: false,
      metalness: 0.05,
      roughness: 0.7,
      perforated: false
    },
    woodrock_5t: {
      id: 'woodrock_5t',
      label: '우드락 5T',
      thickness: 0.5,
      color: '#dfc996',
      opacity: 1,
      transparent: false,
      metalness: 0,
      roughness: 0.85,
      perforated: false
    },
    perforated_3t: {
      id: 'perforated_3t',
      label: '타공판 3T',
      thickness: 0.3,
      color: '#cfd7e0',
      opacity: 1,
      transparent: false,
      metalness: 0.25,
      roughness: 0.45,
      perforated: true
    },
    alu_profile: {
      id: 'alu_profile',
      label: '알루미늄 프로파일',
      thickness: 2.0,
      color: '#b0b8c1',
      opacity: 1,
      transparent: false,
      metalness: 0.55,
      roughness: 0.35,
      perforated: false
    },
    gasket: {
      id: 'gasket',
      label: '실리콘 패킹',
      thickness: 0.3,
      color: '#3f4650',
      opacity: 1,
      transparent: false,
      metalness: 0,
      roughness: 0.9,
      perforated: false
    },
    zone_tint: {
      id: 'zone_tint',
      label: '구역 참고용',
      thickness: 0,
      color: '#7db7e8',
      opacity: 0.12,
      transparent: true,
      metalness: 0,
      roughness: 0.9,
      perforated: false
    }
  };

  CRStudio.CUTOUT_PRESETS = [
    { id: 'fan120',   label: '120mm 팬홀 (Ø11.5cm)', shape: 'circle', diameter: 11.5 },
    { id: 'fan80',    label: '80mm 팬홀 (Ø7.6cm)',   shape: 'circle', diameter: 7.6 },
    { id: 'duct50',   label: '덕트/주름관 (Ø5.0cm)', shape: 'circle', diameter: 5.0 },
    { id: 'grommet',  label: '케이블 그로밋 (Ø1.6cm)', shape: 'circle', diameter: 1.6 },
    { id: 'door',     label: '출입문 개구부 (10×16cm)', shape: 'rect', w: 10, h: 16 },
    { id: 'window',   label: '관찰창 (18×18cm)',      shape: 'rect', w: 18, h: 18 },
    { id: 'intake',   label: '외기 흡입구 (12×12cm)', shape: 'rect', w: 12, h: 12 }
  ];

  CRStudio.CATALOG = {
    basic: [
      {
        kind: 'basic_box',
        name: '상자',
        sx: 10, sy: 10, sz: 10,
        color: '#e03131',
        opacity: 1,
        category: 'basic',
        memo: '기본 빨간 상자 — 자유롭게 크기와 높이를 바꿔보세요'
      },
      {
        kind: 'basic_cyl',
        name: '원기둥',
        sx: 8, sy: 10, sz: 8,
        color: '#f76707',
        opacity: 1,
        category: 'basic',
        memo: '기본 주황 원기둥 — 기둥, 덕트, 지지대로 쓰기 좋아요'
      },
      {
        kind: 'basic_sphere',
        name: '구',
        sx: 8, sy: 8, sz: 8,
        color: '#1c7ed6',
        opacity: 1,
        category: 'basic',
        memo: '기본 파란 구 — 모서리 표시나 조형에 사용하세요'
      },
      {
        kind: 'basic_wedge',
        name: '지붕 / 경사면',
        sx: 10, sy: 8, sz: 10,
        color: '#2f9e44',
        opacity: 1,
        category: 'basic',
        memo: '기본 초록 지붕(삼각 경사면) — 빗면이나 받침대로 좋아요'
      }
    ],
    structure: [
      {
        kind: 'wall',
        name: '포맥스 벽체 5T',
        sx: 26, sy: 30, sz: 0.5,
        material: 'formax_white_5t',
        color: '#e6ebf2',
        opacity: 1,
        panelPlane: 'xy',
        supportsCutouts: true,
        category: 'structure',
        memo: '단열·차광 구조 벽체 (타공 편집 가능)'
      },
      {
        kind: 'acrylic_wall',
        name: '아크릴 벽체 3T',
        sx: 26, sy: 30, sz: 0.3,
        material: 'acrylic_3t',
        color: '#9fd8ff',
        opacity: 0.28,
        panelPlane: 'xy',
        supportsCutouts: true,
        category: 'structure',
        memo: '내부 관찰용 투명 아크릴 벽체'
      },
      {
        kind: 'floor_panel',
        name: '바닥 / 천장판 5T',
        sx: 40, sy: 0.5, sz: 26,
        material: 'formax_white_5t',
        color: '#dde4ee',
        opacity: 1,
        panelPlane: 'xz',
        supportsCutouts: true,
        category: 'structure',
        memo: '수평 격벽·바닥·천장판 (팬홀/덕트 타공 가능)'
      },
      {
        kind: 'access_floor',
        name: '타공판 Access Floor',
        sx: 25.5, sy: 0.3, sz: 25.5,
        material: 'perforated_3t',
        color: '#cfd7e0',
        opacity: 1,
        panelPlane: 'xz',
        supportsCutouts: true,
        category: 'structure',
        memo: '수직 층류 리턴용 하부 타공 바닥판'
      },
      {
        kind: 'hinge_door',
        name: '경첩 도어 (에어샤워)',
        sx: 10, sy: 16, sz: 0.4,
        material: 'acrylic_3t',
        color: '#f59f00',
        opacity: 0.55,
        openAngle: 0,
        category: 'structure',
        memo: '도어 인터록 연동 스윙 도어 (개폐각도 조절)'
      },
      {
        kind: 'alu_column',
        name: '2020 프로파일 기둥',
        sx: 2, sy: 40, sz: 2,
        material: 'alu_profile',
        color: '#b0b8c1',
        opacity: 1,
        category: 'structure',
        memo: '알루미늄 2020 프레임 기둥'
      },
      {
        kind: 'gasket_frame',
        name: '실리콘 패킹 프레임',
        sx: 40, sy: 0.4, sz: 26,
        material: 'gasket',
        color: '#3f4650',
        opacity: 1,
        frameBar: 0.8,
        category: 'structure',
        memo: '양압(+5~15Pa) 기밀 유지용 모듈 경계 패킹'
      },
      {
        kind: 'zone',
        name: '반투명 구역 박스',
        sx: 26, sy: 30, sz: 26,
        material: 'zone_tint',
        color: '#7db7e8',
        opacity: 0.12,
        category: 'zone',
        memo: '공간 영역 표시용 참고 박스'
      }
    ],
    sensor: [
      {
        kind: 'pm_g7',
        name: 'PM-G7 미세먼지 센서',
        sx: 4.7, sy: 1.2, sz: 3.6,
        color: '#0A7BB8',
        pin: 'D17 (RX2)',
        category: 'sensor',
        memo: 'PMS7003 계열 PM-G7 레이저 먼지 센서 + 변환 보드 (본체 47×36×12mm, P3: GND/VCC/RX/TX · RX 3.3V 전용)'
      },
      {
        kind: 'ppd42ns',
        name: 'PPD42NS 광학 먼지',
        sx: 4.4, sy: 5.9, sz: 1.6,
        color: '#c7b87d',
        pin: 'D25',
        category: 'sensor',
        memo: 'Shinyei PPD42NS 광학식 먼지 센서 (44×59×16mm, 반드시 은색 덮개 위로 수직 설치 · 파란 VR 임의 회전 금지)'
      },
      {
        kind: 'sdp810',
        name: 'SDP810 차압 센서',
        sx: 2.8, sy: 2.4, sz: 1.8,
        color: '#17191E',
        pin: 'I2C 0x25 (2.0mm)',
        category: 'sensor',
        memo: 'Sensirion SDP810-125Pa 양방향 차압 센서 (±125Pa, 28×24×18mm, 정면 좌→우 SDA/GND/VDD/SCL · 2.0mm 피치)'
      },
      {
        kind: 'mq135',
        name: 'MQ-135 유해가스',
        sx: 2.0, sy: 2.36, sz: 3.2,
        color: '#113C8A',
        pin: 'A2~A4',
        category: 'sensor',
        memo: 'Flying-Fish MH MQ-135 유해가스 센서 (20×32×23.6mm, 앞면 핀 좌→우 AO/DO/GND/VCC · 예열 발열 정상)'
      },
      {
        kind: 'dht11',
        name: 'DHT11 온습도',
        sx: 1.6, sy: 1.2, sz: 0.6,
        color: '#15aabf',
        pin: 'D22~D24',
        category: 'sensor',
        memo: '구역별 온도·상대습도 모니터링'
      },
      {
        kind: 'sht31',
        name: 'SHT31 정밀 온습도',
        sx: 1.8, sy: 1.5, sz: 0.4,
        color: '#12b886',
        pin: 'I2C 0x44',
        category: 'sensor',
        memo: '고정밀 항온·항습 제어 기준 센서 (22~23°C, 40~45%RH)'
      },
      {
        kind: 'ntc10k',
        name: 'NTC 10k 써미스터',
        sx: 0.6, sy: 2.5, sz: 0.6,
        color: '#f59f00',
        pin: 'A0/A1',
        category: 'sensor',
        memo: '제습·재가열 표면 온도 감시'
      },
      {
        kind: 'bh1750',
        name: 'BH1750 조도 센서',
        sx: 2.4, sy: 0.5, sz: 2.0,
        color: '#14161A',
        pin: 'I2C 0x23',
        category: 'sensor',
        memo: 'YUROBOT BH1750 조도 센서 (24×20mm, 3.3~5V LDO/레벨시프터 내장, 우측 4핀 위→아래 SCL/SDA/VCC/GND · I2C 0x23)'
      },
      {
        kind: 'hcsr04',
        name: 'HC-SR04 초음파',
        sx: 4.5, sy: 2.0, sz: 1.5,
        color: '#0b7285',
        pin: 'D34/D35',
        category: 'sensor',
        memo: '에어샤워실 진입 감지'
      },
      {
        kind: 'rc522',
        name: 'RC522 RFID 리더',
        sx: 6.0, sy: 4.0, sz: 0.4,
        color: '#2f9e44',
        pin: 'Pi SPI',
        category: 'sensor',
        memo: '출입 통제 카드/태그 인증'
      },
      {
        kind: 'reed_sw',
        name: '도어 리드 스위치',
        sx: 2.7, sy: 0.8, sz: 1.4,
        color: '#495057',
        pin: 'D32',
        category: 'sensor',
        memo: '이중문 개폐 인터록 감지'
      },
      {
        kind: 'ov5647',
        name: 'OV5647 카메라',
        sx: 2.5, sy: 2.4, sz: 0.9,
        color: '#2b303a',
        pin: 'Pi CSI',
        category: 'sensor',
        memo: '클린룸 내부 실시간 영상 모니터링'
      },
      {
        kind: 'sound_dfr0034',
        name: 'Analog Sound Sensor V2.2 (DFRobot)',
        sx: 3.3, sy: 1.0, sz: 2.2,
        color: '#14161A',
        pin: 'A0~A5',
        category: 'sensor',
        memo: 'DFRobot Gravity DFR0034 아날로그 사운드 센서 (30×22mm, 좌측 U노치 Ø9.7mm 마이크, PH2.0-3P 위→아래 GND/VCC/A)'
      }
    ],
    actuator: [
      {
        kind: 'fan_120',
        name: 'ARCTIC P12 Pro 팬',
        sx: 12, sy: 2.5, sz: 12,
        color: '#2b7bd6',
        pin: 'D11/D12 PWM',
        category: 'actuator',
        memo: '120mm 정압 팬 (FFU 층류 / 에어샤워)'
      },
      {
        kind: 'fan_80',
        name: '80mm 5V 블로워 팬',
        sx: 8, sy: 2, sz: 8,
        color: '#339af0',
        pin: 'D6 PWM',
        category: 'actuator',
        memo: '가습실 / 보조 순환 팬'
      },
      {
        kind: 'hepa_filter',
        name: '프레임리스 HEPA 필터 10mm',
        sx: 30, sy: 1.0, sz: 40,
        color: '#f2f4f7',
        pin: '10mm · 핫멜트 · 300×400',
        category: 'actuator',
        memo: '프레임리스 미니플리트 HEPA 필터 (원본 300×400×10mm, 무테두리 V자 지그재그 주름 + 양면 핫멜트 고정 라인 · 자유 재단 가능)'
      },
      {
        kind: 'hepa_paper_16mm',
        name: 'DIY 주름 HEPA 필터지 16mm',
        sx: 30, sy: 1.6, sz: 110,
        color: '#f7f8fa',
        pin: '16mm · 무접착 · 300×1100',
        category: 'actuator',
        memo: '0.3 µm 입자 99.5% 포집 · 핫멜트선 없는 유연한 DIY 아코디언 필터지 (300×1100×16mm, 필요한 크기로 재단해 사용)'
      },
      {
        kind: 'prefilter',
        name: '프리필터 카세트',
        sx: 38.5, sy: 2, sz: 24.5,
        color: '#f3e9c6',
        pin: '패시브',
        category: 'actuator',
        memo: '상류 챔버 1차 부직포 필터'
      },
      {
        kind: 'peltier_kit',
        name: '펠티어 키트 (TEC1-12706)',
        sx: 10, sy: 8, sz: 10,
        color: '#4dabf7',
        pin: 'D3/D5 MOSFET',
        category: 'actuator',
        memo: '제습(냉각) / 재가열 열교환 모듈'
      },
      {
        kind: 'humidifier',
        name: '가습실 모듈',
        sx: 13.5, sy: 12, sz: 12,
        color: '#1a9e6e',
        pin: 'HW-532 #3',
        category: 'actuator',
        memo: '초음파 가습 및 습기 공급 챔버'
      },
      {
        kind: 'water_bottle',
        name: '500ml 물통 (응축/급수)',
        sx: 6.5, sy: 21, sz: 6.5,
        color: '#74c0fc',
        opacity: 0.55,
        pin: '기구물',
        category: 'actuator',
        memo: '가습 급수 또는 제습 드레인 저장병'
      },
      {
        kind: 'servo_sg90',
        name: 'SG90 서보모터',
        sx: 2.3, sy: 2.9, sz: 1.2,
        color: '#1c7ed6',
        pin: 'D26~D30',
        category: 'actuator',
        memo: '이중문 및 외기 댐퍼 개폐 구동'
      },
      {
        kind: 'rgb_led',
        name: 'RGB 상태 LED',
        sx: 2.4, sy: 1.26, sz: 2.0,
        color: '#14161A',
        pin: 'D41~D43 (V/R/G/B)',
        category: 'actuator',
        memo: 'YUROBOT LED-RGB 공통 양극(Common Anode) 확산형 8mm RGB LED 모듈 (24×20mm, 220Ω 내장, 우측 4핀 위→아래 V/R/G/B · Active-LOW)'
      }
    ],
    control: [
      {
        kind: 'duct_cyl',
        name: '덕트 Ø50',
        sx: 5, sy: 20, sz: 5,
        color: '#4dabf7',
        opacity: 0.65,
        category: 'control',
        memo: '공기 재순환/배기 주름관 덕트'
      },
      {
        kind: 'cable_tube',
        name: '호스 / 전선관',
        sx: 0.8, sy: 15, sz: 0.8,
        color: '#e8590c',
        opacity: 0.9,
        category: 'control',
        memo: '차압 호스 / 케이블 정리관'
      },
      {
        kind: 'arduino_mega',
        name: 'Arduino Mega 2560',
        sx: 10.15, sy: 1.26, sz: 5.33,
        color: '#0d4c92',
        pin: 'USB Serial · 86핀',
        category: 'control',
        memo: 'Arduino Mega 2560 R3 (CH340G, 기판 101.5×53.3mm, 암 헤더 높이 8.0mm, 54 디지털 + 16 아날로그 + 4 UART)'
      },
      {
        kind: 'arduino_uno',
        name: 'Arduino Uno R3',
        sx: 6.9, sy: 1.26, sz: 5.4,
        color: '#0d4c92',
        pin: 'USB/I2C',
        category: 'control',
        memo: '실측 Arduino Uno R3 (기판 6.9×5.4cm, 암 헤더 높이 0.8cm, USB 돌출 0.6cm)'
      },
      {
        kind: 'sensor_shield_v5',
        name: 'Sensor Shield V5.0',
        sx: 5.7, sy: 2.06, sz: 5.7,
        color: '#143A82',
        pin: 'Uno 적층 쉴드',
        category: 'control',
        memo: '아두이노 우노용 Sensor Shield V5.0 (기판 5.4/5.7×5.7cm, G·V·S 헤더, 외부 5V 터미널, 하부 스태킹 핀)'
      },
      {
        kind: 'rpi4',
        name: 'Raspberry Pi 4 Model B (4GB)',
        sx: 8.5, sy: 1.95, sz: 5.6,
        color: '#267339',
        pin: 'USB-C 5V3A',
        category: 'control',
        memo: 'Raspberry Pi 4 Model B (85×56mm, 40핀 GPIO 3.3V, 듀얼 micro-HDMI, USB 3.0/GbE, 하부 microSD)'
      },
      {
        kind: 'mosfet_hw532',
        name: 'MOSFET HW-532',
        sx: 3.4, sy: 1.2, sz: 1.7,
        color: '#c92a2a',
        pin: 'D3/D5/D6',
        category: 'control',
        memo: 'AOD4184 광절연 PWM 스위칭 모듈'
      },
      {
        kind: 'hc06',
        name: 'HC-06 블루투스 모듈',
        sx: 3.7, sy: 0.6, sz: 1.6,
        color: '#103778',
        pin: 'UART 3.3V',
        category: 'control',
        memo: 'HC-06 블루투스 모듈 (ZS-040 캐리어 37×16mm, 핀 위→아래 VCC/GND/TXD/RXD · RXD 3.3V 전용)'
      },
      {
        kind: 'control_box',
        name: '제어함 (전장 박스)',
        sx: 22, sy: 12, sz: 18,
        color: '#6c757d',
        opacity: 0.35,
        category: 'control',
        memo: 'Mega / Pi4 / 어댑터 수납 전장 케이스'
      }
    ]
  };

  CRStudio.ALL_CATALOG = [].concat(
    CRStudio.CATALOG.basic,
    CRStudio.CATALOG.structure,
    CRStudio.CATALOG.sensor,
    CRStudio.CATALOG.actuator,
    CRStudio.CATALOG.control
  );

  CRStudio.findCatalogItem = function (kind) {
    for (var i = 0; i < CRStudio.ALL_CATALOG.length; i++) {
      if (CRStudio.ALL_CATALOG[i].kind === kind) return CRStudio.ALL_CATALOG[i];
    }
    return null;
  };

  var _uidSeq = 1;
  CRStudio.nextId = function (prefix) {
    return (prefix || 'item') + '_' + (Date.now().toString(36)) + '_' + (_uidSeq++);
  };

  CRStudio.round = function (v, digits) {
    var p = Math.pow(10, digits === undefined ? 2 : digits);
    return Math.round(v * p) / p;
  };

  CRStudio.isPanelItem = function (item) {
    if (!item) return false;
    return item.kind === 'wall' ||
           item.kind === 'acrylic_wall' ||
           item.kind === 'floor_panel' ||
           item.kind === 'access_floor' ||
           Boolean(item.supportsCutouts);
  };

  CRStudio.createItemFromCatalog = function (kind, overrides) {
    var tpl = CRStudio.findCatalogItem(kind);
    if (!tpl) {
      tpl = {
        kind: kind || 'box',
        name: '사용자 박스',
        sx: 5, sy: 5, sz: 5,
        color: '#868e96',
        opacity: 1,
        category: 'structure'
      };
    }
    var item = {
      id: CRStudio.nextId(tpl.category === 'sensor' ? 's' : tpl.category === 'structure' ? 'w' : 'p'),
      kind: tpl.kind,
      name: tpl.name,
      category: tpl.category,
      x: 20, y: tpl.sy / 2, z: 0,
      sx: tpl.sx, sy: tpl.sy, sz: tpl.sz,
      rx: 0, ry: 0, rz: 0,
      material: tpl.material || '',
      color: tpl.color || '#868e96',
      opacity: tpl.opacity !== undefined ? tpl.opacity : 1,
      pin: tpl.pin || '',
      memo: tpl.memo || '',
      visible: true,
      locked: false
    };
    if (tpl.panelPlane) item.panelPlane = tpl.panelPlane;
    if (tpl.supportsCutouts) {
      item.supportsCutouts = true;
      item.cutouts = [];
    }
    if (tpl.openAngle !== undefined) item.openAngle = tpl.openAngle;
    if (tpl.frameBar !== undefined) item.frameBar = tpl.frameBar;

    if (overrides) {
      Object.keys(overrides).forEach(function (k) {
        if (k === 'cutouts' && Array.isArray(overrides.cutouts)) {
          item.cutouts = overrides.cutouts.map(function (c) { return Object.assign({}, c); });
        } else if (k === 'points' && Array.isArray(overrides.points)) {
          item.points = overrides.points.map(function (pt) { return pt.slice(); });
        } else {
          item[k] = overrides[k];
        }
      });
    }
    return item;
  };
})(window);
