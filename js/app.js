/* 클린룸 3D 만들기 — 통합 UI 컨트롤러 (Tinkercad 스타일 쉬운 UX + 3D / 회로 / BOM) */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio;
  var CP = CRStudio.CircuitParts;
  var $ = function (id) { return document.getElementById(id); };
  var round = CRStudio.round;

  var state = {
    ws: '3d',
    unit: 'cm',
    theme: 'light',
    drawerOpen: (typeof window !== 'undefined' ? window.innerWidth > 900 : true),
    guideOpen: (typeof window !== 'undefined' ? window.innerWidth > 1000 : false),
    catView: 'grid',
    catFilter: '',
    catKey: 'all',
    outFilter: '',
    hintDismissed: false,
    lastMeasure: null,
    pipePts: [],
    pipeLen: 0,
    dragKind: null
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

  /* ===== Live 3D ViewCube Sync ===== */
  var vcEl = $('viewcube-3d');
  var _vcEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  function syncViewCubeFromCamera(cam) {
    if (!vcEl || !cam) return;
    _vcEuler.setFromQuaternion(cam.quaternion, 'YXZ');
    var rx = -THREE.MathUtils.radToDeg(_vcEuler.x);
    var ry = -THREE.MathUtils.radToDeg(_vcEuler.y);
    // Align CSS cube front face with camera orientation looking toward target
    vcEl.style.transform = 'rotateX(' + round(-rx, 1) + 'deg) rotateY(' + round(ry, 1) + 'deg)';
  }

  /* ===== Contextual Beginner Hint Pill ===== */
  function updateHintBar(mode, item) {
    var bar = $('hint-bar-3d');
    var txt = $('hint-bar-text');
    if (!bar || !txt) return;
    if (state.ws !== '3d' || state.hintDismissed) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    if (mode === 'place') {
      txt.innerHTML = '✨ <strong>파란 판이나 벽 위</strong>를 클릭해 놓으세요 · 취소: <kbd>Esc</kbd> 또는 우클릭';
    } else if (mode === 'workplane_pick') {
      txt.innerHTML = '🟦 위에 쌓고 싶은 물체의 <strong>윗면을 클릭</strong>하세요 · 빈 곳 클릭: 바닥으로 복귀';
    } else if (mode === 'wall_draw') {
      txt.innerHTML = '🧱 <strong>시작점 → 끝점</strong>을 클릭해 벽을 만드세요 · 끝내기: 우클릭 또는 <kbd>Esc</kbd>';
    } else if (mode === 'surface_snap') {
      txt.innerHTML = '🧲 부품을 붙일 <strong>벽 / 바닥 / 천장</strong>을 클릭하세요 · 취소: <kbd>Esc</kbd>';
    } else if (mode === 'measure') {
      txt.innerHTML = '📏 <strong>두 지점</strong>을 차례로 클릭하면 거리를 알려줍니다 · 취소: <kbd>Esc</kbd>';
    } else if (mode === 'pipe_draw') {
      txt.innerHTML = '〰 경로 지점을 클릭하세요 · 완료: <kbd>Enter</kbd> 또는 더블클릭';
    } else if (item && !item.locked && item.kind !== 'pipe_path') {
      txt.innerHTML = '<strong>몸통 끌기</strong>: 이동 · <strong>흰 네모</strong>: 크기/높이 · <strong>검정 ▲</strong>: 들기 · <strong>파란 곡선</strong>: 회전 · <strong>D</strong>: 바닥에 붙이기';
    } else {
      txt.innerHTML = '💡 오른쪽 부품을 끌어다 <strong>파란 판</strong>에 놓으세요 · 빈 곳 끌기: 화면 회전 · 휠: 확대/축소';
    }
  }
  $('hint-bar-close').addEventListener('click', function () {
    state.hintDismissed = true;
    $('hint-bar-3d').hidden = true;
  });

  /* ===== Initialize 3D Editor & 2D Circuit Editor ===== */
  var editor = new CRStudio.Editor($('viewport'), $('labels'), {
    onSelect: function (item) {
      if (state.ws !== '3d') return;
      renderInspector(item);
      updateOutlinerSelection(item ? item.id : null);
      updateStatusDim(item);
      updateHintBar(editor.mode, item);
    },
    onChange: function () {
      renderOutliner();
      syncWireUI();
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
      $('dq-workplane').classList.toggle('active', mode === 'workplane_pick' || Math.abs(editor.workplaneY) > 0.01);
      $('dq-ruler').classList.toggle('active', mode === 'measure');
      $('drawer-wall-cfg').hidden = (mode !== 'wall_draw');
      renderFloatingBar(mode);
      updateHintBar(mode, editor.getSelectedItem());
    },
    onWorkplaneChange: function (y) {
      $('dq-workplane').classList.toggle('active', Math.abs(y) > 0.01);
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
    onCameraUpdate: syncViewCubeFromCamera,
    onSave: function (items) {
      if (typeof wsReady !== 'undefined' && wsReady && wsStore) {
        wsStore.boards[wsStore.activeId] = JSON.parse(JSON.stringify(items || []));
        saveWorkspaceStore();
      }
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
      syncFanControlVisibility();
      if (state.ws === 'bom') renderBOMPage();
      if (typeof wsReady !== 'undefined' && wsReady && wsStore) {
        var exp = circuit.exportData();
        wsStore.circuits = wsStore.circuits || {};
        wsStore.circuits[wsStore.activeId] = {
          presetId: circuit.activePresetId || 'default_starter',
          nodes: exp.nodes,
          wires: exp.wires
        };
        saveWorkspaceStore();
      }
    },
    onStatus: setStatus
  });
  global.__crCircuit = circuit;
  circuit.rightInset = function () {
    return wsStore && wsStore.activeId === WIRED_BOARD_ID && state.drawerOpen ? $('parts-drawer').offsetWidth : 0;
  };

  function syncUndoRedo() {
    if (state.ws === 'circuit') {
      $('btn-undo').disabled = !circuit.canUndo();
      $('btn-redo').disabled = !circuit.canRedo();
    } else {
      $('btn-undo').disabled = !editor.canUndo();
      $('btn-redo').disabled = !editor.canRedo();
    }
  }

  /* ===== Workspace Switching (3D 만들기 / 회로 연결 / 부품표·재단표) ===== */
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
    $('drawer-circuit-head').hidden = (ws !== 'circuit');
    $('drawer-wall-cfg').hidden = (ws !== '3d' || editor.mode !== 'wall_draw');
    $('drawer-tip').textContent = (ws === 'circuit')
      ? '회로 부품을 끌어다 놓거나 클릭해 추가하세요'
      : '부품을 끌어다 파란 판에 놓거나 클릭하세요';

    state.catKey = 'all';
    initCategoryDropdown();
    renderCatalog();
    syncUndoRedo();
    updateHintBar(editor.mode, editor.getSelectedItem());

    if (ws === '3d') {
      setTimeout(function () { editor.resize(); }, 20);
    } else if (ws === 'circuit') {
      syncFanControlVisibility();
      var curBoardId = wsStore && wsStore.activeId;
      if (circuitHasFan() && $('popover-c-fan') && $('popover-c-guide').hidden && $('popover-c-drc').hidden &&
          curBoardId !== 'uno_fan_board' && curBoardId !== 'uno_dust_sensors' && curBoardId !== 'uno_sdp810_pi') {
        $('popover-c-fan').hidden = false;
        $('btn-c-fan').classList.add('active');
      }
      setTimeout(function () { circuit.fitView(); }, 20);
    } else if (ws === 'bom') {
      renderBOMPage();
    }
  }

  document.querySelectorAll('.tc-mode-tabs button').forEach(function (b) {
    b.addEventListener('click', function () { setWorkspace(b.dataset.ws); });
  });

  /* ===== Single Right Collapsible Parts Drawer (Open by Default) ===== */
  function setDrawerOpen(open) {
    state.drawerOpen = Boolean(open);
    document.body.classList.toggle('drawer-closed', !state.drawerOpen);
    $('drawer-toggle-tab').textContent = state.drawerOpen ? '❯' : '❮';
    $('drawer-toggle-tab').title = state.drawerOpen ? '부품 서랍 접기 (])' : '부품 서랍 열기 (])';
    setTimeout(function () { editor.resize(); }, 220);
  }
  $('drawer-toggle-tab').addEventListener('click', function () { setDrawerOpen(!state.drawerOpen); });

  // Apply initial drawer state
  document.body.classList.toggle('drawer-closed', !state.drawerOpen);
  $('drawer-toggle-tab').textContent = state.drawerOpen ? '❯' : '❮';

  /* ===== Collapsible Right-Side 3D CAD Control Guide Panel ===== */
  function setGuideOpen(open) {
    state.guideOpen = Boolean(open);
    document.body.classList.toggle('guide-closed', !state.guideOpen);
    var tab = $('guide-toggle-tab');
    if (tab) {
      tab.innerHTML = state.guideOpen ? '❮' : '<span>❯</span><span class="cg-tab-txt">설명</span>';
      tab.title = state.guideOpen ? '조작 설명 숨기기' : '조작 설명 보이기';
    }
  }
  if ($('guide-toggle-tab')) {
    $('guide-toggle-tab').addEventListener('click', function () { setGuideOpen(!state.guideOpen); });
  }
  if ($('btn-guide-hide')) {
    $('btn-guide-hide').addEventListener('click', function () { setGuideOpen(false); });
  }
  setGuideOpen(state.guideOpen);

  // Top 3 Tinkercad Blue Drawer Icons
  $('dq-workplane').addEventListener('click', function () {
    if (editor.mode === 'workplane_pick') {
      editor.setMode('select');
    } else {
      editor.setMode('workplane_pick');
    }
  });
  $('dq-ruler').addEventListener('click', function () {
    editor.setMode(editor.mode === 'measure' ? 'select' : 'measure');
  });
  $('btn-wall-done').addEventListener('click', function () {
    editor.setMode('select');
  });

  function initCategoryDropdown() {
    var sel = $('cat-select');
    sel.innerHTML = '';
    var allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = (state.ws === 'circuit') ? '전체 회로 부품' : '전체 부품 보기';
    sel.appendChild(allOpt);
    var keys = (state.ws === 'circuit')
      ? ['control', 'sensor', 'actuator']
      : ['basic', 'structure', 'sensor', 'actuator', 'control'];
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
      var cParts = CP.getList();
      if (wsStore && wsStore.activeId === WIRED_BOARD_ID && CP.getV62List) cParts = CP.getV62List().concat(cParts);
      var cList = cParts.filter(function (def) {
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

    // 3D mode catalog (Basic Tinkercad shapes + Cleanroom catalog)
    var list = CRStudio.ALL_CATALOG.filter(function (it) {
      var cat = it.category === 'zone' ? 'structure' : it.category;
      if (state.catKey !== 'all' && cat !== state.catKey) return false;
      if (!q) return true;
      return (it.name + ' ' + it.kind + ' ' + (it.pin || '') + ' ' + (it.memo || '')).toLowerCase().indexOf(q) !== -1;
    });
    if (!list.length) {
      root.innerHTML = '<div class="empty-hint">일치하는 부품이 없습니다.</div>';
      return;
    }
    list.forEach(function (tpl) {
      var shortNm = tpl.name.replace(/\s*\(.*?\)/g, '');
      var badge = tpl.pin || (toUnit(tpl.sx) + '×' + toUnit(tpl.sz) + state.unit);
      var btn = document.createElement('button');
      btn.className = 'part-card';
      btn.draggable = true;
      btn.title = tpl.name + (tpl.memo ? '\n' + tpl.memo : '') + '\n(끌어다 놓기 또는 클릭해서 배치)';
      btn.innerHTML = CP.getThumbnailSVG(tpl.kind, tpl.color) +
        '<span class="nm">' + escapeHtml(shortNm) + '</span>' +
        '<span class="bg">' + escapeHtml(badge) + '</span>';
      btn.addEventListener('dragstart', function (ev) {
        state.dragKind = tpl.kind;
        ev.dataTransfer.setData('text/cr-3d-kind', tpl.kind);
        ev.dataTransfer.effectAllowed = 'copy';
      });
      btn.addEventListener('dragend', function () {
        state.dragKind = null;
        $('viewport').classList.remove('drop-active');
        editor.clearDropPreview();
      });
      btn.addEventListener('click', function () {
        editor.startPlaceMode(tpl.kind);
      });
      wrap.appendChild(btn);
    });
    root.appendChild(wrap);
  }

  // Native Drag-and-Drop onto 3D viewport
  var vpEl = $('viewport');
  vpEl.addEventListener('dragover', function (ev) {
    if (!state.dragKind && ev.dataTransfer.types.indexOf('text/cr-3d-kind') === -1) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'copy';
    vpEl.classList.add('drop-active');
    var kind = state.dragKind || ev.dataTransfer.getData('text/cr-3d-kind');
    if (kind) editor.updateDropPreview(kind, ev.clientX, ev.clientY);
  });
  vpEl.addEventListener('dragleave', function (ev) {
    if (ev.target === vpEl) {
      vpEl.classList.remove('drop-active');
      editor.clearDropPreview();
    }
  });
  vpEl.addEventListener('drop', function (ev) {
    var kind = state.dragKind || ev.dataTransfer.getData('text/cr-3d-kind');
    if (!kind) return;
    ev.preventDefault();
    state.dragKind = null;
    vpEl.classList.remove('drop-active');
    editor.updateDropPreview(kind, ev.clientX, ev.clientY);
    editor.commitDropPreview();
  });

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

    ['basic', 'structure', 'sensor', 'actuator', 'control', 'wiring', 'zone'].forEach(function (catKey) {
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
        if (catKey === 'wiring' && !q) { editor.setWiringVisible(nextVis); return; }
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

  /* ===== Tinkercad-Style Friendly "셰이프" Selection Card ===== */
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

  function sliderDimRow(label, cmVal, onPreview, onCommit) {
    var row = document.createElement('div');
    row.className = 'slider-dim-row';
    var lbl = document.createElement('label');
    lbl.textContent = label;

    var maxCm = Math.max(40, Math.ceil((Number(cmVal) || 10) * 1.8 / 10) * 10);
    var rng = document.createElement('input');
    rng.type = 'range';
    rng.min = '0.2';
    rng.max = String(maxCm);
    rng.step = '0.2';
    rng.value = Math.max(0.2, Number(cmVal) || 1);

    var num = document.createElement('input');
    num.type = 'number';
    num.step = state.unit === 'mm' ? '1' : (state.unit === 'm' ? '0.01' : '0.1');
    num.value = toUnit(cmVal);

    rng.addEventListener('input', function () {
      var v = Number(rng.value);
      num.value = toUnit(v);
      if (onPreview) onPreview(v);
    });
    rng.addEventListener('change', function () {
      onCommit(Number(rng.value));
    });
    num.addEventListener('change', function () {
      var cm = Math.max(0.2, fromUnit(num.value));
      if (cm > Number(rng.max)) rng.max = String(Math.ceil(cm * 1.5));
      rng.value = cm;
      onCommit(cm);
    });

    row.appendChild(lbl);
    row.appendChild(rng);
    row.appendChild(num);
    return row;
  }

  var QUICK_MAT_CHIPS = [
    { key: 'formax_white_5t', label: '흰색', swatch: '#e6ebf2' },
    { key: 'formax_dark_5t',  label: '검정', swatch: '#343b46' },
    { key: 'acrylic_3t',      label: '투명', swatch: '#9fd8ff' },
    { key: 'woodrock_5t',     label: '우드락', swatch: '#dfc996' },
    { key: 'perforated_3t',   label: '타공판', swatch: '#cfd7e0' }
  ];

  function renderWireInfo(item, body) {
    var w = item.wireInfo || {}, acts = document.createElement('div');
    acts.className = 'action-grid wire-acts';
    [
      [item.visible === false ? '보이기' : '이 선 숨기기', function () {
        var show = item.visible === false;
        editor.updateItem(item.id, { visible: show }, { rebuild: false });
        if (!show) editor.clearSelection();
      }],
      ['배선 모두 숨기기', function () { editor.setWiringVisible(false); }]
    ].forEach(function (def) {
      var b = document.createElement('button');
      b.className = 'tc-btn sm';
      b.textContent = def[0];
      b.addEventListener('click', def[1]);
      acts.appendChild(b);
    });
    body.appendChild(acts);

    var tbl = document.createElement('table');
    tbl.className = 'wire-info';
    [
      ['종류', w.type],
      ['출발', w.from],
      ['핀', w.pins],
      ['도착', w.to],
      ['가닥 수', w.strands ? w.strands + '가닥' : ''],
      ['관통구', w.hole],
      ['전선 규격', w.spec],
      ['자를 길이', w.len ? (w.lenText || w.len + 'cm') + (w.team && w.team !== w.len ? ' (동료 표 ' + w.team + 'cm)' : '') : ''],
      ['모형 경로', w.path ? '약 ' + w.path + 'cm' + (w.inner ? ' (제어부 안 ' + w.inner + 'cm 포함)' : '') : ''],
      ['메모', w.note]
    ].forEach(function (row) {
      if (!row[1]) return;
      var tr = tbl.insertRow(), th = document.createElement('th');
      th.textContent = row[0];
      tr.appendChild(th);
      tr.insertCell().textContent = row[1];
    });
    body.appendChild(tbl);
  }

  function renderInspector(item) {
    var pop = $('inspector-popover');
    var body = $('inspector-body');
    if (!item) {
      pop.hidden = true;
      return;
    }
    pop.hidden = false;
    $('insp-title').textContent = item.name || '셰이프';
    $('insp-unit-lbl').textContent = state.unit;
    body.innerHTML = '';
    var u = state.unit;
    var stepLen = state.unit === 'mm' ? '1' : (state.unit === 'm' ? '0.01' : '0.1');

    if (item.category === 'wiring') {
      renderWireInfo(item, body);
      return;
    }

    // Quick Action Buttons (Beginner friendly emojis + clear verbs)
    var actions = document.createElement('div');
    actions.className = 'action-grid';
    [
      ['⬇ 바닥', function () { editor.dropSelectedToFloor(); }],
      ['🧲 벽 부착', function () { editor.setMode('surface_snap'); }],
      [item.locked ? '🔓 풀기' : '🔒 잠금', function () { editor.updateItem(item.id, { locked: !item.locked }, { rebuild: false }); }],
      [item.visible === false ? '👁 보이기' : '숨기기', function () { editor.updateItem(item.id, { visible: item.visible === false }, { rebuild: false }); }],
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

    // Quick Color & Material Swatches (Tinkercad Solid / Transparent feel)
    var mTitle = document.createElement('div');
    mTitle.className = 'sec-title';
    mTitle.textContent = '색상 · 재질';
    body.appendChild(mTitle);

    var swWrap = document.createElement('div');
    swWrap.className = 'mat-swatches';
    QUICK_MAT_CHIPS.forEach(function (chip) {
      var m = CRStudio.MATERIALS[chip.key];
      if (!m) return;
      var cb = document.createElement('button');
      cb.className = 'mat-chip' + (item.material === chip.key ? ' active' : '');
      cb.innerHTML = '<i style="background:' + chip.swatch + '"></i>' + chip.label;
      cb.addEventListener('click', function () {
        var patch = { material: m.id, color: m.color, opacity: m.opacity };
        if (CRStudio.isPanelItem(item) && m.thickness > 0) {
          if (item.panelPlane === 'xz') patch.sy = m.thickness; else patch.sz = m.thickness;
        }
        editor.updateItem(item.id, patch, { rebuild: true });
      });
      swWrap.appendChild(cb);
    });
    body.appendChild(swWrap);

    var coGrid = document.createElement('div');
    coGrid.className = 'grid2';
    var cFld = document.createElement('div');
    cFld.className = 'fld';
    cFld.innerHTML = '<span>직접 색 고르기</span>';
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
    oFld.innerHTML = '<span>투명도 ' + Math.round(oVal * 100) + '%</span>';
    var oInp = document.createElement('input');
    oInp.type = 'range'; oInp.min = '0.05'; oInp.max = '1'; oInp.step = '0.05'; oInp.value = oVal;
    oInp.addEventListener('input', function () {
      oFld.querySelector('span').textContent = '투명도 ' + Math.round(Number(oInp.value) * 100) + '%';
      editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: false });
    });
    oInp.addEventListener('change', function () { editor.updateItem(item.id, { opacity: Number(oInp.value) }, { rebuild: true, recordHistory: true }); });
    oFld.appendChild(oInp);
    coGrid.appendChild(oFld);
    body.appendChild(coGrid);

    // Friendly Size Sliders (가로 / 깊이 / 높이)
    if (item.kind !== 'pipe_path') {
      var sTitle = document.createElement('div');
      sTitle.className = 'sec-title';
      sTitle.innerHTML = '<span>크기 (' + u + ')</span><small>끌거나 숫자 입력</small>';
      body.appendChild(sTitle);

      body.appendChild(sliderDimRow('가로', item.sx,
        function (v) { editor.updateItem(item.id, { sx: v }, { rebuild: true, recordHistory: false }); },
        function (v) { editor.updateItem(item.id, { sx: v }, { rebuild: true, recordHistory: true }); }
      ));
      body.appendChild(sliderDimRow('깊이', item.sz,
        function (v) { editor.updateItem(item.id, { sz: v }, { rebuild: true, recordHistory: false }); },
        function (v) { editor.updateItem(item.id, { sz: v }, { rebuild: true, recordHistory: true }); }
      ));
      body.appendChild(sliderDimRow('높이', item.sy,
        function (v) {
          var prevBottom = item.y - item.sy / 2;
          editor.updateItem(item.id, { sy: v, y: round(prevBottom + v / 2, 2) }, { rebuild: true, recordHistory: false });
        },
        function (v) {
          var prevBottom = item.y - item.sy / 2;
          editor.updateItem(item.id, { sy: v, y: round(prevBottom + v / 2, 2) }, { rebuild: true, recordHistory: true });
        }
      ));

      // Height from workplane + Quick Rotation buttons
      var elevVal = round((item.y - item.sy / 2) - editor.workplaneY, 2);
      var erRow = document.createElement('div');
      erRow.className = 'grid2';
      erRow.style.marginTop = '4px';
      erRow.appendChild(numField('바닥 높이 (' + u + ')', toUnit(elevVal), stepLen, function (v) {
        var bottom = editor.workplaneY + fromUnit(v);
        editor.updateItem(item.id, { y: round(bottom + item.sy / 2, 2) }, { rebuild: false, recordHistory: true });
      }));
      var dropWrap = document.createElement('div');
      dropWrap.className = 'fld';
      dropWrap.innerHTML = '<span>&nbsp;</span>';
      var db = document.createElement('button');
      db.className = 'tc-btn sm primary-soft';
      db.textContent = '바닥에 붙이기';
      db.addEventListener('click', function () { editor.dropSelectedToFloor(); });
      dropWrap.appendChild(db);
      erRow.appendChild(dropWrap);
      body.appendChild(erRow);

      var rTitle = document.createElement('div');
      rTitle.className = 'sec-title';
      rTitle.innerHTML = '<span>회전하기</span><small>현재 ' + round(item.ry, 1) + '°</small>';
      body.appendChild(rTitle);
      var rotBtns = document.createElement('div');
      rotBtns.className = 'grid4';
      [-90, -15, 15, 90].forEach(function (delta) {
        var rb = document.createElement('button');
        rb.className = 'tc-btn sm';
        rb.textContent = (delta < 0 ? '↺ ' : '↻ ') + Math.abs(delta) + '°';
        rb.addEventListener('click', function () {
          var next = round((((Number(item.ry) || 0) + delta + 180) % 360 + 360) % 360 - 180, 1);
          editor.updateItem(item.id, { ry: next }, { rebuild: false, recordHistory: true });
        });
        rotBtns.appendChild(rb);
      });
      body.appendChild(rotBtns);
    }

    // Door open angle
    if (item.kind === 'hinge_door') {
      var deg = Number(item.openAngle) || 0;
      var dFld = document.createElement('div');
      dFld.className = 'fld';
      dFld.style.marginTop = '6px';
      dFld.innerHTML = '<span>문 열림 각도: ' + deg + '°</span>';
      var dRng = document.createElement('input');
      dRng.type = 'range'; dRng.min = '0'; dRng.max = '120'; dRng.step = '1'; dRng.value = deg;
      dRng.addEventListener('input', function () {
        dFld.querySelector('span').textContent = '문 열림 각도: ' + dRng.value + '°';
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
      info.style.margin = '6px 0';
      info.textContent = '총 길이: ' + toUnit(len) + u + ' · 경유점 ' + (item.points ? item.points.length : 0) + '개';
      body.appendChild(info);
      var diaFld = document.createElement('div');
      diaFld.className = 'fld';
      diaFld.innerHTML = '<span>굵기 (Ø ' + toUnit(item.diameter || item.sx) + u + ')</span>';
      var diaInp = document.createElement('input');
      diaInp.type = 'range'; diaInp.min = '0.4'; diaInp.max = '12'; diaInp.step = '0.2';
      diaInp.value = item.diameter || item.sx || 1.2;
      diaInp.addEventListener('input', function () {
        diaFld.querySelector('span').textContent = '굵기 (Ø ' + toUnit(Number(diaInp.value)) + u + ')';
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
      cTitle.innerHTML = '<span>구멍 뚫기 (타공)</span><small>' + ((item.cutouts || []).length) + '개</small>';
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
        hd.innerHTML = '<span>#' + (idx + 1) + ' ' + escapeHtml(cut.label || '구멍') + '</span>';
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
        row.appendChild(numField('가로위치', toUnit(cut.u || 0), stepLen, function (v) { updateCut({ u: fromUnit(v) }); }));
        row.appendChild(numField('세로위치', toUnit(cut.v || 0), stepLen, function (v) { updateCut({ v: fromUnit(v) }); }));
        if (cut.shape === 'circle') {
          row.appendChild(numField('지름', toUnit(cut.diameter || 5), stepLen, function (v) { updateCut({ diameter: Math.max(0.3, fromUnit(v)) }); }));
        } else {
          row.appendChild(numField('가로', toUnit(cut.w || 8), stepLen, function (v) { updateCut({ w: Math.max(0.3, fromUnit(v)) }); }));
          row.appendChild(numField('세로', toUnit(cut.h || 8), stepLen, function (v) { updateCut({ h: Math.max(0.3, fromUnit(v)) }); }));
        }
        box.appendChild(row); body.appendChild(box);
      });
    }

    // Collapsible Advanced Details (closed by default so beginners aren't overwhelmed!)
    var adv = document.createElement('details');
    adv.className = 'insp-details';
    var sum = document.createElement('summary');
    sum.textContent = '상세 설정 (좌표 · 핀 · 메모)';
    adv.appendChild(sum);
    var abody = document.createElement('div');
    abody.className = 'insp-details-body';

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
    abody.appendChild(nameFld);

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
    pinFld.innerHTML = '<span>핀 / 채널</span>';
    var pinInp = document.createElement('input');
    pinInp.type = 'text';
    pinInp.value = item.pin || '';
    pinInp.addEventListener('change', function () { editor.updateItem(item.id, { pin: pinInp.value.trim() }, { rebuild: false }); });
    pinFld.appendChild(pinInp);
    catPin.appendChild(pinFld);
    abody.appendChild(catPin);

    if (item.kind !== 'pipe_path') {
      var posTitle = document.createElement('div');
      posTitle.className = 'sec-title';
      posTitle.textContent = '정확한 좌표 (' + u + ')';
      abody.appendChild(posTitle);
      var posGrid = document.createElement('div');
      posGrid.className = 'grid3';
      posGrid.appendChild(numField('X', toUnit(item.x), stepLen, function (v) { editor.updateItem(item.id, { x: fromUnit(v) }); }));
      posGrid.appendChild(numField('Y', toUnit(item.y), stepLen, function (v) { editor.updateItem(item.id, { y: fromUnit(v) }); }));
      posGrid.appendChild(numField('Z', toUnit(item.z), stepLen, function (v) { editor.updateItem(item.id, { z: fromUnit(v) }); }));
      abody.appendChild(posGrid);

      var rotTitle = document.createElement('div');
      rotTitle.className = 'sec-title';
      rotTitle.textContent = '각도 (°)';
      abody.appendChild(rotTitle);
      var rotGrid = document.createElement('div');
      rotGrid.className = 'grid3';
      rotGrid.appendChild(numField('RX', round(item.rx, 1), '1', function (v) { editor.updateItem(item.id, { rx: Number(v) || 0 }); }));
      rotGrid.appendChild(numField('RY', round(item.ry, 1), '1', function (v) { editor.updateItem(item.id, { ry: Number(v) || 0 }); }));
      rotGrid.appendChild(numField('RZ', round(item.rz, 1), '1', function (v) { editor.updateItem(item.id, { rz: Number(v) || 0 }); }));
      abody.appendChild(rotGrid);
    }

    var memoFld = document.createElement('div');
    memoFld.className = 'fld';
    memoFld.style.marginTop = '4px';
    memoFld.innerHTML = '<span>메모</span>';
    var memoTa = document.createElement('textarea');
    memoTa.value = item.memo || '';
    memoTa.addEventListener('change', function () { editor.updateItem(item.id, { memo: memoTa.value }, { rebuild: false }); });
    memoFld.appendChild(memoTa);
    abody.appendChild(memoFld);

    adv.appendChild(abody);
    body.appendChild(adv);
  }

  $('close-inspector').addEventListener('click', function () { editor.clearSelection(); });

  function updateStatusDim(item) {
    if (!item) { $('sb-sel-dim').textContent = '-'; return; }
    if (item.category === 'wiring') {
      var wi = item.wireInfo || {};
      $('sb-sel-dim').textContent = [wi.type, wi.strands ? wi.strands + '가닥' : '', wi.len ? wi.len + 'cm' : ''].filter(Boolean).join(' · ') || '-';
      return;
    }
    if (item.kind === 'pipe_path') {
      $('sb-sel-dim').textContent = '배관 Ø' + toUnit(item.diameter || item.sx) + ' · 총 ' + toUnit(CRStudio.Geometry.computePipeLength(item.points)) + state.unit;
    } else {
      $('sb-sel-dim').textContent = toUnit(item.sx) + '×' + toUnit(item.sz) + '×' + toUnit(item.sy) + state.unit;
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
    $('adv-menu').hidden = true;
  }
  $('btn-outliner').addEventListener('click', function () { toggle3DPopover('popover-outliner', 'btn-outliner'); });
  $('btn-section').addEventListener('click', function () { toggle3DPopover('popover-section', 'btn-section'); });
  $('btn-collision').addEventListener('click', function () { toggle3DPopover('popover-collision', 'btn-collision'); });
  $('adv-pipe').addEventListener('click', function () {
    editor.setMode(editor.mode === 'pipe_draw' ? 'select' : 'pipe_draw');
    $('adv-menu').hidden = true;
  });
  $('btn-toggle-cad-gizmo').addEventListener('click', function () {
    var next = editor.gizmoStyle === 'tinker' ? 'cad' : 'tinker';
    editor.setGizmoStyle(next);
    $('btn-toggle-cad-gizmo').textContent = next === 'cad' ? '⊞ CAD 3축 화살표 모드: 켜짐' : '⊞ CAD 3축 화살표 모드: 꺼짐';
    $('gizmo-group').hidden = (next !== 'cad');
    $('adv-menu').hidden = true;
  });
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
    if (!pairs.length) { res.innerHTML = '<span style="color:var(--ok);font-weight:700;">✓ 겹치는 부품이 없습니다.</span>'; return; }
    res.innerHTML = '<div style="margin-bottom:4px;color:var(--danger);font-weight:700;">⚠ ' + pairs.length + '건의 겹침 의심 구간</div>';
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
      bar.innerHTML = '<span>배관 지점: <strong>' + state.pipePts.length + '개</strong> (' + toUnit(state.pipeLen) + state.unit + ')</span>' +
        '<button id="fb-pipe-done" class="tc-btn sm primary-soft"' + (state.pipePts.length < 2 ? ' disabled' : '') + '>완료 (Enter)</button>' +
        '<button id="fb-pipe-cancel" class="tc-btn sm">취소</button>';
      $('fb-pipe-done').addEventListener('click', function () { editor.finishPipeDraw(); });
      $('fb-pipe-cancel').addEventListener('click', function () { editor.cancelPipeDraw(); editor.setMode('select'); });
    } else if (mode === 'measure') {
      bar.hidden = false;
      if (state.lastMeasure) {
        var r = state.lastMeasure;
        bar.innerHTML = '<span>직선 거리: <strong>' + toUnit(r.dist) + state.unit + '</strong> (가로 ' + toUnit(r.dx) + ' · 높이 ' + toUnit(r.dy) + ' · 깊이 ' + toUnit(r.dz) + ')</span><button id="fb-meas-reset" class="tc-btn sm">다시 재기</button><button id="fb-meas-done" class="tc-btn sm primary-soft">닫기</button>';
        $('fb-meas-reset').addEventListener('click', function () { editor.resetMeasure(); });
        $('fb-meas-done').addEventListener('click', function () { editor.resetMeasure(); editor.setMode('select'); });
      } else {
        bar.innerHTML = '<span>두 지점을 클릭해서 거리를 재세요.</span><button id="fb-meas-done" class="tc-btn sm">닫기</button>';
        $('fb-meas-done').addEventListener('click', function () { editor.setMode('select'); });
      }
    } else if (mode === 'place') {
      bar.hidden = false;
      bar.innerHTML = '<span>파란 판이나 벽 위를 클릭해 부품을 놓으세요</span><button id="fb-place-cancel" class="tc-btn sm">취소 (Esc)</button>';
      $('fb-place-cancel').addEventListener('click', function () { editor.clearDropPreview(); editor.setMode('select'); });
    } else if (mode === 'workplane_pick') {
      bar.hidden = false;
      bar.innerHTML = '<span>위에 쌓고 싶은 물체의 윗면을 클릭하세요</span><button id="fb-wp-reset" class="tc-btn sm">바닥(Y=0) 복귀</button><button id="fb-wp-cancel" class="tc-btn sm">닫기</button>';
      $('fb-wp-reset').addEventListener('click', function () { editor.setWorkplaneY(0); editor.setMode('select'); });
      $('fb-wp-cancel').addEventListener('click', function () { editor.setMode('select'); });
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
  $('btn-drop-floor').addEventListener('click', function () {
    if (state.ws === '3d') editor.dropSelectedToFloor();
  });
  $('btn-mirror-x').addEventListener('click', function () {
    if (state.ws === '3d') editor.mirrorSelectedX();
  });
  $('btn-hide-sel').addEventListener('click', function () {
    if (state.ws === '3d') editor.hideSelected();
  });
  $('btn-show-all').addEventListener('click', function () {
    if (state.ws === '3d') editor.showAllUserHidden();
  });
  var lastActiveLabelMode = 'sensors';
  function syncLabelUI() {
    var mode = editor.labelMode;
    if (mode !== 'off') lastActiveLabelMode = mode;
    $('sel-label').value = mode;
    $('btn-lbl-toggle').classList.toggle('active', mode !== 'off');
    if ($('btn-top-labels')) $('btn-top-labels').classList.toggle('active', mode !== 'off');
  }
  function syncDimUI() {
    var on = Boolean(editor.zoneDimVisible);
    $('btn-zonedim').textContent = on ? '켜짐' : '꺼짐';
    $('btn-zonedim').classList.toggle('active', on);
    if ($('btn-top-dims')) $('btn-top-dims').classList.toggle('active', on);
  }
  if ($('btn-top-labels')) {
    $('btn-top-labels').addEventListener('click', function () {
      var next = editor.labelMode === 'off' ? (lastActiveLabelMode || 'sensors') : 'off';
      editor.setLabelMode(next);
      syncLabelUI();
    });
  }
  function syncWireUI() {
    var btn = $('btn-top-wires'), st = editor.getWiringState();
    if (!btn) return;
    btn.hidden = !st.total;
    btn.classList.toggle('active', st.shown > 0);
    btn.title = st.shown > 0 ? '배선 · 하네스 ' + st.shown + '개 한 번에 숨기기' : '배선 · 하네스 ' + st.total + '개 한 번에 보이기';
    if ($('wire-legend')) $('wire-legend').hidden = !st.shown;
  }
  if ($('btn-top-wires')) {
    $('btn-top-wires').addEventListener('click', function () {
      editor.setWiringVisible(editor.getWiringState().shown === 0);
    });
  }
  if ($('btn-top-dims')) {
    $('btn-top-dims').addEventListener('click', function () {
      editor.setZoneDimVisible(!editor.zoneDimVisible);
      syncDimUI();
    });
  }
  $('btn-lbl-toggle').addEventListener('click', function () {
    if (state.ws === 'circuit') {
      var shown = circuit.toggleLabels();
      $('btn-lbl-toggle').classList.toggle('active', shown);
    } else {
      var next = editor.labelMode === 'off' ? 'sensors' : (editor.labelMode === 'sensors' ? 'all' : 'off');
      editor.setLabelMode(next);
      syncLabelUI();
    }
  });

  // 3D mode & optional CAD gizmo buttons
  document.querySelectorAll('#mode-group button').forEach(function (b) {
    b.addEventListener('click', function () {
      editor.setMode(editor.mode === b.dataset.mode ? 'select' : b.dataset.mode);
    });
  });
  document.querySelectorAll('#gizmo-group button').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      editor.setTransformMode(b.dataset.tmode);
    });
  });

  /* ===== Interactive 3D ViewCube (Click face + Drag to orbit) ===== */
  var vcScene = document.querySelector('.vc-scene');
  var vcJustDragged = false;
  if (vcScene) {
    var vcDrag = null;
    vcScene.addEventListener('pointerdown', function (e) {
      vcDrag = { x: e.clientX, y: e.clientY, moved: false };
      vcJustDragged = false;
    });
    window.addEventListener('pointermove', function (e) {
      if (!vcDrag) return;
      var dx = e.clientX - vcDrag.x;
      var dy = e.clientY - vcDrag.y;
      if (!vcDrag.moved && dx * dx + dy * dy < 16) return;
      vcDrag.moved = true;
      vcDrag.x = e.clientX;
      vcDrag.y = e.clientY;
      editor.orbitByDelta(-dx * 0.015, -dy * 0.015);
    });
    window.addEventListener('pointerup', function () {
      if (vcDrag && vcDrag.moved) {
        vcJustDragged = true;
        setTimeout(function () { vcJustDragged = false; }, 60);
      }
      vcDrag = null;
    });
  }
  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (vcJustDragged && b.closest('.vc-scene')) return;
      editor.setView(b.dataset.view);
    });
  });
  $('btn-focus').addEventListener('click', function () { editor.setView('focus'); });
  $('btn-zoom-in').addEventListener('click', function () { editor.zoomStep(0.8); });
  $('btn-zoom-out').addEventListener('click', function () { editor.zoomStep(1.25); });
  $('btn-proj').addEventListener('click', function () {
    var next = editor.projection === 'persp' ? 'ortho' : 'persp';
    editor.setProjection(next);
    $('btn-proj').textContent = next === 'ortho' ? '평면' : '원근';
    $('btn-proj').classList.toggle('active', next === 'ortho');
  });

  // Dropdown menus
  function bindDropdown(btnId, menuId) {
    $(btnId).addEventListener('click', function (ev) {
      ev.stopPropagation();
      var menu = $(menuId);
      var willOpen = menu.hidden;
      ['export-menu', 'adv-menu', 'popover-settings'].forEach(function (id) { $(id).hidden = true; });
      menu.hidden = !willOpen;
    });
  }
  bindDropdown('btn-export-menu', 'export-menu');
  bindDropdown('btn-adv-menu', 'adv-menu');
  bindDropdown('btn-settings', 'popover-settings');
  document.addEventListener('click', function (ev) {
    if (!ev.target.closest('.dropdown-wrap')) {
      ['export-menu', 'adv-menu', 'popover-settings'].forEach(function (id) { $(id).hidden = true; });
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
  $('btn-reset-wp').addEventListener('click', function () {
    editor.setWorkplaneY(0);
    setStatus('작업 평면을 바닥(Y=0)으로 되돌렸습니다.');
    $('popover-settings').hidden = true;
  });

  // Settings controls
  $('btn-theme').addEventListener('click', function () {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    editor.setTheme(state.theme);
    $('btn-theme').textContent = state.theme === 'light' ? '다크 모드로' : '라이트 모드로';
  });
  $('btn-zonedim').addEventListener('click', function () {
    editor.setZoneDimVisible(!editor.zoneDimVisible);
    syncDimUI();
  });
  $('btn-airflow').addEventListener('click', function () {
    var next = !editor.airflowVisible;
    editor.setAirflowVisible(next);
    $('btn-airflow').textContent = next ? '켜짐' : '꺼짐';
    $('btn-airflow').classList.toggle('active', next);
  });
  $('sel-label').addEventListener('change', function () {
    editor.setLabelMode($('sel-label').value);
    syncLabelUI();
  });
  syncLabelUI();
  syncDimUI();
  function openHelpModal() {
    state.hintDismissed = false;
    updateHintBar(editor.mode, editor.getSelectedItem());
    $('modal-help').hidden = false;
    $('popover-settings').hidden = true;
  }
  $('btn-help').addEventListener('click', openHelpModal);
  $('btn-guide-modal').addEventListener('click', openHelpModal);
  $('close-help').addEventListener('click', function () { $('modal-help').hidden = true; });

  /* ===== Circuit Toolbar Controls ===== */
  (function initCircuitPresets() {
    var psel = $('sel-circuit-preset');
    if (!psel || !Array.isArray(CP.CIRCUIT_PRESETS)) return;
    CP.CIRCUIT_PRESETS.forEach(function (pr) {
      var o = document.createElement('option');
      o.value = pr.id;
      o.textContent = pr.label;
      psel.appendChild(o);
    });
    psel.value = circuit.activePresetId || 'default_starter';
    psel.addEventListener('change', function () {
      var pr = CP.getCircuitPreset(psel.value);
      if (!pr) return;
      if (!confirm('현재 회로 대신 "' + pr.label + '" 프리셋을 불러올까요?')) {
        psel.value = circuit.activePresetId || 'default_starter';
        return;
      }
      circuit.activePresetId = pr.id;
      circuit.guideIdx = 0;
      circuit.loadData(pr.build(), false);
      circuit.saveToLocal();
      syncFanControlVisibility();
      if (typeof serialEasyView !== 'undefined' && serialEasyView.syncDefaultTab) {
        serialEasyView.syncDefaultTab(true);
      }
      circuit.fitView();
      if (!$('popover-c-guide').hidden) renderGuideContent();
      setStatus('회로 프리셋 전환: ' + pr.label);
    });
  })();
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

    var guideSteps = circuit.getGuideSteps ? circuit.getGuideSteps() : CP.GUIDE_STEPS;
    if (!guideSteps.length) {
      wrap.innerHTML = '<div class="empty-hint">표시할 배선 가이드 단계가 없습니다. 오른쪽 서랍에서 부품을 추가하고 핀을 클릭해 자유롭게 배선하세요.</div>';
      return;
    }
    if (circuit.guideMode === 'step') {
      var safeIdx = Math.max(0, Math.min(guideSteps.length - 1, circuit.guideIdx));
      circuit.guideIdx = safeIdx;
      var s = guideSteps[safeIdx];
      var done = Boolean(circuit.guideDone[s.id]);
      wrap.innerHTML =
        '<div class="guide-step-card active">' +
        '<strong>' + escapeHtml(s.title) + '</strong><br>' +
        '<span>' + escapeHtml(s.desc) + '</span>' +
        '<label><input type="checkbox" id="g-step-chk"' + (done ? ' checked' : '') + '> 연결 완료</label>' +
        '</div>' +
        '<div class="seg-row">' +
        '<button id="g-prev" class="tc-btn sm"' + (safeIdx === 0 ? ' disabled' : '') + '>← 이전</button>' +
        '<button id="g-next" class="tc-btn sm primary-soft"' + (safeIdx >= guideSteps.length - 1 ? ' disabled' : '') + '>다음 →</button>' +
        '</div>';
      $('g-step-chk').addEventListener('change', function () { circuit.setGuideDone(s.id, $('g-step-chk').checked); });
      $('g-prev').addEventListener('click', function () { circuit.setGuideState(true, 'step', safeIdx - 1); renderGuideContent(); });
      $('g-next').addEventListener('click', function () { circuit.setGuideState(true, 'step', safeIdx + 1); renderGuideContent(); });
    } else {
      guideSteps.forEach(function (s, idx) {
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
    if ($('popover-c-fan')) $('popover-c-fan').hidden = true;
    $('btn-c-guide').classList.toggle('active', open);
    $('btn-c-drc').classList.remove('active');
    if ($('btn-c-fan')) $('btn-c-fan').classList.remove('active');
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
    if ($('popover-c-fan')) $('popover-c-fan').hidden = true;
    $('btn-c-drc').classList.toggle('active', open);
    $('btn-c-guide').classList.remove('active');
    if ($('btn-c-fan')) $('btn-c-fan').classList.remove('active');
    if (open) runCircuitDRCUI(); else circuit.clearIssues();
  });
  $('close-c-drc').addEventListener('click', function () {
    $('popover-c-drc').hidden = true;
    $('btn-c-drc').classList.remove('active');
    circuit.clearIssues();
  });
  $('btn-c-drc-rerun').addEventListener('click', runCircuitDRCUI);

  /* ===== Fan Presence Check (show Fan Control only when circuit has a fan) ===== */
  var FAN_PART_KINDS = { fan_120: 1, fan_80: 1, fan_80_12v: 1, fan_board_12v: 1, fan_board_12v_perf: 1 };
  function circuitHasFan() {
    if (wsStore && wsStore.activeId === WIRED_BOARD_ID) return false;
    return Boolean(circuit && Array.isArray(circuit.nodes) && circuit.nodes.some(function (n) {
      return n && Boolean(FAN_PART_KINDS[n.kind]);
    }));
  }
  function circuitHasDust() {
    return Boolean(circuit && Array.isArray(circuit.nodes) && circuit.nodes.some(function (n) {
      return n && (n.kind === 'pm_g7' || n.kind === 'ppd42ns');
    }));
  }
  function circuitHasSdp810() {
    return Boolean(circuit && Array.isArray(circuit.nodes) && circuit.nodes.some(function (n) {
      return n && n.kind === 'sdp810';
    }));
  }
  function syncFanControlVisibility() {
    var hasFan = circuitHasFan();
    var btnFan = $('btn-c-fan');
    var popFan = $('popover-c-fan');
    if (btnFan) btnFan.hidden = !hasFan;
    if (!hasFan && popFan && !popFan.hidden) {
      popFan.hidden = true;
      if (btnFan) btnFan.classList.remove('active');
    }
  }

  /* ===== Shared Top-Fixed Arduino Web Serial Controller ===== */
  var arduinoSerial = (function initArduinoSerial() {
    var btnConnect = $('btn-arduino-connect');
    var lblConnect = $('arduino-conn-lbl');
    var btnMon = $('btn-serial-monitor');
    var popMon = $('popover-serial');
    var btnCloseMon = $('close-serial-mon');
    var monBadge = $('serial-mon-badge');
    var monHint = $('serial-mon-hint');
    var monLog = $('serial-mon-log');
    var inpCmd = $('inp-serial-cmd');
    var btnSend = $('btn-serial-send');
    var btnClear = $('btn-serial-clear');

    var serialState = {
      connected: false,
      status: 'idle', // 'idle' | 'busy' | 'boot' | 'connected' | 'error'
      port: null,
      writer: null,
      reader: null,
      readDone: null,
      writeDone: null
    };
    var lineListeners = [];
    var stateListeners = [];
    var clearListeners = [];

    function appendLog(kind, text) {
      if (!monLog) return;
      var line = document.createElement('div');
      line.className = kind;
      line.textContent = text;
      monLog.appendChild(line);
      while (monLog.childNodes.length > 200) monLog.removeChild(monLog.firstChild);
      monLog.scrollTop = monLog.scrollHeight;
    }

    function emitState(status, text) {
      serialState.status = status;
      if (btnConnect) {
        btnConnect.classList.toggle('busy', status === 'busy' || status === 'boot');
        btnConnect.classList.toggle('connected', status === 'connected');
      }
      if (lblConnect) {
        if (status === 'connected') lblConnect.textContent = '연결됨 · 해제';
        else if (status === 'busy') lblConnect.textContent = '포트 선택 중...';
        else if (status === 'boot') lblConnect.textContent = '부팅 대기 중...';
        else lblConnect.textContent = '🔌 아두이노 연결';
      }
      if (monBadge) {
        monBadge.textContent = text;
        monBadge.className = 'fan-badge' + (status === 'connected' ? ' connected' : ((status === 'busy' || status === 'boot') ? ' busy' : ''));
      }
      stateListeners.forEach(function (fn) {
        try { fn(status, text, serialState.connected); } catch (e) {}
      });
    }

    async function sendLine(line) {
      if (!serialState.writer) return false;
      try {
        await serialState.writer.write(line + '\n');
        appendLog('tx', 'TX> ' + line);
        return true;
      } catch (err) {
        appendLog('sys', 'ERR 전송 실패: ' + (err && err.message ? err.message : err));
        return false;
      }
    }

    async function readLoop() {
      var buf = '';
      try {
        while (serialState.reader) {
          var res = await serialState.reader.read();
          if (res.done) break;
          buf += res.value;
          var parts = buf.split(/\r?\n/);
          buf = parts.pop();
          for (var i = 0; i < parts.length; i++) {
            var s = String(parts[i] || '').trim();
            if (!s) continue;
            appendLog('rx', 'RX< ' + s);
            if (s.indexOf('READY,') === 0 && serialState.connected) {
              emitState('connected', '연결됨 · Uno 9600');
            }
            lineListeners.forEach(function (fn) {
              try { fn(s); } catch (e) {}
            });
          }
        }
      } catch (err) {
        if (serialState.connected) {
          appendLog('sys', '연결 종료: ' + (err && err.message ? err.message : err));
        }
      }
    }

    async function disconnect() {
      serialState.connected = false;
      try { if (serialState.reader) await serialState.reader.cancel(); } catch (e) {}
      try { if (serialState.readDone) await serialState.readDone; } catch (e) {}
      try { if (serialState.writer) await serialState.writer.close(); } catch (e) {}
      try { if (serialState.writeDone) await serialState.writeDone; } catch (e) {}
      try { if (serialState.port) await serialState.port.close(); } catch (e) {}
      serialState.reader = null;
      serialState.writer = null;
      serialState.readDone = null;
      serialState.writeDone = null;
      serialState.port = null;
      emitState('idle', '미연결');
      appendLog('sys', '시리얼 연결이 해제되었습니다.');
    }

    async function connect() {
      if (!('serial' in navigator)) {
        if (monHint) monHint.textContent = '이 브라우저는 Web Serial을 지원하지 않습니다. Chrome 또는 Edge에서 http://127.0.0.1:8790/ 로 열어 주세요.';
        appendLog('sys', 'ERR Web Serial 미지원 브라우저');
        if (popMon && btnMon) {
          popMon.hidden = false;
          btnMon.classList.add('active');
        }
        return;
      }
      try {
        emitState('busy', '포트 선택 중...');
        var port = await navigator.serial.requestPort();
        await port.open({ baudRate: 9600 });
        serialState.port = port;
        serialState.connected = true;

        var dec = new TextDecoderStream();
        serialState.readDone = port.readable.pipeTo(dec.writable).catch(function () {});
        serialState.reader = dec.readable.getReader();

        var enc = new TextEncoderStream();
        serialState.writeDone = enc.readable.pipeTo(port.writable).catch(function () {});
        serialState.writer = enc.writable.getWriter();

        emitState('boot', '부팅 대기 중...');
        appendLog('sys', 'COM 포트 연결 성공 (9600 bps) — 아두이노 부팅 대기 중...');
        if (!circuitHasFan() && popMon && btnMon) {
          popMon.hidden = false;
          btnMon.classList.add('active');
        }
        readLoop();
        setTimeout(function () {
          if (serialState.connected && serialState.status === 'boot') {
            emitState('connected', '연결됨 · Uno 9600');
            if (circuitHasFan()) sendLine('STATUS');
          }
        }, 2500);
      } catch (err) {
        if (err && err.name === 'NotFoundError') {
          emitState('idle', '미연결');
          return;
        }
        emitState('error', '연결 실패');
        appendLog('sys', 'ERR 포트 열기 실패: ' + (err && err.message ? err.message : err));
      }
    }

    function sendInputCmd() {
      if (!inpCmd) return;
      var cmd = inpCmd.value.trim();
      if (!cmd) return;
      if (!serialState.connected) {
        appendLog('sys', '미연결 상태입니다. 상단 [🔌 아두이노 연결]로 먼저 연결하세요.');
        return;
      }
      sendLine(cmd);
      inpCmd.value = '';
    }

    if (btnConnect) {
      btnConnect.addEventListener('click', function () {
        if (serialState.connected) disconnect();
        else connect();
      });
    }
    if (btnMon && popMon) {
      btnMon.addEventListener('click', function () {
        var open = popMon.hidden;
        popMon.hidden = !open;
        btnMon.classList.toggle('active', open);
      });
    }
    if (btnCloseMon && popMon && btnMon) {
      btnCloseMon.addEventListener('click', function () {
        popMon.hidden = true;
        btnMon.classList.remove('active');
      });
    }
    if (btnSend) btnSend.addEventListener('click', sendInputCmd);
    if (inpCmd) {
      inpCmd.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          sendInputCmd();
        }
      });
    }
    if (btnClear && monLog) {
      btnClear.addEventListener('click', function () {
        monLog.innerHTML = '';
        clearListeners.forEach(function (fn) {
          try { fn(); } catch (e) {}
        });
      });
    }
    if (!('serial' in navigator) && monHint) {
      monHint.textContent = 'Web Serial 통신은 Chrome/Edge에서 지원됩니다.';
    }
    appendLog('sys', '준비 완료 — 상단 [🔌 아두이노 연결]로 COM 포트를 선택하세요.');

    return {
      connect: connect,
      disconnect: disconnect,
      sendLine: sendLine,
      isConnected: function () { return serialState.connected; },
      onLine: function (fn) { lineListeners.push(fn); },
      onState: function (fn) { stateListeners.push(fn); },
      onClear: function (fn) { clearListeners.push(fn); },
      appendLog: appendLog
    };
  })();

  /* ===== Serial Monitor Easy View (Dual Dust Sensors Dashboard) ===== */
  var serialEasyView = (function initSerialEasyView() {
    var tabEasy = $('ser-tab-easy');
    var tabRaw = $('ser-tab-raw');
    var easyWrap = $('serial-easy-view');
    var rawWrap = $('serial-raw-view');
    var dustModeWrap = $('easy-mode-dust');
    var sdpModeWrap = $('easy-mode-sdp');
    var banner = $('dust-easy-banner');
    var lastRawEl = $('dust-easy-last-raw');

    var sdpBanner = $('sdp-easy-banner');
    var sdpLastRawEl = $('sdp-easy-last-raw');
    var sdpBadge = $('ez-sdp-badge');
    var sdpPaEl = $('ez-sdp-pa');
    var sdpGradeEl = $('ez-sdp-grade');
    var sdpFillEl = $('ez-sdp-fill');
    var sdpMarkerEl = $('ez-sdp-marker');
    var sdpRawEl = $('ez-sdp-raw');
    var sdpTempEl = $('ez-sdp-temp');
    var sdpZeroEl = $('ez-sdp-zero');
    var sdpFootEl = $('ez-sdp-foot');
    var btnSdpZero = $('btn-sdp-zero');
    var btnSdpReset = $('btn-sdp-reset');
    var btnSdpStatus = $('btn-sdp-status');

    var pmBadge = $('ez-pm-badge');
    var pm25El = $('ez-pm25');
    var pm25GradeEl = $('ez-pm25-grade');
    var pm10El = $('ez-pm10');
    var pm1El = $('ez-pm1');
    var isoGradeEl = $('ez-iso-grade');
    var isoM3El = $('ez-iso-m3');
    var c03El = $('ez-c03'), c05El = $('ez-c05'), c10El = $('ez-c10'), c25El = $('ez-c25');
    var pmCntEl = $('ez-pm-cnt');

    var ppdBadge = $('ez-ppd-badge');
    var ppdConcEl = $('ez-ppd-conc');
    var ppdGradeEl = $('ez-ppd-grade');
    var ppdM3El = $('ez-ppd-m3');
    var ppdR30El = $('ez-ppd-r30');
    var ppdBarEl = $('ez-ppd-bar');
    var ppdR5El = $('ez-ppd-r5');
    var ppdD2El = $('ez-ppd-d2');
    var ppdTimeEl = $('ez-ppd-time');

    if (!tabEasy || !tabRaw || !easyWrap || !rawWrap) {
      return { syncDefaultTab: function () {} };
    }

    var stateObj = {
      activeTab: 'easy',
      easyKind: 'dust',
      userPinnedTab: false,
      pmOk: false,
      pmWait: false,
      pmWaitBytes: 0,
      pmLastFrame: 0,
      ppdHas5s: false,
      ppdHas30s: false,
      ppdLastR5: null,
      ppdLastD2: null,
      ppdLastR30: null,
      ppdRippleStreak: 0,
      sdpOk: false,
      sdpErrCode: '',
      sdpSampleNo: 0
    };

    function applyEasyKind(kind) {
      var k = (kind === 'sdp') ? 'sdp' : 'dust';
      stateObj.easyKind = k;
      if (dustModeWrap) dustModeWrap.hidden = (k !== 'dust');
      if (sdpModeWrap) sdpModeWrap.hidden = (k !== 'sdp');
      if (tabEasy) {
        tabEasy.textContent = (k === 'sdp') ? '✨ 쉽게 보기 (차압 센서)' : '✨ 쉽게 보기 (미세먼지 2종)';
      }
    }

    function setTab(mode, fromUser) {
      var m = (mode === 'raw') ? 'raw' : 'easy';
      stateObj.activeTab = m;
      if (fromUser) stateObj.userPinnedTab = true;
      tabEasy.classList.toggle('active', m === 'easy');
      tabRaw.classList.toggle('active', m === 'raw');
      easyWrap.hidden = (m !== 'easy');
      rawWrap.hidden = (m !== 'raw');
    }

    function syncDefaultTab() {
      if (stateObj.userPinnedTab) return;
      if (circuitHasSdp810() && !circuitHasDust()) {
        applyEasyKind('sdp');
        setTab('easy', false);
      } else if (circuitHasDust()) {
        applyEasyKind('dust');
        setTab('easy', false);
      } else {
        setTab('raw', false);
      }
    }

    function setSdpBanner(cls, html) {
      if (!sdpBanner) return;
      sdpBanner.className = 'dust-easy-banner ' + cls;
      sdpBanner.innerHTML = html;
    }

    function fmtSignedPa(val, dec) {
      var n = Number(val);
      if (isNaN(n)) return '-';
      return (n >= 0 ? '+' : '') + n.toFixed(dec);
    }

    function getSdpGrade(dp) {
      if (dp < 0) return { cls: 'verybad', state: 'neg', label: '음압 (외부보다 낮음)' };
      if (dp < 5) return { cls: 'bad', state: 'low', label: '양압 부족' };
      if (dp < 10) return { cls: 'bad', state: 'low', label: '약한 양압' };
      if (dp <= 15) return { cls: 'moderate', state: 'target', label: '목표 양압 정상' };
      return { cls: 'bad', state: 'high', label: '고양압 (과다)' };
    }

    function updateSdpBanner() {
      if (!sdpBanner) return;
      if (!arduinoSerial.isConnected() && !stateObj.sdpOk && !stateObj.sdpErrCode) {
        setSdpBanner('info', '상단 <strong>[🔌 아두이노 연결]</strong>으로 우노를 연결하면 차압(양압)을 한눈에 보여 줍니다.');
        return;
      }
      if (stateObj.sdpErrCode === 'BUS_LOW') {
        setSdpBanner('danger', '⚠ <strong>I2C 버스 LOW 고정!</strong> (SDA/SCL 쇼트 또는 오배선 확인 — 2.0mm 핀 접촉·역연결 점검)');
        return;
      }
      if (stateObj.sdpErrCode === 'NO_SENSOR') {
        setSdpBanner('danger', '⚠ <strong>SDP810 미응답 (0x25)!</strong> 밑면 배선(<code>4:SDA</code>, <code>3:GND</code>, <code>2:VDD</code>, <code>1:SCL</code>)과 2.0mm 핀 접촉을 확인하세요.');
        return;
      }
      if (stateObj.sdpErrCode === 'CRC_FAIL') {
        setSdpBanner('warn', '⚠ <strong>I2C CRC 통신 오류!</strong> 2.0mm 핀 흔들림·접촉 불량 또는 배선 길이를 확인하세요.');
        return;
      }
      if (stateObj.sdpOk) {
        setSdpBanner('ok', '✓ <strong>SDP810 정상 계측 중</strong> — 목표 양압 구간은 <strong>+10 ~ +15 Pa</strong> (초록 영역)입니다.');
        return;
      }
      setSdpBanner('info', '연결됨 · SDP810 첫 측정값을 기다리는 중... (0.5초마다 갱신)');
    }

    function setBanner(cls, html) {
      if (!banner) return;
      banner.className = 'dust-easy-banner ' + cls;
      banner.innerHTML = html;
    }

    function setPill(el, cls, text, baseCls) {
      if (!el) return;
      el.className = baseCls + ' ' + cls;
      el.textContent = text;
    }

    function getPm25Grade(val) {
      if (val <= 15) return { cls: 'good', label: '좋음' };
      if (val <= 35) return { cls: 'moderate', label: '보통' };
      if (val <= 75) return { cls: 'bad', label: '나쁨' };
      return { cls: 'verybad', label: '매우 나쁨' };
    }

    function getIsoClass(cnt05Per01L) {
      var perM3 = cnt05Per01L * 10000;
      if (perM3 <= 3520) return { cls: 'good', label: 'ISO 5', m3: perM3 };
      if (perM3 <= 35200) return { cls: 'good', label: 'ISO 6', m3: perM3 };
      if (perM3 <= 352000) return { cls: 'good', label: 'ISO 7', m3: perM3 };
      if (perM3 <= 3520000) return { cls: 'moderate', label: 'ISO 8 (목표)', m3: perM3 };
      return { cls: 'bad', label: 'ISO 8 초과', m3: perM3 };
    }

    function getPpdGrade(ratioPct) {
      if (ratioPct >= 95) return { cls: 'verybad', label: 'LOW 고정 경고' };
      if (ratioPct >= 17 && ratioPct <= 23 && stateObj.pmOk) return { cls: 'bad', label: '리플 간섭 의심' };
      if (ratioPct < 1) return { cls: 'good', label: '매우 맑음' };
      if (ratioPct < 3) return { cls: 'moderate', label: '맑음 · 보통' };
      if (ratioPct < 10) return { cls: 'bad', label: '먼지 많음' };
      return { cls: 'verybad', label: '매우 많음' };
    }

    function fmtNum(n) {
      return Number(n).toLocaleString('ko-KR');
    }

    function updateBanner() {
      if (!arduinoSerial.isConnected() && !stateObj.pmOk && !stateObj.ppdHas5s && !stateObj.ppdHas30s) {
        setBanner('info', '상단 <strong>[🔌 아두이노 연결]</strong>으로 COM6을 연결하면 두 센서를 쉬운 한글 카드로 보여 줍니다.');
        return;
      }
      var curRatio = stateObj.ppdHas5s ? stateObj.ppdLastR5 : stateObj.ppdLastR30;
      if (stateObj.ppdHas5s && curRatio >= 95 && stateObj.ppdLastD2 === 0) {
        setBanner('danger', '⚠ <strong>PPD42 신호 100% LOW 고정!</strong> 배선(4핀 1·2·4번), 외부 5V 전원 처짐, 강한 빛 유입 여부를 확인하세요.');
        return;
      }
      if (stateObj.pmOk && stateObj.ppdRippleStreak >= 2) {
        setBanner('warn', '⚠ <strong>전원 리플 간섭 의심!</strong> PM-G7과 USB 5V 공유 시 매초 0.2초 전압 처짐으로 PPD42가 18~21% 오검출됩니다. <strong>5V 2A 외부 어댑터로 분기</strong>하세요.');
        return;
      }
      if (stateObj.pmWait && stateObj.pmWaitBytes === 0 && (stateObj.ppdHas5s || stateObj.ppdHas30s)) {
        setBanner('info', 'ℹ <strong>PPD42NS 단독 정상 계측 중</strong> · PM-G7은 전원 분리 또는 미수신 상태입니다.');
        return;
      }
      if (stateObj.pmOk && (stateObj.ppdHas5s || stateObj.ppdHas30s)) {
        setBanner('ok', '✓ <strong>두 센서 모두 정상 계측 중</strong> — PM-G7(1초) · PPD42NS(5초/30초) 실시간 갱신 중');
        return;
      }
      if (stateObj.pmOk) {
        setBanner('info', '🔵 <strong>PM-G7 정상 수신 중</strong> · PPD42NS 첫 5초 신호를 기다리는 중...');
        return;
      }
      if (stateObj.pmWait) {
        setBanner('warn', '⚠ <strong>PM-G7 미수신</strong> — P3-1(GND), P3-2(VCC 5V), P3-4(TX→D10 S) 배선을 확인하세요.');
        return;
      }
      setBanner('info', '연결됨 · 센서 데이터 수신 대기 중... (예열: PM-G7 ~30초, PPD42NS 1~2분)');
    }

    function resetCards() {
      stateObj.pmOk = false;
      stateObj.pmWait = false;
      stateObj.pmWaitBytes = 0;
      stateObj.pmLastFrame = 0;
      stateObj.ppdHas5s = false;
      stateObj.ppdHas30s = false;
      stateObj.ppdLastR5 = null;
      stateObj.ppdLastD2 = null;
      stateObj.ppdLastR30 = null;
      stateObj.ppdRippleStreak = 0;

      setPill(pmBadge, 'idle', '대기 중', 'dust-status-pill');
      if (pm25El) pm25El.textContent = '-';
      setPill(pm25GradeEl, 'none', '대기', 'dust-grade-pill');
      if (pm10El) pm10El.textContent = '-';
      if (pm1El) pm1El.textContent = '-';
      setPill(isoGradeEl, 'none', '-', 'dust-iso-pill');
      if (isoM3El) isoM3El.textContent = '1 m³ 환산 대기 중';
      if (c03El) c03El.textContent = '-';
      if (c05El) c05El.textContent = '-';
      if (c10El) c10El.textContent = '-';
      if (c25El) c25El.textContent = '-';
      if (pmCntEl) pmCntEl.textContent = '프레임 대기 · 약 1초마다 갱신';

      setPill(ppdBadge, 'idle', '대기 중', 'dust-status-pill');
      if (ppdConcEl) ppdConcEl.textContent = '-';
      setPill(ppdGradeEl, 'none', '대기', 'dust-grade-pill');
      if (ppdM3El) ppdM3El.textContent = '1 m³ 환산 대기 중 (× 3,531.5)';
      if (ppdR30El) ppdR30El.textContent = '-';
      if (ppdBarEl) { ppdBarEl.style.width = '0%'; ppdBarEl.className = 'dust-ppd-bar-fill'; }
      if (ppdR5El) ppdR5El.textContent = '-';
      if (ppdD2El) ppdD2El.textContent = '-';
      if (ppdTimeEl) ppdTimeEl.textContent = '은색 덮개 위로 수직 · 30초마다 공식 농도 갱신';
      if (lastRawEl) lastRawEl.textContent = '최근 수신: 아직 없음';
      updateBanner();

      stateObj.sdpOk = false;
      stateObj.sdpErrCode = '';
      stateObj.sdpSampleNo = 0;
      setPill(sdpBadge, 'idle', '대기 중', 'dust-status-pill');
      if (sdpPaEl) { sdpPaEl.textContent = '-'; sdpPaEl.className = 'sdp-pa-val'; }
      setPill(sdpGradeEl, 'none', '대기', 'dust-grade-pill');
      if (sdpFillEl) { sdpFillEl.style.left = '50%'; sdpFillEl.style.width = '0%'; sdpFillEl.className = 'sdp-gauge-fill'; }
      if (sdpMarkerEl) { sdpMarkerEl.style.left = '50%'; sdpMarkerEl.className = 'sdp-gauge-marker'; }
      if (sdpRawEl) sdpRawEl.textContent = '-';
      if (sdpTempEl) sdpTempEl.textContent = '-';
      if (sdpZeroEl) sdpZeroEl.textContent = '-';
      if (sdpFootEl) sdpFootEl.textContent = '샘플 대기 · 0.5초마다 갱신 · 범위 ±125 Pa';
      if (sdpLastRawEl) sdpLastRawEl.textContent = '최근 수신: 아직 없음';
      updateSdpBanner();
    }

    function handleLine(s) {
      if (s.indexOf('[SDP810') === 0) {
        if (stateObj.easyKind !== 'sdp') applyEasyKind('sdp');
        if (sdpLastRawEl) sdpLastRawEl.textContent = '최근 수신: ' + s;

        var mSdp = s.match(/^\[SDP810 #(\d+)\]\s+dp=([+-]?[\d.]+)\s+Pa\s+\|\s+raw=([+-]?[\d.]+)\s+Pa\s+\|\s+temp=([+-]?[\d.]+)\s+C\s+\|\s+zero=([+-]?[\d.]+)\s+Pa\s+\|\s+scale=(\d+)/);
        if (mSdp) {
          var no = Number(mSdp[1]);
          var dp = Number(mSdp[2]);
          var rawPa = Number(mSdp[3]);
          var tempC = Number(mSdp[4]);
          var zeroPa = Number(mSdp[5]);
          var scale = Number(mSdp[6]);
          stateObj.sdpOk = true;
          stateObj.sdpErrCode = '';
          stateObj.sdpSampleNo = no;

          var sg = getSdpGrade(dp);
          setPill(sdpBadge, 'ok', '수신 중', 'dust-status-pill');
          if (sdpPaEl) {
            sdpPaEl.textContent = fmtSignedPa(dp, 2);
            sdpPaEl.className = 'sdp-pa-val ' + sg.state;
          }
          setPill(sdpGradeEl, sg.cls, sg.label, 'dust-grade-pill');
          if (sdpRawEl) sdpRawEl.textContent = fmtSignedPa(rawPa, 2);
          if (sdpTempEl) sdpTempEl.textContent = tempC.toFixed(1);
          if (sdpZeroEl) sdpZeroEl.textContent = fmtSignedPa(zeroPa, 2);

          var pct = Math.max(2, Math.min(98, ((dp + 25) / 50) * 100));
          if (sdpMarkerEl) {
            sdpMarkerEl.style.left = pct.toFixed(1) + '%';
            sdpMarkerEl.className = 'sdp-gauge-marker ' + sg.state;
          }
          if (sdpFillEl) {
            var leftPct = Math.min(50, pct);
            var widthPct = Math.abs(pct - 50);
            sdpFillEl.style.left = leftPct.toFixed(1) + '%';
            sdpFillEl.style.width = widthPct.toFixed(1) + '%';
            sdpFillEl.className = 'sdp-gauge-fill ' + sg.state;
          }
          if (sdpFootEl) sdpFootEl.textContent = '샘플 #' + no + ' · 스케일 ' + scale + ' · 0.5초마다 갱신 · 범위 ±125 Pa';
          updateSdpBanner();
          return;
        }

        var mSdpErr = s.match(/^\[SDP810 ERR\]\s+code=(\S+)/);
        if (mSdpErr) {
          var code = mSdpErr[1];
          if (code === 'NO_SENSOR' || code === 'CRC_FAIL' || code === 'BUS_LOW') {
            stateObj.sdpOk = false;
            stateObj.sdpErrCode = code;
            if (code === 'BUS_LOW') setPill(sdpBadge, 'danger', '버스 쇼트', 'dust-status-pill');
            else if (code === 'NO_SENSOR') setPill(sdpBadge, 'danger', '미응답', 'dust-status-pill');
            else setPill(sdpBadge, 'warn', 'CRC 오류', 'dust-status-pill');
          }
          updateSdpBanner();
          if (code === 'NO_DATA') {
            setSdpBanner('warn', '⚠ 유효 측정값이 아직 없어 <strong>ZERO</strong>를 실행할 수 없습니다. 센서 연결을 먼저 확인하세요.');
          }
          return;
        }

        var mSdpAck = s.match(/^\[SDP810 ACK\]\s+cmd=(\S+)(?:\s+offset=([+-]?[\d.]+)\s+Pa)?/);
        if (mSdpAck) {
          if (mSdpAck[1] === 'ZERO' && mSdpAck[2] !== undefined) {
            if (sdpZeroEl) sdpZeroEl.textContent = fmtSignedPa(Number(mSdpAck[2]), 2);
            setSdpBanner('ok', '✓ 영점 맞춤 완료 (오프셋: <strong>' + fmtSignedPa(Number(mSdpAck[2]), 2) + ' Pa</strong>)');
          } else if (mSdpAck[1] === 'RESET') {
            if (sdpZeroEl) sdpZeroEl.textContent = '+0.00';
            setSdpBanner('info', '↺ 영점 오프셋을 <strong>0.00 Pa</strong>로 초기화했습니다.');
          } else if (mSdpAck[1] === 'RECOVER') {
            stateObj.sdpErrCode = '';
            setSdpBanner('ok', '✓ SDP810 I2C 연결이 복구되었습니다.');
          }
          return;
        }

        var mSdpStat = s.match(/^\[SDP810 STAT\]\s+ok=(\d+)\s+err=(\d+)\s+zero=([+-]?[\d.]+)\s+scale=(\d+)\s+ready=(\d+)/);
        if (mSdpStat) {
          if (sdpZeroEl) sdpZeroEl.textContent = fmtSignedPa(Number(mSdpStat[3]), 2);
          if (sdpFootEl) sdpFootEl.textContent = '누적 성공 ' + mSdpStat[1] + ' · 오류 ' + mSdpStat[2] + ' · 스케일 ' + mSdpStat[4] + ' · ready=' + mSdpStat[5];
        }
        return;
      }

      if (lastRawEl) lastRawEl.textContent = '최근 수신: ' + s;

      var mPm = s.match(/^\[PM-G7 #(\d+)\]\s+ATM\(ug\/m3\)\s+1\.0=(\d+)\s+2\.5=(\d+)\s+10=(\d+).*?CNT\(\/0\.1L\)\s+>0\.3=(\d+)\s+>0\.5=(\d+)\s+>1\.0=(\d+)\s+>2\.5=(\d+)/);
      if (mPm) {
        var frameNo = Number(mPm[1]);
        var pm1 = Number(mPm[2]);
        var pm25 = Number(mPm[3]);
        var pm10 = Number(mPm[4]);
        var c03 = Number(mPm[5]);
        var c05 = Number(mPm[6]);
        var c10 = Number(mPm[7]);
        var c25 = Number(mPm[8]);
        stateObj.pmOk = true;
        stateObj.pmWait = false;
        stateObj.pmLastFrame = frameNo;

        var pg = getPm25Grade(pm25);
        var iso = getIsoClass(c05);
        setPill(pmBadge, 'ok', '수신 중', 'dust-status-pill');
        if (pm25El) pm25El.textContent = String(pm25);
        setPill(pm25GradeEl, pg.cls, pg.label, 'dust-grade-pill');
        if (pm10El) pm10El.textContent = String(pm10);
        if (pm1El) pm1El.textContent = String(pm1);
        setPill(isoGradeEl, iso.cls, iso.label, 'dust-iso-pill');
        if (isoM3El) isoM3El.textContent = '≈ ' + fmtNum(iso.m3) + ' 개/m³ (0.1L × 10,000)';
        if (c03El) c03El.textContent = fmtNum(c03);
        if (c05El) c05El.textContent = fmtNum(c05);
        if (c10El) c10El.textContent = fmtNum(c10);
        if (c25El) c25El.textContent = fmtNum(c25);
        if (pmCntEl) pmCntEl.textContent = '프레임 #' + frameNo + ' · 약 1초마다 갱신';
        updateBanner();
        return;
      }

      var mWait = s.match(/^\[PM-G7 WAIT\]\s+bytes=(\d+)\s+ok=(\d+).*?D10=(\d+)/);
      if (mWait) {
        stateObj.pmWait = true;
        stateObj.pmWaitBytes = Number(mWait[1]);
        stateObj.pmOk = false;
        setPill(pmBadge, 'warn', stateObj.pmWaitBytes === 0 ? '신호 없음' : '대기/오류', 'dust-status-pill');
        if (pmCntEl) pmCntEl.textContent = 'bytes=' + mWait[1] + ' · ok=' + mWait[2] + ' · D10=' + mWait[3];
        updateBanner();
        return;
      }

      var mPpd5 = s.match(/^\[PPD42 5s\]\s+lpo_us=(\d+)\s+ratio=([\d.]+)%\s+D2=(\d+)/);
      if (mPpd5) {
        var r5 = Number(mPpd5[2]);
        var d2 = Number(mPpd5[3]);
        stateObj.ppdHas5s = true;
        stateObj.ppdLastR5 = r5;
        stateObj.ppdLastD2 = d2;
        if (r5 >= 17 && r5 <= 23) stateObj.ppdRippleStreak++;
        else stateObj.ppdRippleStreak = 0;

        if (ppdR5El) ppdR5El.textContent = r5.toFixed(2) + '%';
        if (ppdD2El) ppdD2El.textContent = d2 === 1 ? 'HIGH(1) 정상' : 'LOW(0)';
        if (r5 >= 95 && d2 === 0) {
          setPill(ppdBadge, 'danger', 'LOW 고정', 'dust-status-pill');
        } else if (stateObj.pmOk && stateObj.ppdRippleStreak >= 2) {
          setPill(ppdBadge, 'warn', '간섭 주의', 'dust-status-pill');
        } else if (d2 === 1) {
          setPill(ppdBadge, 'ok', '정상 D2=1', 'dust-status-pill');
        } else {
          setPill(ppdBadge, 'warn', '펄스 감지', 'dust-status-pill');
        }
        if (!stateObj.ppdHas30s && ppdBarEl) {
          ppdBarEl.style.width = Math.min(100, r5).toFixed(1) + '%';
          ppdBarEl.className = 'dust-ppd-bar-fill' + (r5 >= 95 ? ' danger' : (r5 >= 10 ? ' warn' : ''));
        }
        updateBanner();
        return;
      }

      var mPpd30 = s.match(/^\[PPD42 30s\]\s+lpo_ms=([\d.]+)\s+ratio=([\d.]+)%\s+conc=([\d.]+)/);
      if (mPpd30) {
        var lpoMs = Number(mPpd30[1]);
        var r30 = Number(mPpd30[2]);
        var conc = Number(mPpd30[3]);
        stateObj.ppdHas30s = true;
        stateObj.ppdLastR30 = r30;
        if (r30 >= 17 && r30 <= 23) stateObj.ppdRippleStreak++;
        else if (r30 < 10) stateObj.ppdRippleStreak = 0;

        var ppdg = getPpdGrade(r30);
        var perM3 = Math.round(conc * 3531.467);
        var per01L = (conc * 0.3531467).toFixed(1);
        if (ppdConcEl) ppdConcEl.textContent = conc.toFixed(1);
        setPill(ppdGradeEl, ppdg.cls, ppdg.label, 'dust-grade-pill');
        if (ppdM3El) ppdM3El.textContent = '≈ ' + fmtNum(perM3) + ' 개/m³ (0.1L≈' + per01L + '개 · ×3,531.5)';
        if (ppdR30El) ppdR30El.textContent = r30.toFixed(2) + '%';
        if (ppdBarEl) {
          ppdBarEl.style.width = Math.min(100, r30).toFixed(1) + '%';
          ppdBarEl.className = 'dust-ppd-bar-fill' + (r30 >= 95 ? ' danger' : (r30 >= 10 ? ' warn' : ''));
        }
        if (ppdTimeEl) ppdTimeEl.textContent = '30초 누적 LOW: ' + lpoMs.toFixed(1) + ' ms · 은색 덮개 위로 수직';
        updateBanner();
      }
    }

    tabEasy.addEventListener('click', function () { setTab('easy', true); });
    tabRaw.addEventListener('click', function () { setTab('raw', true); });

    function sendSdpCmd(cmd) {
      if (!arduinoSerial.isConnected()) {
        setSdpBanner('warn', '미연결 상태입니다. 상단 <strong>[🔌 아두이노 연결]</strong>로 먼저 연결하세요.');
        return;
      }
      arduinoSerial.sendLine(cmd);
    }
    if (btnSdpZero) btnSdpZero.addEventListener('click', function () { sendSdpCmd('ZERO'); });
    if (btnSdpReset) btnSdpReset.addEventListener('click', function () { sendSdpCmd('RESET'); });
    if (btnSdpStatus) btnSdpStatus.addEventListener('click', function () { sendSdpCmd('STATUS'); });

    arduinoSerial.onLine(handleLine);
    arduinoSerial.onState(function (status) {
      if (status === 'idle' || status === 'connected') {
        updateBanner();
        updateSdpBanner();
      }
    });
    arduinoSerial.onClear(resetCards);

    syncDefaultTab();
    return {
      syncDefaultTab: function (resetPin) {
        if (resetPin) stateObj.userPinnedTab = false;
        syncDefaultTab();
      },
      resetCards: resetCards,
      handleLine: handleLine
    };
  })();

  /* ===== Live P12 Pro Fan Control Panel (uses shared arduinoSerial) ===== */
  (function initFanControl() {
    var pop = $('popover-c-fan');
    var btnToggle = $('btn-c-fan');
    var btnClose = $('close-c-fan');
    var badge = $('fan-conn-badge');
    var hint = $('fan-serial-hint');
    var rotor = $('fan-rotor-svg');
    var modeLbl = $('fan-mode-lbl');
    var rpmVal = $('fan-rpm-val');
    var dutyBar = $('fan-duty-bar');
    var slider = $('fan-duty-slider');
    var dutyNum = $('fan-duty-num');
    var logBox = $('fan-serial-log');
    var spdBtns = Array.prototype.slice.call(document.querySelectorAll('#fan-speed-btns [data-fan-cmd]'));
    if (!pop || !btnToggle) return;

    var MODE_KR = { OFF: '정지', LOW: '하', MID: '중', HIGH: '강' };
    var fanState = { mode: 'OFF', duty: 0, rpm: 0 };

    function appendLog(kind, text) {
      if (!logBox) return;
      var line = document.createElement('div');
      line.className = kind;
      line.textContent = text;
      logBox.appendChild(line);
      while (logBox.childNodes.length > 30) logBox.removeChild(logBox.firstChild);
      logBox.scrollTop = logBox.scrollHeight;
    }

    function updateFanUI(mode, duty, rpm) {
      var m = MODE_KR[mode] ? mode : (duty <= 0 ? 'OFF' : (duty < 45 ? 'LOW' : (duty < 80 ? 'MID' : 'HIGH')));
      var d = Math.max(0, Math.min(100, Math.round(Number(duty) || 0)));
      fanState.mode = m;
      fanState.duty = d;
      if (rpm !== undefined && rpm !== null) fanState.rpm = Math.max(0, Math.round(Number(rpm) || 0));

      modeLbl.textContent = (MODE_KR[m] || m) + ' (' + d + '%)';
      rpmVal.textContent = fanState.rpm + ' RPM';
      dutyBar.style.width = d + '%';
      slider.value = String(d);
      dutyNum.textContent = d + '%';

      spdBtns.forEach(function (b) {
        b.classList.toggle('active', b.dataset.fanCmd === m);
      });

      if (d <= 0) {
        rotor.classList.remove('is-spinning');
        rotor.classList.add('is-off');
      } else {
        var dur = Math.max(0.32, 1.9 - (d / 100) * 1.55).toFixed(2);
        rotor.style.setProperty('--fan-dur', dur + 's');
        rotor.classList.remove('is-off');
        rotor.classList.add('is-spinning');
      }
    }

    function setConnBadge(text, cls) {
      badge.textContent = text;
      badge.className = 'fan-badge' + (cls ? ' ' + cls : '');
    }

    function sendFanCommand(cmd, previewDuty) {
      var mode = cmd === 'OFF' ? 'OFF' : (cmd === 'LOW' ? 'LOW' : (cmd === 'MID' ? 'MID' : (cmd === 'HIGH' ? 'HIGH' : null)));
      var estRpm = previewDuty <= 0 ? 0 : Math.round((previewDuty / 100) * 3000);
      if (arduinoSerial.isConnected()) {
        updateFanUI(mode || fanState.mode, previewDuty, fanState.rpm);
        appendLog('tx', 'TX> ' + cmd);
        arduinoSerial.sendLine(cmd);
      } else {
        updateFanUI(mode || fanState.mode, previewDuty, estRpm);
        appendLog('sys', '[미리보기] ' + (MODE_KR[mode] || cmd) + ' ' + previewDuty + '% (상단 아두이노 미연결)');
      }
    }

    arduinoSerial.onState(function (status, text) {
      if (status === 'connected') setConnBadge('연결됨 · Uno 9600', 'connected');
      else if (status === 'busy' || status === 'boot') setConnBadge(text, 'busy');
      else if (status === 'error') setConnBadge('연결 실패', '');
      else {
        setConnBadge('미연결 · 미리보기', '');
        updateFanUI(fanState.mode, fanState.duty, 0);
      }
    });

    arduinoSerial.onLine(function (s) {
      if (s.indexOf('READY,') === 0) {
        appendLog('rx', 'RX< ' + s);
        updateFanUI('OFF', 0, 0);
        return;
      }
      if (s.indexOf('ACK,') === 0 || s.indexOf('STAT,') === 0) {
        var mm = s.match(/MODE=([A-Z]+)/);
        var dm = s.match(/DUTY=(\d+)/);
        var rm = s.match(/RPM=(\d+)/);
        var r1 = s.match(/RPM1=(\d+)/);
        var r2 = s.match(/RPM2=(\d+)/);
        var r3 = s.match(/RPM3=(\d+)/);
        var subEl = pop.querySelector('.fan-stat-sub');
        if (subEl && r1 && r2 && r3) {
          subEl.textContent = 'F1: ' + r1[1] + ' · F2: ' + r2[1] + ' · F3: ' + r3[1] + ' RPM';
        }
        if (s.indexOf('ACK,') === 0) appendLog('rx', 'RX< ' + s);
        updateFanUI(mm ? mm[1] : fanState.mode, dm ? Number(dm[1]) : fanState.duty, rm ? Number(rm[1]) : fanState.rpm);
        return;
      }
      if (circuitHasFan()) appendLog('rx', 'RX< ' + s);
    });

    btnToggle.addEventListener('click', function () {
      if (!circuitHasFan()) return;
      var open = pop.hidden;
      pop.hidden = !open;
      $('popover-c-guide').hidden = true;
      $('popover-c-drc').hidden = true;
      btnToggle.classList.toggle('active', open);
      $('btn-c-guide').classList.remove('active');
      $('btn-c-drc').classList.remove('active');
      if (open) circuit.clearIssues();
    });
    btnClose.addEventListener('click', function () {
      pop.hidden = true;
      btnToggle.classList.remove('active');
    });
    spdBtns.forEach(function (b) {
      b.addEventListener('click', function () {
        sendFanCommand(b.dataset.fanCmd, Number(b.dataset.duty) || 0);
      });
    });
    slider.addEventListener('input', function () {
      var pct = Number(slider.value) || 0;
      var estRpm = pct <= 0 ? 0 : Math.round((pct / 100) * 3000);
      updateFanUI(pct <= 0 ? 'OFF' : (pct < 45 ? 'LOW' : (pct < 80 ? 'MID' : 'HIGH')), pct, arduinoSerial.isConnected() ? fanState.rpm : estRpm);
    });
    slider.addEventListener('change', function () {
      var pct = Number(slider.value) || 0;
      sendFanCommand('DUTY:' + pct, pct);
    });

    if (!('serial' in navigator)) {
      hint.textContent = 'Web Serial 제어는 Chrome/Edge에서 지원됩니다. (현재 미리보기 모드로 동작)';
    }
    updateFanUI('OFF', 0, 0);
    appendLog('sys', '준비 완료 — 상단 [🔌 아두이노 연결]로 COM 포트를 선택하세요.');
  })();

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
      boardId: wsStore.activeId,
      boardName: getBoardDisplayName(wsStore.activeId),
      exportedAt: new Date().toISOString(),
      items: editor.getItems(),
      circuit: circuit.exportData()
    };
    var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    var safePrefix = 'cleanroom_cad';
    if (wsStore.activeId === 'empty_workbench' && wsStore.emptyBoardName) {
      safePrefix = 'cleanroom_' + wsStore.emptyBoardName.replace(/[\\/:*?"<>|\s]+/g, '_');
    }
    a.download = safePrefix + '_' + new Date().toISOString().slice(0, 10) + '.json';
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
          if (wsStore.activeId === 'empty_workbench' && json.boardName) {
            var importedName = String(json.boardName).replace(/^빈 작업판\s*·\s*/, '').trim();
            if (importedName && importedName !== '빈 작업판') {
              wsStore.emptyBoardName = importedName;
              syncBoardSelectorUI();
            }
          }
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

  /* ===== 4-Board Workspace Store & Template Switch ===== */
  var WS_STORE_KEY = 'cr_studio_ws_v1';
  var WS_TPL_VER = '20261229_3';
  var PMG7_HOLE_FIX_VER = '20261229_1';
  var P12PRO_EMPTY_CIRCUIT_VER = '20261229_3';
  var FAN_BOARD_UNO_VER = '20261229_3';
  var DUST_SENSORS_UNO_VER = '20261230_2';
  var SDP810_PI_UNO_VER = '20261231_3';
  var CLEANROOM_LAYOUT_VER = '20270102_v62_sensors';
  var CLEAN_SENSOR_REMOVAL_VER = '20261230_bh1750';
  var SDP_EXTERNAL_VER = '20261230_sdp_external';
  var SENSOR_SYNC_VER = '20261231_colleague_struct_v53';
  var COLLEAGUE_SHAPE_VER = '20261231_shape_v53';
  var COLLEAGUE_BACKUP_KEY = 'cr_studio_colleague_backup_v1';
  var LAYOUT_BACKUP_KEY = 'cr_studio_layout_backup_v1';
  var WIRED_MODEL_VER = '20270102_1';
  var WIRED_BACKUP_KEY = 'cr_studio_wired_backup_v1';
  var WIRED_BOARD_ID = 'my_full_model_wired';
  var LAYOUT_BOARD_IDS = ['my_full_model', 'my_full_model_wired', 'clean_zone'];
  var VALID_BOARD_IDS = ['colleague_sync', 'my_full_model', 'my_full_model_wired', 'clean_zone', 'uno_fan_board', 'uno_dust_sensors', 'uno_sdp810_pi', 'empty_workbench'];
  var wsReady = false;
  var wsStore = null;
  var emptyModalMode = 'switch';

  function migratePmg7HoleOrientation(boards) {
    if (!boards || typeof boards !== 'object') return;
    if (Array.isArray(boards.my_full_model)) {
      boards.my_full_model.forEach(function (it) {
        if (it && it.id === 's_pmg7' && it.kind === 'pm_g7' && Number(it.ry) === 90 && Math.abs(Number(it.z) - (-9.4)) < 0.05) {
          it.z = -10.85;
          it.ry = 180;
          it.memo = '실내 청정구역 · 흡기/배기구 및 P3 점퍼핀(+Z) 전방 개방';
        }
      });
    }
    if (Array.isArray(boards.clean_zone)) {
      boards.clean_zone.forEach(function (it) {
        if (it && it.id === 'cw_pm' && it.kind === 'pm_g7' && Number(it.ry) === 90 && Math.abs(Number(it.z) - (-6.4)) < 0.05) {
          it.z = -7.85;
          it.ry = 180;
          it.memo = '흡기/배기구 및 P3 점퍼핀(+Z) 챔버 중앙 개방';
        }
      });
    }
    if (Array.isArray(boards.colleague_sync)) {
      boards.colleague_sync.forEach(function (it) {
        if (it && it.kind === 'pm_g7' && Number(it.ry) === 90) {
          it.ry = 180;
          if (typeof it.memo === 'string') {
            it.memo = it.memo.replace(
              '흡기/배기구(+Z) 청정구역 전방 개방 · 어댑터(-Z) 뒷벽 방향',
              '흡기/배기구 및 P3 점퍼핀(+Z) 청정구역 전방 개방'
            );
          }
        }
      });
    }
  }

  function removeRetiredCleanSensors(boards) {
    if (!boards || typeof boards !== 'object') return;
    LAYOUT_BOARD_IDS.forEach(function (id) {
      if (!Array.isArray(boards[id])) return;
      boards[id] = boards[id].filter(function (it) { return !it || it.kind !== 'bh1750'; });
    });
  }

  function moveSdpOutsideCleanZone(boards) {
    if (!boards || typeof boards !== 'object') return;
    var poseKeys = ['x', 'y', 'z', 'sx', 'sy', 'sz', 'rx', 'ry', 'rz', 'portSpec', 'wireCap', 'memo'];
    [['my_full_model', 'w_front_b'], ['clean_zone', 'cw_front']].forEach(function (b) {
      var list = boards[b[0]];
      if (!Array.isArray(list)) return;
      var tpl = CRStudio.Templates.get(b[0]);
      var ref = tpl.filter(function (it) { return it.kind === 'sdp810'; })[0];
      var sensor = ref && list.filter(function (it) { return it && it.id === ref.id && it.kind === 'sdp810'; })[0];
      if (!sensor || sensor.portSpec === ref.portSpec) return;
      poseKeys.forEach(function (k) { sensor[k] = ref[k]; });
      var refPanel = tpl.filter(function (it) { return it.id === b[1]; })[0];
      var panel = list.filter(function (it) { return it && it.id === b[1]; })[0];
      if (refPanel && panel && Array.isArray(refPanel.cutouts) && refPanel.cutouts[0]) {
        var hole = Object.assign({}, refPanel.cutouts[0]);
        hole.u = round(refPanel.x + hole.u - (Number(panel.x) || 0), 3);
        hole.v = round(refPanel.y + hole.v - (Number(panel.y) || 0), 3);
        panel.cutouts = (Array.isArray(panel.cutouts) ? panel.cutouts : []).filter(function (c) { return c && c.id !== hole.id; });
        panel.cutouts.push(hole);
      }
      tpl.forEach(function (it) {
        if (!it.sdpKit) return;
        if (list.some(function (cur) { return cur && cur.id === it.id; })) return;
        list.push(JSON.parse(JSON.stringify(it)));
      });
    });
  }

  function getDefaultCircuitForBoard(boardId) {
    if (boardId === 'colleague_sync') {
      var prCol = CP.getCircuitPreset && CP.getCircuitPreset('colleague_v46_full');
      var builtCol = prCol ? prCol.build() : CP.createDefaultCircuit();
      return {
        presetId: prCol ? prCol.id : 'default_starter',
        nodes: JSON.parse(JSON.stringify(builtCol.nodes || [])),
        wires: JSON.parse(JSON.stringify(builtCol.wires || []))
      };
    }
    if (boardId === WIRED_BOARD_ID) {
      var prWired = CP.getCircuitPreset && CP.getCircuitPreset('colleague_v62_full');
      var builtWired = prWired ? prWired.build() : CP.createDefaultCircuit();
      return {
        presetId: prWired ? prWired.id : 'default_starter',
        nodes: JSON.parse(JSON.stringify(builtWired.nodes || [])),
        wires: JSON.parse(JSON.stringify(builtWired.wires || []))
      };
    }
    if (boardId === 'uno_sdp810_pi') {
      var prSdp = CP.getCircuitPreset && CP.getCircuitPreset('uno_sdp810_pi');
      var builtSdp = prSdp ? prSdp.build() : CP.createDefaultCircuit();
      return {
        presetId: 'uno_sdp810_pi',
        nodes: JSON.parse(JSON.stringify(builtSdp.nodes || [])),
        wires: JSON.parse(JSON.stringify(builtSdp.wires || []))
      };
    }
    if (boardId === 'uno_dust_sensors') {
      var prDust = CP.getCircuitPreset && CP.getCircuitPreset('uno_dust_sensors');
      var builtDust = prDust ? prDust.build() : CP.createDefaultCircuit();
      return {
        presetId: 'uno_dust_sensors',
        nodes: JSON.parse(JSON.stringify(builtDust.nodes || [])),
        wires: JSON.parse(JSON.stringify(builtDust.wires || []))
      };
    }
    if (boardId === 'uno_fan_board') {
      var prFb = CP.getCircuitPreset && CP.getCircuitPreset('uno_fan_board_12v');
      var builtFb = prFb ? prFb.build() : CP.createDefaultCircuit();
      return {
        presetId: 'uno_fan_board_12v',
        nodes: JSON.parse(JSON.stringify(builtFb.nodes || [])),
        wires: JSON.parse(JSON.stringify(builtFb.wires || []))
      };
    }
    if (boardId === 'empty_workbench') {
      var pr = CP.getCircuitPreset && CP.getCircuitPreset('uno_p12pro_test');
      var built = pr ? pr.build() : CP.createDefaultCircuit();
      return {
        presetId: 'uno_p12pro_test',
        nodes: JSON.parse(JSON.stringify(built.nodes || [])),
        wires: JSON.parse(JSON.stringify(built.wires || []))
      };
    }
    var local = circuit.loadFromLocal && circuit.loadFromLocal();
    if (local && Array.isArray(local.nodes) && local.nodes.length && local.presetId !== 'uno_p12pro_test' && local.presetId !== 'uno_fan_board_12v' && local.presetId !== 'uno_dust_sensors' && local.presetId !== 'uno_sdp810_pi' && !/^colleague_/.test(local.presetId || '')) {
      return {
        presetId: local.presetId || 'default_starter',
        nodes: JSON.parse(JSON.stringify(local.nodes)),
        wires: JSON.parse(JSON.stringify(local.wires || []))
      };
    }
    var def = CP.createDefaultCircuit();
    return {
      presetId: 'default_starter',
      nodes: JSON.parse(JSON.stringify(def.nodes || [])),
      wires: JSON.parse(JSON.stringify(def.wires || []))
    };
  }

  function backupLayoutBoards(boards, fromVer) {
    var saved = {};
    LAYOUT_BOARD_IDS.forEach(function (id) {
      if (Array.isArray(boards[id]) && boards[id].length) saved[id] = boards[id];
    });
    if (!Object.keys(saved).length) return true;
    try {
      var list = JSON.parse(localStorage.getItem(LAYOUT_BACKUP_KEY) || '[]');
      if (!Array.isArray(list)) list = [];
      list.push({ savedAt: new Date().toISOString(), fromVer: fromVer || 'before', toVer: CLEANROOM_LAYOUT_VER, boards: saved });
      localStorage.setItem(LAYOUT_BACKUP_KEY, JSON.stringify(list));
      return true;
    } catch (e) {
      return false;
    }
  }

  function refreshColleagueBoard(store, fromVer, toVer) {
    try {
      localStorage.setItem(COLLEAGUE_BACKUP_KEY, JSON.stringify({
        savedAt: new Date().toISOString(),
        fromVer: fromVer || 'before',
        toVer: toVer,
        board: store.boards.colleague_sync || null,
        circuit: store.circuits.colleague_sync || null
      }));
    } catch (e) { /* storage quota ignore */ }
    delete store.boards.colleague_sync;
    store.circuits.colleague_sync = getDefaultCircuitForBoard('colleague_sync');
  }

  function refreshWiredBoard(store, fromVer) {
    if (!store.boards[WIRED_BOARD_ID] && !store.circuits[WIRED_BOARD_ID]) return true;
    try {
      localStorage.setItem(WIRED_BACKUP_KEY, JSON.stringify({
        savedAt: new Date().toISOString(),
        fromVer: fromVer || 'before',
        toVer: WIRED_MODEL_VER,
        board: store.boards[WIRED_BOARD_ID] || null,
        circuit: store.circuits[WIRED_BOARD_ID] || null
      }));
    } catch (e) { return false; }
    delete store.boards[WIRED_BOARD_ID];
    delete store.circuits[WIRED_BOARD_ID];
    return true;
  }

  function syncWallElevChips(boardId) {
    var levels = LAYOUT_BOARD_IDS.indexOf(boardId) !== -1 ? CRStudio.CleanroomDesign.elevations() : [0, 6, 28, 35];
    document.querySelectorAll('#wall-elev-chips button').forEach(function (b, i) {
      if (levels[i] === undefined) return;
      b.dataset.elev = String(levels[i]);
      b.textContent = String(round(levels[i], 1));
      b.classList.toggle('active', i === 0);
    });
    editor.setWallDrawConfig({ elevation: 0 });
  }

  function loadWorkspaceStore() {
    var colVer = (CRStudio.Templates.getColleagueVersion && CRStudio.Templates.getColleagueVersion()) || 'v4.7';
    var store = {
      v: 1,
      tplVer: WS_TPL_VER,
      pmg7HoleFixVer: PMG7_HOLE_FIX_VER,
      p12ProEmptyCircuitVer: P12PRO_EMPTY_CIRCUIT_VER,
      fanBoardUnoVer: FAN_BOARD_UNO_VER,
      wiredModelVer: WIRED_MODEL_VER,
      dustSensorsUnoVer: DUST_SENSORS_UNO_VER,
      sdp810PiUnoVer: SDP810_PI_UNO_VER,
      layoutVer: CLEANROOM_LAYOUT_VER,
      cleanSensorRemovalVer: CLEAN_SENSOR_REMOVAL_VER,
      sdpExternalVer: SDP_EXTERNAL_VER,
      sensorSyncVer: SENSOR_SYNC_VER,
      colleagueVer: colVer,
      colleagueShapeVer: COLLEAGUE_SHAPE_VER,
      activeId: 'colleague_sync',
      emptyBoardName: '',
      boards: {},
      circuits: {}
    };
    try {
      var raw = localStorage.getItem(WS_STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          if (VALID_BOARD_IDS.indexOf(parsed.activeId) !== -1) store.activeId = parsed.activeId;
          if (typeof parsed.emptyBoardName === 'string') store.emptyBoardName = parsed.emptyBoardName;
          if (parsed.boards && typeof parsed.boards === 'object') store.boards = parsed.boards;
          if (parsed.circuits && typeof parsed.circuits === 'object') store.circuits = parsed.circuits;
          if (parsed.layoutVer !== CLEANROOM_LAYOUT_VER) {
            if (backupLayoutBoards(store.boards, parsed.layoutVer)) {
              LAYOUT_BOARD_IDS.forEach(function (id) { delete store.boards[id]; });
            } else {
              store.layoutVer = parsed.layoutVer || '';
            }
          }
          if (parsed.colleagueVer !== colVer || parsed.colleagueShapeVer !== COLLEAGUE_SHAPE_VER) {
            refreshColleagueBoard(store, parsed.colleagueVer, colVer);
          }
          if (parsed.tplVer !== WS_TPL_VER) {
            delete store.boards.colleague_sync;
            delete store.boards.my_full_model;
            delete store.boards.clean_zone;
          }
          if (parsed.pmg7HoleFixVer !== PMG7_HOLE_FIX_VER) {
            migratePmg7HoleOrientation(store.boards);
          }
          if (parsed.cleanSensorRemovalVer !== CLEAN_SENSOR_REMOVAL_VER) {
            removeRetiredCleanSensors(store.boards);
          }
          var refreshedSensors = false;
          if (parsed.sensorSyncVer !== SENSOR_SYNC_VER) {
            if (backupLayoutBoards(store.boards, 'before_sensor_sync')) {
              delete store.boards.my_full_model;
              delete store.boards.clean_zone;
              refreshedSensors = true;
            } else {
              store.sensorSyncVer = parsed.sensorSyncVer || '';
            }
          }
          if (!refreshedSensors && parsed.sdpExternalVer !== SDP_EXTERNAL_VER) {
            if (backupLayoutBoards(store.boards, 'before_sdp_external')) {
              moveSdpOutsideCleanZone(store.boards);
            } else {
              store.sdpExternalVer = parsed.sdpExternalVer || '';
            }
          }
          if (parsed.p12ProEmptyCircuitVer !== P12PRO_EMPTY_CIRCUIT_VER) {
            store.circuits.empty_workbench = getDefaultCircuitForBoard('empty_workbench');
          }
          if (parsed.wiredModelVer !== WIRED_MODEL_VER) {
            if (!refreshWiredBoard(store, parsed.wiredModelVer)) store.wiredModelVer = parsed.wiredModelVer || '';
          }
          if (parsed.fanBoardUnoVer !== FAN_BOARD_UNO_VER) {
            store.circuits.uno_fan_board = getDefaultCircuitForBoard('uno_fan_board');
          }
          if (parsed.dustSensorsUnoVer !== DUST_SENSORS_UNO_VER) {
            store.circuits.uno_dust_sensors = getDefaultCircuitForBoard('uno_dust_sensors');
          }
          if (parsed.sdp810PiUnoVer !== SDP810_PI_UNO_VER) {
            store.circuits.uno_sdp810_pi = getDefaultCircuitForBoard('uno_sdp810_pi');
          }
        }
      }
    } catch (e) { /* storage unavailable */ }
    if (!store.circuits.uno_fan_board) {
      store.circuits.uno_fan_board = getDefaultCircuitForBoard('uno_fan_board');
    }
    if (!store.circuits.uno_dust_sensors) {
      store.circuits.uno_dust_sensors = getDefaultCircuitForBoard('uno_dust_sensors');
    }
    if (!store.circuits.uno_sdp810_pi) {
      store.circuits.uno_sdp810_pi = getDefaultCircuitForBoard('uno_sdp810_pi');
    }
    if (!store.circuits.empty_workbench) {
      store.circuits.empty_workbench = getDefaultCircuitForBoard('empty_workbench');
    }
    store.tplVer = WS_TPL_VER;
    store.pmg7HoleFixVer = PMG7_HOLE_FIX_VER;
    store.p12ProEmptyCircuitVer = P12PRO_EMPTY_CIRCUIT_VER;
    store.fanBoardUnoVer = FAN_BOARD_UNO_VER;
    store.dustSensorsUnoVer = DUST_SENSORS_UNO_VER;
    store.sdp810PiUnoVer = SDP810_PI_UNO_VER;
    store.colleagueVer = colVer;
    store.colleagueShapeVer = COLLEAGUE_SHAPE_VER;
    return store;
  }

  function saveWorkspaceStore() {
    if (!wsStore) return;
    try {
      localStorage.setItem(WS_STORE_KEY, JSON.stringify(wsStore));
    } catch (e) { /* storage quota ignore */ }
  }

  function getBoardDisplayName(id) {
    if (id === 'colleague_sync') return '동료분 동기화 모델';
    if (id === 'my_full_model') return '내 모델 (전체)';
    if (id === WIRED_BOARD_ID) return '내 모델 전체 (점퍼선 고려 버전)';
    if (id === 'clean_zone') return '청정 구역';
    if (id === 'uno_fan_board') return '12V 팬보드 · 우노 연결';
    if (id === 'uno_dust_sensors') return '미세먼지 2종 · 우노 연결';
    if (id === 'uno_sdp810_pi') return '차압 센서(SDP810) · 우노 연결';
    if (id === 'empty_workbench') {
      return wsStore && wsStore.emptyBoardName ? ('빈 작업판 · ' + wsStore.emptyBoardName) : '빈 작업판';
    }
    return '동료분 동기화 모델';
  }

  function syncBoardSelectorUI() {
    var sel = $('sel-template');
    if (!sel) return;
    for (var i = 0; i < sel.options.length; i++) {
      if (sel.options[i].value === 'empty_workbench') {
        sel.options[i].textContent = getBoardDisplayName('empty_workbench');
      }
    }
    sel.value = wsStore.activeId;
    var btnManage = $('btn-board-manage');
    if (btnManage) btnManage.hidden = (wsStore.activeId !== 'empty_workbench');
  }

  function switchToBoard(id, options) {
    options = options || {};
    if (VALID_BOARD_IDS.indexOf(id) === -1) id = 'colleague_sync';
    wsStore.circuits = wsStore.circuits || {};
    if (!options.initial && wsReady) {
      wsStore.boards[wsStore.activeId] = JSON.parse(JSON.stringify(editor.getItems() || []));
      var prevExp = circuit.exportData();
      wsStore.circuits[wsStore.activeId] = {
        presetId: circuit.activePresetId || 'default_starter',
        nodes: prevExp.nodes,
        wires: prevExp.wires
      };
    }
    wsStore.activeId = id;
    if (id === 'empty_workbench' && options.customName !== undefined) {
      wsStore.emptyBoardName = String(options.customName).trim();
    }
    var savedItems = wsStore.boards[id];
    var items;
    if (options.forceFresh || !Array.isArray(savedItems) || savedItems.length === 0) {
      items = CRStudio.Templates.get(id);
      wsStore.boards[id] = JSON.parse(JSON.stringify(items));
    } else {
      items = JSON.parse(JSON.stringify(savedItems));
    }
    var savedCircuit = wsStore.circuits[id];
    if (options.forceFresh || !savedCircuit || !Array.isArray(savedCircuit.nodes)) {
      savedCircuit = getDefaultCircuitForBoard(id);
      wsStore.circuits[id] = JSON.parse(JSON.stringify(savedCircuit));
    }
    wsReady = false;
    syncWallElevChips(id);
    editor.setWorkplaneY(0);
    editor.loadItems(items, false);
    editor.setView('iso');
    syncViewCubeFromCamera(editor.camera);
    circuit.guideIdx = 0;
    circuit.loadData(savedCircuit, false);
    if ($('sel-circuit-preset')) {
      $('sel-circuit-preset').value = circuit.activePresetId || 'default_starter';
    }
    wsReady = true;
    saveWorkspaceStore();
    syncBoardSelectorUI();
    syncFanControlVisibility();
    syncWireUI();
    if (state.ws === 'circuit') renderCatalog();
    if (typeof serialEasyView !== 'undefined' && serialEasyView.syncDefaultTab) {
      serialEasyView.syncDefaultTab(true);
    }
    if (!options.initial && (id === 'uno_fan_board' || id === 'uno_dust_sensors' || id === 'uno_sdp810_pi') && state.ws !== 'circuit') {
      setWorkspace('circuit');
    }
    if (state.ws === '3d') {
      editor.resize();
    } else if (state.ws === 'circuit') {
      if ((id === 'uno_fan_board' || id === 'uno_dust_sensors' || id === 'uno_sdp810_pi') && $('popover-c-guide')) {
        if ($('popover-c-fan')) {
          $('popover-c-fan').hidden = true;
          $('btn-c-fan').classList.remove('active');
        }
        if ($('popover-c-drc')) {
          $('popover-c-drc').hidden = true;
          $('btn-c-drc').classList.remove('active');
        }
        $('popover-c-guide').hidden = false;
        $('btn-c-guide').classList.add('active');
        circuit.setGuideState(true, 'all', 0);
        renderGuideContent();
      }
      if (!options.initial && id === 'uno_sdp810_pi' && window.innerWidth >= 1120 && $('popover-serial') && $('btn-serial-monitor')) {
        $('popover-serial').hidden = false;
        $('btn-serial-monitor').classList.add('active');
      } else if (id === 'empty_workbench' && circuitHasFan() && $('popover-c-fan') && $('popover-c-guide').hidden && $('popover-c-drc').hidden) {
        $('popover-c-fan').hidden = false;
        $('btn-c-fan').classList.add('active');
      }
      setTimeout(function () { circuit.fitView(); }, 20);
    }
    if ($('popover-c-guide') && !$('popover-c-guide').hidden) {
      renderGuideContent();
    }
    if ($('popover-c-drc') && !$('popover-c-drc').hidden) {
      runCircuitDRCUI();
    }
    if (!options.initial) {
      setStatus('"' + getBoardDisplayName(id) + '" 작업판을 열었습니다.');
    }
  }

  function openEmptyBoardModal(mode) {
    emptyModalMode = mode || 'switch';
    var inp = $('inp-empty-board-name');
    var btnCont = $('btn-empty-continue');
    var btnNew = $('btn-empty-start-new');
    var titleEl = $('empty-board-modal-title');
    var descEl = $('empty-board-modal-desc');
    var hasExisting = Array.isArray(wsStore.boards.empty_workbench) &&
      (wsStore.boards.empty_workbench.length > 1 || Boolean(wsStore.emptyBoardName));

    inp.value = wsStore.emptyBoardName || '';
    if (emptyModalMode === 'manage') {
      titleEl.textContent = '빈 작업판 이름 설정';
      descEl.textContent = '작업판 이름을 바꾸거나, 현재 작업을 비우고 새 빈 작업판으로 다시 시작할 수 있습니다.';
      btnCont.hidden = false;
      btnCont.textContent = '이름 저장';
      btnNew.textContent = '새로 비우고 시작';
    } else {
      titleEl.textContent = '빈 작업판 열기';
      descEl.textContent = hasExisting
        ? '이전에 작업하던 빈 작업판이 있습니다. 이어서 열거나, 이름을 정해 새로 시작할 수 있습니다.'
        : '새로 작업할 빈 작업판의 이름을 입력하세요. (비워 두면 "빈 작업판"으로 표시됩니다)';
      btnCont.hidden = !hasExisting;
      btnCont.textContent = '기존 작업 이어서 열기';
      btnNew.textContent = hasExisting ? '새로 비우고 시작' : '이 이름으로 시작';
    }
    $('modal-empty-board').hidden = false;
    setTimeout(function () { inp.focus(); inp.select(); }, 20);
  }

  function closeEmptyBoardModal() {
    $('modal-empty-board').hidden = true;
    syncBoardSelectorUI();
  }

  $('sel-template').addEventListener('change', function () {
    var id = $('sel-template').value;
    if (id === 'empty_workbench') {
      openEmptyBoardModal('switch');
      return;
    }
    switchToBoard(id);
  });

  $('btn-board-manage').addEventListener('click', function () {
    openEmptyBoardModal('manage');
  });

  $('close-empty-board').addEventListener('click', closeEmptyBoardModal);
  $('btn-empty-cancel').addEventListener('click', closeEmptyBoardModal);

  $('btn-empty-continue').addEventListener('click', function () {
    var name = $('inp-empty-board-name').value.trim();
    $('modal-empty-board').hidden = true;
    if (emptyModalMode === 'manage') {
      wsStore.emptyBoardName = name;
      saveWorkspaceStore();
      syncBoardSelectorUI();
      setStatus('작업판 이름을 "' + getBoardDisplayName('empty_workbench') + '"(으)로 저장했습니다.');
    } else {
      switchToBoard('empty_workbench', { forceFresh: false, customName: name });
    }
  });

  $('btn-empty-start-new').addEventListener('click', function () {
    var name = $('inp-empty-board-name').value.trim();
    $('modal-empty-board').hidden = true;
    switchToBoard('empty_workbench', { forceFresh: true, customName: name });
  });

  $('inp-empty-board-name').addEventListener('keydown', function (ev) {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      if (emptyModalMode === 'manage') $('btn-empty-continue').click();
      else $('btn-empty-start-new').click();
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      closeEmptyBoardModal();
    }
  });

  /* ===== Modal Backdrop Close & Beginner-Friendly Keyboard Shortcuts ===== */
  document.querySelectorAll('.modal-backdrop').forEach(function (bd) {
    bd.addEventListener('click', function (ev) {
      if (ev.target === bd) {
        if (bd.id === 'modal-empty-board') closeEmptyBoardModal();
        else bd.hidden = true;
      }
    });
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
      if (!$('modal-empty-board').hidden) { closeEmptyBoardModal(); return; }
      if (!$('modal-code').hidden) { $('modal-code').hidden = true; return; }
      if (!$('modal-help').hidden) { $('modal-help').hidden = true; return; }
      if (state.ws === 'circuit') { circuit.cancelPendingPin(); }
      else { editor.clearDropPreview(); editor.setMode('select'); }
    } else if (ev.key === ']') {
      setDrawerOpen(!state.drawerOpen);
    } else if (ev.key === 'Delete' || ev.key === 'Backspace') {
      if (state.ws === 'circuit') circuit.deleteSelected(); else editor.deleteSelected();
    } else if (state.ws === 'circuit') {
      if (k === 'r') circuit.rotateSelected();
    } else if (state.ws === '3d') {
      var mult = ev.shiftKey ? 5 : 1;
      if (ev.key === 'ArrowLeft') { ev.preventDefault(); editor.nudgeSelected(-1, 0, 0, mult); }
      else if (ev.key === 'ArrowRight') { ev.preventDefault(); editor.nudgeSelected(1, 0, 0, mult); }
      else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        if (ev.ctrlKey || ev.metaKey) editor.nudgeSelected(0, 0, 1, mult);
        else editor.nudgeSelected(0, 1, 0, mult);
      } else if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        if (ev.ctrlKey || ev.metaKey) editor.nudgeSelected(0, 0, -1, mult);
        else editor.nudgeSelected(0, -1, 0, mult);
      } else if (ev.key === 'PageUp') { ev.preventDefault(); editor.nudgeSelected(0, 0, 1, mult); }
      else if (ev.key === 'PageDown') { ev.preventDefault(); editor.nudgeSelected(0, 0, -1, mult); }
      else if (k === 'enter' && editor.mode === 'pipe_draw') editor.finishPipeDraw();
      else if (k === 'd') editor.dropSelectedToFloor();
      else if (k === 'v') editor.setMode('select');
      else if (k === 'b') editor.setMode('wall_draw');
      else if (k === 's') editor.setMode('surface_snap');
      else if (k === 'p') editor.setMode('pipe_draw');
      else if (k === 'm') editor.setMode('measure');
      else if (k === 'f') editor.setView('focus');
      else if (editor.gizmoStyle === 'cad') {
        if (k === 'w') {
          document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'translate'); });
          editor.setTransformMode('translate');
        } else if (k === 'e') {
          document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'rotate'); });
          editor.setTransformMode('rotate');
        } else if (k === 'r') {
          document.querySelectorAll('#gizmo-group button').forEach(function (x) { x.classList.toggle('active', x.dataset.tmode === 'scale'); });
          editor.setTransformMode('scale');
        }
      }
    }
  });

  /* ===== Initial Load ===== */
  initCategoryDropdown();
  renderCatalog();
  wsStore = loadWorkspaceStore();
  switchToBoard(wsStore.activeId, { initial: true });
  syncFanControlVisibility();
  syncViewCubeFromCamera(editor.camera);
  updateHintBar(editor.mode, null);
  syncUndoRedo();
})(window);
