/* 클린룸 하드웨어 CAD 스튜디오 — 통합 UI 컨트롤러 (3D 도면 / 회로 배선 / 핀맵·BOM) */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio;
  var CP = CRStudio.CircuitParts;
  var $ = function (id) { return document.getElementById(id); };
  var round = CRStudio.round;

  var state = {
    ws: '3d',          // '3d' | 'circuit' | 'bom'
    unit: 'cm',        // 'cm' | 'mm' | 'm'
    theme: 'light',    // default Tinkercad light theme
    drawerOpen: false, // default collapsed!
    catView: 'grid',   // 'grid' | 'list'
    catFilter: '',
    catKey: 'all',
    outFilter: '',
    lastMeasure: null,
    pipePts: [],
    pipeLen: 0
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
  function escapeHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function setStatus(msg) { $('status-msg').textContent = msg; }

  /* ===== Initialize 3D Editor & 2D Circuit Editor ===== */
  var editor = new CRStudio.Editor($('viewport'), $('labels'), {
    onSelect: function (item) {
      if (state.ws !== '3d') return;
      renderInspector(item);
      updateOutlinerSelection(item ? item.id : null);
      updateStatusDim(item);
    },
    onChange: function () {
      renderOutliner();
      syncUndoRedo();
      if (state.ws === 'bom') renderBOMPage();
    },
    onCursorMove: function (pt) {
      $('sb-cursor').textContent = toUnit(pt.x) + ', ' + toUnit(pt.y) + ', ' + toUnit(pt.z) + ' ' + state.unit;
    },
    onModeChange: function (mode) {
      document.querySelectorAll('#mode-group button').forEach(function (b) {
        b.classList.toggle('active', b.dataset.mode === mode);
      });
      $('drawer-wall-cfg').hidden = (mode !== 'wall_draw');
      $('dq-wall').classList.toggle('active', mode === 'wall_draw');
      $('dq-snap').classList.toggle('active', mode === 'surface_snap');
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
    onStatus: setStatus
  });
  global.__crEditor = editor;

  var circuit = new CRStudio.CircuitEditor($('circuit-viewport'), {
    onSelect: function (node, wire) {
      renderCircuitSelPill(node, wire);
      if (wire) {
        $('sel-wire-color').value = wire.color || '#e03131';
        $('sel-wire-style').value = wire.style || 'curved';
      }
    },
    onChange: function () {
      syncUndoRedo();
      if (state.ws === 'bom') renderBOMPage();
    },
    onStatus: setStatus
  });
  global.__crCircuit = circuit;

  function syncUndoRedo() {
    if (state.ws === 'circuit') {
      $('btn-undo').disabled = !circuit.canUndo();
      $('btn-redo').disabled = !circuit.canRedo();
    } else {
      $('btn-undo').disabled = !editor.canUndo();
      $('btn-redo').disabled = !editor.canRedo();
    }
  }

  /* ===== Workspace Switching (3D 도면 / 회로 배선 / 핀맵·BOM) ===== */
  function setWorkspace(ws) {
    if (state.ws === 'circuit' && ws !== 'circuit') circuit.cancelPendingPin(true);
    state.ws = ws;
    setStatus('준비 완료');
    document.body.classList.remove('ws-3d', 'ws-circuit', 'ws-bom');
    document.body.classList.add('ws-' + ws);

    document.querySelectorAll('.tc-mode-tabs button').forEach(function (b) {
      b.classList.toggle('active', b.dataset.ws === ws);
    });
    $('view-3d').hidden = (ws !== '3d');
    $('view-circuit').hidden = (ws !== 'circuit');
    $('view-bom').hidden = (ws !== 'bom');
    $('subbar-3d').hidden = (ws !== '3d');
    $('subbar-circuit').hidden = (ws !== 'circuit');
    $('drawer-3d-tools').hidden = (ws !== '3d');
    $('drawer-wall-cfg').hidden = (ws !== '3d' || editor.mode !== 'wall_draw');
    $('drawer-title').textContent = (ws === 'circuit') ? '회로 부품 (우리 목록)' : '부품 서랍 (3D)';

    state.catKey = 'all';
    initCategoryDropdown();
    renderCatalog();
    syncUndoRedo();

    if (ws === '3d') {
      setTimeout(function () { editor.resize(); }, 20);
    } else if (ws === 'circuit') {
      setTimeout(function () { circuit.fitView(); }, 20);
    } else if (ws === 'bom') {
      renderBOMPage();
    }
  }

  document.querySelectorAll('.tc-mode-tabs button').forEach(function (b) {
    b.addEventListener('click', function () { setWorkspace(b.dataset.ws); });
  });

  /* ===== Single Right Collapsible Parts Drawer ===== */
  function setDrawerOpen(open) {
    state.drawerOpen = Boolean(open);
    document.body.classList.toggle('drawer-closed', !state.drawerOpen);
    setTimeout(function () { editor.resize(); }, 220);
  }
  $('drawer-tab').addEventListener('click', function () { setDrawerOpen(true); });
  $('drawer-close').addEventListener('click', function () { setDrawerOpen(false); });

  $('dq-wall').addEventListener('click', function () {
    editor.setMode(editor.mode === 'wall_draw' ? 'select' : 'wall_draw');
  });
  $('dq-snap').addEventListener('click', function () {
    editor.setMode(editor.mode === 'surface_snap' ? 'select' : 'surface_snap');
  });
  $('dq-outliner').addEventListener('click', function () {
    toggle3DPopover('popover-outliner', 'btn-outliner');
  });

  function initCategoryDropdown() {
    var sel = $('cat-select');
    sel.innerHTML = '';
    var allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = '전체 카테고리';
    sel.appendChild(allOpt);
    var keys = (state.ws === 'circuit') ? ['control', 'sensor', 'actuator'] : ['structure', 'sensor', 'actuator', 'control'];
    keys.forEach(function (k) {
      var o = document.createElement('option');
      o.value = k;
      o.textContent = CRStudio.CATEGORY_META[k].label;
      sel.appendChild(o);
    });
    sel.value = state.catKey;
  }

  function renderCatalog() {
    var root = $('cat-list');
    root.innerHTML = '';
    var q = state.catFilter.trim().toLowerCase();

    var wrap = document.createElement('div');
    wrap.className = state.catView === 'list' ? 'cat-list-1' : 'cat-grid-3';

    if (state.ws === 'circuit') {
      // ONLY our 22 catalog parts — zero generic Tinkercad toys
      var cList = CP.getList().filter(function (def) {
        if (state.catKey !== 'all' && def.category !== state.catKey) return false;
        if (!q) return true;
        return (def.name + ' ' + def.shortName + ' ' + def.kind + ' ' + def.badge).toLowerCase().indexOf(q) !== -1;
      });
      if (!cList.length) {
        root.innerHTML = '<div class="empty-hint">일치하는 회로 부품이 없습니다.</div>';
        return;
      }
      cList.forEach(function (def) {
        var btn = document.createElement('button');
        btn.className = 'part-card';
        btn.draggable = true;
        btn.title = def.name + ' (' + def.badge + ') — 클릭 또는 드래그';
        btn.innerHTML = CP.getThumbnailSVG(def.kind) +
          '<span class="nm">' + escapeHtml(def.shortName) + '</span>' +
          '<span class="bg">' + escapeHtml(def.badge) + '</span>';
        btn.addEventListener('dragstart', function (ev) {
          ev.dataTransfer.setData('text/cr-kind', def.kind);
        });
        btn.addEventListener('click', function () {
          circuit.addPart(def.kind);
        });
        wrap.appendChild(btn);
      });
      root.appendChild(wrap);
      return;
    }

    // 3D mode catalog (exact CRStudio.CATALOG)
    var list = CRStudio.ALL_CATALOG.filter(function (it) {
      var cat = it.category === 'zone' ? 'structure' : it.category;
      if (state.catKey !== 'all' && cat !== state.catKey) return false;
      if (!q) return true;
      return (it.name + ' ' + it.kind + ' ' + (it.pin || '') + ' ' + (it.memo || '')).toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) {
      root.innerHTML = '<div class="empty-hint">일치하는 3D 부품이 없습니다.</div>';
      return;
    }
    list.forEach(function (tpl) {
      var shortNm = tpl.name.replace(/\s*\(.*?\)/g, '');
      var badge = tpl.pin || (toUnit(tpl.sx) + '×' + toUnit(tpl.sz) + state.unit);
      var btn = document.createElement('button');
      btn.className = 'part-card';
      btn.title = tpl.name + (tpl.memo ? '\n' + tpl.memo : '');
      btn.innerHTML = CP.getThumbnailSVG(tpl.kind, tpl.color) +
        '<span class="nm">' + escapeHtml(shortNm) + '</span>' +
        '<span class="bg">' + escapeHtml(badge) + '</span>';
      btn.addEventListener('click', function () {
        var newItem = CRStudio.createItemFromCatalog(tpl.kind, {
          x: 12,
          y: Math.max(tpl.sy / 2, tpl.category === 'sensor' ? 18 : tpl.sy / 2),
          z: 0
        });
        editor.addItem(newItem);
        editor.setMode('select');
        setStatus('"' + newItem.name + '" 추가 완료 (부착(S)으로 벽면에 붙일 수 있음)');
      });
      wrap.appendChild(btn);
    });
    root.appendChild(wrap);
  }

  $('cat-select').addEventListener('change', function () { state.catKey = $('cat-select').value; renderCatalog(); });
  $('cat-search').addEventListener('input', function () { state.catFilter = $('cat-search').value; renderCatalog(); });
  $('btn-cat-view').addEventListener('click', function () {
    state.catView = state.catView === 'grid' ? 'list' : 'grid';
    $('btn-cat-view').textContent = state.catView === 'grid' ? '▦' : '☰';
    renderCatalog();
  });

  /* ===== Wall Draw Config ===== */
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
      editor.setWallDrawConfig({ material: m.id, thickness: m.thickness || 0.5, color: m.color, opacity: m.opacity });
    });
  }
  initWallMaterialSelect();

  document.querySelectorAll('#wall-elev-chips button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#wall-elev-chips button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      editor.setWallDrawConfig({ elevation: Number(b.dataset.elev) || 0 });
    });
  });
  $('wall-height').addEventListener('change', function () {
    editor.setWallDrawConfig({ height: Math.max(1, Number($('wall-height').value) || 20) });
  });

  /* ===== Outliner Popover ===== */
  function renderOutliner() {
    var root = $('outliner-list');
    root.innerHTML = '';
    var q = state.outFilter.trim().toLowerCase();
    var all = editor.getItems();
    var selId = editor.selectedId;

    ['structure', 'sensor', 'actuator', 'control', 'zone'].forEach(function (catKey) {
      var groupItems = all.filter(function (it) {
        if ((it.category || 'structure') !== catKey) return false;
        if (!q) return true;
        return (it.name + ' ' + (it.pin || '') + ' ' + (it.part || '') + ' ' + it.kind).toLowerCase().indexOf(q) !== -1;
      });
      if (!groupItems.length) return;

      var wrap = document.createElement('div');
      wrap.className = 'out-group';
      var head = document.createElement('div');
      head.className = 'out-ghead';
      var meta = CRStudio.CATEGORY_META[catKey];
      var allVis = groupItems.some(function (it) { return it.visible !== false; });
      head.innerHTML = '<span><span class="cat-swatch" style="background:' + meta.color + '"></span>' + meta.label + ' <small style="color:var(--muted)">(' + groupItems.length + ')</small></span>';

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
        lockBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          editor.updateItem(it.id, { locked: !it.locked }, { rebuild: false, recordHistory: false });
        });
        li.appendChild(lockBtn);

        var eyeBtn = document.createElement('button');
        eyeBtn.className = 'icon-btn' + (it.visible === false ? ' off' : '');
        eyeBtn.textContent = it.visible === false ? '🚫' : '👁';
        eyeBtn.addEventListener('click', function (ev) {
          ev.stopPropagation();
          editor.updateItem(it.id, { visible: it.visible === false }, { rebuild: false, recordHistory: false });
        });
        li.appendChild(eyeBtn);

        li.addEventListener('click', function () { editor.select(it.id); });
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
  $('out-search').addEventListener('input', function () { state.outFilter = $('out-search').value; renderOutliner(); });

  /* ===== Selection-Only Mini Floating Inspector Popover ===== */
  function numField(label, value, step, onCommit) {
    var d = document.createElement('div');
    d.className = 'fld';
    var sp = document.createElement('span');
    sp.textContent = label;
    var inp = document.createElement('input');
    inp.type = 'number';
    inp.step = step !== undefined ? step : '0.1';
    inp.value = value;
    inp.addEventListener('change', function () { onCommit(inp.value); });
    d.appendChild(sp);
    d.appendChild(inp);
    return d;
  }

  function renderInspector(item) {
    var pop = $('inspector-popover');
    var body = $('inspector-body');
    if (!item) {
      pop.hidden = true;
      return;
    }
    pop.hidden = false;
    $('insp-title').textContent = item.name || '속성';
    $('insp-unit-lbl').textContent = state.unit;
    body.innerHTML = '';
    var u = state.unit;
    var stepLen = state.unit === 'mm' ? '1' : (state.unit === 'm' ? '0.01' : '0.1');

    // Quick Action Buttons (Lock, Hide, Snap, Focus, Dup, Del)
    var actions = document.createElement('div');
    actions.className = 'action-grid';
    [
      [item.locked ? '잠금해제' : '잠금', function () { editor.updateItem(item.id, { locked: !item.locked }, { rebuild: false }); }],
      [item.visible === false ? '표시' : '숨김', function () { editor.updateItem(item.id, { visible: item.visible === false }, { rebuild: false }); }],
      ['벽면 부착', function () { editor.setMode('surface_snap'); }],
      ['바닥 밀착', function () { editor.dropSelectedToFloor(); }],
      ['복제', function () { editor.duplicateSelected(); }],
      ['삭제', function () { editor.deleteSelected(); }, 'danger']
    ].forEach(function (def) {
      var b = document.createElement('button');
      b.className = 'tc-btn sm' + (def[2] ? ' ' + def[2] : '');
      b.textContent = def[0];
      b.addEventListener('click', def[1]);
      actions.appendChild(b);
    });
    body.appendChild(actions);

    // Name / Category / Pin
    var nameFld = document.createElement('div');
    nameFld.className = 'fld';
    nameFld.innerHTML = '<span>이름</span>';
    var nameInp = document.createElement('input');
    nameInp.type = 'text';
    nameInp.value = item.name || '';
    nameInp.addEventListener('change', function () {
      editor.updateItem(item.id, { name: nameInp.value.trim() || item.name }, { rebuild: false });
    });
    nameFld.appendChild(nameInp);
    body.appendChild(nameFld);

    var catPin = document.createElement('div');
    catPin.className = 'grid2';
    var catFld = document.createElement('div');
    catFld.className = 'fld';
    catFld.innerHTML = '<span>분류</span>';
    var catSel = document.createElement('select');
    Object.keys(CRStudio.CATEGORY_META).forEach(function (k) {
      var o = document.createElement('option');
      o.value = k; o.textContent = CRStudio.CATEGORY_META[k].short;
      if (item.category === k) o.selected = true;
      catSel.appendChild(o);
    });
    catSel.addEventListener('change', function () { editor.updateItem(item.id, { category: catSel.value }, { rebuild: false }); });
    catFld.appendChild(catSel);
    catPin.appendChild(catFld);

    var pinFld = document.createElement('div');
    pinFld.className = 'fld';
    pinFld.innerHTML = '<span>핀/채널</span>';
    var pinInp = document.createElement('input');
    pinInp.type = 'text';
    pinInp.value = item.pin || '';
    pinInp.addEventListener('change', function () { editor.updateItem(item.id, { pin: pinInp.value.trim() }, { rebuild: false }); });
    pinFld.appendChild(pinInp);
    catPin.appendChild(pinFld);
    body.appendChild(catPin);

    // Transform
    if (item.kind !== 'pipe_path') {
      var tTitle = document.createElement('div');
      tTitle.className = 'sec-title';
      tTitle.textContent = '위치 · 크기 · 회전 (' + u + ' / °)';
      body.appendChild(tTitle);

      var posGrid = document.createElement('div');
      posGrid.className = 'grid3';
      posGrid.appendChild(numField('X', toUnit(item.x), stepLen, function (v) { editor.updateItem(item.id, { x: fromUnit(v) }); }));
      posGrid.appendChild(numField('Y', toUnit(item.y), stepLen, function (v) { editor.updateItem(item.id, { y: fromUnit(v) }); }));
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
    var matFld = document.createElement('div');
    matFld.className = 'fld';
    matFld.innerHTML = '<span>재질</span>';
    var matSel = document.createElement('select');
    var noneOpt = document.createElement('option');
    noneOpt.value = ''; noneOpt.textContent = '직접 지정';
    matSel.appendChild(noneOpt);
    Object.keys(CRStudio.MATERIALS).forEach(function (k) {
      var m = CRStudio.MATERIALS[k];
      var o = document.createElement('option');
      o.value = k; o.textContent = m.label;
      if (item.material === k) o.selected = true;
      matSel.appendChild(o);
    });
    matSel.addEventListener('change', function () {
      var m = CRStudio.MATERIALS[matSel.value];
      if (!m) { editor.updateItem(item.id, { material: '' }, { rebuild: true }); return; }
      var patch = { material: m.id, color: m.color, opacity: m.opacity };
      if (CRStudio.isPanelItem(item) && m.thickness > 0) {
        if (item.panelPlane === 'xz') patch.sy = m.thickness; else patch.sz = m.thickness;
      }
      editor.updateItem(item.id, patch, { rebuild: true });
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
    cInp.addEventListener('input', function () { editor.updateItem(item.id, { color: cInp.value }, { rebuild: true, recordHistory: false }); });
    cInp.addEventListener('change', function () { editor.updateItem(item.id, { color: cInp.value }, { rebuild: true, recordHistory: true }); });
    cFld.appendChild(cInp);
    coGrid.appendChild(cFld);

    var oVal = item.opacity !== undefined ? item.opacity : 1;
    var oFld = document.createElement('div');
    oFld.className = 'fld';
    oFld.innerHTML = '<span>투명도 (' + Math.round(oVal * 100) + '%)</span>';
    var oInp = document.createElement('input');
    oInp.type = 'range'; oInp.min = '0.05'; oInp.max = '1'; oInp.step = '0.05'; oInp.value = oVal;
    oInp.addEventListener('input', function () {
      oFld.querySelector('span').textContent = '투명도 (' + Math.round(Number(oInp.value) * 100) + '%)';
      editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: false });
    });
    oInp.addEventListener('change', function () { editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: true }); });
    oFld.appendChild(oInp);
    coGrid.appendChild(oFld);
    body.appendChild(coGrid);

    // Door angle
    if (item.kind === 'hinge_door') {
      var deg = Number(item.openAngle) || 0;
      var dFld = document.createElement('div');
      dFld.className = 'fld';
      dFld.innerHTML = '<span>열림 각도: ' + deg + '°</span>';
      var dRng = document.createElement('input');
      dRng.type = 'range'; dRng.min = '0'; dRng.max = '120'; dRng.step = '1'; dRng.value = deg;
      dRng.addEventListener('input', function () {
        dFld.querySelector('span').textContent = '열림 각도: ' + dRng.value + '°';
        editor.updateItem(item.id, { openAngle: Number(dRng.value) }, { rebuild: true, recordHistory: false });
      });
      dRng.addEventListener('change', function () { editor.updateItem(item.id, { openAngle: Number(dRng.value) }, { rebuild: true, recordHistory: true }); });
      dFld.appendChild(dRng);
      body.appendChild(dFld);
    }

    // Pipe properties
    if (item.kind === 'pipe_path') {
      var len = CRStudio.Geometry.computePipeLength(item.points);
      var info = document.createElement('div');
      info.className = 'badge-info';
      info.style.margin = '4px 0';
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

    // Cutout Editor (wall/floor panels)
    if (CRStudio.isPanelItem(item)) {
      var div = document.createElement('div'); div.className = 'divider'; body.appendChild(div);
      var cTitle = document.createElement('div');
      cTitle.className = 'sec-title';
      cTitle.innerHTML = '<span>타공 편집</span><small>' + ((item.cutouts || []).length) + '개</small>';
      body.appendChild(cTitle);

      var presetWrap = document.createElement('div');
      presetWrap.className = 'chip-row';
      CRStudio.CUTOUT_PRESETS.forEach(function (pr) {
        var pb = document.createElement('button');
        pb.className = 'tc-btn sm';
        pb.textContent = '+ ' + pr.label.split(' ')[0];
        pb.title = pr.label;
        pb.addEventListener('click', function () {
          var list = (item.cutouts || []).slice();
          var nc = { id: CRStudio.nextId('cut'), shape: pr.shape, u: 0, v: 0, label: pr.label.split(' ')[0] };
          if (pr.shape === 'circle') nc.diameter = pr.diameter; else { nc.w = pr.w; nc.h = pr.h; }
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
        hd.innerHTML = '<span>#' + (idx + 1) + ' ' + escapeHtml(cut.label || '타공') + '</span>';
        var del = document.createElement('button');
        del.className = 'icon-btn danger'; del.textContent = '✕';
        del.addEventListener('click', function () {
          var list = (item.cutouts || []).slice(); list.splice(idx, 1);
          editor.updateItem(item.id, { cutouts: list }, { rebuild: true, recordHistory: true });
        });
        hd.appendChild(del); box.appendChild(hd);

        var row = document.createElement('div');
        row.className = cut.shape === 'circle' ? 'grid3' : 'grid2';
        var updateCut = function (patch) {
          var list = (item.cutouts || []).map(function (c, i) { return i === idx ? Object.assign({}, c, patch) : c; });
          editor.updateItem(item.id, { cutouts: list }, { rebuild: true, recordHistory: true });
        };
        row.appendChild(numField('U', toUnit(cut.u || 0), stepLen, function (v) { updateCut({ u: fromUnit(v) }); }));
        row.appendChild(numField('V', toUnit(cut.v || 0), stepLen, function (v) { updateCut({ v: fromUnit(v) }); }));
        if (cut.shape === 'circle') {
          row.appendChild(numField('Ø', toUnit(cut.diameter || 5), stepLen, function (v) { updateCut({ diameter: Math.max(0.3, fromUnit(v)) }); }));
        } else {
          row.appendChild(numField('W', toUnit(cut.w || 8), stepLen, function (v) { updateCut({ w: Math.max(0.3, fromUnit(v)) }); }));
          row.appendChild(numField('H', toUnit(cut.h || 8), stepLen, function (v) { updateCut({ h: Math.max(0.3, fromUnit(v)) }); }));
        }
        box.appendChild(row); body.appendChild(box);
      });
    }

    // Memo
    var memoFld = document.createElement('div');
    memoFld.className = 'fld';
    memoFld.style.marginTop = '6px';
    memoFld.innerHTML = '<span>메모</span>';
    var memoTa = document.createElement('textarea');
    memoTa.value = item.memo || '';
    memoTa.addEventListener('change', function () { editor.updateItem(item.id, { memo: memoTa.value }, { rebuild: false }); });
    memoFld.appendChild(memoTa);
    body.appendChild(memoFld);
  }

  $('close-inspector').addEventListener('click', function () { editor.clearSelection(); });

  function updateStatusDim(item) {
    if (!item) { $('sb-sel-dim').textContent = '-'; return; }
    if (item.kind === 'pipe_path') {
      $('sb-sel-dim').textContent = '배관 Ø' + toUnit(item.diameter || item.sx) + ' · 총 ' + toUnit(CRStudio.Geometry.computePipeLength(item.points)) + state.unit;
    } else {
      $('sb-sel-dim').textContent = toUnit(item.sx) + '×' + toUnit(item.sy) + '×' + toUnit(item.sz) + state.unit;
    }
  }

  /* ===== 3D Popovers (Outliner / Section / Collision) ===== */
  var pop3DIds = [
    ['popover-outliner', 'btn-outliner'],
    ['popover-section', 'btn-section'],
    ['popover-collision', 'btn-collision']
  ];
  function toggle3DPopover(popId, btnId) {
    var target = $(popId);
    var open = target.hidden;
    pop3DIds.forEach(function (pair) {
      $(pair[0]).hidden = true;
      $(pair[1]).classList.remove('active');
    });
    if (open) {
      target.hidden = false;
      $(btnId).classList.add('active');
      if (popId === 'popover-collision') runCollisionUI();
      if (popId === 'popover-outliner') renderOutliner();
    } else if (popId === 'popover-collision') {
      editor.clearCollisionHighlight();
    }
  }
  $('btn-outliner').addEventListener('click', function () { toggle3DPopover('popover-outliner', 'btn-outliner'); });
  $('btn-section').addEventListener('click', function () { toggle3DPopover('popover-section', 'btn-section'); });
  $('btn-collision').addEventListener('click', function () { toggle3DPopover('popover-collision', 'btn-collision'); });
  $('close-outliner').addEventListener('click', function () { $('popover-outliner').hidden = true; $('btn-outliner').classList.remove('active'); });
  $('close-section').addEventListener('click', function () { $('popover-section').hidden = true; $('btn-section').classList.remove('active'); });
  $('close-collision').addEventListener('click', function () { $('popover-collision').hidden = true; $('btn-collision').classList.remove('active'); editor.clearCollisionHighlight(); });

  ['x', 'y', 'z'].forEach(function (ax) {
    var en = $('sec-' + ax + '-en'), rng = $('sec-' + ax + '-rng'), val = $('sec-' + ax + '-val');
    var sync = function () { val.textContent = rng.value + '%'; editor.setSection(ax, en.checked, Number(rng.value)); };
    en.addEventListener('change', sync);
    rng.addEventListener('input', sync);
  });
  $('sec-reset').addEventListener('click', function () {
    ['x', 'y', 'z'].forEach(function (ax) {
      $('sec-' + ax + '-en').checked = false; $('sec-' + ax + '-rng').value = 100; $('sec-' + ax + '-val').textContent = '100%';
      editor.setSection(ax, false, 100);
    });
  });

  function runCollisionUI() {
    var tol = Number($('col-tol').value);
    if (!isFinite(tol) || tol < 0) tol = 0.15;
    var pairs = editor.runCollisionCheck(tol);
    var res = $('col-results');
    if (!pairs.length) { res.innerHTML = '<span style="color:var(--ok);font-weight:700;">✓ 감지된 간섭이 없습니다.</span>'; return; }
    res.innerHTML = '<div style="margin-bottom:4px;color:var(--danger);font-weight:700;">⚠ ' + pairs.length + '건의 간섭 의심 구간</div>';
    pairs.forEach(function (p) {
      var d = document.createElement('div');
      d.className = 'col-pair';
      d.innerHTML = '<strong>' + escapeHtml(p.a.name) + '</strong> ↔ <strong>' + escapeHtml(p.b.name) + '</strong><br><span style="color:var(--muted)">겹침: ' + p.overlapX + '×' + p.overlapY + '×' + p.overlapZ + ' cm</span>';
      d.addEventListener('click', function () { editor.select(p.a.id, true); });
      res.appendChild(d);
    });
  }
  $('col-rerun').addEventListener('click', runCollisionUI);

  function renderFloatingBar(mode) {
    var bar = $('floating-tool-bar');
    if (mode === 'pipe_draw') {
      bar.hidden = false;
      bar.innerHTML = '<span>배관 경유점: <strong>' + state.pipePts.length + '개</strong> (' + toUnit(state.pipeLen) + state.unit + ')</span>' +
        '<button id="fb-pipe-done" class="tc-btn sm primary-soft"' + (state.pipePts.length < 2 ? ' disabled' : '') + '>완료 (Enter)</button>' +
        '<button id="fb-pipe-cancel" class="tc-btn sm">취소</button>';
      $('fb-pipe-done').addEventListener('click', function () { editor.finishPipeDraw(); });
      $('fb-pipe-cancel').addEventListener('click', function () { editor.cancelPipeDraw(); editor.setMode('select'); });
    } else if (mode === 'measure') {
      bar.hidden = false;
      if (state.lastMeasure) {
        var r = state.lastMeasure;
        bar.innerHTML = '<span>직선: <strong>' + toUnit(r.dist) + state.unit + '</strong> (ΔX ' + toUnit(r.dx) + ' · ΔY ' + toUnit(r.dy) + ' · ΔZ ' + toUnit(r.dz) + ')</span><button id="fb-meas-reset" class="tc-btn sm">초기화</button>';
        $('fb-meas-reset').addEventListener('click', function () { editor.resetMeasure(); });
      } else {
        bar.innerHTML = '<span>두 지점을 클릭해 거리를 측정하세요.</span>';
      }
    } else {
      bar.hidden = true;
    }
  }

  /* ===== Common Toolbar Actions ===== */
  $('btn-dup').addEventListener('click', function () {
    if (state.ws === 'circuit') circuit.duplicateSelected(); else editor.duplicateSelected();
  });
  $('btn-del').addEventListener('click', function () {
    if (state.ws === 'circuit') circuit.deleteSelected(); else editor.deleteSelected();
  });
  $('btn-undo').addEventListener('click', function () {
    if (state.ws === 'circuit') circuit.undo(); else editor.undo();
  });
  $('btn-redo').addEventListener('click', function () {
    if (state.ws === 'circuit') circuit.redo(); else editor.redo();
  });
  $('btn-hide-sel').addEventListener('click', function () {
    if (state.ws === '3d') editor.hideSelected();
  });
  $('btn-show-all').addEventListener('click', function () {
    if (state.ws === '3d') editor.showAllUserHidden();
  });
  $('btn-lbl-toggle').addEventListener('click', function () {
    if (state.ws === 'circuit') {
      var shown = circuit.toggleLabels();
      $('btn-lbl-toggle').classList.toggle('active', shown);
    } else {
      var next = editor.labelMode === 'off' ? 'sensors' : (editor.labelMode === 'sensors' ? 'selected' : 'off');
      editor.setLabelMode(next);
      $('sel-label').value = next;
      $('btn-lbl-toggle').classList.toggle('active', next !== 'off');
    }
  });

  // 3D mode & gizmo buttons
  document.querySelectorAll('#mode-group button').forEach(function (b) {
    b.addEventListener('click', function () { editor.setMode(b.dataset.mode); });
  });
  document.querySelectorAll('#gizmo-group button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      editor.setTransformMode(b.dataset.tmode);
    });
  });

  // ViewCube & circular zoom nav
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { editor.setView(b.dataset.view); });
  });
  $('btn-focus').addEventListener('click', function () { editor.setView('focus'); });
  $('btn-zoom-in').addEventListener('click', function () { editor.zoomStep(0.8); });
  $('btn-zoom-out').addEventListener('click', function () { editor.zoomStep(1.25); });
  $('btn-proj').addEventListener('click', function () {
    var next = editor.projection === 'persp' ? 'ortho' : 'persp';
    editor.setProjection(next);
    $('btn-proj').textContent = next === 'ortho' ? '직교' : '원근';
    $('btn-proj').classList.toggle('active', next === 'ortho');
  });

  // Bottom-Right Floating Popovers (Snap, Settings, Export Menu)
  function bindDropdown(btnId, menuId) {
    $(btnId).addEventListener('click', function (ev) {
      ev.stopPropagation();
      var menu = $(menuId);
      var willOpen = menu.hidden;
      ['export-menu', 'popover-snap', 'popover-settings'].forEach(function (id) { $(id).hidden = true; });
      menu.hidden = !willOpen;
    });
  }
  bindDropdown('btn-export-menu', 'export-menu');
  bindDropdown('btn-snap-pop', 'popover-snap');
  bindDropdown('btn-settings', 'popover-settings');
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('.dropdown-wrap')) {
      ['export-menu', 'popover-snap', 'popover-settings'].forEach(function (id) { $(id).hidden = true; });
    }
  });

  // Unit switching (cm / mm / m)
  function setUnit(u) {
    state.unit = u;
    editor.setUnit(u);
    document.querySelectorAll('#top-unit-group button[data-unit]').forEach(function (b) {
      b.classList.toggle('active', b.dataset.unit === u);
    });
    renderCatalog();
    if (editor.getSelectedItem()) renderInspector(editor.getSelectedItem());
    updateStatusDim(editor.getSelectedItem());
    renderFloatingBar(editor.mode);
  }
  document.querySelectorAll('#top-unit-group button[data-unit]').forEach(function (b) {
    b.addEventListener('click', function () { setUnit(b.dataset.unit); });
  });

  $('sel-snap').addEventListener('change', function () { editor.setSnap(Number($('sel-snap').value), undefined); });
  $('sel-rsnap').addEventListener('change', function () { editor.setSnap(undefined, Number($('sel-rsnap').value)); });

  // Settings controls
  $('btn-theme').addEventListener('click', function () {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    editor.setTheme(state.theme);
    $('btn-theme').textContent = state.theme === 'light' ? '다크 모드로' : '라이트 모드로';
  });
  $('btn-zonedim').addEventListener('click', function () {
    var next = !editor.zoneDimVisible;
    editor.setZoneDimVisible(next);
    $('btn-zonedim').textContent = next ? '켜짐' : '꺼짐';
    $('btn-zonedim').classList.toggle('active', next);
  });
  $('btn-airflow').addEventListener('click', function () {
    var next = !editor.airflowVisible;
    editor.setAirflowVisible(next);
    $('btn-airflow').textContent = next ? '켜짐' : '꺼짐';
    $('btn-airflow').classList.toggle('active', next);
  });
  $('sel-label').addEventListener('change', function () { editor.setLabelMode($('sel-label').value); });
  $('btn-help').addEventListener('click', function () { $('modal-help').hidden = false; $('popover-settings').hidden = true; });
  $('close-help').addEventListener('click', function () { $('modal-help').hidden = true; });

  /* ===== Circuit Toolbar Controls ===== */
  (function initWireColors() {
    var sel = $('sel-wire-color');
    CP.WIRE_COLORS.forEach(function (c) {
      var o = document.createElement('option');
      o.value = c.hex; o.textContent = c.label;
      sel.appendChild(o);
    });
    sel.value = circuit.wireColor;
    sel.addEventListener('change', function () { circuit.setWireColor(sel.value); });
  })();
  $('sel-wire-style').addEventListener('change', function () { circuit.setWireStyle($('sel-wire-style').value); });
  $('btn-c-rot').addEventListener('click', function () { circuit.rotateSelected(); });
  $('btn-c-flip').addEventListener('click', function () { circuit.flipSelected(); });
  $('btn-c-fit').addEventListener('click', function () { circuit.fitView(); });
  $('btn-c-zin').addEventListener('click', function () { circuit.zoomStep(1.18); });
  $('btn-c-zout').addEventListener('click', function () { circuit.zoomStep(0.84); });

  function renderCircuitSelPill(node, wire) {
    var pill = $('circuit-sel-pill');
    if (node) {
      pill.hidden = false;
      pill.innerHTML = '<span><strong>' + escapeHtml(node.label) + '</strong> (' + escapeHtml(node.memo || node.kind) + ')</span>' +
        '<button class="tc-btn sm" id="cp-rot">90° 회전</button><button class="tc-btn sm" id="cp-flip">대칭</button><button class="tc-btn sm danger" id="cp-del">삭제</button>';
      $('cp-rot').addEventListener('click', function () { circuit.rotateSelected(); });
      $('cp-flip').addEventListener('click', function () { circuit.flipSelected(); });
      $('cp-del').addEventListener('click', function () { circuit.deleteSelected(); });
    } else if (wire) {
      var a = circuit.getPinWorldPos(wire.from.node, wire.from.pin);
      var b = circuit.getPinWorldPos(wire.to.node, wire.to.pin);
      pill.hidden = false;
      pill.innerHTML = '<span>점퍼선: <strong>' + escapeHtml(a ? a.pin.label : wire.from.pin) + ' → ' + escapeHtml(b ? b.pin.label : wire.to.pin) + '</strong></span>' +
        '<button class="tc-btn sm danger" id="cp-wdel">선 삭제</button>';
      $('cp-wdel').addEventListener('click', function () { circuit.deleteSelected(); });
    } else {
      pill.hidden = true;
    }
  }

  // Wiring Guide Popover
  function renderGuideContent() {
    var wrap = $('guide-content');
    wrap.innerHTML = '';
    $('guide-mode-all').classList.toggle('active', circuit.guideMode === 'all');
    $('guide-mode-step').classList.toggle('active', circuit.guideMode === 'step');

    if (circuit.guideMode === 'step') {
      var s = CP.GUIDE_STEPS[circuit.guideIdx];
      var done = Boolean(circuit.guideDone[s.id]);
      wrap.innerHTML =
        '<div class="guide-step-card active">' +
        '<strong>' + escapeHtml(s.title) + '</strong><br>' +
        '<span>' + escapeHtml(s.desc) + '</span>' +
        '<label><input type="checkbox" id="g-step-chk"' + (done ? ' checked' : '') + '> 연결 완료</label>' +
        '</div>' +
        '<div class="seg-row">' +
        '<button id="g-prev" class="tc-btn sm"' + (circuit.guideIdx === 0 ? ' disabled' : '') + '>← 이전</button>' +
        '<button id="g-next" class="tc-btn sm primary-soft"' + (circuit.guideIdx >= CP.GUIDE_STEPS.length - 1 ? ' disabled' : '') + '>다음 →</button>' +
        '</div>';
      $('g-step-chk').addEventListener('change', function () { circuit.setGuideDone(s.id, $('g-step-chk').checked); });
      $('g-prev').addEventListener('click', function () { circuit.setGuideState(true, 'step', circuit.guideIdx - 1); renderGuideContent(); });
      $('g-next').addEventListener('click', function () { circuit.setGuideState(true, 'step', circuit.guideIdx + 1); renderGuideContent(); });
    } else {
      CP.GUIDE_STEPS.forEach(function (s, idx) {
        var card = document.createElement('div');
        card.className = 'guide-step-card';
        card.innerHTML = '<strong>' + escapeHtml(s.title) + '</strong><br><span>' + escapeHtml(s.desc) + '</span>' +
          '<label><input type="checkbox"' + (circuit.guideDone[s.id] ? ' checked' : '') + '> 완료</label>';
        card.querySelector('input').addEventListener('change', function (ev) { circuit.setGuideDone(s.id, ev.target.checked); });
        card.addEventListener('click', function (ev) {
          if (ev.target.tagName === 'INPUT') return;
          circuit.setGuideState(true, 'step', idx);
          renderGuideContent();
        });
        wrap.appendChild(card);
      });
    }
  }
  $('btn-c-guide').addEventListener('click', function () {
    var pop = $('popover-c-guide');
    var open = pop.hidden;
    pop.hidden = !open;
    $('popover-c-drc').hidden = true;
    $('btn-c-guide').classList.toggle('active', open);
    $('btn-c-drc').classList.remove('active');
    circuit.setGuideState(open, circuit.guideMode, circuit.guideIdx);
    if (open) renderGuideContent();
  });
  $('close-c-guide').addEventListener('click', function () {
    $('popover-c-guide').hidden = true;
    $('btn-c-guide').classList.remove('active');
    circuit.setGuideState(false);
  });
  $('guide-mode-all').addEventListener('click', function () { circuit.setGuideState(true, 'all'); renderGuideContent(); });
  $('guide-mode-step').addEventListener('click', function () { circuit.setGuideState(true, 'step', circuit.guideIdx); renderGuideContent(); });

  // Electrical DRC Check Popover
  function runCircuitDRCUI() {
    var issues = circuit.runElectricalCheck();
    var res = $('c-drc-results');
    if (!issues.length) {
      res.innerHTML = '<span style="color:var(--ok);font-weight:700;">✓ 위험 배선이나 충돌이 없습니다.</span>';
      return;
    }
    res.innerHTML = '';
    issues.forEach(function (iss) {
      var d = document.createElement('div');
      d.className = 'drc-item ' + iss.severity;
      d.innerHTML = '<strong>' + escapeHtml(iss.title) + '</strong><br><span>' + escapeHtml(iss.detail) + '</span>';
      res.appendChild(d);
    });
  }
  $('btn-c-drc').addEventListener('click', function () {
    var pop = $('popover-c-drc');
    var open = pop.hidden;
    pop.hidden = !open;
    $('popover-c-guide').hidden = true;
    $('btn-c-drc').classList.toggle('active', open);
    $('btn-c-guide').classList.remove('active');
    if (open) runCircuitDRCUI(); else circuit.clearIssues();
  });
  $('close-c-drc').addEventListener('click', function () {
    $('popover-c-drc').hidden = true;
    $('btn-c-drc').classList.remove('active');
    circuit.clearIssues();
  });
  $('btn-c-drc-rerun').addEventListener('click', runCircuitDRCUI);

  // Pinmap / Code Modal
  function renderCodeModal() {
    var conns = circuit.getConnectionsForBOM();
    $('ctab-table').innerHTML = '<table class="data-table"><thead><tr><th>#</th><th>출발 부품</th><th>핀</th><th>도착 부품</th><th>핀</th><th>메모</th></tr></thead><tbody>' +
      conns.map(function (c, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(c.fromPart) + '</td><td><code>' + escapeHtml(c.fromPin) + '</code></td>' +
          '<td>' + escapeHtml(c.toPart) + '</td><td><code>' + escapeHtml(c.toPin) + '</code></td><td>' + escapeHtml(c.note) + '</td></tr>';
      }).join('') + '</tbody></table>';
    $('ctab-json').textContent = JSON.stringify(circuit.exportData(), null, 2);
    $('ctab-code').textContent = circuit.generatePinSnippet();
  }
  $('btn-c-code').addEventListener('click', function () { renderCodeModal(); $('modal-code').hidden = false; });
  $('close-code').addEventListener('click', function () { $('modal-code').hidden = true; });
  document.querySelectorAll('[data-ctab]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('[data-ctab]').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      var t = b.dataset.ctab;
      $('ctab-table').hidden = (t !== 'table');
      $('ctab-json').hidden = (t !== 'json');
      $('ctab-code').hidden = (t !== 'code');
    });
  });
  $('btn-copy-code').addEventListener('click', function () {
    var txt = !$('ctab-json').hidden ? $('ctab-json').textContent : $('ctab-code').textContent;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () { setStatus('클립보드에 복사했습니다.'); });
    }
  });

  /* ===== Workspace 3: Pinmap & BOM Page ===== */
  function renderBOMPage() {
    var items = editor.getItems();
    var cutData = CRStudio.Analysis.generateCutSheet(items);
    var bomRows = CRStudio.Analysis.generateBOM(items);
    var wireConns = circuit.getConnectionsForBOM();

    var sumHtml = '<div class="summary-chips">' + cutData.summary.map(function (s) {
      return '<div class="summary-chip"><strong>' + escapeHtml(s.material) + '</strong> · ' + s.count + '장 · 순면적 ' + s.netAreaCm2 + 'cm²</div>';
    }).join('') + '</div>';
    $('btab-cutsheet').innerHTML = sumHtml +
      '<table class="data-table"><thead><tr><th>패널명</th><th>재질</th><th>가로 × 세로</th><th>두께</th><th>타공 내역</th><th>순면적</th></tr></thead><tbody>' +
      cutData.rows.map(function (r) {
        return '<tr><td>' + escapeHtml(r.name) + '</td><td>' + escapeHtml(r.material) + '</td>' +
          '<td>' + r.wCm + '×' + r.hCm + ' cm <small style="color:var(--muted)">(' + r.wMm + '×' + r.hMm + ' mm)</small></td>' +
          '<td>' + r.tMm + 'T</td><td>' + escapeHtml(r.cutoutsText) + '</td><td>' + r.netAreaCm2 + ' cm²</td></tr>';
      }).join('') + '</tbody></table>';

    $('btab-bom').innerHTML =
      '<div class="sec-title" style="font-size:12.5px;color:var(--fg);">3D 배치 부품 BOM (' + bomRows.length + '종)</div>' +
      '<table class="data-table" style="margin-bottom:18px;"><thead><tr><th>분류</th><th>부품명</th><th>수량</th><th>규격/길이</th><th>핀/채널</th><th>비고</th></tr></thead><tbody>' +
      bomRows.map(function (r) {
        return '<tr><td>' + escapeHtml(r.category) + '</td><td>' + escapeHtml(r.name) + '</td><td>' + r.qty + '</td>' +
          '<td>' + escapeHtml(r.spec) + '</td><td>' + escapeHtml(r.pins) + '</td><td>' + escapeHtml(r.memo) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<div class="sec-title" style="font-size:12.5px;color:var(--fg);">회로 배선 연결 핀맵 (' + wireConns.length + '가닥)</div>' +
      '<table class="data-table"><thead><tr><th>#</th><th>출발 부품</th><th>출발 핀</th><th>도착 부품</th><th>도착 핀</th><th>메모</th></tr></thead><tbody>' +
      wireConns.map(function (c, i) {
        return '<tr><td>' + (i + 1) + '</td><td>' + escapeHtml(c.fromPart) + '</td><td><code>' + escapeHtml(c.fromPin) + '</code></td>' +
          '<td>' + escapeHtml(c.toPart) + '</td><td><code>' + escapeHtml(c.toPin) + '</code></td><td>' + escapeHtml(c.note) + '</td></tr>';
      }).join('') + '</tbody></table>';
  }

  document.querySelectorAll('#view-bom [data-btab]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#view-bom [data-btab]').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      var t = b.dataset.btab;
      $('btab-cutsheet').hidden = (t !== 'cutsheet');
      $('btab-bom').hidden = (t !== 'bom');
    });
  });

  function downloadCutCSV() {
    var d = CRStudio.Analysis.generateCutSheet(editor.getItems());
    CRStudio.Analysis.exportCSV(
      'cleanroom_cutsheet.csv',
      ['패널명', '재질', '가로(cm)', '세로(cm)', '가로(mm)', '세로(mm)', '두께(mm)', '타공내역', '순면적(cm2)', '비고'],
      d.rows.map(function (r) { return [r.name, r.material, r.wCm, r.hCm, r.wMm, r.hMm, r.tMm, r.cutoutsText, r.netAreaCm2, r.memo]; })
    );
  }
  function downloadBomCSV() {
    var rows = CRStudio.Analysis.generateBOM(editor.getItems());
    CRStudio.Analysis.exportCSV(
      'cleanroom_bom.csv',
      ['분류', '부품명', '수량', '규격/연장', '핀/채널', '비고'],
      rows.map(function (r) { return [r.category, r.name, r.qty, r.spec, r.pins, r.memo]; })
    );
  }
  function downloadPinmapCSV() {
    var conns = circuit.getConnectionsForBOM();
    CRStudio.Analysis.exportCSV(
      'cleanroom_pinmap.csv',
      ['번호', '출발 부품', '출발 핀', '도착 부품', '도착 핀', '선 색상', '메모'],
      conns.map(function (c, i) { return [i + 1, c.fromPart, c.fromPin, c.toPart, c.toPin, c.color, c.note]; })
    );
  }
  $('btn-csv-cut').addEventListener('click', downloadCutCSV);
  $('btn-csv-bom').addEventListener('click', downloadBomCSV);
  $('btn-csv-pinmap').addEventListener('click', downloadPinmapCSV);
  $('exp-cut-csv').addEventListener('click', function () { downloadCutCSV(); $('export-menu').hidden = true; });
  $('exp-bom-csv').addEventListener('click', function () { downloadBomCSV(); downloadPinmapCSV(); $('export-menu').hidden = true; });

  /* ===== JSON Export / Import (Preserves legacy v3.5/v4.2 compatibility) ===== */
  $('exp-json').addEventListener('click', function () {
    var payload = {
      format: 'cr_studio_v1',
      exportedAt: new Date().toISOString(),
      items: editor.getItems(),
      circuit: circuit.exportData()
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
    $('export-menu').hidden = true;
    setStatus('설계 + 회로 JSON을 저장했습니다.');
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
          if (json.circuit) circuit.importData(json.circuit);
        } else if (Array.isArray(json.objects)) {
          items = CRStudio.Templates.importLegacyV35(json);
        } else if (Array.isArray(json)) {
          items = json;
        }
        if (!items) throw new Error('지원하지 않는 JSON 형식입니다.');
        editor.loadItems(items, false);
        editor.setView('iso');
        editor.saveToLocal();
        setStatus(file.name + ' 불러오기 완료 (' + items.length + '개 항목)');
      } catch (err) {
        alert('불러오기 실패: ' + err.message);
      } finally {
        $('file-import').value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  /* ===== Template Switch ===== */
  $('sel-template').addEventListener('change', function () {
    var id = $('sel-template').value;
    if (!confirm('현재 배치 대신 "' + $('sel-template').selectedOptions[0].textContent + '" 템플릿을 불러올까요?')) return;
    editor.loadItems(CRStudio.Templates.get(id), false);
    editor.setView('iso');
    editor.saveToLocal();
  });

  /* ===== Modal Backdrop Close & Keyboard Shortcuts ===== */
  document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
    bd.addEventListener('click', function (ev) { if (ev.target === bd) bd.hidden = true; });
  });

  window.addEventListener('keydown', function (ev) {
    var tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    var k = ev.key.toLowerCase();

    if ((ev.ctrlKey || ev.metaKey) && k === 'z') {
      ev.preventDefault();
      if (state.ws === 'circuit') circuit.undo(); else editor.undo();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && (k === 'y' || (ev.shiftKey && k === 'z'))) {
      ev.preventDefault();
      if (state.ws === 'circuit') circuit.redo(); else editor.redo();
      return;
    }
    if ((ev.ctrlKey || ev.metaKey) && k === 'd') {
      ev.preventDefault();
      if (state.ws === 'circuit') circuit.duplicateSelected(); else editor.duplicateSelected();
      return;
    }
    if (k === 'escape') {
      if (!$('modal-code').hidden) { $('modal-code').hidden = true; return; }
      if (!$('modal-help').hidden) { $('modal-help').hidden = true; return; }
      if (state.ws === 'circuit') { circuit.cancelPendingPin(); }
      else editor.setMode('select');
    } else if (ev.key === ']') {
      setDrawerOpen(!state.drawerOpen);
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (state.ws === 'circuit') circuit.deleteSelected(); else editor.deleteSelected();
    } else if (state.ws === 'circuit') {
      if (k === 'r') circuit.rotateSelected();
    } else if (state.ws === '3d') {
      if (k === 'enter' && editor.mode === 'pipe_draw') editor.finishPipeDraw();
      else if (k === 'v') editor.setMode('select');
      else if (k === 'b') editor.setMode('wall_draw');
      else if (k === 's') editor.setMode('surface_snap');
      else if (k === 'p') editor.setMode('pipe_draw');
      else if (k === 'm') editor.setMode('measure');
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
      }
    }
  });

  /* ===== Initial Load ===== */
  initCategoryDropdown();
  renderCatalog();
  var saved = editor.loadFromLocal();
  if (saved && saved.length > 0) {
    editor.loadItems(saved, false);
  } else {
    editor.loadItems(CRStudio.Templates.get('v42_exact'), false);
  }
  editor.setView('iso');
  syncUndoRedo();
})(window);
