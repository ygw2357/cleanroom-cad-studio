/* 클린룸 하드웨어 CAD 스튜디오 — Three.js 3D 에디터 컨트롤러 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var STORAGE_KEY = 'cr_studio_v4_state';
  var MAX_HISTORY = 50;

  function round(v, d) { return CRStudio.round(v, d === undefined ? 2 : d); }

  function cloneItems(items) {
    return JSON.parse(JSON.stringify(items || []));
  }

  CRStudio.Editor = function (container, labelsContainer, callbacks) {
    this.container = container;
    this.labelsContainer = labelsContainer;
    this.cb = callbacks || {};

    this.items = [];
    this.meshesById = new Map();
    this.selectedId = null;
    this.mode = 'select';
    this.transformMode = 'translate';
    this.transSnap = 0.5;   // cm
    this.rotSnap = 15;      // deg
    this.unit = 'cm';
    this.labelMode = 'sensors';
    this.zoneDimVisible = true;
    this.theme = 'light';
    this.projection = 'persp';
    this.airflowVisible = false;
    this._sessionHiddenIds = new Set();

    this.wallCfg = {
      elevation: 0,
      height: 30,
      thickness: 0.5,
      material: 'formax_white_5t',
      color: '#e6ebf2',
      opacity: 1
    };
    this.pipeCfg = {
      diameter: 5.0,
      color: '#4dabf7',
      name: '배관 / 덕트'
    };
    this.sectionCfg = {
      x: { enabled: false, pct: 100 },
      y: { enabled: false, pct: 100 },
      z: { enabled: false, pct: 100 }
    };

    // Undo / Redo
    this.history = [];
    this.historyIdx = -1;

    // Interactive temp states
    this.wallStart = null;
    this.pipePoints = [];
    this.measureStart = null;
    this.measureEnd = null;
    this._collisionHelpers = [];
    this._labelNodes = new Map();
    this._dimLineEntries = [];
    this._pointerDownPos = null;
    this._directDrag = null;
    this._lastBounds = new THREE.Box3(new THREE.Vector3(0, 0, -15), new THREE.Vector3(45, 82, 15));

    this._initScene();
    this._initHelpers();
    this._initEvents();
    this._animate();
  };

  var P = CRStudio.Editor.prototype;

  P._initScene = function () {
    var w = this.container.clientWidth || window.innerWidth;
    var h = this.container.clientHeight || window.innerHeight;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f2f6fb');

    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.localClippingEnabled = true;
    this.container.appendChild(this.renderer.domElement);

    // Cameras (Perspective + Orthographic)
    this.perspCam = new THREE.PerspectiveCamera(40, w / h, 0.5, 1200);
    this.perspCam.position.set(82, 62, 108);

    var frustum = 95;
    var aspect = w / h;
    this.orthoCam = new THREE.OrthographicCamera(-frustum * aspect / 2, frustum * aspect / 2, frustum / 2, -frustum / 2, 0.5, 1200);
    this.orthoCam.position.copy(this.perspCam.position);

    this.camera = this.perspCam;

    // 3 persistent clipping planes (kept far outside when disabled to avoid shader recompile)
    this.clipPlanes = [
      new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e6),
      new THREE.Plane(new THREE.Vector3(0, -1, 0), 1e6),
      new THREE.Plane(new THREE.Vector3(0, 0, -1), 1e6)
    ];

    // Lighting
    this.hemiLight = new THREE.HemisphereLight('#ffffff', '#b8cde0', 1.05);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight('#ffffff', 0.95);
    this.keyLight.position.set(60, 110, 75);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 300;
    var d = 75;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight('#9dc2f0', 0.4);
    this.fillLight.position.set(-70, 50, -60);
    this.scene.add(this.fillLight);

    // Controls
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.target.set(22, 34, 0);
    this.controls.update();

    this.transform = new THREE.TransformControls(this.camera, this.renderer.domElement);
    this.transform.setSize(0.95);
    this.transform.setTranslationSnap(this.transSnap || null);
    this.transform.setRotationSnap(this.rotSnap ? THREE.MathUtils.degToRad(this.rotSnap) : null);
    this.scene.add(this.transform);

    var self = this;
    this.transform.addEventListener('dragging-changed', function (e) {
      self.controls.enabled = !e.value;
    });
    this.transform.addEventListener('objectChange', function () {
      self._syncSelectedFromGizmo();
    });
    this.transform.addEventListener('mouseUp', function () {
      var item = self.getSelectedItem();
      if (!item) return;
      var mesh = self.meshesById.get(item.id);
      if (self.transformMode === 'scale' && mesh && item.kind !== 'pipe_path') {
        item.sx = Math.max(0.2, round(item.sx * mesh.scale.x, 2));
        item.sy = Math.max(0.15, round(item.sy * mesh.scale.y, 2));
        item.sz = Math.max(0.15, round(item.sz * mesh.scale.z, 2));
        mesh.scale.set(1, 1, 1);
        self._rebuildMesh(item);
        self.transform.attach(self.meshesById.get(item.id));
      }
      self._pushHistory();
      self._emitChange();
      self._rebuildLabels();
      if (self.cb.onSelect) self.cb.onSelect(item);
    });

    // Root container for design items
    this.designRoot = new THREE.Group();
    this.scene.add(this.designRoot);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
  };

  P._buildGrid = function (isLight) {
    if (this.gridMinor) {
      this.scene.remove(this.gridMinor);
      this.gridMinor.geometry.dispose();
    }
    if (this.gridMajor) {
      this.scene.remove(this.gridMajor);
      this.gridMajor.geometry.dispose();
    }
    if (this.wpBorder) {
      this.scene.remove(this.wpBorder);
      this.wpBorder.geometry.dispose();
      this.wpBorder.material.dispose();
    }
    this.gridMinor = new THREE.GridHelper(160, 160, isLight ? '#cce4f7' : '#27313f', isLight ? '#dfeefb' : '#1a222d');
    this.gridMinor.position.set(25, -0.02, 0);
    this.scene.add(this.gridMinor);

    this.gridMajor = new THREE.GridHelper(160, 16, isLight ? '#5bb3f0' : '#39475c', isLight ? '#96cdf6' : '#2b3647');
    this.gridMajor.position.set(25, -0.01, 0);
    this.scene.add(this.gridMajor);

    var bx0 = -55, bx1 = 105, bz0 = -80, bz1 = 80;
    var bGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(bx0, 0.01, bz0),
      new THREE.Vector3(bx1, 0.01, bz0),
      new THREE.Vector3(bx1, 0.01, bz1),
      new THREE.Vector3(bx0, 0.01, bz1)
    ]);
    var bMat = new THREE.LineBasicMaterial({ color: isLight ? '#3b9ae1' : '#39475c' });
    this.wpBorder = new THREE.LineLoop(bGeo, bMat);
    this.scene.add(this.wpBorder);
  };

  P._initHelpers = function () {
    // Tinkercad-style Workplane dual-level grid (1cm minor, 10cm major)
    this._buildGrid(this.theme === 'light');

    // Subtle ground receiver plane for shadows
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(300, 300),
      new THREE.ShadowMaterial({ opacity: 0.14 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(25, -0.03, 0);
    ground.receiveShadow = true;
    this.scene.add(ground);

    // RGB axes
    this.axes = new THREE.AxesHelper(18);
    this.axes.position.set(-2, 0.05, 16);
    this.scene.add(this.axes);

    // Selection bounding box helper
    this.selBox = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), '#38bdf8');
    this.selBox.visible = false;
    this.scene.add(this.selBox);

    // Wall-draw elevation work-plane
    this.workPlaneMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(160, 160),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false })
    );
    this.workPlaneMesh.rotation.x = -Math.PI / 2;
    this.workPlaneMesh.position.set(25, this.wallCfg.elevation, 0);
    this.workPlaneMesh.visible = false;
    this.scene.add(this.workPlaneMesh);

    // Cursor marker sphere
    this.cursorMarker = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 14, 12),
      new THREE.MeshBasicMaterial({ color: '#f59f00', depthTest: false, transparent: true, opacity: 0.9 })
    );
    this.cursorMarker.renderOrder = 10;
    this.cursorMarker.visible = false;
    this.scene.add(this.cursorMarker);

    // Wall preview ghost mesh
    this.wallPreview = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.45, depthWrite: false })
    );
    this.wallPreview.visible = false;
    this.scene.add(this.wallPreview);

    // Surface snap indicator group
    this.snapGhost = new THREE.Group();
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.9, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: '#22d3ee', side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.95 })
    );
    this.snapGhost.add(ring);
    var nArrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 0), 3.5, 0x22d3ee, 0.9, 0.5);
    this.snapGhost.add(nArrow);
    this.snapGhost.visible = false;
    this.scene.add(this.snapGhost);

    // Pipe preview group
    this.pipePreviewGroup = new THREE.Group();
    this.scene.add(this.pipePreviewGroup);

    // Measurement visual group
    this.measureGroup = new THREE.Group();
    this.scene.add(this.measureGroup);

    // CAD Dimension lines group (가로/세로/높이 선)
    this.dimLinesGroup = new THREE.Group();
    this.scene.add(this.dimLinesGroup);

    // Collision highlight group
    this.collisionGroup = new THREE.Group();
    this.scene.add(this.collisionGroup);

    // Airflow arrows group
    this._buildAirflowArrows();
  };

  P._buildAirflowArrows = function () {
    this.airflowGroup = new THREE.Group();
    // Vertical laminar downward flow in B Clean Zone (X=4..22, Z=-7..7, Y=35 -> 7)
    var xs = [6, 13, 20];
    var zs = [-6, 0, 6];
    xs.forEach(function (x) {
      zs.forEach(function (z) {
        var arrow = new THREE.ArrowHelper(
          new THREE.Vector3(0, -1, 0),
          new THREE.Vector3(x, 34, z),
          25,
          0x22d3ee,
          2.8,
          1.3
        );
        arrow.line.material.transparent = true;
        arrow.line.material.opacity = 0.72;
        arrow.cone.material.transparent = true;
        arrow.cone.material.opacity = 0.85;
        this.airflowGroup.add(arrow);
      }, this);
    }, this);

    // Recirculation upward arrows in left duct
    [12, 32, 52, 70].forEach(function (y) {
      var upArr = new THREE.ArrowHelper(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(-4.2, y - 4, -5),
        10,
        0x60a5fa,
        2.0,
        1.0
      );
      this.airflowGroup.add(upArr);
    }, this);

    // Airshower jet arrow
    var asArr = new THREE.ArrowHelper(new THREE.Vector3(0, -1, 0), new THREE.Vector3(33, 32, 0), 22, 0xfbbf24, 2.5, 1.2);
    this.airflowGroup.add(asArr);

    this.airflowGroup.visible = this.airflowVisible;
    this.scene.add(this.airflowGroup);
  };

  P._initEvents = function () {
    var self = this;
    var dom = this.renderer.domElement;

    this._onResize = function () {
      var w = self.container.clientWidth || window.innerWidth;
      var h = self.container.clientHeight || window.innerHeight;
      self.perspCam.aspect = w / h;
      self.perspCam.updateProjectionMatrix();
      var f = 95;
      self.orthoCam.left = -f * (w / h) / 2;
      self.orthoCam.right = f * (w / h) / 2;
      self.orthoCam.top = f / 2;
      self.orthoCam.bottom = -f / 2;
      self.orthoCam.updateProjectionMatrix();
      self.renderer.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);

    // Capture-phase pointerdown for direct click-and-drag on fan shapes (prevents OrbitControls from rotating)
    dom.addEventListener('pointerdown', function (e) {
      if (e.button === 0 && self.mode === 'select' && !self.transform.axis && !self.transform.dragging) {
        self._updatePointer(e);
        var hit = self._raycastObjects({ skipLocked: true, skipZones: true, skipTransparentPanels: true });
        if (hit && hit.object && hit.object.userData.itemId) {
          var hitItem = self.getItemById(hit.object.userData.itemId);
          if (hitItem && (hitItem.kind === 'fan_120' || hitItem.kind === 'fan_80')) {
            self.select(hitItem.id);
            var dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hitItem.y);
            var startPt = new THREE.Vector3();
            self.raycaster.setFromCamera(self.pointer, self.camera);
            if (self.raycaster.ray.intersectPlane(dragPlane, startPt)) {
              self._directDrag = {
                itemId: hitItem.id,
                plane: dragPlane,
                offsetX: hitItem.x - startPt.x,
                offsetZ: hitItem.z - startPt.z,
                moved: false
              };
              self._pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
              self.controls.enabled = false;
              dom.style.cursor = 'grabbing';
              e.stopImmediatePropagation();
            }
          }
        }
      }
    }, true);

    dom.addEventListener('pointerdown', function (e) {
      if (e.button === 2) {
        if (self.mode === 'wall_draw' && self.wallStart) {
          self.wallStart = null;
          self.wallPreview.visible = false;
          self._status('벽 그리기 연속 입력을 마쳤습니다. (새 시작점 클릭 또는 V로 선택 모드)');
          return;
        }
        if (self.mode === 'pipe_draw' && self.pipePoints.length) {
          self.cancelPipeDraw();
          return;
        }
      }
      self._pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
    });

    dom.addEventListener('pointermove', function (e) {
      if (self._directDrag) {
        self._updatePointer(e);
        var drag = self._directDrag;
        var item = self.getItemById(drag.itemId);
        if (!item) return;
        self.raycaster.setFromCamera(self.pointer, self.camera);
        var pt = new THREE.Vector3();
        if (self.raycaster.ray.intersectPlane(drag.plane, pt)) {
          var nx = self._snapVal(pt.x + drag.offsetX);
          var nz = self._snapVal(pt.z + drag.offsetZ);
          if (nx !== item.x || nz !== item.z) {
            drag.moved = true;
            item.x = nx;
            item.z = nz;
            var g = self.meshesById.get(item.id);
            if (g) g.position.set(item.x, item.y, item.z);
            self._updateSelectionBox();
            self._status('팬 이동 중: X=' + self._fmtLen(item.x) + ' · Y=' + self._fmtLen(item.y) + ' · Z=' + self._fmtLen(item.z));
            if (self.cb.onSelect) self.cb.onSelect(item);
          }
        }
        return;
      }
      self._handlePointerMove(e);
    });

    function endDirectDrag() {
      if (!self._directDrag) return false;
      var drag = self._directDrag;
      self._directDrag = null;
      self.controls.enabled = true;
      dom.style.cursor = 'default';
      if (drag.moved) {
        var item = self.getItemById(drag.itemId);
        self._recomputeBounds();
        self._pushHistory();
        self._emitChange();
        self._rebuildLabels();
        if (item) {
          if (self.cb.onSelect) self.cb.onSelect(item);
          self._status('"' + item.name + '" 이동 완료 (X=' + self._fmtLen(item.x) + ', Y=' + self._fmtLen(item.y) + ', Z=' + self._fmtLen(item.z) + ')');
        }
        return true;
      }
      return false;
    }

    dom.addEventListener('pointerup', function (e) {
      var didDrag = endDirectDrag();
      if (!self._pointerDownPos || e.button !== 0) return;
      var dx = e.clientX - self._pointerDownPos.x;
      var dy = e.clientY - self._pointerDownPos.y;
      self._pointerDownPos = null;
      if (didDrag) return;
      if (dx * dx + dy * dy > 25) return; // dragged to orbit
      self._handleClick(e);
    });

    dom.addEventListener('pointercancel', function () {
      endDirectDrag();
      self._pointerDownPos = null;
    });

    dom.addEventListener('dblclick', function () {
      if (self.mode === 'pipe_draw' && self.pipePoints.length >= 2) {
        self.finishPipeDraw();
      }
    });
  };

  P._updatePointer = function (e) {
    var rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  };

  P._snapVal = function (v) {
    if (!this.transSnap || this.transSnap <= 0) return round(v, 2);
    return round(Math.round(v / this.transSnap) * this.transSnap, 2);
  };

  P._raycastElevationPlane = function (yElev) {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    var plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -yElev);
    var pt = new THREE.Vector3();
    var hit = this.raycaster.ray.intersectPlane(plane, pt);
    if (!hit) return null;
    pt.x = this._snapVal(pt.x);
    pt.y = round(yElev, 2);
    pt.z = this._snapVal(pt.z);
    return pt;
  };

  P._raycastObjects = function (opts) {
    opts = opts || {};
    this.raycaster.setFromCamera(this.pointer, this.camera);
    var targets = [];
    this.meshesById.forEach(function (group, id) {
      if (!group.visible) return;
      if (opts.excludeId && id === opts.excludeId) return;
      var it = this.getItemById(id);
      if (!it) return;
      if (opts.skipZones && (it.kind === 'zone' || it.ignoreHit)) return;
      if (opts.skipLocked && it.locked) return;
      if (opts.skipTransparentPanels && CRStudio.isPanelItem(it) && (it.opacity !== undefined ? Number(it.opacity) : 1) < 0.5) return;
      targets.push(group);
    }, this);

    var hits = this.raycaster.intersectObjects(targets, true);
    if (!hits.length) return null;

    // Prefer non-zone, non-edge hits
    var filtered = hits.filter(function (h) {
      if (h.object.userData.isEdge) return false;
      var it = this.getItemById(h.object.userData.itemId);
      if (!it) return false;
      if (opts.skipLocked && it.locked) return false;
      return true;
    }, this);
    if (!filtered.length) return null;

    var nonZone = filtered.find(function (h) {
      var it = this.getItemById(h.object.userData.itemId);
      return it && it.kind !== 'zone' && !it.ignoreHit;
    }, this);
    if (nonZone) {
      var fanHit = filtered.find(function (h) {
        var it = this.getItemById(h.object.userData.itemId);
        return it && (it.kind === 'fan_120' || it.kind === 'fan_80') && (h.distance - nonZone.distance < 0.8);
      }, this);
      if (fanHit) return fanHit;
    }
    return nonZone || filtered[0];
  };

  P._handlePointerMove = function (e) {
    this._updatePointer(e);

    if (this.mode === 'wall_draw') {
      var pt = this._raycastElevationPlane(this.wallCfg.elevation);
      if (!pt) { this.cursorMarker.visible = false; return; }
      this.cursorMarker.position.copy(pt);
      this.cursorMarker.visible = true;
      if (this.cb.onCursorMove) this.cb.onCursorMove(pt);

      if (this.wallStart) {
        var dx = pt.x - this.wallStart.x;
        var dz = pt.z - this.wallStart.z;
        var len = Math.sqrt(dx * dx + dz * dz);
        if (len > 0.2) {
          this.wallPreview.scale.set(len, this.wallCfg.height, this.wallCfg.thickness);
          this.wallPreview.position.set(
            (this.wallStart.x + pt.x) / 2,
            this.wallCfg.elevation + this.wallCfg.height / 2,
            (this.wallStart.z + pt.z) / 2
          );
          this.wallPreview.rotation.set(0, -Math.atan2(dz, dx), 0);
          this.wallPreview.visible = true;
          var deg = round((-Math.atan2(dz, dx) * 180) / Math.PI, 1);
          this._status('벽 길이: ' + this._fmtLen(len) + ' · 각도: ' + deg + '° (클릭: 생성 · 우클릭/Esc: 종료)');
        } else {
          this.wallPreview.visible = false;
        }
      }
      return;
    }

    if (this.mode === 'surface_snap') {
      var sel = this.getSelectedItem();
      if (!sel) { this.snapGhost.visible = false; return; }
      var hit = this._raycastObjects({ excludeId: sel.id, skipZones: true });
      if (!hit || !hit.face) { this.snapGhost.visible = false; return; }
      var n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
      this.snapGhost.position.copy(hit.point).addScaledVector(n, 0.08);
      var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      this.snapGhost.quaternion.copy(q);
      this.snapGhost.visible = true;
      if (this.cb.onCursorMove) this.cb.onCursorMove(hit.point);
      return;
    }

    if (this.mode === 'pipe_draw' || this.mode === 'measure') {
      var hitObj = this._raycastObjects({ skipZones: true });
      var p = hitObj ? hitObj.point.clone() : this._raycastElevationPlane(0);
      if (p) {
        p.set(this._snapVal(p.x), this._snapVal(p.y), this._snapVal(p.z));
        this.cursorMarker.position.copy(p);
        this.cursorMarker.visible = true;
        if (this.cb.onCursorMove) this.cb.onCursorMove(p);
        if (this.mode === 'pipe_draw' && this.pipePoints.length) {
          this._updatePipePreview(p);
        } else if (this.mode === 'measure' && this.measureStart && !this.measureEnd) {
          this._updateMeasureVisual(this.measureStart, p);
        }
      }
      return;
    }

    // Default select mode: report cursor on floor plane
    var fp = this._raycastElevationPlane(0);
    if (fp && this.cb.onCursorMove) this.cb.onCursorMove(fp);
  };

  P._handleClick = function (e) {
    this._updatePointer(e);

    if (this.mode === 'wall_draw') {
      var pt = this._raycastElevationPlane(this.wallCfg.elevation);
      if (!pt) return;
      if (!this.wallStart) {
        this.wallStart = pt.clone();
        this._status('벽 시작점 고정 (' + this._fmtLen(pt.x) + ', ' + this._fmtLen(pt.z) + ') — 끝점을 클릭하세요.');
      } else {
        var dx = pt.x - this.wallStart.x;
        var dz = pt.z - this.wallStart.z;
        var len = Math.sqrt(dx * dx + dz * dz);
        if (len >= 0.5) {
          var ry = round((-Math.atan2(dz, dx) * 180) / Math.PI, 1);
          var wallItem = CRStudio.createItemFromCatalog('wall', {
            name: '사용자 벽체 (' + round(len, 1) + 'cm)',
            x: round((this.wallStart.x + pt.x) / 2, 2),
            y: round(this.wallCfg.elevation + this.wallCfg.height / 2, 2),
            z: round((this.wallStart.z + pt.z) / 2, 2),
            sx: round(len, 2),
            sy: round(this.wallCfg.height, 2),
            sz: round(this.wallCfg.thickness, 2),
            ry: ry,
            material: this.wallCfg.material,
            color: this.wallCfg.color,
            opacity: this.wallCfg.opacity
          });
          this.addItem(wallItem);
          this.wallStart = pt.clone();
          this.wallPreview.visible = false;
          this._status('벽체 생성 완료! 계속 이어서 그리거나 우클릭/Esc로 종료하세요.');
        }
      }
      return;
    }

    if (this.mode === 'surface_snap') {
      var sel = this.getSelectedItem();
      if (!sel) {
        var pickHit = this._raycastObjects({ skipZones: true, skipLocked: true });
        if (pickHit) this.select(pickHit.object.userData.itemId);
        return;
      }
      var surf = this._raycastObjects({ excludeId: sel.id, skipZones: true });
      if (!surf || !surf.face) return;
      var normal = surf.face.normal.clone().transformDirection(surf.object.matrixWorld).normalize();
      var halfDepth = Math.min(sel.sx, sel.sy, sel.sz) / 2;
      if (sel.sz <= sel.sx && sel.sz <= sel.sy) halfDepth = sel.sz / 2;
      else if (sel.sy <= sel.sx && sel.sy <= sel.sz) halfDepth = sel.sy / 2;

      var newPos = surf.point.clone().addScaledVector(normal, halfDepth + 0.02);
      var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
      var euler = new THREE.Euler().setFromQuaternion(q, 'YXZ');

      this.updateItem(sel.id, {
        x: round(newPos.x, 2),
        y: round(newPos.y, 2),
        z: round(newPos.z, 2),
        rx: round(THREE.MathUtils.radToDeg(euler.x), 1),
        ry: round(THREE.MathUtils.radToDeg(euler.y), 1),
        rz: round(THREE.MathUtils.radToDeg(euler.z), 1)
      }, { rebuild: false, recordHistory: true });
      this._status('"' + sel.name + '" 을(를) 선택한 표면에 밀착 부착했습니다.');
      return;
    }

    if (this.mode === 'pipe_draw') {
      var hPipe = this._raycastObjects({ skipZones: true });
      var p = hPipe ? hPipe.point.clone() : this._raycastElevationPlane(0);
      if (!p) return;
      p.set(this._snapVal(p.x), this._snapVal(p.y), this._snapVal(p.z));
      this.pipePoints.push([p.x, p.y, p.z]);
      this._updatePipePreview(null);
      var len = CRStudio.Geometry.computePipeLength(this.pipePoints);
      if (this.cb.onPipeProgress) this.cb.onPipeProgress(this.pipePoints.slice(), len);
      this._status('배관 포인트 ' + this.pipePoints.length + '개 (총 ' + this._fmtLen(len) + ') · Enter/더블클릭으로 완료');
      return;
    }

    if (this.mode === 'measure') {
      var hm = this._raycastObjects({ skipZones: true });
      var mp = hm ? hm.point.clone() : this._raycastElevationPlane(0);
      if (!mp) return;
      mp.set(this._snapVal(mp.x), this._snapVal(mp.y), this._snapVal(mp.z));
      if (!this.measureStart || this.measureEnd) {
        this.measureStart = mp;
        this.measureEnd = null;
        this._clearGroup(this.measureGroup);
        this._status('측정 시작점 고정 — 두 번째 점을 클릭하세요.');
      } else {
        this.measureEnd = mp;
        this._updateMeasureVisual(this.measureStart, this.measureEnd);
      }
      return;
    }

    // Select mode
    if (this.transform.dragging) return;
    var hit = this._raycastObjects({ skipLocked: true });
    if (hit && hit.object.userData.itemId) {
      this.select(hit.object.userData.itemId);
    } else {
      this.clearSelection();
    }
  };

  P._clearGroup = function (grp) {
    while (grp.children.length > 0) {
      var c = grp.children.pop();
      CRStudio.Geometry.disposeObject3D(c);
    }
  };

  P._updatePipePreview = function (hoverPt) {
    this._clearGroup(this.pipePreviewGroup);
    var pts = this.pipePoints.slice();
    if (hoverPt) pts.push([hoverPt.x, hoverPt.y, hoverPt.z]);
    if (pts.length < 1) return;
    var tmp = {
      id: '__pipe_preview__',
      kind: 'pipe_path',
      diameter: this.pipeCfg.diameter,
      color: this.pipeCfg.color,
      opacity: 0.65,
      points: pts
    };
    var g = CRStudio.Geometry.buildObject3D(tmp, []);
    this.pipePreviewGroup.add(g);
  };

  P.finishPipeDraw = function () {
    if (this.pipePoints.length < 2) {
      this.cancelPipeDraw();
      return;
    }
    var len = CRStudio.Geometry.computePipeLength(this.pipePoints);
    var item = {
      id: CRStudio.nextId('pipe'),
      kind: 'pipe_path',
      name: (this.pipeCfg.name || '배관 / 덕트') + ' (' + round(len, 1) + 'cm)',
      category: 'control',
      x: 0, y: 0, z: 0,
      sx: this.pipeCfg.diameter, sy: this.pipeCfg.diameter, sz: this.pipeCfg.diameter,
      rx: 0, ry: 0, rz: 0,
      diameter: this.pipeCfg.diameter,
      color: this.pipeCfg.color,
      opacity: 0.78,
      pin: '배관/배선',
      memo: '총 연장 ' + len + 'cm',
      points: this.pipePoints.map(function (pt) { return pt.slice(); }),
      visible: true,
      locked: false
    };
    this.pipePoints = [];
    this._clearGroup(this.pipePreviewGroup);
    this.addItem(item);
    if (this.cb.onPipeProgress) this.cb.onPipeProgress([], 0);
    this.setMode('select');
    this._status('배관 생성 완료 (총 ' + this._fmtLen(len) + ')');
  };

  P.cancelPipeDraw = function () {
    this.pipePoints = [];
    this._clearGroup(this.pipePreviewGroup);
    if (this.cb.onPipeProgress) this.cb.onPipeProgress([], 0);
    this._status('배관 그리기를 취소했습니다.');
  };

  P._updateMeasureVisual = function (a, b) {
    this._clearGroup(this.measureGroup);
    var lineGeo = new THREE.BufferGeometry().setFromPoints([a, b]);
    var lineMat = new THREE.LineBasicMaterial({ color: '#facc15', depthTest: false });
    var line = new THREE.Line(lineGeo, lineMat);
    line.renderOrder = 20;
    this.measureGroup.add(line);

    [a, b].forEach(function (pt) {
      var dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.45, 12, 10),
        new THREE.MeshBasicMaterial({ color: '#facc15', depthTest: false })
      );
      dot.position.copy(pt);
      dot.renderOrder = 21;
      this.measureGroup.add(dot);
    }, this);

    var dx = Math.abs(b.x - a.x);
    var dy = Math.abs(b.y - a.y);
    var dz = Math.abs(b.z - a.z);
    var dist = a.distanceTo(b);
    var res = {
      dist: round(dist, 2),
      dx: round(dx, 2),
      dy: round(dy, 2),
      dz: round(dz, 2)
    };
    if (this.cb.onMeasure) this.cb.onMeasure(res);
  };

  P.resetMeasure = function () {
    this.measureStart = null;
    this.measureEnd = null;
    this._clearGroup(this.measureGroup);
    if (this.cb.onMeasure) this.cb.onMeasure(null);
  };

  /* --- Data / History Management --- */

  P._normalizeItemForSensorDisplay = function (it) {
    if (!it) return;
    if (CRStudio.isNonSensorAccessoryName && CRStudio.isNonSensorAccessoryName(it.name)) {
      if (it.category === 'sensor') it.category = 'structure';
      return;
    }
    var looksLikeSensor = it.category === 'sensor' ||
      /^(?:dht11|sht31|aht20\s*\+\s*bmp280|pm-?g7|ppd42ns|sdp810|mq-?135|bh1750|hc-?sr04|rfid\s*rc522|rc522)\b/i.test(it.name || '');
    if (looksLikeSensor) {
      it.category = 'sensor';
      if (/ppd42ns/i.test(it.name || '') && it.pin === 'D42') {
        it.pin = 'D25';
      }
      if (CRStudio.formatSensorDisplayName) {
        it.name = CRStudio.formatSensorDisplayName(it.name, it.kind, it.part || it.memo);
      }
    }
  };

  P.loadItems = function (items, keepHistory) {
    this.clearCollisionHighlight();
    this.transform.detach();
    this.selectedId = null;

    this.meshesById.forEach(function (group) {
      this.designRoot.remove(group);
      CRStudio.Geometry.disposeObject3D(group);
    }, this);
    this.meshesById.clear();
    this._clearLabels();

    this.items = cloneItems(items);
    this.items.forEach(function (it) {
      this._normalizeItemForSensorDisplay(it);
      var g = CRStudio.Geometry.buildObject3D(it, this.clipPlanes);
      this.meshesById.set(it.id, g);
      this.designRoot.add(g);
    }, this);

    this._recomputeBounds();
    this._applySectionPlanes();
    this._rebuildLabels();
    this._updateSelectionBox();

    if (!keepHistory) {
      this.history = [cloneItems(this.items)];
      this.historyIdx = 0;
      this.saveToLocal();
    }
    this._emitChange();
    if (this.cb.onSelect) this.cb.onSelect(null);
  };

  P._rebuildMesh = function (item) {
    var old = this.meshesById.get(item.id);
    var wasAttached = this.transform.object === old;
    if (wasAttached) this.transform.detach();
    if (old) {
      this.designRoot.remove(old);
      CRStudio.Geometry.disposeObject3D(old);
    }
    var g = CRStudio.Geometry.buildObject3D(item, this.clipPlanes);
    this.meshesById.set(item.id, g);
    this.designRoot.add(g);
    if (wasAttached && this.mode === 'select' && item.visible !== false && !item.locked && item.kind !== 'pipe_path') {
      this.transform.attach(g);
    }
    this._rebuildLabels();
    this._updateSelectionBox();
  };

  P._pushHistory = function () {
    var snap = cloneItems(this.items);
    if (this.historyIdx < this.history.length - 1) {
      this.history = this.history.slice(0, this.historyIdx + 1);
    }
    this.history.push(snap);
    if (this.history.length > MAX_HISTORY) {
      this.history.shift();
    } else {
      this.historyIdx++;
    }
    this.saveToLocal();
  };

  P.undo = function () {
    if (this.historyIdx <= 0) return;
    this.historyIdx--;
    var prevId = this.selectedId;
    this.loadItems(this.history[this.historyIdx], true);
    if (prevId && this.getItemById(prevId)) this.select(prevId);
    this.saveToLocal();
    this._status('되돌리기 완료');
  };

  P.redo = function () {
    if (this.historyIdx >= this.history.length - 1) return;
    this.historyIdx++;
    var prevId = this.selectedId;
    this.loadItems(this.history[this.historyIdx], true);
    if (prevId && this.getItemById(prevId)) this.select(prevId);
    this.saveToLocal();
    this._status('다시 실행 완료');
  };

  P.canUndo = function () { return this.historyIdx > 0; };
  P.canRedo = function () { return this.historyIdx < this.history.length - 1; };

  P.saveToLocal = function () {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        v: 1,
        savedAt: new Date().toISOString(),
        items: this.items
      }));
    } catch (e) { /* storage quota ignore */ }
  };

  P.loadFromLocal = function () {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      return Array.isArray(data.items) ? data.items : null;
    } catch (e) {
      return null;
    }
  };

  P.getItems = function () { return this.items; };

  P.getItemById = function (id) {
    for (var i = 0; i < this.items.length; i++) {
      if (this.items[i].id === id) return this.items[i];
    }
    return null;
  };

  P.getSelectedItem = function () {
    return this.selectedId ? this.getItemById(this.selectedId) : null;
  };

  P.addItem = function (item) {
    this._normalizeItemForSensorDisplay(item);
    this.items.push(item);
    var g = CRStudio.Geometry.buildObject3D(item, this.clipPlanes);
    this.meshesById.set(item.id, g);
    this.designRoot.add(g);
    this._recomputeBounds();
    this._rebuildLabels();
    this._pushHistory();
    this.select(item.id);
    this._emitChange();
    return item;
  };

  P.updateItem = function (id, patch, opts) {
    opts = opts || {};
    var item = this.getItemById(id);
    if (!item) return;
    Object.keys(patch).forEach(function (k) {
      item[k] = patch[k];
    });
    if (opts.rebuild) {
      this._rebuildMesh(item);
    } else {
      var g = this.meshesById.get(id);
      if (g) {
        if (item.kind !== 'pipe_path') {
          g.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
          g.rotation.set(
            ((Number(item.rx) || 0) * Math.PI) / 180,
            ((Number(item.ry) || 0) * Math.PI) / 180,
            ((Number(item.rz) || 0) * Math.PI) / 180
          );
        }
        g.visible = item.visible !== false;
        if (id === this.selectedId) {
          if (item.visible === false || item.locked || this.mode !== 'select' || item.kind === 'pipe_path') {
            this.transform.detach();
          } else if (this.transform.object !== g) {
            this.transform.attach(g);
          }
        }
      }
      this._updateSelectionBox();
      this._rebuildLabels();
    }
    this._recomputeBounds();
    if (opts.recordHistory !== false) {
      this._pushHistory();
    }
    this._emitChange();
    if (id === this.selectedId && this.cb.onSelect) {
      this.cb.onSelect(item);
    }
  };

  P.select = function (id, focusCam) {
    var item = this.getItemById(id);
    if (!item) { this.clearSelection(); return; }
    this.selectedId = id;
    var g = this.meshesById.get(id);
    if (g && this.mode === 'select' && item.visible !== false && !item.locked && item.kind !== 'pipe_path') {
      this.transform.attach(g);
      this.transform.setMode(this.transformMode);
    } else {
      this.transform.detach();
    }
    this._updateSelectionBox();
    this._rebuildLabels();
    if (focusCam) this.setView('focus');
    if (this.cb.onSelect) this.cb.onSelect(item);
    if (this.mode === 'select' && (item.kind === 'fan_120' || item.kind === 'fan_80')) {
      this._status('"' + item.name + '" 선택됨 — 팬을 그대로 끌어 이동(X/Z)하거나 화살표로 높이(Y)까지 조절할 수 있습니다.');
    }
  };

  P.clearSelection = function () {
    this.selectedId = null;
    this.transform.detach();
    this._updateSelectionBox();
    this._rebuildLabels();
    if (this.cb.onSelect) this.cb.onSelect(null);
  };

  P.deleteSelected = function () {
    if (!this.selectedId) return;
    var id = this.selectedId;
    var idx = this.items.findIndex(function (it) { return it.id === id; });
    if (idx === -1) return;
    var name = this.items[idx].name;
    this.transform.detach();
    var g = this.meshesById.get(id);
    if (g) {
      this.designRoot.remove(g);
      CRStudio.Geometry.disposeObject3D(g);
      this.meshesById.delete(id);
    }
    this.items.splice(idx, 1);
    this.selectedId = null;
    this._recomputeBounds();
    this._rebuildLabels();
    this._updateSelectionBox();
    this._pushHistory();
    this._emitChange();
    if (this.cb.onSelect) this.cb.onSelect(null);
    this._status('"' + name + '" 삭제됨');
  };

  P.duplicateSelected = function () {
    var sel = this.getSelectedItem();
    if (!sel) return;
    var copy = JSON.parse(JSON.stringify(sel));
    copy.id = CRStudio.nextId('dup');
    copy.name = sel.name + ' 복사본';
    copy.locked = false;
    if (copy.kind === 'pipe_path' && Array.isArray(copy.points)) {
      copy.points = copy.points.map(function (pt) { return [pt[0] + 2, pt[1], pt[2] + 2]; });
    } else {
      copy.x = round(copy.x + 2, 2);
      copy.z = round(copy.z + 2, 2);
    }
    this.addItem(copy);
    this._status('"' + sel.name + '" 복제 완료');
  };

  P.mirrorSelectedX = function () {
    var sel = this.getSelectedItem();
    if (!sel || sel.kind === 'pipe_path') return;
    var centerX = 20;
    this.updateItem(sel.id, {
      x: round(2 * centerX - sel.x, 2),
      ry: round(-sel.ry, 1)
    }, { rebuild: false, recordHistory: true });
    this._status('"' + sel.name + '" 좌우(X=20cm) 대칭 이동');
  };

  P.dropSelectedToFloor = function () {
    var sel = this.getSelectedItem();
    if (!sel || sel.kind === 'pipe_path') return;
    var g = this.meshesById.get(sel.id);
    if (!g) return;
    g.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(g);
    var dy = box.min.y;
    this.updateItem(sel.id, { y: round(sel.y - dy, 2) }, { rebuild: false, recordHistory: true });
    this._status('"' + sel.name + '" 바닥(Y=0)에 밀착 완료');
  };

  P._syncSelectedFromGizmo = function () {
    var item = this.getSelectedItem();
    if (!item || item.kind === 'pipe_path') return;
    var g = this.meshesById.get(item.id);
    if (!g) return;
    item.x = round(g.position.x, 2);
    item.y = round(g.position.y, 2);
    item.z = round(g.position.z, 2);
    item.rx = round(THREE.MathUtils.radToDeg(g.rotation.x), 1);
    item.ry = round(THREE.MathUtils.radToDeg(g.rotation.y), 1);
    item.rz = round(THREE.MathUtils.radToDeg(g.rotation.z), 1);
    this._updateSelectionBox();
    if (this.cb.onSelect) this.cb.onSelect(item);
    if (this.mode === 'select' && (item.kind === 'fan_120' || item.kind === 'fan_80')) {
      this._status('"' + item.name + '" 선택됨 — 팬을 그대로 끌어 이동(X/Z)하거나 화살표로 높이(Y)까지 조절할 수 있습니다.');
    }
  };

  /* --- Modes & Controls --- */

  P.setMode = function (mode) {
    this.mode = mode;
    this.wallStart = null;
    this.wallPreview.visible = false;
    this.snapGhost.visible = false;
    this.cursorMarker.visible = false;
    this.workPlaneMesh.visible = (mode === 'wall_draw');
    if (mode !== 'pipe_draw') {
      this.pipePoints = [];
      this._clearGroup(this.pipePreviewGroup);
    }

    if (mode === 'select') {
      var sel = this.getSelectedItem();
      var g = sel ? this.meshesById.get(sel.id) : null;
      if (sel && g && sel.visible !== false && !sel.locked && sel.kind !== 'pipe_path') {
        this.transform.attach(g);
      }
      this.renderer.domElement.style.cursor = 'default';
      this._status('선택 모드: 객체 클릭 또는 W/E/R 기즈모 조작');
    } else {
      this.transform.detach();
      this.renderer.domElement.style.cursor = 'crosshair';
      if (mode === 'wall_draw') {
        this._status('벽 그리기 모드: 기준 높이(' + this._fmtLen(this.wallCfg.elevation) + ')에서 시작점과 끝점을 클릭하세요.');
      } else if (mode === 'surface_snap') {
        var s = this.getSelectedItem();
        this._status(s ? ('벽면 부착 모드: "' + s.name + '" 을(를) 붙일 벽/바닥/천장을 클릭하세요.') : '부착할 센서나 부품을 먼저 선택한 뒤 표면을 클릭하세요.');
      } else if (mode === 'pipe_draw') {
        this._status('배관/배선 그리기: 경로 지점을 순서대로 클릭하고 Enter/더블클릭으로 완료하세요.');
      } else if (mode === 'measure') {
        this._status('거리 측정 모드: 두 지점을 클릭하면 직선 거리와 ΔX/ΔY/ΔZ를 표시합니다.');
      }
    }
    if (this.cb.onModeChange) this.cb.onModeChange(mode);
  };

  P.setTransformMode = function (tMode) {
    this.transformMode = tMode;
    this.transform.setMode(tMode);
    if (this.mode !== 'select') this.setMode('select');
  };

  P.setSnap = function (transStep, rotStep) {
    if (transStep !== undefined) {
      this.transSnap = Number(transStep) || 0;
      this.transform.setTranslationSnap(this.transSnap > 0 ? this.transSnap : null);
    }
    if (rotStep !== undefined) {
      this.rotSnap = Number(rotStep) || 0;
      this.transform.setRotationSnap(this.rotSnap > 0 ? THREE.MathUtils.degToRad(this.rotSnap) : null);
    }
  };

  P.setWallDrawConfig = function (patch) {
    Object.assign(this.wallCfg, patch || {});
    this.workPlaneMesh.position.y = this.wallCfg.elevation;
    if (this.mode === 'wall_draw') {
      this._status('벽 그리기 기준 높이: ' + this._fmtLen(this.wallCfg.elevation) + ' · 높이: ' + this._fmtLen(this.wallCfg.height));
    }
  };

  P.setPipeConfig = function (patch) {
    Object.assign(this.pipeCfg, patch || {});
  };

  P.setUnit = function (unit) {
    this.unit = (unit === 'mm' || unit === 'm') ? unit : 'cm';
    this._rebuildLabels();
  };

  P._fmtNum = function (cm) {
    if (this.unit === 'mm') return String(round(cm * 10, 1));
    if (this.unit === 'm') return String(round(cm / 100, 3));
    return String(round(cm, 2));
  };

  P._fmtLen = function (cm) {
    return this._fmtNum(cm) + this.unit;
  };

  /* --- Camera / Views / Cutaway / Theme --- */

  P.setProjection = function (proj) {
    if (this.projection === proj) return;
    this.projection = proj;
    var pos = this.camera.position.clone();
    var target = this.controls.target.clone();
    this.camera = proj === 'ortho' ? this.orthoCam : this.perspCam;
    this.camera.position.copy(pos);
    this.controls.object = this.camera;
    this.controls.target.copy(target);
    this.controls.update();
    this.transform.camera = this.camera;
  };

  P.setView = function (preset) {
    var box = this._lastBounds.clone();
    var center = new THREE.Vector3();
    var size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    var dist = Math.max(size.x, size.y, size.z, 35) * 1.45;

    if (preset === 'focus') {
      var sel = this.getSelectedItem();
      if (!sel) return;
      var g = this.meshesById.get(sel.id);
      if (!g) return;
      g.updateMatrixWorld(true);
      var sb = new THREE.Box3().setFromObject(g);
      sb.getCenter(center);
      sb.getSize(size);
      dist = Math.max(size.x, size.y, size.z, 8) * 2.8;
      this.controls.target.copy(center);
      this.camera.position.copy(center).add(new THREE.Vector3(dist * 0.65, dist * 0.5, dist * 0.85));
      this.controls.update();
      return;
    }

    this.controls.target.copy(center);
    if (preset === 'front') this.camera.position.set(center.x, center.y, center.z + dist * 1.15);
    else if (preset === 'back') this.camera.position.set(center.x, center.y, center.z - dist * 1.15);
    else if (preset === 'side' || preset === 'right') this.camera.position.set(center.x + dist * 1.15, center.y, center.z);
    else if (preset === 'left') this.camera.position.set(center.x - dist * 1.15, center.y, center.z);
    else if (preset === 'top') this.camera.position.set(center.x, center.y + dist * 1.25, center.z + 0.01);
    else this.camera.position.set(center.x + dist * 0.68, center.y + dist * 0.42, center.z + dist * 0.92);
    this.controls.update();
  };

  P.setAirflowVisible = function (flag) {
    this.airflowVisible = Boolean(flag);
    this.airflowGroup.visible = this.airflowVisible;
  };

  P.setLabelMode = function (mode) {
    this.labelMode = mode;
    this._rebuildLabels();
  };

  P.setZoneDimVisible = function (flag) {
    this.zoneDimVisible = Boolean(flag);
    this._rebuildLabels();
  };

  P.setSection = function (axis, enabled, pct) {
    if (!this.sectionCfg[axis]) return;
    if (enabled !== undefined) this.sectionCfg[axis].enabled = Boolean(enabled);
    if (pct !== undefined) this.sectionCfg[axis].pct = Number(pct);
    this._applySectionPlanes();
  };

  P._recomputeBounds = function () {
    var b = new THREE.Box3();
    this.meshesById.forEach(function (g, id) {
      var it = this.getItemById(id);
      if (!it || it.visible === false) return;
      g.updateMatrixWorld(true);
      b.expandByObject(g);
    }, this);
    if (b.isEmpty()) {
      b.set(new THREE.Vector3(0, 0, -15), new THREE.Vector3(45, 82, 15));
    }
    this._lastBounds.copy(b);
  };

  P._applySectionPlanes = function () {
    var b = this._lastBounds;
    var axes = ['x', 'y', 'z'];
    axes.forEach(function (ax, idx) {
      var cfg = this.sectionCfg[ax];
      var plane = this.clipPlanes[idx];
      if (!cfg.enabled) {
        plane.constant = 1e6;
      } else {
        var minV = b.min[ax] - 1;
        var maxV = b.max[ax] + 1;
        var cut = minV + (maxV - minV) * (cfg.pct / 100);
        plane.constant = cut;
      }
    }, this);
  };

  P.setTheme = function (theme) {
    this.theme = theme === 'light' ? 'light' : 'dark';
    var isLight = this.theme === 'light';
    this.scene.background = new THREE.Color(isLight ? '#f2f6fb' : '#0f141b');
    this._buildGrid(isLight);
    this.hemiLight.groundColor.set(isLight ? '#b8cde0' : '#2a3342');
    this.hemiLight.intensity = isLight ? 1.05 : 0.85;
  };

  P.zoomStep = function (factor) {
    if (this.projection === 'ortho') {
      this.orthoCam.zoom = Math.max(0.25, Math.min(6, this.orthoCam.zoom / factor));
      this.orthoCam.updateProjectionMatrix();
      this.controls.update();
      return;
    }
    var offset = this.camera.position.clone().sub(this.controls.target);
    var nextLen = Math.max(10, Math.min(450, offset.length() * factor));
    offset.setLength(nextLen);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  };

  P.hideSelected = function () {
    if (!this.selectedId) return;
    var id = this.selectedId;
    var it = this.getItemById(id);
    if (!it) return;
    this._sessionHiddenIds.add(id);
    this.updateItem(id, { visible: false }, { rebuild: false, recordHistory: true });
    this.clearSelection();
    this._status('"' + it.name + '" 숨김 완료 (모두 표시로 복구 가능)');
  };

  P.showAllUserHidden = function () {
    var count = 0;
    this.items.forEach(function (it) {
      var isExhibition = (it.part || '').indexOf('30 전시 배치') === 0;
      if (it.visible === false && (this._sessionHiddenIds.has(it.id) || !isExhibition)) {
        it.visible = true;
        var g = this.meshesById.get(it.id);
        if (g) g.visible = true;
        count++;
      }
    }, this);
    this._sessionHiddenIds.clear();
    if (count > 0) {
      this._recomputeBounds();
      this._rebuildLabels();
      this._pushHistory();
      this._emitChange();
      this._status(count + '개 숨김 항목을 다시 표시했습니다.');
    } else {
      this._status('다시 표시할 숨김 항목이 없습니다. (전시 배치는 구조 목록에서 켜기 가능)');
    }
  };

  P.resize = function () {
    if (this._onResize) this._onResize();
  };

  P.runCollisionCheck = function (tolerance) {
    var pairs = CRStudio.Analysis.checkCollisions(this.items, this.meshesById, { tolerance: tolerance !== undefined ? tolerance : 0.15 });
    this.highlightCollisions(pairs);
    return pairs;
  };

  P.highlightCollisions = function (pairs) {
    this.clearCollisionHighlight();
    var seen = {};
    (pairs || []).forEach(function (pair) {
      [pair.a.id, pair.b.id].forEach(function (id) {
        if (seen[id]) return;
        seen[id] = true;
        var g = this.meshesById.get(id);
        if (!g) return;
        var bh = new THREE.BoxHelper(g, '#ef4444');
        this.collisionGroup.add(bh);
      }, this);
    }, this);
  };

  P.clearCollisionHighlight = function () {
    this._clearGroup(this.collisionGroup);
  };

  P._updateSelectionBox = function () {
    var item = this.getSelectedItem();
    var g = item ? this.meshesById.get(item.id) : null;
    if (g && g.visible) {
      this.selBox.setFromObject(g);
      this.selBox.visible = true;
    } else {
      this.selBox.visible = false;
    }
  };

  /* --- 2D Labels & 3D CAD Dimension Lines --- */

  P._clearLabels = function () {
    this._labelNodes.forEach(function (el) { el.remove(); });
    this._labelNodes.clear();
    this._dimLineEntries.forEach(function (e) { e.el.remove(); });
    this._dimLineEntries = [];
    if (this.dimLinesGroup) this._clearGroup(this.dimLinesGroup);
  };

  P._addDimLine = function (pA, pB, tickVec, stemVec, text, axisClass, colorHex) {
    var lineMat = new THREE.LineBasicMaterial({ color: colorHex, depthTest: false, transparent: true, opacity: 0.92 });
    var mainGeo = new THREE.BufferGeometry().setFromPoints([pA, pB]);
    var mainLine = new THREE.Line(mainGeo, lineMat);
    mainLine.renderOrder = 30;
    this.dimLinesGroup.add(mainLine);

    if (tickVec) {
      var t1 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA.clone().sub(tickVec), pA.clone().add(tickVec)]), lineMat);
      var t2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([pB.clone().sub(tickVec), pB.clone().add(tickVec)]), lineMat);
      t1.renderOrder = 30;
      t2.renderOrder = 30;
      this.dimLinesGroup.add(t1, t2);
    }

    if (stemVec) {
      var stemMat = new THREE.LineBasicMaterial({ color: colorHex, depthTest: false, transparent: true, opacity: 0.32 });
      var s1 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([pA.clone().add(stemVec), pA]), stemMat);
      var s2 = new THREE.Line(new THREE.BufferGeometry().setFromPoints([pB.clone().add(stemVec), pB]), stemMat);
      s1.renderOrder = 29;
      s2.renderOrder = 29;
      this.dimLinesGroup.add(s1, s2);
    }

    var dotMat = new THREE.MeshBasicMaterial({ color: colorHex, depthTest: false });
    [pA, pB].forEach(function (pt) {
      var dot = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), dotMat);
      dot.position.copy(pt);
      dot.renderOrder = 31;
      this.dimLinesGroup.add(dot);
    }, this);

    var el = document.createElement('div');
    el.className = 'dim-pill dim-' + axisClass;
    el.textContent = text;
    this.labelsContainer.appendChild(el);
    this._dimLineEntries.push({
      pos: pA.clone().add(pB).multiplyScalar(0.5),
      el: el
    });
  };

  P._findZoneBox = function (matchStr) {
    for (var i = 0; i < this.items.length; i++) {
      var it = this.items[i];
      if ((it.kind === 'zone' || (it.kind === 'v35_prim' && it.shapeType === 'zone')) && (it.name || '').indexOf(matchStr) !== -1) {
        var g = this.meshesById.get(it.id);
        if (g) {
          g.updateMatrixWorld(true);
          return { item: it, box: new THREE.Box3().setFromObject(g) };
        }
      }
    }
    return null;
  };

  P._buildDimLines = function () {
    if (!this.zoneDimVisible) return;
    var u = this.unit;
    var sel = this.getSelectedItem();

    if (sel && sel.visible !== false) {
      var sg = this.meshesById.get(sel.id);
      if (sg) {
        sg.updateMatrixWorld(true);
        var b = new THREE.Box3().setFromObject(sg);
        if (!b.isEmpty()) {
          var wx = b.max.x - b.min.x;
          var dy = b.max.y - b.min.y;
          var dz = b.max.z - b.min.z;
          var gap = 1.8;
          // 가로 (X)
          this._addDimLine(
            new THREE.Vector3(b.min.x, b.min.y, b.max.z + gap),
            new THREE.Vector3(b.max.x, b.min.y, b.max.z + gap),
            new THREE.Vector3(0, 0, 0.7),
            new THREE.Vector3(0, 0, -gap),
            '가로 ' + this._fmtNum(wx) + ' ' + u,
            'x', '#38bdf8'
          );
          // 세로 (Z)
          this._addDimLine(
            new THREE.Vector3(b.max.x + gap, b.min.y, b.min.z),
            new THREE.Vector3(b.max.x + gap, b.min.y, b.max.z),
            new THREE.Vector3(0.7, 0, 0),
            new THREE.Vector3(-gap, 0, 0),
            '세로 ' + this._fmtNum(dz) + ' ' + u,
            'z', '#20c997'
          );
          // 높이 (Y)
          this._addDimLine(
            new THREE.Vector3(b.min.x - gap, b.min.y, b.max.z),
            new THREE.Vector3(b.min.x - gap, b.max.y, b.max.z),
            new THREE.Vector3(0.7, 0, 0),
            new THREE.Vector3(gap, 0, 0),
            '높이 ' + this._fmtNum(dy) + ' ' + u,
            'y', '#f59f00'
          );
          return;
        }
      }
    }

    // Overview architectural dimension lines along cleanroom edges
    var zB = this._findZoneBox('B 청정');
    var zA = this._findZoneBox('A 상류');
    var zC = this._findZoneBox('C 하부');
    var zD = this._findZoneBox('D 에어샤워');

    if (zB && zA) {
      var bB = zB.box, bA = zA.box;
      var zFront = bB.max.z;
      var yBase = Math.min(0.2, bA.min.y);

      // B 청정 가로
      this._addDimLine(
        new THREE.Vector3(bB.min.x, yBase, zFront + 2.2),
        new THREE.Vector3(bB.max.x, yBase, zFront + 2.2),
        new THREE.Vector3(0, 0, 0.7),
        new THREE.Vector3(0, 0, -2.2),
        'B 가로 ' + this._fmtNum(bB.max.x - bB.min.x) + ' ' + u,
        'x', '#38bdf8'
      );
      // D 에어샤워 가로
      if (zD) {
        var bD = zD.box;
        this._addDimLine(
          new THREE.Vector3(bD.min.x, yBase, zFront + 2.2),
          new THREE.Vector3(bD.max.x, yBase, zFront + 2.2),
          new THREE.Vector3(0, 0, 0.7),
          new THREE.Vector3(0, 0, -2.2),
          'D 가로 ' + this._fmtNum(bD.max.x - bD.min.x) + ' ' + u,
          'x', '#38bdf8'
        );
        // D 높이
        this._addDimLine(
          new THREE.Vector3(bD.max.x + 2.2, bD.min.y, bD.max.z),
          new THREE.Vector3(bD.max.x + 2.2, bD.max.y, bD.max.z),
          new THREE.Vector3(0.7, 0, 0),
          new THREE.Vector3(-2.2, 0, 0),
          'D 높이 ' + this._fmtNum(bD.max.y - bD.min.y) + ' ' + u,
          'y', '#f59f00'
        );
      }
      // 전체 가로
      this._addDimLine(
        new THREE.Vector3(bA.min.x, yBase, zFront + 5.4),
        new THREE.Vector3(bA.max.x, yBase, zFront + 5.4),
        new THREE.Vector3(0, 0, 0.8),
        new THREE.Vector3(0, 0, -3.2),
        '전체 가로 ' + this._fmtNum(bA.max.x - bA.min.x) + ' ' + u,
        'x', '#38bdf8'
      );
      // 세로 (Z)
      this._addDimLine(
        new THREE.Vector3(bA.max.x + 2.4, yBase, bA.min.z),
        new THREE.Vector3(bA.max.x + 2.4, yBase, bA.max.z),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(-2.4, 0, 0),
        '세로 ' + this._fmtNum(bA.max.z - bA.min.z) + ' ' + u,
        'z', '#20c997'
      );
      // C 하부 리턴 높이
      if (zC) {
        var bC = zC.box;
        this._addDimLine(
          new THREE.Vector3(bB.min.x - 2.2, bC.min.y, zFront),
          new THREE.Vector3(bB.min.x - 2.2, bC.max.y, zFront),
          new THREE.Vector3(0.7, 0, 0),
          new THREE.Vector3(2.2, 0, 0),
          'C 높이 ' + this._fmtNum(bC.max.y - bC.min.y) + ' ' + u,
          'y', '#f59f00'
        );
      }
      // B 청정 높이
      this._addDimLine(
        new THREE.Vector3(bB.min.x - 2.2, bB.min.y, zFront),
        new THREE.Vector3(bB.min.x - 2.2, bB.max.y, zFront),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(2.2, 0, 0),
        'B 높이 ' + this._fmtNum(bB.max.y - bB.min.y) + ' ' + u,
        'y', '#f59f00'
      );
      // A 상류 높이
      this._addDimLine(
        new THREE.Vector3(bA.min.x - 2.2, bA.min.y, zFront),
        new THREE.Vector3(bA.min.x - 2.2, bA.max.y, zFront),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(2.2, 0, 0),
        'A 높이 ' + this._fmtNum(bA.max.y - bA.min.y) + ' ' + u,
        'y', '#f59f00'
      );
      // 전체 높이
      this._addDimLine(
        new THREE.Vector3(bA.min.x - 7.0, 0, zFront),
        new THREE.Vector3(bA.min.x - 7.0, bA.max.y, zFront),
        new THREE.Vector3(0.8, 0, 0),
        new THREE.Vector3(4.8, 0, 0),
        '전체 높이 ' + this._fmtNum(bA.max.y) + ' ' + u,
        'y', '#f59f00'
      );
    } else {
      // Fallback for compact chamber or custom walls: overall bounding box W / D / H lines
      var bb = this._lastBounds;
      this._addDimLine(
        new THREE.Vector3(bb.min.x, bb.min.y, bb.max.z + 2.0),
        new THREE.Vector3(bb.max.x, bb.min.y, bb.max.z + 2.0),
        new THREE.Vector3(0, 0, 0.7),
        new THREE.Vector3(0, 0, -2.0),
        '가로 ' + this._fmtNum(bb.max.x - bb.min.x) + ' ' + u,
        'x', '#38bdf8'
      );
      this._addDimLine(
        new THREE.Vector3(bb.max.x + 2.0, bb.min.y, bb.min.z),
        new THREE.Vector3(bb.max.x + 2.0, bb.min.y, bb.max.z),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(-2.0, 0, 0),
        '세로 ' + this._fmtNum(bb.max.z - bb.min.z) + ' ' + u,
        'z', '#20c997'
      );
      this._addDimLine(
        new THREE.Vector3(bb.min.x - 2.0, bb.min.y, bb.max.z),
        new THREE.Vector3(bb.min.x - 2.0, bb.max.y, bb.max.z),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(2.0, 0, 0),
        '높이 ' + this._fmtNum(bb.max.y - bb.min.y) + ' ' + u,
        'y', '#f59f00'
      );
    }
  };

  P._rebuildLabels = function () {
    this._clearLabels();
    var self = this;

    // 1. 3D CAD Dimension Lines (가로/세로/높이)
    this._buildDimLines();

    // 2. Object / Sensor labels
    if (this.labelMode === 'off') return;
    this.items.forEach(function (it) {
      if (it.visible === false || it.kind === 'zone' || it.ignoreHit) return;
      var show = false;
      if (this.labelMode === 'all') show = true;
      else if (this.labelMode === 'sensors') show = (it.category === 'sensor');
      else if (this.labelMode === 'selected') show = (it.id === this.selectedId);
      if (!show) return;

      var el = document.createElement('div');
      el.className = 'lbl-pill' + (it.id === this.selectedId ? ' sel' : '');
      var catMeta = CRStudio.CATEGORY_META[it.category];
      el.style.borderColor = it.color || (catMeta ? catMeta.color : '#38bdf8');
      if (it.category === 'sensor') {
        var idxParen = (it.name || '').indexOf(' (');
        if (idxParen > 0) {
          var modelEl = document.createElement('strong');
          modelEl.textContent = it.name.slice(0, idxParen);
          var kindEl = document.createElement('span');
          kindEl.className = 'lbl-kind';
          kindEl.textContent = it.name.slice(idxParen);
          el.appendChild(modelEl);
          el.appendChild(kindEl);
        } else {
          el.textContent = it.name;
        }
        el.title = (it.pin ? '[' + it.pin + '] ' : '') + (it.memo || it.name);
      } else {
        el.textContent = it.pin ? (it.name + ' [' + it.pin + ']') : it.name;
      }
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        self.select(it.id);
      });
      this.labelsContainer.appendChild(el);
      this._labelNodes.set(it.id, el);
    }, this);
  };

  P._projectLabels = function () {
    var w = this.container.clientWidth;
    var h = this.container.clientHeight;
    var v = new THREE.Vector3();
    var box = new THREE.Box3();

    if (this.zoneDimVisible) {
      var dimPlaced = [];
      for (var i = 0; i < this._dimLineEntries.length; i++) {
        var entry = this._dimLineEntries[i];
        v.copy(entry.pos).project(this.camera);
        if (v.z > 1 || v.z < -1) {
          entry.el.style.display = 'none';
          continue;
        }
        var dx = (v.x * 0.5 + 0.5) * w;
        var dy = (-v.y * 0.5 + 0.5) * h;
        dimPlaced.push({ el: entry.el, dx: dx, dy: dy });
      }
      dimPlaced.sort(function (a, b) { return a.dy - b.dy; });
      for (var d1 = 1; d1 < dimPlaced.length; d1++) {
        for (var d0 = 0; d0 < d1; d0++) {
          if (Math.abs(dimPlaced[d1].dx - dimPlaced[d0].dx) < 92 && Math.abs(dimPlaced[d1].dy - dimPlaced[d0].dy) < 22) {
            dimPlaced[d1].dy = dimPlaced[d0].dy + 22;
          }
        }
      }
      for (var di = 0; di < dimPlaced.length; di++) {
        var dp = dimPlaced[di];
        dp.el.style.display = 'block';
        dp.el.style.transform = 'translate(-50%, -50%) translate(' + Math.round(dp.dx) + 'px,' + Math.round(dp.dy) + 'px)';
      }
    }

    if (this.labelMode === 'off') return;
    var placed = [];
    this._labelNodes.forEach(function (el, id) {
      var g = this.meshesById.get(id);
      if (!g || !g.visible) { el.style.display = 'none'; return; }
      g.updateMatrixWorld(true);
      box.setFromObject(g);
      if (box.isEmpty()) { el.style.display = 'none'; return; }
      v.set((box.min.x + box.max.x) / 2, box.max.y + 1.2, (box.min.z + box.max.z) / 2);
      v.project(this.camera);
      if (v.z > 1 || v.z < -1) { el.style.display = 'none'; return; }
      var sx = (v.x * 0.5 + 0.5) * w;
      var sy = (-v.y * 0.5 + 0.5) * h;
      placed.push({ el: el, sx: sx, sy: sy });
    }, this);

    placed.sort(function (a, b) { return a.sy - b.sy; });
    for (var j = 1; j < placed.length; j++) {
      for (var k = 0; k < j; k++) {
        if (Math.abs(placed[j].sx - placed[k].sx) < 118 && Math.abs(placed[j].sy - placed[k].sy) < 22) {
          placed[j].sy = placed[k].sy + 22;
        }
      }
    }
    for (var m = 0; m < placed.length; m++) {
      var p = placed[m];
      p.el.style.display = 'block';
      p.el.style.transform = 'translate(-50%, -100%) translate(' + Math.round(p.sx) + 'px,' + Math.round(p.sy) + 'px)';
    }
  };

  P._emitChange = function () {
    if (this.cb.onChange) this.cb.onChange(this.items);
  };

  P._status = function (msg) {
    if (this.cb.onStatus) this.cb.onStatus(msg);
  };

  P._animate = function () {
    var self = this;
    var loop = function () {
      self._raf = requestAnimationFrame(loop);
      self.controls.update();
      if (self.selBox.visible && self.selectedId) {
        var g = self.meshesById.get(self.selectedId);
        if (g) self.selBox.setFromObject(g);
      }
      self._projectLabels();
      self.renderer.render(self.scene, self.camera);
    };
    loop();
  };
})(window);
