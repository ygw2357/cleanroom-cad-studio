# Cleanroom_Project — AI 인수인계 노트 (Handoff)

> **⚠️ 사용 규칙 (For All AI Agents):**
> * 작업 시작 전 [`cleanroom_project_ai.md`](./cleanroom_project_ai.md)와 본 문서(`Handoff.md`)를 **반드시 먼저 읽고** 최신 맥락과 주의사항을 파악하십시오.
> * 작업 완료 후 **섹션 1(현재 상태 요약)**과 **섹션 4(다음 할 일)**는 최신 상태로 덮어쓰고, **섹션 5(작업 로그)** 최상단에 1줄 추가하십시오(최신 10건만 유지, 오래된 항목은 요약·정리).
> * Google Drive 동기화 충돌(`Handoff (1).md` 생성) 방지를 위해 여러 AI가 동시에 수정하지 말고 **순차적으로 갱신**하십시오.
> * **`벤처창업동아리/` 팀 공유 폴더는 절대 수정·이동·업로드하지 마십시오.**

---

## 1. 현재 상태 요약 (Latest Snapshot)

* **최종 갱신일:** `2027-01-02`
* **프로젝트:** 반도체 클린룸(FAB) 미니어처 환경 모니터링 및 자동 제어 시스템
* **현재 확인된 작업 축:**
  * **아두이노·센서 테스트:** `개인폴더/Arduino_Test/` (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`, `FanBoard12vUnoTest`, `DualDustUnoTest`, **`Sdp810UnoTest`**), 오프라인 배선 가이드(`개인폴더/pm_g7_wiring_guide.html`)
  * **CAD / 도면:** `개인폴더/cleanroom_cad_studio/` (`빈 작업판` Uno↔P12 Pro 제어, `12V 팬보드 · 우노 연결` 작업판 + `uno_fan_board_12v` 프리셋, `미세먼지 2종 · 우노 연결` 작업판 + **`5V 2A 센서 레일` PPD42NS 독립 전원 분리(5부품·10배선·9단계 가이드)** + `ppd42_cable_4p`, **`차압 센서(SDP810) · 우노 연결` 작업판 + `uno_sdp810_pi` 프리셋(`pc_laptop` 내 노트북 USB-A ↔ Shield V5.0 `USB-B` ↔ `SDP810` 밑면 실물 사진 뷰 · `Sdp810UnoTest.ino` 스니펫 일치 · `BUS_LOW` 진단 포함)** + 상단 고정 아두이노 연결(`Web Serial`)·공용 시리얼 모니터 **`✨ 쉽게 보기`**(`미세먼지 2종` + **`차압 센서` 양압 게이지 `+10~15 Pa` · `ZERO`/`RESET`/`STATUS` · `BUS_LOW`**) + 팬 부품 있을 때만 팬 제어 표시 — 팀 설계 v5.1/v5.3 동기화 포함), `개인폴더/도면_v4.2_참고/`
    * **청정 구역 240×200×200mm(9.6L) 재설계(GitHub main 반영):** `내 모델 (전체)`과 `청정 구역` 작업판에 적용. 외곽 440×208×540mm(재순환 통로 포함, 뒤쪽 팬 상자·제어함 제외). 기준값은 `js/cleanroom_params.js`의 `BASE`. `동료분 동기화 모델`과 회로·팬 제어는 변경 없음. 풍량·양압·기류는 계산값이며 실측 전
    * **청정 구역 조도 센서 제거(GitHub main 반영):** `내 모델 (전체)`·`청정 구역`에서 BH1750 삭제. 저장된 작업판에서도 1회 자동 삭제(`js/app.js`의 `CLEAN_SENSOR_REMOVAL_VER`). RGB 색상 센서는 원래 없었고 RGB LED와 부품 라이브러리는 유지
    * **내 모델·청정 구역 구조·센서 동료 v5.3 통일(GitHub main 반영, 바뀐 값은 아래 v6.2 항목이 우선):** `js/cleanroom_params.js` 높이를 동료 v5.3과 정확히 일치(`floorTop=8.0, cleanTop=28.0, plateTop=35.5, roofBot=72.5, doorY=15.0, senseY=18.0`, 9.6 L 유지). `내 모델 (전체)`(141개 항목 · 센서류 19개[비상 정지 포함])에 전폭 `A 상류 챔버`(전폭 프리필터 + 손잡이, 왼쪽 기화식 가습실·심지 8장·80mm 12V 팬·가습실 문 40°·급수/넘침 병, 오른벽 제습·재가열 `JK-A-CH1` 펠티어 방향 맞춤·5° 막이판 서랍·응결수 병/녹색 호스, 외기 문+SG90), B 바닥 `리턴 플랩 ×3`+하부 서보 `D27/38/39`, `SF006C` 서보 ×2, `LCD1602` ×2, `비상 정지`, `황색등 ×2`, 오른쪽 뒤 `2층 제어부`(Mega+Shield V2·Pi4·센서 레일·미니 브레드보드 / 팬·서보 보드·MOSFET ×3·퓨즈 블록) 적용. `청정 구역`(42개 항목)도 B 바닥 `리턴 플랩 ×3`+뒷벽 `S9 SDP810` 통일. 저장 작업판은 백업 후 1회 자동 갱신(현재 `CLEANROOM_LAYOUT_VER` 값은 아래 v6.2 항목 참고, `SENSOR_SYNC_VER='20261231_colleague_struct_v53'`). `colleague_sync` 및 2D 회로 미변경
    * **내 모델·청정 구역 외벽 L/M/T 3단 분리(GitHub main 반영):** 뒷벽·왼벽·오른벽을 하단 `*_l`(y 0.5~28.25) / 중단 `*_m`(28.25~35.25, `청정 구역`은 35.5까지) / 상단 `*_t`(35.25~72.5)로 분리. 이음매는 앞판 이음선(`seamDeck`·`seamPlate`)과 같은 높이. HEPA 통판은 B구역 1cm 받침 틀 4조각(24×1 ×2, 1×18 ×2)으로 교체하고 `w_ceiling_d`(L7, 14×20) 추가. 통판이 있던 자리의 틈을 막으려고 `w_partition_bd`(L5)와 `w_partition_ffu`(M5)를 y 28.25에서 맞댐. 판 번호와 장 구성만 동료 재단표를 따르고 **치수는 다름**(중단 높이 이 CAD 7cm, 동료 10cm / 상단 37.25cm, 동료 35.5cm)이므로 두 재단표를 섞어 쓰지 말 것. 현재 항목 수와 `CLEANROOM_LAYOUT_VER`은 아래 v6.2 항목 참고
    * **내 모델·청정 구역 동료 v6.2 반영(GitHub main 반영, [PR #1](https://github.com/ygw2357/cleanroom-cad-studio/pull/1)):** 항목 수 261개 / 89개, `CLEANROOM_LAYOUT_VER='20270102_v62_sensors'`. 청정 구역 24×20×20과 L/M/T 벽·이음선은 그대로. 사람 문 구멍 5×8, 외기 흡입구 10×10, 에어샤워 노즐 Ø1 25개, 앞 배기 그릴 3.4×7, 제습 키트 y 61, 재가열 키트 90° 돌림. DHT11 3개 삭제, S13 Water Sensor, S14·S15 `KY-021`+자석, `RC522 #1`은 `LCD1602 #3` 아래, 정면 조작부(`RC522 #2`·비상 정지·터치 `D37`), `LCD1602 #2`는 안쪽 문 칸막이, 부저 `GPIO17`, 황색등 `D49`·`D4`. v6.2에서 더 고친 곳(S14·S15 1.07cm 내림+5T 받침, S10 오른쪽 0.9cm, 막이판 서랍 구멍 13.8×6.6, 프리필터 받침 띠, 황색등 1.5cm 바깥)과 근거는 `개인폴더/cleanroom_cad_studio/센서_배치_검토.md`. 동료 `main` `87c4ce0`까지 확인(모형 바깥 사람 감지 공간만 추가, 모형 치수는 v6.2 그대로). 자기장·초음파·기류는 계산값
    * **내 모델 전체 (점퍼선 고려 버전) 추가(GitHub main 반영):** 작업판 `my_full_model_wired`(376개 항목 중 배선 113개). `내 모델 (전체)`를 복제한 뒤 바뀐 것만 적용(`js/wired_model.js`)해서 원본은 그대로. 배선 경로·길이는 `js/wired_routes.js`, 선 모양은 `js/wire_geometry.js`, 기본 회로는 `js/circuit_v62.js`의 `colleague_v62_full`(부품 63, 배선 184). 청정 구역 선 25가닥은 24번 구멍 하나로만 나가고 글루건 밀봉. 벽의 새 구멍은 없고 제어부 판에만 T0 4×2, T0-P 3×1.2, 층간 1.6×5.4. 제어부 21×13.5×11(위층 판 아랫면 6.5, 메가·쉴드는 아래층), LCD #2·#3 꺾인 헤더, S15 180° 돌림, 터치 1cm 올림. 배선은 재단표에 안 들어가고 부품표의 `배선` 분류에만 나옴. 원본 배치를 바꾸면 이 작업판도 함께 바뀌므로 배선 경로를 다시 확인하고 `js/app.js`의 `WIRED_MODEL_VER`을 올릴 것(직전 상태는 `cr_studio_wired_backup_v1`에 백업). 근거, 여유, 자를 선 길이는 `개인폴더/cleanroom_cad_studio/배선_고려_설계_검토.md`
    * **동료분 동기화 모델 실물 3D화(GitHub main 반영):** v5.3 시드의 `shape` 63개를 실물 부품으로 표시하고 보조 도형 12개는 본체가 변환될 때만 숨김(`js/templates.js`의 `SHAPE_KIND_MAP`·`resolveShapePose`). `shape`가 있으면 그 자세가 기존 하드코딩 센서 좌표보다 우선, 없는 옛 시드(v4.2~v5.1)는 기존 방식 그대로. 버전이 바뀌면 이 작업판의 3D와 2D 회로를 함께 갱신(`js/app.js`의 `COLLEAGUE_SHAPE_VER`)하고 직전 상태는 `cr_studio_colleague_backup_v1`에 1개 보관. 동료 시드를 새로 넣을 때 `shape.k` 종류가 늘면 `SHAPE_KIND_MAP`에 추가할 것
  * **제어 코드 / 저장소:** `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` (`part/air-clean` PR #37·#42 merge 완료 `4ed7994`(설계 v5.3에 먼지 센서 5V 분리 반영) → `origin/main` `d455857`(설계 v6.0) fast-forward 병합 후 `firmware/air-clean/sdp810/sdp810.ino` · `파트/공기청정/` SDP810 Uno 실기 결과(`BUS_LOW` `sda=1 scl=0` 진단·수정, 대기 개방 `dp=±0.01 Pa, temp=25.4 °C`) 커밋 `6932155` push 및 [PR #46](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/46) merge 완료 `e844362`)
  * **기획·발표·회의 자료:** `개인폴더/AI_창업_아이디어_도출서_작성완료.docx`, `개인폴더/클린룸_초안.pptx`, `개인폴더/녹음/`
* **비고:** 각 하위 폴더 내부의 세부 진행 상황 및 검증 여부는 해당 영역을 작업하는 AI가 업데이트해 주세요.

---

## 2. 하드웨어·배선 핵심 주의사항 (Don't Forget)

* **안전 원칙:** 배선 변경 전 반드시 **USB 전원 분리** 및 쉴드의 빨간 `PWR` LED 꺼짐 확인.
* **파란색 Sensor Shield v5.0 핀 행 순서 (위 → 아래):**
  * 맨 위 **`G` (GND)** / 가운데 **`V` (5V)** / 맨 아래 **`S` (Signal)**
* **PM-G7 초록색 변환 보드 P3 4핀 (핀 왼쪽 돌출, 위 → 아래):**
  * `1. TX` ("P3" 글자 쪽) / `2. RX` / `3. VCC` / `4. GND` (마름모 기호 쪽)
  * *주의:* 기판 글자가 핀 간격보다 살짝 밀려 인쇄되어 있으므로 **멀티미터 도통 확인 권장**.
* **Arduino Uno R3 단독 테스트 배선 (암-암 점퍼선 3가닥):**
  * `P3 1번 (TX)` → `[10]`번 열 맨 아래 `[S]` (초록)
  * `P3 2번 (RX)` → **연결 안 함** (5V 직결 손상 주의)
  * `P3 3번 (VCC)` → `[10]`번 열 가운데 `[V]` (빨강)
  * `P3 4번 (GND)` → `[10]`번 열 맨 위 `[G]` (검정/진회색)
  * 쉴드 우측 **`COM` (UART) 단자 미사용** (USB 시리얼 충돌 방지).
* **용어 규칙:**
  * 클린룸 압력은 '유압'이 아닌 **'양압(Positive Pressure)'** 또는 **'차압'**으로 표기.
  * 청정도는 숫자가 작을수록 고청정이므로 **'ISO Class 8 이하 유지'**와 같이 정확히 표기.

---

## 3. 주요 작업 파일 및 폴더 현황 (`개인폴더/`)

| 경로 | 역할 / 설명 |
| :--- | :--- |
| `개인폴더/pm_g7_wiring_guide.html` | PM-G7 ↔ Sensor Shield v5.0 오프라인 인터랙티브 SVG 배선 가이드 (Uno R3 단독 테스트용) |
| `개인폴더/Arduino_Test/` | 아두이노 단위 테스트 스케치 (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`, `FanBoard12vUnoTest`, `DualDustUnoTest`, `Sdp810UnoTest`) |
| `개인폴더/cleanroom_cad_studio/` | 클린룸 CAD 관련 작업 폴더 |
| `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` | 환경 제어 프로젝트 코드 / 저장소 폴더 |
| `개인폴더/도면_v4.2_참고/` | v4.2 도면 참고 자료 |
| `개인폴더/AI_창업_아이디어_도출서_작성완료.docx` | 창업 아이디어 도출서 문서 |
| `개인폴더/클린룸_초안.pptx` | 클린룸 기획/발표 초안 |
| `개인폴더/녹음/` | 회의·작업 녹음 기록 |

---

## 4. 다음 할 일 (Next Actions)

- [x] `cleanroom_cad_studio`의 `exp/sync-latest-sensors` 브랜치를 [PR #1](https://github.com/ygw2357/cleanroom-cad-studio/pull/1)로 `main`에 병합(동료 v6.2 반영, 센서 배치 보완)
- [ ] 실물 확인: `KY-021`이 문을 닫으면 LOW가 되는지와 몇 도에서 HIGH가 되는지(자석과 유리관 약 2cm로 감지 한계 근처), 사람이 없을 때 S10이 약 18.4cm로 읽히는지, YFROBOT 기판과 터치 센서 크기(조작부 구멍)
- [ ] 동료에게 알리기: `센서_배치_검토.md` 10장의 9가지(막이판 서랍 구멍 높이 2.6cm로는 막이판 5cm가 안 나옴 등)와 `배선_고려_설계_검토.md` 11장의 7가지(LCD 핀과 벽 사이 0.4cm, 제어부 안 길이 10cm 가정, 문서끼리 다른 길이 등)
- [ ] 선을 자를 때 `배선_고려_설계_검토.md` 7장의 길이를 씀(이 모형에서는 동료 표대로 자르면 6개가 짧음). 16AWG는 파랑 약 615cm, 검정 약 585cm로 7m 안이지만 약 1m만 남음
- [ ] 배선 실물 확인: LCD 백팩 핀 방향(뒤로 곧으면 꺾인 헤더), TEC·팬·12V 10A 어댑터에 달린 선의 굵기와 길이, 긴 I2C 선(S1 95, LCD #2 115cm) 통신, D30 서보 쪽 4.5V 이상, 24번 밀봉 뒤 차압
- [ ] 제어부 크기 결정: 이 CAD 21×13.5×11(위층 판 아랫면 6.5), 동료 문서 20×12×11
- [x] `COM6` `Sdp810UnoTest.ino` 실기 시험 완료 (`BUS_LOW` `sda=1 scl=0` 진단·배선 수정 후 대기 개방 `dp=±0.01 Pa`, `temp=25.4 °C` 정상 계측; 집에서 라즈베리파이 4 VNC 비밀번호 재설정 후 동일 USB A-B 케이블 연결 예정)
- [x] `cleanroom_cad_studio` 커밋·push 완료 (`d0bef0a` L/M/T 벽체 분리·센서/구조 v5.3 통일·`BUS_LOW` 진단 + `README.md`/`.gitignore`/`Handoff.md` 동기화)
- [ ] 재단 전 실물 측정: 펠티어 키트 관통 치수(현재 재단표 7.9×7.4cm, 동료가 사진 비율로 추정한 값), HEPA 실제 두께, 팬 나사 구멍, 문 경첩 여유
- [ ] 재단 전 결정: 이 CAD 재단표와 동료 재단표 중 어느 치수로 자를지 확정(판 구성은 같고 높이·일부 구멍 크기가 다름)
- [ ] `LCD1602 #2`·`#3`과 `RC522` 2개는 고정 구멍과 뒤 받침판이 재단표에 없음: 실물 확인 후 추가(비상 정지 버튼은 조작부로 옮기고 선 구멍을 넣음)
- [ ] 차압 측정구 시험 가공: 아크릴 자투리(3T+3T)에 Ø7.2 → M8×0.75 탭, `M-5E` 끝면 평탄·와셔 두께, SDP810 포트와 PVC 튜브 끼움, 센서 나사 구멍 깊이 실측 후 본판 가공
- [ ] 차압 측정구 누설 시험(비눗물·압력 유지)과 SDP810 영점·부호 확인, I2C 전선 약 44cm 통신 안정성 확인(권장 20cm 초과)
- [ ] 조립 후 차압(+5~15Pa), 풍량, 바닥 타공 면적(초기 약 30cm²) 실측 및 조정
- [x] `part/air-clean` → `main` [PR #37](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/37) (`c8746c2`) · [PR #42](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/42) (`4ed7994`, 설계 v5.3에 먼지 센서 5V 분리 반영) merge 완료
- [x] 팀 저장소 [PR #46](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/46) (`6932155`, SDP810 메가 시험 스케치 및 Uno 실기 결과) merge 완료(`e844362`)
- [x] `DualDustUnoTest.ino` 실물 배선 및 동시 계측 테스트 완료 (`COM6`: 5V 2A 센서 레일 분리로 20.14% 간섭 해소, `C8 470µF` 납땜, 세로 장착·전면 차광 시 평균 `2.80% → 0.97%` 안정 확인)
- [ ] Mega 2560 실물 연결 후 `pm-g7`·`ppd42ns`·`sdp810`·`fan-pwm` 측정 결과(`data/air-clean/`) 기록 및 `PmG7Test` 단독 테스트 결과 기록
- [ ] ARCTIC P12 Pro + Uno R3 + Sensor Shield V5.0 실물 구동 테스트(외부 12V, 공통 GND, D9 25kHz PWM, D2 TACH RPM 확인)
- [ ] 센서 통합(Mega 2560 / Uno R3 / Raspberry Pi 4) 및 양압·항온·항습 제어 검증 계획 갱신

---

## 5. 작업 로그 (Work Log — 최신순, 최대 10건 유지)

| 날짜 | AI 도구 | 작업 내용 | 변경 파일 | 검증 여부 | 비고 / 남은 이슈 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2027-01-02 | Perplexity Computer | 새 작업판 `내 모델 전체 (점퍼선 고려 버전)`(`my_full_model_wired`) 추가: 동료 최신 `main`(`f11d653`, v6.2) 배선을 3D로 그림(인출선 + 관통구별 묶음, 12V 16AWG 분리, 글루건 밀봉, 분리 커넥터), 청정 구역 선 25가닥은 24번 구멍 하나로만, 커넥터 여유 전수 점검 뒤 LCD #2·#3, S15, 터치, 조작부 구멍, 제어부(21×13.5×11, 위층 판 아랫면 6.5) 보완, 상단 `배선` 단추, `회로 연결` 기본 회로 `colleague_v62_full`, `배선_고려_설계_검토.md` 작성 | `개인폴더/cleanroom_cad_studio/{index.html,README.md,Handoff.md,배선_고려_설계_검토.md,css/style.css,js/{wired_model,wired_routes,wire_geometry,circuit_v62,app,editor,geometry,templates,catalog,cutsheet,circuit}.js}`, `개인폴더/cleanroom_cad_studio/검증_스크린샷/20270102_wired/`, `Handoff.md` | `node --check` 11파일·Node 검증(NaN 0, 타공 79개 범위 초과 0, 선·커넥터·문·플랩 간섭 0, 재단표 162행·부품표 74행, 기존 7개 작업판 921개 값 동일)·회로 검사 0건·헤드리스 Chrome 작업판 8개 × 탭 3개 콘솔·네트워크 오류 0·스크린샷 15장·이전 저장 데이터 보존 | GitHub `main` 반영 · 여유와 선 길이는 계산값으로 실물 확인 전 · 팀 저장소 파일과 `벤처창업동아리/` 미수정 |
| 2027-01-02 | Perplexity Computer | `내 모델 (전체)`·`청정 구역`을 동료 최신 설계 v6.2에 맞추고 센서 위치·방향·타공·배선·기류를 검토해 보완(S14·S15 1.07cm 내림+5T 받침, S10 오른쪽 0.9cm, 막이판 서랍 구멍 13.8×6.6, 프리필터 둘레 틈 막음, 황색등 1.5cm 바깥), L/M/T 3단 벽 유지, 비교표 `센서_배치_검토.md` 작성 | `개인폴더/cleanroom_cad_studio/{index.html,README.md,Handoff.md,센서_배치_검토.md,js/{geometry,cleanroom_params,templates,app}.js}`, `개인폴더/cleanroom_cad_studio/검증_스크린샷/20270102_v62/`, `Handoff.md` | `node --check` 4파일·Node 검증(NaN 0, 타공 76/17개 범위 초과 0, 부품 겹침 0, 문·플랩 움직임 간섭 0, 재단표 164/54행·BOM 54/21행)·헤드리스 Chrome 작업판 7개 × 화면 3종 콘솔 오류 0·스크린샷 17장·`colleague_sync` 457개와 나머지 작업판 변경 없음 | `exp/sync-latest-sensors` 브랜치에서 작업한 뒤 [PR #1](https://github.com/ygw2357/cleanroom-cad-studio/pull/1)로 GitHub `main` 반영 · 자기장·초음파·기류는 계산값으로 실물 확인 전 · 팀 저장소 파일과 `벤처창업동아리/` 미수정 |
| 2026-12-31 | Antigravity | 팀 저장소 `part/air-clean` 최신화(`origin/main` `d455857` 설계 v6.0 fast-forward 병합) 후 메가용 `sdp810.ino`(D20/D21·115200 CSV·`BUS_LOW` 진단)·Uno 실기 결과(`dp=±0.01 Pa, temp=25.4 °C`) 커밋 `6932155` push 및 [PR #46](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/46) 생성, 개인 CAD `.gitignore`(`.tmp_verify/` 제외)·`README.md`·`Handoff.md` 동기화 및 `main` push | `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/firmware/air-clean/sdp810/sdp810.ino`, `파트/공기청정/{README,작업기록}.md`, `개인폴더/cleanroom_cad_studio/{.gitignore,README.md,Handoff.md}`, `Handoff.md` | `arduino-cli`(Mega 4종)·`repo_check.py pins design files`(오류 0)·`guard.py` 통과 | 팀 PR #46 리뷰 및 Actions 확인 대기 · `벤처창업동아리/` 미수정 |
| 2026-12-31 | Perplexity Computer | `내 모델 (전체)`·`청정 구역`의 뒷벽·왼벽·오른벽을 L/M/T 단별 독립 벽체로 분리, HEPA 통판을 1cm 받침 틀 4조각 + D 천장판(14×20)으로 교체, L5·M5 칸막이를 y 28.25에서 맞대어 틈 제거, 단별 색과 메모 접두어 추가, `CLEANROOM_LAYOUT_VER` 갱신 | `개인폴더/cleanroom_cad_studio/{index.html,js/{templates,app}.js}`, `개인폴더/cleanroom_cad_studio/검증_스크린샷/20261231_3tier/`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `node --check`·Node 검증(NaN 0, 타공 세계좌표 22종/11종 변경 전과 동일, 여백 최소 0.3/0.4cm, 겹침 0, 판 부피 변경 전과 동일, 재단표 73/27행·BOM 41/12행)·헤드리스 Chrome(`127.0.0.1:8794`) HTTP 200·콘솔 오류 0·옛 저장 작업판 백업 후 1회 재구성·개인 보드 보존 확인 | GitHub `main` 반영 · 실제 재단·조립 전 · `colleague_sync`·2D 회로·`Arduino_Test/`·`벤처창업동아리/` 미수정 |
| 2026-12-31 | Antigravity | `내 모델 (전체)`·`청정 구역` 구조를 동료 v5.3과 통일(`floorTop=8.0, plateTop=35.5, roofBot=72.5`, 전폭 `A 상류 챔버`: 기화식 가습실·심지 8장·80mm 12V 팬·문·급수/넘침 병, 전폭 프리필터, 오른벽 제습·재가열 펠티어·5° 막이판 서랍·응결수 병, B 바닥 `리턴 플랩 ×3`+서보 ×3, `LCD1602 ×2`, 비상 정지, 황색등 ×2, 오른쪽 뒤 `2층 제어부`), `S11/S12/S13` 재배치 및 `CLEANROOM_LAYOUT_VER`/`SENSOR_SYNC_VER` 갱신 | `개인폴더/cleanroom_cad_studio/{index.html,js/{cleanroom_params,templates,app}.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `node --check`·Node 검증(높이·타공·겹침·재단표 64/21행·BOM 41/12행, 오류 0)·브라우저(`127.0.0.1:8794`) HTTP 200·콘솔 오류 0·정면/좌/우/후면/청정 구역 스크린샷 확인 완료 | GitHub `main` 반영 (`BUS_LOW` 진단 + 센서·구조 통일) · `colleague_sync` 및 `벤처창업동아리/` 미수정 |
| 2026-12-31 | Antigravity | `내 모델 (전체)`·`청정 구역` 센서 위치·방향·핀·종류를 동료 v5.3(`colleague_sync` / `센서_자리와_보정.md`)에 맞춰 동기화(`S1~S15`·`RC522 #1/#2`·`OV5647`), `SHT31`→`AHT20+BMP280`, 앞 아크릴 `SDP810`/탭 키트 제거 후 뒷벽 외부 호스 구멍 아래 `S9 SDP810`(노즐 `+Y` 상향) + 호스 2가닥 배치, `ctrl_box` 후방 `3.5 cm` 이동(`1.40 cm` 여유), `SENSOR_SYNC_VER` 백업·자동 갱신 및 `moveSdpOutsideCleanZone` 가드 추가 | `개인폴더/cleanroom_cad_studio/{index.html,js/{templates,app}.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `node --check`·Node 좌표/구멍/간섭 검증(오류 0)·브라우저(`127.0.0.1:8794`) `my_full_model`·`clean_zone` 콘솔 오류 0·404 0·후면 우측 등각 스크린샷 확인 완료 | GitHub `main` 반영 (`BUS_LOW` 진단 + 센서 동기화) · `colleague_sync` 및 `벤처창업동아리/` 미수정 |
| 2026-12-31 | Antigravity | Web Serial `disconnect()`에서 `writer.close()`·`writeDone` 누락으로 `COM6` 미해제되던 버그 수정(`app.js?v=20261231_5`), `COM6`에 `Sdp810UnoTest.ino` 업로드 완료 및 실기 시리얼 점검(`setup()` 배너 3줄 출력 직후 `startSdp810()` `Wire.endTransmission()`에서 응답 없음 확인) | `개인폴더/cleanroom_cad_studio/{index.html,js/app.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `node --check`·`arduino-cli upload COM6` 성공·`COM6` 5.5s 시리얼 실측 확인 | 이후 `BUS_LOW` 진단 코드로 `sda=1 scl=0` 확인·배선 수정 후 실측 정상(`dp=±0.01 Pa`, `temp=25.4 °C`) · `127.0.0.1:8794` 대기 중 |
| 2026-12-31 | Antigravity | `차압 센서(SDP810) · 우노 연결` 작업판을 `내 노트북(pc_laptop)` USB 직결로 전환, `Sdp810UnoTest.ino` 작성(`Wire.h` 전용·`0x25`·CRC-8·`ZERO`/`RESET`/`STATUS`·`circuit.js` 스니펫 일치), CAD `시리얼`에 `✨ 쉽게 보기 (차압 센서)` 대시보드(`-25~+25 Pa` 게이지·`+10~15 Pa` 목표 구간·온도·영점 버튼) 추가 | `개인폴더/Arduino_Test/Sdp810UnoTest/Sdp810UnoTest.ino`, `개인폴더/cleanroom_cad_studio/{index.html,css/style.css,js/{circuit_parts,circuit,templates,app}.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `arduino-cli` Uno 컴파일(8,754B/495B)·`node --check` 4파일·10프리셋 무결성·DRC 0·스니펫 byte-for-byte 일치·정규식 8/8·브라우저(`127.0.0.1:8793`) 콘솔 오류 0·미세먼지 회귀 없음 확인 | GitHub `main` 반영 완료 · `COM6` 업로드 완료 · `벤처창업동아리/` 미수정 |
| 2026-12-31 | Perplexity Computer | CAD `동료분 동기화 모델`을 동료 v5.3 `shape` 기준 실물 부품으로 표시(63개 변환, 보조 도형 12개 숨김), HC-SR04·RC522 #1·MQ-135·카메라 위치와 방향을 v5.3에 맞춤, 버전 갱신 시 3D와 2D 회로(`colleague_v46_full`) 동시 갱신 | `개인폴더/cleanroom_cad_studio/js/{templates,geometry,editor,cutsheet,app}.js`, `index.html`, `Handoff.md` | `node --check`·동료 3D 페이지와 월드 행렬 63개 일치·Chrome `file://` 콘솔 오류 0·NaN 0·옛 저장 데이터 3가지 갱신(개인 보드 5개 동일)·회로 9종 danger/warn 0·JSON 왕복 6개 보드 확인 완료 | NTC 2개는 v5.3에 `shape`가 없어 기존 모듈 모양 유지 · 금속 재질은 이 CAD가 동료 화면보다 어둡게 보임 · GitHub `main` 반영 |
| 2026-12-30 | Antigravity | PPD42NS `1 m³`/`0.1 L` 환산 추가, 실기(`COM6`) 5V 2A 레일 분리(20.14% 간섭 해소)·`C8 470µF`·개방(`2.80%`, 9창) vs 차광(`0.97%`, 11창) 비교 완료, 개인 CAD(`ygw2357/cleanroom-cad-studio` `main`) + 팀 저장소(`part/air-clean` `fd69501`, [PR #42](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/42), `ppd42ns.ino`·`data/air-clean/`·`작업기록.md`) push 및 `Handoff.md`/`README.md` 동기화 | `개인폴더/cleanroom_cad_studio/*`, `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/{firmware,data}/air-clean/*`, `파트/공기청정/{README,작업기록}.md`, `Handoff.md` | `arduino-cli`(Mega 3종)·`repo_check.py`(pins/design/files 0)·`guard.py` 통과·`node --check` 4파일 통과 | 팀 PR #42 merge 완료 (`4ed7994`, v5.3 반영) · `벤처창업동아리/` 미수정 |
