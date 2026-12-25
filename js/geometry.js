/* 클린룸 하드웨어 CAD 스튜디오 — 3D 지오메트리 및 타공 패널 빌더 */
(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var G = CRStudio.Geometry = {};

  var _perfTex = null;
  function getPerforatedTexture() {
    if (_perfTex) return _perfTex;
    var size = 128;
    var canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'destination-out';
    var cols = 4, rows = 4;
    var cell = size / cols;
    for (var y = 0; y < rows; y++) {
      for (var x = 0; x < cols; x++) {
        ctx.beginPath();
        ctx.arc((x + 0.5) * cell, (y + 0.5) * cell, cell * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    var tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.needsUpdate = true;
    _perfTex = tex;
    return tex;
  }

  function resolveMatProps(item) {
    var matPreset = (item.material && CRStudio.MATERIALS[item.material]) || null;
    var color = item.color || (matPreset ? matPreset.color : '#868e96');
    var opacity = item.opacity !== undefined ? Number(item.opacity) : (matPreset ? matPreset.opacity : 1);
    var transparent = opacity < 0.999 || Boolean(matPreset && matPreset.transparent);
    var metalness = matPreset && matPreset.metalness !== undefined ? matPreset.metalness : 0.1;
    var roughness = matPreset && matPreset.roughness !== undefined ? matPreset.roughness : 0.55;
    var perforated = Boolean(matPreset && matPreset.perforated);
    return {
      color: color,
      opacity: opacity,
      transparent: transparent,
      metalness: metalness,
      roughness: roughness,
      perforated: perforated
    };
  }

  function makeStandardMat(color, opts, clippingPlanes) {
    opts = opts || {};
    var opacity = opts.opacity !== undefined ? opts.opacity : 1;
    var transparent = opacity < 0.999 || Boolean(opts.transparent);
    var params = {
      color: new THREE.Color(color),
      metalness: opts.metalness !== undefined ? opts.metalness : 0.1,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.55,
      transparent: transparent,
      opacity: opacity,
      clippingPlanes: clippingPlanes || [],
      clipShadows: true,
      side: opts.side !== undefined ? opts.side : (transparent ? THREE.DoubleSide : THREE.FrontSide)
    };
    if (transparent) params.depthWrite = false;
    if (opts.map) params.map = opts.map;
    if (opts.alphaTest) params.alphaTest = opts.alphaTest;
    if (opts.emissive) {
      params.emissive = new THREE.Color(opts.emissive);
      params.emissiveIntensity = opts.emissiveIntensity !== undefined ? opts.emissiveIntensity : 0.25;
    }
    return new THREE.MeshStandardMaterial(params);
  }

  function addEdges(parent, geometry, color, opacity, threshold, clippingPlanes) {
    var eGeo = new THREE.EdgesGeometry(geometry, threshold !== undefined ? threshold : 25);
    var eMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(color),
      transparent: opacity < 1,
      opacity: opacity,
      clippingPlanes: clippingPlanes || []
    });
    var lines = new THREE.LineSegments(eGeo, eMat);
    lines.userData.isEdge = true;
    parent.add(lines);
    return lines;
  }

  function boxMesh(w, h, d, color, opts, clippingPlanes) {
    var geo = new THREE.BoxGeometry(Math.max(0.05, w), Math.max(0.05, h), Math.max(0.05, d));
    var mat = makeStandardMat(color, opts, clippingPlanes);
    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    return mesh;
  }

  function cylMesh(rTop, rBot, h, segs, color, opts, clippingPlanes) {
    var geo = new THREE.CylinderGeometry(Math.max(0.02, rTop), Math.max(0.02, rBot), Math.max(0.05, h), segs || 20);
    var mat = makeStandardMat(color, opts, clippingPlanes);
    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !mat.transparent;
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildPanel(item, group, clippingPlanes) {
    var plane = item.panelPlane || (item.kind === 'floor_panel' || item.kind === 'access_floor' ? 'xz' : 'xy');
    var w = Math.max(0.5, Number(item.sx) || 10);
    var h = plane === 'xz' ? Math.max(0.5, Number(item.sz) || 10) : Math.max(0.5, Number(item.sy) || 10);
    var thick = plane === 'xz' ? Math.max(0.08, Number(item.sy) || 0.3) : Math.max(0.08, Number(item.sz) || 0.5);

    var hw = w / 2, hh = h / 2;
    var shape = new THREE.Shape();
    shape.moveTo(-hw, -hh);
    shape.lineTo(hw, -hh);
    shape.lineTo(hw, hh);
    shape.lineTo(-hw, hh);
    shape.closePath();

    var cutouts = Array.isArray(item.cutouts) ? item.cutouts : [];
    var margin = 0.2;
    var placedBounds = [];

    for (var i = 0; i < cutouts.length; i++) {
      var c = cutouts[i];
      if (!c) continue;
      var cu = Number(c.u) || 0;
      var cv = Number(c.v) || 0;
      var b = null;
      var hole = new THREE.Path();

      if (c.shape === 'circle') {
        var dia = Number(c.diameter) || 2;
        var maxDia = Math.min(w - margin * 2, h - margin * 2);
        if (maxDia < 0.3) continue;
        dia = Math.min(Math.max(0.3, dia), maxDia);
        var r = dia / 2;
        var maxU = hw - margin - r;
        var maxV = hh - margin - r;
        cu = Math.max(-maxU, Math.min(maxU, cu));
        cv = Math.max(-maxV, Math.min(maxV, cv));
        b = { x0: cu - r, x1: cu + r, y0: cv - r, y1: cv + r };
        hole.absarc(cu, cv, r, 0, Math.PI * 2, true);
      } else {
        var cw = Number(c.w) || 4;
        var ch = Number(c.h) || 4;
        var maxCw = w - margin * 2;
        var maxCh = h - margin * 2;
        if (maxCw < 0.3 || maxCh < 0.3) continue;
        cw = Math.min(Math.max(0.3, cw), maxCw);
        ch = Math.min(Math.max(0.3, ch), maxCh);
        var maxUx = hw - margin - cw / 2;
        var maxVy = hh - margin - ch / 2;
        cu = Math.max(-maxUx, Math.min(maxUx, cu));
        cv = Math.max(-maxVy, Math.min(maxVy, cv));
        b = { x0: cu - cw / 2, x1: cu + cw / 2, y0: cv - ch / 2, y1: cv + ch / 2 };
        hole.moveTo(b.x0, b.y0);
        hole.lineTo(b.x0, b.y1);
        hole.lineTo(b.x1, b.y1);
        hole.lineTo(b.x1, b.y0);
        hole.closePath();
      }

      // Skip heavily overlapping holes that break triangulation
      var overlaps = false;
      for (var j = 0; j < placedBounds.length; j++) {
        var pb = placedBounds[j];
        if (!(b.x1 < pb.x0 + 0.05 || b.x0 > pb.x1 - 0.05 || b.y1 < pb.y0 + 0.05 || b.y0 > pb.y1 - 0.05)) {
          overlaps = true;
          break;
        }
      }
      if (!overlaps) {
        placedBounds.push(b);
        shape.holes.push(hole);
      }
    }

    var geo;
    try {
      geo = new THREE.ExtrudeGeometry(shape, {
        depth: thick,
        bevelEnabled: false,
        curveSegments: 24
      });
      geo.translate(0, 0, -thick / 2);
      if (plane === 'xz') {
        geo.rotateX(-Math.PI / 2);
      }
    } catch (err) {
      geo = new THREE.BoxGeometry(item.sx, item.sy, item.sz);
    }

    var props = resolveMatProps(item);
    var matOpts = {
      opacity: props.opacity,
      transparent: props.transparent,
      metalness: props.metalness,
      roughness: props.roughness
    };
    if (props.perforated) {
      // Clone texture transform via canvas repeat or clone texture metadata
      var baseTex = getPerforatedTexture();
      var texClone = baseTex.clone();
      texClone.needsUpdate = true;
      var repX = Math.max(1, Math.round(w / 3.2));
      var repY = Math.max(1, Math.round(h / 3.2));
      // ExtrudeGeometry uses world-unit UVs matching shape coordinates
      texClone.repeat.set(repX / w, repY / h);
      texClone.offset.set(0.5, 0.5);
      matOpts.map = texClone;
      matOpts.alphaTest = 0.45;
      matOpts.side = THREE.DoubleSide;
    }

    var mat = makeStandardMat(props.color, matOpts, clippingPlanes);
    var mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = !props.transparent && !props.perforated;
    mesh.receiveShadow = true;
    mesh.userData.isPrimary = true;
    group.add(mesh);

    var edgeColor = props.transparent ? '#5db8ff' : '#3a4658';
    var edgeOp = props.transparent ? 0.65 : 0.42;
    addEdges(group, geo, edgeColor, edgeOp, 25, clippingPlanes);
  }

  function buildFan(item, group, clippingPlanes) {
    var w = Math.max(3, item.sx);
    var h = Math.max(0.8, item.sy);
    var d = Math.max(3, item.sz);
    var dia = Math.min(w, d);
    var rOuter = dia * 0.46;
    var rHub = dia * 0.16;

    // Outer frame with circular bore
    var shape = new THREE.Shape();
    shape.moveTo(-w / 2, -d / 2);
    shape.lineTo(w / 2, -d / 2);
    shape.lineTo(w / 2, d / 2);
    shape.lineTo(-w / 2, d / 2);
    shape.closePath();

    var hole = new THREE.Path();
    hole.absarc(0, 0, rOuter, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    var frameGeo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 24 });
    frameGeo.translate(0, 0, -h / 2);
    frameGeo.rotateX(-Math.PI / 2);
    var frameMat = makeStandardMat('#272c34', { roughness: 0.55, metalness: 0.15 }, clippingPlanes);
    var frame = new THREE.Mesh(frameGeo, frameMat);
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);
    addEdges(group, frameGeo, '#495466', 0.6, 25, clippingPlanes);

    // Hub
    var hub = cylMesh(rHub, rHub, h * 0.72, 16, item.color || '#2b7bd6', { roughness: 0.4, metalness: 0.25 }, clippingPlanes);
    group.add(hub);

    // 7 tilted blades
    var bladeCount = 7;
    var bladeLen = (rOuter - rHub) * 0.94;
    var bladeW = dia * 0.18;
    for (var i = 0; i < bladeCount; i++) {
      var ang = (i / bladeCount) * Math.PI * 2;
      var pivot = new THREE.Group();
      pivot.rotation.y = ang;
      var bGeo = new THREE.BoxGeometry(bladeLen, Math.max(0.12, h * 0.12), bladeW);
      var bMat = makeStandardMat(item.color || '#2b7bd6', { roughness: 0.35, metalness: 0.2 }, clippingPlanes);
      var bMesh = new THREE.Mesh(bGeo, bMat);
      bMesh.position.set(rHub + bladeLen * 0.46, 0, 0);
      bMesh.rotation.x = 0.52;
      pivot.add(bMesh);
      group.add(pivot);
    }

    // Small cyan airflow arrow cone pointing downward (-Y)
    var arrow = new THREE.Mesh(
      new THREE.ConeGeometry(Math.max(0.45, dia * 0.08), Math.max(1.2, dia * 0.2), 12),
      makeStandardMat('#22d3ee', { opacity: 0.85, transparent: true, emissive: '#0891b2', emissiveIntensity: 0.3 }, clippingPlanes)
    );
    arrow.rotation.x = Math.PI;
    arrow.position.y = -h * 0.7 - Math.max(0.6, dia * 0.1);
    group.add(arrow);

    // Invisible solid hitbox spanning the exact fan body so clicking anywhere on the fan selects/drags it
    var hitMesh = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false })
    );
    hitMesh.castShadow = false;
    hitMesh.receiveShadow = false;
    hitMesh.userData.isHitbox = true;
    group.add(hitMesh);
  }

  function buildFilter(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var bar = Math.min(1.0, Math.min(w, d) * 0.12);
    // 4-bar outer frame
    var fColor = item.kind === 'hepa_filter' ? '#98a2b0' : '#d2b77b';
    var f1 = boxMesh(w, h, bar, fColor, {}, clippingPlanes); f1.position.z = d / 2 - bar / 2; group.add(f1);
    var f2 = boxMesh(w, h, bar, fColor, {}, clippingPlanes); f2.position.z = -d / 2 + bar / 2; group.add(f2);
    var f3 = boxMesh(bar, h, d - bar * 2, fColor, {}, clippingPlanes); f3.position.x = -w / 2 + bar / 2; group.add(f3);
    var f4 = boxMesh(bar, h, d - bar * 2, fColor, {}, clippingPlanes); f4.position.x = w / 2 - bar / 2; group.add(f4);

    // Core pleated filter sheet
    var iw = w - bar * 2, id = d - bar * 2;
    var core = boxMesh(iw, h * 0.72, id, item.color || '#eef2f6', { roughness: 0.9 }, clippingPlanes);
    group.add(core);
    var pleats = Math.min(18, Math.max(5, Math.floor(iw / 1.4)));
    var step = iw / pleats;
    for (var i = 0; i < pleats; i++) {
      var pleat = boxMesh(0.18, h * 0.85, id * 0.98, item.kind === 'hepa_filter' ? '#d0d7e2' : '#e0cf9b', { roughness: 0.85 }, clippingPlanes);
      pleat.position.x = -iw / 2 + (i + 0.5) * step;
      group.add(pleat);
    }
  }

  function buildPeltierKit(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    // Cold side block (blue aluminum)
    var cold = boxMesh(w * 0.55, h * 0.5, d * 0.24, '#4dabf7', { metalness: 0.45, roughness: 0.35 }, clippingPlanes);
    cold.position.z = d * 0.28;
    group.add(cold);
    // White ceramic TEC wafer
    var tec = boxMesh(w * 0.45, h * 0.5, 0.45, '#f8f9fa', { roughness: 0.5 }, clippingPlanes);
    tec.position.z = d * 0.1;
    group.add(tec);
    // Hot side heatsink base
    var base = boxMesh(w * 0.95, h * 0.9, d * 0.12, '#adb5bd', { metalness: 0.6, roughness: 0.3 }, clippingPlanes);
    base.position.z = -d * 0.02;
    group.add(base);
    // Heatsink fins
    var finCount = 8;
    for (var i = 0; i < finCount; i++) {
      var fin = boxMesh(w * 0.055, h * 0.88, d * 0.36, '#ced4da', { metalness: 0.6, roughness: 0.3 }, clippingPlanes);
      fin.position.set(-w * 0.42 + (i / (finCount - 1)) * w * 0.84, 0, -d * 0.26);
      group.add(fin);
    }
    // Hot-side fan shroud
    var fan = boxMesh(w * 0.78, h * 0.78, d * 0.16, '#2b3038', { roughness: 0.6 }, clippingPlanes);
    fan.position.z = -d * 0.44;
    group.add(fan);
    var hub = cylMesh(h * 0.18, h * 0.18, d * 0.18, 12, '#f08c00', {}, clippingPlanes);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -d * 0.44;
    group.add(hub);
  }

  function buildHCSR04(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var pcb = boxMesh(w, h, d * 0.25, '#1971c2', { roughness: 0.45 }, clippingPlanes);
    pcb.position.z = -d * 0.35;
    group.add(pcb);
    var r = Math.min(h * 0.38, w * 0.18);
    [-w * 0.26, w * 0.26].forEach(function (ox) {
      var can = cylMesh(r, r, d * 0.75, 18, '#ced4da', { metalness: 0.65, roughness: 0.28 }, clippingPlanes);
      can.rotation.x = Math.PI / 2;
      can.position.set(ox, 0, d * 0.12);
      group.add(can);
      var inner = cylMesh(r * 0.75, r * 0.75, d * 0.78, 14, '#343a40', { roughness: 0.8 }, clippingPlanes);
      inner.rotation.x = Math.PI / 2;
      inner.position.set(ox, 0, d * 0.13);
      group.add(inner);
    });
  }

  function buildMQ135(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var pcb = boxMesh(w, h * 0.25, d, '#2b4f81', { roughness: 0.45 }, clippingPlanes);
    pcb.position.y = -h * 0.35;
    group.add(pcb);
    var capR = Math.min(w, d) * 0.34;
    var cap = cylMesh(capR, capR, h * 0.65, 18, '#adb5bd', { metalness: 0.65, roughness: 0.3 }, clippingPlanes);
    cap.position.set(0, h * 0.08, 0);
    group.add(cap);
    var rim = cylMesh(capR * 1.08, capR * 1.08, h * 0.12, 18, item.color || '#e67700', { roughness: 0.4 }, clippingPlanes);
    rim.position.set(0, h * 0.4, 0);
    group.add(rim);
  }

  function buildSDP810(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var body = boxMesh(w * 0.7, h * 0.6, d, item.color || '#d6336c', { roughness: 0.4 }, clippingPlanes);
    body.position.y = -h * 0.15;
    group.add(body);
    [-w * 0.2, w * 0.2].forEach(function (ox) {
      var noz = cylMesh(0.28, 0.3, h * 0.6, 12, '#e9ecef', { metalness: 0.2, roughness: 0.4 }, clippingPlanes);
      noz.position.set(ox, h * 0.28, 0);
      group.add(noz);
    });
  }

  function buildDHT11(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var body = boxMesh(w, h * 0.8, d, item.color || '#15aabf', { roughness: 0.4 }, clippingPlanes);
    body.position.y = h * 0.1;
    group.add(body);
    var grille = boxMesh(w * 0.72, h * 0.56, d * 1.06, '#0b7285', { roughness: 0.7 }, clippingPlanes);
    grille.position.y = h * 0.12;
    group.add(grille);
    [-w * 0.26, 0, w * 0.26].forEach(function (ox) {
      var pin = boxMesh(0.1, h * 0.35, 0.1, '#ced4da', { metalness: 0.7, roughness: 0.3 }, clippingPlanes);
      pin.position.set(ox, -h * 0.38, 0);
      group.add(pin);
    });
  }

  function buildOV5647(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var pcb = boxMesh(w, h, d * 0.32, '#2f9e44', { roughness: 0.45 }, clippingPlanes);
    pcb.position.z = -d * 0.3;
    group.add(pcb);
    var base = boxMesh(w * 0.48, h * 0.48, d * 0.48, '#212529', { roughness: 0.4 }, clippingPlanes);
    base.position.z = d * 0.05;
    group.add(base);
    var lens = cylMesh(w * 0.2, w * 0.2, d * 0.4, 16, '#868e96', { metalness: 0.75, roughness: 0.2 }, clippingPlanes);
    lens.rotation.x = Math.PI / 2;
    lens.position.z = d * 0.32;
    group.add(lens);
  }

  function buildServo(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var body = boxMesh(w, h * 0.76, d, item.color || '#1c7ed6', { roughness: 0.45 }, clippingPlanes);
    body.position.y = -h * 0.08;
    group.add(body);
    var ear = boxMesh(w * 1.38, h * 0.1, d, item.color || '#1c7ed6', { roughness: 0.45 }, clippingPlanes);
    ear.position.y = h * 0.16;
    group.add(ear);
    var gear = cylMesh(d * 0.42, d * 0.42, h * 0.2, 16, item.color || '#1864ab', {}, clippingPlanes);
    gear.position.set(w * 0.22, h * 0.38, 0);
    group.add(gear);
    var horn = boxMesh(w * 0.72, h * 0.1, d * 0.28, '#f8f9fa', { roughness: 0.5 }, clippingPlanes);
    horn.position.set(w * 0.45, h * 0.47, 0);
    group.add(horn);
  }

  var _unoTopTex = null;
  var _unoBotTex = null;
  var _unoCapTopTex = null;
  var _unoDipTopTex = null;

  function makeSharedCanvasTex(canvas) {
    var tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    tex.userData = { shared: true };
    return tex;
  }

  function getUnoTopTexture() {
    if (_unoTopTex) return _unoTopTex;
    var CW = 1024, CH = 800;
    var W = 6.9, D = 5.4;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Deep cobalt-blue solder mask matching real Uno R3 photo
    ctx.fillStyle = '#0d4c92';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle lighter-blue copper traces under solder mask
    ctx.save();
    ctx.strokeStyle = '#1862b2';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var traces = [
      [[-2.2, -1.3], [-1.3, -1.3], [-0.9, -1.0], [0.8, -1.0], [1.4, -1.5], [2.4, -1.5]],
      [[-2.1, -0.7], [-1.0, -0.7], [-0.5, -0.3], [0.9, -0.3], [1.6, 0.3], [2.6, 0.3]],
      [[-2.2, 0.2], [-1.2, 0.2], [-0.4, 0.6], [1.1, 0.6], [1.7, 0.1], [2.7, 0.1]],
      [[-1.8, -1.8], [-1.1, -1.8], [-0.7, -2.2], [1.6, -2.2]],
      [[-0.8, -0.4], [-0.2, 0.2], [0.6, 0.2], [1.3, 0.9]],
      [[0.1, -2.2], [0.1, -1.4], [0.5, -1.0], [0.5, -0.3], [0.9, 0.1], [0.9, 0.8]],
      [[0.6, -2.2], [0.6, -1.6], [1.0, -1.2], [1.0, -0.1], [1.4, 0.3], [1.4, 0.9]],
      [[1.2, -2.2], [1.2, -1.4], [1.8, -0.8], [1.8, 0.2], [2.2, 0.6]],
      [[1.7, -2.2], [1.7, -1.2], [2.3, -0.6], [2.3, 0.7]],
      [[-1.5, 0.9], [-0.8, 0.9], [-0.3, 1.4], [0.5, 1.4], [0.5, 2.2]],
      [[-1.0, 1.2], [-0.4, 1.8], [0.1, 1.8], [0.1, 2.2]],
      [[1.8, 1.6], [2.2, 2.0], [2.7, 2.0], [2.7, 2.3]],
      [[1.2, 1.7], [1.2, 2.0], [1.7, 2.0], [1.7, 2.3]],
      [[-2.6, -0.1], [-2.1, -0.1], [-1.7, 0.3], [-1.1, 0.3]],
      [[-2.5, 1.4], [-1.8, 1.4], [-1.3, 1.9], [-0.6, 1.9]]
    ];
    traces.forEach(function (t) {
      ctx.beginPath();
      ctx.moveTo(toX(t[0][0]), toY(t[0][1]));
      for (var i = 1; i < t.length; i++) ctx.lineTo(toX(t[i][0]), toY(t[i][1]));
      ctx.stroke();
    });
    // Finer secondary traces
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#1b6fc7';
    for (var ti = 0; ti < 10; ti++) {
      var tx0 = -1.2 + ti * 0.38;
      ctx.beginPath();
      ctx.moveTo(toX(tx0), toY(-2.35));
      ctx.lineTo(toX(tx0), toY(-1.85));
      ctx.lineTo(toX(tx0 + 0.25), toY(-1.60));
      ctx.stroke();
    }
    ctx.restore();

    // Subtle darker ground-plane patch behind bottom DIP/analog area
    ctx.fillStyle = 'rgba(7, 46, 94, 0.45)';
    ctx.fillRect(toX(-0.9), toY(0.7), toS(4.1), toS(1.4));

    // Silver-tinned annular rings around 4 mounting holes
    var holes = [[-2.00, -2.42], [-1.93, 2.42], [3.14, -0.92], [3.14, 2.15]];
    holes.forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.24), 0, Math.PI * 2);
      ctx.fillStyle = '#c8d2dc';
      ctx.fill();
      ctx.strokeStyle = '#8b98a8';
      ctx.lineWidth = 2;
      ctx.stroke();
    });

    // JP2 2x2 unpopulated through-hole pads (flat empty holes below ATmega16U2 ICSP)
    var jpX = [-1.58, -1.326], jpZ = [-1.52, -1.266];
    ctx.save();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(toX(-1.70), toY(-1.64), toS(0.494), toS(0.494));
    ctx.restore();
    jpX.forEach(function (x) {
      jpZ.forEach(function (z) {
        ctx.beginPath();
        ctx.arc(toX(x), toY(z), toS(0.09), 0, Math.PI * 2);
        ctx.fillStyle = '#dce3ea';
        ctx.fill();
        ctx.strokeStyle = '#8b98a8';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(toX(x), toY(z), toS(0.046), 0, Math.PI * 2);
        ctx.fillStyle = '#061830';
        ctx.fill();
      });
    });

    // White Arduino silkscreen markings
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';

    // Infinity logo (∞ with - and +)
    var lx = toX(0.05), ly = toY(-1.05), lr = toS(0.26);
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.arc(lx - lr * 0.96, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx + lr * 0.96, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
    // '-' inside left circle
    ctx.fillRect(lx - lr * 1.28, ly - 3.5, lr * 0.64, 7);
    // '+' inside right circle
    ctx.fillRect(lx + lr * 0.64, ly - 3.5, lr * 0.64, 7);
    ctx.fillRect(lx + lr * 0.96 - 3.5, ly - lr * 0.32, 7, lr * 0.64);
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TM', lx + lr * 2.02, ly - lr * 0.85);

    // Bold ARDUINO text below logo
    ctx.font = '800 33px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARDUINO', lx, ly + lr * 1.65);

    // Oval-bordered UNO badge to right of infinity logo
    var ux = toX(1.30), uy = toY(-1.04);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(ux - 62, uy - 28, 124, 56, 28) : ctx.rect(ux - 62, uy - 28, 124, 56);
    ctx.stroke();
    ctx.font = '800 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText('UNO', ux, uy + 2);

    // White divider line below DIGITAL (PWM~), matching Photo 0
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(toX(-0.56), toY(-1.60));
    ctx.lineTo(toX(3.08), toY(-1.60));
    ctx.stroke();

    // DIGITAL (PWM~) label
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('DIGITAL (PWM~)', toX(1.38), toY(-1.76));

    // Rotated top header pin labels (10-pin + 8-pin); SCL/SDA left blank on top silkscreen like Photo 0
    var topLeftLabels = ['', '', 'AREF', 'GND', '13', '12', '~11', '~10', '~9', '8'];
    ctx.font = 'bold 17px monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    topLeftLabels.forEach(function (lbl, idx) {
      if (!lbl) return;
      var px = -0.33 - (9 * 0.254) / 2 + idx * 0.254;
      ctx.save();
      ctx.translate(toX(px), toY(-2.21));
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(lbl, 0, 0);
      ctx.restore();
    });
    var topRightLabels = ['7', '~6', '~5', '4', '~3', '2', 'TX→1', 'RX←0'];
    topRightLabels.forEach(function (lbl, idx) {
      var px = 2.105 - (7 * 0.254) / 2 + idx * 0.254;
      ctx.save();
      ctx.translate(toX(px), toY(-2.21));
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(lbl, 0, 0);
      ctx.restore();
    });

    // POWER & ANALOG IN labels with horizontal lines above, matching Photo 1
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('POWER', toX(0.72), toY(1.94));
    ctx.fillText('ANALOG IN', toX(2.36), toY(1.94));
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.moveTo(toX(0.10), toY(1.83));
    ctx.lineTo(toX(1.33), toY(1.83));
    ctx.moveTo(toX(1.64), toY(1.83));
    ctx.lineTo(toX(3.10), toY(1.83));
    ctx.stroke();

    var pwrLabels = ['', 'IOREF', 'RESET', '3.3V', '5V', 'GND', 'GND', 'Vin'];
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    pwrLabels.forEach(function (lbl, idx) {
      if (!lbl) return;
      var px = 0.33 - (7 * 0.254) / 2 + idx * 0.254;
      ctx.font = (lbl === 'IOREF' || lbl === 'RESET') ? 'bold 13px monospace' : 'bold 14px monospace';
      ctx.save();
      ctx.translate(toX(px), toY(2.25));
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(lbl, 0, 0);
      ctx.restore();
    });
    var analogLabels = ['A0', 'A1', 'A2', 'A3', 'A4', 'A5'];
    ctx.font = 'bold 14px monospace';
    analogLabels.forEach(function (lbl, idx) {
      var px = 2.362 - (5 * 0.254) / 2 + idx * 0.254;
      ctx.save();
      ctx.translate(toX(px), toY(2.25));
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(lbl, 0, 0);
      ctx.restore();
    });

    // Small component silkscreen texts
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('WWW.ARDUINO.CC - MADE IN ITALY', toX(1.38), toY(0.56));
    ctx.font = 'bold 15px monospace';
    ctx.fillText('L', toX(-1.14), toY(-1.68));
    ctx.fillText('TX', toX(-1.16), toY(-1.25));
    ctx.fillText('RX', toX(-1.16), toY(-0.98));
    ctx.fillText('ON', toX(2.44), toY(-1.05));
    ctx.font = 'bold 16px monospace';
    ctx.fillText('ICSP', toX(3.02), toY(-0.59));
    // White Pin 1 dots (ATmega328P ICSP MISO top-left, ATmega16U2 ICSP top-left)
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(toX(2.66), toY(-0.354), toS(0.048), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(toX(-1.98), toY(-2.087), toS(0.042), 0, Math.PI * 2);
    ctx.fill();
    // Vertical JP2 silkscreen label to the left of 2x2 unpopulated pads
    ctx.save();
    ctx.translate(toX(-1.82), toY(-1.393));
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('JP2', 0, 0);
    ctx.restore();
    ctx.font = 'bold 11px monospace';
    ctx.fillText('RESET EN', toX(-0.78), toY(-0.48));

    // Tiny white component outline boxes
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(-1.03), toY(-1.76), toS(0.30), toS(0.16));
    ctx.strokeRect(toX(-1.03), toY(-1.33), toS(0.30), toS(0.16));
    ctx.strokeRect(toX(-1.03), toY(-1.06), toS(0.30), toS(0.16));
    ctx.strokeRect(toX(2.05), toY(-1.13), toS(0.30), toS(0.16));

    _unoTopTex = makeSharedCanvasTex(canvas);
    return _unoTopTex;
  }

  function getUnoBottomTexture() {
    if (_unoBotTex) return _unoBotTex;
    var CW = 1024, CH = 800;
    var W = 6.9, D = 5.4;
    // Looking from below (-Y): +X is left (cx=0), -X is right (cx=CW, USB side)
    var toX = function (x) { return (1 - (x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Light grey-white bottom silkscreen mask (matching Photo 1)
    ctx.fillStyle = '#d8e2ee';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle light-blue traces
    ctx.strokeStyle = '#c2d0e2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(toX(2.8), toY(-1.5));
    ctx.lineTo(toX(1.2), toY(-0.3));
    ctx.lineTo(toX(-1.2), toY(-0.3));
    ctx.moveTo(toX(2.4), toY(0.8));
    ctx.lineTo(toX(-1.5), toY(0.8));
    ctx.stroke();

    // Large dark-blue Arduino infinity arc across bottom half (Photo 1 signature look)
    ctx.save();
    ctx.strokeStyle = '#0b3c75';
    ctx.lineWidth = 86;
    ctx.beginPath();
    ctx.arc(toX(1.15), toY(2.25), toS(1.62), Math.PI * 0.92, Math.PI * 2.08);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(toX(-2.22), toY(2.25), toS(1.62), Math.PI * 0.92, Math.PI * 2.08);
    ctx.stroke();
    ctx.restore();

    // Top-left dark-blue Arduino infinity logo + ARDUINO
    var lx = toX(2.15), ly = toY(-1.58), lr = toS(0.28);
    ctx.strokeStyle = '#0b3c75';
    ctx.fillStyle = '#0b3c75';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.arc(lx - lr * 0.95, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx + lr * 0.95, ly, lr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillRect(lx - lr * 1.25, ly - 4, lr * 0.6, 8);
    ctx.fillRect(lx + lr * 0.65, ly - 4, lr * 0.6, 8);
    ctx.fillRect(lx + lr * 0.95 - 4, ly - lr * 0.3, 8, lr * 0.6);
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ARDUINO', lx, ly + lr * 1.75);

    // BOARD MODEL / UNO R3 info block
    ctx.fillStyle = '#0f294a';
    ctx.textAlign = 'left';
    var bx = toX(1.25);
    ctx.font = 'bold 17px monospace';
    ctx.fillText('BOARD MODEL', bx, toY(-1.95));
    ctx.font = 'bold 26px monospace';
    ctx.fillText('UNO R3', bx, toY(-1.72));
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = '#0f294a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(bx, toY(-1.58)); ctx.lineTo(toX(-1.35), toY(-1.58));
    ctx.moveTo(bx, toY(-1.12)); ctx.lineTo(toX(-1.35), toY(-1.12));
    ctx.moveTo(bx, toY(-0.78)); ctx.lineTo(toX(-0.90), toY(-0.78));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = 'bold 16px monospace';
    ctx.fillText('OPEN-SOURCE ELECTRONICS', bx, toY(-1.42));
    ctx.fillText('PROTOTYPING PLATFORM', bx, toY(-1.25));
    ctx.fillText('MADE IN ITALY', bx, toY(-0.96));
    ctx.fillText('WWW.ARDUINO.CC', bx, toY(-0.62));
    ctx.beginPath();
    ctx.moveTo(bx, toY(-0.46)); ctx.lineTo(toX(-1.35), toY(-0.46));
    ctx.stroke();

    // Small Italy map silhouette
    ctx.fillStyle = '#0b3c75';
    ctx.beginPath();
    ctx.moveTo(toX(-1.02), toY(-1.02));
    ctx.lineTo(toX(-1.22), toY(-0.92));
    ctx.lineTo(toX(-1.16), toY(-0.74));
    ctx.lineTo(toX(-1.32), toY(-0.58));
    ctx.lineTo(toX(-1.20), toY(-0.55));
    ctx.lineTo(toX(-1.04), toY(-0.72));
    ctx.lineTo(toX(-0.96), toY(-0.90));
    ctx.closePath();
    ctx.fill();

    // Bottom CE FC & ROHS text
    ctx.fillStyle = '#0f294a';
    ctx.font = '800 38px sans-serif';
    ctx.fillText('CE FC', toX(2.58), toY(1.98));
    ctx.font = 'bold 16px monospace';
    ctx.fillText('ROHS COMPLIANT', toX(1.30), toY(1.80));
    ctx.fillText('ZERO CARBON FOOTPRINT', toX(1.30), toY(1.98));
    ctx.fillText('IMPATTO ZERO ®', toX(1.30), toY(2.16));

    // Tiny SDA SCL silkscreen near ICSP
    ctx.fillStyle = '#0f294a';
    ctx.fillRect(toX(-1.05), toY(-2.22), 70, 20);
    ctx.fillStyle = '#e9f0f8';
    ctx.font = 'bold 12px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('SDA SCL', toX(-1.28), toY(-2.15));

    // Helper for oval silver solder pads
    function pad(x, z, r) {
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), toS(r || 0.085), 0, Math.PI * 2);
      ctx.fillStyle = '#9aa5b1';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), toS((r || 0.085) * 0.72), 0, Math.PI * 2);
      ctx.fillStyle = '#dfe5ec';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), toS((r || 0.085) * 0.25), 0, Math.PI * 2);
      ctx.fillStyle = '#6c757d';
      ctx.fill();
    }

    // Header solder pads (top 10 + 8, bottom 8 + 6)
    for (var i = 0; i < 10; i++) pad(-0.33 - 4.5 * 0.254 + i * 0.254, -2.42, 0.09);
    for (var j = 0; j < 8; j++) pad(2.105 - 3.5 * 0.254 + j * 0.254, -2.42, 0.09);
    for (var p = 0; p < 8; p++) pad(0.33 - 3.5 * 0.254 + p * 0.254, 2.42, 0.09);
    for (var a = 0; a < 6; a++) pad(2.362 - 2.5 * 0.254 + a * 0.254, 2.42, 0.09);

    // 2x14 DIP-28 solder pads
    for (var d = 0; d < 14; d++) {
      var dx = 1.15 - 6.5 * 0.254 + d * 0.254;
      pad(dx, 1.28 - 0.39, 0.085);
      pad(dx, 1.28 + 0.39, 0.085);
    }

    // 2x2 JP2 unpopulated through-hole pads
    [-1.58, -1.326].forEach(function (jx) {
      [-1.52, -1.266].forEach(function (jz) {
        pad(jx, jz, 0.085);
      });
    });

    // 2x3 ICSP pads (ATmega16U2 top-left & ATmega328P right-edge with square Pin 1 pad)
    for (var cx = 0; cx < 3; cx++) {
      for (var cz = 0; cz < 2; cz++) {
        pad(-1.52 + (cx - 1) * 0.254, -1.96 + (cz - 0.5) * 0.254, 0.08);
      }
    }
    for (var c2x = 0; c2x < 2; c2x++) {
      for (var c2z = 0; c2z < 3; c2z++) {
        var px2 = 3.02 + (c2x - 0.5) * 0.254;
        var pz2 = -0.10 + (c2z - 1) * 0.254;
        if (c2x === 0 && c2z === 0) {
          // Square solder pad marks Pin 1 (MISO)
          var sR = toS(0.085);
          ctx.fillStyle = '#9aa5b1';
          ctx.fillRect(toX(px2) - sR, toY(pz2) - sR, sR * 2, sR * 2);
          ctx.fillStyle = '#dfe5ec';
          ctx.fillRect(toX(px2) - sR * 0.72, toY(pz2) - sR * 0.72, sR * 1.44, sR * 1.44);
          ctx.beginPath();
          ctx.arc(toX(px2), toY(pz2), toS(0.085 * 0.25), 0, Math.PI * 2);
          ctx.fillStyle = '#6c757d';
          ctx.fill();
        } else {
          pad(px2, pz2, 0.08);
        }
      }
    }

    // USB & DC jack large mechanical solder lugs
    pad(-2.95, -1.78, 0.16);
    pad(-2.95, -0.58, 0.16);
    pad(-2.45, 2.05, 0.18);
    pad(-2.98, 2.05, 0.18);
    pad(-2.72, 1.68, 0.18);

    // Mounting hole rings
    [[-2.00, -2.42], [-1.93, 2.42], [3.14, -0.92], [3.14, 2.15]].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.22), 0, Math.PI * 2);
      ctx.strokeStyle = '#6c757d';
      ctx.lineWidth = 4;
      ctx.stroke();
    });

    _unoBotTex = makeSharedCanvasTex(canvas);
    return _unoBotTex;
  }

  function getUnoCapTopTexture() {
    if (_unoCapTopTex) return _unoCapTopTex;
    var S = 128;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#d6dde5';
    ctx.fillRect(0, 0, S, S);
    // Polarity dark crescent on left side
    ctx.save();
    ctx.beginPath();
    ctx.arc(S / 2, S / 2, S * 0.48, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#212529';
    ctx.fillRect(0, 0, S * 0.24, S);
    ctx.restore();
    // Rating text
    ctx.fillStyle = '#1f2937';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('47', S * 0.56, S * 0.30);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('25V', S * 0.56, S * 0.55);
    ctx.fillText('VT', S * 0.56, S * 0.78);
    _unoCapTopTex = makeSharedCanvasTex(canvas);
    return _unoCapTopTex;
  }

  function getUnoDipTopTexture() {
    if (_unoDipTopTex) return _unoDipTopTex;
    var CW = 512, CH = 128;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#22262c';
    ctx.fillRect(0, 0, CW, CH);
    // Orientation notch & dimple on left end
    ctx.fillStyle = '#16191e';
    ctx.beginPath();
    ctx.arc(0, CH / 2, 22, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(46, CH * 0.28, 8, 0, Math.PI * 2);
    ctx.fill();
    // Laser-etched markings
    ctx.fillStyle = '#6c757d';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ATMEL 35473D', CW * 0.52, CH * 0.36);
    ctx.font = 'bold 26px monospace';
    ctx.fillText('ATMEGA328P U', CW * 0.52, CH * 0.68);
    _unoDipTopTex = makeSharedCanvasTex(canvas);
    return _unoDipTopTex;
  }

  function buildArduinoUno(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 6.9);
    var h = Math.max(0.2, Number(item.sy) || 1.26);
    var d = Math.max(0.5, Number(item.sz) || 5.4);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) {
        o.opacity = op;
        o.transparent = true;
      }
      return o;
    }

    var W = 6.9, D = 5.4, H = 1.26;
    var pcbT = 0.16;
    var yBot = -H / 2;      // -0.63
    var yTop = yBot + pcbT; // -0.47
    var hdrH = 0.80;        // exact measured height above PCB top
    var usbOverhang = 0.60; // exact measured protrusion past left PCB edge

    var unoRoot = new THREE.Group();
    unoRoot.scale.set(w / W, h / H, d / D);
    group.add(unoRoot);

    // 1. Contoured PCB Shape (2D shape (x, sy) where rotateX(-PI/2) maps sy -> -z)
    var shape = new THREE.Shape();
    shape.moveTo(-3.45, 2.70);   // top-left (z=-2.70)
    shape.lineTo(-3.45, -2.70);  // bottom-left (z=+2.70)
    shape.lineTo(3.20, -2.70);   // bottom-right (z=+2.70)
    shape.lineTo(3.20, -2.30);   // bottom-right notch (z=+2.30)
    shape.lineTo(3.45, -2.05);   // 45° step out (z=+2.05)
    shape.lineTo(3.45, 1.15);    // right edge (z=-1.15)
    shape.lineTo(3.20, 1.40);    // 45° step in (z=-1.40)
    shape.lineTo(3.20, 2.70);    // top-right (z=-2.70)
    shape.closePath();

    var holePts = [
      [-2.00, -2.42],
      [-1.93, 2.42],
      [3.14, -0.92],
      [3.14, 2.15]
    ];
    holePts.forEach(function (hp) {
      var hpPath = new THREE.Path();
      hpPath.absarc(hp[0], -hp[1], 0.16, 0, Math.PI * 2, true);
      shape.holes.push(hpPath);
    });

    // Extruded PCB slab
    var pcbGeo = new THREE.ExtrudeGeometry(shape, {
      depth: pcbT,
      bevelEnabled: false,
      curveSegments: 18
    });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#0b4482', mOpts({ roughness: 0.42, metalness: 0.1 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    unoRoot.add(pcbMesh);

    // Top textured silkscreen face
    var topGeo = new THREE.ShapeGeometry(shape, 18);
    var topPos = topGeo.attributes.position;
    var topUv = topGeo.attributes.uv;
    for (var i = 0; i < topPos.count; i++) {
      var tx = topPos.getX(i), tsy = topPos.getY(i);
      topUv.setXY(i, (tx + W / 2) / W, (tsy + D / 2) / D);
    }
    topUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getUnoTopTexture(),
      roughness: 0.36,
      metalness: 0.08
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    topCap.receiveShadow = true;
    unoRoot.add(topCap);

    // Bottom textured silkscreen face (facing -Y, winding flipped for FrontSide)
    var botGeo = new THREE.ShapeGeometry(shape, 18);
    var botPos = botGeo.attributes.position;
    var botUv = botGeo.attributes.uv;
    for (var bi = 0; bi < botPos.count; bi++) {
      var bx = botPos.getX(bi), bsy = botPos.getY(bi);
      botUv.setXY(bi, 1 - (bx + W / 2) / W, (bsy + D / 2) / D);
    }
    botUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idxArr = botGeo.index.array;
      for (var ii = 0; ii < idxArr.length; ii += 3) {
        var tmp = idxArr[ii + 1];
        idxArr[ii + 1] = idxArr[ii + 2];
        idxArr[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getUnoBottomTexture(),
      roughness: 0.45,
      metalness: 0.05
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    unoRoot.add(botCap);

    // 4 metallic hole plating cylinders
    var ringMat = makeStandardMat('#c8d0d8', mOpts({ metalness: 0.78, roughness: 0.28, side: THREE.DoubleSide }), clippingPlanes);
    holePts.forEach(function (hp) {
      var ring = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, pcbT + 0.008, 18, 1, true), ringMat);
      ring.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      unoRoot.add(ring);
    });

    // 2. USB Type-B Silver Connector (protrudes EXACTLY 0.60 cm past x = -3.45 -> left face at x = -4.05)
    var usbLen = 1.60, usbH = 1.10, usbD = 1.20;
    var usbCx = -3.45 - usbOverhang + usbLen / 2; // -3.25
    var usbCz = -1.18;
    var usbBody = boxMesh(usbLen, usbH, usbD, '#d6dce2', mOpts({ metalness: 0.85, roughness: 0.22 }), clippingPlanes);
    usbBody.position.set(usbCx, yTop + usbH / 2, usbCz);
    unoRoot.add(usbBody);
    // Metal casing seam band
    var usbSeam = boxMesh(0.04, usbH + 0.015, usbD + 0.015, '#7c8590', mOpts({ metalness: 0.7, roughness: 0.4 }), clippingPlanes);
    usbSeam.position.set(-2.85, yTop + usbH / 2, usbCz);
    unoRoot.add(usbSeam);
    // Front opening cavity on -X face (x = -4.055)
    var usbCav = boxMesh(0.08, 0.82, 0.86, '#15181c', mOpts({ roughness: 0.85 }), clippingPlanes);
    usbCav.position.set(-4.02, yTop + usbH / 2, usbCz);
    unoRoot.add(usbCav);
    // White/beige center contact tongue
    var usbTongue = boxMesh(0.12, 0.30, 0.42, '#e9ecef', mOpts({ roughness: 0.5 }), clippingPlanes);
    usbTongue.position.set(-4.00, yTop + usbH / 2, usbCz);
    unoRoot.add(usbTongue);
    // Subtle outer rim lip around USB-B opening
    var rimTop = boxMesh(0.06, 0.07, usbD + 0.05, '#dce2e8', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
    rimTop.position.set(-4.03, yTop + usbH + 0.01, usbCz);
    unoRoot.add(rimTop);
    var rimBot = boxMesh(0.06, 0.07, usbD + 0.05, '#dce2e8', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
    rimBot.position.set(-4.03, yTop + 0.02, usbCz);
    unoRoot.add(rimBot);

    // 3. DC Barrel Power Jack (bottom-left)
    var dcBody = boxMesh(1.42, 1.08, 0.90, '#1b1f24', mOpts({ roughness: 0.62 }), clippingPlanes);
    dcBody.position.set(-3.02, yTop + 0.54, 2.05);
    unoRoot.add(dcBody);
    var dcFlange = boxMesh(0.16, 1.12, 0.94, '#14171b', mOpts({ roughness: 0.58 }), clippingPlanes);
    dcFlange.position.set(-3.66, yTop + 0.56, 2.05);
    unoRoot.add(dcFlange);
    var dcBore = cylMesh(0.28, 0.28, 0.14, 18, '#090b0d', mOpts({ roughness: 0.9 }), clippingPlanes);
    dcBore.rotation.z = Math.PI / 2;
    dcBore.position.set(-3.70, yTop + 0.54, 2.05);
    unoRoot.add(dcBore);
    var dcPin = cylMesh(0.09, 0.09, 0.22, 12, '#cfd6de', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    dcPin.rotation.z = Math.PI / 2;
    dcPin.position.set(-3.65, yTop + 0.54, 2.05);
    unoRoot.add(dcPin);

    // 4. Reset Push Button (top-left above USB-B)
    var rstBase = boxMesh(0.62, 0.24, 0.62, '#ced4da', mOpts({ metalness: 0.72, roughness: 0.3 }), clippingPlanes);
    rstBase.position.set(-2.88, yTop + 0.12, -2.28);
    unoRoot.add(rstBase);
    var rstBtn = cylMesh(0.16, 0.16, 0.16, 16, '#a84a3b', mOpts({ roughness: 0.45 }), clippingPlanes);
    rstBtn.position.set(-2.88, yTop + 0.28, -2.28);
    unoRoot.add(rstBtn);

    // 5. Four Black Female Pin Headers — EXACT 0.80 cm height above yTop, recessed & beveled sockets
    function addFemaleHeader(pinCount, xCenter, zCenter) {
      var pitch = 0.254;
      var depth = 0.254;
      var len = pinCount * pitch;
      var halfL = len / 2;
      var halfD = depth / 2;
      var ho = 0.104;
      var hi = 0.048;
      var bevelH = 0.068;
      var cavityDepth = 0.24;
      var yBev = hdrH - bevelH;
      var yHoleBot = hdrH - cavityDepth;

      function pushQuad(arr, p0, p1, p2, p3) {
        arr.push(
          p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2],
          p0[0], p0[1], p0[2], p2[0], p2[1], p2[2], p3[0], p3[1], p3[2]
        );
      }

      var grpHousing = [];
      var grpBevel = [];
      var grpBore = [];

      // Outer housing walls (front +Z, back -Z, left -X, right +X, bottom -Y)
      pushQuad(grpHousing, [-halfL, hdrH,  halfD], [-halfL, 0,  halfD], [ halfL, 0,  halfD], [ halfL, hdrH,  halfD]);
      pushQuad(grpHousing, [ halfL, hdrH, -halfD], [ halfL, 0, -halfD], [-halfL, 0, -halfD], [-halfL, hdrH, -halfD]);
      pushQuad(grpHousing, [-halfL, hdrH, -halfD], [-halfL, 0, -halfD], [-halfL, 0,  halfD], [-halfL, hdrH,  halfD]);
      pushQuad(grpHousing, [ halfL, hdrH,  halfD], [ halfL, 0,  halfD], [ halfL, 0, -halfD], [ halfL, hdrH, -halfD]);
      pushQuad(grpHousing, [-halfL, 0, -halfD], [ halfL, 0, -halfD], [ halfL, 0,  halfD], [-halfL, 0,  halfD]);

      for (var k = 0; k < pinCount; k++) {
        var px = -((pinCount - 1) * pitch) / 2 + k * pitch;
        var cellMinX = px - pitch / 2;
        var cellMaxX = px + pitch / 2;

        // Per-pin flat top rim (4 strips around [-ho, +ho] x [-ho, +ho], normal +Y)
        pushQuad(grpHousing, [cellMinX, hdrH, -halfD], [cellMinX, hdrH, -ho],    [cellMaxX, hdrH, -ho],    [cellMaxX, hdrH, -halfD]);
        pushQuad(grpHousing, [cellMinX, hdrH,  ho],    [cellMinX, hdrH,  halfD], [cellMaxX, hdrH,  halfD], [cellMaxX, hdrH,  ho]);
        pushQuad(grpHousing, [cellMinX, hdrH, -ho],    [cellMinX, hdrH,  ho],    [px - ho,  hdrH,  ho],    [px - ho,  hdrH, -ho]);
        pushQuad(grpHousing, [px + ho,  hdrH, -ho],    [px + ho,  hdrH,  ho],    [cellMaxX, hdrH,  ho],    [cellMaxX, hdrH, -ho]);

        // 4 angled inward bevel funnel walls (sloping hdrH -> yBev)
        pushQuad(grpBevel, [px - ho, hdrH, -ho], [px - hi, yBev, -hi], [px + hi, yBev, -hi], [px + ho, hdrH, -ho]); // north (+Y,+Z)
        pushQuad(grpBevel, [px + ho, hdrH,  ho], [px + hi, yBev,  hi], [px - hi, yBev,  hi], [px - ho, hdrH,  ho]); // south (+Y,-Z)
        pushQuad(grpBevel, [px - ho, hdrH,  ho], [px - hi, yBev,  hi], [px - hi, yBev, -hi], [px - ho, hdrH, -ho]); // west (+X,+Y)
        pushQuad(grpBevel, [px + ho, hdrH, -ho], [px + hi, yBev, -hi], [px + hi, yBev,  hi], [px + ho, hdrH,  ho]); // east (-X,+Y)

        // Deep inner square bore walls (yBev -> yHoleBot) + bore floor (+Y)
        pushQuad(grpBore, [px - hi, yBev, -hi], [px - hi, yHoleBot, -hi], [px + hi, yHoleBot, -hi], [px + hi, yBev, -hi]);
        pushQuad(grpBore, [px + hi, yBev,  hi], [px + hi, yHoleBot,  hi], [px - hi, yHoleBot,  hi], [px - hi, yBev,  hi]);
        pushQuad(grpBore, [px - hi, yBev,  hi], [px - hi, yHoleBot,  hi], [px - hi, yHoleBot, -hi], [px - hi, yBev, -hi]);
        pushQuad(grpBore, [px + hi, yBev, -hi], [px + hi, yHoleBot, -hi], [px + hi, yHoleBot,  hi], [px + hi, yBev,  hi]);
        pushQuad(grpBore, [px - hi, yHoleBot, -hi], [px - hi, yHoleBot,  hi], [px + hi, yHoleBot,  hi], [px + hi, yHoleBot, -hi]);
      }

      var c0 = grpHousing.length / 3;
      var c1 = grpBevel.length / 3;
      var c2 = grpBore.length / 3;
      var positions = new Float32Array(grpHousing.length + grpBevel.length + grpBore.length);
      positions.set(grpHousing, 0);
      positions.set(grpBevel, grpHousing.length);
      positions.set(grpBore, grpHousing.length + grpBevel.length);

      var hdrGeo = new THREE.BufferGeometry();
      hdrGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      hdrGeo.addGroup(0, c0, 0);
      hdrGeo.addGroup(c0, c1, 1);
      hdrGeo.addGroup(c0 + c1, c2, 2);
      hdrGeo.computeVertexNormals();

      var hdrMats = [
        makeStandardMat('#23272d', mOpts({ roughness: 0.58, metalness: 0.06 }), clippingPlanes),
        makeStandardMat('#484e57', mOpts({ roughness: 0.30, metalness: 0.16 }), clippingPlanes),
        makeStandardMat('#07080a', mOpts({ roughness: 0.96, metalness: 0.0 }), clippingPlanes)
      ];
      var hdrMesh = new THREE.Mesh(hdrGeo, hdrMats);
      hdrMesh.position.set(xCenter, yTop, zCenter);
      hdrMesh.castShadow = !isTrans;
      hdrMesh.receiveShadow = true;
      unoRoot.add(hdrMesh);

      // Internal metallic spring-contact leaves + subtle molding seam lines between pins
      var contactMat = makeStandardMat('#9aa3ad', mOpts({ metalness: 0.88, roughness: 0.22 }), clippingPlanes);
      var contactGeo = new THREE.BoxGeometry(0.012, 0.07, 0.05);
      var seamMat = makeStandardMat('#14171b', mOpts({ roughness: 0.72 }), clippingPlanes);
      var seamGeo = new THREE.BoxGeometry(0.014, hdrH - 0.04, 0.006);

      for (var m = 0; m < pinCount; m++) {
        var mpx = xCenter - ((pinCount - 1) * pitch) / 2 + m * pitch;
        [-1, 1].forEach(function (side) {
          var leaf = new THREE.Mesh(contactGeo, contactMat);
          leaf.position.set(mpx + side * (hi - 0.008), yTop + yHoleBot + 0.045, zCenter);
          unoRoot.add(leaf);
        });
        if (m < pinCount - 1) {
          [-1, 1].forEach(function (face) {
            var seam = new THREE.Mesh(seamGeo, seamMat);
            seam.position.set(mpx + pitch / 2, yTop + hdrH / 2, zCenter + face * (halfD + 0.002));
            unoRoot.add(seam);
          });
        }
      }
    }
    addFemaleHeader(10, -0.33, -2.42);   // Top-Left 10-pin (SCL..8)
    addFemaleHeader(8, 2.105, -2.42);   // Top-Right 8-pin (7..0)
    addFemaleHeader(8, 0.33, 2.42);     // Bottom-Left 8-pin (POWER)
    addFemaleHeader(6, 2.362, 2.42);    // Bottom-Right 6-pin (ANALOG IN)

    // 6. DIP-28 Socket + ATmega328P-U IC
    var dipX = 1.15, dipZ = 1.28;
    var dipSocket = boxMesh(3.66, 0.26, 1.02, '#16191e', mOpts({ roughness: 0.6 }), clippingPlanes);
    dipSocket.position.set(dipX, yTop + 0.13, dipZ);
    unoRoot.add(dipSocket);

    var dipSideMat = makeStandardMat('#22262c', mOpts({ roughness: 0.5 }), clippingPlanes);
    var dipTopMat = makeStandardMat('#ffffff', mOpts({ map: getUnoDipTopTexture(), roughness: 0.45 }), clippingPlanes);
    var dipGeo = new THREE.BoxGeometry(3.52, 0.32, 0.78);
    var dipChip = new THREE.Mesh(dipGeo, [dipSideMat, dipSideMat, dipTopMat, dipSideMat, dipSideMat, dipSideMat]);
    dipChip.position.set(dipX, yTop + 0.39, dipZ);
    dipChip.castShadow = !isTrans;
    dipChip.receiveShadow = true;
    unoRoot.add(dipChip);

    var legMat = makeStandardMat('#ced6de', mOpts({ metalness: 0.82, roughness: 0.26 }), clippingPlanes);
    var legGeo = new THREE.BoxGeometry(0.06, 0.22, 0.08);
    for (var li = 0; li < 14; li++) {
      var lx = dipX - 6.5 * 0.254 + li * 0.254;
      [-0.43, 0.43].forEach(function (lz) {
        var leg = new THREE.Mesh(legGeo, legMat);
        leg.position.set(lx, yTop + 0.28, dipZ + lz);
        unoRoot.add(leg);
      });
    }

    // 7. Two Silver Electrolytic Capacitors (47 25V VT)
    var capTopMat = makeStandardMat('#ffffff', mOpts({ map: getUnoCapTopTexture(), metalness: 0.55, roughness: 0.26 }), clippingPlanes);
    [-1.78, -1.06].forEach(function (cx) {
      var cz = 1.72;
      var cBase = boxMesh(0.64, 0.08, 0.64, '#1c2026', mOpts({ roughness: 0.65 }), clippingPlanes);
      cBase.position.set(cx, yTop + 0.04, cz);
      unoRoot.add(cBase);
      var cCan = cylMesh(0.305, 0.305, 0.50, 20, '#d2d9e0', mOpts({ metalness: 0.80, roughness: 0.24 }), clippingPlanes);
      cCan.position.set(cx, yTop + 0.33, cz);
      unoRoot.add(cCan);
      var cTop = new THREE.Mesh(new THREE.CircleGeometry(0.295, 20), capTopMat);
      cTop.rotation.x = -Math.PI / 2;
      cTop.position.set(cx, yTop + 0.584, cz);
      unoRoot.add(cTop);
    });

    // 8. AMS1117 5.0 Voltage Regulator (SOT-223)
    var regBody = boxMesh(0.36, 0.16, 0.64, '#1f2328', mOpts({ roughness: 0.52 }), clippingPlanes);
    regBody.position.set(-2.62, yTop + 0.08, 0.72);
    unoRoot.add(regBody);
    var regTab = boxMesh(0.20, 0.06, 0.34, '#cfd6de', mOpts({ metalness: 0.84, roughness: 0.25 }), clippingPlanes);
    regTab.position.set(-2.84, yTop + 0.03, 0.72);
    unoRoot.add(regTab);
    [-0.22, 0, 0.22].forEach(function (oz) {
      var lead = boxMesh(0.18, 0.05, 0.09, '#cfd6de', mOpts({ metalness: 0.84, roughness: 0.25 }), clippingPlanes);
      lead.position.set(-2.39, yTop + 0.025, 0.72 + oz);
      unoRoot.add(lead);
    });

    // 9. Polyfuse (T050), LM358 SOIC-8 & small SMD diode/passives
    var fuse = boxMesh(0.30, 0.11, 0.46, '#1a1e24', mOpts({ roughness: 0.5 }), clippingPlanes);
    fuse.position.set(-2.98, yTop + 0.055, -0.25);
    unoRoot.add(fuse);
    [-0.20, 0.20].forEach(function (oz) {
      var capEnd = boxMesh(0.32, 0.115, 0.08, '#ced6de', mOpts({ metalness: 0.85, roughness: 0.24 }), clippingPlanes);
      capEnd.position.set(-2.98, yTop + 0.057, -0.25 + oz);
      unoRoot.add(capEnd);
    });
    var opamp = boxMesh(0.40, 0.12, 0.50, '#1e2228', mOpts({ roughness: 0.5 }), clippingPlanes);
    opamp.position.set(-1.60, yTop + 0.06, 0.62);
    unoRoot.add(opamp);
    var diode = boxMesh(0.34, 0.14, 0.20, '#1c2026', mOpts({ roughness: 0.55 }), clippingPlanes);
    diode.position.set(-1.45, yTop + 0.07, 2.38);
    unoRoot.add(diode);
    // Tiny SMD passive clusters
    [
      [-2.12, -1.00], [-2.12, -0.78], [-2.12, -0.52], [-1.05, -0.35],
      [-0.86, -0.35], [-0.88, -1.45], [0.76, 0.24], [2.20, -1.25]
    ].forEach(function (pt) {
      var smd = boxMesh(0.16, 0.06, 0.09, '#2b303a', mOpts({ roughness: 0.55 }), clippingPlanes);
      smd.position.set(pt[0], yTop + 0.03, pt[1]);
      unoRoot.add(smd);
    });

    // 10. 16MHz Metal Crystal Oscillator (pill-shaped silver can)
    var xtalH = 0.30, xtalW = 0.42;
    var xtalMat = makeStandardMat('#d8dfe6', mOpts({ metalness: 0.86, roughness: 0.18 }), clippingPlanes);
    var xtalMid = new THREE.Mesh(new THREE.BoxGeometry(0.64, xtalH, xtalW), xtalMat);
    xtalMid.position.set(-1.52, yTop + xtalH / 2, -0.10);
    unoRoot.add(xtalMid);
    [-0.32, 0.32].forEach(function (ox) {
      var endCyl = new THREE.Mesh(new THREE.CylinderGeometry(xtalW / 2, xtalW / 2, xtalH, 16), xtalMat);
      endCyl.position.set(-1.52 + ox, yTop + xtalH / 2, -0.10);
      unoRoot.add(endCyl);
    });

    // 11. ATmega16U2 QFN-32 IC (positioned cleanly below JP2)
    var qfn = boxMesh(0.50, 0.10, 0.50, '#1a1e24', mOpts({ roughness: 0.5 }), clippingPlanes);
    qfn.position.set(-1.58, yTop + 0.05, -0.86);
    unoRoot.add(qfn);

    // 12. Two 2x3 Male ICSP Headers (ATmega16U2 3x2 top-left & ATmega328P 2x3 right-edge)
    function addIcspHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      var bw = colsX * p;
      var bd = rowsZ * p;
      var base = boxMesh(bw, 0.25, bd, '#171a1f', mOpts({ roughness: 0.55 }), clippingPlanes);
      base.position.set(xc, yTop + 0.125, zc);
      unoRoot.add(base);
      // Subtle molded divider grooves between pins on plastic base
      var grooveMat = makeStandardMat('#0c0e11', mOpts({ roughness: 0.85 }), clippingPlanes);
      for (var gx = 1; gx < colsX; gx++) {
        var gvx = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.018, bd + 0.004), grooveMat);
        gvx.position.set(xc - bw / 2 + gx * p, yTop + 0.252, zc);
        unoRoot.add(gvx);
      }
      for (var gz = 1; gz < rowsZ; gz++) {
        var gvz = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.004, 0.018, 0.016), grooveMat);
        gvz.position.set(xc, yTop + 0.252, zc - bd / 2 + gz * p);
        unoRoot.add(gvz);
      }
      var pinMat = makeStandardMat('#d4dce4', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
      var tipMat = makeStandardMat('#eef2f6', mOpts({ metalness: 0.92, roughness: 0.16 }), clippingPlanes);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.74, 0.064);
      var tipGeo = new THREE.BoxGeometry(0.044, 0.04, 0.044);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var px = xc - ((colsX - 1) * p) / 2 + ix * p;
          var pz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          var pin = new THREE.Mesh(pinGeo, pinMat);
          pin.position.set(px, yTop + 0.37, pz);
          unoRoot.add(pin);
          var tip = new THREE.Mesh(tipGeo, tipMat);
          tip.position.set(px, yTop + 0.76, pz);
          unoRoot.add(tip);
        }
      }
    }
    addIcspHeader(-1.52, -1.96, 3, 2); // ICSP-16U2 (top-left, above JP2)
    addIcspHeader(3.02, -0.10, 2, 3);  // ICSP-328P (right-middle, Pin 1 MISO top-left)

    // 13. Four SMD Status LEDs (L, TX, RX, green ON)
    [
      { x: -0.88, z: -1.68, col: '#f8f9fa', em: null },
      { x: -0.88, z: -1.25, col: '#f8f9fa', em: null },
      { x: -0.88, z: -0.98, col: '#f8f9fa', em: null },
      { x: 2.20,  z: -1.05, col: '#51cf66', em: '#40c057' }
    ].forEach(function (ld) {
      var opts = ld.em ? { emissive: ld.em, emissiveIntensity: 0.45, roughness: 0.25 } : { roughness: 0.35 };
      var led = boxMesh(0.20, 0.08, 0.12, ld.col, mOpts(opts), clippingPlanes);
      led.position.set(ld.x, yTop + 0.04, ld.z);
      unoRoot.add(led);
    });
  }

  function buildBoard(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var pcbColor = item.kind === 'rpi4' ? '#2b8a3e' : (item.color || '#00979c');
    var pcb = boxMesh(w, Math.max(0.2, h * 0.22), d, pcbColor, { roughness: 0.45 }, clippingPlanes);
    pcb.position.y = -h * 0.38;
    group.add(pcb);

    if (item.kind === 'rpi4') {
      // Ethernet + USB stack
      var eth = boxMesh(w * 0.22, h * 0.75, d * 0.28, '#adb5bd', { metalness: 0.7, roughness: 0.28 }, clippingPlanes);
      eth.position.set(w * 0.38, h * 0.04, -d * 0.3);
      group.add(eth);
      var usb1 = boxMesh(w * 0.2, h * 0.78, d * 0.24, '#ced4da', { metalness: 0.7, roughness: 0.28 }, clippingPlanes);
      usb1.position.set(w * 0.38, h * 0.06, 0.2);
      group.add(usb1);
      var usb2 = boxMesh(w * 0.2, h * 0.78, d * 0.24, '#339af0', { metalness: 0.35, roughness: 0.35 }, clippingPlanes);
      usb2.position.set(w * 0.38, h * 0.06, d * 0.3);
      group.add(usb2);
      var gpio = boxMesh(w * 0.58, h * 0.42, d * 0.1, '#212529', {}, clippingPlanes);
      gpio.position.set(-w * 0.08, -h * 0.06, -d * 0.4);
      group.add(gpio);
      var soc = boxMesh(w * 0.18, h * 0.14, d * 0.26, '#868e96', { metalness: 0.65, roughness: 0.3 }, clippingPlanes);
      soc.position.set(-w * 0.1, -h * 0.22, 0.2);
      group.add(soc);
    } else {
      // Arduino Mega / Uno
      var usb = boxMesh(w * 0.16, h * 0.68, d * 0.22, '#ced4da', { metalness: 0.7, roughness: 0.28 }, clippingPlanes);
      usb.position.set(-w * 0.42, 0, -d * 0.22);
      group.add(usb);
      var dc = boxMesh(w * 0.14, h * 0.58, d * 0.18, '#212529', {}, clippingPlanes);
      dc.position.set(-w * 0.42, -h * 0.05, d * 0.32);
      group.add(dc);
      var h1 = boxMesh(w * 0.62, h * 0.42, d * 0.08, '#212529', {}, clippingPlanes);
      h1.position.set(0.5, -h * 0.08, -d * 0.42);
      group.add(h1);
      var h2 = boxMesh(w * 0.62, h * 0.42, d * 0.08, '#212529', {}, clippingPlanes);
      h2.position.set(0.5, -h * 0.08, d * 0.42);
      group.add(h2);
      var mcu = boxMesh(w * 0.18, h * 0.15, d * 0.28, '#212529', {}, clippingPlanes);
      mcu.position.set(0.2, -h * 0.2, 0);
      group.add(mcu);
    }
  }

  function buildHingeDoor(item, group, clippingPlanes) {
    var w = Math.max(1, item.sx);
    var h = Math.max(1, item.sy);
    var d = Math.max(0.15, item.sz);
    var angleRad = ((Number(item.openAngle) || 0) * Math.PI) / 180;

    // Hinge axis sits at local x = -w/2
    var hinge = new THREE.Group();
    hinge.position.set(-w / 2, 0, 0);
    hinge.rotation.y = angleRad;

    var props = resolveMatProps(item);
    var panel = boxMesh(w, h, d, props.color, {
      opacity: props.opacity,
      transparent: props.transparent,
      metalness: props.metalness,
      roughness: props.roughness
    }, clippingPlanes);
    panel.position.set(w / 2, 0, 0);
    hinge.add(panel);
    addEdges(panel, panel.geometry, '#f59f00', 0.85, 25, clippingPlanes);

    // Handle bar
    var handle = boxMesh(0.45, Math.min(4, h * 0.26), 0.7, '#212529', { metalness: 0.4 }, clippingPlanes);
    handle.position.set(w * 0.84, 0, d * 0.5 + 0.35);
    hinge.add(handle);

    // Hinge pins (top & bottom)
    [-h * 0.32, h * 0.32].forEach(function (oy) {
      var pin = cylMesh(0.22, 0.22, 1.4, 10, '#495057', { metalness: 0.6 }, clippingPlanes);
      pin.position.set(0, oy, 0);
      hinge.add(pin);
    });

    group.add(hinge);
  }

  function buildGasketFrame(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var bar = Math.min(item.frameBar || 0.8, Math.min(w, d) * 0.2);
    var col = item.color || '#3f4650';
    var f1 = boxMesh(w, h, bar, col, { roughness: 0.9 }, clippingPlanes); f1.position.z = d / 2 - bar / 2; group.add(f1);
    var f2 = boxMesh(w, h, bar, col, { roughness: 0.9 }, clippingPlanes); f2.position.z = -d / 2 + bar / 2; group.add(f2);
    var f3 = boxMesh(bar, h, d - bar * 2, col, { roughness: 0.9 }, clippingPlanes); f3.position.x = -w / 2 + bar / 2; group.add(f3);
    var f4 = boxMesh(bar, h, d - bar * 2, col, { roughness: 0.9 }, clippingPlanes); f4.position.x = w / 2 - bar / 2; group.add(f4);
  }

  G.computePipeLength = function (points) {
    if (!Array.isArray(points) || points.length < 2) return 0;
    var total = 0;
    for (var i = 0; i < points.length - 1; i++) {
      var a = points[i], b = points[i + 1];
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      total += Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    return CRStudio.round(total, 2);
  };

  function buildPipePath(item, group, clippingPlanes) {
    var pts = Array.isArray(item.points) ? item.points : [];
    if (pts.length < 2) return;
    var r = Math.max(0.15, (Number(item.diameter) || Number(item.sx) || 1.2) / 2);
    var mat = makeStandardMat(item.color || '#4dabf7', {
      opacity: item.opacity !== undefined ? item.opacity : 0.78,
      transparent: (item.opacity !== undefined ? item.opacity : 0.78) < 0.999,
      roughness: 0.4,
      metalness: 0.15
    }, clippingPlanes);

    var up = new THREE.Vector3(0, 1, 0);
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      var sph = new THREE.Mesh(new THREE.SphereGeometry(r * 1.02, 14, 12), mat);
      sph.position.set(p[0], p[1], p[2]);
      group.add(sph);

      if (i < pts.length - 1) {
        var q = pts[i + 1];
        var vA = new THREE.Vector3(p[0], p[1], p[2]);
        var vB = new THREE.Vector3(q[0], q[1], q[2]);
        var dir = vB.clone().sub(vA);
        var len = dir.length();
        if (len > 0.01) {
          var cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat);
          cyl.position.copy(vA.clone().add(vB).multiplyScalar(0.5));
          cyl.quaternion.setFromUnitVectors(up, dir.normalize());
          group.add(cyl);
        }
      }
    }
  }

  G.buildObject3D = function (item, clippingPlanes) {
    var group = new THREE.Group();
    group.name = item.name || item.id;
    group.userData.itemId = item.id;
    group.userData.category = item.category;

    if (item.kind === 'pipe_path') {
      // Pipe path stores world-space points directly
      group.position.set(0, 0, 0);
      group.rotation.set(0, 0, 0);
      buildPipePath(item, group, clippingPlanes);
      group.visible = item.visible !== false;
      return group;
    }

    group.position.set(Number(item.x) || 0, Number(item.y) || 0, Number(item.z) || 0);
    group.rotation.order = item.rotOrder || 'YXZ';
    group.rotation.set(
      ((Number(item.rx) || 0) * Math.PI) / 180,
      ((Number(item.ry) || 0) * Math.PI) / 180,
      ((Number(item.rz) || 0) * Math.PI) / 180
    );

    if (item.kind === 'v35_prim') {
      var st = item.shapeType || 'box';
      var vOp = item.opacity !== undefined ? Number(item.opacity) : 1;
      var vTrans = vOp < 0.999;
      var vMatOpts = {
        opacity: vOp,
        transparent: vTrans,
        metalness: 0.08,
        roughness: 0.55
      };
      if (st === 'zone') {
        var vz = boxMesh(item.sx, item.sy, item.sz, item.color || '#aac4e0', {
          opacity: vOp,
          transparent: true,
          roughness: 0.9
        }, clippingPlanes);
        vz.castShadow = false;
        vz.receiveShadow = false;
        vz.renderOrder = -1;
        group.add(vz);
        addEdges(group, vz.geometry, item.color || '#7db7e8', Math.min(0.65, Math.max(0.28, vOp * 2)), 25, clippingPlanes);
      } else if (st === 'cyl') {
        var rTop = Math.max(0.05, Number(item.sx) / 2);
        var cylG = new THREE.CylinderGeometry(rTop, rTop, Math.max(0.05, Number(item.sy)), 24);
        var cylM = makeStandardMat(item.color || '#868e96', vMatOpts, clippingPlanes);
        var cObj = new THREE.Mesh(cylG, cylM);
        if (item.sz && Math.abs(item.sz - item.sx) > 0.05) {
          cObj.scale.z = item.sz / Math.max(0.05, item.sx);
        }
        cObj.castShadow = !vTrans;
        cObj.receiveShadow = true;
        group.add(cObj);
      } else if (st === 'cone') {
        var coneG = new THREE.ConeGeometry(Math.max(0.05, Number(item.sx) / 2), Math.max(0.05, Number(item.sy)), 24);
        var coneM = makeStandardMat(item.color || '#ffd43b', vMatOpts, clippingPlanes);
        var coObj = new THREE.Mesh(coneG, coneM);
        coObj.castShadow = false;
        coObj.receiveShadow = false;
        group.add(coObj);
      } else if (st === 'sph') {
        var sphG = new THREE.SphereGeometry(0.5, 20, 14);
        var sphM = makeStandardMat(item.color || '#868e96', vMatOpts, clippingPlanes);
        var sObj = new THREE.Mesh(sphG, sphM);
        sObj.scale.set(Math.max(0.05, Number(item.sx)), Math.max(0.05, Number(item.sy)), Math.max(0.05, Number(item.sz)));
        sObj.castShadow = !vTrans;
        sObj.receiveShadow = true;
        group.add(sObj);
      } else {
        var vb = boxMesh(item.sx, item.sy, item.sz, item.color || '#ced4da', vMatOpts, clippingPlanes);
        group.add(vb);
        addEdges(group, vb.geometry, vTrans ? '#6aa8f0' : '#2d3748', vTrans ? 0.35 : 0.25, 25, clippingPlanes);
      }
    } else if (CRStudio.isPanelItem(item)) {
      buildPanel(item, group, clippingPlanes);
    } else if (item.kind === 'zone') {
      var zMesh = boxMesh(item.sx, item.sy, item.sz, item.color || '#7db7e8', {
        opacity: item.opacity !== undefined ? item.opacity : 0.12,
        transparent: true,
        roughness: 0.9
      }, clippingPlanes);
      zMesh.castShadow = false;
      zMesh.receiveShadow = false;
      zMesh.renderOrder = -1;
      group.add(zMesh);
      addEdges(group, zMesh.geometry, item.color || '#7db7e8', 0.45, 25, clippingPlanes);
    } else if (item.kind === 'fan_120' || item.kind === 'fan_80') {
      buildFan(item, group, clippingPlanes);
    } else if (item.kind === 'hepa_filter' || item.kind === 'prefilter') {
      buildFilter(item, group, clippingPlanes);
    } else if (item.kind === 'peltier_kit') {
      buildPeltierKit(item, group, clippingPlanes);
    } else if (item.kind === 'hcsr04') {
      buildHCSR04(item, group, clippingPlanes);
    } else if (item.kind === 'mq135') {
      buildMQ135(item, group, clippingPlanes);
    } else if (item.kind === 'sdp810') {
      buildSDP810(item, group, clippingPlanes);
    } else if (item.kind === 'dht11') {
      buildDHT11(item, group, clippingPlanes);
    } else if (item.kind === 'ov5647') {
      buildOV5647(item, group, clippingPlanes);
    } else if (item.kind === 'servo_sg90') {
      buildServo(item, group, clippingPlanes);
    } else if (item.kind === 'arduino_uno') {
      buildArduinoUno(item, group, clippingPlanes);
    } else if (item.kind === 'arduino_mega' || item.kind === 'rpi4') {
      buildBoard(item, group, clippingPlanes);
    } else if (item.kind === 'hinge_door') {
      buildHingeDoor(item, group, clippingPlanes);
    } else if (item.kind === 'gasket_frame') {
      buildGasketFrame(item, group, clippingPlanes);
    } else if (item.kind === 'water_bottle') {
      var bR = Math.min(item.sx, item.sz) / 2;
      var body = cylMesh(bR, bR, item.sy * 0.78, 18, item.color || '#74c0fc', { opacity: item.opacity || 0.55, transparent: true }, clippingPlanes);
      body.position.y = -item.sy * 0.1;
      group.add(body);
      var neck = cylMesh(bR * 0.38, bR * 0.85, item.sy * 0.16, 16, item.color || '#74c0fc', { opacity: item.opacity || 0.55, transparent: true }, clippingPlanes);
      neck.position.y = item.sy * 0.36;
      group.add(neck);
      var cap = cylMesh(bR * 0.4, bR * 0.4, item.sy * 0.08, 16, '#1c7ed6', {}, clippingPlanes);
      cap.position.y = item.sy * 0.46;
      group.add(cap);
    } else if (item.kind === 'duct_cyl' || item.kind === 'cable_tube' || item.kind === 'ntc10k') {
      var cR = Math.min(item.sx, item.sz) / 2;
      var cMesh = cylMesh(cR, cR, item.sy, 18, item.color || '#4dabf7', {
        opacity: item.opacity !== undefined ? item.opacity : 1,
        transparent: (item.opacity !== undefined ? item.opacity : 1) < 0.999
      }, clippingPlanes);
      group.add(cMesh);
    } else if (item.kind === 'alu_column') {
      var col = boxMesh(item.sx, item.sy, item.sz, item.color || '#b0b8c1', { metalness: 0.6, roughness: 0.32 }, clippingPlanes);
      group.add(col);
      addEdges(group, col.geometry, '#6c757d', 0.65, 25, clippingPlanes);
    } else if (item.kind === 'basic_box') {
      var bbProps = resolveMatProps(item);
      var bbMesh = boxMesh(item.sx, item.sy, item.sz, bbProps.color, {
        opacity: bbProps.opacity,
        transparent: bbProps.transparent,
        metalness: bbProps.metalness,
        roughness: 0.45
      }, clippingPlanes);
      group.add(bbMesh);
      addEdges(group, bbMesh.geometry, bbProps.transparent ? '#5db8ff' : '#2d3748', bbProps.transparent ? 0.4 : 0.22, 25, clippingPlanes);
    } else if (item.kind === 'basic_cyl') {
      var bcProps = resolveMatProps(item);
      var bcMesh = cylMesh(item.sx / 2, item.sz / 2, item.sy, 28, bcProps.color, {
        opacity: bcProps.opacity,
        transparent: bcProps.transparent,
        metalness: bcProps.metalness,
        roughness: 0.42
      }, clippingPlanes);
      if (Math.abs(item.sx - item.sz) > 0.01) {
        bcMesh.scale.set(1, 1, item.sz / Math.max(0.05, item.sx));
      }
      group.add(bcMesh);
      addEdges(group, bcMesh.geometry, '#2d3748', bcProps.transparent ? 0.35 : 0.2, 35, clippingPlanes);
    } else if (item.kind === 'basic_sphere') {
      var bsProps = resolveMatProps(item);
      var bsGeo = new THREE.SphereGeometry(0.5, 28, 20);
      var bsMat = makeStandardMat(bsProps.color, {
        opacity: bsProps.opacity,
        transparent: bsProps.transparent,
        metalness: bsProps.metalness,
        roughness: 0.38
      }, clippingPlanes);
      var bsMesh = new THREE.Mesh(bsGeo, bsMat);
      bsMesh.scale.set(Math.max(0.05, Number(item.sx) || 1), Math.max(0.05, Number(item.sy) || 1), Math.max(0.05, Number(item.sz) || 1));
      bsMesh.castShadow = !bsMat.transparent;
      bsMesh.receiveShadow = true;
      group.add(bsMesh);
    } else if (item.kind === 'basic_wedge') {
      var bwProps = resolveMatProps(item);
      var wShape = new THREE.Shape();
      wShape.moveTo(-0.5, -0.5);
      wShape.lineTo(0.5, -0.5);
      wShape.lineTo(0, 0.5);
      wShape.closePath();
      var wGeo = new THREE.ExtrudeGeometry(wShape, { depth: 1, bevelEnabled: false });
      wGeo.translate(0, 0, -0.5);
      wGeo.scale(Math.max(0.05, Number(item.sx) || 1), Math.max(0.05, Number(item.sy) || 1), Math.max(0.05, Number(item.sz) || 1));
      var wMat = makeStandardMat(bwProps.color, {
        opacity: bwProps.opacity,
        transparent: bwProps.transparent,
        metalness: bwProps.metalness,
        roughness: 0.45
      }, clippingPlanes);
      var wMesh = new THREE.Mesh(wGeo, wMat);
      wMesh.castShadow = !wMat.transparent;
      wMesh.receiveShadow = true;
      group.add(wMesh);
      addEdges(group, wGeo, '#2d3748', bwProps.transparent ? 0.35 : 0.24, 25, clippingPlanes);
    } else if (item.kind === 'rgb_led') {
      var lPcb = boxMesh(item.sx, item.sy * 0.65, item.sz * 0.5, '#2b303a', {}, clippingPlanes);
      group.add(lPcb);
      var bulb = new THREE.Mesh(
        new THREE.SphereGeometry(Math.min(item.sx, item.sy) * 0.34, 14, 12),
        makeStandardMat(item.color || '#ff922b', { emissive: item.color || '#ff922b', emissiveIntensity: 0.6 }, clippingPlanes)
      );
      bulb.position.z = item.sz * 0.32;
      group.add(bulb);
    } else {
      var props = resolveMatProps(item);
      var m = boxMesh(item.sx, item.sy, item.sz, props.color, {
        opacity: props.opacity,
        transparent: props.transparent,
        metalness: props.metalness,
        roughness: props.roughness
      }, clippingPlanes);
      group.add(m);
      addEdges(group, m.geometry, props.transparent ? '#5db8ff' : '#2d3748', props.transparent ? 0.5 : 0.35, 25, clippingPlanes);
    }

    // Tag all descendants with itemId for easy raycasting
    group.traverse(function (node) {
      node.userData.itemId = item.id;
    });
    group.visible = item.visible !== false;
    return group;
  };

  G.disposeObject3D = function (group) {
    if (!group) return;
    group.traverse(function (node) {
      if (node.geometry) {
        node.geometry.dispose();
      }
      if (node.material) {
        var mats = Array.isArray(node.material) ? node.material : [node.material];
        mats.forEach(function (m) {
          if (m.map && m.map !== _perfTex && !(m.map.userData && m.map.userData.shared)) {
            m.map.dispose();
          }
          m.dispose();
        });
      }
    });
  };
})(window);
