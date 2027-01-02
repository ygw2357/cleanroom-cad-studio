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
    var fullW = r.width - (this.rightInset ? this.rightInset() : 0);
    var vw = Math.max(200, fullW - 80);
    var vh = Math.max(200, r.height - 80);
    var bw = Math.max(100, maxX - minX);
    var bh = Math.max(100, maxY - minY);
    var scale = Math.max(0.35, Math.min(1.6, Math.min(vw / bw, vh / bh)));
    this.view.scale = scale;
    this.view.x = (fullW - bw * scale) / 2 - minX * scale;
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
        // Safe: 3.3V sensor TX driving a 5V MCU RX high-Z input (e.g., PM-G7 TX -> Mega D17 RX2 / Uno D10 SoftwareSerial RX)
        if ((r === 'uart_rx' || r === 'digital' || r === 'pwm') && otherEp.pin.role === 'uart_tx') return false;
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
      if (!def.noPower && !nodeConnectedPower[nd.id]) {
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
    var hasFanBoard = this.nodes.some(function (n) { return n.kind === 'fan_board_12v' || n.kind === 'fan_board_12v_perf'; });
    var hasFan = this.nodes.some(function (n) { return n.kind === 'fan_120'; });
    var hasPmG7 = this.nodes.some(function (n) { return n.kind === 'pm_g7'; });
    var hasPpd42 = this.nodes.some(function (n) { return n.kind === 'ppd42ns'; });
    var hasSdp810 = this.nodes.some(function (n) { return n.kind === 'sdp810'; });
    var hasD9Pwm = this.wires.some(function (w) {
      var a = self.getPinWorldPos(w.from.node, w.from.pin);
      var b = self.getPinWorldPos(w.to.node, w.to.pin);
      if (!a || !b) return false;
      return (a.def.kind === 'sensor_shield_v5' && a.pin.id === 'D9_S' && b.def.kind === 'fan_120') ||
             (b.def.kind === 'sensor_shield_v5' && b.pin.id === 'D9_S' && a.def.kind === 'fan_120');
    });
    if (this.activePresetId === 'uno_sdp810_pi' || (hasShield && hasSdp810 && !hasPmG7 && !hasPpd42)) {
      return [
        '// Sdp810UnoTest.ino — Sensirion SDP810-125Pa 차압(양압) 센서 ↔ Arduino Uno R3 + Sensor Shield V5.0',
        '// 목적: 별도 외부 라이브러리 없이 <Wire.h>만으로 차압(Pa)과 온도(°C)를 0.5초마다 읽어 시리얼(9600 bps)로 출력',
        '//       + I2C 버스 LOW 고정(쇼트·역연결·접촉 불량) 사전 감지 및 주소 스캔 진단 포함',
        '//',
        '// [배선 — SDP810 밑면(초록 PCB · SENSIRION 위 · 1230319 왼쪽 · 숫자 1 오른쪽) → Sensor Shield V5.0 IIC]',
        '//   - SDP810 4번 (SDA · 왼쪽 끝)          -> 쉴드 IIC SDA (초록, A4 공유)',
        '//   - SDP810 3번 (GND · 콘덴서 왼쪽)      -> 쉴드 IIC -   (검정, GND)',
        '//   - SDP810 2번 (VDD · 콘덴서 오른쪽)    -> 쉴드 IIC +   (빨강, 5V · 2.7~5.5V 직결)',
        '//   - SDP810 1번 (SCL · 숫자 1 아래)      -> 쉴드 IIC SCL (노랑, A5 공유)',
        '//   * 주의: 일자 4핀 직결 금지! 핀 간격 2.0mm라 접촉 불량·쇼트 주의',
        '//   * 노트북 연결: 하단 우노 USB-B <-> 노트북 USB-A (나중에 라즈베리파이 4 USB-A에 그대로 꽂아도 됨)',
        '//',
        '// [시리얼 명령 (9600 bps, 줄바꿈 \'\\n\' 종료)]',
        '//   - ZERO / Z    -> 현재 측정값을 0 Pa 영점으로 맞춤 (호스를 양쪽 개방한 상태에서 실행)',
        '//   - RESET / R   -> 영점 오프셋 초기화 (0.00 Pa)',
        '//   - STATUS / ?  -> 누적 성공/오류 횟수 및 영점 상태 출력',
        '',
        '#include <Wire.h>',
        '#include <string.h>',
        '#include <ctype.h>',
        '',
        'const uint8_t SDP810_ADDR          = 0x25;',
        'const uint8_t CMD_STOP_MSB         = 0x3F;',
        'const uint8_t CMD_STOP_LSB         = 0xF9;',
        'const uint8_t CMD_CONT_DP_AVG_MSB  = 0x36;',
        'const uint8_t CMD_CONT_DP_AVG_LSB  = 0x15;',
        '',
        'const unsigned long READ_INTERVAL_MS  = 500UL;',
        'const unsigned long RETRY_INTERVAL_MS = 2000UL;',
        'const float DEFAULT_DP_SCALE = 240.0f; // SDP810-125Pa 기본 스케일 팩터',
        'const float TEMP_SCALE       = 200.0f; // 온도 스케일 팩터 (°C)',
        '',
        'bool wireActive = false;',
        'bool sensorReady = false;',
        'bool hasValidSample = false;',
        'float zeroOffsetPa = 0.0f;',
        'float lastRawPa = 0.0f;',
        'float dpScale = DEFAULT_DP_SCALE;',
        '',
        'unsigned long okCount = 0;',
        'unsigned long errCount = 0;',
        'unsigned long lastReadMs = 0;',
        'unsigned long lastRetryMs = 0;',
        '',
        'char cmdBuf[24];',
        'uint8_t cmdLen = 0;',
        '',
        'uint8_t calcCrc8(uint8_t b0, uint8_t b1) {',
        '  uint8_t crc = 0xFF;',
        '  uint8_t data[2] = { b0, b1 };',
        '  for (uint8_t i = 0; i < 2; i++) {',
        '    crc ^= data[i];',
        '    for (uint8_t bit = 0; bit < 8; bit++) {',
        '      if (crc & 0x80) crc = (uint8_t)((crc << 1) ^ 0x31);',
        '      else crc <<= 1;',
        '    }',
        '  }',
        '  return crc;',
        '}',
        '',
        'void printSignedFloat(float val, uint8_t decimals) {',
        '  if (val >= 0.0f) Serial.print(\'+\');',
        '  Serial.print(val, decimals);',
        '}',
        '',
        'void printHexAddr(uint8_t addr) {',
        '  Serial.print(F("0x"));',
        '  if (addr < 0x10) Serial.print(\'0\');',
        '  Serial.print(addr, HEX);',
        '}',
        '',
        'bool checkI2cIdle(uint8_t &sdaState, uint8_t &sclState) {',
        '  if (wireActive) {',
        '    Wire.end();',
        '    wireActive = false;',
        '  }',
        '  pinMode(A4, INPUT_PULLUP);',
        '  pinMode(A5, INPUT_PULLUP);',
        '  delay(2);',
        '  sdaState = (uint8_t)digitalRead(A4);',
        '  sclState = (uint8_t)digitalRead(A5);',
        '  return (sdaState == HIGH && sclState == HIGH);',
        '}',
        '',
        'void beginWireSafe() {',
        '  Wire.begin();',
        '  Wire.setClock(100000UL);',
        '#if defined(WIRE_HAS_TIMEOUT)',
        '  Wire.setWireTimeout(25000, true);',
        '#endif',
        '  wireActive = true;',
        '}',
        '',
        'void printI2cScan() {',
        '  bool found = false;',
        '  for (uint8_t addr = 0x08; addr <= 0x77; addr++) {',
        '    Wire.beginTransmission(addr);',
        '    if (Wire.endTransmission() == 0) {',
        '      if (found) Serial.print(\',\');',
        '      printHexAddr(addr);',
        '      found = true;',
        '    }',
        '  }',
        '  if (!found) Serial.print(F("none"));',
        '}',
        '',
        'bool tryInitSdp810(bool isRecover) {',
        '  uint8_t sdaState = HIGH;',
        '  uint8_t sclState = HIGH;',
        '  if (!checkI2cIdle(sdaState, sclState)) {',
        '    sensorReady = false;',
        '    errCount++;',
        '    Serial.print(F("[SDP810 ERR] code=BUS_LOW sda="));',
        '    Serial.print(sdaState);',
        '    Serial.print(F(" scl="));',
        '    Serial.print(sclState);',
        '    Serial.println(F(" | SDA 또는 SCL이 LOW(쇼트·역연결·접촉 불량) 상태"));',
        '    return false;',
        '  }',
        '',
        '  beginWireSafe();',
        '',
        '  // 이전 연속 측정 중지 시도 (실패 무시)',
        '  Wire.beginTransmission(SDP810_ADDR);',
        '  Wire.write(CMD_STOP_MSB);',
        '  Wire.write(CMD_STOP_LSB);',
        '  Wire.endTransmission();',
        '  delay(10);',
        '',
        '  // 연속 차압 측정 시작 (Average till read, 온도 보정)',
        '  Wire.beginTransmission(SDP810_ADDR);',
        '  Wire.write(CMD_CONT_DP_AVG_MSB);',
        '  Wire.write(CMD_CONT_DP_AVG_LSB);',
        '  uint8_t err = Wire.endTransmission();',
        '  if (err != 0) {',
        '    sensorReady = false;',
        '    errCount++;',
        '    Serial.print(F("[SDP810 ERR] code=NO_SENSOR addr=0x25 err="));',
        '    Serial.print(err);',
        '    Serial.print(F(" sda=1 scl=1 scan="));',
        '    printI2cScan();',
        '    Serial.println(F(" | 배선(IIC SDA/SCL/5V/GND) 및 2.0mm 핀 접촉 확인"));',
        '    return false;',
        '  }',
        '',
        '  delay(25);',
        '  sensorReady = true;',
        '  if (isRecover) {',
        '    Serial.println(F("[SDP810 ACK] cmd=RECOVER addr=0x25 ready=1"));',
        '  } else {',
        '    Serial.println(F("[SDP810 ACK] cmd=START addr=0x25 ready=1"));',
        '  }',
        '  return true;',
        '}',
        '',
        'void printStatus() {',
        '  Serial.print(F("[SDP810 STAT] ok="));',
        '  Serial.print(okCount);',
        '  Serial.print(F(" err="));',
        '  Serial.print(errCount);',
        '  Serial.print(F(" zero="));',
        '  printSignedFloat(zeroOffsetPa, 2);',
        '  Serial.print(F(" scale="));',
        '  Serial.print((int)(dpScale + 0.5f));',
        '  Serial.print(F(" ready="));',
        '  Serial.println(sensorReady ? 1 : 0);',
        '}',
        '',
        'void handleCommand(char *line) {',
        '  while (*line == \' \' || *line == \'\\t\') line++;',
        '  int len = (int)strlen(line);',
        '  while (len > 0 && (line[len - 1] == \' \' || line[len - 1] == \'\\t\')) line[--len] = \'\\0\';',
        '  if (len == 0) return;',
        '  for (int i = 0; i < len; i++) line[i] = (char)toupper((unsigned char)line[i]);',
        '',
        '  if (strcmp(line, "ZERO") == 0 || strcmp(line, "Z") == 0) {',
        '    if (!hasValidSample) {',
        '      Serial.println(F("[SDP810 ERR] code=NO_DATA | 유효 측정값 수신 후 ZERO 가능"));',
        '      return;',
        '    }',
        '    zeroOffsetPa = lastRawPa;',
        '    Serial.print(F("[SDP810 ACK] cmd=ZERO offset="));',
        '    printSignedFloat(zeroOffsetPa, 2);',
        '    Serial.println(F(" Pa"));',
        '  } else if (strcmp(line, "RESET") == 0 || strcmp(line, "R") == 0) {',
        '    zeroOffsetPa = 0.0f;',
        '    Serial.println(F("[SDP810 ACK] cmd=RESET offset=+0.00 Pa"));',
        '  } else if (strcmp(line, "STATUS") == 0 || strcmp(line, "?") == 0) {',
        '    printStatus();',
        '  } else {',
        '    Serial.print(F("[SDP810 ERR] code=UNKNOWN_CMD cmd="));',
        '    Serial.println(line);',
        '  }',
        '}',
        '',
        'void readSdp810() {',
        '  uint8_t received = Wire.requestFrom((uint8_t)SDP810_ADDR, (uint8_t)9);',
        '  if (received != 9) {',
        '    while (Wire.available() > 0) (void)Wire.read();',
        '    errCount++;',
        '    sensorReady = false;',
        '    uint8_t sdaState = HIGH;',
        '    uint8_t sclState = HIGH;',
        '    if (!checkI2cIdle(sdaState, sclState)) {',
        '      Serial.print(F("[SDP810 ERR] code=BUS_LOW sda="));',
        '      Serial.print(sdaState);',
        '      Serial.print(F(" scl="));',
        '      Serial.print(sclState);',
        '      Serial.println(F(" | SDA 또는 SCL이 LOW(쇼트·역연결·접촉 불량) 상태"));',
        '    } else {',
        '      Serial.println(F("[SDP810 ERR] code=NO_SENSOR addr=0x25 | 배선(IIC SDA/SCL/5V/GND) 및 2.0mm 핀 접촉 확인"));',
        '    }',
        '    return;',
        '  }',
        '',
        '  uint8_t buf[9];',
        '  for (uint8_t i = 0; i < 9; i++) {',
        '    buf[i] = Wire.read();',
        '  }',
        '',
        '  if (calcCrc8(buf[0], buf[1]) != buf[2] ||',
        '      calcCrc8(buf[3], buf[4]) != buf[5] ||',
        '      calcCrc8(buf[6], buf[7]) != buf[8]) {',
        '    errCount++;',
        '    Serial.println(F("[SDP810 ERR] code=CRC_FAIL addr=0x25 | I2C 노이즈·접촉 불량 확인"));',
        '    return;',
        '  }',
        '',
        '  int16_t dpRaw    = (int16_t)(((uint16_t)buf[0] << 8) | buf[1]);',
        '  int16_t tempRaw  = (int16_t)(((uint16_t)buf[3] << 8) | buf[4]);',
        '  int16_t scaleRaw = (int16_t)(((uint16_t)buf[6] << 8) | buf[7]);',
        '',
        '  if (scaleRaw > 0) dpScale = (float)scaleRaw;',
        '  else dpScale = DEFAULT_DP_SCALE;',
        '',
        '  float rawPa = (float)dpRaw / dpScale;',
        '  float dpPa  = rawPa - zeroOffsetPa;',
        '  float tempC = (float)tempRaw / TEMP_SCALE;',
        '',
        '  lastRawPa = rawPa;',
        '  hasValidSample = true;',
        '  okCount++;',
        '',
        '  Serial.print(F("[SDP810 #"));',
        '  Serial.print(okCount);',
        '  Serial.print(F("] dp="));',
        '  printSignedFloat(dpPa, 2);',
        '  Serial.print(F(" Pa | raw="));',
        '  printSignedFloat(rawPa, 2);',
        '  Serial.print(F(" Pa | temp="));',
        '  Serial.print(tempC, 1);',
        '  Serial.print(F(" C | zero="));',
        '  printSignedFloat(zeroOffsetPa, 2);',
        '  Serial.print(F(" Pa | scale="));',
        '  Serial.println((int)(dpScale + 0.5f));',
        '}',
        '',
        'void setup() {',
        '  Serial.begin(9600);',
        '  delay(150);',
        '  Serial.println(F("=== SDP810-125Pa 차압(양압) 센서 테스트 (Uno R3 · 9600 bps) ==="));',
        '  Serial.println(F("배선(밑면): 4:SDA->IIC SDA(A4) | 3:GND->IIC - | 2:VDD->IIC +(5V) | 1:SCL->IIC SCL(A5)"));',
        '  Serial.println(F("명령: ZERO(영점 맞춤) | RESET(영점 해제) | STATUS(상태 확인)"));',
        '',
        '  tryInitSdp810(false);',
        '',
        '  unsigned long now = millis();',
        '  lastReadMs = now;',
        '  lastRetryMs = now;',
        '}',
        '',
        'void loop() {',
        '  while (Serial.available() > 0) {',
        '    char c = (char)Serial.read();',
        '    if (c == \'\\r\' || c == \'\\n\') {',
        '      cmdBuf[cmdLen] = \'\\0\';',
        '      handleCommand(cmdBuf);',
        '      cmdLen = 0;',
        '    } else if (cmdLen < sizeof(cmdBuf) - 1) {',
        '      cmdBuf[cmdLen++] = c;',
        '    }',
        '  }',
        '',
        '  unsigned long now = millis();',
        '  if (!sensorReady) {',
        '    if (now - lastRetryMs >= RETRY_INTERVAL_MS) {',
        '      lastRetryMs = now;',
        '      if (tryInitSdp810(true)) {',
        '        lastReadMs = now;',
        '      }',
        '    }',
        '    return;',
        '  }',
        '',
        '  if (now - lastReadMs >= READ_INTERVAL_MS) {',
        '    lastReadMs = now;',
        '    readSdp810();',
        '  }',
        '}'
      ].join('\n');
    }
    if (this.activePresetId === 'uno_dust_sensors' || (hasShield && hasPmG7 && hasPpd42)) {
      return [
        '// DualDustUnoTest.ino — 미세먼지 센서 2종(PM-G7 + PPD42NS) ↔ Arduino Uno R3 + Sensor Shield V5.0',
        '// 목적: SoftwareSerial(D10)과 외부 인터럽트 INT0(D2)를 사용해 블로킹·PCINT 충돌 없이 동시 측정',
        '//',
        '// [배선 — Sensor Shield V5.0 핀 행 순서: 위 G / 가운데 V / 아래 S]',
        '//  1) PM-G7 (초록 변환 보드 P3 4핀 · 암-암 점퍼선 3가닥)',
        '//     - P3-1 (GND) -> 쉴드 D10 [G] (검정)',
        '//     - P3-2 (VCC) -> 쉴드 D10 [V] (빨강, 5V ~100mA)',
        '//     - P3-3 (RX)  -> 연결 안 함! (3.3V 전용, 5V 직결 시 손상 위험)',
        '//     - P3-4 (TX)  -> 쉴드 D10 [S] (초록, SoftwareSerial RX 9600bps)',
        '//     - 쉴드 우측 COM(UART) 단자 미사용 (USB 시리얼 충돌 방지)',
        '//  2) PPD42NS (교수님 제공 전용 케이블 5핀 CN1 -> 4핀 LHE/1N · 5V 2A 센서 레일 독립 전원!)',
        '//     - 5V 2A 센서 레일(MB-102) −(GND) -> 수-수(검정) -> 4핀 1번 구멍 (CN1 1번 ▲ 검정)',
        '//     - 5V 2A 센서 레일(MB-102) +5V    -> 수-수(빨강) -> 4핀 2번 구멍 (CN1 3번 빨강) ※ 쉴드 D2 [V] 비움!',
        '//     - 5V 2A 센서 레일(MB-102) 공통GND -> 수-암(검정) -> 쉴드 D2 [G] (필수!)',
        '//     - 4핀 3번 구멍                   -> 빈칸(NC, 금속 단자 없음) — 건너뛰기!',
        '//     - 4핀 4번 구멍 (CN1 4번 노랑 P1) -> 수-암(노랑) -> 쉴드 D2 [S] (INT0)',
        '//     - 은색 금속 덮개가 위로 향하게 수직 설치 · 파란 VR 트리머 임의 회전 금지',
        '//',
        '// [전원] PM-G7 = 우노 USB 5V(SEL 유지) / PPD42NS = 5V 2A 센서 레일 독립 공급 (+5V 직결 금지 · GND만 공통)',
        '// [시리얼] 9600 bps · PM-G7 유효 프레임 즉시 출력 · PPD42NS 5초 라이브 + 30초 공식 LPO 출력',
        '',
        '#include <SoftwareSerial.h>',
        '#include <math.h>',
        '',
        'const uint8_t PIN_PM_RX     = 10; // PM-G7 P3-4 TX -> D10 [S]',
        'const uint8_t PIN_UNUSED_TX = 11; // 미사용 (setup에서 INPUT 고임피던스로 전환)',
        'const uint8_t PIN_PPD_P1    = 2;  // PPD42NS 4핀 4번(노랑 P1) -> D2 [S] (INT0)',
        '',
        'const unsigned long PPD_LIVE_MS   = 5000UL;',
        'const unsigned long PPD_SAMPLE_MS = 30000UL;',
        'const unsigned long PM_WARN_MS    = 5000UL;',
        '',
        'SoftwareSerial pmSerial(PIN_PM_RX, PIN_UNUSED_TX);',
        '',
        '// PM-G7 parser state',
        'uint8_t pmFrame[32];',
        'uint8_t pmIdx = 0;',
        'unsigned long pmTotalBytes = 0;',
        'unsigned long pmBadHdr = 0;',
        'unsigned long pmBadLen = 0;',
        'unsigned long pmBadChk = 0;',
        'unsigned long pmOkFrames = 0;',
        'unsigned long lastPmOkMs = 0;',
        'unsigned long lastPmWarnMs = 0;',
        '',
        '// PPD42NS non-blocking INT0 state (PCINT 충돌 회피)',
        'volatile unsigned long ppdFallUs = 0;',
        'volatile unsigned long ppdLowUs5s = 0;',
        'volatile unsigned long ppdLowUs30s = 0;',
        'volatile uint8_t ppdLastState = HIGH;',
        'unsigned long ppdLiveStartMs = 0;',
        'unsigned long ppdSampleStartMs = 0;',
        '',
        'uint16_t readU16(const uint8_t *buf, uint8_t pos) {',
        '  return ((uint16_t)buf[pos] << 8) | buf[pos + 1];',
        '}',
        '',
        'void printHexByte(uint8_t b) {',
        '  if (b < 0x10) Serial.print(\'0\');',
        '  Serial.print(b, HEX);',
        '}',
        '',
        'void isrPpdChange() {',
        '  unsigned long nowUs = micros();',
        '  uint8_t state = (PIND & _BV(PD2)) ? HIGH : LOW;',
        '  if (state == LOW && ppdLastState == HIGH) {',
        '    ppdFallUs = nowUs;',
        '  } else if (state == HIGH && ppdLastState == LOW) {',
        '    unsigned long dt = nowUs - ppdFallUs;',
        '    ppdLowUs5s += dt;',
        '    ppdLowUs30s += dt;',
        '  }',
        '  ppdLastState = state;',
        '}',
        '',
        'void printPmFrame(const uint8_t *buf) {',
        '  uint16_t pm1_cf1  = readU16(buf, 4);',
        '  uint16_t pm25_cf1 = readU16(buf, 6);',
        '  uint16_t pm10_cf1 = readU16(buf, 8);',
        '  uint16_t pm1_atm  = readU16(buf, 10);',
        '  uint16_t pm25_atm = readU16(buf, 12);',
        '  uint16_t pm10_atm = readU16(buf, 14);',
        '  uint16_t cnt03 = readU16(buf, 16);',
        '  uint16_t cnt05 = readU16(buf, 18);',
        '  uint16_t cnt10 = readU16(buf, 20);',
        '  uint16_t cnt25 = readU16(buf, 22);',
        '  uint16_t cnt50 = readU16(buf, 24);',
        '  uint16_t cnt100 = readU16(buf, 26);',
        '',
        '  Serial.print(F("[PM-G7 #"));',
        '  Serial.print(pmOkFrames);',
        '  Serial.print(F("] ATM(ug/m3) 1.0=")); Serial.print(pm1_atm);',
        '  Serial.print(F(" 2.5=")); Serial.print(pm25_atm);',
        '  Serial.print(F(" 10=")); Serial.print(pm10_atm);',
        '  Serial.print(F(" | CF1 1.0=")); Serial.print(pm1_cf1);',
        '  Serial.print(F(" 2.5=")); Serial.print(pm25_cf1);',
        '  Serial.print(F(" 10=")); Serial.print(pm10_cf1);',
        '  Serial.print(F(" | CNT(/0.1L) >0.3=")); Serial.print(cnt03);',
        '  Serial.print(F(" >0.5=")); Serial.print(cnt05);',
        '  Serial.print(F(" >1.0=")); Serial.print(cnt10);',
        '  Serial.print(F(" >2.5=")); Serial.print(cnt25);',
        '  Serial.print(F(" >5.0=")); Serial.print(cnt50);',
        '  Serial.print(F(" >10=")); Serial.print(cnt100);',
        '  Serial.print(F(" | ver=0x")); printHexByte(buf[28]);',
        '  Serial.print(F(" err=0x")); printHexByte(buf[29]);',
        '  Serial.println();',
        '}',
        '',
        'void pollPmG7() {',
        '  while (pmSerial.available() > 0) {',
        '    uint8_t b = (uint8_t)pmSerial.read();',
        '    pmTotalBytes++;',
        '    if (pmIdx == 0) {',
        '      if (b == 0x42) pmFrame[pmIdx++] = b;',
        '      else pmBadHdr++;',
        '    } else if (pmIdx == 1) {',
        '      if (b == 0x4D) pmFrame[pmIdx++] = b;',
        '      else if (b == 0x42) { pmBadHdr++; pmIdx = 1; pmFrame[0] = 0x42; }',
        '      else { pmBadHdr += 2; pmIdx = 0; }',
        '    } else {',
        '      pmFrame[pmIdx++] = b;',
        '      if (pmIdx == 4) {',
        '        if (readU16(pmFrame, 2) != 28) { pmBadLen++; pmIdx = 0; }',
        '      } else if (pmIdx == 32) {',
        '        uint16_t sum = 0;',
        '        for (uint8_t i = 0; i < 30; i++) sum += pmFrame[i];',
        '        if (sum == readU16(pmFrame, 30)) {',
        '          pmOkFrames++;',
        '          lastPmOkMs = millis();',
        '          printPmFrame(pmFrame);',
        '        } else {',
        '          pmBadChk++;',
        '        }',
        '        pmIdx = 0;',
        '      }',
        '    }',
        '  }',
        '}',
        '',
        'float calcPpdConcentration(float ratioPct) {',
        '  if (ratioPct <= 0.0f) return 0.0f;',
        '  return 1.1f * pow(ratioPct, 3) - 3.8f * pow(ratioPct, 2) + 520.0f * ratioPct + 0.62f;',
        '}',
        '',
        'void flushPpdActiveLow(unsigned long nowUs) {',
        '  if (ppdLastState == LOW) {',
        '    unsigned long dt = nowUs - ppdFallUs;',
        '    ppdLowUs5s += dt;',
        '    ppdLowUs30s += dt;',
        '    ppdFallUs = nowUs;',
        '  }',
        '}',
        '',
        'void setup() {',
        '  Serial.begin(9600);',
        '  pmSerial.begin(9600);',
        '',
        '  // 미사용 SoftwareSerial TX 핀을 입력(고임피던스)으로 되돌림',
        '  digitalWrite(PIN_UNUSED_TX, LOW);',
        '  pinMode(PIN_UNUSED_TX, INPUT);',
        '',
        '  pinMode(PIN_PPD_P1, INPUT);',
        '  ppdLastState = (PIND & _BV(PD2)) ? HIGH : LOW;',
        '  ppdFallUs = micros();',
        '  attachInterrupt(digitalPinToInterrupt(PIN_PPD_P1), isrPpdChange, CHANGE);',
        '',
        '  unsigned long nowMs = millis();',
        '  lastPmOkMs = nowMs;',
        '  lastPmWarnMs = nowMs;',
        '  ppdLiveStartMs = nowMs;',
        '  ppdSampleStartMs = nowMs;',
        '',
        '  Serial.println(F("=== DualDustUnoTest Start (PM-G7 D10 + PPD42NS D2 INT0) ==="));',
        '  Serial.println(F("Warm-up: PM-G7 ~30s, PPD42NS ~1-2min (keep silver shield UP)"));',
        '}',
        '',
        'void loop() {',
        '  pollPmG7();',
        '',
        '  unsigned long nowMs = millis();',
        '',
        '  if (nowMs - lastPmWarnMs >= PM_WARN_MS && nowMs - lastPmOkMs >= PM_WARN_MS) {',
        '    lastPmWarnMs = nowMs;',
        '    Serial.print(F("[PM-G7 WAIT] bytes=")); Serial.print(pmTotalBytes);',
        '    Serial.print(F(" ok=")); Serial.print(pmOkFrames);',
        '    Serial.print(F(" badHdr=")); Serial.print(pmBadHdr);',
        '    Serial.print(F(" badLen=")); Serial.print(pmBadLen);',
        '    Serial.print(F(" badChk=")); Serial.print(pmBadChk);',
        '    Serial.print(F(" D10=")); Serial.println(digitalRead(PIN_PM_RX));',
        '  }',
        '',
        '  if (nowMs - ppdLiveStartMs >= PPD_LIVE_MS) {',
        '    noInterrupts();',
        '    unsigned long nowUs = micros();',
        '    flushPpdActiveLow(nowUs);',
        '    unsigned long lowUs = ppdLowUs5s;',
        '    ppdLowUs5s = 0;',
        '    interrupts();',
        '',
        '    unsigned long elapsedMs = nowMs - ppdLiveStartMs;',
        '    ppdLiveStartMs = nowMs;',
        '    float ratioPct = (elapsedMs > 0) ? ((float)lowUs / ((float)elapsedMs * 10.0f)) : 0.0f;',
        '    Serial.print(F("[PPD42 5s] lpo_us=")); Serial.print(lowUs);',
        '    Serial.print(F(" ratio=")); Serial.print(ratioPct, 2);',
        '    Serial.print(F("% D2=")); Serial.println(digitalRead(PIN_PPD_P1));',
        '  }',
        '',
        '  if (nowMs - ppdSampleStartMs >= PPD_SAMPLE_MS) {',
        '    noInterrupts();',
        '    unsigned long nowUs = micros();',
        '    flushPpdActiveLow(nowUs);',
        '    unsigned long lowUs = ppdLowUs30s;',
        '    ppdLowUs30s = 0;',
        '    interrupts();',
        '',
        '    unsigned long elapsedMs = nowMs - ppdSampleStartMs;',
        '    ppdSampleStartMs = nowMs;',
        '    float ratioPct = (elapsedMs > 0) ? ((float)lowUs / ((float)elapsedMs * 10.0f)) : 0.0f;',
        '    float conc = calcPpdConcentration(ratioPct);',
        '    Serial.print(F("[PPD42 30s] lpo_ms=")); Serial.print((float)lowUs / 1000.0f, 1);',
        '    Serial.print(F(" ratio=")); Serial.print(ratioPct, 2);',
        '    Serial.print(F("% conc=")); Serial.print(conc, 1);',
        '    Serial.println(F(" pcs/0.01cf"));',
        '  }',
        '}'
      ].join('\n');
    }
    if (this.activePresetId === 'uno_fan_board_12v' || (hasShield && hasFanBoard)) {
      return [
        '// 12V 5A 팬 보드 (만능기판 #2) ↔ Arduino Uno R3 + Sensor Shield V5.0 테스트 스케치',
        '// 목적: 납땜 완료된 12V 5A 팬 보드(F1·F2·F3)를 우노로 25kHz PWM 제어 & RPM 측정',
        '//',
        '// [기판 표기(메가 기준) → Arduino Uno R3 + Sensor Shield V5.0 핀 대응]',
        '//  - 상단 7열 2~5행 (+12V)   <- 12V 5A 어댑터 + (ATO 2A 방수 퓨즈 경유)',
        '//  - 상단 5열 2~5행 (−)      <- 12V 5A 어댑터 −',
        '//  - 44행 검정 공통 GND 선   -> 쉴드 D9  [G] (공통 접지 필수 · 별도 분기 불필요)',
        '//  - 17열 40행 풀업(D18 V)   -> 쉴드 D2  [V] (5V 전용 · +12V 절대 금지!)',
        '//  - 16열 13행 D11 (330Ω)    -> 쉴드 D9  [S] (Timer1 OC1A 25kHz · F1/F2 동시 제어)',
        '//  - 15열 33행 D12 (330Ω)    -> 쉴드 D10 [S] (Timer1 OC1B 25kHz · F3 에어샤워 전용)',
        '//  - 15열 16행 D18 (10kΩ)    -> 쉴드 D2  [S] (INT0 · F1 회전수)',
        '//  - 15열 26행 D19 (10kΩ)    -> 쉴드 D3  [S] (INT1 · F2 회전수)',
        '//  - 15열 36행 D2  (10kΩ)    -> 쉴드 D4  [S] (PCINT20 · F3 회전수)',
        '//  - 하단 54~57행 가습실 선  -> 파랑 PCT-213 레버 닫음, 검정 끝 절연 테이프 마감',
        '//  - Uno 전원: USB 5V, SEL 점퍼 캡 유지, 파란 EXT_5V 단자에 12V 연결 금지',
        '//',
        '// [시리얼 명령 (9600 bps, 줄바꿈 \'\\n\' 종료)]',
        '//  - OFF / STOP / S / 0  -> F1·F2·F3 전체 정지 (0%)',
        '//  - LOW / L             -> F1·F2·F3 전체 하   (30%)',
        '//  - MID / M             -> F1·F2·F3 전체 중   (65%)',
        '//  - HIGH / H            -> F1·F2·F3 전체 강   (100%)',
        '//  - DUTY:<0..100>       -> F1·F2·F3 전체 듀티(%) 직접 설정 (또는 숫자 1~100)',
        '//  - F12:<0..100>        -> F1·F2 (D9)만 독립 설정',
        '//  - F3:<0..100>         -> F3 (D10)만 독립 설정',
        '//  - ? / STATUS          -> 현재 상태 즉시 출력',
        '//',
        '// 안전 기본값: 전원을 켜면 명령을 보내기 전까지 D9·D10 모두 0%(LOW)로 유지해 F1·F2·F3 정지 상태를 지킵니다.',
        '',
        '#include <string.h>',
        '#include <stdlib.h>',
        '#include <ctype.h>',
        '',
        'const uint8_t PIN_F12_PWM  = 9;  // Timer1 OC1A (25kHz, F1·F2 공용)',
        'const uint8_t PIN_F3_PWM   = 10; // Timer1 OC1B (25kHz, F3 에어샤워)',
        'const uint8_t PIN_F1_TACH  = 2;  // INT0',
        'const uint8_t PIN_F2_TACH  = 3;  // INT1',
        'const uint8_t PIN_F3_TACH  = 4;  // PCINT20 (PD4)',
        '',
        'const uint8_t DUTY_OFF  = 0;',
        'const uint8_t DUTY_LOW  = 30;',
        'const uint8_t DUTY_MID  = 65;',
        'const uint8_t DUTY_HIGH = 100;',
        '',
        'volatile unsigned long p1Count = 0;',
        'volatile unsigned long p2Count = 0;',
        'volatile unsigned long p3Count = 0;',
        'volatile uint8_t lastPd4 = HIGH;',
        '',
        'unsigned long lastStatMs = 0;',
        'uint8_t duty12 = DUTY_OFF;',
        'uint8_t duty3  = DUTY_OFF;',
        'char currentMode[8] = "OFF";',
        '',
        'char cmdBuf[24];',
        'uint8_t cmdLen = 0;',
        '',
        'void isrF1() { p1Count++; }',
        'void isrF2() { p2Count++; }',
        '',
        'ISR(PCINT2_vect) {',
        '  uint8_t cur = (PIND & _BV(PD4)) ? HIGH : LOW;',
        '  if (lastPd4 == HIGH && cur == LOW) {',
        '    p3Count++;',
        '  }',
        '  lastPd4 = cur;',
        '}',
        '',
        'unsigned long calcRpm(unsigned long pulses, unsigned long elapsedMs) {',
        '  if (elapsedMs == 0) elapsedMs = 1;',
        '  float rpm = (pulses / 2.0f) * (60000.0f / (float)elapsedMs);',
        '  return (unsigned long)(rpm + 0.5f);',
        '}',
        '',
        'void updateStatusLed() {',
        '  digitalWrite(LED_BUILTIN, (duty12 > 0 || duty3 > 0) ? HIGH : LOW);',
        '}',
        '',
        'void setModeLabel(const char *mode) {',
        '  strncpy(currentMode, mode, sizeof(currentMode) - 1);',
        '  currentMode[sizeof(currentMode) - 1] = \'\\0\';',
        '}',
        '',
        'void setF12(const char *mode, uint8_t pct) {',
        '  if (pct > 100) pct = 100;',
        '  duty12 = pct;',
        '  if (mode) setModeLabel(mode);',
        '  OCR1A = (uint16_t)((320UL * pct) / 100UL);',
        '  updateStatusLed();',
        '}',
        '',
        'void setF3(uint8_t pct) {',
        '  if (pct > 100) pct = 100;',
        '  duty3 = pct;',
        '  OCR1B = (uint16_t)((320UL * pct) / 100UL);',
        '  updateStatusLed();',
        '}',
        '',
        'void setAll(const char *mode, uint8_t pct) {',
        '  setF12(mode, pct);',
        '  setF3(pct);',
        '}',
        '',
        'void setupTimer1_25kHz() {',
        '  pinMode(PIN_F12_PWM, OUTPUT);',
        '  pinMode(PIN_F3_PWM, OUTPUT);',
        '  digitalWrite(PIN_F12_PWM, LOW);',
        '  digitalWrite(PIN_F3_PWM, LOW);',
        '  // Phase-Correct PWM Mode 10 (TOP=ICR1), prescaler=1 -> 25,000 Hz',
        '  TCCR1A = _BV(COM1A1) | _BV(COM1B1) | _BV(WGM11);',
        '  TCCR1B = _BV(WGM13)  | _BV(CS10);',
        '  ICR1   = 320;',
        '  setAll("OFF", DUTY_OFF);',
        '}',
        '',
        'void printAck() {',
        '  Serial.print(F("ACK,MODE="));',
        '  Serial.print(currentMode);',
        '  Serial.print(F(",DUTY="));',
        '  Serial.print(duty12);',
        '  Serial.print(F(",F3="));',
        '  Serial.println(duty3);',
        '}',
        '',
        'void printStat(unsigned long p1, unsigned long p2, unsigned long p3, unsigned long elapsedMs) {',
        '  unsigned long rpm1 = calcRpm(p1, elapsedMs);',
        '  unsigned long rpm2 = calcRpm(p2, elapsedMs);',
        '  unsigned long rpm3 = calcRpm(p3, elapsedMs);',
        '  unsigned long rpmMain = rpm1 > 0 ? rpm1 : (rpm2 > 0 ? rpm2 : rpm3);',
        '  Serial.print(F("STAT,MODE="));',
        '  Serial.print(currentMode);',
        '  Serial.print(F(",DUTY="));',
        '  Serial.print(duty12);',
        '  Serial.print(F(",RPM="));',
        '  Serial.print(rpmMain);',
        '  Serial.print(F(",RPM1="));',
        '  Serial.print(rpm1);',
        '  Serial.print(F(",RPM2="));',
        '  Serial.print(rpm2);',
        '  Serial.print(F(",RPM3="));',
        '  Serial.print(rpm3);',
        '  Serial.print(F(",F3="));',
        '  Serial.println(duty3);',
        '}',
        '',
        'bool parseUint(const char *s, int *outVal) {',
        '  if (!s || !*s) return false;',
        '  for (const char *p = s; *p; p++) {',
        '    if (!isdigit((unsigned char)*p)) return false;',
        '  }',
        '  long v = atol(s);',
        '  if (v < 0 || v > 100) return false;',
        '  *outVal = (int)v;',
        '  return true;',
        '}',
        '',
        'const char *modeNameForDuty(int pct) {',
        '  if (pct <= 0) return "OFF";',
        '  if (pct == DUTY_LOW) return "LOW";',
        '  if (pct == DUTY_MID) return "MID";',
        '  if (pct == DUTY_HIGH) return "HIGH";',
        '  if (pct < 45) return "LOW";',
        '  if (pct < 80) return "MID";',
        '  return "HIGH";',
        '}',
        '',
        'void handleCommand(char *line) {',
        '  while (*line == \' \' || *line == \'\\t\') line++;',
        '  int len = (int)strlen(line);',
        '  while (len > 0 && (line[len - 1] == \' \' || line[len - 1] == \'\\t\')) line[--len] = \'\\0\';',
        '  if (len == 0) return;',
        '  for (int i = 0; i < len; i++) line[i] = (char)toupper((unsigned char)line[i]);',
        '',
        '  int val = 0;',
        '  if (strcmp(line, "OFF") == 0 || strcmp(line, "STOP") == 0 || strcmp(line, "S") == 0 || strcmp(line, "0") == 0) {',
        '    setAll("OFF", DUTY_OFF);',
        '    printAck();',
        '  } else if (strcmp(line, "LOW") == 0 || strcmp(line, "L") == 0) {',
        '    setAll("LOW", DUTY_LOW);',
        '    printAck();',
        '  } else if (strcmp(line, "MID") == 0 || strcmp(line, "M") == 0) {',
        '    setAll("MID", DUTY_MID);',
        '    printAck();',
        '  } else if (strcmp(line, "HIGH") == 0 || strcmp(line, "H") == 0) {',
        '    setAll("HIGH", DUTY_HIGH);',
        '    printAck();',
        '  } else if (strncmp(line, "DUTY:", 5) == 0 && parseUint(line + 5, &val)) {',
        '    setAll(modeNameForDuty(val), (uint8_t)val);',
        '    printAck();',
        '  } else if (strncmp(line, "ALL:", 4) == 0 && parseUint(line + 4, &val)) {',
        '    setAll(modeNameForDuty(val), (uint8_t)val);',
        '    printAck();',
        '  } else if (strncmp(line, "F12:", 4) == 0 && parseUint(line + 4, &val)) {',
        '    setF12(modeNameForDuty(val), (uint8_t)val);',
        '    printAck();',
        '  } else if (strncmp(line, "F3:", 3) == 0 && parseUint(line + 3, &val)) {',
        '    setF3((uint8_t)val);',
        '    printAck();',
        '  } else if (parseUint(line, &val)) {',
        '    setAll(modeNameForDuty(val), (uint8_t)val);',
        '    printAck();',
        '  } else if (strcmp(line, "?") == 0 || strcmp(line, "STATUS") == 0) {',
        '    noInterrupts();',
        '    unsigned long p1 = p1Count, p2 = p2Count, p3 = p3Count;',
        '    interrupts();',
        '    printStat(p1, p2, p3, millis() - lastStatMs);',
        '  } else {',
        '    Serial.print(F("ERR,UNKNOWN="));',
        '    Serial.println(line);',
        '  }',
        '}',
        '',
        'void setup() {',
        '  pinMode(LED_BUILTIN, OUTPUT);',
        '  digitalWrite(LED_BUILTIN, LOW);',
        '  Serial.begin(9600);',
        '',
        '  pinMode(PIN_F1_TACH, INPUT_PULLUP);',
        '  pinMode(PIN_F2_TACH, INPUT_PULLUP);',
        '  pinMode(PIN_F3_TACH, INPUT_PULLUP);',
        '  attachInterrupt(digitalPinToInterrupt(PIN_F1_TACH), isrF1, FALLING);',
        '  attachInterrupt(digitalPinToInterrupt(PIN_F2_TACH), isrF2, FALLING);',
        '',
        '  // PD4 (D4) Pin Change Interrupt (PCINT20) 활성화',
        '  lastPd4 = (PIND & _BV(PD4)) ? HIGH : LOW;',
        '  PCICR  |= _BV(PCIE2);',
        '  PCMSK2 |= _BV(PCINT20);',
        '',
        '  setupTimer1_25kHz();',
        '  lastStatMs = millis();',
        '  Serial.println(F("READY,FAN_BOARD_12V_UNO,MODE=OFF,DUTY=0,F3=0"));',
        '}',
        '',
        'void loop() {',
        '  while (Serial.available() > 0) {',
        '    char c = (char)Serial.read();',
        '    if (c == \'\\r\' || c == \'\\n\') {',
        '      cmdBuf[cmdLen] = \'\\0\';',
        '      handleCommand(cmdBuf);',
        '      cmdLen = 0;',
        '    } else if (cmdLen < sizeof(cmdBuf) - 1) {',
        '      cmdBuf[cmdLen++] = c;',
        '    }',
        '  }',
        '',
        '  unsigned long now = millis();',
        '  if (now - lastStatMs >= 500UL) {',
        '    noInterrupts();',
        '    unsigned long p1 = p1Count, p2 = p2Count, p3 = p3Count;',
        '    p1Count = 0; p2Count = 0; p3Count = 0;',
        '    interrupts();',
        '    unsigned long elapsed = now - lastStatMs;',
        '    lastStatMs = now;',
        '    printStat(p1, p2, p3, elapsed);',
        '  }',
        '}'
      ].join('\n');
    }
    if (this.activePresetId === 'uno_p12pro_test' || (hasShield && hasFan && hasD9Pwm)) {
      return [
        '// ARCTIC P12 Pro (12V 4핀 PWM) — 강/중/하/정지 시리얼 제어 & RPM 측정 스케치',
        '// 보드: Arduino Uno R3 + Sensor Shield V5.0 (적층, USB 5V 전원, SEL 점퍼 유지)',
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
        '// [시리얼 명령 (9600 bps, 줄바꿈 \'\\n\' 종료)]',
        '//  - OFF / STOP / S / 0  -> 정지 (0%)',
        '//  - LOW / L             -> 하   (30%)',
        '//  - MID / M             -> 중   (65%)',
        '//  - HIGH / H            -> 강   (100%)',
        '//  - DUTY:<0..100>       -> 미세 듀티(%) 직접 설정 (또는 숫자 1~100)',
        '//  - ? / STATUS          -> 즉시 상태 보고 (STAT,...)',
        '//',
        '// 안전 기본값: 전원을 켜도 사용자가 명령을 보내기 전까지 정지(0%) 상태를 유지합니다.',
        '',
        '#include <string.h>',
        '#include <stdlib.h>',
        '#include <ctype.h>',
        '',
        'const uint8_t PIN_FAN_PWM  = 9; // Timer1 OC1A (25kHz PWM)',
        'const uint8_t PIN_FAN_TACH = 2; // INT0 (RPM 측정, 2펄스/회전)',
        '',
        'const uint8_t DUTY_OFF  = 0;',
        'const uint8_t DUTY_LOW  = 30;',
        'const uint8_t DUTY_MID  = 65;',
        'const uint8_t DUTY_HIGH = 100;',
        '',
        'volatile unsigned long tachPulses = 0;',
        'unsigned long lastStatMs = 0;',
        'uint8_t dutyPercent = DUTY_OFF;',
        'char currentMode[8] = "OFF";',
        '',
        'char cmdBuf[24];',
        'uint8_t cmdLen = 0;',
        '',
        'void isrTach() {',
        '  tachPulses++;',
        '}',
        '',
        'void setFanState(const char *mode, uint8_t pct) {',
        '  if (pct > 100) pct = 100;',
        '  dutyPercent = pct;',
        '  strncpy(currentMode, mode, sizeof(currentMode) - 1);',
        '  currentMode[sizeof(currentMode) - 1] = \'\\0\';',
        '',
        '  // ICR1 = 320 기준: 0% -> 0, 100% -> 320 (정확히 25.000 kHz)',
        '  OCR1A = (uint16_t)((320UL * pct) / 100UL);',
        '  digitalWrite(LED_BUILTIN, pct > 0 ? HIGH : LOW);',
        '}',
        '',
        'void printAck() {',
        '  Serial.print(F("ACK,MODE="));',
        '  Serial.print(currentMode);',
        '  Serial.print(F(",DUTY="));',
        '  Serial.println(dutyPercent);',
        '}',
        '',
        'void printStat(unsigned long pulses, unsigned long elapsedMs) {',
        '  if (elapsedMs == 0) elapsedMs = 1;',
        '  // ARCTIC P12 Pro: 1회전당 2펄스',
        '  float rpm = (pulses / 2.0f) * (60000.0f / (float)elapsedMs);',
        '  Serial.print(F("STAT,MODE="));',
        '  Serial.print(currentMode);',
        '  Serial.print(F(",DUTY="));',
        '  Serial.print(dutyPercent);',
        '  Serial.print(F(",RPM="));',
        '  Serial.print((unsigned long)(rpm + 0.5f));',
        '  Serial.print(F(",PULSES="));',
        '  Serial.println(pulses);',
        '}',
        '',
        'void setupTimer1_25kHz() {',
        '  pinMode(PIN_FAN_PWM, OUTPUT);',
        '  // Timer1 Phase-Correct PWM Mode 10 (TOP = ICR1), 분주비 1',
        '  // 주파수 = 16,000,000 / (2 * 1 * 320) = 25,000 Hz (Timer0 millis/Serial 무영향)',
        '  TCCR1A = _BV(COM1A1) | _BV(WGM11);',
        '  TCCR1B = _BV(WGM13)  | _BV(CS10);',
        '  ICR1   = 320;',
        '  setFanState("OFF", DUTY_OFF);',
        '}',
        '',
        'bool parseUint(const char *s, int *outVal) {',
        '  if (!s || !*s) return false;',
        '  for (const char *p = s; *p; p++) {',
        '    if (!isdigit((unsigned char)*p)) return false;',
        '  }',
        '  long v = atol(s);',
        '  if (v < 0 || v > 100) return false;',
        '  *outVal = (int)v;',
        '  return true;',
        '}',
        '',
        'void applyDutyAutoMode(int pct) {',
        '  if (pct <= 0) {',
        '    setFanState("OFF", DUTY_OFF);',
        '  } else if (pct == DUTY_LOW) {',
        '    setFanState("LOW", DUTY_LOW);',
        '  } else if (pct == DUTY_MID) {',
        '    setFanState("MID", DUTY_MID);',
        '  } else if (pct == DUTY_HIGH) {',
        '    setFanState("HIGH", DUTY_HIGH);',
        '  } else if (pct < 45) {',
        '    setFanState("LOW", (uint8_t)pct);',
        '  } else if (pct < 80) {',
        '    setFanState("MID", (uint8_t)pct);',
        '  } else {',
        '    setFanState("HIGH", (uint8_t)pct);',
        '  }',
        '}',
        '',
        'void handleCommand(char *line) {',
        '  // 앞뒤 공백 제거 + 대문자 변환',
        '  while (*line == \' \' || *line == \'\\t\') line++;',
        '  int len = (int)strlen(line);',
        '  while (len > 0 && (line[len - 1] == \' \' || line[len - 1] == \'\\t\')) {',
        '    line[--len] = \'\\0\';',
        '  }',
        '  if (len == 0) return;',
        '',
        '  for (int i = 0; i < len; i++) {',
        '    line[i] = (char)toupper((unsigned char)line[i]);',
        '  }',
        '',
        '  int val = 0;',
        '  if (strcmp(line, "OFF") == 0 || strcmp(line, "STOP") == 0 || strcmp(line, "S") == 0 || strcmp(line, "0") == 0) {',
        '    setFanState("OFF", DUTY_OFF);',
        '    printAck();',
        '  } else if (strcmp(line, "LOW") == 0 || strcmp(line, "L") == 0) {',
        '    setFanState("LOW", DUTY_LOW);',
        '    printAck();',
        '  } else if (strcmp(line, "MID") == 0 || strcmp(line, "M") == 0) {',
        '    setFanState("MID", DUTY_MID);',
        '    printAck();',
        '  } else if (strcmp(line, "HIGH") == 0 || strcmp(line, "H") == 0) {',
        '    setFanState("HIGH", DUTY_HIGH);',
        '    printAck();',
        '  } else if (strncmp(line, "DUTY:", 5) == 0 && parseUint(line + 5, &val)) {',
        '    applyDutyAutoMode(val);',
        '    printAck();',
        '  } else if (parseUint(line, &val)) {',
        '    applyDutyAutoMode(val);',
        '    printAck();',
        '  } else if (strcmp(line, "?") == 0 || strcmp(line, "STATUS") == 0) {',
        '    noInterrupts();',
        '    unsigned long pulses = tachPulses;',
        '    interrupts();',
        '    printStat(pulses, millis() - lastStatMs);',
        '  } else {',
        '    Serial.print(F("ERR,UNKNOWN="));',
        '    Serial.println(line);',
        '  }',
        '}',
        '',
        'void setup() {',
        '  pinMode(LED_BUILTIN, OUTPUT);',
        '  digitalWrite(LED_BUILTIN, LOW);',
        '',
        '  Serial.begin(9600);',
        '  pinMode(PIN_FAN_TACH, INPUT_PULLUP);',
        '  attachInterrupt(digitalPinToInterrupt(PIN_FAN_TACH), isrTach, FALLING);',
        '',
        '  setupTimer1_25kHz();',
        '  lastStatMs = millis();',
        '',
        '  Serial.println(F("READY,ARCTIC_P12_PRO_25KHZ,MODE=OFF,DUTY=0"));',
        '}',
        '',
        'void loop() {',
        '  while (Serial.available() > 0) {',
        '    char c = (char)Serial.read();',
        '    if (c == \'\\r\' || c == \'\\n\') {',
        '      cmdBuf[cmdLen] = \'\\0\';',
        '      handleCommand(cmdBuf);',
        '      cmdLen = 0;',
        '    } else if (cmdLen < sizeof(cmdBuf) - 1) {',
        '      cmdBuf[cmdLen++] = c;',
        '    }',
        '  }',
        '',
        '  unsigned long now = millis();',
        '  if (now - lastStatMs >= 500UL) {',
        '    noInterrupts();',
        '    unsigned long pulses = tachPulses;',
        '    tachPulses = 0;',
        '    interrupts();',
        '    unsigned long elapsed = now - lastStatMs;',
        '    lastStatMs = now;',
        '    printStat(pulses, elapsed);',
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
