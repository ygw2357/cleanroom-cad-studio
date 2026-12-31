# Cleanroom_Project — AI 인수인계 노트 (Handoff)

> **⚠️ 사용 규칙 (For All AI Agents):**
> * 작업 시작 전 [`cleanroom_project_ai.md`](./cleanroom_project_ai.md)와 본 문서(`Handoff.md`)를 **반드시 먼저 읽고** 최신 맥락과 주의사항을 파악하십시오.
> * 작업 완료 후 **섹션 1(현재 상태 요약)**과 **섹션 4(다음 할 일)**는 최신 상태로 덮어쓰고, **섹션 5(작업 로그)** 최상단에 1줄 추가하십시오(최신 10건만 유지, 오래된 항목은 요약·정리).
> * Google Drive 동기화 충돌(`Handoff (1).md` 생성) 방지를 위해 여러 AI가 동시에 수정하지 말고 **순차적으로 갱신**하십시오.
> * **`벤처창업동아리/` 팀 공유 폴더는 절대 수정·이동·업로드하지 마십시오.**

---

## 1. 현재 상태 요약 (Latest Snapshot)

* **최종 갱신일:** `2026-12-31`
* **프로젝트:** 반도체 클린룸(FAB) 미니어처 환경 모니터링 및 자동 제어 시스템
* **현재 확인된 작업 축:**
  * **아두이노·센서 테스트:** `개인폴더/Arduino_Test/` (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`, `FanBoard12vUnoTest`, `DualDustUnoTest`, **`Sdp810UnoTest`**), 오프라인 배선 가이드(`개인폴더/pm_g7_wiring_guide.html`)
  * **CAD / 도면:** `개인폴더/cleanroom_cad_studio/` (`빈 작업판` Uno↔P12 Pro 제어, `12V 팬보드 · 우노 연결` 작업판 + `uno_fan_board_12v` 프리셋, `미세먼지 2종 · 우노 연결` 작업판 + **`5V 2A 센서 레일` PPD42NS 독립 전원 분리(5부품·10배선·9단계 가이드)** + `ppd42_cable_4p`, **`차압 센서(SDP810) · 우노 연결` 작업판 + `uno_sdp810_pi` 프리셋(`pc_laptop` 내 노트북 USB-A ↔ Shield V5.0 `USB-B` ↔ `SDP810` 밑면 실물 사진 뷰 · `Sdp810UnoTest.ino` 스니펫 일치 · **GitHub `main` 반영 완료**)** + 상단 고정 아두이노 연결(`Web Serial`)·공용 시리얼 모니터 **`✨ 쉽게 보기`**(`미세먼지 2종` + **`차압 센서` 양압 게이지 `+10~15 Pa` · `ZERO`/`RESET`/`STATUS`**) + 팬 부품 있을 때만 팬 제어 표시 — 팀 설계 v5.1/v5.3 동기화 포함), `개인폴더/도면_v4.2_참고/`
    * **청정 구역 240×200×200mm(9.6L) 재설계(GitHub main 반영):** `내 모델 (전체)`과 `청정 구역` 작업판에 적용. 외곽 440×208×540mm(재순환 통로 포함, 뒤쪽 팬 상자·제어함 제외). 기준값은 `js/cleanroom_params.js`의 `BASE`. `동료분 동기화 모델`과 회로·팬 제어는 변경 없음. 풍량·양압·기류는 계산값이며 실측 전
    * **청정 구역 조도 센서 제거(GitHub main 반영):** `내 모델 (전체)`·`청정 구역`에서 BH1750 삭제. 저장된 작업판에서도 1회 자동 삭제(`js/app.js`의 `CLEAN_SENSOR_REMOVAL_VER`). RGB 색상 센서는 원래 없었고 RGB LED와 부품 라이브러리는 유지
    * **차압 센서 외부 설치(GitHub main 반영):** `내 모델 (전체)`·`청정 구역`의 SDP810을 앞 아크릴 바깥으로 이동. 측정구 1곳(왼쪽 안벽에서 50mm, 바닥 위 100mm)에 SMC `M-5E`+`M-5HL-6`을 6T(벽 3T+보강판 3T) M8×0.75 탭(하혈 Ø7.2)으로 체결, PVC 튜브 4×6mm 약 66mm로 High(+) 포트만 연결, Low(−)는 대기 개방. 저장 작업판은 백업 후 1회 이전(`SDP_EXTERNAL_VER`). 기밀성·측정 정확도는 실물 시험 전 미검증
    * **동료분 동기화 모델 실물 3D화(GitHub main 반영):** v5.3 시드의 `shape` 63개를 실물 부품으로 표시하고 보조 도형 12개는 본체가 변환될 때만 숨김(`js/templates.js`의 `SHAPE_KIND_MAP`·`resolveShapePose`). `shape`가 있으면 그 자세가 기존 하드코딩 센서 좌표보다 우선, 없는 옛 시드(v4.2~v5.1)는 기존 방식 그대로. 버전이 바뀌면 이 작업판의 3D와 2D 회로를 함께 갱신(`js/app.js`의 `COLLEAGUE_SHAPE_VER`)하고 직전 상태는 `cr_studio_colleague_backup_v1`에 1개 보관. 동료 시드를 새로 넣을 때 `shape.k` 종류가 늘면 `SHAPE_KIND_MAP`에 추가할 것
  * **제어 코드 / 저장소:** `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` (`part/air-clean` PR #37 merge 완료 `c8746c2` → `origin/main` `9d8e6e8`(설계 v5.2) fast-forward 병합 후 `firmware/air-clean/ppd42ns/ppd42ns.ino` · `data/air-clean/` 샘플 2종 · `파트/공기청정/` 실기 시험 결과(5V 레일 분리 20% 간섭 해소, `C8 470µF`, 개방 `2.80%` vs 차광 `0.97%`) 커밋 `fd69501` push 및 [PR #42](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/42) 생성 완료·리뷰 대기)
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
| `개인폴더/Arduino_Test/` | 아두이노 단위 테스트 스케치 (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`, `FanBoard12vUnoTest`, `DualDustUnoTest`) |
| `개인폴더/cleanroom_cad_studio/` | 클린룸 CAD 관련 작업 폴더 |
| `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` | 환경 제어 프로젝트 코드 / 저장소 폴더 |
| `개인폴더/도면_v4.2_참고/` | v4.2 도면 참고 자료 |
| `개인폴더/AI_창업_아이디어_도출서_작성완료.docx` | 창업 아이디어 도출서 문서 |
| `개인폴더/클린룸_초안.pptx` | 클린룸 기획/발표 초안 |
| `개인폴더/녹음/` | 회의·작업 녹음 기록 |

---

## 4. 다음 할 일 (Next Actions)

- [ ] `COM6` `Sdp810UnoTest.ino` 업로드 완료 — `setup()` 배너 3줄 출력 직후 `startSdp810()`(`Wire.endTransmission()`)에서 대기/정지 확인. SDP810 `2.0mm` 핀 접촉·`SDA`/`SCL`↔`GND` 쇼트·배선 방향 재점검 후 재측정 및 `ZERO` 확인 (집에서 라즈베리파이 4 VNC 비밀번호 재설정 후 동일 USB A-B 케이블 연결 예정)
- [ ] GitHub Pages 반영 여부 확인 및 사용자 요청 시 `cleanroom_cad_studio` 커밋·push (현재 `uno_sdp810_pi` 로컬 작업 완료, 미push)
- [x] 루트 `Cleanroom_Project/Handoff.md`에 2026-12-31 CAD 작업 내용 동기화 완료
- [ ] 재단 전 실물 측정: 펠티어 키트 관통 치수(현재 6.4×5.4cm 임시), HEPA 실제 두께, 팬 나사 구멍, 문 경첩 여유
- [ ] 차압 측정구 시험 가공: 아크릴 자투리(3T+3T)에 Ø7.2 → M8×0.75 탭, `M-5E` 끝면 평탄·와셔 두께, SDP810 포트와 PVC 튜브 끼움, 센서 나사 구멍 깊이 실측 후 본판 가공
- [ ] 차압 측정구 누설 시험(비눗물·압력 유지)과 SDP810 영점·부호 확인, I2C 전선 약 44cm 통신 안정성 확인(권장 20cm 초과)
- [ ] 조립 후 차압(+5~15Pa), 풍량, 바닥 타공 면적(초기 약 30cm²) 실측 및 조정
- [x] `part/air-clean` → `main` [PR #37](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/37) merge 완료 (`c8746c2`)
- [ ] 팀 저장소 [PR #42](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/42) (`fd69501`, `@Newvvi` 리뷰·승인 · `전기/5V2A_센서레일.md` 5V 분리 설계 반영 여부) merge 대기 및 GitHub Actions 통과 확인
- [x] `DualDustUnoTest.ino` 실물 배선 및 동시 계측 테스트 완료 (`COM6`: 5V 2A 센서 레일 분리로 20.14% 간섭 해소, `C8 470µF` 납땜, 세로 장착·전면 차광 시 평균 `2.80% → 0.97%` 안정 확인)
- [ ] Mega 2560 실물 연결 후 `pm-g7`·`ppd42ns`·`fan-pwm` 측정 결과(`data/air-clean/`) 기록 및 `PmG7Test` 단독 테스트 결과 기록
- [ ] ARCTIC P12 Pro + Uno R3 + Sensor Shield V5.0 실물 구동 테스트(외부 12V, 공통 GND, D9 25kHz PWM, D2 TACH RPM 확인)
- [ ] 센서 통합(Mega 2560 / Uno R3 / Raspberry Pi 4) 및 양압·항온·항습 제어 검증 계획 갱신

---

## 5. 작업 로그 (Work Log — 최신순, 최대 10건 유지)

| 날짜 | AI 도구 | 작업 내용 | 변경 파일 | 검증 여부 | 비고 / 남은 이슈 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-31 | Antigravity | Web Serial `disconnect()`에서 `writer.close()`·`writeDone` 누락으로 `COM6` 미해제되던 버그 수정(`app.js?v=20261231_5`), `COM6`에 `Sdp810UnoTest.ino` 업로드 완료 및 실기 시리얼 점검(`setup()` 배너 3줄 출력 직후 `startSdp810()` `Wire.endTransmission()`에서 응답 없음 확인) | `개인폴더/cleanroom_cad_studio/{index.html,js/app.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `node --check`·`arduino-cli upload COM6` 성공·`COM6` 5.5s 시리얼 실측 확인 | I2C 버스(`SDA`/`SCL` 쇼트·핀 접촉) 점검 필요 · GitHub `main` 반영 완료 · `127.0.0.1:8794` 대기 중 |
| 2026-12-31 | Antigravity | `차압 센서(SDP810) · 우노 연결` 작업판을 `내 노트북(pc_laptop)` USB 직결로 전환, `Sdp810UnoTest.ino` 작성(`Wire.h` 전용·`0x25`·CRC-8·`ZERO`/`RESET`/`STATUS`·`circuit.js` 스니펫 일치), CAD `시리얼`에 `✨ 쉽게 보기 (차압 센서)` 대시보드(`-25~+25 Pa` 게이지·`+10~15 Pa` 목표 구간·온도·영점 버튼) 추가 | `개인폴더/Arduino_Test/Sdp810UnoTest/Sdp810UnoTest.ino`, `개인폴더/cleanroom_cad_studio/{index.html,css/style.css,js/{circuit_parts,circuit,templates,app}.js}`, `Handoff.md`, `개인폴더/cleanroom_cad_studio/Handoff.md` | `arduino-cli` Uno 컴파일(8,754B/495B)·`node --check` 4파일·10프리셋 무결성·DRC 0·스니펫 byte-for-byte 일치·정규식 8/8·브라우저(`127.0.0.1:8793`) 콘솔 오류 0·미세먼지 회귀 없음 확인 | GitHub `main` 반영 완료 · `COM6` 업로드 완료 · `벤처창업동아리/` 미수정 |
| 2026-12-31 | Perplexity Computer | CAD `동료분 동기화 모델`을 동료 v5.3 `shape` 기준 실물 부품으로 표시(63개 변환, 보조 도형 12개 숨김), HC-SR04·RC522 #1·MQ-135·카메라 위치와 방향을 v5.3에 맞춤, 버전 갱신 시 3D와 2D 회로(`colleague_v46_full`) 동시 갱신 | `개인폴더/cleanroom_cad_studio/js/{templates,geometry,editor,cutsheet,app}.js`, `index.html`, `Handoff.md` | `node --check`·동료 3D 페이지와 월드 행렬 63개 일치·Chrome `file://` 콘솔 오류 0·NaN 0·옛 저장 데이터 3가지 갱신(개인 보드 5개 동일)·회로 9종 danger/warn 0·JSON 왕복 6개 보드 확인 완료 | NTC 2개는 v5.3에 `shape`가 없어 기존 모듈 모양 유지 · 금속 재질은 이 CAD가 동료 화면보다 어둡게 보임 · GitHub `main` 반영 |
| 2026-12-30 | Antigravity | PPD42NS `1 m³`/`0.1 L` 환산 추가, 실기(`COM6`) 5V 2A 레일 분리(20.14% 간섭 해소)·`C8 470µF`·개방(`2.80%`, 9창) vs 차광(`0.97%`, 11창) 비교 완료, 개인 CAD(`ygw2357/cleanroom-cad-studio` `main`) + 팀 저장소(`part/air-clean` `fd69501`, [PR #42](https://github.com/Newvvi/2026_27_CLEANROOM-ENV-CONTROL/pull/42), `ppd42ns.ino`·`data/air-clean/`·`작업기록.md`) push 및 `Handoff.md`/`README.md` 동기화 | `개인폴더/cleanroom_cad_studio/*`, `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/{firmware,data}/air-clean/*`, `파트/공기청정/{README,작업기록}.md`, `Handoff.md` | `arduino-cli`(Mega 3종)·`repo_check.py`(pins/design/files 0)·`guard.py` 통과·`node --check` 4파일 통과 | 팀 PR #42 리뷰 및 Actions 확인 대기 · `벤처창업동아리/` 미수정 |
| 2026-12-30 | Antigravity | `미세먼지 2종 · 우노 연결`(`uno_dust_sensors`) 회로도에 동료 `5V 2A 센서 레일(MB-102 · SRM05020)` 추가해 PPD42NS `+5V/−` 독립 전원 분리(5부품·10배선·9단계 가이드, `D2[V]` 비움·`D2[G]` 공통 GND 필수), `DUST_SENSORS_UNO_VER` 갱신 및 `DualDustUnoTest.ino` 주석 동기화 | `개인폴더/cleanroom_cad_studio/js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `index.html`, `개인폴더/Arduino_Test/DualDustUnoTest/DualDustUnoTest.ino`, `Handoff.md` | `node --check`·핀/겹침 0·DRC 0·스니펫 일치·`arduino-cli` Uno 컴파일(9,114B/402B)·브라우저(`127.0.0.1:8790`) 콘솔 오류 0 확인 완료 | GitHub `main` 반영 완료 · `5V 2A` 실물 분리 구동 확인 완료 |
| 2026-12-30 | Antigravity | 공용 시리얼 모니터에 `✨ 쉽게 보기 (미세먼지 2종)` / `⌨ 원본 로그` 탭 전환, PM-G7·PPD42NS 실시간 한글 카드(PM2.5 등급·ISO 14644-1·30s LPO 바·5s 빠른 확인), 자동 진단 배너(100% LOW 고정·USB 5V 18~21% 리플 간섭 의심·단독 계측) 및 로그 확대(`600px`) 추가. 실기 `COM6` `DualDustUnoTest.ino` 업로드로 양 센서 정상·USB 5V 공유 리플 원인 확정 | `개인폴더/cleanroom_cad_studio/index.html`, `css/style.css`, `js/app.js`, `Handoff.md` | `node --check`·실로그 정규식 `7/7`·브라우저(`127.0.0.1:8790`) 콘솔 오류 0·레이아웃(`600×408`, 잘림 없음)·`COM6` 실측 통과 | GitHub `main` 반영 완료 · 동시 계측 시 5V 2A 외부 어댑터 분기 필수 |
| 2026-12-30 | Antigravity | CAD 상단 헤더에 공용 `🔌 아두이노 연결`(Web Serial 9600 bps)·`📟 시리얼` 모니터 팝오버 고정 추가, `팬 제어` 패널 내 중복 연결 버튼 제거 및 팬 부품 존재 시에만 `🌀 팬 제어` 버튼·패널 표시하도록 개선(`circuitHasFan()` null 가드 포함) | `개인폴더/cleanroom_cad_studio/index.html`, `css/style.css`, `js/app.js`, `Handoff.md` | `node --check`·실제 브라우저(`127.0.0.1:8790`) 콘솔 오류 0·`미세먼지 2종`(숨김)/`12V 팬보드`(표시·중복버튼 없음) 전환 검증 완료 | GitHub `main` 반영 완료 · `벤처창업동아리/` 미수정 |
| 2026-12-30 | Antigravity | CAD 신규 작업판 `미세먼지 2종 · 우노 연결`(`uno_dust_sensors`), 교수님 PPD42NS 전용 4핀 커넥터 부품(`ppd42_cable_4p`), 8단계 가이드, `circuit.js` DRC(3.3V TX→Uno RX 오탐 방지)·코드 스니펫 및 `DualDustUnoTest.ino` 추가 | `개인폴더/cleanroom_cad_studio/index.html`, `js/templates.js`, `js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `개인폴더/Arduino_Test/DualDustUnoTest/DualDustUnoTest.ino`, `Handoff.md` | `node --check` 4파일·핀/겹침 0·DRC 0(RX 오배선 역검증 `danger` 확인)·스니펫 일치·`arduino-cli` Uno 컴파일(9,114B/402B) 통과 | GitHub `main` 반영 완료 · 실물 동시 계측 완료 |
| 2026-12-30 | Antigravity | 팀 저장소 `part/air-clean`에 `origin/main`(`5f61a67`, v5.1) merge(`94f236a`), `파트/공기청정/README.md`·`작업기록.md`에 개인 3D CAD 스튜디오 링크 추가(`6fcd25a`)·push 및 `part/air-clean` → `main` PR #37 생성 | `파트/공기청정/README.md`, `파트/공기청정/작업기록.md`, `Handoff.md` | `make_all.py --check`·`repo_check.py pins design files`·`guard.py`·PR #37 Actions(`52668129463`, `52668129593`) 전체 통과 | PR #37 merge 완료 (`c8746c2`) |
| 2026-12-30 | Perplexity Computer | CAD `내 모델 (전체)`·`청정 구역`의 SDP810을 청정 구역 밖으로 옮기고 단일 기밀 측정구(M-5E 벌크헤드·보강판·EPDM 와셔·M-5HL-6), 속 빈 PVC 튜브, 외부 고정 블록, 외부 전선 추가. SDP810 포트 치수를 데이터시트 v1.1에 맞춤(두 작업판만). 저장 작업판은 백업 후 이전 | `개인폴더/cleanroom_cad_studio/js/geometry.js`, `js/templates.js`, `js/cutsheet.js`, `js/app.js`, `index.html`, `Handoff.md` | `node --check`·수정 전후 비교(다른 부품 변경 0)·Chrome 화면·관통 구멍·엄격 간섭 검사(의도한 접촉만)·저장 데이터 이전·회로 동일 확인 완료 | 사용자 요청으로 GitHub `main` 반영 · 기존 전용 구멍·브래킷은 원래 없음 · 뒷벽·왼벽 공용 그로밋은 다른 센서용으로 유지 · 회로·펌웨어 미변경 |
