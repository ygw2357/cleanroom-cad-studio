# 동료 GitHub 동기화 로그 (`SYNC_LOG.md`)

> 본 파일은 `Newvvi/2026_27_CLEANROOM-ENV-CONTROL`(읽기 전용) 변경사항을 내 `cleanroom_cad_studio`에 복사·구현한 증분 동기화 기록입니다.

---

## 최신 동기화 상태
- **Last Synced Commit:** `1a5337947529e5baa6d3c1151c4c7dbbe180cb46` (`1a53379`)
- **Colleague Design Version:** `v5.3` (2026-12-30)
- **Last Synced Date:** `2026-12-31`
- **Colleague Repo (Read-Only):** `https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL`
- **Commit Summary:** `PR #37~#44 (19 commits) — 설계 v5.2~v5.3: 정면 창 0.2mm 필름(결정 116), 회의 요일 유동(결정 117), 3D 실물 모양·S1/S2 받침판 4×7.6cm·SDP810 B 뒷벽 호스 상향(결정 118), MB-102 25구멍 브레드보드 핀맵, 먼지 센서 2종 5V 전원 분리(결정 119: PM-G7→쉴드 D17 V/G, PPD42NS→센서 레일 5V)`

---

## [2026-12-31] 증분 동기화 (`5f61a67` → `1a53379` / 설계 v5.2 ~ v5.3)

### 1. 복사/갱신된 파일 목록 (`colleague_sync/`, 총 34개, `.git` 없음 · 동료 HTML CAD/도면 생성코드/펌웨어/파이/데이터/파트 문서/시험 방법 제외)
- **루트 (2):** `CHANGELOG.md`, `부품_목록.md`
- **설계 문서 (3):** `docs/결정_기록.md`, `docs/메가_라즈베리파이_메시지_형식.md`, `docs/3d/design_latest.json`
- **구조 (7):** `구조/센서_자리와_보정.md`, `구조/재단표.md`, 도면 PNG 5장(`리턴플랩_도면.png`, `상자_전체_도면.png`, `센서_자리_도면.png`, `에어샤워실_도면.png`, `전시카메라_배치도.png`)
- **전기 문서 (7):** `전기/README.md`, `전기/5V2A_센서레일.md`, `전기/5V3A_서보보드.md`, `전기/선_길이.md`, `전기/전기_작업순서.md`, `전기/전원과_배선.md`, `전기/전체_핀맵.md`
- **전기 그림 (12 — 11장 갱신 + 1장 신규):** `12V10A_재가열키트_배선도.png`, `12V10A_제습키트_배선도.png`, `12V5A_팬보드_납땜배치도.png`, `12V5A_팬보드_배선도.png`, `5V2A_센서레일_배선도.png`, **`5V2A_센서레일_브레드보드_핀맵.png` (신규)**, `5V3A_라즈베리파이_메가_배선도.png`, `5V3A_서보보드_납땜배치도.png`, `5V3A_서보보드_배선도.png`, `라즈베리파이_핀맵.png`, `메가쉴드_핀맵.png`, `전기_전체_배선도.png`
- **인쇄용 PDF (3):** `전기/납땜배치도_모음_인쇄용.pdf`, `전기/배선도_모음_인쇄용.pdf`, `전기/핀맵_모음_인쇄용.pdf`

### 2. 내 CAD(`cleanroom_cad_studio`) 반영 항목
- **3D 카탈로그 (`js/catalog.js`):**
  - 신규 물리 카탈로그 부품 추가 없음 (`YFROBOT Sensor Shield V3.1`은 설계 외 예비품이므로 제외)
  - 동료 동기화 부품 `sensor_rail_5v` 메모 갱신 (v5.3 25구멍 핀맵, 5V 센서 8개[S7 PM-G7 제외·S8 PPD42NS 5번 구멍] + LCD×2 + 황색등×2, 총 ~0.6A, 4번 구멍 공통 GND)
- **3D `colleague_sync` 보드 갱신 (`js/seed_v53.js`, `js/templates.js`, `index.html`):**
  - 기존 6개 보드(`colleague_sync`, `my_full_model`, `clean_zone`, `uno_fan_board`, `uno_dust_sensors`, `empty_workbench`) 및 기존 `v42`/`v46`/`v47`/`v50`/`v51` 시드 보존
  - `getColleagueVersion()` → `v5.3` (469개 원본 파츠 → 465개 렌더링 항목, 날개 스킵 `o169/o198/o200/o362` 동일, SDP810 `o442` B 뒷벽 밖 호스 상향 `(18.5, 15.85, -11.4)`, 비전 Pi 4 `o468`·촬영 범위 `o469` 포함)
- **2D 회로 (`js/circuit_parts.js` — 기존 정교화 부품·개인 프리셋·ID 미수정):**
  - `sensor_rail_5v`: SVG 문구(`센서 8개(PM-G7 제외) + LCD×2 + 황색등×2 (~0.6A)`), `COMMON_GND`(4번 구멍), `infoRegions`(MB-102 25구멍 핀맵·결정 119 안내) 갱신
  - 동료 프리셋 4종 라벨 `v5.3` 갱신 (ID 보존: `colleague_v46_full`, `colleague_v46_power12v`, `colleague_v46_servo_sensor`, `colleague_v46_pi_mega`):
    - `colleague_v46_servo_sensor` (19노드/55배선) 및 `colleague_v46_full` (37노드/115배선): **결정 119** 반영 — `S7 PM-G7` 전원(`VCC_5V`/`GND`)을 `sensor_rail_5v` → **`mega_sensor_shield_v2` `D17_V`/`D17_G`**로 분리 이동, **`S8 PPD42NS`**를 센서 레일 5V 단독 + `D25` 신호로 추가, `SDP810` 선 길이 75cm 주석 및 가이드 단계 추가

### 3. 충돌 / 보류 항목 (내 정교화 모델·개인 보드/프리셋 보호 유지)
- **신규 v5.2~v5.3 차이점:**
  - **`SDP810` 배치 차이:** 내 개인 보드(`my_full_model`, `clean_zone`, 커밋 `653ce7a`)는 **앞 투명 아크릴 외부 설치(포트 하향)**인 반면, 동료 v5.2/v5.3(`colleague_sync`)은 **B 뒷벽 밖 호스 구멍 바로 아래(호스 포트 상향)**로 배치됨 → 내 개인 보드를 덮어쓰지 않고 각각 보존.
  - **`YFROBOT Sensor Shield V3.1 (Arduino Uno R3용)`:** 동료 부품 목록에 예비품으로 추가되었으나 설계 미사용 품목이므로 내 CAD에 미추가, 내 정교화 `sensor_shield_v5` 보존.
- **기존 정교화 부품 보호 유지 (변경 없음):**
  - `ntc10k` (S11/S12 4핀 vs 동료 2핀+미니BB `LEAD_A`/`LEAD_B` 참조 8건 보류), `rgb_led` (상태 LED #1 공통 양극 vs 공통 음극, 신규 황색등 ×2는 일치하여 그대로 활용), `fan_80`(5V 블로워) vs `fan_80_12v`, `sdp810` 핀 순서(`SDA/GND/VDD/SCL` vs `VDD/GND/SCL/SDA`), `fan_board_12v_perf`/`uno_fan_board_12v`(v5.0 테스트 레이아웃), `uno_dust_sensors`/`ppd42_cable_4p`, `mega_sensor_shield_v2` 218핀 허브 등 보호 유지.

---

## [2026-12-29] 증분 동기화 (`fc3d830` → `5f61a67` / 설계 v5.1)

### 1. 복사/갱신된 파일 목록 (`colleague_sync/`, 총 33개, `.git` 없음 · 동료 HTML CAD/도면 생성코드/파트 문서/시험 방법 제외)
- **루트 (2):** `CHANGELOG.md`, `부품_목록.md`
- **설계 문서 (2):** `docs/결정_기록.md`, `docs/3d/design_latest.json`
- **구조 (6):** `구조/센서_자리와_보정.md`, 도면 PNG 5장(`리턴플랩_도면.png`, `상자_전체_도면.png`, `센서_자리_도면.png`, `에어샤워실_도면.png`, `전시카메라_배치도.png`)
- **전기 문서 (9):** `전기/README.md`, `전기/12V10A_재가열키트.md`, `전기/12V10A_제습키트.md`, `전기/12V5A_팬보드.md`, `전기/5V2A_센서레일.md`, `전기/선_길이.md`, `전기/전기_작업순서.md`, `전기/전원과_배선.md`, `전기/전체_핀맵.md`
- **전기 그림 (11):** `전기/그림/12V10A_재가열키트_배선도.png`, `전기/그림/12V10A_제습키트_배선도.png`, `전기/그림/12V5A_팬보드_납땜배치도.png`, `전기/그림/12V5A_팬보드_배선도.png`, `전기/그림/5V2A_센서레일_배선도.png`, `전기/그림/5V3A_라즈베리파이_메가_배선도.png`, `전기/그림/5V3A_서보보드_납땜배치도.png`, `전기/그림/5V3A_서보보드_배선도.png`, `전기/그림/라즈베리파이_핀맵.png`, `전기/그림/메가쉴드_핀맵.png`, `전기/그림/전기_전체_배선도.png`
- **인쇄용 PDF (3):** `전기/납땜배치도_모음_인쇄용.pdf`, `전기/배선도_모음_인쇄용.pdf`, `전기/핀맵_모음_인쇄용.pdf`

### 2. 내 CAD(`cleanroom_cad_studio`) 반영 항목
- **3D 신규 부품 추가 (`js/catalog.js`, `js/geometry.js`):**
  - `mini_breadboard_170` — `미니 브레드보드 170구 (NTC 10kΩ×2)` (`3.5×0.9×4.6cm`, 17행×(5+5)구 캔버스 그리드, 1~5행/10~14행 10kΩ 저항 ×2, `S11(A0)`/`S12(A1)` 구역 표시, 12V 금지)
  - 동료 동기화 부품 메모 갱신: `fan_board_12v` (결정 110·111·115), `servo_board_5v` (결정 111), `sensor_rail_5v` (결정 111·112, ~0.7A), `fuse_block_12v` (결정 109 16AWG 파랑/검정), `fan_80_12v` (결정 114 JDC 80×80×20mm · 1N4007 AOD4184 #3 ①/② 직접 물림)
- **3D `colleague_sync` 보드 갱신 (`js/seed_v51.js`, `js/templates.js`, `index.html`):**
  - 5개 보드 드롭다운(`colleague_sync`, `my_full_model`, `clean_zone`, `uno_fan_board`, `empty_workbench`) 및 기존 `v42`/`v46`/`v47`/`v50` 시드 보존
  - `convertV35ToItems`에 `isV51` 분기 추가 (`o288~o291` 황색등×2·디퓨저×2 삽입으로 에어샤워 팬 ID 이동: `o357/o358` → **`o361/o362`**, `o168/o169/o196/o197/o198/o199/o200` 유지)
  - `getColleagueVersion()` → `v5.1` (467개 원본 파츠 → 463개 렌더링 항목: 황색등×2 `o288`/`o290`, 흰 종이 디퓨저×2 `o289`/`o291`, 미니 브레드보드 `o398`)
- **2D 회로 (`js/circuit_parts.js` — 기존 정교화 부품·개인 프리셋·ID 미수정):**
  - 신규 전기 부품 `mini_breadboard_170` SVG(`minibb-` 고유 ID)·10핀(`A0_V/S/G`, `A1_V/S/G`, `S11_A/B`, `S12_A/B`)·`infoRegions`·툴팁 추가
  - 동료 부품 설명 갱신: `fan_board_12v`, `servo_board_5v`, `sensor_rail_5v`, `fuse_block_12v`, `fan_80_12v` (결정 109~115 반영)
  - 동료 프리셋 4종 라벨 `v5.1` 갱신 (ID 보존: `colleague_v46_full`, `colleague_v46_power12v`, `colleague_v46_servo_sensor`, `colleague_v46_pi_mega`):
    - `colleague_v46_power12v`: `mini_breadboard_170` 추가 및 A0/A1 V/S/G 분압 배선, 결정 110/111/114 주석 및 가이드 단계 추가
    - `colleague_v46_servo_sensor`: 청정 구역 황색등 ×2 (`rgb_led`, 결정 112: 센서 레일 +5V→V, −GND→R·G, B 비움, 메가 핀 미사용) 추가 및 가이드 단계 추가
    - `colleague_v46_full`: `mini_breadboard_170` + 황색등 ×2 추가, 공통 GND를 팬 보드 44행 핀 기준(1:쉴드 D13 G, 2:서보 57행, 3:센서레일 −)으로 배선 정비, 가이드 단계 추가

### 3. 충돌 / 보류 항목 (내 정교화 모델·개인 프리셋 보호 유지)
- **신규 v5.1 차이점 (개인 테스트 프리셋 보호):** `fan_board_12v_perf` 및 `uno_fan_board_12v` 프리셋(`ad28dd1`)은 우노 단독 테스트용 기존 v5.0 레이아웃(12열 뒷면 PWM 점퍼, 2~4열 44행 납땜 검정선, 상단 직접 납땜)을 그대로 보존. 동료 v5.1 변경(결정 110 앞면 11열 14·24행 수 핀 점퍼, 결정 111 44행 1~4열 수 핀 4개, 결정 115 상단 PCT-212 입력)과 실물 배선 확인 후 필요 시 별도 갱신 권장.
- **기존 정교화 부품 보호 유지 (변경 없음):**
  - `ntc10k` (S11/S12): 내 정교화 모델(`58661a3`)은 4핀 모듈(`VCC/GND/DO/AO`), 동료는 2핀 맨 소자(`MF5A-3 10K` + 미니 브레드보드 `10kΩ×2`) → 프리셋 `LEAD_A`/`LEAD_B` 참조 8건 보류 유지.
  - `rgb_led`: 상태 LED #1은 내 정교화 모델(공통 양극 `V=5V`, 내장 `220Ω`) vs 동료(공통 음극 `G=GND`, 외부 `330Ω×3`) 충돌 유지. 단, v5.1 **신규 황색등 ×2**는 동료 사양(`YwRobot LED-RGB`, `V=+5V`, `R/G→GND`, 내장 `220Ω`)이 내 정교화 `rgb_led`와 일치하여 그대로 활용.
  - `fan_80`(5V 블로워) vs `fan_80_12v`(JDC 12V 80×80×20mm 2선 팬), `sdp810` 핀 순서(`SDA/GND/VDD/SCL` vs `VDD/GND/SCL/SDA`), `hepa_filter`, `mega_sensor_shield_v2` 218핀 허브 등 보호 유지.

---

## [2026-12-28] 증분 동기화 (`3bec2fe` → `fc3d830` / 설계 v4.8 ~ v5.0)

### 1. 복사/갱신된 파일 목록 (`colleague_sync/`, 총 39개, `.git` 없음 · 동료 HTML CAD/펌웨어/파이 코드 제외)
- **루트 (2):** `CHANGELOG.md`, `부품_목록.md`
- **설계 문서 (5):** `docs/결정_기록.md`, `docs/관제와_제어_설계.md`, `docs/목표_숫자의_근거.md`, `docs/3d/design_latest.json`, `docs/그림/공기가_도는_길.png`
- **구조 (7):** `구조/센서_자리와_보정.md`, `구조/재단표.md`, 도면 PNG 5장(`리턴플랩_도면.png`, `상자_전체_도면.png`, `센서_자리_도면.png`, `에어샤워실_도면.png`, `전시카메라_배치도.png`)
- **전기 문서 (7):** `전기/5V2A_센서레일.md`, `전기/5V3A_라즈베리파이_메가.md`, `전기/5V3A_서보보드.md`, `전기/선_길이.md`, `전기/전기_작업순서.md`, `전기/전원과_배선.md`, `전기/전체_핀맵.md`
- **전기 그림 (11):** 배선도·납땜배치도·핀맵 PNG 11장
- **인쇄용 PDF (3):** `전기/납땜배치도_모음_인쇄용.pdf`, `전기/배선도_모음_인쇄용.pdf`, `전기/핀맵_모음_인쇄용.pdf`
- **파트 (4):** `파트/공기청정/리턴플랩.md`, `파트/온습도/온습도_제어.md`, `파트/통합관제/에어샤워실.md`, `파트/통합관제/카메라_사람감지.md`

### 2. 내 CAD(`cleanroom_cad_studio`) 반영 항목
- **3D 신규 부품 추가 (`js/catalog.js`, `js/geometry.js`):**
  - `estop_button` — `비상 정지 버튼 (YFROBOT A2)` (`3.0×1.5×2.2cm`, 빨간 푸시 캡 + 저항 내장 기판 + 3핀 `V/G/S` 헤더, `D33`)
  - 동료 동기화 부품 메모 갱신: `aht20_bmp280` (절대기압 hPa), `lcd1602_i2c` (`#2` 정면 창 뒤 115cm · `#3` 65cm), `fan_80_12v` (문 열림 시 가동 · 140cm)
- **3D `colleague_sync` 보드 갱신 (`js/seed_v50.js`, `js/templates.js`, `index.html`):**
  - 4개 보드 드롭다운 구조(`b668b0b`) 및 `my_full_model`, `clean_zone`, `empty_workbench`, 기존 `v42`/`v46`/`v47` 시드 보존
  - `convertV35ToItems`에 `isV50` 팬/팬판 ID 매핑(`o196/o197/o199/o357/o168`, 날개 스킵 `o169/o198/o200/o358`) 추가
  - `getColleagueVersion()` → `v5.0` (461개 원본 파츠 → 457개 렌더링 항목: 정면 창 OHP 필름 `o280`, 비상 정지 버튼 `o282~o287`, RC522 모형 `o273`, LCD #2 `o274`)
- **2D 회로 (`js/circuit_parts.js` — 기존 정교화 부품·프리셋 ID 미수정):**
  - 신규 전기 부품 `estop_button` SVG·`V/G/S` 핀·툴팁·`infoRegions` 추가 (메가 쉴드 V2.0 `D33_V/D33_G/D33` 직결, `LOW=누름`)
  - `aht20_bmp280` (절대기압 hPa 안내), `lcd1602_i2c` (`#2` 안쪽 모형 위·정면 창 뒤 115cm) 갱신
  - 동료 프리셋 라벨(`v5.0`), `colleague_v46_full` 및 `colleague_v46_pi_mega`에 `estop_button` 배선(`D33` V/G/S) 및 가이드 단계 추가

### 3. 충돌 / 보류 항목
- **v4.8~v5.0 신규 변경 관련 충돌:** 없음 (신규 `estop_button` `D33` 핀은 기존 쉴드 V2.0 빈 핀으로 충돌 0건).
- **기존 정교화 부품 보호 유지 (변경 없음):**
  - `ntc10k` (S11/S12): 내 정교화 모델(`58661a3`)은 4핀 모듈(`VCC/GND/DO/AO`), 동료는 2핀 맨 소자(`MF5A-3 10K + 외부 10kΩ`) → 기존 프리셋 `LEAD_A`/`LEAD_B` 참조 8건 보류 유지.
  - `RGB LED`, `fan_80`(5V) vs `fan_80_12v`(12V), `SDP810` 핀 번호 방향, `HEPA` 원판 vs 재단 크기, 제외/교체 부품(`BH1750`, `SHT31`, `reed_sw`, `Uno R3`, `Sensor Shield V5.0`, `HC-06`, `DFR0034`), `mega_sensor_shield_v2` 218핀 정교화 허브 모두 그대로 보호 유지.
- **참고(3D 비전기 기구 변경):** `colleague_sync` 보드(`v5.0` 시드)에 정면 창 OHP 필름(`o280`), 우드락 납작 재순환 관(`14×4cm`), 비상 버튼 모형 2개(`o284~o287`), RC522 모형(`o273`)이 그대로 반영됨. `my_full_model`·`clean_zone`은 미변경.

---

## [2026-12-26] 증분 동기화 (`2597670` → `3bec2fe` / 설계 v4.7)

### 1. 복사/갱신된 파일 목록 (`colleague_sync/`, 총 30개, `.git` 없음 · 동료 HTML CAD/코드 제외)
- **루트 (2):** `CHANGELOG.md`, `부품_목록.md`
- **설계 문서 (2):** `docs/결정_기록.md`, `docs/3d/design_latest.json`
- **구조 그림 (5):** `구조/그림/리턴플랩_도면.png`, `구조/그림/상자_전체_도면.png`, `구조/그림/센서_자리_도면.png`, `구조/그림/에어샤워실_도면.png`, `구조/그림/전시카메라_배치도.png`
- **전기 문서 (5):** `전기/5V2A_센서레일.md`, `전기/5V3A_라즈베리파이_메가.md`, `전기/선_길이.md`, `전기/전원과_배선.md`, `전기/전체_핀맵.md`
- **전기 그림 (11):** `전기/그림/12V10A_제습키트_배선도.png`, `전기/그림/12V10A_재가열키트_배선도.png`, `전기/그림/12V5A_팬보드_배선도.png`, `전기/그림/12V5A_팬보드_납땜배치도.png`, `전기/그림/5V2A_센서레일_배선도.png`, `전기/그림/5V3A_라즈베리파이_메가_배선도.png`, `전기/그림/5V3A_서보보드_배선도.png`, `전기/그림/5V3A_서보보드_납땜배치도.png`, `전기/그림/라즈베리파이_핀맵.png`, `전기/그림/메가쉴드_핀맵.png`, `전기/그림/전기_전체_배선도.png`
- **인쇄용 PDF (3):** `전기/납땜배치도_모음_인쇄용.pdf`, `전기/배선도_모음_인쇄용.pdf`, `전기/핀맵_모음_인쇄용.pdf`
- **파트 (2):** `파트/온습도/온습도_제어.md`, `파트/통합관제/에어샤워실.md`

### 2. 내 CAD(`cleanroom_cad_studio`) 반영 항목
- **신규 3D 템플릿 추가 (`js/seed_v47.js`, `js/templates.js`, `index.html`):**
  - 기존 `v42_exact`(기본), `v46_colleague` 그대로 보존
  - `v47_colleague`(426개 · LCD1602 #2 → RC522 #2 위 `(20.5, 6, 11)`, LCD1602 #3 → RC522 #1 위 `(39, 24.6, 6)`, RC522 #2 `(20.5, 2, 10.35)`) 추가
- **3D 부품 설명/텍스처 갱신 (`js/catalog.js`, `js/geometry.js`):**
  - `lcd1602_i2c` 카탈로그 메모를 v4.7 배치·문구(`READY/TAP CARD · ENTER · WAIT · ERROR/CALL STAFF`)로 갱신
  - `getLcd1602ScreenTexture()` 2행 문구 `'CLEANROOM FAB'` → `'TAP CARD'`
- **2D 회로 (`js/circuit_parts.js` — 기존 정교화 `mega_sensor_shield_v2` 등 미수정):**
  - `lcd1602_i2c` 핀 툴팁·SVG(`READY` / `TAP CARD`)·`infoRegions`를 v4.7 배치(선 길이 75cm/65cm) 및 문구(`ERROR / CALL STAFF`, 결정 95·96)로 갱신
  - 기존 프리셋 ID 유지(저장 호환성 100%) + 표시 라벨·LCD/RC522 노드 메모·가이드 설명 v4.7 갱신 (RC522 #1→#2 45cm, 총 ~105cm)

### 3. 충돌 / 보류 항목
- **v4.7 신규 변경 관련 충돌:** 없음 (`v4.7`은 LCD 위치·문구 변경이며 핀 번호·신규 부품 추가 없음).
- **기존 정교화 부품 대조 발견 사항 (보호 유지):**
  - `ntc10k` (S11/S12): 내 정교화 모델(`58661a3`)은 4핀 모듈(`VCC/GND/DO/AO`)로, 동료 v4.7의 2핀 맨 소자(`MF5A-3 10K + 외부 10kΩ`)와 핀 ID가 다름 → 기존 프리셋 내 `LEAD_A`/`LEAD_B` 참조 8건이 미연결 상태(`circuit.js` DRC는 무에러 스킵). 정교화 모델 보호를 위해 임의 수정 보류 (추후 사용자 확인 후 프리셋 배선 매핑 결정).
- 직전 `263d50b`·`58661a3`에서 정교화된 `mega_sensor_shield_v2` 등 12종 모델과 기존 v4.6 충돌 항목(RGB LED, 가습실 팬, SDP810, HEPA, 제외/교체 부품)은 모두 그대로 보호 유지.

---

## [2026-12-26] 초기 동기화 (없음 → `2597670` / 설계 v4.6)

### 1. 복사된 파일 목록 (`colleague_sync/`, 총 48개, `.git` 없음 · 동료 HTML CAD 제외)
- **루트 (3):** `CHANGELOG.md`, `부품_목록.md`, `README.md`
- **전기 (26):**
  - 문서: `전기/README.md`, `전기/전기_전체_배선도.md`, `전기/전원과_배선.md`, `전기/전체_핀맵.md`, `전기/선_길이.md`, `전기/전기_작업순서.md`, `전기/12V10A_제습키트.md`, `전기/12V10A_재가열키트.md`, `전기/12V5A_팬보드.md`, `전기/5V3A_서보보드.md`, `전기/5V2A_센서레일.md`, `전기/5V3A_라즈베리파이_메가.md`
  - 그림: `전기/그림/12V10A_제습키트_배선도.png`, `전기/그림/12V10A_재가열키트_배선도.png`, `전기/그림/12V5A_팬보드_배선도.png`, `전기/그림/12V5A_팬보드_납땜배치도.png`, `전기/그림/5V2A_센서레일_배선도.png`, `전기/그림/5V3A_라즈베리파이_메가_배선도.png`, `전기/그림/5V3A_서보보드_배선도.png`, `전기/그림/5V3A_서보보드_납땜배치도.png`, `전기/그림/라즈베리파이_핀맵.png`, `전기/그림/메가쉴드_핀맵.png`, `전기/그림/전기_전체_배선도.png`
  - 인쇄용 PDF: `전기/납땜배치도_모음_인쇄용.pdf`, `전기/배선도_모음_인쇄용.pdf`, `전기/핀맵_모음_인쇄용.pdf`
- **구조 (9):**
  - 문서: `구조/README.md`, `구조/상자_전체_도면.md`, `구조/센서_자리와_보정.md`, `구조/재단표.md`
  - 그림: `구조/그림/리턴플랩_도면.png`, `구조/그림/상자_전체_도면.png`, `구조/그림/센서_자리_도면.png`, `구조/그림/에어샤워실_도면.png`, `구조/그림/전시카메라_배치도.png`
- **설계 문서 (6):** `docs/결정_기록.md`, `docs/관제와_제어_설계.md`, `docs/목표_숫자의_근거.md`, `docs/3d/design_latest.json`, `docs/그림/공기가_도는_길.png`, `docs/그림/온도_습도_기압_제어.png`
- **파트 (4):** `파트/공기청정/리턴플랩.md`, `파트/온습도/온습도_제어.md`, `파트/통합관제/에어샤워실.md`, `파트/통합관제/카메라_사람감지.md`

### 2. 내 CAD(`cleanroom_cad_studio`) 반영 항목
- **3D 신규 부품 추가 (`js/catalog.js`, `js/geometry.js` — 기존 정교화 부품 미수정):**
  - 센서(4): `aht20_bmp280` (S1 메인), `leak_copper` (S13 맨 구리선), `door_foil_contact` (S14/S15 은박지 접점), `imx477_hq_cam` (전시용 HQ 6mm)
  - 공조·구동(4): `lcd1602_i2c` (#2/#3 문 안내 LCD1602+PCF8574), `servo_sf006c` (D28/D29 클러치 서보), `fan_80_12v` (가습실 12V 2선 팬 · 기존 `fan_80` 5V 보존), `humid_wick` (v4.3 결정 85 가습 심지 — **3D 전용, 2D 회로 미포함**)
  - 제어·전원(5): `mega_sensor_shield_v2`, `fan_board_12v` (v4.6 330Ω×2 · 10kΩ×6 · ATO 2A), `servo_board_5v` (COK-2310 · 470µF×4 · 공통GND 5핀 헤더), `sensor_rail_5v` (MB-102 · SRM05020), `fuse_block_12v` (v4.6 ATO 7.5A + 팬 ATO 2A · PCT 레버)
- **3D 템플릿 추가 (`js/seed_v46.js`, `js/templates.js`, `index.html`):**
  - 기존 기본 템플릿 `v42_exact`(434개) 그대로 보존
  - 선택형 템플릿 `v46_colleague`(426개 · LCD1602 · SF006C · Mega Shield V2.0) 추가
- **2D 회로 부품 및 배선 프리셋 (`js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `index.html`):**
  - 전기/전자 신규 부품 12종 SVG·핀·툴팁 추가 (`humid_wick` 제외)
  - 기존 `CP.createDefaultCircuit()` 및 `CP.GUIDE_STEPS` 100% 보존
  - 선택형 프리셋 4종 추가 (`#sel-circuit-preset`):
    - `colleague_v46_full` (동료 v4.6 전체 통합 배선도)
    - `colleague_v46_power12v` (v4.6 ①②③ 12V 키트·팬보드, 330Ω·2A 퓨즈)
    - `colleague_v46_servo_sensor` (v4.6 ④⑤ 서보보드·센서레일·LCD1602)
    - `colleague_v46_pi_mega` (v4.6 ⑥ 파이4·메가·AHT20·RC522·RGB)
  - 프리셋별 단계별 배선 가이드 연동 및 수동 배선 검사(DRC) 수동 접점/카메라 예외 반영

### 3. 충돌 / 보류 항목 (내 기존 정교화 부품 보호)
| 항목 | 내 기존 정교화 CAD | 동료 v4.6 문서 | 처리 방침 |
|---|---|---|---|
| **RGB LED (`rgb_led`)** | YUROBOT 공통 양극(Common Anode, `V=5V`, 내장 220Ω, Active-LOW) | 공통 음극(`G → D41_G`, 외부 330Ω ×3) | 내 정교화 모델 유지 · 프리셋 메모에 충돌 경고 명시 (실물 결선 전 재확인 필요) |
| **가습실 80mm 팬 (`fan_80`)** | 5V 블로워 팬 (`fan_80`) | 12V 2선 0.2A 팬 + 1N4007 (AOD4184 #3 D6) | 기존 `fan_80` 보존 + 신규 `fan_80_12v` 별도 추가 |
| **SDP810 차압 센서 (`sdp810`)** | 정면 좌→우 `SDA / GND / VDD / SCL` | 문서 표기 `SDA=4번 / SCL=1번` (선 70cm 시 4.7k~10kΩ 풀업 옵션) | 내 정교화 모델 유지 · 실물 핀 번호 방향 대조 필요 |
| **HEPA 필터 (`hepa_filter` / `hepa_paper_16mm`)** | 원판 실측 규격 (`300×400×10mm`, `300×1100×16mm`) | 재단 프레임 크기 (`24×20cm`, 두께 실측 예정) | 내 정교화 모델 유지 |
| **제외/교체된 기존 부품** | `BH1750`, `SHT31`, `reed_sw`(D32), `arduino_uno`, `sensor_shield_v5`, `hc06`, `sound_dfr0034` | `BH1750` 제외, `SHT31`→`AHT20+BMP280`, `reed_sw`→은박지 접점(D22/D24, D32는 LCD1602 #3 SCL로 재사용), Mega+Shield V2.0만 사용 | 내 정교화 모델 전체 그대로 유지 |
| **PM-G7 (`pm_g7`)** | RX 3.3V 전용 (5V 금지) | 상단 가림판 추가 + 3.3V TX→Mega RX2 실물 인식 확인 필요 | 기존 모델 유지 · 주의사항 일치 |
