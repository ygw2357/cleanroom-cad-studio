/* 클린룸 하드웨어 CAD 스튜디오 — 재단표(Cut-Sheet) · BOM · 간섭 검사 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var A = CRStudio.Analysis = {};

  function round(v, d) { return CRStudio.round(v, d === undefined ? 2 : d); }

  function formatCutoutList(cutouts) {
    if (!Array.isArray(cutouts) || cutouts.length === 0) return '없음';
    return cutouts.map(function (c) {
      if (c.shape === 'circle') {
        return (c.label ? c.label + ' ' : '') + 'Ø' + round(c.diameter, Number(c.diameter) < 1 ? 2 : 1) + 'cm';
      }
      return (c.label ? c.label + ' ' : '') + round(c.w, 1) + '×' + round(c.h, 1) + 'cm';
    }).join(', ');
  }

  function calcCutoutArea(cutouts) {
    if (!Array.isArray(cutouts)) return 0;
    return cutouts.reduce(function (sum, c) {
      if (c.shape === 'circle') {
        var r = (Number(c.diameter) || 0) / 2;
        return sum + Math.PI * r * r;
      }
      return sum + (Number(c.w) || 0) * (Number(c.h) || 0);
    }, 0);
  }

  A.generateCutSheet = function (items) {
    var rows = [];
    var totals = {};

    (items || []).forEach(function (it) {
      if (it.kind === 'zone' || it.kind === 'pipe_path') return;
      var isPanel = CRStudio.isPanelItem(it) || it.kind === 'hinge_door';
      if (!isPanel) return;

      var plane = it.panelPlane || (it.kind === 'floor_panel' || it.kind === 'access_floor' ? 'xz' : 'xy');
      var w = Number(it.sx) || 0;
      var h = plane === 'xz' ? (Number(it.sz) || 0) : (Number(it.sy) || 0);
      var t = plane === 'xz' ? (Number(it.sy) || 0) : (Number(it.sz) || 0);
      var matObj = it.material && CRStudio.MATERIALS[it.material];
      var matLabel = matObj ? matObj.label : ('직접 지정 (' + round(t * 10, 1) + 'T)');

      var grossArea = w * h;
      var cutArea = calcCutoutArea(it.cutouts);
      var netArea = Math.max(0, grossArea - cutArea);

      rows.push({
        id: it.id,
        name: it.name,
        material: matLabel,
        wCm: round(w, 2),
        hCm: round(h, 2),
        tMm: round(t * 10, 1),
        wMm: round(w * 10, 1),
        hMm: round(h * 10, 1),
        cutoutsText: formatCutoutList(it.cutouts),
        grossAreaCm2: round(grossArea, 1),
        netAreaCm2: round(netArea, 1),
        memo: it.memo || ''
      });

      if (!totals[matLabel]) {
        totals[matLabel] = { material: matLabel, count: 0, grossAreaCm2: 0, netAreaCm2: 0 };
      }
      totals[matLabel].count += 1;
      totals[matLabel].grossAreaCm2 += grossArea;
      totals[matLabel].netAreaCm2 += netArea;
    });

    var summary = Object.keys(totals).map(function (k) {
      var s = totals[k];
      return {
        material: s.material,
        count: s.count,
        grossAreaCm2: round(s.grossAreaCm2, 1),
        netAreaCm2: round(s.netAreaCm2, 1)
      };
    });

    return { rows: rows, summary: summary };
  };

  A.generateBOM = function (items) {
    var groups = {};
    (items || []).forEach(function (it) {
      if (it.kind === 'zone' || it.ignoreHit || it.shapeType === 'zone' || CRStudio.isPanelItem(it) || it.kind === 'hinge_door' || it.kind === 'gasket_frame') {
        return;
      }
      var cat = it.category || 'control';
      if (cat === 'wiring') {
        var wi = it.wireInfo || {}, wKey = 'wiring||' + (it.bomGroup || it.name);
        var wg = groups[wKey] = groups[wKey] || { category: CRStudio.CATEGORY_META.wiring.short, name: it.bomGroup || it.name, qty: 0, wires: 0, cm: 0, pins: '-', memo: it.bomNote || '' };
        wg.qty += it.bomQty || 1;
        wg.wires += wi.strands || 0;
        wg.cm += wi.cm || (wi.len || 0) * (wi.strands || 1);
        return;
      }
      var key = it.kind + '||' + (it.kind === 'pipe_path' ? it.id : it.name);
      if (it.kind === 'pipe_path') {
        var len = CRStudio.Geometry.computePipeLength(it.points);
        groups[key] = {
          category: CRStudio.CATEGORY_META[cat] ? CRStudio.CATEGORY_META[cat].short : cat,
          name: it.name,
          qty: 1,
          spec: 'Ø' + round(it.diameter || it.sx, 1) + (it.innerDiameter ? ' (내경 ' + round(it.innerDiameter, 1) + ')' : '') + 'cm · 총 연장 ' + len + 'cm (' + round(len * 10, 0) + 'mm)',
          pins: it.pin || '-',
          memo: it.memo || ''
        };
      } else {
        var specKey = (it.bomSplit ? it.id + '||' : '') + (it.kind === 'v35_prim' || it.ghostOpacity ? (it.kind + '||' + it.name) : it.kind) + '||' + round(it.sx, 1) + 'x' + round(it.sy, 1) + 'x' + round(it.sz, 1);
        if (!groups[specKey]) {
          groups[specKey] = {
            category: CRStudio.CATEGORY_META[cat] ? CRStudio.CATEGORY_META[cat].short : cat,
            name: it.name,
            qty: 0,
            spec: round(it.sx, 1) + '×' + round(it.sy, 1) + '×' + round(it.sz, 1) + 'cm',
            pinsSet: [],
            memo: it.memo || ''
          };
        }
        groups[specKey].qty += 1;
        if (it.pin && groups[specKey].pinsSet.indexOf(it.pin) === -1) {
          groups[specKey].pinsSet.push(it.pin);
        }
      }
    });

    return Object.keys(groups).map(function (k) {
      var g = groups[k];
      return {
        category: g.category,
        name: g.name,
        qty: g.qty,
        spec: g.spec !== undefined ? g.spec : [g.wires ? g.wires + '가닥' : '', g.cm ? '선 길이 합 ' + round(g.cm / 100, 1) + 'm' : ''].filter(Boolean).join(' · ') || '-',
        pins: g.pins !== undefined ? g.pins : (g.pinsSet.length ? g.pinsSet.join(', ') : '-'),
        memo: g.memo
      };
    }).sort(function (a, b) {
      return a.category.localeCompare(b.category, 'ko') || a.name.localeCompare(b.name, 'ko');
    });
  };

  function isMatedPair(a, b) {
    return (Array.isArray(a.matesWith) && a.matesWith.indexOf(b.id) !== -1) ||
           (Array.isArray(b.matesWith) && b.matesWith.indexOf(a.id) !== -1);
  }

  A.checkCollisions = function (items, meshesById, options) {
    options = options || {};
    var tol = options.tolerance !== undefined ? Number(options.tolerance) : 0.15;
    var skipPanelsPair = options.skipPanelToPanel !== false;
    var boxes = [];

    (items || []).forEach(function (it) {
      if (it.visible === false || it.category === 'wiring' || it.kind === 'zone' || it.ignoreHit || it.shapeType === 'zone' || it.kind === 'gasket_frame') return;
      var obj = meshesById.get(it.id);
      if (!obj) return;
      obj.updateMatrixWorld(true);
      if (it.kind === 'pipe_path' && Array.isArray(it.points)) {
        var pr = Math.max(0.05, (Number(it.diameter) || Number(it.sx) || 1) / 2 - tol);
        for (var s = 0; s < it.points.length - 1; s++) {
          var pa = it.points[s], pb = it.points[s + 1];
          boxes.push({
            item: it,
            box: new THREE.Box3().setFromPoints([
              new THREE.Vector3(pa[0], pa[1], pa[2]),
              new THREE.Vector3(pb[0], pb[1], pb[2])
            ]).expandByScalar(pr)
          });
        }
        return;
      }
      var b = new THREE.Box3().setFromObject(obj);
      if (b.isEmpty()) return;
      // Shrink slightly so flush wall-mounted sensors don't false-trigger
      b.min.addScalar(tol);
      b.max.subScalar(tol);
      if (b.min.x >= b.max.x || b.min.y >= b.max.y || b.min.z >= b.max.z) return;
      boxes.push({ item: it, box: b });
    });

    var collisions = [];
    var seenPairs = {};
    for (var i = 0; i < boxes.length; i++) {
      for (var j = i + 1; j < boxes.length; j++) {
        var A1 = boxes[i], B1 = boxes[j];
        if (A1.item === B1.item || isMatedPair(A1.item, B1.item)) continue;
        var pairKey = A1.item.id + '|' + B1.item.id;
        if (seenPairs[pairKey]) continue;
        if (skipPanelsPair && CRStudio.isPanelItem(A1.item) && CRStudio.isPanelItem(B1.item)) {
          continue;
        }
        if (A1.box.intersectsBox(B1.box)) {
          var ox = Math.min(A1.box.max.x, B1.box.max.x) - Math.max(A1.box.min.x, B1.box.min.x);
          var oy = Math.min(A1.box.max.y, B1.box.max.y) - Math.max(A1.box.min.y, B1.box.min.y);
          var oz = Math.min(A1.box.max.z, B1.box.max.z) - Math.max(A1.box.min.z, B1.box.min.z);
          if (ox > 0.05 && oy > 0.05 && oz > 0.05) {
            seenPairs[pairKey] = true;
            collisions.push({
              a: A1.item,
              b: B1.item,
              overlapX: round(ox, 2),
              overlapY: round(oy, 2),
              overlapZ: round(oz, 2)
            });
          }
        }
      }
    }
    return collisions;
  };

  function csvCell(v) {
    var s = String(v === undefined || v === null ? '' : v);
    if (/[",\n\r]/.test(s)) {
      return '"' + s.replace(/"/g, '""') + '"';
    }
    return s;
  }

  A.exportCSV = function (filename, headers, rows) {
    var lines = [headers.map(csvCell).join(',')];
    (rows || []).forEach(function (r) {
      lines.push(r.map(csvCell).join(','));
    });
    var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  };
})(window);
