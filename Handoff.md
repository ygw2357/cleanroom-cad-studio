# Cleanroom_Project — AI 인수인계 노트 (Handoff)

> **⚠️ 사용 규칙 (For All AI Agents):**
> * 작업 시작 전 [`cleanroom_project_ai.md`](./cleanroom_project_ai.md)와 본 문서(`Handoff.md`)를 **반드시 먼저 읽고** 최신 맥락과 주의사항을 파악하십시오.
> * 작업 완료 후 **섹션 1(현재 상태 요약)**과 **섹션 4(다음 할 일)**는 최신 상태로 덮어쓰고, **섹션 5(작업 로그)** 최상단에 1줄 추가하십시오(최신 10건만 유지, 오래된 항목은 요약·정리).
> * Google Drive 동기화 충돌(`Handoff (1).md` 생성) 방지를 위해 여러 AI가 동시에 수정하지 말고 **순차적으로 갱신**하십시오.
> * **`벤처창업동아리/` 팀 공유 폴더는 절대 수정·이동·업로드하지 마십시오.**

---

## 1. 현재 상태 요약 (Latest Snapshot)

* **최종 갱신일:** `2026-12-30`
* **프로젝트:** 반도체 클린룸(FAB) 미니어처 환경 모니터링 및 자동 제어 시스템
* **현재 확인된 작업 축:**
  * **아두이노·센서 테스트:** `개인폴더/Arduino_Test/` (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`), 오프라인 배선 가이드(`개인폴더/pm_g7_wiring_guide.html`)
  * **CAD / 도면:** `개인폴더/cleanroom_cad_studio/` (`빈 작업판` Uno↔P12 Pro 제어, 신규 `12V 팬보드 · 우노 연결` 작업판 + `uno_fan_board_12v` 프리셋/10단계 가이드/Uno 3팬 코드 추가, 팀 설계 v5.1 동기화 `12d5e40`까지 GitHub main 반영), `개인폴더/도면_v4.2_참고/`
    * **청정 구역 240×200×200mm(9.6L) 재설계(GitHub main 반영):** `내 모델 (전체)`과 `청정 구역` 작업판에 적용. 외곽 440×208×540mm(재순환 통로 포함, 뒤쪽 팬 상자·제어함 제외). 기준값은 `js/cleanroom_params.js`의 `BASE`. `동료분 동기화 모델`과 회로·팬 제어는 변경 없음. 풍량·양압·기류는 계산값이며 실측 전
    * **청정 구역 조도 센서 제거(GitHub main 반영):** `내 모델 (전체)`·`청정 구역`에서 BH1750 삭제. 저장된 작업판에서도 1회 자동 삭제(`js/app.js`의 `CLEAN_SENSOR_REMOVAL_VER`). RGB 색상 센서는 원래 없었고 RGB LED와 부품 라이브러리는 유지
    * **차압 센서 외부 설치(GitHub main 반영):** `내 모델 (전체)`·`청정 구역`의 SDP810을 앞 아크릴 바깥으로 이동. 측정구 1곳(왼쪽 안벽에서 50mm, 바닥 위 100mm)에 SMC `M-5E`+`M-5HL-6`을 6T(벽 3T+보강판 3T) M8×0.75 탭(하혈 Ø7.2)으로 체결, PVC 튜브 4×6mm 약 66mm로 High(+) 포트만 연결, Low(−)는 대기 개방. 저장 작업판은 백업 후 1회 이전(`SDP_EXTERNAL_VER`). 기밀성·측정 정확도는 실물 시험 전 미검증
  * **제어 코드 / 저장소:** `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` (`part/air-clean` 최신화 및 `pm-g7`·`fan-pwm` 메가 시험 스케치 push 완료, 커밋 `a995b40`)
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
| `개인폴더/Arduino_Test/` | 아두이노 단위 테스트 스케치 (`UnoBlinkTest`, `RgbLedTest`, `SoundSensorTest`, `PmG7Test`, `P12ProFanTest`) |
| `개인폴더/cleanroom_cad_studio/` | 클린룸 CAD 관련 작업 폴더 |
| `개인폴더/2026_27_CLEANROOM-ENV-CONTROL/` | 환경 제어 프로젝트 코드 / 저장소 폴더 |
| `개인폴더/도면_v4.2_참고/` | v4.2 도면 참고 자료 |
| `개인폴더/AI_창업_아이디어_도출서_작성완료.docx` | 창업 아이디어 도출서 문서 |
| `개인폴더/클린룸_초안.pptx` | 클린룸 기획/발표 초안 |
| `개인폴더/녹음/` | 회의·작업 녹음 기록 |

---

## 4. 다음 할 일 (Next Actions)

- [ ] GitHub Pages에서 CAD 새 배치를 `Ctrl+F5`로 확인
- [ ] 재단 전 실물 측정: 펠티어 키트 관통 치수(현재 6.4×5.4cm 임시), HEPA 실제 두께, 팬 나사 구멍, 문 경첩 여유
- [ ] 차압 측정구 시험 가공: 아크릴 자투리(3T+3T)에 Ø7.2 → M8×0.75 탭, `M-5E` 끝면 평탄·와셔 두께, SDP810 포트와 PVC 튜브 끼움, 센서 나사 구멍 깊이 실측 후 본판 가공
- [ ] 차압 측정구 누설 시험(비눗물·압력 유지)과 SDP810 영점·부호 확인, I2C 전선 약 44cm 통신 안정성 확인(권장 20cm 초과)
- [ ] 조립 후 차압(+5~15Pa), 풍량, 바닥 타공 면적(초기 약 30cm²) 실측 및 조정
- [ ] `part/air-clean` (`a995b40`) GitHub Actions(`문서·핀·설계 검사`, `메가·파이 코드 검사`) 통과 확인 및 필요 시 `part/air-clean` → `main` PR 생성
- [ ] Mega 2560 실물 연결 후 `pm-g7`·`fan-pwm` 측정 결과(`data/air-clean/`) 및 `PmG7Test` 단독 테스트 결과 기록
- [ ] ARCTIC P12 Pro + Uno R3 + Sensor Shield V5.0 실물 구동 테스트(외부 12V, 공통 GND, D9 25kHz PWM, D2 TACH RPM 확인)
- [ ] 센서 통합(Mega 2560 / Uno R3 / Raspberry Pi 4) 및 양압·항온·항습 제어 검증 계획 갱신

---

## 5. 작업 로그 (Work Log — 최신순, 최대 10건 유지)

| 날짜 | AI 도구 | 작업 내용 | 변경 파일 | 검증 여부 | 비고 / 남은 이슈 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 2026-12-30 | Perplexity Computer | CAD `내 모델 (전체)`·`청정 구역`의 SDP810을 청정 구역 밖으로 옮기고 단일 기밀 측정구(M-5E 벌크헤드·보강판·EPDM 와셔·M-5HL-6), 속 빈 PVC 튜브, 외부 고정 블록, 외부 전선 추가. SDP810 포트 치수를 데이터시트 v1.1에 맞춤(두 작업판만). 저장 작업판은 백업 후 이전 | `개인폴더/cleanroom_cad_studio/js/geometry.js`, `js/templates.js`, `js/cutsheet.js`, `js/app.js`, `index.html`, `Handoff.md` | `node --check`·수정 전후 비교(다른 부품 변경 0)·Chrome 화면·관통 구멍·엄격 간섭 검사(의도한 접촉만)·저장 데이터 이전·회로 동일 확인 완료 | 사용자 요청으로 GitHub `main` 반영 · 기존 전용 구멍·브래킷은 원래 없음 · 뒷벽·왼벽 공용 그로밋은 다른 센서용으로 유지 · 회로·펌웨어 미변경 |
| 2026-12-30 | Perplexity Computer | CAD `내 모델 (전체)`·`청정 구역`에서 BH1750 조도 센서 제거(`s_bh`, `cw_bh`). 기존 저장 작업판은 다른 편집을 유지한 채 BH1750만 1회 삭제. 전용 브래킷·구멍·배선과 RGB 색상 센서는 원래 없음 | `개인폴더/cleanroom_cad_studio/js/templates.js`, `js/app.js`, `index.html`, `Handoff.md` | `node --check`·수정 전후 데이터 비교(나머지 부품 변경 0)·Chrome 화면, BOM, 새로고침, 저장소 초기화 확인 완료 | 사용자 요청으로 GitHub `main` 반영 · 부품 라이브러리·회로·펌웨어 미변경 · `cleanroom_project_ai.md` 센서 목록의 BH1750은 사용자 결정으로 유지 |
| 2026-12-29 | Perplexity Computer | CAD `내 모델 (전체)`·`청정 구역`을 순수 내부 240×200×200mm 기준으로 재설계하고 치수를 `cleanroom_params.js` 변수로 연동. 치수선·기류·간섭 검사(배관 구간별 비교)·벽 높이 칩 반영, 기존 저장 작업판은 `cr_studio_layout_backup_v1`에 백업 후 교체 | `개인폴더/cleanroom_cad_studio/js/cleanroom_params.js`(신규), `js/templates.js`, `js/editor.js`, `js/app.js`, `js/cutsheet.js`, `index.html`, `README.md`, `Handoff.md` | `node --check`·형상 측정(240×200×200)·Chrome 화면 확인 완료. 남은 간섭 표시 13건은 접촉·관통부와 팬 케이블 그림 | 사용자 요청으로 GitHub `main` 반영 · 유체 성능 미검증 · 이전 기록에 없던 v5.1 동기화 커밋 `12d5e40` 확인 |
| 2026-12-29 | Antigravity | CAD 팬 제어 패널(`정지/하/중/강`·Web Serial), `12V 팬보드 · 우노 연결` 18×58 타공판·3팬 프리셋 및 `Handoff.md`를 GitHub `ygw2357/cleanroom-cad-studio` (`main`)에 커밋·push | `css/style.css`, `index.html`, `js/app.js`, `js/circuit.js`, `js/circuit_parts.js`, `js/templates.js`, `Handoff.md` | `node --check` 4파일 통과 · `ad28dd1` push 완료 | 팀 저장소(`2026_27_CLEANROOM-ENV-CONTROL`)·공유 폴더 미변경 |
| 2026-12-29 | Antigravity | F3 0% 회전 해결용 3팬 통합 스케치 `FanBoard12vUnoTest.ino`(부팅 시 D9·D10 0% LOW, `OFF/LOW/MID/HIGH/DUTY` 3팬 동시 제어 + `F12:`/`F3:` 개별 제어) 신규 작성·`COM6` 업로드 및 CAD 스니펫·RPM1/2/3 표시 동기화 | `개인폴더/Arduino_Test/FanBoard12vUnoTest/FanBoard12vUnoTest.ino`, `개인폴더/cleanroom_cad_studio/js/circuit.js`, `js/app.js`, `index.html`, `Handoff.md` | 컴파일(Uno 5,986B)·`COM6` 업로드·시리얼(`READY`/`STAT`, `DUTY=0,F3=0`)·`node --check` 완료 | 로컬만(미푸시) · 탄 커패시터 교체 후 실기 확인 권장 |
| 2026-12-29 | Antigravity | CAD `12V 팬보드 · 우노 연결`에 18×58 구멍 타공판 상세 부품(`fan_board_12v_perf`, 뒷면 동박 투시·콘덴서·저항·헤더·구멍별 우노 매핑 라벨) 및 사진 동일 선 색상(보라 PWM·청록 TACH·노랑 5V 풀업) 적용 | `개인폴더/cleanroom_cad_studio/js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `index.html`, `Handoff.md` | `node --check`·SVG라벨·21배선·DRC(0건) 통과 | 로컬만(미푸시) · `Ctrl+F5` 확인 |
| 2026-12-29 | Antigravity | CAD에 `12V 팬보드 · 우노 연결` 신규 작업판 및 `uno_fan_board_12v` 프리셋(6부품·21배선·10단계 가이드·Uno 3팬 OC1A/OC1B/INT0/INT1/PCINT20 코드) 추가(로컬만, 미푸시) | `개인폴더/cleanroom_cad_studio/index.html`, `js/templates.js`, `js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `Handoff.md` | `node --check`·핀참조·DRC(0건) 통과 | GitHub 미푸시 · 실물 배선 테스트 대기 |
| 2026-12-29 | Antigravity | `part/air-clean` 최신화(`origin/main` `25bfd4a` 병합) 후 PM-G7·ARCTIC P12 Pro 메가 시험 스케치 2건 및 기록 커밋·push (`a995b40`) | `firmware/air-clean/pm-g7/pm-g7.ino`, `firmware/air-clean/fan-pwm/fan-pwm.ino`, `파트/공기청정/README.md`, `파트/공기청정/작업기록.md`, `Handoff.md` | 로컬 `arduino-cli`(Mega) 통과 | 원본 `Arduino_Test/` 미변경 · Actions 진행 확인 및 PR 대기 |
| 2026-12-29 | Antigravity | CAD `회로 연결`에 `정지/하/중/강` 팬 제어 패널(Web Serial 연동·미세 슬라이더·RPM·로그) 추가(로컬만, GitHub 미푸시) 및 `P12ProFanTest.ino` Arduino Uno(`COM6`) 업로드 | `개인폴더/Arduino_Test/P12ProFanTest/P12ProFanTest.ino`, `개인폴더/cleanroom_cad_studio/index.html`, `css/style.css`, `js/circuit.js`, `js/app.js`, `Handoff.md` | 컴파일·업로드·COM6 시리얼·브라우저 UI 검증 완료 (로컬 서버 `127.0.0.1:8789` 가동) | 사용자 요청으로 GitHub 푸시 보류 |
| 2026-12-29 | Antigravity | CAD `빈 작업판` 12V 어댑터(`psu_12v`)를 실물 2가닥(+/−, 십자 나사 그림 제거)으로 수정하고 `gnd_splitter_3`(PCT-213 3구 / 브레드보드 −줄) 공통 GND 분기 부품 추가 및 4부품·6배선·6단계 가이드 반영 | `개인폴더/cleanroom_cad_studio/js/circuit_parts.js`, `js/circuit.js`, `js/app.js`, `index.html`, `Handoff.md` | 구문·핀·DRC(0건)·브라우저 UI 검증 완료 | `ef72898`로 GitHub 반영 |
