# 동료 GitHub 동기화 로그 (`SYNC_LOG.md`)

> 본 파일은 `Newvvi/2026_27_CLEANROOM-ENV-CONTROL`(읽기 전용) 변경사항을 내 `cleanroom_cad_studio`에 복사·구현한 증분 동기화 기록입니다.

---

## 최신 동기화 상태
- **Last Synced Commit:** `2597670a5e5394a2f132522ef3aede70c29ebddc` (`2597670`)
- **Colleague Design Version:** `v4.6` (2026-12-26)
- **Last Synced Date:** `2026-12-26`
- **Colleague Repo (Read-Only):** `https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL`
- **Commit Summary:** `Merge pull request #28 from Newvvi/part/integration — feat(integration): 설계 v4.6, 팬 속도 선 330Ω과 키트 팬 2A 퓨즈, 12V 선 굵기 표시`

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
