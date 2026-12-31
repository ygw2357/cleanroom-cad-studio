/* 클린룸 하드웨어 CAD 스튜디오 — 청정 구역 기준 치수와 연동 레이아웃 계산 (단위 cm) */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};

  /* 여기 세 값만 바꾸면 '내 모델 (전체)'와 '청정 구역' 작업판의 벽·팬·필터·센서 좌표가 함께 바뀝니다. */
  var BASE = {
    cleanW: 24,
    cleanD: 20,
    cleanH: 20
  };

  /* 실물 부품 규격과 구조 선택값. 부품 크기는 청정 구역에 맞춰 줄이지 않습니다. */
  var SPEC = {
    wallT: 0.5,
    acrylicT: 0.3,
    perfT: 0.5,
    fitGap: 0.1,
    fan: { w: 12, h: 2.5, d: 12, bore: 11.0 },
    hepaT: 1.0,
    hepaStockW: 40,
    hepaStockD: 30,
    hepaLip: 1.0,
    gasketT: 0.25,
    returnH: 7.0,
    distMinH: 5.0,
    upperH: 37.0,
    fanKitGap: 2.0,
    kitTopGap: 0.9,
    mixH: 5.5,
    prefilterT: 2.0,
    peltier: { w: 10, h: 8, d: 10, openW: 7.9, openH: 7.4 },
    humidifier: { w: 13.5, h: 12, d: 18 },
    humidFanH: 2.0,
    intake: 12,
    airshowerW: 14,
    doorW: 10,
    doorH: 14,
    doorLap: 0.3,
    ductW: 14,
    ductD: 4,
    shower: { nozzleGap: 1.0, filterT: 1.0, fanGap: 1.5, inner: 12.2 },
    controlBox: { w: 20, h: 11, d: 12 },
    assumedFlow: 30,
    targetDp: 12
  };

  function r(v) { return Math.round(v * 1000) / 1000; }

  function computeAir(L, spec) {
    var q = spec.assumedFlow / 3600;
    var jet = Math.sqrt(2 * spec.targetDp / 1.2);
    var openCm2 = q / (0.62 * jet) * 1e4;
    return {
      flow: spec.assumedFlow,
      targetDp: spec.targetDp,
      cleanVel: r(q / (L.W * L.D / 1e4)),
      hepaVel: r(q / (L.hepaOpenW * L.hepaOpenD / 1e4)),
      ductVel: r(q / (spec.ductW * spec.ductD / 1e4)),
      returnVel: r(q / (L.D * spec.returnH / 1e4)),
      floorOpenCm2: Math.round(openCm2),
      floorHoles4mm: Math.round(openCm2 / (Math.PI * 0.04))
    };
  }

  function derive(baseOverride, specOverride) {
    var b = Object.assign({}, BASE, baseOverride || {});
    var s = Object.assign({}, SPEC, specOverride || {});
    var t = s.wallT;
    var L = { W: b.cleanW, D: b.cleanD, H: b.cleanH, t: t, ta: s.acrylicT, spec: s };

    L.volumeL = r(L.W * L.D * L.H / 1000);

    /* X: 청정 구역 왼쪽 안면 = 0 */
    L.partX = r(L.W + t / 2);
    L.dL = r(L.W + t);
    L.dR = r(L.dL + s.airshowerW);
    L.dX = r((L.dL + L.dR) / 2);
    L.outL = r(-t);
    L.outR = r(L.dR + t);
    L.outW = r(L.outR - L.outL);
    L.outX = r((L.outL + L.outR) / 2);
    L.inX = r(L.dR / 2);

    /* Z: 깊이 중심 = 0 */
    L.zF = r(L.D / 2);
    L.zB = r(-L.D / 2);
    L.outF = r(L.zF + s.acrylicT);
    L.outB = r(L.zB - t);
    L.outD = r(L.outF - L.outB);
    L.frontZ = r(L.zF + s.acrylicT / 2);
    L.backZ = r(L.zB - t / 2);
    L.shellD = r(L.D + t);
    L.shellZ = r(-t / 2);

    /* Y: 아래에서 위로 쌓기 */
    L.baseTop = t;
    L.floorBot = r(L.baseTop + s.returnH);
    L.floorTop = r(L.floorBot + s.perfT);
    L.cleanTop = r(L.floorTop + L.H);
    L.deckTop = r(L.cleanTop + t);
    L.hepaBot = r(L.deckTop + s.gasketT);
    L.hepaTop = r(L.hepaBot + s.hepaT);
    L.hepaPackTop = r(L.hepaTop + s.gasketT);
    L.distH = r(Math.max(s.distMinH, (L.D - s.fan.d) / 2 * 1.25));
    L.plateBot = r(L.hepaPackTop + L.distH);
    L.plateTop = r(L.plateBot + t);
    L.fanTop = r(L.plateTop + s.fan.h);
    L.roofBot = r(L.plateTop + s.upperH);
    L.roofTop = r(L.roofBot + t);
    L.outH = L.roofTop;

    /* 동료 v5.3 상류 챔버 내부 기준 높이 */
    L.prefilterY = r(L.roofBot - 4.0);
    L.dividerBot = r(L.prefilterY - s.prefilterT / 2);
    L.dividerTop = r(L.prefilterY + s.prefilterT / 2);
    L.kitDryY = r(L.plateTop + 24.5);
    L.kitHeatY = r(L.plateTop + 9.5);
    L.humidFloorY = r(L.plateTop + 12.0);
    L.humidY = r(L.humidFloorY + 7.5);
    L.dehumTrayY = r(L.plateTop + 19.0);

    /* 앞판 이음선은 모두 판 옆면 위에 놓습니다. */
    L.seamFloor = r(L.floorBot - 0.1);
    L.seamDeck = r(L.cleanTop + t / 2);
    L.seamPlate = r(L.plateBot + t / 2);

    /* 팬 · 필터 */
    L.fanX1 = r(L.W / 2 - s.fan.w / 2);
    L.fanX2 = r(L.W / 2 + s.fan.w / 2);
    L.fanY = r(L.plateTop + s.fan.h / 2);
    L.hepaW = r(L.W - s.fitGap * 2);
    L.hepaD = r(L.D - s.fitGap * 2);
    L.hepaOpenW = r(L.W - s.hepaLip * 2);
    L.hepaOpenD = r(L.D - s.hepaLip * 2);

    /* 재순환 통로 (왼벽 바깥 납작 상자) */
    L.ductZ = r(L.zB + t + s.ductW / 2);
    L.ductX = r(L.outL - s.ductD / 2);
    L.ductOutX = r(L.outL - s.ductD - t / 2);
    L.ductMinX = r(L.outL - s.ductD - t);
    L.ductLowY = r(L.baseTop + 2.5);
    L.ductHighY = r(L.roofBot - 1.7);

    /* 에어샤워 팬 상자 */
    var sh = s.shower;
    L.showerDepth = r(sh.nozzleGap + sh.filterT + sh.fanGap + s.fan.h);
    L.showerY = r(L.floorTop + t + sh.inner / 2);
    L.showerFilterZ = r(L.outB - sh.nozzleGap - sh.filterT / 2);
    L.showerFanZ = r(L.outB - L.showerDepth + s.fan.h / 2);
    L.showerBoxZ = r(L.outB - L.showerDepth / 2);

    L.doorY = r(L.floorTop + s.doorH / 2);
    L.senseY = r(L.floorTop + L.H / 2);
    L.trayTop = r(L.deckTop + t);
    L.totalMinX = r(L.ductMinX);

    L.air = computeAir(L, s);
    L.warnings = [];
    if (L.W < s.fan.w * 2) L.warnings.push('청정 구역 가로가 120mm 팬 2개 폭(24cm)보다 작습니다.');
    if (L.D < s.ductW + t * 2) L.warnings.push('청정 구역 깊이가 재순환 통로 폭보다 작습니다.');
    if (L.H < s.doorH + 1) L.warnings.push('청정 구역 높이가 출입문보다 낮습니다.');
    if (Math.min(L.hepaW, L.hepaD) > s.hepaStockD || Math.max(L.hepaW, L.hepaD) > s.hepaStockW) {
      L.warnings.push('HEPA 원판(30×40cm)보다 큰 필터가 필요합니다.');
    }
    return L;
  }

  CRStudio.CleanroomDesign = {
    BASE: BASE,
    SPEC: SPEC,
    derive: derive,
    elevations: function () {
      var L = derive();
      return [0, L.floorTop, L.cleanTop, L.plateTop];
    }
  };
})(window);
