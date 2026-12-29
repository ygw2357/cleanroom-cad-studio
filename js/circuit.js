/* 클린룸 하드웨어 CAD 스튜디오 — 2D 회로 배선 에디터 (Tinkercad Circuits 스타일) */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var CP = CRStudio.CircuitParts;
  var STORAGE_KEY = 'cr_circuit_state_v1';
  var GUIDE_KEY = 'cr_circuit_guide_v1';
  var SVG_NS = 'http://www.w3.org/2000/svg';
  var MAX_HISTORY = 50;

  function el(tag, attrs, parent) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        node.setAttribute(k, String(attrs[k]));
      });
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  function clone(obj) { return JSON.parse(JSON.stringify(obj)); }
  function snap10(v) { return Math.round(v / 10) * 10; }

  CRStudio.CircuitEditor = function (container, callbacks) {
    this.container = container;
    this.cb = callbacks || {};

    this.nodes = [];
    this.wires = [];
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.wireColor = '#e03131';
    this.wireStyle = 'curved';
    this.showLabels = true;
    this.pendingPin = null; // { nodeId, pinId }
    this.guideActive = false;
    this.guideMode = 'all'; // 'all' | 'step'
    this.guideIdx = 0;
    this.guideDone = this._loadGuideDone();
    this.activePresetId = 'default_starter';
    this.drcIssues = [];

    this.view = { x: 40, y: 30, scale: 0.92 };
    this._history = [];
    this._histIdx = -1;
    this._drag = null;
    this._pan = null;

    this._initDOM();
    this._initEvents();

    var saved = this.loadFromLocal();
    if (saved && Array.isArray(saved.nodes) && saved.nodes.length) {
      this.loadData(saved, false);
    } else {
      this.loadData(CP.createDefaultCircuit(), false);
    }
  };

  var P = CRStudio.CircuitEditor.prototype;

  P._initDOM = function () {
    this.container.innerHTML = '';
    this.svg = el('svg', { class: 'circuit-svg', width: '100%', height: '100%' }, this.container);

    var defs = el('defs', null, this.svg);
    var pat = el('pattern', { id: 'c-dot-grid', width: '20', height: '20', patternUnits: 'userSpaceOnUse' }, defs);
    el('circle', { cx: '10', cy: '10', r: '1.1', fill: '#cbd5e1' }, pat);
    el('rect', { width: '100%', height: '100%', fill: 'url(#c-dot-grid)' }, this.svg);

    this.rootG = el('g', { class: 'circuit-root' }, this.svg);
    this.nodesLayer = el('g', { class: 'circuit-nodes' }, this.rootG);
    this.wiresLayer = el('g', { class: 'circuit-wires' }, this.rootG);
    this.pinsLayer = el('g', { class: 'circuit-pins' }, this.rootG);
    this.previewLayer = el('g', { class: 'circuit-preview', 'pointer-events': 'none' }, this.rootG);
    this.previewLayer.style.pointerEvents = 'none';

    this.tooltip = document.createElement('div');
    this.tooltip.className = 'pin-tooltip';
    this.tooltip.hidden = true;
    this.container.appendChild(this.tooltip);
  };

  P._clientToWorld = function (cx, cy) {
    var r = this.svg.getBoundingClientRect();
    return {
      x: (cx - r.left - this.view.x) / this.view.scale,
      y: (cy - r.top - this.view.y) / this.view.scale
    };
  };

  P._applyView = function () {
    this.rootG.setAttribute('transform', 'translate(' + this.view.x + ',' + this.view.y + ') scale(' + this.view.scale + ')');
  };

  P._initEvents = function () {
    var self = this;

    this.svg.addEventListener('pointerdown', function (e) {
      if (e.button === 1 || (e.button === 0 && (e.target === self.svg || e.target.getAttribute('fill') === 'url(#c-dot-grid)'))) {
        if (self.pendingPin && e.button === 0) {
          self.cancelPendingPin();
        }
        self._pan = { sx: e.clientX, sy: e.clientY, vx: self.view.x, vy: self.view.y, moved: false };
      }
    });

    window.addEventListener('pointermove', function (e) {
      if (self._pan) {
        var dx = e.clientX - self._pan.sx;
        var dy = e.clientY - self._pan.sy;
        if (dx * dx + dy * dy > 9) self._pan.moved = true;
        self.view.x = self._pan.vx + dx;
        self.view.y = self._pan.vy + dy;
        self._applyView();
        return;
      }
      if (self._drag) {
        var pt = self._clientToWorld(e.clientX, e.clientY);
        var nd = self.getNode(self._drag.id);
        if (!nd) return;
        nd.x = snap10(pt.x + self._drag.ox);
        nd.y = snap10(pt.y + self._drag.oy);
        self._drag.moved = true;
        self.render();
        return;
      }
      if (self.pendingPin) {
        var wp = self._clientToWorld(e.clientX, e.clientY);
        self._drawWirePreview(wp);
      }
    });

    window.addEventListener('pointerup', function () {
      if (self._pan) {
        if (!self._pan.moved) {
          self.selectedNodeId = null;
          self.selectedWireId = null;
          self.render();
          self._emitSelect();
        }
        self._pan = null;
      }
      if (self._drag) {
        var moved = self._drag.moved;
        self._drag = null;
        if (moved) {
          self._pushHistory();
          self._emitChange();
        }
      }
    });

    this.svg.addEventListener('wheel', function (e) {
      e.preventDefault();
      var rect = self.svg.getBoundingClientRect();
      var mx = e.clientX - rect.left;
      var my = e.clientY - rect.top;
      var factor = e.deltaY < 0 ? 1.12 : 0.89;
      var nextScale = Math.max(0.3, Math.min(4.2, self.view.scale * factor));
      var ratio = nextScale / self.view.scale;
      self.view.x = mx - (mx - self.view.x) * ratio;
      self.view.y = my - (my - self.view.y) * ratio;
      self.view.scale = nextScale;
      self._applyView();
    }, { passive: false });

    // Allow dropping parts dragged from right drawer
    this.container.addEventListener('dragover', function (e) { e.preventDefault(); });
    this.container.addEventListener('drop', function (e) {
      e.preventDefault();
      var kind = e.dataTransfer.getData('text/cr-kind');
      if (!kind || !CP.getDef(kind)) return;
      var pt = self._clientToWorld(e.clientX, e.clientY);
      self.addPart(kind, pt.x - 50, pt.y - 40);
    });
  };

  P.getNode = function (id) {
    for (var i = 0; i < this.nodes.length; i++) if (this.nodes[i].id === id) return this.nodes[i];
    return null;
  };
  P.getWire = function (id) {
    for (var i = 0; i < this.wires.length; i++) if (this.wires[i].id === id) return this.wires[i];
    return null;
  };

  P.getPinWorldPos = function (nodeId, pinId) {
    var nd = this.getNode(nodeId);
    if (!nd) return null;
    var def = CP.getDef(nd.kind);
    if (!def) return null;
    var pin = null;
    for (var i = 0; i < def.pins.length; i++) {
      var dp = def.pins[i];
      if (dp.id === pinId || (dp.aliases && dp.aliases.indexOf(pinId) !== -1)) { pin = dp; break; }
    }
    if (!pin) return null;

    var lx = pin.x - def.w / 2;
    var ly = pin.y - def.h / 2;
    if (nd.flipX) lx = -lx;
    var rad = ((Number(nd.rot) || 0) * Math.PI) / 180;
    var cos = Math.cos(rad), sin = Math.sin(rad);
    return {
      x: nd.x + def.w / 2 + lx * cos - ly * sin,
      y: nd.y + def.h / 2 + lx * sin + ly * cos,
      pin: pin,
      node: nd,
      def: def
    };
  };

  P._wirePathD = function (a, b, style) {
    if (style === 'ortho') {
      var mx = (a.x + b.x) / 2;
      return 'M ' + a.x + ' ' + a.y + ' L ' + mx + ' ' + a.y + ' L ' + mx + ' ' + b.y + ' L ' + b.x + ' ' + b.y;
    }
    var dx = Math.abs(b.x - a.x);
    var dy = Math.abs(b.y - a.y);
    var sag = Math.min(90, Math.max(32, (dx + dy) * 0.24));
    var c1x = a.x, c1y = a.y + (a.pin && a.pin.side === 'top' ? -sag * 0.65 : sag * 0.65);
    var c2x = b.x, c2y = b.y + (b.pin && b.pin.side === 'top' ? -sag * 0.65 : sag * 0.65);
    if (a.pin && a.pin.side === 'left') { c1x = a.x - sag * 0.65; c1y = a.y; }
    if (a.pin && a.pin.side === 'right') { c1x = a.x + sag * 0.65; c1y = a.y; }
    if (b.pin && b.pin.side === 'left') { c2x = b.x - sag * 0.65; c2y = b.y; }
    if (b.pin && b.pin.side === 'right') { c2x = b.x + sag * 0.65; c2y = b.y; }
    return 'M ' + a.x + ' ' + a.y + ' C ' + c1x + ' ' + c1y + ', ' + c2x + ' ' + c2y + ', ' + b.x + ' ' + b.y;
  };

  P._clearPreview = function () {
    this.previewLayer.innerHTML = '';
  };

  P.cancelPendingPin = function (silent) {
    if (!this.pendingPin && !this.previewLayer.childNodes.length) return;
    this.pendingPin = null;
    this._clearPreview();
    this.render();
    if (!silent) this._status('준비 완료');
  };

  P._drawWirePreview = function (cursor) {
    this._clearPreview();
    if (!this.pendingPin) return;
    var a = this.getPinWorldPos(this.pendingPin.nodeId, this.pendingPin.pinId);
    if (!a) return;
    var d = this._wirePathD(a, cursor, this.wireStyle);
    el('path', {
      d: d, fill: 'none', stroke: this.wireColor,
      'stroke-width': 3, 'stroke-dasharray': '6 4', 'stroke-linecap': 'round', opacity: 0.85,
      'pointer-events': 'none'
    }, this.previewLayer);
  };

  P.render = function () {
    var self = this;
    this.nodesLayer.innerHTML = '';
    this.wiresLayer.innerHTML = '';
    this.pinsLayer.innerHTML = '';

    var steps = this.getGuideSteps();
    var activeGuideStep = (this.guideActive && this.guideMode === 'step') ? (steps[this.guideIdx] || null) : null;
    var errorWireIds = {};
    this.drcIssues.forEach(function (iss) {
      if (iss.wireId) errorWireIds[iss.wireId] = iss.severity;
    });
    var connectedPinColor = {};
    this.wires.forEach(function (w) {
      connectedPinColor[w.from.node + '::' + w.from.pin] = w.color || '#2f9e44';
      connectedPinColor[w.to.node + '::' + w.to.pin] = w.color || '#2f9e44';
    });

    // 1. Render parts (nodes)
    this.nodes.forEach(function (nd) {
      var def = CP.getDef(nd.kind);
      if (!def) return;
      var cx = nd.x + def.w / 2, cy = nd.y + def.h / 2;
      var tf = 'translate(' + cx + ',' + cy + ') rotate(' + (nd.rot || 0) + ') scale(' + (nd.flipX ? -1 : 1) + ',1) translate(' + (-def.w / 2) + ',' + (-def.h / 2) + ')';
      var g = el('g', {
        class: 'circuit-node' + (nd.id === self.selectedNodeId ? ' selected' : ''),
        transform: tf
      }, self.nodesLayer);

      // Selection halo
      if (nd.id === self.selectedNodeId) {
        el('rect', {
          x: -5, y: -5, width: def.w + 10, height: def.h + 10, rx: 10,
          fill: 'none', stroke: '#0ea5e9', 'stroke-width': 2.2, 'stroke-dasharray': '5 3'
        }, g);
      }

      var artG = el('g', { class: 'node-art' }, g);
      artG.innerHTML = def.svg();
      artG.style.cursor = 'grab';
      artG.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        e.stopPropagation();
        self.selectedNodeId = nd.id;
        self.selectedWireId = null;
        var pt = self._clientToWorld(e.clientX, e.clientY);
        self._drag = { id: nd.id, ox: nd.x - pt.x, oy: nd.y - pt.y, moved: false };
        self.render();
        self._emitSelect();
      });

      // Pins rendered on dedicated top layer (pinsLayer) so wire hit paths never occlude them
      var pinG = el('g', { transform: tf }, self.pinsLayer);
      def.pins.forEach(function (pin) {
        var isPending = self.pendingPin && self.pendingPin.nodeId === nd.id && self.pendingPin.pinId === pin.id;
        var isGuidePin = activeGuideStep && (function () {
          var gw = self.getWire(activeGuideStep.wireId);
          return gw && ((gw.from.node === nd.id && gw.from.pin === pin.id) || (gw.to.node === nd.id && gw.to.pin === pin.id));
        })();

        var isSocket = Boolean(pin.socket || def.socketStyle === 'female_header');
        var isMalePin = pin.pinStyle === 'male_pin';
        var plugColor = connectedPinColor[nd.id + '::' + pin.id];
        var pHit;
        var pHover = null;

        if (isMalePin) {
          // If a jumper wire is plugged onto a male pin, draw a female DuPont connector boot
          if (plugColor) {
            el('rect', {
              x: pin.x - 2.4, y: pin.y - 2.4, width: 4.8, height: 4.8, rx: 0.5,
              fill: '#1a1d21', stroke: '#495057', 'stroke-width': 0.5,
              'pointer-events': 'none'
            }, pinG);
            el('rect', {
              x: pin.x - 1.3, y: pin.y - 1.3, width: 2.6, height: 2.6, rx: 0.3,
              fill: plugColor,
              'pointer-events': 'none'
            }, pinG);
          }

          // Square highlight frame (transparent at rest so metallic male pin shows cleanly)
          pHover = el('rect', {
            x: pin.x - 3.6, y: pin.y - 3.6, width: 7.2, height: 7.2, rx: 1.0,
            'pointer-events': 'none',
            class: 'circuit-pin-socket' + (isPending ? ' is-pending' : '') + (isGuidePin ? ' pulse-pin is-guide' : '')
          }, pinG);

          // Non-overlapping 8.2x8.2 hit target for 2x3 2.54mm male header grid
          pHit = el('rect', {
            x: pin.x - 4.1, y: pin.y - 4.1, width: 8.2, height: 8.2,
            fill: 'transparent', class: 'circuit-pin-hit circuit-pin-socket-hit'
          }, pinG);
        } else if (isSocket) {
          // If a jumper wire is plugged in, draw a realistic DuPont collar + wire-colored tip inside the socket hole
          if (plugColor) {
            el('rect', {
              x: pin.x - 2.1, y: pin.y - 2.1, width: 4.2, height: 4.2, rx: 0.4,
              fill: '#1a1d21', stroke: '#495057', 'stroke-width': 0.5,
              'pointer-events': 'none'
            }, pinG);
            el('rect', {
              x: pin.x - 1.3, y: pin.y - 1.3, width: 2.6, height: 2.6, rx: 0.3,
              fill: plugColor,
              'pointer-events': 'none'
            }, pinG);
          }

          // Square socket highlight frame (transparent at rest so beveled female header shows cleanly)
          pHover = el('rect', {
            x: pin.x - 3.7, y: pin.y - 3.7, width: 7.4, height: 7.4, rx: 0.8,
            'pointer-events': 'none',
            class: 'circuit-pin-socket' + (isPending ? ' is-pending' : '') + (isGuidePin ? ' pulse-pin is-guide' : '')
          }, pinG);

          // Non-overlapping rectangular hit target matching socket pitch
          pHit = el('rect', {
            x: pin.x - 4.1, y: pin.y - 5.5, width: 8.2, height: 11,
            fill: 'transparent', class: 'circuit-pin-hit circuit-pin-socket-hit'
          }, pinG);
        } else {
          // Generous transparent hit target for easy pin-to-pin wiring
          pHit = el('circle', {
            cx: pin.x, cy: pin.y, r: 9,
            fill: 'transparent', class: 'circuit-pin-hit'
          }, pinG);

          el('circle', {
            cx: pin.x, cy: pin.y, r: isPending || isGuidePin ? 6.5 : 5,
            fill: CP.pinColor(pin.role),
            stroke: isPending || isGuidePin ? '#f59f00' : '#ffffff',
            'stroke-width': isPending || isGuidePin ? 2.5 : 1.6,
            'pointer-events': 'none',
            class: 'circuit-pin' + (isGuidePin ? ' pulse-pin' : '')
          }, pinG);
        }

        pHit.style.cursor = 'crosshair';
        pHit.addEventListener('pointerenter', function (e) {
          if (pHover) pHover.classList.add('is-hover');
          self.tooltip.hidden = false;
          self.tooltip.innerHTML = '<strong>' + (nd.label || def.name) + '</strong> · <code>' + pin.label + '</code><br><span>' + pin.voltage + ' · ' + pin.protocol + '</span>';
          self._moveTooltip(e);
        });
        pHit.addEventListener('pointermove', function (e) { self._moveTooltip(e); });
        pHit.addEventListener('pointerleave', function () {
          if (pHover) pHover.classList.remove('is-hover');
          self.tooltip.hidden = true;
        });
        pHit.addEventListener('pointerdown', function (e) {
          if (e.button !== 0) return;
          e.stopPropagation();
          self._handlePinClick(nd.id, pin.id);
        });
      });

      // Non-clickable hover info regions (e.g., ATmega16U2 ICSP, unpopulated JP2 pads)
      if (Array.isArray(def.infoRegions)) {
        def.infoRegions.forEach(function (reg) {
          var rHit = el('rect', {
            x: reg.x, y: reg.y, width: reg.w, height: reg.h, rx: 2,
            class: 'circuit-info-hit'
          }, pinG);
          rHit.addEventListener('pointerenter', function (e) {
            rHit.classList.add('is-hover');
            self.tooltip.hidden = false;
            self.tooltip.innerHTML = '<strong>' + (nd.label || def.name) + '</strong> · <code>' + reg.label + '</code><br><span>' + reg.tooltip + '</span>';
            self._moveTooltip(e);
          });
          rHit.addEventListener('pointermove', function (e) { self._moveTooltip(e); });
          rHit.addEventListener('pointerleave', function () {
            rHit.classList.remove('is-hover');
            self.tooltip.hidden = true;
          });
        });
      }

      // Label above node
      if (self.showLabels) {
        var lblG = el('g', {
          transform: 'translate(' + cx + ',' + (nd.y - 8) + ')'
        }, self.nodesLayer);
        var txt = el('text', {
          x: 0, y: 0, 'text-anchor': 'middle', 'font-size': 11, 'font-weight': 700,
          fill: '#1e293b', class: 'node-label'
        }, lblG);
        txt.textContent = nd.label || def.shortName;
      }
    });

    // 2. Render jumper wires (between nodesLayer and pinsLayer)
    this.wires.forEach(function (w) {
      var a = self.getPinWorldPos(w.from.node, w.from.pin);
      var b = self.getPinWorldPos(w.to.node, w.to.pin);
      if (!a || !b) return;
      var d = self._wirePathD(a, b, w.style || 'curved');
      var isSel = w.id === self.selectedWireId;
      var isGuide = activeGuideStep && activeGuideStep.wireId === w.id;
      var errSev = errorWireIds[w.id];
      var dim = activeGuideStep && !isGuide;

      // Hit path for clicking wires (pins sit above in pinsLayer so pins always win)
      var hit = el('path', {
        d: d, fill: 'none', stroke: 'transparent', 'stroke-width': 10,
        style: 'cursor:pointer'
      }, self.wiresLayer);
      hit.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        e.stopPropagation();
        self.selectedWireId = w.id;
        self.selectedNodeId = null;
        self.render();
        self._emitSelect();
      });

      if (isSel || isGuide || errSev) {
        el('path', {
          d: d, fill: 'none',
          stroke: errSev === 'danger' ? '#ef4444' : (isGuide ? '#f59f00' : '#0ea5e9'),
          'stroke-width': isGuide ? 8 : 7, 'stroke-linecap': 'round', opacity: isGuide ? 0.85 : 0.45,
          'pointer-events': 'none',
          class: isGuide ? 'pulse-wire' : ''
        }, self.wiresLayer);
      }

      el('path', {
        d: d, fill: 'none', stroke: w.color || '#2f9e44',
        'stroke-width': isSel || isGuide ? 3.5 : 2.8,
        'stroke-linecap': 'round',
        opacity: dim ? 0.2 : 0.96,
        'pointer-events': 'none'
      }, self.wiresLayer);
    });

    this._applyView();
  };

  P._moveTooltip = function (e) {
    var r = this.container.getBoundingClientRect();
    this.tooltip.style.left = Math.round(e.clientX - r.left + 12) + 'px';
    this.tooltip.style.top = Math.round(e.clientY - r.top - 10) + 'px';
  };

  P._handlePinClick = function (nodeId, pinId) {
    if (!this.pendingPin) {
      this.pendingPin = { nodeId: nodeId, pinId: pinId };
      this.render();
      this._status('연결할 대상 핀을 클릭하세요 (빈 곳 클릭/Esc로 취소)');
      return;
    }
    if (this.pendingPin.nodeId === nodeId && this.pendingPin.pinId === pinId) {
      this.cancelPendingPin();
      return;
    }
    var from = this.pendingPin;
    var w = {
      id: CRStudio.nextId('cw'),
      from: { node: from.nodeId, pin: from.pinId },
      to: { node: nodeId, pin: pinId },
      color: this.wireColor,
      style: this.wireStyle,
      note: ''
    };
    this.wires.push(w);
    this.pendingPin = null;
    this.selectedWireId = w.id;
    this.selectedNodeId = null;
    this._clearPreview();
    this._pushHistory();
    this.render();
    this._emitChange();
    this._emitSelect();
    this._status('점퍼선 연결 완료: ' + from.pinId + ' → ' + pinId);
  };

  P.addPart = function (kind, x, y) {
    var def = CP.getDef(kind);
    if (!def) return null;
    var nd = {
      id: CRStudio.nextId('cn'),
      kind: kind,
      x: snap10(x !== undefined ? x : 240 + Math.random() * 120),
      y: snap10(y !== undefined ? y : 140 + Math.random() * 100),
      rot: 0,
      flipX: false,
      label: def.name,
      memo: def.badge || ''
    };
    this.nodes.push(nd);
    this.selectedNodeId = nd.id;
    this.selectedWireId = null;
    this._pushHistory();
    this.render();
    this._emitChange();
    this._emitSelect();
    this._status('"' + def.name + '" 회로 부품 배치 완료');
    return nd;
  };

  P.rotateSelected = function () {
    var nd = this.getNode(this.selectedNodeId);
    if (!nd) return;
    nd.rot = ((Number(nd.rot) || 0) + 90) % 360;
    this._pushHistory();
    this.render();
    this._emitChange();
  };

  P.flipSelected = function () {
    var nd = this.getNode(this.selectedNodeId);
    if (!nd) return;
    nd.flipX = !nd.flipX;
    this._pushHistory();
    this.render();
    this._emitChange();
  };

  P.duplicateSelected = function () {
    var nd = this.getNode(this.selectedNodeId);
    if (!nd) return;
    var copy = clone(nd);
    copy.id = CRStudio.nextId('cn');
    copy.x += 40;
    copy.y += 40;
    copy.label = nd.label + ' 복사';
    this.nodes.push(copy);
    this.selectedNodeId = copy.id;
    this._pushHistory();
    this.render();
    this._emitChange();
    this._emitSelect();
  };

  P.deleteSelected = function () {
    if (this.selectedWireId) {
      this.wires = this.wires.filter(function (w) { return w.id !== this.selectedWireId; }, this);
      this.selectedWireId = null;
      this._pushHistory();
      this.render();
      this._emitChange();
      this._emitSelect();
      return;
    }
    if (this.selectedNodeId) {
      var id = this.selectedNodeId;
      this.nodes = this.nodes.filter(function (n) { return n.id !== id; });
      this.wires = this.wires.filter(function (w) { return w.from.node !== id && w.to.node !== id; });
      this.selectedNodeId = null;
      this._pushHistory();
      this.render();
      this._emitChange();
      this._emitSelect();
    }
  };

  P.setWireColor = function (hex) {
    this.wireColor = hex;
    if (this.selectedWireId) {
      var w = this.getWire(this.selectedWireId);
      if (w) {
        w.color = hex;
        this._pushHistory();
        this.render();
        this._emitChange();
      }
    }
  };

  P.setWireStyle = function (style) {
    this.wireStyle = style === 'ortho' ? 'ortho' : 'curved';
    if (this.selectedWireId) {
      var w = this.getWire(this.selectedWireId);
      if (w) {
        w.style = this.wireStyle;
        this._pushHistory();
        this.render();
        this._emitChange();
      }
    }
  };

  P.toggleLabels = function () {
    this.showLabels = !this.showLabels;
    this.render();
    return this.showLabels;
  };

  P.zoomStep = function (factor) {
    var r = this.svg.getBoundingClientRect();
    var mx = r.width / 2, my = r.height / 2;
    var nextScale = Math.max(0.3, Math.min(4.2, this.view.scale * factor));
    var ratio = nextScale / this.view.scale;
    this.view.x = mx - (mx - this.view.x) * ratio;
    this.view.y = my - (my - this.view.y) * ratio;
    this.view.scale = nextScale;
    this._applyView();
  };

  P.fitView = function () {
    if (!this.nodes.length) {
      this.view = { x: 40, y: 30, scale: 1 };
      this._applyView();
      return;
    }
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    this.nodes.forEach(function (nd) {
      var def = CP.getDef(nd.kind);
      if (!def) return;
      minX = Math.min(minX, nd.x - 10);
      minY = Math.min(minY, nd.y - 24);
      maxX = Math.max(maxX, nd.x + def.w + 10);
      maxY = Math.max(maxY, nd.y + def.h + 10);
    });
    var r = this.svg.getBoundingClientRect();
    var vw = Math.max(200, r.width - 80);
    var vh = Math.max(200, r.height - 80);
    var bw = Math.max(100, maxX - minX);
    var bh = Math.max(100, maxY - minY);
    var scale = Math.max(0.35, Math.min(1.6, Math.min(vw / bw, vh / bh)));
    this.view.scale = scale;
    this.view.x = (r.width - bw * scale) / 2 - minX * scale;
    this.view.y = (r.height - bh * scale) / 2 - minY * scale;
    this._applyView();
  };

  // Wiring Guide state
  P._loadGuideDone = function () {
    try { return JSON.parse(localStorage.getItem(GUIDE_KEY) || '{}') || {}; } catch (e) { return {}; }
  };
  P.setGuideDone = function (stepId, checked) {
    this.guideDone[stepId] = Boolean(checked);
    try { localStorage.setItem(GUIDE_KEY, JSON.stringify(this.guideDone)); } catch (e) {}
  };
  P.getGuideSteps = function () {
    return (CP.getGuideSteps ? CP.getGuideSteps(this.activePresetId) : CP.GUIDE_STEPS) || CP.GUIDE_STEPS;
  };
  P.setGuideState = function (active, mode, idx) {
    var steps = this.getGuideSteps();
    if (active !== undefined) this.guideActive = Boolean(active);
    if (mode !== undefined) this.guideMode = mode;
    if (idx !== undefined) this.guideIdx = Math.max(0, Math.min(steps.length - 1, idx));
    this.render();
  };

  // Electrical DRC Check
  P.runElectricalCheck = function () {
    var issues = [];
    var self = this;
    var pinUsage = {};
    var connectedByNodePin = {};
    var nodeConnectedPower = {};
    var nodeConnectedGnd = {};

    this.wires.forEach(function (w) {
      var a = self.getPinWorldPos(w.from.node, w.from.pin);
      var b = self.getPinWorldPos(w.to.node, w.to.pin);
      if (!a || !b) return;

      var roleA = a.pin.role, roleB = b.pin.role;
      var pairVolt = function (r) {
        if (r === 'power_12v' || r === 'load_out') return 12;
        if (r === 'power_5v') return 5;
        if (r === 'power_3v3') return 3.3;
        return 0;
      };
      var vA = pairVolt(roleA), vB = pairVolt(roleB);

      // 5V MCU host / stacked shield driving 3.3V-only logic input (e.g., Mega Shield V2 D16 TX2 -> PM-G7 RX / HC-06 RXD)
      var FIVE_VOLT_HOSTS = { arduino_mega: 1, mega_sensor_shield_v2: 1, arduino_uno: 1, sensor_shield_v5: 1 };
      function drives5VLogic(ep, otherEp) {
        if (!FIVE_VOLT_HOSTS[ep.def.kind]) return false;
        var r = ep.pin.role;
        if (r === 'gnd' || r === 'power_3v3' || r === 'analog') return false;
        if (String(ep.pin.voltage || '').indexOf('5V') === -1) return false;
        // Safe: 3.3V sensor TX driving a 5V MCU RX high-Z input (e.g., PM-G7 TX -> D17 RX2)
        if (r === 'uart_rx' && otherEp.pin.role === 'uart_tx') return false;
        return true;
      }

      // 1. Overvoltage into 3.3V-only pins (RPi4, RC522, PM-G7 RX/SET, HC-06 RXD)
      if ((vA >= 5 && b.pin.maxV && b.pin.maxV <= 3.3) || (vB >= 5 && a.pin.maxV && a.pin.maxV <= 3.3)) {
        issues.push({
          severity: 'danger',
          wireId: w.id,
          title: '과전압 위험 (3.3V 전용 핀)',
          detail: (a.node.label || a.def.shortName) + '.' + a.pin.label + ' ↔ ' + (b.node.label || b.def.shortName) + '.' + b.pin.label + ' (5V/12V 직결 금지!)'
        });
      } else if ((drives5VLogic(a, b) && b.pin.maxV && b.pin.maxV <= 3.3) || (drives5VLogic(b, a) && a.pin.maxV && a.pin.maxV <= 3.3)) {
        issues.push({
          severity: 'danger',
          wireId: w.id,
          title: '3.3V 로직 충돌 위험 (5V 출력 직결 금지)',
          detail: (a.node.label || a.def.shortName) + '.' + a.pin.label + ' ↔ ' + (b.node.label || b.def.shortName) + '.' + b.pin.label + ' (5V 로직 → 3.3V 전용 핀 직결 금지 — 레벨 시프터·분압 저항 필요)'
        });
      }

      // 2. Power <-> GND short or mismatched rails
      if ((vA > 0 && roleB === 'gnd') || (vB > 0 && roleA === 'gnd')) {
        issues.push({
          severity: 'danger',
          wireId: w.id,
          title: '전원 ↔ GND 단락 위험',
          detail: (a.node.label || a.def.shortName) + '.' + a.pin.label + ' ↔ ' + (b.node.label || b.def.shortName) + '.' + b.pin.label
        });
      } else if (vA > 0 && vB > 0 && vA !== vB) {
        issues.push({
          severity: 'danger',
          wireId: w.id,
          title: '서로 다른 전압 레일 직결',
          detail: vA + 'V ↔ ' + vB + 'V (' + a.pin.label + ' ↔ ' + b.pin.label + ')'
        });
      }

      // Track connected wires per node::pin for internal shared-pin notice
      connectedByNodePin[a.node.id] = connectedByNodePin[a.node.id] || {};
      connectedByNodePin[a.node.id][a.pin.id] = connectedByNodePin[a.node.id][a.pin.id] || [];
      connectedByNodePin[a.node.id][a.pin.id].push(w);
      connectedByNodePin[b.node.id] = connectedByNodePin[b.node.id] || {};
      connectedByNodePin[b.node.id][b.pin.id] = connectedByNodePin[b.node.id][b.pin.id] || [];
      connectedByNodePin[b.node.id][b.pin.id].push(w);

      // Track power / GND & duplicate pins
      if (roleA.indexOf('power_') === 0 || roleA === 'load_out') {
        nodeConnectedPower[a.node.id] = true;
        nodeConnectedPower[b.node.id] = true;
      }
      if (roleB.indexOf('power_') === 0 || roleB === 'load_out') {
        nodeConnectedPower[a.node.id] = true;
        nodeConnectedPower[b.node.id] = true;
      }
      if (roleA === 'gnd' || roleB === 'gnd') {
        nodeConnectedGnd[a.node.id] = true;
        nodeConnectedGnd[b.node.id] = true;
      }

      // Duplicate non-bus MCU signal pins
      [a, b].forEach(function (ep) {
        if (ep.def.category !== 'control' || ep.def.kind === 'mosfet_hw532') return;
        var r = ep.pin.role;
        if (r === 'gnd' || r.indexOf('power_') === 0 || r === 'i2c_sda' || r === 'i2c_scl' || r === 'spi') return;
        var key = ep.node.id + '::' + ep.pin.id;
        pinUsage[key] = pinUsage[key] || [];
        pinUsage[key].push(w);
      });
    });

    Object.keys(pinUsage).forEach(function (key) {
      if (pinUsage[key].length > 1) {
        var parts = key.split('::');
        var nd = self.getNode(parts[0]);
        issues.push({
          severity: 'warn',
          wireId: pinUsage[key][0].id,
          title: '핀 중복 충돌',
          detail: (nd ? nd.label : parts[0]) + ' ' + parts[1] + ' 핀에 ' + pinUsage[key].length + '개 배선이 연결됨'
        });
      }
    });

    // Internal shared-pin notice (e.g., Uno R3 ICSP MISO/SCK/MOSI/RESET vs D12/D13/D11/RESET)
    this.nodes.forEach(function (nd) {
      var def = CP.getDef(nd.kind);
      if (!def || !Array.isArray(def.pins)) return;
      var nodeMap = connectedByNodePin[nd.id];
      if (!nodeMap) return;
      def.pins.forEach(function (pin) {
        if (!pin.sharedWith) return;
        var wiresA = nodeMap[pin.id];
        var wiresB = nodeMap[pin.sharedWith];
        if (wiresA && wiresA.length && wiresB && wiresB.length) {
          issues.push({
            severity: 'warn',
            wireId: wiresA[0].id,
            title: '내부 공유 핀 동시 연결 안내',
            detail: (nd.label || def.shortName) + ' ' + pin.label + ' ↔ ' + pin.sharedWith + ' 핀은 내부적으로 같은 신호선을 공유합니다. 동시 사용 시 충돌에 주의하세요.'
          });
        }
      });
    });

    // Unconnected power/GND warnings for sensors & actuators
    this.nodes.forEach(function (nd) {
      var def = CP.getDef(nd.kind);
      if (!def || def.category === 'control' || nd.kind === 'ntc10k' || nd.kind === 'reed_sw' || nd.kind === 'ov5647' || nd.kind === 'leak_copper' || nd.kind === 'door_foil_contact' || nd.kind === 'imx477_hq_cam') return;
      if (!nodeConnectedPower[nd.id]) {
        issues.push({ severity: 'info', nodeId: nd.id, title: '전원 미연결', detail: (nd.label || def.name) + ' — VCC/전원 핀이 연결되지 않았습니다.' });
      }
      var hasGndPin = Array.isArray(def.pins) && def.pins.some(function (p) { return p.role === 'gnd'; });
      if (hasGndPin && !nodeConnectedGnd[nd.id]) {
        issues.push({ severity: 'info', nodeId: nd.id, title: 'GND 미연결', detail: (nd.label || def.name) + ' — GND 핀이 연결되지 않았습니다.' });
      }
    });

    this.drcIssues = issues;
    this.render();
    return issues;
  };

  P.clearIssues = function () {
    this.drcIssues = [];
    this.render();
  };

  // Pinmap / Code viewer helpers
  P.getConnectionsForBOM = function () {
    var self = this;
    return this.wires.map(function (w) {
      var a = self.getPinWorldPos(w.from.node, w.from.pin);
      var b = self.getPinWorldPos(w.to.node, w.to.pin);
      if (!a || !b) return null;
      return {
        id: w.id,
        fromPart: a.node.label || a.def.name,
        fromPin: a.pin.label,
        toPart: b.node.label || b.def.name,
        toPin: b.pin.label,
        color: w.color,
        note: w.note || ''
      };
    }).filter(Boolean);
  };

  P.generatePinSnippet = function () {
    var self = this;
    var hasShield = this.nodes.some(function (n) { return n.kind === 'sensor_shield_v5'; });
    var hasFan = this.nodes.some(function (n) { return n.kind === 'fan_120'; });
    var hasD9Pwm = this.wires.some(function (w) {
      var a = self.getPinWorldPos(w.from.node, w.from.pin);
      var b = self.getPinWorldPos(w.to.node, w.to.pin);
      if (!a || !b) return false;
      return (a.def.kind === 'sensor_shield_v5' && a.pin.id === 'D9_S' && b.def.kind === 'fan_120') ||
             (b.def.kind === 'sensor_shield_v5' && b.pin.id === 'D9_S' && a.def.kind === 'fan_120');
    });
    if (this.activePresetId === 'uno_p12pro_test' || (hasShield && hasFan && hasD9Pwm)) {
      return [
        '// ARCTIC P12 Pro (12V 4핀 PWM) 단독 테스트 스케치',
        '// 보드: Arduino Uno R3 + Sensor Shield V5.0 (적층, USB 5V 전원, SEL 점퍼 캡 유지)',
        '//',
        '// [배선 — Sensor Shield V5.0 핀 행 순서: 위 G / 가운데 V / 아래 S]',
        '//  - 12V 어댑터(2가닥) +  -> P12 Pro 2번(+12V) 단독 연결 ※ 쉴드 V(5V)·EXT_5V 금지!',
        '//  - 12V 어댑터(2가닥) -  -> 공통 GND 분기(PCT-213 3구 / 브레드보드 -줄) 1번',
        '//  - 공통 GND 분기 2번     -> P12 Pro 1번(GND)',
        '//  - 공통 GND 분기 3번     -> 쉴드 D9 [G] (공통 GND 필수)',
        '//  - 쉴드 D9 [S] -> P12 Pro 4번(PWM, 25kHz · 330Ω 직렬 보호저항 권장)',
        '//  - 쉴드 D2 [S] <- P12 Pro 3번(TACH, INT0 · 10kΩ 직렬 보호저항 권장)',
        '//  - 쉴드 D9 [V], D2 [V] (5V 핀) -> 연결 안 함',
        '//',
        '// 시리얼 모니터(9600 bps)에 0~100 숫자를 입력하면 팬 듀티(%)가 바로 바뀝니다.',
        '',
        'const uint8_t PIN_FAN_PWM  = 9; // Timer1 OC1A (25kHz PWM)',
        'const uint8_t PIN_FAN_TACH = 2; // INT0 (RPM 측정, 2펄스/회전)',
        '',
        'volatile unsigned long tachPulses = 0;',
        'unsigned long lastRpmMs = 0;',
        'uint8_t dutyPercent = 50; // 시작 속도 50%',
        '',
        'void isrTach() {',
        '  tachPulses++;',
        '}',
        '',
        'void setFanDuty(uint8_t pct) {',
        '  if (pct > 100) pct = 100;',
        '  dutyPercent = pct;',
        '  // ICR1 = 320 기준: 0% -> 0, 100% -> 320',
        '  OCR1A = (uint16_t)((320UL * pct) / 100UL);',
        '}',
        '',
        'void setupTimer1_25kHz() {',
        '  pinMode(PIN_FAN_PWM, OUTPUT);',
        '  // Timer1 Phase-Correct PWM Mode 10 (TOP = ICR1), 분주비 1',
        '  // 주파수 = 16,000,000 / (2 * 1 * 320) = 25,000 Hz (Timer0 millis/Serial 무영향)',
        '  TCCR1A = _BV(COM1A1) | _BV(WGM11);',
        '  TCCR1B = _BV(WGM13)  | _BV(CS10);',
        '  ICR1   = 320;',
        '  setFanDuty(dutyPercent);',
        '}',
        '',
        'void setup() {',
        '  Serial.begin(9600);',
        '  pinMode(PIN_FAN_TACH, INPUT_PULLUP);',
        '  attachInterrupt(digitalPinToInterrupt(PIN_FAN_TACH), isrTach, FALLING);',
        '  setupTimer1_25kHz();',
        '  lastRpmMs = millis();',
        '  Serial.println(F("=== ARCTIC P12 Pro 25kHz PWM Test Start ==="));',
        '  Serial.println(F("Enter duty 0~100 in Serial Monitor (default: 50%)"));',
        '}',
        '',
        'void loop() {',
        '  if (Serial.available() > 0) {',
        '    int val = Serial.parseInt();',
        '    while (Serial.available() > 0) Serial.read(); // 개행 비우기',
        '    if (val >= 0 && val <= 100) {',
        '      setFanDuty((uint8_t)val);',
        '      Serial.print(F("[SET] Duty = "));',
        '      Serial.print(dutyPercent);',
        '      Serial.println(F("%"));',
        '    } else {',
        '      Serial.println(F("[ERR] Please enter 0~100"));',
        '    }',
        '  }',
        '',
        '  unsigned long now = millis();',
        '  if (now - lastRpmMs >= 1000UL) {',
        '    noInterrupts();',
        '    unsigned long pulses = tachPulses;',
        '    tachPulses = 0;',
        '    interrupts();',
        '    unsigned long elapsed = now - lastRpmMs;',
        '    lastRpmMs = now;',
        '    // ARCTIC P12 Pro: 1회전당 2펄스',
        '    float rpm = (pulses / 2.0f) * (60000.0f / (float)elapsed);',
        '    Serial.print(F("Duty="));',
        '    Serial.print(dutyPercent);',
        '    Serial.print(F("% | Pulses="));',
        '    Serial.print(pulses);',
        '    Serial.print(F(" | RPM="));',
        '    Serial.println((unsigned long)(rpm + 0.5f));',
        '  }',
        '}'
      ].join('\n');
    }

    var conns = this.getConnectionsForBOM();
    var lines = ['// 클린룸 회로 배선 자동 생성 핀맵 (참고용)'];
    conns.forEach(function (c, i) {
      var tok = function (s) {
        return String(s || '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').toUpperCase();
      };
      var macroPart = tok(c.toPart) || tok(c.fromPart) || ('SIG' + (i + 1));
      var macroPin = tok(c.toPin) || tok(c.fromPin) || 'PIN';
      var valMatch = String(c.fromPin).match(/\b([AD]?\d+)\b/);
      var val = valMatch ? valMatch[1] : ('/* ' + c.fromPin + ' */');
      lines.push('#define PIN_' + (i + 1) + '_' + macroPart + '_' + macroPin + ' ' + val + '  // ' + c.fromPart + ':' + c.fromPin + ' -> ' + c.toPart + ':' + c.toPin);
    });
    return lines.join('\n');
  };

  // History / Storage
  P._pushHistory = function () {
    var snap = clone({ nodes: this.nodes, wires: this.wires });
    if (this._histIdx < this._history.length - 1) {
      this._history = this._history.slice(0, this._histIdx + 1);
    }
    this._history.push(snap);
    if (this._history.length > MAX_HISTORY) this._history.shift();
    else this._histIdx++;
    this.saveToLocal();
  };

  P.undo = function () {
    if (this._histIdx <= 0) return;
    this._histIdx--;
    var snap = clone(this._history[this._histIdx]);
    this.nodes = snap.nodes;
    this.wires = snap.wires;
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.saveToLocal();
    this.render();
    this._emitChange();
    this._emitSelect();
  };

  P.redo = function () {
    if (this._histIdx >= this._history.length - 1) return;
    this._histIdx++;
    var snap = clone(this._history[this._histIdx]);
    this.nodes = snap.nodes;
    this.wires = snap.wires;
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.saveToLocal();
    this.render();
    this._emitChange();
    this._emitSelect();
  };

  P.canUndo = function () { return this._histIdx > 0; };
  P.canRedo = function () { return this._histIdx < this._history.length - 1; };

  P.saveToLocal = function () {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, presetId: this.activePresetId, nodes: this.nodes, wires: this.wires }));
    } catch (e) {}
  };

  P.loadFromLocal = function () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  };

  P.loadData = function (data, keepHistory) {
    if (data && data.presetId) this.activePresetId = data.presetId;
    this.nodes = clone(data.nodes || []);
    this.wires = clone(data.wires || []);
    this.selectedNodeId = null;
    this.selectedWireId = null;
    this.pendingPin = null;
    this.drcIssues = [];
    if (!keepHistory) {
      this._history = [clone({ nodes: this.nodes, wires: this.wires })];
      this._histIdx = 0;
    }
    this.render();
    this._emitChange();
    this._emitSelect();
  };

  P.exportData = function () {
    return clone({ nodes: this.nodes, wires: this.wires });
  };

  P.importData = function (data) {
    if (data && Array.isArray(data.nodes) && Array.isArray(data.wires)) {
      this.loadData(data, false);
      this.saveToLocal();
      return true;
    }
    return false;
  };

  P._emitChange = function () { if (this.cb.onChange) this.cb.onChange(); };
  P._emitSelect = function () {
    if (this.cb.onSelect) this.cb.onSelect(this.getNode(this.selectedNodeId), this.getWire(this.selectedWireId));
  };
  P._status = function (msg) { if (this.cb.onStatus) this.cb.onStatus(msg); };
})(window);
