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
    fanLedgeT: 1.0,
    fanLedgeD: 1.5,
    prefilterT: 2.0,
    peltier: { w: 10, h: 9.5, d: 9.4, holeLong: 7.9, holeShort: 7.4 },
    intake: 10,
    airshowerW: 14,
    door: { w: 5, h: 8, z: 0.5, leafW: 4.8, leafH: 7.4 },
    ductW: 14,
    ductD: 4,
    ductTopHoleH: 2.8,
    shower: { inner: 12.2, innerDepth: 2.0, frameT: 0.5, outerDepth: 4.5, maskT: 0.12 },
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
    L.aR = r(L.dR - t);
    L.inX = r(L.aR / 2);
    L.intakeX = r(L.aR - 7);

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

    /* 동료 v6.2 상류 챔버 내부 기준 높이 */
    L.prefilterY = r(L.roofBot - 4.0);
    L.kitDryY = r(L.plateTop + 25.5);
    L.kitHeatY = r(L.plateTop + 9.5);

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
    L.ductLowY = r(L.baseTop + 0.2 + s.ductD / 2);
    L.ductHighY = r(L.roofBot - 0.2 - s.ductTopHoleH / 2);
    L.ductTop = r(L.roofBot + 0.4);

    /* 에어샤워 팬 상자 */
    var sh = s.shower;
    L.showerDepth = r(sh.innerDepth + sh.frameT + sh.outerDepth);
    L.showerY = r(L.floorTop + 6.5);
    L.showerInnerZ = r(L.outB - sh.innerDepth / 2);
    L.showerFrameZ = r(L.outB - sh.innerDepth - sh.frameT / 2);
    L.showerMaskZ = r(L.outB - sh.innerDepth - sh.maskT);
    L.showerOuterZ = r(L.outB - L.showerDepth + sh.outerDepth / 2);
    L.showerFanZ = r(L.outB - L.showerDepth + s.fan.h / 2);

    L.doorY = r(L.floorTop + s.door.h / 2);
    L.leafY = r(L.floorTop + t + 0.05 + s.door.leafH / 2);
    L.senseY = r(L.floorTop + L.H / 2);
    L.trayTop = r(L.deckTop + t);
    L.totalMinX = r(L.ductMinX);

    L.air = computeAir(L, s);
    L.warnings = [];
    if (L.W < s.fan.w * 2) L.warnings.push('청정 구역 가로가 120mm 팬 2개 폭(24cm)보다 작습니다.');
    if (L.D < s.ductW + t * 2) L.warnings.push('청정 구역 깊이가 재순환 통로 폭보다 작습니다.');
    if (L.H < s.door.h + 1) L.warnings.push('청정 구역 높이가 출입문보다 낮습니다.');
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
