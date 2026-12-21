/* 클린룸 하드웨어 CAD 스튜디오 — UI 바인딩 및 애플리케이션 로직 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio;
  var $ = function (id) { return document.getElementById(id); };
  var round = CRStudio.round;

  var state = {
    unit: 'cm',
    theme: 'dark',
    lastMeasure: null,
    pipePts: [],
    pipeLen: 0,
    catFilter: '',
    outFilter: '',
    activeBTab: 'cutsheet',
    hiddenCats: {}
  };

  function toUnit(cm) {
    if (state.unit === 'mm') return round(cm * 10, 1);
    if (state.unit === 'm') return round(cm / 100, 3);
    return round(cm, 2);
  }
  function fromUnit(v) {
    var n = Number(v);
    if (!isFinite(n)) return 0;
    if (state.unit === 'mm') return round(n / 10, 3);
    if (state.unit === 'm') return round(n * 100, 3);
    return round(n, 3);
  }
  function unitLabel() { return state.unit; }

  // Initialize Editor
  var editor = new CRStudio.Editor($('viewport'), $('labels'), {
    onSelect: function (item) {
      renderInspector(item);
      updateOutlinerSelection(item ? item.id : null);
      updateStatusDim(item);
    },
    onChange: function () {
      renderOutliner();
      $('btn-undo').disabled = !editor.canUndo();
      $('btn-redo').disabled = !editor.canRedo();
    },
    onCursorMove: function (pt) {
      $('sb-cursor').textContent = toUnit(pt.x) + ', ' + toUnit(pt.y) + ', ' + toUnit(pt.z) + ' ' + state.unit;
    },
    onModeChange: function (mode) {
      document.querySelectorAll('#mode-group button').forEach(function (b) {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      renderFloatingBar(mode);
    },
    onMeasure: function (res) {
      state.lastMeasure = res;
      renderFloatingBar(editor.mode);
    },
    onPipeProgress: function (pts, len) {
      state.pipePts = pts;
      state.pipeLen = len;
      renderFloatingBar(editor.mode);
    },
    onStatus: function (msg) {
      $('status-msg').textContent = msg;
    }
  });

  // Expose for debugging
  global.__crEditor = editor;

  /* --- Wall Material Options --- */
  function initWallMaterialSelect() {
    var sel = $('wall-material');
    sel.innerHTML = '';
    ['formax_white_5t', 'formax_dark_5t', 'acrylic_3t', 'acrylic_2t', 'woodrock_5t', 'perforated_3t', 'alu_profile'].forEach(function (key) {
      var m = CRStudio.MATERIALS[key];
      if (!m) return;
      var opt = document.createElement('option');
      opt.value = key;
      opt.textContent = m.label;
      sel.appendChild(opt);
    });
    sel.addEventListener('change', function () {
      var m = CRStudio.MATERIALS[sel.value];
      if (!m) return;
      editor.setWallDrawConfig({
        material: m.id,
        thickness: m.thickness || 0.5,
        color: m.color,
        opacity: m.opacity
      });
    });
  }

  /* --- Catalog Rendering --- */
  function renderCatalog() {
    var list = $('cat-list');
    list.innerHTML = '';
    var q = state.catFilter.trim().toLowerCase();

    ['structure', 'sensor', 'actuator', 'control'].forEach(function (catKey) {
      var items = (CRStudio.CATALOG[catKey] || []).filter(function (it) {
        if (!q) return true;
        return (it.name + ' ' + it.kind + ' ' + (it.pin || '') + ' ' + (it.memo || '')).toLowerCase().indexOf(q) !== -1;
      });
      if (!items.length) return;

      var title = document.createElement('div');
      title.className = 'sec-title';
      title.textContent = CRStudio.CATEGORY_META[catKey].label + ' (' + items.length + ')';
      list.appendChild(title);

      var grid = document.createElement('div');
      grid.className = 'cat-grid';
      items.forEach(function (tpl) {
        var btn = document.createElement('button');
        btn.className = 'cat-card';
        btn.title = tpl.memo || tpl.name;
        btn.innerHTML =
          '<span class="nm"><span class="cat-swatch" style="background:' + (tpl.color || '#868e96') + '"></span>' + escapeHtml(tpl.name) + '</span>' +
          '<span class="sz">' + toUnit(tpl.sx) + '×' + toUnit(tpl.sy) + '×' + toUnit(tpl.sz) + state.unit + (tpl.pin ? ' · ' + escapeHtml(tpl.pin) : '') + '</span>';
        btn.addEventListener('click', function () {
          var newItem = CRStudio.createItemFromCatalog(tpl.kind, {
            x: 20,
            y: Math.max(tpl.sy / 2, tpl.category === 'sensor' ? 18 : tpl.sy / 2),
            z: 0
          });
          editor.addItem(newItem);
          editor.setMode('select');
          $('status-msg').textContent = '"' + newItem.name + '" 추가 완료 (S 키로 벽면에 부착 가능)';
        });
        grid.appendChild(btn);
      });
      list.appendChild(grid);
    });
  }

  /* --- Outliner Rendering --- */
  function renderOutliner() {
    var root = $('outliner-list');
    root.innerHTML = '';
    var q = state.outFilter.trim().toLowerCase();
    var all = editor.getItems();
    var selId = editor.selectedId;

    var order = ['structure', 'sensor', 'actuator', 'control', 'zone'];
    order.forEach(function (catKey) {
      var groupItems = all.filter(function (it) {
        if ((it.category || 'structure') !== catKey) return false;
        if (!q) return true;
        return (it.name + ' ' + (it.pin || '') + ' ' + it.kind).toLowerCase().indexOf(q) !== -1;
      });
      if (!groupItems.length) return;

      var wrap = document.createElement('div');
      wrap.className = 'out-group';

      var head = document.createElement('div');
      head.className = 'out-ghead';
      var meta = CRStudio.CATEGORY_META[catKey];
      var allVis = groupItems.some(function (it) { return it.visible !== false; });
      head.innerHTML =
        '<span><span class="cat-swatch" style="background:' + meta.color + '"></span>' + meta.label + ' <small style="color:var(--muted)">(' + groupItems.length + ')</small></span>';

      var grpEye = document.createElement('button');
      grpEye.className = 'icon-btn' + (allVis ? '' : ' off');
      grpEye.textContent = allVis ? '👁' : '🚫';
      grpEye.title = '그룹 전체 보이기/숨기기';
      grpEye.addEventListener('click', function () {
        var nextVis = !allVis;
        groupItems.forEach(function (it) {
          editor.updateItem(it.id, { visible: nextVis }, { rebuild: false, recordHistory: false });
        });
        renderOutliner();
      });
      head.appendChild(grpEye);
      wrap.appendChild(head);

      var ul = document.createElement('ul');
      ul.className = 'out-list';
      groupItems.forEach(function (it) {
        var li = document.createElement('li');
        li.className = 'out-row' + (it.id === selId ? ' active' : '');
        li.dataset.id = it.id;

        var nm = document.createElement('span');
        nm.className = 'oname';
        nm.textContent = it.name;
        li.appendChild(nm);

        if (it.pin) {
          var pin = document.createElement('span');
          pin.className = 'opin';
          pin.textContent = it.pin;
          li.appendChild(pin);
        }

        var lockBtn = document.createElement('button');
        lockBtn.className = 'icon-btn' + (it.locked ? ' locked' : '');
        lockBtn.textContent = it.locked ? '🔒' : '🔓';
        lockBtn.title = it.locked ? '잠금 해제' : '잠금 (클릭 방지)';
        lockBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          editor.updateItem(it.id, { locked: !it.locked }, { rebuild: false, recordHistory: false });
        });
        li.appendChild(lockBtn);

        var eyeBtn = document.createElement('button');
        eyeBtn.className = 'icon-btn' + (it.visible === false ? ' off' : '');
        eyeBtn.textContent = it.visible === false ? '🚫' : '👁';
        eyeBtn.title = it.visible === false ? '보이기' : '숨기기';
        eyeBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          editor.updateItem(it.id, { visible: it.visible === false }, { rebuild: false, recordHistory: false });
        });
        li.appendChild(eyeBtn);

        li.addEventListener('click', function () {
          editor.select(it.id);
        });
        ul.appendChild(li);
      });
      wrap.appendChild(ul);
      root.appendChild(wrap);
    });
  }

  function updateOutlinerSelection(selId) {
    document.querySelectorAll('#outliner-list .out-row').forEach(function (li) {
      li.classList.toggle('active', li.dataset.id === selId);
    });
  }

  /* --- Inspector Rendering --- */
  function numField(label, value, step, onCommit, extraAttr) {
    var d = document.createElement('div');
    d.className = 'fld';
    var sp = document.createElement('span');
    sp.textContent = label;
    var inp = document.createElement('input');
    inp.type = 'number';
    inp.step = step !== undefined ? step : '0.1';
    inp.value = value;
    if (extraAttr) {
      Object.keys(extraAttr).forEach(function (k) { inp.setAttribute(k, extraAttr[k]); });
    }
    inp.addEventListener('change', function () { onCommit(inp.value); });
    d.appendChild(sp);
    d.appendChild(inp);
    return d;
  }

  function renderInspector(item) {
    var body = $('inspector-body');
    if (!item) {
      body.innerHTML =
        '<div class="empty-hint">' +
        '3D 화면이나 왼쪽 <strong>구조 목록</strong>에서 벽체·센서·부품을 선택하세요.<br><br>' +
        '• <strong>벽체</strong>를 선택하면 <strong>타공(팬홀/덕트/출입문)</strong>을 뚫고 재단 치수를 확인할 수 있습니다.<br>' +
        '• <strong>센서</strong>를 선택하고 <strong>S (벽면 부착)</strong>를 누른 뒤 표면을 클릭하면 밀착 배치됩니다.<br>' +
        '• <strong>B (벽 그리기)</strong>로 새 격벽을 자유롭게 추가할 수 있습니다.' +
        '</div>';
      return;
    }

    body.innerHTML = '';
    var u = unitLabel();
    var stepLen = state.unit === 'mm' ? '1' : (state.unit === 'm' ? '0.01' : '0.1');

    // Quick Action Bar
    var actions = document.createElement('div');
    actions.className = 'action-grid';
    [
      ['바닥 밀착', function () { editor.dropSelectedToFloor(); }],
      ['벽면 부착(S)', function () { editor.setMode('surface_snap'); }],
      ['선택 확대(F)', function () { editor.setView('focus'); }],
      ['복제', function () { editor.duplicateSelected(); }],
      ['좌우 대칭', function () { editor.mirrorSelectedX(); }],
      ['삭제', function () { editor.deleteSelected(); }, 'danger']
    ].forEach(function (def) {
      var b = document.createElement('button');
      b.className = 'sm' + (def[2] ? ' ' + def[2] : '');
      b.textContent = def[0];
      b.addEventListener('click', def[1]);
      actions.appendChild(b);
    });
    body.appendChild(actions);

    // Name / Category / Pin / Lock
    var metaSec = document.createElement('div');
    metaSec.innerHTML = '<div class="sec-title">기본 정보</div>';
    var nameFld = document.createElement('div');
    nameFld.className = 'fld';
    nameFld.innerHTML = '<span>부품 이름</span>';
    var nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.value = item.name || '';
    nameInp.addEventListener('change', function () {
      editor.updateItem(item.id, { name: nameInp.value.trim() || item.name }, { rebuild: false });
    });
    nameFld.appendChild(nameInp);
    metaSec.appendChild(nameFld);

    var catPin = document.createElement('div');
    catPin.className = 'grid2';
    var catFld = document.createElement('div');
    catFld.className = 'fld';
    catFld.innerHTML = '<span>분류</span>';
    var catSel = document.createElement('select');
    Object.keys(CRStudio.CATEGORY_META).forEach(function (k) {
      var o = document.createElement('option');
      o.value = k;
      o.textContent = CRStudio.CATEGORY_META[k].short;
      if (item.category === k) o.selected = true;
      catSel.appendChild(o);
    });
    catSel.addEventListener('change', function () {
      editor.updateItem(item.id, { category: catSel.value }, { rebuild: false });
    });
    catFld.appendChild(catSel);
    catPin.appendChild(catFld);

    var pinFld = document.createElement('div');
    pinFld.className = 'fld';
    pinFld.innerHTML = '<span>핀 / 채널</span>';
    var pinInp = document.createElement('input');
    pinInp.type = 'text';
    pinInp.value = item.pin || '';
    pinInp.placeholder = '예: D17, I2C';
    pinInp.addEventListener('change', function () {
      editor.updateItem(item.id, { pin: pinInp.value.trim() }, { rebuild: false });
    });
    pinFld.appendChild(pinInp);
    catPin.appendChild(pinFld);
    metaSec.appendChild(catPin);
    body.appendChild(metaSec);

    // Transform controls (except pipe_path which uses waypoints)
    if (item.kind !== 'pipe_path') {
      var tTitle = document.createElement('div');
      tTitle.className = 'sec-title';
      tTitle.innerHTML = '위치 · 크기 · 회전 (' + u + ' / °)';
      body.appendChild(tTitle);

      var posGrid = document.createElement('div');
      posGrid.className = 'grid3';
      posGrid.appendChild(numField('X', toUnit(item.x), stepLen, function (v) { editor.updateItem(item.id, { x: fromUnit(v) }); }));
      posGrid.appendChild(numField('Y (높이)', toUnit(item.y), stepLen, function (v) { editor.updateItem(item.id, { y: fromUnit(v) }); }));
      posGrid.appendChild(numField('Z', toUnit(item.z), stepLen, function (v) { editor.updateItem(item.id, { z: fromUnit(v) }); }));
      body.appendChild(posGrid);

      var szGrid = document.createElement('div');
      szGrid.className = 'grid3';
      szGrid.appendChild(numField('가로 W', toUnit(item.sx), stepLen, function (v) { editor.updateItem(item.id, { sx: Math.max(0.15, fromUnit(v)) }, { rebuild: true }); }));
      szGrid.appendChild(numField('높이 H', toUnit(item.sy), stepLen, function (v) { editor.updateItem(item.id, { sy: Math.max(0.1, fromUnit(v)) }, { rebuild: true }); }));
      szGrid.appendChild(numField('깊이 D', toUnit(item.sz), stepLen, function (v) { editor.updateItem(item.id, { sz: Math.max(0.1, fromUnit(v)) }, { rebuild: true }); }));
      body.appendChild(szGrid);

      var rotGrid = document.createElement('div');
      rotGrid.className = 'grid3';
      rotGrid.appendChild(numField('RX °', round(item.rx, 1), '1', function (v) { editor.updateItem(item.id, { rx: Number(v) || 0 }); }));
      rotGrid.appendChild(numField('RY °', round(item.ry, 1), '1', function (v) { editor.updateItem(item.id, { ry: Number(v) || 0 }); }));
      rotGrid.appendChild(numField('RZ °', round(item.rz, 1), '1', function (v) { editor.updateItem(item.id, { rz: Number(v) || 0 }); }));
      body.appendChild(rotGrid);
    }

    // Material / Color / Opacity
    var matTitle = document.createElement('div');
    matTitle.className = 'sec-title';
    matTitle.textContent = '재질 · 색상';
    body.appendChild(matTitle);

    var matFld = document.createElement('div');
    matFld.className = 'fld';
    matFld.innerHTML = '<span>재질 프리셋</span>';
    var matSel = document.createElement('select');
    var noneOpt = document.createElement('option');
    noneOpt.value = '';
    noneOpt.textContent = '기본 / 직접 지정';
    matSel.appendChild(noneOpt);
    Object.keys(CRStudio.MATERIALS).forEach(function (k) {
      var m = CRStudio.MATERIALS[k];
      var o = document.createElement('option');
      o.value = k;
      o.textContent = m.label;
      if (item.material === k) o.selected = true;
      matSel.appendChild(o);
    });
    matSel.addEventListener('change', function () {
      var m = CRStudio.MATERIALS[matSel.value];
      if (!m) {
        editor.updateItem(item.id, { material: '' }, { rebuild: true });
      } else {
        var patch = { material: m.id, color: m.color, opacity: m.opacity };
        if (CRStudio.isPanelItem(item) && m.thickness > 0) {
          if (item.panelPlane === 'xz') patch.sy = m.thickness;
          else patch.sz = m.thickness;
        }
        editor.updateItem(item.id, patch, { rebuild: true });
      }
    });
    matFld.appendChild(matSel);
    body.appendChild(matFld);

    var coGrid = document.createElement('div');
    coGrid.className = 'grid2';
    var cFld = document.createElement('div');
    cFld.className = 'fld';
    cFld.innerHTML = '<span>색상</span>';
    var cInp = document.createElement('input');
    cInp.type = 'color';
    cInp.value = item.color || '#868e96';
    cInp.addEventListener('input', function () {
      editor.updateItem(item.id, { color: cInp.value }, { rebuild: true, recordHistory: false });
    });
    cInp.addEventListener('change', function () {
      editor.updateItem(item.id, { color: cInp.value }, { rebuild: true, recordHistory: true });
    });
    cFld.appendChild(cInp);
    coGrid.appendChild(cFld);

    var oFld = document.createElement('div');
    oFld.className = 'fld';
    var oVal = item.opacity !== undefined ? item.opacity : 1;
    oFld.innerHTML = '<span>불투명도 (' + Math.round(oVal * 100) + '%)</span>';
    var oInp = document.createElement('input');
    oInp.type = 'range';
    oInp.min = '0.05'; oInp.max = '1'; oInp.step = '0.05';
    oInp.value = oVal;
    oInp.addEventListener('input', function () {
      oFld.querySelector('span').textContent = '불투명도 (' + Math.round(Number(oInp.value) * 100) + '%)';
      editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: false });
    });
    oInp.addEventListener('change', function () {
      editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: true });
    });
    oFld.appendChild(oInp);
    coGrid.appendChild(oFld);
    body.appendChild(coGrid);

    // Conditional: Hinged Door Angle
    if (item.kind === 'hinge_door') {
      var dTitle = document.createElement('div');
      dTitle.className = 'sec-title';
      dTitle.textContent = '도어 개폐 각도';
      body.appendChild(dTitle);
      var dFld = document.createElement('div');
      dFld.className = 'fld';
      var deg = Number(item.openAngle) || 0;
      dFld.innerHTML = '<span>열림 각도: ' + deg + '°</span>';
      var dRng = document.createElement('input');
      dRng.type = 'range'; dRng.min = '0'; dRng.max = '120'; dRng.step = '1';
      dRng.value = deg;
      dRng.addEventListener('input', function () {
        dFld.querySelector('span').textContent = '열림 각도: ' + dRng.value + '°';
        editor.updateItem(item.id, { openAngle: Number(dRng.value) }, { rebuild: true, recordHistory: false });
      });
      dRng.addEventListener('change', function () {
        editor.updateItem(item.id, { openAngle: Number(dRng.value) }, { rebuild: true, recordHistory: true });
      });
      dFld.appendChild(dRng);
      body.appendChild(dFld);
    }

    // Conditional: Pipe/Cable info
    if (item.kind === 'pipe_path') {
      var pTitle = document.createElement('div');
      pTitle.className = 'sec-title';
      pTitle.textContent = '배관 / 배선 속성';
      body.appendChild(pTitle);
      var len = CRStudio.Geometry.computePipeLength(item.points);
      var info = document.createElement('div');
      info.className = 'badge-info';
      info.style.marginBottom = '6px';
      info.textContent = '총 연장: ' + toUnit(len) + u + ' · 경유점 ' + (item.points ? item.points.length : 0) + '개';
      body.appendChild(info);

      var diaFld = document.createElement('div');
      diaFld.className = 'fld';
      diaFld.innerHTML = '<span>직경 (Ø ' + toUnit(item.diameter || item.sx) + u + ')</span>';
      var diaInp = document.createElement('input');
      diaInp.type = 'range'; diaInp.min = '0.4'; diaInp.max = '12'; diaInp.step = '0.2';
      diaInp.value = item.diameter || item.sx || 1.2;
      diaInp.addEventListener('input', function () {
        diaFld.querySelector('span').textContent = '직경 (Ø ' + toUnit(Number(diaInp.value)) + u + ')';
        editor.updateItem(item.id, { diameter: Number(diaInp.value), sx: Number(diaInp.value) }, { rebuild: true, recordHistory: false });
      });
      diaInp.addEventListener('change', function () {
        editor.updateItem(item.id, { diameter: Number(diaInp.value), sx: Number(diaInp.value) }, { rebuild: true, recordHistory: true });
      });
      diaFld.appendChild(diaInp);
      body.appendChild(diaFld);
    }

    // Conditional: Panel Cutout Editor
    if (CRStudio.isPanelItem(item)) {
      var div = document.createElement('div');
      div.className = 'divider';
      body.appendChild(div);

      var cTitle = document.createElement('div');
      cTitle.className = 'sec-title';
      cTitle.innerHTML = '<span>타공 편집 (Cutouts)</span><small>' + ((item.cutouts || []).length) + '개</small>';
      body.appendChild(cTitle);

      var presetWrap = document.createElement('div');
      presetWrap.className = 'chip-row';
      CRStudio.CUTOUT_PRESETS.forEach(function (pr) {
        var pb = document.createElement('button');
        pb.className = 'sm';
        pb.textContent = '+ ' + pr.label.split(' ')[0];
        pb.title = pr.label;
        pb.addEventListener('click', function () {
          var list = (item.cutouts || []).slice();
          var nc = {
            id: CRStudio.nextId('cut'),
            shape: pr.shape,
            u: 0, v: 0,
            label: pr.label.split(' ')[0]
          };
          if (pr.shape === 'circle') nc.diameter = pr.diameter;
          else { nc.w = pr.w; nc.h = pr.h; }
          list.push(nc);
          editor.updateItem(item.id, { cutouts: list }, { rebuild: true, recordHistory: true });
        });
        presetWrap.appendChild(pb);
      });
      body.appendChild(presetWrap);

      (item.cutouts || []).forEach(function (cut, idx) {
        var box = document.createElement('div');
        box.className = 'cutout-item';
        var hd = document.createElement('div');
        hd.className = 'cutout-head';
        hd.innerHTML = '<span>#' + (idx + 1) + ' ' + escapeHtml(cut.label || (cut.shape === 'circle' ? '원형 타공' : '사각 타공')) + '</span>';
        var del = document.createElement('button');
        del.className = 'icon-btn danger';
        del.textContent = '✕';
        del.addEventListener('click', function () {
          var list = (item.cutouts || []).slice();
          list.splice(idx, 1);
          editor.updateItem(item.id, { cutouts: list }, { rebuild: true, recordHistory: true });
        });
        hd.appendChild(del);
        box.appendChild(hd);

        var row = document.createElement('div');
        row.className = cut.shape === 'circle' ? 'grid3' : 'grid2';
        var updateCut = function (patch) {
          var list = (item.cutouts || []).map(function (c, i) {
            return i === idx ? Object.assign({}, c, patch) : c;
          });
          editor.updateItem(item.id, { cutouts: list }, { rebuild: true, recordHistory: true });
        };

        row.appendChild(numField('U (가로)', toUnit(cut.u || 0), stepLen, function (v) { updateCut({ u: fromUnit(v) }); }));
        row.appendChild(numField('V (세로)', toUnit(cut.v || 0), stepLen, function (v) { updateCut({ v: fromUnit(v) }); }));
        if (cut.shape === 'circle') {
          row.appendChild(numField('지름 Ø', toUnit(cut.diameter || 5), stepLen, function (v) { updateCut({ diameter: Math.max(0.3, fromUnit(v)) }); }));
        } else {
          row.appendChild(numField('폭 W', toUnit(cut.w || 8), stepLen, function (v) { updateCut({ w: Math.max(0.3, fromUnit(v)) }); }));
          row.appendChild(numField('높이 H', toUnit(cut.h || 8), stepLen, function (v) { updateCut({ h: Math.max(0.3, fromUnit(v)) }); }));
        }
        box.appendChild(row);
        body.appendChild(box);
      });
    }

    // Memo
    var memoTitle = document.createElement('div');
    memoTitle.className = 'sec-title';
    memoTitle.textContent = '메모 / 설계 사양';
    body.appendChild(memoTitle);
    var memoTa = document.createElement('textarea');
    memoTa.value = item.memo || '';
    memoTa.addEventListener('change', function () {
      editor.updateItem(item.id, { memo: memoTa.value }, { rebuild: false });
    });
    body.appendChild(memoTa);
  }

  function updateStatusDim(item) {
    if (!item) { $('sb-sel-dim').textContent = '-'; return; }
    if (item.kind === 'pipe_path') {
      var len = CRStudio.Geometry.computePipeLength(item.points);
      $('sb-sel-dim').textContent = '배관 Ø' + toUnit(item.diameter || item.sx) + ' · 총 ' + toUnit(len) + state.unit;
    } else {
      $('sb-sel-dim').textContent = toUnit(item.sx) + '×' + toUnit(item.sy) + '×' + toUnit(item.sz) + ' ' + state.unit;
    }
  }

  /* --- Floating Tool Bar (Pipe / Measure) --- */
  function renderFloatingBar(mode) {
    var bar = $('floating-tool-bar');
    if (mode === 'pipe_draw') {
      bar.hidden = false;
      bar.innerHTML =
        '<span>배관 경유점: <strong>' + state.pipePts.length + '개</strong> (' + toUnit(state.pipeLen) + state.unit + ')</span>' +
        '<button id="fb-pipe-done" class="primary sm"' + (state.pipePts.length < 2 ? ' disabled' : '') + '>완료 (Enter)</button>' +
        '<button id="fb-pipe-cancel" class="sm">취소</button>';
      $('fb-pipe-done').addEventListener('click', function () { editor.finishPipeDraw(); });
      $('fb-pipe-cancel').addEventListener('click', function () { editor.cancelPipeDraw(); editor.setMode('select'); });
    } else if (mode === 'measure') {
      bar.hidden = false;
      if (state.lastMeasure) {
        var r = state.lastMeasure;
        bar.innerHTML =
          '<span>직선 거리: <strong>' + toUnit(r.dist) + state.unit + '</strong> (ΔX ' + toUnit(r.dx) + ' · ΔY ' + toUnit(r.dy) + ' · ΔZ ' + toUnit(r.dz) + ')</span>' +
          '<button id="fb-meas-reset" class="sm">초기화</button>';
        $('fb-meas-reset').addEventListener('click', function () { editor.resetMeasure(); });
      } else {
        bar.innerHTML = '<span>두 지점을 클릭해 거리를 측정하세요.</span>';
      }
    } else {
      bar.hidden = true;
    }
  }

  /* --- BOM & Cut-Sheet Modal --- */
  function renderBOMModal() {
    var items = editor.getItems();
    var cutData = CRStudio.Analysis.generateCutSheet(items);
    var bomRows = CRStudio.Analysis.generateBOM(items);

    var cutWrap = $('btab-cutsheet');
    var sumHtml = '<div class="summary-chips">' + cutData.summary.map(function (s) {
      return '<div class="summary-chip"><strong>' + escapeHtml(s.material) + '</strong> · ' + s.count + '장 · 순면적 ' + s.netAreaCm2 + 'cm²</div>';
    }).join('') + '</div>';
    var cutRowsHtml = cutData.rows.map(function (r) {
      return '<tr>' +
        '<td>' + escapeHtml(r.name) + '</td>' +
        '<td>' + escapeHtml(r.material) + '</td>' +
        '<td>' + r.wCm + '×' + r.hCm + ' cm<br><small style="color:var(--muted)">' + r.wMm + '×' + r.hMm + ' mm</small></td>' +
        '<td>' + r.tMm + 'T</td>' +
        '<td>' + escapeHtml(r.cutoutsText) + '</td>' +
        '<td>' + r.netAreaCm2 + ' cm²</td>' +
      '</tr>';
    }).join('');
    cutWrap.innerHTML = sumHtml +
      '<table class="data-table"><thead><tr><th>패널명</th><th>재질</th><th>가로 × 세로</th><th>두께</th><th>타공 내역</th><th>순면적</th></tr></thead><tbody>' +
      cutRowsHtml + '</tbody></table>';

    var bomWrap = $('btab-bom');
    var bomHtml = bomRows.map(function (r) {
      return '<tr>' +
        '<td>' + escapeHtml(r.category) + '</td>' +
        '<td>' + escapeHtml(r.name) + '</td>' +
        '<td>' + r.qty + '</td>' +
        '<td>' + escapeHtml(r.spec) + '</td>' +
        '<td>' + escapeHtml(r.pins) + '</td>' +
        '<td>' + escapeHtml(r.memo) + '</td>' +
      '</tr>';
    }).join('');
    bomWrap.innerHTML =
      '<table class="data-table"><thead><tr><th>분류</th><th>부품명</th><th>수량</th><th>규격 / 길이</th><th>핀 / 채널</th><th>비고</th></tr></thead><tbody>' +
      bomHtml + '</tbody></table>';
  }

  /* --- Collision Popover --- */
  function runCollisionUI() {
    var tol = Number($('col-tol').value);
    if (!isFinite(tol) || tol < 0) tol = 0.15;
    var pairs = editor.runCollisionCheck(tol);
    var res = $('col-results');
    if (!pairs.length) {
      res.innerHTML = '<span style="color:var(--ok);font-weight:600;">✓ 감지된 간섭이 없습니다.</span>';
      return;
    }
    res.innerHTML = '<div style="margin-bottom:4px;color:var(--danger);font-weight:700;">⚠ ' + pairs.length + '건의 간섭 의심 구간</div>';
    pairs.forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'col-pair';
      d.innerHTML = '<strong>' + escapeHtml(p.a.name) + '</strong> ↔ <strong>' + escapeHtml(p.b.name) + '</strong><br>' +
        '<span style="color:var(--muted)">겹침: ' + p.overlapX + '×' + p.overlapY + '×' + p.overlapZ + ' cm</span>';
      d.addEventListener('click', function () { editor.select(p.a.id, true); });
      res.appendChild(d);
    });
  }

  function escapeHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  /* --- Wire Up Events --- */
  initWallMaterialSelect();

  // Side panel collapse toggles (left / right / both)
  function syncPanelButtons() {
    var lh = document.body.classList.contains('left-hidden');
    var rh = document.body.classList.contains('right-hidden');
    var tl = $('toggle-left');
    var tr = $('toggle-right');
    var tb = $('btn-toggle-panels');
    if (tl) {
      tl.textContent = lh ? '▶ 목록' : '◀';
      tl.title = lh ? '왼쪽 패널 보이기 ([)' : '왼쪽 패널 숨기기 ([)';
    }
    if (tr) {
      tr.textContent = rh ? '◀ 속성' : '▶';
      tr.title = rh ? '오른쪽 패널 보이기 (])' : '오른쪽 패널 숨기기 (])';
    }
    if (tb) {
      var bothHidden = lh && rh;
      tb.textContent = bothHidden ? '패널 보기' : '패널 숨김';
      tb.classList.toggle('active', bothHidden);
    }
  }
  function toggleLeftPanel() {
    document.body.classList.toggle('left-hidden');
    syncPanelButtons();
  }
  function toggleRightPanel() {
    document.body.classList.toggle('right-hidden');
    syncPanelButtons();
  }
  function toggleBothPanels() {
    var shouldHide = !(document.body.classList.contains('left-hidden') && document.body.classList.contains('right-hidden'));
    document.body.classList.toggle('left-hidden', shouldHide);
    document.body.classList.toggle('right-hidden', shouldHide);
    syncPanelButtons();
  }
  if ($('toggle-left')) $('toggle-left').addEventListener('click', toggleLeftPanel);
  if ($('toggle-right')) $('toggle-right').addEventListener('click', toggleRightPanel);
  if ($('btn-toggle-panels')) $('btn-toggle-panels').addEventListener('click', toggleBothPanels);
  syncPanelButtons();

  // Keep sidebars/popovers dynamically positioned below header (even if it wraps)
  function syncTopbarOffset() {
    var tb = $('topbar');
    if (!tb) return;
    var rect = tb.getBoundingClientRect();
    document.documentElement.style.setProperty('--topbar-bottom', Math.ceil(rect.bottom + 8) + 'px');
  }
  syncTopbarOffset();
  window.addEventListener('resize', syncTopbarOffset);
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(syncTopbarOffset).observe($('topbar'));
  }

  // Left panel tabs
  document.querySelectorAll('.panel-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.panel-tab').forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
      var target = tab.dataset.ltab;
      $('tab-catalog').hidden = (target !== 'catalog');
      $('tab-outliner').hidden = (target !== 'outliner');
    });
  });

  // Wall draw quick config
  document.querySelectorAll('#wall-elev-chips button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#wall-elev-chips button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      editor.setWallDrawConfig({ elevation: Number(b.dataset.elev) || 0 });
    });
  });
  $('wall-height').addEventListener('change', function () {
    editor.setWallDrawConfig({ height: Math.max(1, Number($('wall-height').value) || 30) });
  });

  // Searches
  $('cat-search').addEventListener('input', function () { state.catFilter = $('cat-search').value; renderCatalog(); });
  $('out-search').addEventListener('input', function () { state.outFilter = $('out-search').value; renderOutliner(); });

  // Mode buttons
  document.querySelectorAll('#mode-group button').forEach(function (b) {
    b.addEventListener('click', function () { editor.setMode(b.dataset.mode); });
  });

  // Gizmo mode buttons
  document.querySelectorAll('#gizmo-group button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      editor.setTransformMode(b.dataset.tmode);
    });
  });

  // View presets
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { editor.setView(b.dataset.view); });
  });

  // Projection toggle
  $('btn-proj').addEventListener('click', function () {
    var next = editor.projection === 'persp' ? 'ortho' : 'persp';
    editor.setProjection(next);
    $('btn-proj').textContent = next === 'ortho' ? '직교' : '원근';
    $('btn-proj').classList.toggle('active', next === 'ortho');
  });

  // Label mode & Zone Dimensions toggle
  $('sel-label').addEventListener('change', function () { editor.setLabelMode($('sel-label').value); });
  if ($('btn-zonedim')) {
    $('btn-zonedim').addEventListener('click', function () {
      var next = !editor.zoneDimVisible;
      editor.setZoneDimVisible(next);
      $('btn-zonedim').classList.toggle('active', next);
    });
  }

  // Airflow toggle
  $('btn-airflow').addEventListener('click', function () {
    var next = !editor.airflowVisible;
    editor.setAirflowVisible(next);
    $('btn-airflow').classList.toggle('active', next);
  });

  // Section Cutaway popover
  $('btn-section').addEventListener('click', function () {
    var pop = $('popover-section');
    pop.hidden = !pop.hidden;
    $('btn-section').classList.toggle('active', !pop.hidden);
    if (!pop.hidden) $('popover-collision').hidden = true;
  });
  $('close-section').addEventListener('click', function () {
    $('popover-section').hidden = true;
    $('btn-section').classList.remove('active');
  });
  ['x', 'y', 'z'].forEach(function (ax) {
    var en = $('sec-' + ax + '-en');
    var rng = $('sec-' + ax + '-rng');
    var val = $('sec-' + ax + '-val');
    var sync = function () {
      val.textContent = rng.value + '%';
      editor.setSection(ax, en.checked, Number(rng.value));
    };
    en.addEventListener('change', sync);
    rng.addEventListener('input', sync);
  });
  $('sec-reset').addEventListener('click', function () {
    ['x', 'y', 'z'].forEach(function (ax) {
      $('sec-' + ax + '-en').checked = false;
      $('sec-' + ax + '-rng').value = 100;
      $('sec-' + ax + '-val').textContent = '100%';
      editor.setSection(ax, false, 100);
    });
  });

  // Collision popover
  $('btn-collision').addEventListener('click', function () {
    var pop = $('popover-collision');
    pop.hidden = !pop.hidden;
    $('btn-collision').classList.toggle('active', !pop.hidden);
    if (!pop.hidden) {
      $('popover-section').hidden = true;
      runCollisionUI();
    } else {
      editor.clearCollisionHighlight();
    }
  });
  $('close-collision').addEventListener('click', function () {
    $('popover-collision').hidden = true;
    $('btn-collision').classList.remove('active');
    editor.clearCollisionHighlight();
  });
  $('col-rerun').addEventListener('click', runCollisionUI);

  // Unit toggle (Inspector + Topbar cm / mm / m)
  $('unit-cm').addEventListener('click', function () { setUnit('cm'); });
  $('unit-mm').addEventListener('click', function () { setUnit('mm'); });
  if ($('unit-m')) $('unit-m').addEventListener('click', function () { setUnit('m'); });
  document.querySelectorAll('#top-unit-group button[data-unit]').forEach(function (b) {
    b.addEventListener('click', function () { setUnit(b.dataset.unit); });
  });
  function setUnit(u) {
    state.unit = u;
    editor.setUnit(u);
    $('unit-cm').classList.toggle('active', u === 'cm');
    $('unit-mm').classList.toggle('active', u === 'mm');
    if ($('unit-m')) $('unit-m').classList.toggle('active', u === 'm');
    document.querySelectorAll('#top-unit-group button[data-unit]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.unit === u);
    });
    renderCatalog();
    renderInspector(editor.getSelectedItem());
    updateStatusDim(editor.getSelectedItem());
    renderFloatingBar(editor.mode);
  }

  // Snap controls
  $('sel-snap').addEventListener('change', function () { editor.setSnap(Number($('sel-snap').value), undefined); });
  $('sel-rsnap').addEventListener('change', function () { editor.setSnap(undefined, Number($('sel-rsnap').value)); });
  $('btn-undo').addEventListener('click', function () { editor.undo(); });
  $('btn-redo').addEventListener('click', function () { editor.redo(); });

  // Template switch
  $('sel-template').addEventListener('change', function () {
    var id = $('sel-template').value;
    if (!confirm('현재 배치 대신 "' + $('sel-template').selectedOptions[0].textContent + '" 템플릿을 불러올까요?')) {
      return;
    }
    editor.loadItems(CRStudio.Templates.get(id), false);
    editor.setView('iso');
    editor.saveToLocal();
  });

  // Theme toggle
  $('btn-theme').addEventListener('click', function () {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', state.theme);
    editor.setTheme(state.theme);
  });

  // BOM Modal
  $('btn-bom').addEventListener('click', function () {
    renderBOMModal();
    $('modal-bom').hidden = false;
  });
  $('close-bom').addEventListener('click', function () { $('modal-bom').hidden = true; });
  document.querySelectorAll('[data-btab]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('[data-btab]').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      var t = b.dataset.btab;
      $('btab-cutsheet').hidden = (t !== 'cutsheet');
      $('btab-bom').hidden = (t !== 'bom');
    });
  });
  $('btn-csv-cut').addEventListener('click', function () {
    var d = CRStudio.Analysis.generateCutSheet(editor.getItems());
    CRStudio.Analysis.exportCSV(
      'cleanroom_cutsheet.csv',
      ['패널명', '재질', '가로(cm)', '세로(cm)', '가로(mm)', '세로(mm)', '두께(mm)', '타공내역', '순면적(cm2)', '비고'],
      d.rows.map(function (r) { return [r.name, r.material, r.wCm, r.hCm, r.wMm, r.hMm, r.tMm, r.cutoutsText, r.netAreaCm2, r.memo]; })
    );
  });
  $('btn-csv-bom').addEventListener('click', function () {
    var rows = CRStudio.Analysis.generateBOM(editor.getItems());
    CRStudio.Analysis.exportCSV(
      'cleanroom_bom.csv',
      ['분류', '부품명', '수량', '규격/연장', '핀/채널', '비고'],
      rows.map(function (r) { return [r.category, r.name, r.qty, r.spec, r.pins, r.memo]; })
    );
  });

  // Help Modal
  $('btn-help').addEventListener('click', function () { $('modal-help').hidden = false; });
  $('close-help').addEventListener('click', function () { $('modal-help').hidden = true; });

  // Export / Import JSON (supports legacy v3.5)
  $('btn-export').addEventListener('click', function () {
    var payload = {
      format: 'cr_studio_v1',
      exportedAt: new Date().toISOString(),
      items: editor.getItems()
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'cleanroom_cad_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $('status-msg').textContent = '설계 데이터를 JSON으로 저장했습니다.';
  });

  $('btn-import').addEventListener('click', function () { $('file-import').click(); });
  $('file-import').addEventListener('change', function () {
    var file = $('file-import').files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var json = JSON.parse(reader.result);
        var items = null;
        if (json.format === 'cr_studio_v1' && Array.isArray(json.items)) {
          items = json.items;
        } else if (Array.isArray(json.objects)) {
          items = CRStudio.Templates.importLegacyV35(json);
        } else if (Array.isArray(json)) {
          items = json;
        }
        if (!items) throw new Error('지원하지 않는 JSON 형식입니다.');
        editor.loadItems(items, false);
        editor.setView('iso');
        editor.saveToLocal();
        $('status-msg').textContent = file.name + ' 불러오기 완료 (' + items.length + '개 항목)';
      } catch (err) {
        alert('불러오기 실패: ' + err.message);
      } finally {
        $('file-import').value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  // Backdrop click closes modals
  document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
    bd.addEventListener('click', function (ev) {
      if (ev.target === bd) bd.hidden = true;
    });
  });

  // Keyboard shortcuts
  window.addEventListener('keydown', function (ev) {
    var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    var k = ev.key.toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === 'z') { ev.preventDefault(); editor.undo(); return; }
    if ((ev.ctrlKey || ev.metaKey) && (k === 'y' || (ev.shiftKey && k === 'z'))) { ev.preventDefault(); editor.redo(); return; }
    if ((ev.ctrlKey || ev.metaKey) && k === 'd') { ev.preventDefault(); editor.duplicateSelected(); return; }

    if (k === 'escape') {
      if (!$('modal-bom').hidden) { $('modal-bom').hidden = true; return; }
      if (!$('modal-help').hidden) { $('modal-help').hidden = true; return; }
      editor.setMode('select');
    } else if (k === 'enter' && editor.mode === 'pipe_draw') {
      editor.finishPipeDraw();
    } else if (k === 'v') { editor.setMode('select'); }
    else if (k === 'b') { editor.setMode('wall_draw'); }
    else if (k === 's') { editor.setMode('surface_snap'); }
    else if (k === 'p') { editor.setMode('pipe_draw'); }
    else if (k === 'm') { editor.setMode('measure'); }
    else if (k === 'w') {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'translate'); });
      editor.setTransformMode('translate');
    } else if (k === 'e') {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'rotate'); });
      editor.setTransformMode('rotate');
    } else if (k === 'r') {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'scale'); });
      editor.setTransformMode('scale');
    } else if (k === 'f') {
      editor.setView('focus');
    } else if (ev.key === '[') {
      toggleLeftPanel();
    } else if (ev.key === ']') {
      toggleRightPanel();
    } else if (ev.key === '\\') {
      toggleBothPanels();
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      editor.deleteSelected();
    }
  });

  // Migrate legacy single FFU fan saves -> dual flush 12x12cm FFU fans + matching cutouts
  function migrateDualFFU(items) {
    var hasOld = items.some(function (it) { return it.id === 'fan_ffu'; });
    var hasNew = items.some(function (it) { return it.id === 'fan_ffu_1' || it.id === 'fan_ffu_2'; });
    if (!hasOld || hasNew) return { items: items, migrated: false };
    var next = [];
    items.forEach(function (it) {
      if (it.id === 'fan_ffu') {
        next.push(CRStudio.createItemFromCatalog('fan_120', {
          id: 'fan_ffu_1', name: 'FFU 주 송풍팬 #1 (12×12cm)',
          x: 7, y: it.y, z: it.z, sx: 12, sy: 2.5, sz: 12,
          pin: 'D11 PWM', memo: '12×12cm 정압 팬 #1 (좌) · TACH D18 · 2개 밀착 배치'
        }));
        next.push(CRStudio.createItemFromCatalog('fan_120', {
          id: 'fan_ffu_2', name: 'FFU 주 송풍팬 #2 (12×12cm)',
          x: 19, y: it.y, z: it.z, sx: 12, sy: 2.5, sz: 12,
          pin: 'D12 PWM', memo: '12×12cm 정압 팬 #2 (우) · TACH D19 · 2개 밀착 배치'
        }));
      } else if (it.id === 'w_ffu_deck' && Array.isArray(it.cutouts) && it.cutouts.length === 1 && it.cutouts[0].id === 'c_ffu') {
        var deck = Object.assign({}, it, {
          cutouts: [
            { id: 'c_ffu_1', shape: 'circle', u: -13, v: 0, diameter: 11.5, label: '120mm FFU 팬홀 #1' },
            { id: 'c_ffu_2', shape: 'circle', u: -1,  v: 0, diameter: 11.5, label: '120mm FFU 팬홀 #2' }
          ],
          memo: '상류 챔버 ↔ 분배 공간 FFU 12×12cm 팬 2개 장착판'
        });
        next.push(deck);
      } else {
        next.push(it);
      }
    });
    return { items: next, migrated: true };
  }

  // Initial Load (restore localStorage v3 or default 24x20x20 v3.6 template)
  renderCatalog();
  var saved = editor.loadFromLocal();
  if (saved && saved.length > 0) {
    var mig = migrateDualFFU(saved);
    editor.loadItems(mig.items, false);
    if (mig.migrated) editor.saveToLocal();
  } else {
    editor.loadItems(CRStudio.Templates.get('v36_exact'), false);
  }
  editor.setView('iso');
})(window);
