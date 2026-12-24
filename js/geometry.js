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
    } else if (item.kind === 'arduino_mega' || item.kind === 'arduino_uno' || item.kind === 'rpi4') {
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
          if (m.map && m.map !== _perfTex) {
            m.map.dispose();
          }
          m.dispose();
        });
      }
    });
  };
})(window);
