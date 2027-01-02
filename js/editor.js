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
    this.gizmoStyle = 'tinker'; // 'tinker' (default beginner handles) | 'cad' (3-axis arrows)
    this.workplaneY = 0;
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
    this._handleDrag = null;
    this._placeKind = null;
    this._placeGhost = null;
    this._placePose = null;
    this._hoveredId = null;
    this._hoveredHandle = null;
    this._lastCamSig = '';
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

    var self = this;
    this.renderer.domElement.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
    }, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', function () {
      if (self._onResize) self._onResize();
      self.renderer.render(self.scene, self.camera);
    }, false);

    // Cameras (Perspective + Orthographic)
    this.perspCam = new THREE.PerspectiveCamera(40, w / h, 0.5, 4000);
    this.perspCam.position.set(82, 62, 108);

    var frustum = 95;
    var aspect = w / h;
    this.orthoCam = new THREE.OrthographicCamera(-frustum * aspect / 2, frustum * aspect / 2, frustum / 2, -frustum / 2, 0.5, 4000);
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

    // Controls — Tinkercad-friendly: Right/Left empty-space drag orbits, Middle/Shift+Right pans, Scroll zooms
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.PAN,
      RIGHT: THREE.MOUSE.ROTATE
    };
    this.controls.target.set(22, 34, 0);
    this.controls.update();

    this.transform = new THREE.TransformControls(this.camera, this.renderer.domElement);
    this.transform.setSize(0.95);
    this.transform.setTranslationSnap(this.transSnap || null);
    this.transform.setRotationSnap(this.rotSnap ? THREE.MathUtils.degToRad(this.rotSnap) : null);
    this.transform.enabled = (this.gizmoStyle === 'cad');
    this.transform.visible = (this.gizmoStyle === 'cad');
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
    if (this.workplaneGroup) {
      this.scene.remove(this.workplaneGroup);
      CRStudio.Geometry.disposeObject3D(this.workplaneGroup);
      this.workplaneGroup = null;
    }
    var wpSize = 160;
    var elevated = Math.abs(this.workplaneY) > 0.01;

    var canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    var ctx = canvas.getContext('2d');

    var bgFill = elevated
      ? (isLight ? 'rgba(255, 243, 224, 0.72)' : 'rgba(66, 42, 18, 0.62)')
      : (isLight ? 'rgba(232, 245, 255, 0.88)' : 'rgba(21, 32, 46, 0.88)');
    var minorCol = elevated
      ? (isLight ? 'rgba(245, 159, 0, 0.25)' : 'rgba(251, 191, 36, 0.2)')
      : (isLight ? 'rgba(130, 198, 245, 0.42)' : 'rgba(56, 120, 178, 0.25)');
    var majorCol = elevated
      ? (isLight ? 'rgba(230, 119, 0, 0.55)' : 'rgba(245, 159, 0, 0.52)')
      : (isLight ? 'rgba(56, 152, 230, 0.62)' : 'rgba(72, 148, 214, 0.52)');
    var borderCol = elevated
      ? (isLight ? '#f08c00' : '#f59f00')
      : (isLight ? '#3898e6' : '#4dabf7');
    var labelCol = elevated
      ? (isLight ? 'rgba(217, 119, 6, 0.52)' : 'rgba(251, 191, 36, 0.55)')
      : (isLight ? 'rgba(28, 126, 214, 0.42)' : 'rgba(116, 192, 252, 0.45)');

    ctx.clearRect(0, 0, 1024, 1024);
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, 1024, 1024);

    // 1cm minor grid (160 cells across 1024px)
    var stepMinor = 1024 / 160;
    ctx.lineWidth = 1;
    ctx.strokeStyle = minorCol;
    ctx.beginPath();
    for (var i = 1; i < 160; i++) {
      if (i % 10 === 0) continue;
      var p = i * stepMinor;
      ctx.moveTo(p, 0); ctx.lineTo(p, 1024);
      ctx.moveTo(0, p); ctx.lineTo(1024, p);
    }
    ctx.stroke();

    // 10cm major grid (16 cells)
    var stepMajor = 1024 / 16;
    ctx.lineWidth = 2;
    ctx.strokeStyle = majorCol;
    ctx.beginPath();
    for (var j = 1; j < 16; j++) {
      var mp = j * stepMajor;
      ctx.moveTo(mp, 0); ctx.lineTo(mp, 1024);
      ctx.moveTo(0, mp); ctx.lineTo(1024, mp);
    }
    ctx.stroke();

    // Crisp outer border
    ctx.lineWidth = 10;
    ctx.strokeStyle = borderCol;
    ctx.strokeRect(5, 5, 1014, 1014);

    // Tinkercad-style corner watermarks on front edge
    ctx.fillStyle = labelCol;
    ctx.font = 'bold 46px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.textBaseline = 'bottom';
    ctx.textAlign = 'left';
    ctx.fillText(elevated ? ('임시 작업 평면 (Y=' + this._fmtLen(this.workplaneY) + ')') : '작업 평면', 44, 988);

    var unitName = this.unit === 'mm' ? '밀리미터' : (this.unit === 'm' ? '미터' : '센티미터');
    ctx.font = 'bold 34px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(unitName, 980, 988);

    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy ? this.renderer.capabilities.getMaxAnisotropy() : 4);
    tex.needsUpdate = true;

    this.workplaneGroup = new THREE.Group();
    this.workplaneGroup.position.set(25, this.workplaneY, 0);

    var planeGeo = new THREE.PlaneGeometry(wpSize, wpSize);
    var planeMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 1,
      side: THREE.DoubleSide,
      depthWrite: false
    });
    var planeMesh = new THREE.Mesh(planeGeo, planeMat);
    planeMesh.rotation.x = -Math.PI / 2;
    planeMesh.position.y = -0.015;
    planeMesh.renderOrder = -2;
    this.workplaneGroup.add(planeMesh);

    this.scene.add(this.workplaneGroup);
  };

  P._initTinkerHandles = function () {
    this.handleRoot = new THREE.Group();
    this.handleRoot.visible = false;
    this.scene.add(this.handleRoot);

    this._handles = [];
    this._handleMeshes = [];

    var self = this;
    function makeHandleMesh(geo, color, strokeColor, hitRadius, meta) {
      var holder = new THREE.Group();
      var mat = new THREE.MeshBasicMaterial({
        color: color,
        depthTest: false,
        transparent: true,
        opacity: 0.96
      });
      var vis = new THREE.Mesh(geo, mat);
      vis.renderOrder = 45;
      holder.add(vis);

      if (strokeColor) {
        var edges = new THREE.LineSegments(
          new THREE.EdgesGeometry(geo, 20),
          new THREE.LineBasicMaterial({ color: strokeColor, depthTest: false, transparent: true, opacity: 0.95 })
        );
        edges.renderOrder = 46;
        holder.add(edges);
      }

      var hitGeo = new THREE.SphereGeometry(hitRadius || 1.25, 10, 8);
      var hitMat = new THREE.MeshBasicMaterial({ visible: false });
      var hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData.handleMeta = meta;
      hitMesh.userData.isHandle = true;
      hitMesh.userData.visMesh = vis;
      hitMesh.userData.baseColor = color;
      holder.add(hitMesh);

      self.handleRoot.add(holder);
      self._handles.push({ holder: holder, vis: vis, hit: hitMesh, meta: meta });
      self._handleMeshes.push(hitMesh);
      return holder;
    }

    var cornerGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (pair) {
      makeHandleMesh(cornerGeo, '#ffffff', '#1e293b', 1.35, {
        type: 'resize_xz',
        sxSign: pair[0],
        szSign: pair[1],
        cursor: 'nwse-resize',
        tip: '모서리 끌기: 가로·깊이 함께 조절 (Shift: 비율 유지)'
      });
    });

    var sideGeo = new THREE.BoxGeometry(0.75, 0.75, 0.75);
    [[1, 0, 'resize_x'], [-1, 0, 'resize_x'], [0, 1, 'resize_z'], [0, -1, 'resize_z']].forEach(function (d) {
      makeHandleMesh(sideGeo, '#1e293b', '#ffffff', 1.25, {
        type: d[2],
        sxSign: d[0],
        szSign: d[1],
        cursor: d[2] === 'resize_x' ? 'ew-resize' : 'ns-resize',
        tip: d[2] === 'resize_x' ? '가로 크기 조절' : '깊이 크기 조절'
      });
    });

    var topGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    makeHandleMesh(topGeo, '#ffffff', '#1e293b', 1.35, {
      type: 'resize_y',
      cursor: 'ns-resize',
      tip: '위쪽 네모 끌기: 높이 조절'
    });

    var coneGeo = new THREE.ConeGeometry(0.72, 1.5, 16);
    makeHandleMesh(coneGeo, '#1e293b', '#0095d9', 1.5, {
      type: 'lift_y',
      cursor: 'ns-resize',
      tip: '검정 화살표 끌기: 위로 들기 / 바닥으로 내리기'
    });

    // Rotation curved arc handle at front-bottom
    var arcCurve = new THREE.EllipseCurve(0, 0, 1.1, 1.1, 0.25 * Math.PI, 1.25 * Math.PI, false, 0);
    var arcPts = arcCurve.getPoints(16).map(function (p) { return new THREE.Vector3(p.x, 0, p.y); });
    var arcGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(arcPts), 16, 0.14, 8, false);
    makeHandleMesh(arcGeo, '#0095d9', null, 1.65, {
      type: 'rotate_y',
      cursor: 'grab',
      tip: '회전 화살표 끌기: 돌리기 (Shift: 45°씩)'
    });

    // Dashed vertical drop guide line shown while lifting an object
    var guideGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1, 0)
    ]);
    this.liftGuideLine = new THREE.Line(
      guideGeo,
      new THREE.LineDashedMaterial({ color: '#0095d9', dashSize: 0.7, gapSize: 0.45, depthTest: false, transparent: true, opacity: 0.9 })
    );
    this.liftGuideLine.visible = false;
    this.liftGuideLine.renderOrder = 39;
    this.scene.add(this.liftGuideLine);
  };

  P._updateTinkerHandles = function () {
    if (!this.handleRoot) return;
    var item = this.getSelectedItem();
    var g = item ? this.meshesById.get(item.id) : null;
    var show = Boolean(
      this.gizmoStyle === 'tinker' &&
      this.mode === 'select' &&
      item && g &&
      item.visible !== false &&
      !item.locked &&
      item.kind !== 'pipe_path'
    );
    this.handleRoot.visible = show;
    if (!show) {
      if (this.liftGuideLine) this.liftGuideLine.visible = false;
      return;
    }

    var sx = Math.max(0.2, Number(item.sx) || 1);
    var sy = Math.max(0.15, Number(item.sy) || 1);
    var sz = Math.max(0.2, Number(item.sz) || 1);
    var hx = sx / 2, hy = sy / 2, hz = sz / 2;

    g.updateMatrixWorld(true);
    var wPos = new THREE.Vector3(item.x, item.y, item.z);
    var wQuat = g.quaternion.clone();
    var box = new THREE.Box3().setFromObject(g);

    var camDist = this.camera.position.distanceTo(wPos);
    var hScale = Math.max(0.45, Math.min(2.1, camDist * 0.017));
    if (this.projection === 'ortho') {
      hScale = Math.max(0.45, Math.min(2.1, 1.3 / Math.max(0.25, this.orthoCam.zoom)));
    }
    var offOut = hScale * 0.95;

    for (var i = 0; i < this._handles.length; i++) {
      var h = this._handles[i];
      var m = h.meta;
      h.holder.scale.setScalar(hScale);

      if (m.type === 'resize_xz' || m.type === 'resize_x' || m.type === 'resize_z') {
        var lx = m.sxSign * (hx + (m.sxSign ? 0.25 * hScale : 0));
        var lz = m.szSign * (hz + (m.szSign ? 0.25 * hScale : 0));
        var local = new THREE.Vector3(lx, -hy, lz).applyQuaternion(wQuat).add(wPos);
        h.holder.position.copy(local);
        h.holder.quaternion.copy(wQuat);
      } else if (m.type === 'resize_y') {
        var topWorld = new THREE.Vector3(0, hy + 0.35 * hScale, 0).applyQuaternion(wQuat).add(wPos);
        h.holder.position.copy(topWorld);
        h.holder.quaternion.copy(wQuat);
      } else if (m.type === 'lift_y') {
        h.holder.position.set(wPos.x, Math.max(box.max.y, wPos.y + hy) + 2.4 * hScale, wPos.z);
        h.holder.quaternion.identity();
      } else if (m.type === 'rotate_y') {
        var rotLocal = new THREE.Vector3(0, -hy, hz + offOut + 1.8 * hScale).applyQuaternion(wQuat).add(wPos);
        h.holder.position.copy(rotLocal);
        h.holder.quaternion.copy(wQuat);
      }
    }

    if (this.liftGuideLine) {
      if (this._handleDrag && this._handleDrag.type === 'lift_y') {
        var bottomY = box.min.y;
        var arr = this.liftGuideLine.geometry.attributes.position.array;
        arr[0] = wPos.x; arr[1] = this.workplaneY; arr[2] = wPos.z;
        arr[3] = wPos.x; arr[4] = bottomY; arr[5] = wPos.z;
        this.liftGuideLine.geometry.attributes.position.needsUpdate = true;
        this.liftGuideLine.computeLineDistances();
        this.liftGuideLine.visible = true;
      } else {
        this.liftGuideLine.visible = false;
      }
    }
  };

  P._initHelpers = function () {
    // Tinkercad-style Workplane (sky-blue surface + 1cm/10cm grid + corner text)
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

    // Selection bounding box helper
    this.selBox = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), '#0095d9');
    this.selBox.visible = false;
    this.scene.add(this.selBox);

    // Subtle hover highlight box helper
    this.hoverBox = new THREE.BoxHelper(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1)), '#74c0fc');
    this.hoverBox.visible = false;
    this.scene.add(this.hoverBox);

    // Tinkercad direct manipulation handles
    this._initTinkerHandles();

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

  P._refreshAirflowFromItems = function () {
    var flows = [];
    this.items.forEach(function (it) {
      if (it && Array.isArray(it.flows)) flows = flows.concat(it.flows);
    });
    if (this.airflowGroup) {
      this.scene.remove(this.airflowGroup);
      CRStudio.Geometry.disposeObject3D(this.airflowGroup);
    }
    if (!flows.length) {
      this._buildAirflowArrows();
      return;
    }
    this.airflowGroup = new THREE.Group();
    flows.forEach(function (f) {
      if (!f || !Array.isArray(f.p) || !Array.isArray(f.d)) return;
      var len = Math.max(0.5, Number(f.len) || 5);
      var arrow = new THREE.ArrowHelper(
        new THREE.Vector3(f.d[0], f.d[1], f.d[2]).normalize(),
        new THREE.Vector3(f.p[0], f.p[1], f.p[2]),
        len,
        new THREE.Color(f.color || '#22d3ee').getHex(),
        Math.min(2.2, len * 0.4),
        Math.min(1.1, len * 0.22)
      );
      arrow.line.material.transparent = true;
      arrow.line.material.opacity = 0.8;
      arrow.cone.material.transparent = true;
      arrow.cone.material.opacity = 0.9;
      this.airflowGroup.add(arrow);
    }, this);
    this.airflowGroup.visible = this.airflowVisible;
    this.scene.add(this.airflowGroup);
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

    // Airshower side-wall horizontal full-body jet arrows (+Z from back wall P12 Pro fan)
    [10.0, 14.5, 19.0].forEach(function (ay) {
      [29.5, 35.5].forEach(function (ax) {
        var asArr = new THREE.ArrowHelper(
          new THREE.Vector3(0, 0, 1),
          new THREE.Vector3(ax, ay, -11.2),
          18,
          0xfbbf24,
          2.2,
          1.0
        );
        asArr.line.material.transparent = true;
        asArr.line.material.opacity = 0.85;
        asArr.cone.material.transparent = true;
        asArr.cone.material.opacity = 0.92;
        this.airflowGroup.add(asArr);
      }, this);
    }, this);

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

    // Capture-phase pointerdown: 1) Tinkercad handles  2) Direct drag on any unlocked object
    dom.addEventListener('pointerdown', function (e) {
      if (e.button === 0 && self.mode === 'select' && (!self.transform.enabled || (!self.transform.axis && !self.transform.dragging))) {
        self._updatePointer(e);

        // 1. Check Tinkercad direct manipulation handles first
        if (self.handleRoot && self.handleRoot.visible && self.gizmoStyle === 'tinker') {
          self.raycaster.setFromCamera(self.pointer, self.camera);
          var hHits = self.raycaster.intersectObjects(self._handleMeshes, false);
          if (hHits.length > 0) {
            var sel = self.getSelectedItem();
            var sg = sel ? self.meshesById.get(sel.id) : null;
            if (sel && sg && !sel.locked) {
              var meta = hHits[0].object.userData.handleMeta;
              var handleWorld = new THREE.Vector3();
              hHits[0].object.getWorldPosition(handleWorld);
              sg.updateMatrixWorld(true);
              var sBox = new THREE.Box3().setFromObject(sg);
              var origQuat = sg.quaternion.clone();
              var camDir = new THREE.Vector3();
              self.camera.getWorldDirection(camDir);
              camDir.y = 0;
              if (camDir.lengthSq() < 0.001) camDir.set(0, 0, -1);
              camDir.normalize();
              var vertPlane = new THREE.Plane().setFromNormalAndCoplanarPoint(camDir.clone().negate(), handleWorld);
              var horizPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -sel.y);
              var startPt = new THREE.Vector3();
              var activePlane = (meta.type === 'lift_y' || meta.type === 'resize_y') ? vertPlane : horizPlane;
              if (!self.raycaster.ray.intersectPlane(activePlane, startPt)) startPt.copy(handleWorld);

              self._handleDrag = {
                itemId: sel.id,
                type: meta.type,
                sxSign: meta.sxSign || 0,
                szSign: meta.szSign || 0,
                plane: activePlane,
                origX: sel.x,
                origY: sel.y,
                origZ: sel.z,
                origSx: Math.max(0.2, Number(sel.sx) || 1),
                origSy: Math.max(0.15, Number(sel.sy) || 1),
                origSz: Math.max(0.2, Number(sel.sz) || 1),
                origRy: Number(sel.ry) || 0,
                origBottomY: sBox.min.y,
                origQuat: origQuat,
                invQuat: origQuat.clone().invert(),
                startPt: startPt.clone(),
                startAngle: Math.atan2(startPt.x - sel.x, startPt.z - sel.z),
                moved: false
              };
              self._pointerDownPos = { x: e.clientX, y: e.clientY, button: e.button };
              self.controls.enabled = false;
              dom.style.cursor = meta.cursor || 'grabbing';
              self._status(meta.tip || '끌어서 조절하세요');
              e.stopImmediatePropagation();
              return;
            }
          }
        }

        // 2. Direct click-and-drag on unlocked object body (Tinkercad mode: all objects; CAD mode: fans)
        var hit = self._raycastObjects({ skipLocked: true, skipZones: true, skipTransparentPanels: false });
        if (hit && hit.object && hit.object.userData.itemId) {
          var hitItem = self.getItemById(hit.object.userData.itemId);
          var allowDirect = hitItem && !hitItem.locked && hitItem.kind !== 'pipe_path' && (
            self.gizmoStyle === 'tinker' ||
            hitItem.kind === 'fan_120' ||
            hitItem.kind === 'fan_80' ||
            hitItem.directDrag === true
          );
          if (allowDirect) {
            if (e.altKey) {
              self.select(hitItem.id);
              self.duplicateSelected();
              hitItem = self.getSelectedItem();
            } else if (self.selectedId !== hitItem.id) {
              self.select(hitItem.id);
            }
            var dragPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -hitItem.y);
            var startD = new THREE.Vector3();
            self.raycaster.setFromCamera(self.pointer, self.camera);
            if (self.raycaster.ray.intersectPlane(dragPlane, startD)) {
              self._directDrag = {
                itemId: hitItem.id,
                plane: dragPlane,
                origX: hitItem.x,
                origZ: hitItem.z,
                offsetX: hitItem.x - startD.x,
                offsetZ: hitItem.z - startD.z,
                startClientX: e.clientX,
                startClientY: e.clientY,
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
        if (self.mode === 'place') {
          self.clearDropPreview();
          self.setMode('select');
          self._status('부품 배치를 취소했습니다.');
          return;
        }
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
      if (self._handleDrag) {
        self._applyHandleDrag(e);
        return;
      }
      if (self._directDrag) {
        var drag = self._directDrag;
        var dxPx = e.clientX - drag.startClientX;
        var dyPx = e.clientY - drag.startClientY;
        if (!drag.moved && (dxPx * dxPx + dyPx * dyPx) < 16) return;
        self._updatePointer(e);
        var item = self.getItemById(drag.itemId);
        if (!item) return;
        self.raycaster.setFromCamera(self.pointer, self.camera);
        var pt = new THREE.Vector3();
        if (self.raycaster.ray.intersectPlane(drag.plane, pt)) {
          var nx = self._snapVal(pt.x + drag.offsetX);
          var nz = self._snapVal(pt.z + drag.offsetZ);
          if (e.shiftKey) {
            if (Math.abs(nx - drag.origX) >= Math.abs(nz - drag.origZ)) nz = drag.origZ;
            else nx = drag.origX;
          }
          if (nx !== item.x || nz !== item.z || !drag.moved) {
            drag.moved = true;
            item.x = nx;
            item.z = nz;
            var g = self.meshesById.get(item.id);
            if (g) g.position.set(item.x, item.y, item.z);
            self._updateSelectionBox();
            self._updateTinkerHandles();
            self._status('이동 중: X ' + self._fmtLen(item.x) + ' · Z ' + self._fmtLen(item.z) + (e.shiftKey ? ' (직선 고정)' : ''));
            if (self.cb.onSelect) self.cb.onSelect(item);
          }
        }
        return;
      }
      self._handlePointerMove(e);
    });

    function endAllDrags() {
      var didSomething = false;
      if (self._handleDrag) {
        var hd = self._handleDrag;
        self._handleDrag = null;
        self.controls.enabled = true;
        dom.style.cursor = 'default';
        if (self.liftGuideLine) self.liftGuideLine.visible = false;
        if (hd.moved) {
          var hItem = self.getItemById(hd.itemId);
          if (hItem) {
            if (hd.type === 'resize_xz' || hd.type === 'resize_x' || hd.type === 'resize_z' || hd.type === 'resize_y') {
              var hg = self.meshesById.get(hItem.id);
              if (hg) hg.scale.set(1, 1, 1);
              self._rebuildMesh(hItem);
            }
            self._recomputeBounds();
            self._pushHistory();
            self._emitChange();
            self._rebuildLabels();
            self._updateTinkerHandles();
            if (self.cb.onSelect) self.cb.onSelect(hItem);
            if (hd.type === 'rotate_y') {
              self._status('"' + hItem.name + '" 회전 완료: ' + round(hItem.ry, 1) + '°');
            } else if (hd.type === 'lift_y') {
              var lg = self.meshesById.get(hItem.id);
              var lb = lg ? new THREE.Box3().setFromObject(lg) : null;
              var elev = lb ? (lb.min.y - self.workplaneY) : hItem.y;
              self._status('"' + hItem.name + '" 바닥에서 높이: ' + self._fmtLen(elev));
            } else {
              self._status('"' + hItem.name + '" 크기 조절 완료 (' + self._fmtNum(hItem.sx) + '×' + self._fmtNum(hItem.sz) + '×' + self._fmtNum(hItem.sy) + self.unit + ')');
            }
          }
          didSomething = true;
        }
      }
      if (self._directDrag) {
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
          self._updateTinkerHandles();
          if (item) {
            if (self.cb.onSelect) self.cb.onSelect(item);
            self._status('"' + item.name + '" 이동 완료 (X ' + self._fmtLen(item.x) + ', Z ' + self._fmtLen(item.z) + ')');
          }
          didSomething = true;
        }
      }
      return didSomething;
    }

    dom.addEventListener('pointerup', function (e) {
      var didDrag = endAllDrags();
      if (!self._pointerDownPos || e.button !== 0) return;
      var dx = e.clientX - self._pointerDownPos.x;
      var dy = e.clientY - self._pointerDownPos.y;
      self._pointerDownPos = null;
      if (didDrag) return;
      if (dx * dx + dy * dy > 25) return; // dragged to orbit
      self._handleClick(e);
    });

    dom.addEventListener('pointercancel', function () {
      endAllDrags();
      self._pointerDownPos = null;
    });

    window.addEventListener('blur', function () {
      endAllDrags();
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
      if (opts.skipLocked && it.locked && it.category !== 'wiring') return;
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
      if (opts.skipLocked && it.locked && it.category !== 'wiring') return false;
      return true;
    }, this);
    if (!filtered.length) return null;

    var nonZone = filtered.find(function (h) {
      var it = this.getItemById(h.object.userData.itemId);
      return it && it.kind !== 'zone' && !it.ignoreHit;
    }, this);
    if (nonZone && (this.getItemById(nonZone.object.userData.itemId) || {}).category === 'wiring') return nonZone;
    if (nonZone) {
      var fanHit = filtered.find(function (h) {
        var it = this.getItemById(h.object.userData.itemId);
        return it && (it.kind === 'fan_120' || it.kind === 'fan_80' || it.directDrag === true) && (h.distance - nonZone.distance < 0.8);
      }, this);
      if (fanHit) return fanHit;
    }
    return nonZone || filtered[0];
  };

  P._applyHandleDrag = function (e) {
    var hd = this._handleDrag;
    if (!hd) return;
    var item = this.getItemById(hd.itemId);
    var g = this.meshesById.get(hd.itemId);
    if (!item || !g) return;

    this._updatePointer(e);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    var pt = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(hd.plane, pt)) return;

    hd.moved = true;

    if (hd.type === 'lift_y') {
      var dy = pt.y - hd.startPt.y;
      var targetBottom = this._snapVal((hd.origBottomY + dy) - this.workplaneY) + this.workplaneY;
      var shiftY = targetBottom - hd.origBottomY;
      item.y = round(hd.origY + shiftY, 2);
      g.position.y = item.y;
      this._updateSelectionBox();
      this._updateTinkerHandles();
      this._status('바닥에서 높이: ' + this._fmtLen(targetBottom - this.workplaneY) + ' (아래로 내리면 바닥에 밀착)');
      if (this.cb.onSelect) this.cb.onSelect(item);
      return;
    }

    if (hd.type === 'resize_y') {
      var dH = pt.y - hd.startPt.y;
      var newSy = Math.max(0.2, this._snapVal(hd.origSy + dH));
      item.sy = newSy;
      item.y = round(hd.origBottomY + newSy / 2, 2);
      g.scale.set(1, newSy / hd.origSy, 1);
      g.position.y = item.y;
      this._updateSelectionBox();
      this._updateTinkerHandles();
      this._status('높이 조절: ' + this._fmtLen(newSy));
      if (this.cb.onSelect) this.cb.onSelect(item);
      return;
    }

    if (hd.type === 'rotate_y') {
      var ang = Math.atan2(pt.x - item.x, pt.z - item.z);
      var deltaDeg = THREE.MathUtils.radToDeg(ang - hd.startAngle);
      var step = e.shiftKey ? 45 : (this.rotSnap || 15);
      var newRy = hd.origRy + deltaDeg;
      if (step > 0) newRy = Math.round(newRy / step) * step;
      newRy = round(((newRy + 180) % 360 + 360) % 360 - 180, 1);
      item.ry = newRy;
      g.rotation.y = THREE.MathUtils.degToRad(newRy);
      this._updateSelectionBox();
      this._updateTinkerHandles();
      this._status('회전 각도: ' + newRy + '°' + (e.shiftKey ? ' (45° 스냅)' : ''));
      if (this.cb.onSelect) this.cb.onSelect(item);
      return;
    }

    // Horizontal resize (resize_xz, resize_x, resize_z) keeping opposite side anchored
    var worldDelta = pt.clone().sub(hd.startPt);
    var localDelta = worldDelta.applyQuaternion(hd.invQuat);
    var newSx = hd.origSx;
    var newSz = hd.origSz;
    if (hd.type === 'resize_x' || hd.type === 'resize_xz') {
      newSx = Math.max(0.2, this._snapVal(hd.origSx + localDelta.x * hd.sxSign));
    }
    if (hd.type === 'resize_z' || hd.type === 'resize_xz') {
      newSz = Math.max(0.2, this._snapVal(hd.origSz + localDelta.z * hd.szSign));
    }
    if (e.shiftKey && hd.type === 'resize_xz') {
      var ratioX = newSx / hd.origSx;
      var ratioZ = newSz / hd.origSz;
      var uni = Math.abs(ratioX - 1) >= Math.abs(ratioZ - 1) ? ratioX : ratioZ;
      newSx = Math.max(0.2, round(hd.origSx * uni, 2));
      newSz = Math.max(0.2, round(hd.origSz * uni, 2));
    }

    var localShift = new THREE.Vector3(
      (newSx - hd.origSx) * 0.5 * hd.sxSign,
      0,
      (newSz - hd.origSz) * 0.5 * hd.szSign
    );
    var worldShift = localShift.applyQuaternion(hd.origQuat);
    item.sx = newSx;
    item.sz = newSz;
    item.x = round(hd.origX + worldShift.x, 2);
    item.z = round(hd.origZ + worldShift.z, 2);
    g.scale.set(newSx / hd.origSx, 1, newSz / hd.origSz);
    g.position.set(item.x, item.y, item.z);
    this._updateSelectionBox();
    this._updateTinkerHandles();
    this._status('크기 조절: 가로 ' + this._fmtLen(newSx) + ' × 깊이 ' + this._fmtLen(newSz));
    if (this.cb.onSelect) this.cb.onSelect(item);
  };

  P._handlePointerMove = function (e) {
    this._updatePointer(e);

    if (this.mode === 'place' && this._placeKind) {
      this.updateDropPreview(this._placeKind, e.clientX, e.clientY);
      return;
    }

    if (this.mode === 'workplane_pick') {
      var wh = this._raycastObjects({ skipZones: true });
      if (wh && wh.face) {
        var wn = wh.face.normal.clone().transformDirection(wh.object.matrixWorld).normalize();
        this.snapGhost.position.copy(wh.point).addScaledVector(wn, 0.08);
        var wq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), wn);
        this.snapGhost.quaternion.copy(wq);
        this.snapGhost.visible = true;
        this._status('클릭하면 Y=' + this._fmtLen(wh.point.y) + ' 높이에 임시 작업 평면을 놓습니다. (빈 곳 클릭: 바닥으로 복귀)');
      } else {
        this.snapGhost.visible = false;
        this._status('빈 곳을 클릭하면 바닥(Y=0) 작업 평면으로 돌아갑니다.');
      }
      return;
    }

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

    // Default select mode: report cursor on workplane + handle/object hover feedback
    var fp = this._raycastElevationPlane(this.workplaneY);
    if (fp && this.cb.onCursorMove) this.cb.onCursorMove(fp);

    // Handle hover highlight
    if (this.handleRoot && this.handleRoot.visible && this.gizmoStyle === 'tinker') {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      var hHits = this.raycaster.intersectObjects(this._handleMeshes, false);
      if (this._hoveredHandle && (!hHits.length || hHits[0].object !== this._hoveredHandle)) {
        this._hoveredHandle.userData.visMesh.material.color.set(this._hoveredHandle.userData.baseColor);
        this._hoveredHandle = null;
      }
      if (hHits.length > 0) {
        var hm = hHits[0].object;
        hm.userData.visMesh.material.color.set('#f59f00');
        this._hoveredHandle = hm;
        this.renderer.domElement.style.cursor = hm.userData.handleMeta.cursor || 'pointer';
        this.hoverBox.visible = false;
        return;
      }
    }

    // Object hover outline
    var hoverHit = this._raycastObjects({ skipLocked: true, skipZones: true });
    if (hoverHit && hoverHit.object.userData.itemId && hoverHit.object.userData.itemId !== this.selectedId) {
      var hid = hoverHit.object.userData.itemId;
      var hg = this.meshesById.get(hid);
      if (hg && hg.visible) {
        this.hoverBox.setFromObject(hg);
        this.hoverBox.visible = true;
        this._hoveredId = hid;
        var hoverItem = this.getItemById(hid);
        if (hoverItem && hoverItem.category === 'wiring') {
          if (hoverItem.wire) this.hoverBox.visible = false;
          this.renderer.domElement.style.cursor = 'pointer';
          return;
        }
        this.renderer.domElement.style.cursor = 'grab';
        return;
      }
    }
    this.hoverBox.visible = false;
    this._hoveredId = null;
    this.renderer.domElement.style.cursor = 'default';
  };

  P._handleClick = function (e) {
    this._updatePointer(e);

    if (this.mode === 'place' && this._placeKind) {
      this.updateDropPreview(this._placeKind, e.clientX, e.clientY);
      this.commitDropPreview();
      return;
    }

    if (this.mode === 'workplane_pick') {
      var wh = this._raycastObjects({ skipZones: true });
      if (wh && wh.point) {
        this.setWorkplaneY(round(wh.point.y, 2));
        this._status('작업 평면을 Y=' + this._fmtLen(this.workplaneY) + ' 높이로 이동했습니다. (빈 곳 클릭으로 복귀)');
      } else {
        this.setWorkplaneY(0);
        this._status('기본 바닥 작업 평면(Y=0)으로 돌아왔습니다.');
      }
      this.setMode('select');
      return;
    }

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

    function sanitizeItem(it) {
      if (!it || typeof it !== 'object') return;
      ['x', 'y', 'z', 'rx', 'ry', 'rz'].forEach(function (k) {
        var n = Number(it[k]);
        it[k] = Number.isFinite(n) ? n : 0;
      });
      ['sx', 'sy', 'sz'].forEach(function (k) {
        var n = Number(it[k]);
        it[k] = (Number.isFinite(n) && n > 0.01) ? n : 1;
      });
      if (it.kind === 'pipe_path' && Array.isArray(it.points)) {
        it.points = it.points.filter(function (pt) {
          return Array.isArray(pt) && pt.length >= 3 &&
            Number.isFinite(Number(pt[0])) &&
            Number.isFinite(Number(pt[1])) &&
            Number.isFinite(Number(pt[2]));
        }).map(function (pt) {
          return [Number(pt[0]), Number(pt[1]), Number(pt[2])];
        });
      }
    }

    this.items = cloneItems(items);
    this.items.forEach(function (it) {
      sanitizeItem(it);
      this._normalizeItemForSensorDisplay(it);
      var g = CRStudio.Geometry.buildObject3D(it, this.clipPlanes);
      this.meshesById.set(it.id, g);
      this.designRoot.add(g);
    }, this);

    this._recomputeBounds();
    this._applySectionPlanes();
    this._refreshAirflowFromItems();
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
    if (this.cb && typeof this.cb.onSave === 'function') {
      this.cb.onSave(this.items);
    }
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
      if (this.gizmoStyle === 'cad') {
        this.transform.attach(g);
        this.transform.setMode(this.transformMode);
      } else {
        this.transform.detach();
      }
    } else {
      this.transform.detach();
    }
    this._updateSelectionBox();
    this._updateTinkerHandles();
    this._rebuildLabels();
    if (focusCam) this.setView('focus');
    if (this.cb.onSelect) this.cb.onSelect(item);
    if (item.category === 'wiring') this._status(item.name);
    if (this.mode === 'select' && !item.locked && item.kind !== 'pipe_path') {
      this._status('"' + item.name + '" 선택됨 — 몸통 끌기(이동) · 흰 네모(크기) · ▲(높이) · 곡선(회전)');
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
    var dy = box.min.y - this.workplaneY;
    this.updateItem(sel.id, { y: round(sel.y - dy, 2) }, { rebuild: false, recordHistory: true });
    this._status('"' + sel.name + '" 작업 평면에 딱 붙였습니다.');
  };

  P.setGizmoStyle = function (style) {
    this.gizmoStyle = (style === 'cad') ? 'cad' : 'tinker';
    this.transform.enabled = (this.gizmoStyle === 'cad');
    this.transform.visible = (this.gizmoStyle === 'cad');
    if (this.gizmoStyle === 'cad') {
      var sel = this.getSelectedItem();
      var g = sel ? this.meshesById.get(sel.id) : null;
      if (sel && g && this.mode === 'select' && sel.visible !== false && !sel.locked && sel.kind !== 'pipe_path') {
        this.transform.attach(g);
        this.transform.setMode(this.transformMode);
      }
    } else {
      this.transform.detach();
    }
    this._updateTinkerHandles();
    this._status(this.gizmoStyle === 'cad' ? 'CAD 3축 화살표 모드로 전환했습니다.' : '초보자 쉬운 핸들 모드로 전환했습니다.');
  };

  P.setWorkplaneY = function (y) {
    this.workplaneY = round(Number(y) || 0, 2);
    this._buildGrid(this.theme === 'light');
    this._updateTinkerHandles();
    if (this.cb.onWorkplaneChange) this.cb.onWorkplaneChange(this.workplaneY);
  };

  P.startPlaceMode = function (kind) {
    var tpl = CRStudio.findCatalogItem(kind);
    if (!tpl) return;
    this.clearDropPreview();
    this._placeKind = kind;
    this.setMode('place');
    this._status('"' + tpl.name + '" 배치: 파란 작업 평면이나 벽 위에 올려놓고 클릭하세요. (취소: Esc)');
  };

  P.updateDropPreview = function (kind, clientX, clientY) {
    var tpl = CRStudio.findCatalogItem(kind);
    if (!tpl) return;
    var rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    if (!this._placeGhost || this._placeGhost.userData.placeKind !== kind) {
      this.clearDropPreview();
      var previewItem = CRStudio.createItemFromCatalog(kind, {
        id: '__place_ghost__',
        opacity: Math.min(0.65, tpl.opacity !== undefined ? tpl.opacity : 0.65)
      });
      this._placeGhost = CRStudio.Geometry.buildObject3D(previewItem, []);
      this._placeGhost.userData.placeKind = kind;
      this.scene.add(this._placeGhost);
      this._placeKind = kind;
    }

    var hit = this._raycastObjects({ skipZones: true });
    var pose = { x: 20, y: this.workplaneY + tpl.sy / 2, z: 0, rx: 0, ry: 0, rz: 0 };
    if (hit && hit.face && !hit.object.userData.isEdge) {
      var n = hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
      if (Math.abs(n.y) > 0.75) {
        // Horizontal surface (top of box/floor)
        pose.x = this._snapVal(hit.point.x);
        pose.z = this._snapVal(hit.point.z);
        pose.y = round(hit.point.y + tpl.sy / 2, 2);
      } else {
        // Vertical wall surface
        var halfD = Math.min(tpl.sx, tpl.sz) / 2;
        var pos = hit.point.clone().addScaledVector(n, halfD + 0.02);
        var q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
        var eul = new THREE.Euler().setFromQuaternion(q, 'YXZ');
        pose.x = round(pos.x, 2);
        pose.y = round(pos.y, 2);
        pose.z = round(pos.z, 2);
        pose.rx = round(THREE.MathUtils.radToDeg(eul.x), 1);
        pose.ry = round(THREE.MathUtils.radToDeg(eul.y), 1);
        pose.rz = round(THREE.MathUtils.radToDeg(eul.z), 1);
      }
    } else {
      var wp = this._raycastElevationPlane(this.workplaneY);
      if (wp) {
        pose.x = wp.x;
        pose.z = wp.z;
        pose.y = round(this.workplaneY + tpl.sy / 2, 2);
      }
    }

    this._placePose = pose;
    this._placeGhost.position.set(pose.x, pose.y, pose.z);
    this._placeGhost.rotation.set(
      THREE.MathUtils.degToRad(pose.rx),
      THREE.MathUtils.degToRad(pose.ry),
      THREE.MathUtils.degToRad(pose.rz)
    );
    this._placeGhost.visible = true;
    if (this.cb.onCursorMove) this.cb.onCursorMove(pose);
  };

  P.commitDropPreview = function () {
    if (!this._placeKind || !this._placePose) return null;
    var kind = this._placeKind;
    var pose = this._placePose;
    this.clearDropPreview();
    var newItem = CRStudio.createItemFromCatalog(kind, pose);
    this.addItem(newItem);
    this.setMode('select');
    this._status('"' + newItem.name + '" 배치 완료! 몸통을 끌어 이동하거나 네모 핸들로 크기를 조절하세요.');
    return newItem;
  };

  P.clearDropPreview = function () {
    if (this._placeGhost) {
      this.scene.remove(this._placeGhost);
      CRStudio.Geometry.disposeObject3D(this._placeGhost);
      this._placeGhost = null;
    }
    this._placeKind = null;
    this._placePose = null;
  };

  P.nudgeSelected = function (dxScreen, dzScreen, dyStep, multiplier) {
    var sel = this.getSelectedItem();
    if (!sel || sel.locked || sel.kind === 'pipe_path') return;
    var step = (this.transSnap > 0 ? this.transSnap : 0.5) * (multiplier || 1);
    var patch = {};
    if (dyStep) {
      patch.y = round(sel.y + dyStep * step, 2);
    }
    if (dxScreen || dzScreen) {
      var fwd = new THREE.Vector3();
      this.camera.getWorldDirection(fwd);
      fwd.y = 0;
      if (fwd.lengthSq() < 0.001) fwd.set(0, 0, -1);
      fwd.normalize();
      var right = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
      var move = new THREE.Vector3().addScaledVector(right, dxScreen * step).addScaledVector(fwd, dzScreen * step);
      patch.x = round(sel.x + move.x, 2);
      patch.z = round(sel.z + move.z, 2);
    }
    this.updateItem(sel.id, patch, { rebuild: false, recordHistory: true });
    this._status('미세 이동: X ' + this._fmtLen(sel.x) + ' · Z ' + this._fmtLen(sel.z) + (dyStep ? ' · Y ' + this._fmtLen(sel.y) : ''));
  };

  P.orbitByDelta = function (dAzimuthRad, dPolarRad) {
    var offset = this.camera.position.clone().sub(this.controls.target);
    var sph = new THREE.Spherical().setFromVector3(offset);
    sph.theta += dAzimuthRad;
    sph.phi = Math.max(0.08, Math.min(Math.PI - 0.08, sph.phi + dPolarRad));
    offset.setFromSpherical(sph);
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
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
    if (this.mode === 'select' && (item.kind === 'fan_120' || item.kind === 'fan_80' || item.directDrag === true)) {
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
    if (mode !== 'place') {
      this.clearDropPreview();
    }
    if (mode !== 'pipe_draw') {
      this.pipePoints = [];
      this._clearGroup(this.pipePreviewGroup);
    }

    if (mode === 'select') {
      var sel = this.getSelectedItem();
      var g = sel ? this.meshesById.get(sel.id) : null;
      if (this.gizmoStyle === 'cad' && sel && g && sel.visible !== false && !sel.locked && sel.kind !== 'pipe_path') {
        this.transform.attach(g);
      } else {
        this.transform.detach();
      }
      this._updateTinkerHandles();
      this.renderer.domElement.style.cursor = 'default';
      this._status('준비 완료 — 부품을 끌어 이동하거나 빈 곳을 끌어 화면을 돌려보세요');
    } else {
      this.transform.detach();
      if (this.handleRoot) this.handleRoot.visible = false;
      this.renderer.domElement.style.cursor = 'crosshair';
      if (mode === 'wall_draw') {
        this._status('벽 그리기: 작업 평면에서 시작점과 끝점을 차례로 클릭하세요 (우클릭/Esc: 끝내기)');
      } else if (mode === 'surface_snap') {
        var s = this.getSelectedItem();
        this._status(s ? ('벽에 붙이기: "' + s.name + '" 을(를) 붙일 벽/바닥/천장을 클릭하세요.') : '먼저 붙일 부품을 선택한 뒤 원하는 벽면을 클릭하세요.');
      } else if (mode === 'workplane_pick') {
        this._status('작업 평면 이동: 위에 쌓고 싶은 물체의 윗면을 클릭하세요 (빈 곳 클릭: 바닥으로 복귀)');
      } else if (mode === 'pipe_draw') {
        this._status('배관/덕트 그리기: 지점을 차례로 클릭하고 Enter/더블클릭으로 완료하세요.');
      } else if (mode === 'measure') {
        this._status('자(측정): 두 지점을 클릭하면 거리를 바로 알려줍니다.');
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
    this._buildGrid(this.theme === 'light');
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
    if (box.isEmpty()) {
      box.set(new THREE.Vector3(0, 0, -15), new THREE.Vector3(45, 82, 15));
    }
    box.getCenter(center);
    box.getSize(size);
    if (!Number.isFinite(center.x) || !Number.isFinite(center.y) || !Number.isFinite(center.z) ||
        !Number.isFinite(size.x) || !Number.isFinite(size.y) || !Number.isFinite(size.z)) {
      box.set(new THREE.Vector3(0, 0, -15), new THREE.Vector3(45, 82, 15));
      box.getCenter(center);
      box.getSize(size);
    }
    var dist = Math.min(Math.max(size.x, size.y, size.z, 35) * 1.45, 900);
    var isoDist = this._findZoneBox('본체 외곽') ? dist * 1.2 : dist;

    if (preset === 'focus') {
      var sel = this.getSelectedItem();
      if (!sel) return;
      var g = this.meshesById.get(sel.id);
      if (!g) return;
      g.updateMatrixWorld(true);
      var sb = new THREE.Box3().setFromObject(g);
      sb.getCenter(center);
      sb.getSize(size);
      dist = Math.min(Math.max(size.x, size.y, size.z, 8) * 2.8, 900);
      this.camera.up.set(0, 1, 0);
      this.controls.target.copy(center);
      this.camera.position.copy(center).add(new THREE.Vector3(dist * 0.65, dist * 0.5, dist * 0.85));
      this.controls.update();
      this._lastCamSig = '';
      if (this.cb.onCameraUpdate) this.cb.onCameraUpdate(this.camera);
      return;
    }

    this.camera.up.set(0, 1, 0);
    this.controls.target.copy(center);
    if (preset === 'front') this.camera.position.set(center.x, center.y, center.z + dist * 1.15);
    else if (preset === 'back') this.camera.position.set(center.x, center.y, center.z - dist * 1.15);
    else if (preset === 'side' || preset === 'right') this.camera.position.set(center.x + dist * 1.15, center.y, center.z);
    else if (preset === 'left') this.camera.position.set(center.x - dist * 1.15, center.y, center.z);
    else if (preset === 'top') this.camera.position.set(center.x, center.y + dist * 1.25, center.z + 0.01);
    else if (preset === 'bottom') this.camera.position.set(center.x, center.y - dist * 1.25, center.z + 0.01);
    else this.camera.position.set(center.x + isoDist * 0.68, center.y + isoDist * 0.42, center.z + isoDist * 0.92);
    this.controls.update();
    this._lastCamSig = '';
    if (this.cb.onCameraUpdate) this.cb.onCameraUpdate(this.camera);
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
    var isValidBox = function (bx) {
      return !bx.isEmpty() &&
        Number.isFinite(bx.min.x) && Number.isFinite(bx.min.y) && Number.isFinite(bx.min.z) &&
        Number.isFinite(bx.max.x) && Number.isFinite(bx.max.y) && Number.isFinite(bx.max.z) &&
        Math.abs(bx.min.x) < 2000 && Math.abs(bx.min.y) < 2000 && Math.abs(bx.min.z) < 2000 &&
        Math.abs(bx.max.x) < 2000 && Math.abs(bx.max.y) < 2000 && Math.abs(bx.max.z) < 2000;
    };
    this.meshesById.forEach(function (g, id) {
      var it = this.getItemById(id);
      if (!it || it.visible === false || it.category === 'wiring') return;
      g.updateMatrixWorld(true);
      var ib = new THREE.Box3().setFromObject(g);
      if (isValidBox(ib)) b.union(ib);
    }, this);
    if (!isValidBox(b)) {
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

  P.getWiringState = function () {
    var total = 0, shown = 0;
    this.items.forEach(function (it) {
      if (it.category !== 'wiring') return;
      total++;
      if (it.visible !== false) shown++;
    });
    return { total: total, shown: shown };
  };

  P.setWiringVisible = function (on) {
    var count = 0, sel = this.getSelectedItem();
    if (!on && sel && sel.category === 'wiring') this.clearSelection();
    this.items.forEach(function (it) {
      if (it.category !== 'wiring' || (it.visible !== false) === on) return;
      it.visible = on;
      var g = this.meshesById.get(it.id);
      if (g) g.visible = on;
      count++;
    }, this);
    if (!count) return 0;
    this._updateSelectionBox();
    this._rebuildLabels();
    this._pushHistory();
    this._emitChange();
    this._status(on ? '배선 · 하네스 ' + count + '개를 표시했습니다.' : '배선 · 하네스 ' + count + '개를 숨겼습니다.');
    return count;
  };

  P._updateWireGlow = function (item, group) {
    if (this._wireGlow) {
      if (this._wireGlow.parent) this._wireGlow.parent.remove(this._wireGlow);
      this._wireGlow.material.dispose();
      this._wireGlow = null;
    }
    if (!item || !item.wire || !group || !group.visible) return;
    var src = group.children.filter(function (n) { return n.userData.isWire; })[0];
    if (!src) return;
    var glow = new THREE.Mesh(src.geometry, new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.55, depthTest: false, depthWrite: false }));
    glow.renderOrder = 20;
    glow.raycast = function () {};
    group.add(glow);
    this._wireGlow = glow;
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
    this._updateWireGlow(item, g);
    if (g && g.visible && !item.wire) {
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

  P._addDimLine = function (pA, pB, tickVec, stemVec, text, axisClass, colorHex, editAxis) {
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
    el.className = 'dim-pill dim-' + axisClass + (editAxis ? ' editable' : '');
    el.textContent = text;
    if (editAxis) {
      var self = this;
      el.title = '클릭해서 숫자로 바로 수정';
      el.addEventListener('click', function (ev) {
        ev.stopPropagation();
        var item = self.getSelectedItem();
        if (!item || item.locked || item.kind === 'pipe_path' || el.querySelector('input')) return;
        var curVal = self._fmtNum(Number(item[editAxis]) || 1);
        el.innerHTML = '';
        var inp = document.createElement('input');
        inp.type = 'number';
        inp.step = self.unit === 'mm' ? '1' : (self.unit === 'm' ? '0.01' : '0.1');
        inp.value = curVal;
        inp.className = 'dim-inline-inp';
        el.appendChild(inp);
        inp.focus();
        inp.select();
        var finished = false;
        function commit() {
          if (finished) return;
          finished = true;
          var n = Number(inp.value);
          if (isFinite(n) && n > 0) {
            var cm = self.unit === 'mm' ? (n / 10) : (self.unit === 'm' ? (n * 100) : n);
            cm = Math.max(0.2, round(cm, 2));
            var patch = {};
            patch[editAxis] = cm;
            if (editAxis === 'sy') {
              var g = self.meshesById.get(item.id);
              if (g) {
                var box = new THREE.Box3().setFromObject(g);
                patch.y = round(box.min.y + cm / 2, 2);
              }
            }
            self.updateItem(item.id, patch, { rebuild: true, recordHistory: true });
          } else {
            self._rebuildLabels();
          }
        }
        inp.addEventListener('keydown', function (kev) {
          if (kev.key === 'Enter') { kev.preventDefault(); commit(); }
          else if (kev.key === 'Escape') { finished = true; self._rebuildLabels(); }
        });
        inp.addEventListener('blur', commit);
      });
    }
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
    if (sel && sel.category === 'wiring') sel = null;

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
            '가로 ' + this._fmtNum(sel.sx) + ' ' + u,
            'x', '#0284c7', sel.locked ? null : 'sx'
          );
          // 세로 (Z)
          this._addDimLine(
            new THREE.Vector3(b.max.x + gap, b.min.y, b.min.z),
            new THREE.Vector3(b.max.x + gap, b.min.y, b.max.z),
            new THREE.Vector3(0.7, 0, 0),
            new THREE.Vector3(-gap, 0, 0),
            '깊이 ' + this._fmtNum(sel.sz) + ' ' + u,
            'z', '#059669', sel.locked ? null : 'sz'
          );
          // 높이 (Y)
          this._addDimLine(
            new THREE.Vector3(b.min.x - gap, b.min.y, b.max.z),
            new THREE.Vector3(b.min.x - gap, b.max.y, b.max.z),
            new THREE.Vector3(0.7, 0, 0),
            new THREE.Vector3(gap, 0, 0),
            '높이 ' + this._fmtNum(sel.sy) + ' ' + u,
            'y', '#d97706', sel.locked ? null : 'sy'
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
    var zP = this._findZoneBox('P 분배');
    var zR = this._findZoneBox('R 재순환');
    var zO = this._findZoneBox('본체 외곽');

    if (zB && (zA || zO)) {
      var bB = zB.box, bA = (zO || zA).box;
      var zFront = bB.max.z;
      var yBase = Math.min(0.2, bA.min.y);
      var xLeft = zR ? zR.box.min.x : bB.min.x;
      var stemL = bB.min.x - xLeft + 2.2;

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
      // 전체 가로 (재순환 통로 포함)
      var xWide = zO && zR ? xLeft - (Number(zR.item.outerT) || 0) : bA.min.x;
      this._addDimLine(
        new THREE.Vector3(xWide, yBase, zFront + 5.4),
        new THREE.Vector3(bA.max.x, yBase, zFront + 5.4),
        new THREE.Vector3(0, 0, 0.8),
        new THREE.Vector3(0, 0, -3.2),
        '전체 가로 ' + this._fmtNum(bA.max.x - xWide) + ' ' + u,
        'x', '#38bdf8'
      );
      // 세로 (Z)
      this._addDimLine(
        new THREE.Vector3(bA.max.x + 2.4, yBase, bA.min.z),
        new THREE.Vector3(bA.max.x + 2.4, yBase, bA.max.z),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(-2.4, 0, 0),
        (zO ? '본체 세로 ' : '세로 ') + this._fmtNum(bA.max.z - bA.min.z) + ' ' + u,
        'z', '#20c997'
      );
      if (zO) {
        this._addDimLine(
          new THREE.Vector3(bB.min.x + 1.2, bB.min.y, bB.min.z),
          new THREE.Vector3(bB.min.x + 1.2, bB.min.y, bB.max.z),
          new THREE.Vector3(0.7, 0, 0),
          null,
          'B 세로 ' + this._fmtNum(bB.max.z - bB.min.z) + ' ' + u,
          'z', '#20c997'
        );
      }
      // C 하부 리턴 높이
      if (zC) {
        var bC = zC.box;
        this._addDimLine(
          new THREE.Vector3(xLeft - 2.2, bC.min.y, zFront),
          new THREE.Vector3(xLeft - 2.2, bC.max.y, zFront),
          new THREE.Vector3(0.7, 0, 0),
          new THREE.Vector3(stemL, 0, 0),
          'C 높이 ' + this._fmtNum(bC.max.y - bC.min.y) + ' ' + u,
          'y', '#f59f00'
        );
      }
      // B 청정 높이
      this._addDimLine(
        new THREE.Vector3(xLeft - 2.2, bB.min.y, zFront),
        new THREE.Vector3(xLeft - 2.2, bB.max.y, zFront),
        new THREE.Vector3(0.7, 0, 0),
        new THREE.Vector3(stemL, 0, 0),
        'B 높이 ' + this._fmtNum(bB.max.y - bB.min.y) + ' ' + u,
        'y', '#f59f00'
      );
      // P 분배·HEPA 높이
      if (zP) {
        var bP = zP.box;
        this._addDimLine(
          new THREE.Vector3(xLeft - 2.2, bP.min.y, zFront),
          new THREE.Vector3(xLeft - 2.2, bP.max.y, zFront),
          new THREE.Vector3(0.7, 0, 0),
          new THREE.Vector3(stemL, 0, 0),
          'P 높이 ' + this._fmtNum(bP.max.y - bP.min.y) + ' ' + u,
          'y', '#f59f00'
        );
      }
      // A 상류 높이
      if (zA) {
        var bZ = zA.box;
        var xA = zR ? xLeft : bZ.min.x;
        this._addDimLine(
          new THREE.Vector3(xA - 2.2, bZ.min.y, zFront),
          new THREE.Vector3(xA - 2.2, bZ.max.y, zFront),
          new THREE.Vector3(0.7, 0, 0),
          new THREE.Vector3(bZ.min.x - xA + 2.2, 0, 0),
          'A 높이 ' + this._fmtNum(bZ.max.y - bZ.min.y) + ' ' + u,
          'y', '#f59f00'
        );
      }
      // 전체 높이
      var xTot = zR ? xLeft : bA.min.x;
      this._addDimLine(
        new THREE.Vector3(xTot - 7.0, 0, zFront),
        new THREE.Vector3(xTot - 7.0, bA.max.y, zFront),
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
      if (this.labelMode === 'all') show = it.category !== 'wiring' || it.wireRole === 'bundle';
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
      var anchor = (this.getItemById(id) || {}).labelAt;
      if (Array.isArray(anchor)) v.set(anchor[0], anchor[1] + 0.8, anchor[2]);
      else v.set((box.min.x + box.max.x) / 2, box.max.y + 1.2, (box.min.z + box.max.z) / 2);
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
      if (self.handleRoot && self.handleRoot.visible && !self._handleDrag && !self._directDrag) {
        self._updateTinkerHandles();
      }
      if (self.cb.onCameraUpdate) {
        var e = self.camera.matrixWorldInverse.elements;
        var sig = Math.round(e[0] * 500) + ',' + Math.round(e[1] * 500) + ',' + Math.round(e[5] * 500) + ',' + Math.round(e[10] * 500);
        if (sig !== self._lastCamSig) {
          self._lastCamSig = sig;
          self.cb.onCameraUpdate(self.camera);
        }
      }
      self._projectLabels();
      self.renderer.render(self.scene, self.camera);
    };
    loop();
  };
})(window);
