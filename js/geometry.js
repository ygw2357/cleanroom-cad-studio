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

  var _fanHubTex = null;
  function getFanHubTexture() {
    if (_fanHubTex) return _fanHubTex;
    var S = 256;
    var cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#181c22'; ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.44, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 44px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('ARCTIC', S / 2, S * 0.44);
    ctx.fillStyle = '#94a3b8'; ctx.font = 'bold 26px sans-serif';
    ctx.fillText('P12 Pro', S / 2, S * 0.62);
    _fanHubTex = makeSharedCanvasTex(cv);
    return _fanHubTex;
  }

  function buildFan(item, group, clippingPlanes) {
    var w = Math.max(3, item.sx);
    var h = Math.max(0.8, item.sy);
    var d = Math.max(3, item.sz);
    var dia = Math.min(w, d);
    var rOuter = dia * 0.46;
    var rHub = dia * 0.175;
    var isP12 = (item.kind === 'fan_120');

    // Outer frame with rounded corners, central circular bore, and 4 mounting holes
    var shape = new THREE.Shape();
    var rCorner = dia * 0.06;
    shape.moveTo(-w / 2 + rCorner, -d / 2);
    shape.lineTo( w / 2 - rCorner, -d / 2);
    shape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + rCorner);
    shape.lineTo( w / 2,  d / 2 - rCorner);
    shape.quadraticCurveTo(w / 2,  d / 2, w / 2 - rCorner,  d / 2);
    shape.lineTo(-w / 2 + rCorner,  d / 2);
    shape.quadraticCurveTo(-w / 2,  d / 2, -w / 2,  d / 2 - rCorner);
    shape.lineTo(-w / 2, -d / 2 + rCorner);
    shape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + rCorner, -d / 2);

    var hole = new THREE.Path();
    hole.absarc(0, 0, rOuter, 0, Math.PI * 2, true);
    shape.holes.push(hole);

    var mhOff = dia * 0.435;
    var mhR = Math.max(0.18, dia * 0.018);
    [[-mhOff, -mhOff], [mhOff, -mhOff], [-mhOff, mhOff], [mhOff, mhOff]].forEach(function (mp) {
      var mh = new THREE.Path();
      mh.absarc(mp[0], mp[1], mhR, 0, Math.PI * 2, true);
      shape.holes.push(mh);
    });

    var frameGeo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, curveSegments: 24 });
    frameGeo.translate(0, 0, -h / 2);
    frameGeo.rotateX(-Math.PI / 2);
    var frameMat = makeStandardMat(isP12 ? '#1C1F24' : '#252930', { roughness: 0.56, metalness: 0.14 }, clippingPlanes);
    var frame = new THREE.Mesh(frameGeo, frameMat);
    frame.castShadow = true;
    frame.receiveShadow = true;
    group.add(frame);
    addEdges(group, frameGeo, '#3f4650', 0.42, 28, clippingPlanes);

    // 4 rear radial stator struts
    for (var si = 0; si < 2; si++) {
      var strut = boxMesh(rOuter * 1.98, Math.max(0.12, h * 0.14), dia * 0.025, '#181b20', { roughness: 0.6 }, clippingPlanes);
      strut.position.y = -h * 0.36;
      strut.rotation.y = si * Math.PI / 2;
      group.add(strut);
    }

    // Hub + ARCTIC cap for P12 Pro
    var hub = cylMesh(rHub, rHub, h * 0.72, 24, '#181c22', { roughness: 0.42, metalness: 0.22 }, clippingPlanes);
    group.add(hub);
    if (isP12) {
      var cap = new THREE.Mesh(
        new THREE.CircleGeometry(rHub * 0.94, 24),
        makeStandardMat('#ffffff', { map: getFanHubTexture(), roughness: 0.38 }, clippingPlanes)
      );
      cap.rotation.x = -Math.PI / 2;
      cap.position.y = h * 0.365;
      group.add(cap);
    }

    // Blades (5 swept blades + outer pressure ring for P12 Pro; 7 for 80mm axial)
    var bladeCount = isP12 ? 5 : 7;
    var bladeLen = (rOuter - rHub) * 0.92;
    var bladeW = dia * (isP12 ? 0.22 : 0.16);
    var bladeMat = makeStandardMat(isP12 ? '#2b3038' : '#323842', { roughness: 0.42, metalness: 0.18 }, clippingPlanes);
    for (var i = 0; i < bladeCount; i++) {
      var ang = (i / bladeCount) * Math.PI * 2;
      var pivot = new THREE.Group();
      pivot.rotation.y = ang;
      var bGeo = new THREE.BoxGeometry(bladeLen, Math.max(0.12, h * 0.10), bladeW);
      var bMesh = new THREE.Mesh(bGeo, bladeMat);
      bMesh.position.set(rHub + bladeLen * 0.46, 0, 0);
      bMesh.rotation.x = 0.56;
      pivot.add(bMesh);
      group.add(pivot);
    }
    if (isP12) {
      var ring = new THREE.Mesh(
        new THREE.TorusGeometry(rOuter * 0.91, Math.max(0.08, dia * 0.012), 8, 32),
        makeStandardMat('#2d333b', { roughness: 0.48, metalness: 0.16 }, clippingPlanes)
      );
      ring.rotation.x = Math.PI / 2;
      ring.position.y = h * 0.04;
      group.add(ring);
    }

    // Side cable stub
    if (item.cableStub !== false) {
      var cable = boxMesh(dia * 0.08, Math.max(0.16, h * 0.18), dia * 0.08, '#181c22', { roughness: 0.7 }, clippingPlanes);
      cable.position.set(0, -h * 0.15, d / 2 + dia * 0.04);
      group.add(cable);
    }

    // Small cyan airflow arrow cone pointing downward (-Y)
    if (item.flowArrow !== false) {
      var arrow = new THREE.Mesh(
        new THREE.ConeGeometry(Math.max(0.45, dia * 0.08), Math.max(1.2, dia * 0.2), 12),
        makeStandardMat('#22d3ee', { opacity: 0.85, transparent: true, emissive: '#0891b2', emissiveIntensity: 0.3 }, clippingPlanes)
      );
      arrow.rotation.x = Math.PI;
      arrow.position.y = -h * 0.7 - Math.max(0.6, dia * 0.1);
      group.add(arrow);
    }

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

  function buildBlowerFan80(item, group, clippingPlanes) {
    // 80 × 80 × 20 mm snail-scroll centrifugal blower fan
    var w = Math.max(2, Number(item.sx) || 8.0);
    var h = Math.max(0.6, Number(item.sy) || 2.0);
    var d = Math.max(2, Number(item.sz) || 8.0);
    var W = 8.0, H = 2.0, D = 8.0;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var shape = new THREE.Shape();
    shape.absarc(-0.3, 0, 3.4, Math.PI * 0.5, Math.PI * 2.0, false);
    shape.lineTo(3.1, -3.4);
    shape.lineTo(3.9, -3.4);
    shape.lineTo(3.9, -0.4);
    shape.lineTo(3.1, -0.4);
    shape.quadraticCurveTo(2.9, 3.4, -0.3, 3.4);

    var bore = new THREE.Path();
    bore.absarc(-0.3, 0, 2.35, 0, Math.PI * 2, true);
    shape.holes.push(bore);

    var scrollGeo = new THREE.ExtrudeGeometry(shape, { depth: H, bevelEnabled: false, curveSegments: 24 });
    scrollGeo.translate(0, 0, -H / 2);
    scrollGeo.rotateX(-Math.PI / 2);
    var body = new THREE.Mesh(scrollGeo, makeStandardMat('#1E2228', { roughness: 0.56, metalness: 0.14 }, clippingPlanes));
    body.castShadow = true;
    body.receiveShadow = true;
    root.add(body);

    var outlet = boxMesh(0.3, H * 0.72, 2.4, '#0c0e12', { roughness: 0.9 }, clippingPlanes);
    outlet.position.set(3.85, 0, 1.9);
    root.add(outlet);

    var back = cylMesh(2.55, 2.55, 0.22, 24, '#14171c', { roughness: 0.65 }, clippingPlanes);
    back.position.set(-0.3, -H * 0.39, 0);
    root.add(back);

    var hub = cylMesh(1.0, 1.0, H * 0.68, 18, '#232830', { roughness: 0.45 }, clippingPlanes);
    hub.position.set(-0.3, -0.05, 0);
    root.add(hub);
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      var bl = boxMesh(0.85, H * 0.56, 0.12, '#475569', { roughness: 0.42 }, clippingPlanes);
      bl.position.set(-0.3 + Math.cos(a) * 1.75, -0.05, Math.sin(a) * 1.75);
      bl.rotation.y = -a + 0.45;
      root.add(bl);
    }

    [[-3.2, -2.5], [2.4, -2.6], [-2.5, 2.8]].forEach(function (ep) {
      var ear = cylMesh(0.55, 0.55, 0.38, 12, '#252a32', { roughness: 0.6 }, clippingPlanes);
      ear.position.set(ep[0], -H * 0.30, ep[1]);
      root.add(ear);
    });
    var wRed = boxMesh(0.14, 0.14, 1.4, '#e03131', { roughness: 0.5 }, clippingPlanes);
    wRed.position.set(-0.5, -H * 0.25, 3.8);
    root.add(wRed);
    var wBlk = boxMesh(0.14, 0.14, 1.4, '#1b1f24', { roughness: 0.5 }, clippingPlanes);
    wBlk.position.set(-0.1, -H * 0.25, 3.8);
    root.add(wBlk);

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

  var _hepaFiberTex  = null;
  var _hepaBumpTex   = null;

  function getHepaFiberTexture() {
    if (_hepaFiberTex) return _hepaFiberTex;
    var S = 256;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#f3f5f8';
    ctx.fillRect(0, 0, S, S);
    // Deterministic seeded PRNG for repeatable offline non-woven melt-blown fibers
    var seed = 4219;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    // Fine papery speckles
    for (var p = 0; p < 1800; p++) {
      var px = rnd() * S, py = rnd() * S;
      var v = 228 + Math.floor(rnd() * 24);
      ctx.fillStyle = 'rgb(' + v + ',' + (v + 1) + ',' + (v + 3) + ')';
      ctx.fillRect(px, py, 1.5, 1.5);
    }
    // Ultra-thin overlapping melt-blown micro-fibers (tileable wrap)
    ctx.lineCap = 'round';
    for (var f = 0; f < 460; f++) {
      var x0 = rnd() * S, y0 = rnd() * S;
      var ang = rnd() * Math.PI * 2;
      var len = 10 + rnd() * 24;
      var x1 = x0 + Math.cos(ang) * len;
      var y1 = y0 + Math.sin(ang) * len;
      var c = rnd();
      ctx.strokeStyle = c < 0.35 ? 'rgba(255,255,255,0.65)' : (c < 0.7 ? 'rgba(222,228,236,0.55)' : 'rgba(210,217,227,0.45)');
      ctx.lineWidth = 0.6 + rnd() * 0.9;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    }
    var tex = makeSharedCanvasTex(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    _hepaFiberTex = tex;
    return _hepaFiberTex;
  }

  function getHepaFiberBumpTexture() {
    if (_hepaBumpTex) return _hepaBumpTex;
    var S = 256;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, S, S);
    var seed = 8831;
    function rnd() {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    }
    for (var p = 0; p < 2200; p++) {
      var v = 90 + Math.floor(rnd() * 80);
      ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
      ctx.fillRect(rnd() * S, rnd() * S, 1.8, 1.8);
    }
    for (var f = 0; f < 360; f++) {
      var x0 = rnd() * S, y0 = rnd() * S;
      var ang = rnd() * Math.PI * 2;
      var len = 8 + rnd() * 20;
      var v2 = 105 + Math.floor(rnd() * 75);
      ctx.strokeStyle = 'rgba(' + v2 + ',' + v2 + ',' + v2 + ',0.55)';
      ctx.lineWidth = 0.8 + rnd() * 0.8;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(ang) * len, y0 + Math.sin(ang) * len); ctx.stroke();
    }
    var tex = makeSharedCanvasTex(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    _hepaBumpTex = tex;
    return _hepaBumpTex;
  }

  function buildHepaFilter(item, group, clippingPlanes) {
    // Frameless mini-pleat HEPA filter (default real-world 300 × 400 × 10 mm, horizontal airflow pose)
    var w = Math.max(1.0, Number(item.sx) || 30);
    var h = Math.max(0.2, Number(item.sy) || 1.0);
    var d = Math.max(1.0, Number(item.sz) || 40);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    // Preserve real ~4.0 mm peak-to-peak pitch dynamically so cutting/resizing never stretches pleats
    var pleatCount = Math.max(8, Math.min(130, Math.round(d / 0.40)));
    var hp = d / (2 * pleatCount); // half-pleat step along Z
    var dySheet = Math.min(h * 0.28, Math.max(0.06, h * 0.22)); // ~0.55 mm true perpendicular paper wall at h=1 cm
    var segLen = Math.sqrt(hp * hp + (h - dySheet) * (h - dySheet));

    var pos = [];
    var uvs = [];
    var col = [];

    function pushVert(x, y, z, u, v, r, g, b) {
      pos.push(x, y, z);
      uvs.push(u, v);
      col.push(r, g, b);
    }

    function pushTri(a, b, c) {
      pushVert(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
      pushVert(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]);
      pushVert(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]);
    }

    var x0 = -w / 2, x1 = w / 2;
    var u0 = x0 / 6.0, u1 = x1 / 6.0;

    // Subtle cool-gray valley AO ensures crisp pleat legibility even on the bright light-theme background
    var cPeak   = [0.97, 0.975, 0.985];
    var cValley = [0.70, 0.74,  0.80];
    var cEdgePk = [0.92, 0.935, 0.955];
    var cEdgeVl = [0.74, 0.78,  0.83];

    var totalSteps = 2 * pleatCount;
    for (var k = 0; k < totalSteps; k++) {
      var z0 = -d / 2 + k * hp;
      var z1 = z0 + hp;
      var isEven0 = (k % 2 === 0);
      var yt0 = isEven0 ? (-h / 2 + dySheet) : ( h / 2);
      var yb0 = isEven0 ? (-h / 2)           : ( h / 2 - dySheet);
      var yt1 = isEven0 ? ( h / 2)           : (-h / 2 + dySheet);
      var yb1 = isEven0 ? ( h / 2 - dySheet) : (-h / 2);

      var v0 = (k * segLen) / 6.0;
      var v1 = ((k + 1) * segLen) / 6.0;
      var ct0 = isEven0 ? cValley : cPeak;
      var ct1 = isEven0 ? cPeak   : cValley;
      var cb0 = isEven0 ? cPeak   : cValley;
      var cb1 = isEven0 ? cValley : cPeak;
      var ce0 = isEven0 ? cEdgeVl : cEdgePk;
      var ce1 = isEven0 ? cEdgePk : cEdgeVl;

      // Top face (+Y outward normal)
      pushTri([x0, yt0, z0, u0, v0, ct0[0], ct0[1], ct0[2]],
              [x0, yt1, z1, u0, v1, ct1[0], ct1[1], ct1[2]],
              [x1, yt1, z1, u1, v1, ct1[0], ct1[1], ct1[2]]);
      pushTri([x0, yt0, z0, u0, v0, ct0[0], ct0[1], ct0[2]],
              [x1, yt1, z1, u1, v1, ct1[0], ct1[1], ct1[2]],
              [x1, yt0, z0, u1, v0, ct0[0], ct0[1], ct0[2]]);

      // Bottom face (-Y outward normal)
      pushTri([x0, yb0, z0, u0, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb1, z1, u1, v1, cb1[0], cb1[1], cb1[2]],
              [x0, yb1, z1, u0, v1, cb1[0], cb1[1], cb1[2]]);
      pushTri([x0, yb0, z0, u0, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb0, z0, u1, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb1, z1, u1, v1, cb1[0], cb1[1], cb1[2]]);

      // Left cut-edge V-ribbon (-X outward normal — frameless exposed accordion edge!)
      pushTri([x0, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb0, z0, 0.08, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]]);
      pushTri([x0, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]],
              [x0, yt1, z1, 0, v1, ce1[0], ce1[1], ce1[2]]);

      // Right cut-edge V-ribbon (+X outward normal — frameless exposed accordion edge!)
      pushTri([x1, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x1, yt1, z1, 0, v1, ce1[0], ce1[1], ce1[2]],
              [x1, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]]);
      pushTri([x1, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x1, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]],
              [x1, yb0, z0, 0.08, v0, ce0[0], ce0[1], ce0[2]]);

      // Back end-cap (-Z) at k=0 and Front end-cap (+Z) at k=totalSteps-1
      if (k === 0) {
        pushTri([x0, yt0, z0, u0, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yt0, z0, u1, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yb0, z0, u1, 0.1, ce0[0], ce0[1], ce0[2]]);
        pushTri([x0, yt0, z0, u0, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yb0, z0, u1, 0.1, ce0[0], ce0[1], ce0[2]],
                [x0, yb0, z0, u0, 0.1, ce0[0], ce0[1], ce0[2]]);
      }
      if (k === totalSteps - 1) {
        pushTri([x0, yt1, z1, u0, 0, ce1[0], ce1[1], ce1[2]],
                [x1, yb1, z1, u1, 0.1, ce1[0], ce1[1], ce1[2]],
                [x1, yt1, z1, u1, 0, ce1[0], ce1[1], ce1[2]]);
        pushTri([x0, yt1, z1, u0, 0, ce1[0], ce1[1], ce1[2]],
                [x0, yb1, z1, u0, 0.1, ce1[0], ce1[1], ce1[2]],
                [x1, yb1, z1, u1, 0.1, ce1[0], ce1[1], ce1[2]]);
      }
    }

    var pleatGeo = new THREE.BufferGeometry();
    pleatGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pleatGeo.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs, 2));
    pleatGeo.setAttribute('color',    new THREE.Float32BufferAttribute(col, 3));
    pleatGeo.computeVertexNormals();

    var tintHex = (item.color && item.color.toLowerCase() !== '#eef2f6' && item.color.toLowerCase() !== '#f2f4f7')
      ? item.color : '#ffffff';
    var pleatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tintHex),
      map: getHepaFiberTexture(),
      bumpMap: getHepaFiberBumpTexture(),
      bumpScale: 0.025,
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.0,
      transparent: isTrans,
      opacity: op,
      clippingPlanes: clippingPlanes || []
    });

    var pleatMesh = new THREE.Mesh(pleatGeo, pleatMat);
    pleatMesh.castShadow = !isTrans;
    pleatMesh.receiveShadow = true;
    pleatMesh.userData.pleatCount = pleatCount;
    group.add(pleatMesh);

    // Orthogonal hot-melt glue separator bead lines (top & bottom faces, merged into 1 draw call)
    var beadCount = Math.max(2, Math.min(12, Math.round(w / 4.2)));
    var beadW = Math.min(0.16, Math.max(0.10, w * 0.0044)); // ~1.3 mm at w=30 cm
    var beadH = Math.min(0.065, h * 0.06);
    var beadLen = Math.max(0.4, d - 0.12);
    var bPos = [];
    var bNrm = [];
    function pushBox(cx, cy, cz, sx, sy, sz) {
      var hx = sx / 2, hy = sy / 2, hz = sz / 2;
      var xA = cx - hx, xB = cx + hx, yA = cy - hy, yB = cy + hy, zA = cz - hz, zB = cz + hz;
      var faces = [
        // +Y
        [[xA,yB,zA],[xA,yB,zB],[xB,yB,zB],[xB,yB,zA],[0,1,0]],
        // -Y
        [[xA,yA,zA],[xB,yA,zA],[xB,yA,zB],[xA,yA,zB],[0,-1,0]],
        // -X
        [[xA,yB,zA],[xA,yA,zA],[xA,yA,zB],[xA,yB,zB],[-1,0,0]],
        // +X
        [[xB,yB,zA],[xB,yB,zB],[xB,yA,zB],[xB,yA,zA],[1,0,0]],
        // +Z
        [[xA,yB,zB],[xA,yA,zB],[xB,yA,zB],[xB,yB,zB],[0,0,1]],
        // -Z
        [[xA,yB,zA],[xB,yB,zA],[xB,yA,zA],[xA,yA,zA],[0,0,-1]]
      ];
      faces.forEach(function (fc) {
        var v0 = fc[0], v1 = fc[1], v2 = fc[2], v3 = fc[3], n = fc[4];
        bPos.push(v0[0],v0[1],v0[2], v1[0],v1[1],v1[2], v2[0],v2[1],v2[2],
                  v0[0],v0[1],v0[2], v2[0],v2[1],v2[2], v3[0],v3[1],v3[2]);
        for (var ni = 0; ni < 6; ni++) bNrm.push(n[0], n[1], n[2]);
      });
    }
    var beadStep = w / beadCount;
    for (var bi = 0; bi < beadCount; bi++) {
      var bx = -w / 2 + (bi + 0.5) * beadStep;
      pushBox(bx,  h / 2 - beadH * 0.18, 0, beadW, beadH, beadLen); // top bead line
      pushBox(bx, -h / 2 + beadH * 0.18, 0, beadW, beadH, beadLen); // bottom bead line
    }
    var beadGeo = new THREE.BufferGeometry();
    beadGeo.setAttribute('position', new THREE.Float32BufferAttribute(bPos, 3));
    beadGeo.setAttribute('normal',   new THREE.Float32BufferAttribute(bNrm, 3));
    var beadMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#dce2ea'),
      roughness: 0.45,
      metalness: 0.02,
      transparent: true,
      opacity: isTrans ? op * 0.85 : 0.88,
      clippingPlanes: clippingPlanes || []
    });
    var beadMesh = new THREE.Mesh(beadGeo, beadMat);
    beadMesh.userData.beadCount = beadCount;
    group.add(beadMesh);
  }

  function buildHepaPaper16mm(item, group, clippingPlanes) {
    // DIY pleated HEPA filter paper (default real-world 300 × 1100 × 16 mm, NO hot-melt glue beads, pure accordion V-pleats)
    var w = Math.max(1.0, Number(item.sx) || 30);
    var h = Math.max(0.3, Number(item.sy) || 1.6);
    var d = Math.max(1.0, Number(item.sz) || 110);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    // Preserve real ~9.0 mm peak-to-peak pitch dynamically so cutting/resizing never stretches pleats
    var pleatCount = Math.max(4, Math.min(180, Math.round(d / 0.90)));
    var hp = d / (2 * pleatCount); // half-pleat step along Z (~0.45 cm at d=110)
    var dySheet = Math.min(h * 0.24, Math.max(0.08, h * 0.13)); // ~0.64 mm true perpendicular paper wall at h=1.6 cm
    var segLen = Math.sqrt(hp * hp + (h - dySheet) * (h - dySheet));

    var pos = [];
    var uvs = [];
    var col = [];

    function pushVert(x, y, z, u, v, r, g, b) {
      pos.push(x, y, z);
      uvs.push(u, v);
      col.push(r, g, b);
    }

    function pushTri(a, b, c) {
      pushVert(a[0], a[1], a[2], a[3], a[4], a[5], a[6], a[7]);
      pushVert(b[0], b[1], b[2], b[3], b[4], b[5], b[6], b[7]);
      pushVert(c[0], c[1], c[2], c[3], c[4], c[5], c[6], c[7]);
    }

    var x0 = -w / 2, x1 = w / 2;
    var u0 = x0 / 7.5, u1 = x1 / 7.5;

    // Deep 16 mm V-valley Ambient Occlusion keeps horizontal accordion stripes crisp on the light-theme canvas
    var cPeak   = [1.0,  1.0,   1.0];
    var cValley = [0.75, 0.785, 0.835];
    var cEdgePk = [0.95, 0.96,  0.975];
    var cEdgeVl = [0.78, 0.81,  0.86];

    var totalSteps = 2 * pleatCount;
    for (var k = 0; k < totalSteps; k++) {
      var z0 = -d / 2 + k * hp;
      var z1 = z0 + hp;
      var isEven0 = (k % 2 === 0);
      var yt0 = isEven0 ? (-h / 2 + dySheet) : ( h / 2);
      var yb0 = isEven0 ? (-h / 2)           : ( h / 2 - dySheet);
      var yt1 = isEven0 ? ( h / 2)           : (-h / 2 + dySheet);
      var yb1 = isEven0 ? ( h / 2 - dySheet) : (-h / 2);

      var v0 = (k * segLen) / 7.5;
      var v1 = ((k + 1) * segLen) / 7.5;
      var ct0 = isEven0 ? cValley : cPeak;
      var ct1 = isEven0 ? cPeak   : cValley;
      var cb0 = isEven0 ? cPeak   : cValley;
      var cb1 = isEven0 ? cValley : cPeak;
      var ce0 = isEven0 ? cEdgeVl : cEdgePk;
      var ce1 = isEven0 ? cEdgePk : cEdgeVl;

      // Top face (+Y outward normal)
      pushTri([x0, yt0, z0, u0, v0, ct0[0], ct0[1], ct0[2]],
              [x0, yt1, z1, u0, v1, ct1[0], ct1[1], ct1[2]],
              [x1, yt1, z1, u1, v1, ct1[0], ct1[1], ct1[2]]);
      pushTri([x0, yt0, z0, u0, v0, ct0[0], ct0[1], ct0[2]],
              [x1, yt1, z1, u1, v1, ct1[0], ct1[1], ct1[2]],
              [x1, yt0, z0, u1, v0, ct0[0], ct0[1], ct0[2]]);

      // Bottom face (-Y outward normal)
      pushTri([x0, yb0, z0, u0, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb1, z1, u1, v1, cb1[0], cb1[1], cb1[2]],
              [x0, yb1, z1, u0, v1, cb1[0], cb1[1], cb1[2]]);
      pushTri([x0, yb0, z0, u0, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb0, z0, u1, v0, cb0[0], cb0[1], cb0[2]],
              [x1, yb1, z1, u1, v1, cb1[0], cb1[1], cb1[2]]);

      // Left cut-edge V-ribbon (-X outward normal — frameless exposed accordion edge)
      pushTri([x0, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb0, z0, 0.08, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]]);
      pushTri([x0, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x0, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]],
              [x0, yt1, z1, 0, v1, ce1[0], ce1[1], ce1[2]]);

      // Right cut-edge V-ribbon (+X outward normal — frameless exposed accordion edge)
      pushTri([x1, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x1, yt1, z1, 0, v1, ce1[0], ce1[1], ce1[2]],
              [x1, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]]);
      pushTri([x1, yt0, z0, 0, v0, ce0[0], ce0[1], ce0[2]],
              [x1, yb1, z1, 0.08, v1, ce1[0], ce1[1], ce1[2]],
              [x1, yb0, z0, 0.08, v0, ce0[0], ce0[1], ce0[2]]);

      // Back end-cap (-Z) at k=0 and Front end-cap (+Z) at k=totalSteps-1
      if (k === 0) {
        pushTri([x0, yt0, z0, u0, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yt0, z0, u1, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yb0, z0, u1, 0.1, ce0[0], ce0[1], ce0[2]]);
        pushTri([x0, yt0, z0, u0, 0, ce0[0], ce0[1], ce0[2]],
                [x1, yb0, z0, u1, 0.1, ce0[0], ce0[1], ce0[2]],
                [x0, yb0, z0, u0, 0.1, ce0[0], ce0[1], ce0[2]]);
      }
      if (k === totalSteps - 1) {
        pushTri([x0, yt1, z1, u0, 0, ce1[0], ce1[1], ce1[2]],
                [x1, yb1, z1, u1, 0.1, ce1[0], ce1[1], ce1[2]],
                [x1, yt1, z1, u1, 0, ce1[0], ce1[1], ce1[2]]);
        pushTri([x0, yt1, z1, u0, 0, ce1[0], ce1[1], ce1[2]],
                [x0, yb1, z1, u0, 0.1, ce1[0], ce1[1], ce1[2]],
                [x1, yb1, z1, u1, 0.1, ce1[0], ce1[1], ce1[2]]);
      }
    }

    var pleatGeo = new THREE.BufferGeometry();
    pleatGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pleatGeo.setAttribute('uv',       new THREE.Float32BufferAttribute(uvs, 2));
    pleatGeo.setAttribute('color',    new THREE.Float32BufferAttribute(col, 3));
    pleatGeo.computeVertexNormals();

    var tintHex = (item.color && item.color.toLowerCase() !== '#f7f8fa' && item.color.toLowerCase() !== '#eef0f4' && item.color.toLowerCase() !== '#f2f4f7')
      ? item.color : '#ffffff';
    var pleatMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(tintHex),
      map: getHepaFiberTexture(),
      bumpMap: getHepaFiberBumpTexture(),
      bumpScale: 0.022,
      vertexColors: true,
      roughness: 0.90,
      metalness: 0.0,
      transparent: isTrans,
      opacity: op,
      clippingPlanes: clippingPlanes || []
    });

    var pleatMesh = new THREE.Mesh(pleatGeo, pleatMat);
    pleatMesh.castShadow = !isTrans;
    pleatMesh.receiveShadow = true;
    pleatMesh.userData.pleatCount = pleatCount;
    pleatMesh.userData.hasHotMeltBeads = false;
    group.add(pleatMesh);
  }

  var _tecLabelTex = null;
  function getTecLabelTexture() {
    if (_tecLabelTex) return _tecLabelTex;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#F2F4F7'; ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#1e293b'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('TEC1-12706', 128, 114);
    ctx.fillStyle = '#dc2626'; ctx.font = 'bold 20px sans-serif';
    ctx.fillText('12V · MAX 6A', 128, 156);
    _tecLabelTex = makeSharedCanvasTex(cv);
    return _tecLabelTex;
  }

  function buildPeltierKit(item, group, clippingPlanes) {
    var w = Math.max(3, Number(item.sx) || 10);
    var h = Math.max(2, Number(item.sy) || 8);
    var d = Math.max(3, Number(item.sz) || 10);
    var coldBase = boxMesh(w * 0.56, h * 0.54, d * 0.10, '#cbd5e1', { metalness: 0.72, roughness: 0.28 }, clippingPlanes);
    coldBase.position.z = d * 0.20;
    group.add(coldBase);
    for (var cf = 0; cf < 6; cf++) {
      var cfin = boxMesh(w * 0.045, h * 0.52, d * 0.20, '#d8e0e8', { metalness: 0.72, roughness: 0.26 }, clippingPlanes);
      cfin.position.set(-w * 0.23 + (cf / 5) * w * 0.46, 0, d * 0.34);
      group.add(cfin);
    }
    var tecCore = boxMesh(w * 0.44, h * 0.48, d * 0.045, '#1e293b', { roughness: 0.65 }, clippingPlanes);
    tecCore.position.z = d * 0.11;
    group.add(tecCore);
    var tecCold = boxMesh(w * 0.46, h * 0.50, 0.10, '#F2F4F7', { roughness: 0.42 }, clippingPlanes);
    tecCold.position.z = d * 0.14;
    group.add(tecCold);
    var tecHot = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.46, h * 0.50, 0.10),
      makeStandardMat('#ffffff', { map: getTecLabelTexture(), roughness: 0.42 }, clippingPlanes)
    );
    tecHot.position.z = d * 0.08;
    group.add(tecHot);
    var leadR = boxMesh(w * 0.22, 0.22, 0.22, '#e03131', { roughness: 0.5 }, clippingPlanes);
    leadR.position.set(w * 0.30, -h * 0.12, d * 0.11);
    group.add(leadR);
    var leadB = boxMesh(w * 0.22, 0.22, 0.22, '#1b1f24', { roughness: 0.5 }, clippingPlanes);
    leadB.position.set(w * 0.30, -h * 0.22, d * 0.11);
    group.add(leadB);
    var base = boxMesh(w * 0.96, h * 0.92, d * 0.10, '#adb5bd', { metalness: 0.72, roughness: 0.28 }, clippingPlanes);
    base.position.z = -d * 0.01;
    group.add(base);
    var finCount = 11;
    for (var i = 0; i < finCount; i++) {
      var fin = boxMesh(w * 0.036, h * 0.90, d * 0.34, '#ced4da', { metalness: 0.72, roughness: 0.28 }, clippingPlanes);
      fin.position.set(-w * 0.44 + (i / (finCount - 1)) * w * 0.88, 0, -d * 0.23);
      group.add(fin);
    }
    var fanFrame = boxMesh(w * 0.80, h * 0.80, d * 0.16, '#1c1f24', { roughness: 0.56 }, clippingPlanes);
    fanFrame.position.z = -d * 0.44;
    group.add(fanFrame);
    var hub = cylMesh(h * 0.16, h * 0.16, d * 0.18, 16, '#2b303a', { roughness: 0.45 }, clippingPlanes);
    hub.rotation.x = Math.PI / 2;
    hub.position.z = -d * 0.44;
    group.add(hub);
  }

  var _hcMeshTex = null;
  function getHcTransducerTex() {
    if (_hcMeshTex) return _hcMeshTex;
    var S = 192;
    var cv = document.createElement('canvas'); cv.width = S; cv.height = S;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#aeb8c4'; ctx.fillRect(0, 0, S, S);
    for (var y = 8; y < S; y += 11) {
      for (var x = 8; x < S; x += 11) {
        ctx.beginPath(); ctx.arc(x, y, 3.0, 0, Math.PI * 2);
        ctx.fillStyle = '#1e242c'; ctx.fill();
      }
    }
    ctx.beginPath(); ctx.arc(S / 2, S / 2, S * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,24,30,0.45)'; ctx.fill();
    _hcMeshTex = makeSharedCanvasTex(cv);
    return _hcMeshTex;
  }

  function buildHCSR04(item, group, clippingPlanes) {
    var w = Math.max(1.5, Number(item.sx) || 4.5);
    var h = Math.max(0.8, Number(item.sy) || 2.0);
    var d = Math.max(0.6, Number(item.sz) || 1.5);
    var W = 4.5, H = 2.0, D = 1.5;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var pcb = boxMesh(W, H, 0.16, '#143A82', { roughness: 0.42 }, clippingPlanes);
    pcb.position.z = -0.52;
    root.add(pcb);

    [[-2.05, -0.80], [2.05, -0.80], [-2.05, 0.80], [2.05, 0.80]].forEach(function (hp) {
      var hr = cylMesh(0.14, 0.14, 0.18, 12, '#cbd5e1', { metalness: 0.78, roughness: 0.25 }, clippingPlanes);
      hr.rotation.x = Math.PI / 2;
      hr.position.set(hp[0], hp[1], -0.52);
      root.add(hr);
    });

    var meshMat = makeStandardMat('#ffffff', { map: getHcTransducerTex(), metalness: 0.65, roughness: 0.3 }, clippingPlanes);
    [-1.28, 1.28].forEach(function (ox) {
      var can = cylMesh(0.80, 0.80, 1.18, 24, '#d2d9e0', { metalness: 0.82, roughness: 0.24 }, clippingPlanes);
      can.rotation.x = Math.PI / 2;
      can.position.set(ox, 0, 0.15);
      root.add(can);
      var face = new THREE.Mesh(new THREE.CircleGeometry(0.70, 24), meshMat);
      face.position.set(ox, 0, 0.745);
      root.add(face);
    });

    var xtal = cylMesh(0.20, 0.20, 0.26, 14, '#d8e0e8', { metalness: 0.86, roughness: 0.22 }, clippingPlanes);
    xtal.scale.set(1.0, 1.0, 2.0);
    xtal.rotation.x = Math.PI / 2;
    xtal.position.set(0, 0.48, -0.34);
    root.add(xtal);

    [-1.1, 0, 1.1].forEach(function (ix) {
      var ic = boxMesh(0.55, 0.85, 0.14, '#1a1e24', { roughness: 0.55 }, clippingPlanes);
      ic.position.set(ix, 0, -0.67);
      root.add(ic);
    });

    var hBase = boxMesh(1.05, 0.25, 0.25, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hBase.position.set(0, -0.82, -0.65);
    root.add(hBase);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (px) {
      var pin = boxMesh(0.064, 0.65, 0.064, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(px, -1.10, -0.68);
      root.add(pin);
    });
  }

  var _mq135FrontTex = null;
  var _mq135BackTex  = null;
  var _mq135MeshTex  = null;

  function getMq135FrontTexture() {
    if (_mq135FrontTex) return _mq135FrontTex;
    var CW = 256, CH = 410;
    var W = 2.0, D = 3.2;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#113C8A';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#1D56BA';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(-0.381), toY(-1.4)); ctx.lineTo(toX(-0.381), toY(-0.98));
    ctx.moveTo(toX(-0.127), toY(-1.4)); ctx.lineTo(toX(-0.127), toY(-0.98));
    ctx.moveTo(toX( 0.127), toY(-1.4)); ctx.lineTo(toX( 0.127), toY(-0.98));
    ctx.moveTo(toX( 0.381), toY(-1.4)); ctx.lineTo(toX( 0.381), toY(-0.98));
    ctx.moveTo(toX( 0.381), toY(-1.12)); ctx.lineTo(toX(0.62), toY(-0.88));
    ctx.stroke();

    // 4 silver mounting rings
    [[-0.76, -1.35], [0.76, -1.35], [-0.76, 1.35], [0.76, 1.35]].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.18), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
    });

    // Top 4 solder pads & front labels (AO · DO · GND · VCC)
    var pads = [
      { x: -0.381, t: 'AO'  },
      { x: -0.127, t: 'DO'  },
      { x:  0.127, t: 'GND' },
      { x:  0.381, t: 'VCC' }
    ];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    pads.forEach(function (p) {
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(-1.38), toS(0.08), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(p.x), toY(-1.38), toS(0.032), 0, Math.PI * 2);
      ctx.fillStyle = '#0d2552';
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = (p.t.length > 2 ? 'bold 12px' : 'bold 13px') + ' "Segoe UI", Arial, sans-serif';
      ctx.fillText(p.t, toX(p.x), toY(-1.08));
    });

    // Flying-Fish silkscreen
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Flying-Fish', toX(-0.04), toY(-0.78));

    // 2 rear trimmer solder pads
    [-0.84, -0.62].forEach(function (pz) {
      ctx.beginPath();
      ctx.arc(toX(0.68), toY(pz), toS(0.06), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
    });

    _mq135FrontTex = makeSharedCanvasTex(canvas);
    return _mq135FrontTex;
  }

  function getMq135BackTexture() {
    if (_mq135BackTex) return _mq135BackTex;
    var CW = 256, CH = 410;
    var W = 2.0, D = 3.2;
    // Looking at underside (-Y): +X (VCC) is LEFT, -X (AO) is RIGHT
    var toX = function (x) { return (1 - (x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#10377F';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#1D56BA';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(0.381), toY(-1.35)); ctx.lineTo(toX(0.381), toY(-0.3));
    ctx.moveTo(toX(0.127), toY(-1.35)); ctx.lineTo(toX(0.127), toY(0.1));
    ctx.moveTo(toX(-0.127), toY(-1.35)); ctx.lineTo(toX(-0.127), toY(-0.4));
    ctx.moveTo(toX(-0.381), toY(-1.35)); ctx.lineTo(toX(-0.381), toY(-0.4));
    ctx.stroke();

    // Rear pin labels: left→right on bottom view = VCC, GND, DO, AO
    // (When rotated 90° CW so pins point RIGHT: top→bottom reads VCC → GND → DO → AO)
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    [
      { x:  0.381, t: 'VCC' },
      { x:  0.127, t: 'GND' },
      { x: -0.127, t: 'DO'  },
      { x: -0.381, t: 'AO'  }
    ].forEach(function (p) {
      ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
      ctx.fillText(p.t, toX(p.x), toY(-1.14));
    });

    // Center MH / MQ Sensor silkscreen
    ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MH', toX(0), toY(0.14));
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MQ Sensor', toX(0), toY(1.06));

    ctx.font = 'bold 11px "Segoe UI", Arial, sans-serif';
    ctx.fillText('POWER_LED', toX(0.45), toY(-0.08));
    ctx.fillText('DOUT_LED', toX(-0.45), toY(-0.08));

    // 4 silver mounting rings
    [[-0.76, -1.35], [0.76, -1.35], [-0.76, 1.35], [0.76, 1.35]].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.18), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
    });

    _mq135BackTex = makeSharedCanvasTex(canvas);
    return _mq135BackTex;
  }

  function getMq135MeshTexture() {
    if (_mq135MeshTex) return _mq135MeshTex;
    var S = 256;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#5c6670';
    ctx.fillRect(0, 0, S, S);
    ctx.strokeStyle = '#d5dce3';
    ctx.lineWidth = 2.6;
    var step = 16;
    for (var i = -S; i < S * 2; i += step) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + S, 0); ctx.lineTo(i, S); ctx.stroke();
    }
    ctx.strokeStyle = '#2b323a';
    ctx.lineWidth = 1.4;
    for (var j = -S + step / 2; j < S * 2; j += step) {
      ctx.beginPath(); ctx.moveTo(j, 0); ctx.lineTo(j + S, S); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(j + S, 0); ctx.lineTo(j, S); ctx.stroke();
    }
    var tex = makeSharedCanvasTex(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);
    _mq135MeshTex = tex;
    return _mq135MeshTex;
  }

  function buildMQ135(item, group, clippingPlanes) {
    var w = Math.max(0.4, Number(item.sx) || 2.0);
    var h = Math.max(0.4, Number(item.sy) || 2.36);
    var d = Math.max(0.5, Number(item.sz) || 3.2);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 2.0, H = 2.36, D = 3.2;
    var pcbT = 0.16;
    var yBot = -0.68;         // underside clearance for 3362 trimmer (4.8 mm) + bent pins
    var yTop = yBot + pcbT;   // -0.52 (17 mm mesh head rises to +1.18)

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Cobalt navy PCB (20 × 32 × 1.6 mm) with 4 cut-out Ø 3 mm mounting holes
    var hw = W / 2, hd = D / 2;
    var shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo( hw, -hd);
    shape.lineTo( hw,  hd);
    shape.lineTo(-hw,  hd);
    shape.closePath();
    var holePts = [[-0.76, -1.35], [0.76, -1.35], [-0.76, 1.35], [0.76, 1.35]];
    holePts.forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.15, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 14 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#113C8A', mOpts({ roughness: 0.44, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Top UV silkscreen cap (+Y)
    var topGeo = new THREE.ShapeGeometry(shape, 14);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + hw) / W, (tPos.getY(ti) + hd) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getMq135FrontTexture(), roughness: 0.38, metalness: 0.06
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    root.add(topCap);

    // Bottom UV silkscreen cap (-Y, flipped winding)
    var botGeo = new THREE.ShapeGeometry(shape, 14);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, 1 - (bPos.getX(bi) + hw) / W, (bPos.getY(bi) + hd) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getMq135BackTexture(), roughness: 0.44, metalness: 0.06
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    var ringMat  = makeStandardMat('#c8d0d8', mOpts({ metalness: 0.80, roughness: 0.26, side: THREE.DoubleSide }), clippingPlanes);
    holePts.forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.152, pcbT + 0.008, 14, 1, true), ringMat);
      r.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(r);
    });

    // 2. Front (+Y) cylindrical gas sensor head (Ø 19.5 mm × ~17 mm)
    var headZ = 0.48;
    var bakelite = cylMesh(0.96, 0.96, 0.30, 24, '#24272c', mOpts({ roughness: 0.65 }), clippingPlanes);
    bakelite.position.set(0, yTop + 0.15, headZ);
    root.add(bakelite);

    var flange = cylMesh(0.985, 0.985, 0.16, 24, '#d8e0e8', mOpts({ metalness: 0.85, roughness: 0.22 }), clippingPlanes);
    flange.position.set(0, yTop + 0.38, headZ);
    root.add(flange);

    var meshMat = makeStandardMat('#ffffff', mOpts({ map: getMq135MeshTexture(), metalness: 0.72, roughness: 0.32 }), clippingPlanes);
    var meshCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 1.00, 24), meshMat);
    meshCyl.position.set(0, yTop + 0.96, headZ);
    meshCyl.castShadow = !isTrans;
    root.add(meshCyl);

    var domeGeo = new THREE.SphereGeometry(0.82, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    var dome = new THREE.Mesh(domeGeo, meshMat);
    dome.scale.set(1, 0.28, 1);
    dome.position.set(0, yTop + 1.46, headZ);
    root.add(dome);

    var rimTop = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.045, 8, 24), metalMat);
    rimTop.rotation.x = Math.PI / 2;
    rimTop.position.set(0, yTop + 1.46, headZ);
    root.add(rimTop);

    // 3. Rear (-Y) physically mirror-matched components
    // Blue 3362 square trimmer (7 × 4.8 × 7 mm) on VCC/GND side (+X)
    var vrBody = boxMesh(0.70, 0.48, 0.70, '#1875D1', mOpts({ roughness: 0.42 }), clippingPlanes);
    vrBody.position.set(0.44, yBot - 0.24, -0.58);
    root.add(vrBody);
    var vrRotor = cylMesh(0.21, 0.21, 0.06, 16, '#f1f5f9', mOpts({ roughness: 0.45 }), clippingPlanes);
    vrRotor.position.set(0.44, yBot - 0.50, -0.58);
    root.add(vrRotor);
    var vrS1 = boxMesh(0.26, 0.04, 0.05, '#6c757d', mOpts({ roughness: 0.6 }), clippingPlanes);
    vrS1.position.set(0.44, yBot - 0.53, -0.58);
    root.add(vrS1);
    var vrS2 = boxMesh(0.05, 0.04, 0.26, '#6c757d', mOpts({ roughness: 0.6 }), clippingPlanes);
    vrS2.position.set(0.44, yBot - 0.53, -0.58);
    root.add(vrS2);

    // 8-pin black SOIC LM393 comparator IC on AO/DO side (-X)
    var lm393 = boxMesh(0.40, 0.14, 0.52, '#1c2026', mOpts({ roughness: 0.5 }), clippingPlanes);
    lm393.position.set(-0.46, yBot - 0.07, -0.56);
    root.add(lm393);
    for (var li = 0; li < 4; li++) {
      var lz = -0.56 - 1.5 * 0.127 + li * 0.127;
      [-0.25, 0.25].forEach(function (ox) {
        var leg = boxMesh(0.11, 0.04, 0.045, '#d8e0e8', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
        leg.position.set(-0.46 + ox, yBot - 0.02, lz);
        root.add(leg);
      });
    }

    // 2 SMD LEDs (POWER_LED red, DOUT_LED green) + tiny SMD resistors/caps
    var pwrLed = boxMesh(0.18, 0.08, 0.11, '#ff4d4f', mOpts({ emissive: '#e03131', emissiveIntensity: 0.45 }), clippingPlanes);
    pwrLed.position.set(0.45, yBot - 0.04, 0.08);
    root.add(pwrLed);
    var doutLed = boxMesh(0.18, 0.08, 0.11, '#40c057', mOpts({ emissive: '#2f9e44', emissiveIntensity: 0.4 }), clippingPlanes);
    doutLed.position.set(-0.45, yBot - 0.04, 0.08);
    root.add(doutLed);
    [[-0.22, -0.10], [0.22, -0.10], [-0.45, 0.28], [0.45, 0.28]].forEach(function (pt) {
      var smd = boxMesh(0.14, 0.06, 0.08, '#2b303a', mOpts({ roughness: 0.55 }), clippingPlanes);
      smd.position.set(pt[0], yBot - 0.03, pt[1]);
      root.add(smd);
    });

    // 6 through-hole MQ sensor solder pins (3×2 circular array on rear around headZ)
    for (var pi = 0; pi < 6; pi++) {
      var ang = (pi / 6) * Math.PI * 2;
      var sPin = cylMesh(0.055, 0.035, 0.14, 8, '#d8e0e8', mOpts({ metalness: 0.85, roughness: 0.24 }), clippingPlanes);
      sPin.position.set(Math.cos(ang) * 0.48, yBot - 0.07, headZ + Math.sin(ang) * 0.48);
      root.add(sPin);
    }

    // Top 4-pin 90° right-angle male header on rear edge (-Z protrusion ~9.5 mm)
    var hdrBase = boxMesh(1.02, 0.25, 0.25, '#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);
    hdrBase.position.set(0, yBot - 0.13, -1.46);
    root.add(hdrBase);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (hx) {
      var vPin = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.18, 0.064), metalMat);
      vPin.position.set(hx, yBot - 0.06, -1.38);
      root.add(vPin);
      var hPin = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.064, 1.06), metalMat);
      hPin.position.set(hx, yBot - 0.13, -2.02);
      root.add(hPin);
    });
  }

  var _sdp810FrontTex  = null;
  var _sdp810BottomTex = null;

  function getSdp810FrontTexture() {
    if (_sdp810FrontTex) return _sdp810FrontTex;
    var CW = 512, CH = 256;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#17191E';
    ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = '#2E333D';
    ctx.lineWidth = 5;
    ctx.strokeRect(8, 8, CW - 16, CH - 16);

    ctx.fillStyle = '#9AA3AE';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 44px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SENSIRION', CW / 2, 58);
    ctx.font = '700 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SDP810 - 125Pa', CW / 2, 118);
    ctx.fillStyle = '#8b949e';
    ctx.font = '600 24px monospace';
    ctx.fillText('PN:1-101597-01', CW / 2, 168);
    ctx.fillText('SN:2604514640',  CW / 2, 206);

    _sdp810FrontTex = makeSharedCanvasTex(canvas);
    return _sdp810FrontTex;
  }

  function getSdp810BottomPcbTexture() {
    if (_sdp810BottomTex) return _sdp810BottomTex;
    var CW = 512, CH = 400;
    var PW = 2.04, PD = 1.64;
    // Matches PlaneGeometry.rotateX(Math.PI/2): +X right (SCL Pin 1), -Z bottom of canvas (rear cutout pins)
    var toX = function (x) { return ((x + PW / 2) / PW) * CW; };
    var toY = function (z) { return ((PD / 2 - z) / PD) * CH; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#185a32';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#257d47';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(toX(-0.30), toY(-0.66)); ctx.lineTo(toX(-0.30), toY(-0.08)); ctx.lineTo(toX(-0.18), toY(0.18));
    ctx.moveTo(toX(-0.10), toY(-0.66)); ctx.lineTo(toX(-0.10), toY(-0.05));
    ctx.moveTo(toX( 0.10), toY(-0.66)); ctx.lineTo(toX( 0.10), toY(-0.05));
    ctx.moveTo(toX( 0.30), toY(-0.66)); ctx.lineTo(toX( 0.30), toY(-0.08)); ctx.lineTo(toX( 0.18), toY(0.18));
    ctx.stroke();

    // 4 pin solder pads (rear edge z = -0.66; Pin 1 = SCL at x = +0.30 is a square silver pad)
    [
      [-0.30, false],
      [-0.10, false],
      [ 0.10, false],
      [ 0.30, true]
    ].forEach(function (pd) {
      var px = toX(pd[0]), py = toY(-0.66);
      ctx.fillStyle = '#d5dce3';
      ctx.strokeStyle = '#8f9aa6';
      ctx.lineWidth = 2.5;
      if (pd[1]) {
        ctx.fillRect(px - 15, py - 15, 30, 30);
        ctx.strokeRect(px - 15, py - 15, 30, 30);
      } else {
        ctx.beginPath(); ctx.arc(px, py, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#343a40'; ctx.fill();
    });

    // White silkscreen: SENSIRION, vertical 1230319, and "1" directly by SCL Pin 1 (+0.30)
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SENSIRION', CW / 2, 108);

    ctx.save();
    ctx.translate(CW * 0.20, CH * 0.56);
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 24px monospace';
    ctx.fillText('1230319', 0, 0);
    ctx.restore();

    ctx.font = '800 32px monospace';
    ctx.fillText('1', toX(0.30), toY(-0.41));

    _sdp810BottomTex = makeSharedCanvasTex(canvas);
    return _sdp810BottomTex;
  }

  var _sdpPortTex = {};
  function getSdpPortTexture(high) {
    var key = high ? 'high' : 'low';
    if (_sdpPortTex[key]) return _sdpPortTex[key];
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = high ? '#b42318' : '#1d4ed8';
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 76px "Segoe UI", Arial, sans-serif';
    ctx.fillText(high ? 'HIGH' : 'LOW', 128, 62);
    ctx.font = '800 110px "Segoe UI", Arial, sans-serif';
    ctx.fillText(high ? '+' : '\u2212', 128, 152);
    ctx.font = '700 66px "Malgun Gothic", "Segoe UI", sans-serif';
    ctx.fillText(high ? '내부' : '대기', 128, 256);
    _sdpPortTex[key] = makeSharedCanvasTex(canvas);
    return _sdpPortTex[key];
  }

  function addSdpPortLabels(root, clippingPlanes) {
    [[-0.72, true], [0.72, false]].forEach(function (p) {
      var mat = makeStandardMat('#ffffff', { map: getSdpPortTexture(p[1]), roughness: 0.6, metalness: 0.02 }, clippingPlanes);
      var label = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.725), mat);
      label.rotation.x = Math.PI;
      label.position.set(p[0], -0.42, -0.906);
      root.add(label);
    });
  }

  function addSdpWireCap(root, yBodyBot, clippingPlanes) {
    var capMat = makeStandardMat('#4aa828', { roughness: 0.5, metalness: 0.02 }, clippingPlanes);
    var plate = new THREE.Mesh(new THREE.BoxGeometry(2.896, 0.35, 1.783), capMat);
    plate.position.set(0, yBodyBot - 0.176, 0);
    plate.castShadow = true;
    root.add(plate);
    [-1, 1].forEach(function (s) {
      var lip = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.488, 1.0), capMat);
      lip.position.set(s * 1.388, yBodyBot + 0.02, 0);
      root.add(lip);
    });
    var housing = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.42, 0.46), makeStandardMat('#ece7da', { roughness: 0.55 }, clippingPlanes));
    housing.position.set(0, yBodyBot - 0.41, -0.275);
    root.add(housing);
    [[-0.30, '#3b82f6'], [-0.10, '#23272e'], [0.10, '#e03131'], [0.30, '#f2c037']].forEach(function (c) {
      var curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(c[0], yBodyBot - 0.60, -0.275),
        new THREE.Vector3(c[0] * 0.75, yBodyBot - 0.68, -0.275),
        new THREE.Vector3(c[0] * 0.25, yBodyBot - 0.80, -0.275),
        new THREE.Vector3(c[0] * 0.18, yBodyBot - 0.88, -0.275)
      ]);
      var core = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.042, 8, false), makeStandardMat(c[1], { roughness: 0.5 }, clippingPlanes));
      root.add(core);
    });
  }

  function buildSDP810(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 2.8);
    var h = Math.max(0.5, Number(item.sy) || 2.4);
    var d = Math.max(0.5, Number(item.sz) || 1.8);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var tubeSpec = item.portSpec === 'sdp81x_v1_1';
    var W = tubeSpec ? 2.9 : 2.8, H = tubeSpec ? 2.705 : 2.4, D = 1.8;
    var scaled = new THREE.Group();
    scaled.scale.set(w / W, h / H, d / D);
    group.add(scaled);
    var root = new THREE.Group();
    root.position.y = tubeSpec ? -0.0925 : 0;
    scaled.add(root);

    var bodyMat = makeStandardMat('#17191E', mOpts({ roughness: 0.42, metalness: 0.08 }), clippingPlanes);
    var rimMat  = makeStandardMat('#2E333D', mOpts({ roughness: 0.36, metalness: 0.12 }), clippingPlanes);
    var frontTexMat = makeStandardMat('#ffffff', mOpts({ map: getSdp810FrontTexture(), roughness: 0.38, metalness: 0.08 }), clippingPlanes);
    var boreMat = makeStandardMat('#07080a', mOpts({ roughness: 0.95, metalness: 0.0 }), clippingPlanes);
    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);

    var yBodyBot = -0.93;
    var yBodyTop =  0.095; // 10.25 mm body height
    var bodyH = yBodyTop - yBodyBot;
    var bodyW = 2.20;

    // 1. Hollow-bottom engineering black housing with REAL 8 mm rear-center cutout (x: -0.40..+0.40)
    var topSlab = new THREE.Mesh(new THREE.BoxGeometry(bodyW, 0.22, D), bodyMat);
    topSlab.position.set(0, yBodyTop - 0.11, 0);
    topSlab.castShadow = !isTrans;
    topSlab.receiveShadow = true;
    root.add(topSlab);

    // Front wall (+Z) with SENSIRION laser-engraved texture
    var fWall = new THREE.Mesh(new THREE.BoxGeometry(bodyW, bodyH, 0.16), [bodyMat, bodyMat, bodyMat, bodyMat, frontTexMat, bodyMat]);
    fWall.position.set(0, (yBodyBot + yBodyTop) / 2, D / 2 - 0.08);
    fWall.castShadow = !isTrans;
    fWall.receiveShadow = true;
    root.add(fWall);

    // Left & right side walls (±X)
    [-bodyW / 2 + 0.08, bodyW / 2 - 0.08].forEach(function (sx) {
      var sWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, bodyH, D), bodyMat);
      sWall.position.set(sx, (yBodyBot + yBodyTop) / 2, 0);
      sWall.castShadow = !isTrans;
      sWall.receiveShadow = true;
      root.add(sWall);
    });

    // Split rear wall (-Z): left 0.70 cm + right 0.70 cm + top lintel -> 0.80 cm (8 mm) open center cutout!
    [-0.75, 0.75].forEach(function (rx) {
      var rSide = new THREE.Mesh(new THREE.BoxGeometry(0.70, bodyH, 0.16), bodyMat);
      rSide.position.set(rx, (yBodyBot + yBodyTop) / 2, -D / 2 + 0.08);
      rSide.castShadow = !isTrans;
      rSide.receiveShadow = true;
      root.add(rSide);
    });
    var rLintel = new THREE.Mesh(new THREE.BoxGeometry(0.80, 0.28, 0.16), bodyMat);
    rLintel.position.set(0, yBodyTop - 0.14, -D / 2 + 0.08);
    root.add(rLintel);

    // 2. Left & right +-shaped semicircular mounting ears (total width 28 mm) + side bosses
    function addTubeSpecEar(sideSign) {
      var eShape = new THREE.Shape();
      eShape.moveTo(0, -0.34);
      eShape.lineTo(0.12 * sideSign, -0.34);
      if (sideSign > 0) {
        eShape.absarc(0.12, 0, 0.25, -Math.PI / 2, Math.PI / 2, false);
      } else {
        eShape.absarc(-0.12, 0, 0.25, Math.PI * 1.5, Math.PI * 0.5, true);
      }
      eShape.lineTo(0, 0.34);
      eShape.closePath();
      var hole = new THREE.Path();
      hole.absarc(0.12 * sideSign, 0, 0.145, 0, Math.PI * 2, true);
      eShape.holes.push(hole);
      var eGeo = new THREE.ExtrudeGeometry(eShape, { depth: D, bevelEnabled: false, curveSegments: 20 });
      eGeo.translate(0, 0, -D / 2);
      var ear = new THREE.Mesh(eGeo, rimMat);
      ear.position.set(sideSign * (bodyW / 2 - 0.02), -0.30, 0);
      ear.castShadow = !isTrans;
      root.add(ear);
    }

    function addMountingEar(sideSign) {
      var eShape = new THREE.Shape();
      eShape.moveTo(0, -0.34);
      eShape.lineTo(0.08 * sideSign, -0.34);
      if (sideSign > 0) {
        eShape.absarc(0.08, 0, 0.30, -Math.PI / 2, Math.PI / 2, false);
      } else {
        eShape.absarc(-0.08, 0, 0.30, Math.PI * 1.5, Math.PI * 0.5, true);
      }
      eShape.lineTo(0, 0.34);
      eShape.closePath();
      var hole = new THREE.Path();
      hole.absarc(0.08 * sideSign, 0, 0.155, 0, Math.PI * 2, true);
      eShape.holes.push(hole);

      var eGeo = new THREE.ExtrudeGeometry(eShape, { depth: 0.36, bevelEnabled: false, curveSegments: 16 });
      eGeo.translate(0, 0, -0.18);
      var ear = new THREE.Mesh(eGeo, rimMat);
      ear.position.set(sideSign * (bodyW / 2 - 0.02), -0.30, 0);
      ear.castShadow = !isTrans;
      root.add(ear);

      // Perpendicular horizontal boss forming the "+" side profile
      var boss = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 16), bodyMat);
      boss.rotation.z = Math.PI / 2;
      boss.position.set(sideSign * (bodyW / 2 + 0.04), -0.30, 0.42);
      root.add(boss);
      var bossRear = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 16), bodyMat);
      bossRear.rotation.z = Math.PI / 2;
      bossRear.position.set(sideSign * (bodyW / 2 + 0.04), -0.30, -0.42);
      root.add(bossRear);
    }
    (tubeSpec ? [addTubeSpecEar] : [addMountingEar]).forEach(function (addEar) {
      addEar(-1);
      addEar(1);
    });

    // 3. Top dual barb hose nozzles (LatheGeometry, 10 mm apart, z = +0.18, hollow Ø 2 mm bore)
    var lathePts = [
      new THREE.Vector2(0.10, 0.00),
      new THREE.Vector2(0.21, 0.00),
      new THREE.Vector2(0.21, 0.18),
      new THREE.Vector2(0.30, 0.18),
      new THREE.Vector2(0.30, 0.31),
      new THREE.Vector2(0.17, 0.31),
      new THREE.Vector2(0.17, 0.46),
      new THREE.Vector2(0.24, 0.46),
      new THREE.Vector2(0.16, 0.88),
      new THREE.Vector2(0.16, 1.10),
      new THREE.Vector2(0.10, 1.10),
      new THREE.Vector2(0.10, 0.72)
    ];
    if (tubeSpec) {
      lathePts = [
        [0.10, 0.00], [0.20, 0.00], [0.20, 0.26], [0.40, 0.26], [0.40, 0.385], [0.20, 0.385],
        [0.20, 0.705], [0.26, 0.705], [0.175, 1.12], [0.175, 1.35], [0.10, 1.35], [0.10, 0.97]
      ].map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    }
    var nozzleX = tubeSpec ? 0.63 : 0.50;
    var nozzleY = tubeSpec ? yBodyTop : yBodyTop - 0.01;
    var nozzleZ = tubeSpec ? 0.45 : 0.18;
    var nozzleGeo = new THREE.LatheGeometry(lathePts, 24);
    [-nozzleX, nozzleX].forEach(function (nx) {
      var noz = new THREE.Mesh(nozzleGeo, bodyMat);
      noz.position.set(nx, nozzleY, nozzleZ);
      noz.castShadow = !isTrans;
      noz.receiveShadow = true;
      root.add(noz);
      var borePlug = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.04, 16), boreMat);
      borePlug.position.set(nx, tubeSpec ? yBodyTop + 1.0 : yBodyTop + 0.74, nozzleZ);
      root.add(borePlug);
    });
    if (tubeSpec) addSdpPortLabels(root, clippingPlanes);

    // 4. Recessed dark green internal PCB facing -Y (SENSIRION, 1230319, 1 = SCL at x = +0.30)
    var pcbGeo = new THREE.PlaneGeometry(2.04, 1.64);
    pcbGeo.rotateX(Math.PI / 2);
    var botPcb = new THREE.Mesh(pcbGeo, makeStandardMat('#ffffff', mOpts({
      map: getSdp810BottomPcbTexture(), roughness: 0.42, metalness: 0.06
    }), clippingPlanes));
    botPcb.position.set(0, -0.76, 0);
    root.add(botPcb);

    // 5. Four silver metal pins (2.0 mm pitch, width 0.5 mm, visible through rear 8 mm cutout)
    // x = -0.30 (SDA) · -0.10 (GND) · +0.10 (VDD) · +0.30 (SCL Pin 1)
    [-0.30, -0.10, 0.10, 0.30].forEach(function (px) {
      var pin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.05), metalMat);
      pin.position.set(px, -0.96, tubeSpec ? -0.275 : -0.66);
      root.add(pin);
    });
    if (item.wireCap) addSdpWireCap(root, yBodyBot, clippingPlanes);

    // 6. Four corner snap-fit fixing legs with outward bottom barb catches
    [[-0.94, -0.64, -1], [0.94, -0.64, 1], [-0.94, 0.64, -1], [0.94, 0.64, 1]].forEach(function (lg) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.18, 0.16), bodyMat);
      leg.position.set(lg[0], yBodyBot - 0.09, lg[1]);
      root.add(leg);
      var hook = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.14), bodyMat);
      hook.position.set(lg[0] + lg[2] * 0.06, yBodyBot - 0.15, lg[1]);
      root.add(hook);
    });
  }

  function buildDHT11(item, group, clippingPlanes) {
    var w = Math.max(1.0, Number(item.sx) || 3.2);
    var h = Math.max(0.6, Number(item.sy) || 1.4);
    var d = Math.max(0.4, Number(item.sz) || 0.8);
    var W = 3.2, H = 1.4, D = 0.8;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var pcb = boxMesh(W, H, 0.16, '#143A82', { roughness: 0.42 }, clippingPlanes);
    pcb.position.z = -0.26;
    root.add(pcb);
    var ring = cylMesh(0.16, 0.16, 0.18, 14, '#cbd5e1', { metalness: 0.75, roughness: 0.28 }, clippingPlanes);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.58, 0, -0.26);
    root.add(ring);
    var cage = boxMesh(1.55, 1.20, 0.55, '#2FA4E7', { roughness: 0.38 }, clippingPlanes);
    cage.position.set(-0.68, 0, 0.10);
    root.add(cage);
    for (var r = 0; r < 4; r++) {
      for (var c = 0; c < 4; c++) {
        var slot = boxMesh(0.24, 0.18, 0.04, '#0d4f7a', { roughness: 0.85 }, clippingPlanes);
        slot.position.set(-1.14 + c * 0.31, 0.34 - r * 0.23, 0.37);
        root.add(slot);
      }
    }
    var res = boxMesh(0.26, 0.14, 0.08, '#181c22', { roughness: 0.55 }, clippingPlanes);
    res.position.set(0.95, 0.34, -0.14);
    root.add(res);
    var led = boxMesh(0.22, 0.14, 0.08, '#ef4444', { emissive: '#991b1b', emissiveIntensity: 0.35, roughness: 0.3 }, clippingPlanes);
    led.position.set(0.95, -0.34, -0.14);
    root.add(led);
    var hBase = boxMesh(0.26, 0.78, 0.24, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hBase.position.set(1.42, 0, -0.06);
    root.add(hBase);
    [-0.254, 0, 0.254].forEach(function (py) {
      var pin = boxMesh(0.72, 0.064, 0.064, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(1.86, py, -0.06);
      root.add(pin);
    });
  }

  function buildMosfetHW532(item, group, clippingPlanes) {
    var w = Math.max(1.5, Number(item.sx) || 3.4);
    var h = Math.max(0.6, Number(item.sy) || 1.2);
    var d = Math.max(0.8, Number(item.sz) || 1.7);
    var W = 3.4, H = 1.2, D = 1.7;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var yBot = -H / 2, yTop = yBot + 0.16;
    var pcb = boxMesh(W, 0.16, D, '#143A82', { roughness: 0.42 }, clippingPlanes);
    pcb.position.y = yBot + 0.08;
    root.add(pcb);

    [-0.30, 0.48].forEach(function (mx) {
      var tab = boxMesh(0.54, 0.06, 0.26, '#d8e0e8', { metalness: 0.88, roughness: 0.22 }, clippingPlanes);
      tab.position.set(mx, yTop + 0.03, -0.44);
      root.add(tab);
      var pkg = boxMesh(0.64, 0.24, 0.62, '#181c22', { roughness: 0.48 }, clippingPlanes);
      pkg.position.set(mx, yTop + 0.12, -0.04);
      root.add(pkg);
    });
    var opto = boxMesh(0.42, 0.22, 0.48, '#1a1e24', { roughness: 0.5 }, clippingPlanes);
    opto.position.set(-1.02, yTop + 0.11, -0.10);
    root.add(opto);
    var ledR = boxMesh(0.18, 0.08, 0.12, '#ef4444', { emissive: '#991b1b', emissiveIntensity: 0.4 }, clippingPlanes);
    ledR.position.set(-1.12, yTop + 0.04, 0.42);
    root.add(ledR);
    var ledG = boxMesh(0.18, 0.08, 0.12, '#22c55e', { emissive: '#15803d', emissiveIntensity: 0.4 }, clippingPlanes);
    ledG.position.set(-0.82, yTop + 0.04, 0.42);
    root.add(ledG);
    var hb = boxMesh(0.24, 0.24, 0.52, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hb.position.set(-1.54, yTop + 0.12, 0);
    root.add(hb);
    [-0.127, 0.127].forEach(function (pz) {
      var pin = boxMesh(0.56, 0.064, 0.064, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(-1.82, yTop + 0.14, pz);
      root.add(pin);
    });
    [-0.42, 0.42].forEach(function (tz) {
      var term = boxMesh(0.76, 0.94, 0.78, '#1F82D6', { roughness: 0.42 }, clippingPlanes);
      term.position.set(1.32, yTop + 0.47, tz);
      root.add(term);
      [-0.18, 0.18].forEach(function (sz) {
        var scr = cylMesh(0.13, 0.13, 0.05, 14, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
        scr.position.set(1.32, yTop + 0.95, tz + sz);
        root.add(scr);
      });
    });
  }

  function buildSHT31(item, group, clippingPlanes) {
    var w = Math.max(0.8, Number(item.sx) || 1.8);
    var h = Math.max(0.6, Number(item.sy) || 1.3);
    var d = Math.max(0.2, Number(item.sz) || 0.4);
    var W = 1.8, H = 1.3, D = 0.4;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var pcb = boxMesh(W, H, 0.16, '#5B2C82', { roughness: 0.44 }, clippingPlanes);
    pcb.position.z = -0.10;
    root.add(pcb);
    [-0.64, 0.64].forEach(function (hx) {
      var hr = cylMesh(0.14, 0.14, 0.18, 12, '#D4AF37', { metalness: 0.78, roughness: 0.26 }, clippingPlanes);
      hr.rotation.x = Math.PI / 2;
      hr.position.set(hx, 0.42, -0.10);
      root.add(hr);
    });
    var chip = boxMesh(0.28, 0.28, 0.10, '#1a1e24', { roughness: 0.45 }, clippingPlanes);
    chip.position.set(0, 0.04, 0.03);
    root.add(chip);
    var mem = boxMesh(0.16, 0.16, 0.03, '#f1f5f9', { roughness: 0.85 }, clippingPlanes);
    mem.position.set(0, 0.04, 0.09);
    root.add(mem);
    var hb = boxMesh(1.04, 0.22, 0.20, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hb.position.set(0, -0.52, -0.02);
    root.add(hb);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (px) {
      var pin = boxMesh(0.06, 0.42, 0.06, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(px, -0.78, -0.02);
      root.add(pin);
    });
  }

  function buildNTC10K(item, group, clippingPlanes) {
    var w = Math.max(1.2, Number(item.sx) || 3.2);
    var h = Math.max(0.4, Number(item.sy) || 0.8);
    var d = Math.max(0.6, Number(item.sz) || 1.4);
    var W = 3.2, H = 0.8, D = 1.4;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var yBot = -H / 2, yTop = yBot + 0.16;
    var pcb = boxMesh(2.65, 0.16, D, '#113C8A', { roughness: 0.42 }, clippingPlanes);
    pcb.position.set(0.18, yBot + 0.08, 0);
    root.add(pcb);
    [-0.14, 0.14].forEach(function (lz) {
      var ld = boxMesh(0.36, 0.05, 0.05, '#cbd5e1', { metalness: 0.86, roughness: 0.2 }, clippingPlanes);
      ld.position.set(-1.30, yTop - 0.02, lz);
      root.add(ld);
    });
    var bead = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), makeStandardMat('#1e3a5f', { roughness: 0.24, metalness: 0.1 }, clippingPlanes));
    bead.scale.set(1.25, 0.9, 0.95);
    bead.position.set(-1.54, yTop, 0);
    root.add(bead);
    var pot = boxMesh(0.68, 0.46, 0.68, '#1875D1', { roughness: 0.42 }, clippingPlanes);
    pot.position.set(-0.20, yTop + 0.23, 0);
    root.add(pot);
    var dial = cylMesh(0.20, 0.20, 0.05, 14, '#e9ecef', { roughness: 0.5 }, clippingPlanes);
    dial.position.set(-0.20, yTop + 0.47, 0);
    root.add(dial);
    var ic = boxMesh(0.42, 0.14, 0.56, '#1a1e24', { roughness: 0.5 }, clippingPlanes);
    ic.position.set(0.66, yTop + 0.07, -0.10);
    root.add(ic);
    var hb = boxMesh(0.24, 0.24, 1.02, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hb.position.set(1.38, yTop + 0.12, 0);
    root.add(hb);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (pz) {
      var pin = boxMesh(0.58, 0.064, 0.064, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(1.74, yTop + 0.14, pz);
      root.add(pin);
    });
  }

  var _rc522TopTex = null;
  function getRc522TopTexture() {
    if (_rc522TopTex) return _rc522TopTex;
    var CW = 512, CH = 342;
    var cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#103B7C'; ctx.fillRect(0, 0, CW, CH);
    ctx.strokeStyle = '#60a5fa'; ctx.lineWidth = 5;
    for (var i = 0; i < 4; i++) {
      var pad = 42 + i * 16;
      ctx.strokeRect(pad, pad, 232 - i * 32, CH - pad * 2);
    }
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('RFID-RC522', 158, 152);
    ctx.fillStyle = '#fef08a'; ctx.fillRect(108, 174, 100, 26);
    ctx.fillStyle = '#7f1d1d'; ctx.font = 'bold 14px sans-serif';
    ctx.fillText('3.3V ONLY', 158, 192);
    _rc522TopTex = makeSharedCanvasTex(cv);
    return _rc522TopTex;
  }

  function buildRC522(item, group, clippingPlanes) {
    var w = Math.max(2, Number(item.sx) || 6.0);
    var h = Math.max(1.5, Number(item.sy) || 4.0);
    var d = Math.max(0.25, Number(item.sz) || 0.5);
    var W = 6.0, H = 4.0, D = 0.5;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var pcb = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, 0.16),
      [
        makeStandardMat('#0c2a61', { roughness: 0.45 }, clippingPlanes),
        makeStandardMat('#0c2a61', { roughness: 0.45 }, clippingPlanes),
        makeStandardMat('#0c2a61', { roughness: 0.45 }, clippingPlanes),
        makeStandardMat('#0c2a61', { roughness: 0.45 }, clippingPlanes),
        makeStandardMat('#ffffff', { map: getRc522TopTexture(), roughness: 0.36 }, clippingPlanes),
        makeStandardMat('#0b2252', { roughness: 0.5 }, clippingPlanes)
      ]
    );
    pcb.position.z = -0.10;
    root.add(pcb);
    var ic = boxMesh(0.75, 0.75, 0.10, '#181c22', { roughness: 0.48 }, clippingPlanes);
    ic.position.set(1.60, 0.10, 0.03);
    root.add(ic);
    var xtal = boxMesh(0.95, 0.38, 0.18, '#d8e0e8', { metalness: 0.86, roughness: 0.22 }, clippingPlanes);
    xtal.position.set(1.60, 1.05, 0.07);
    root.add(xtal);
    var led = boxMesh(0.24, 0.14, 0.08, '#ef4444', { emissive: '#991b1b', emissiveIntensity: 0.45 }, clippingPlanes);
    led.position.set(2.35, -0.75, 0.02);
    root.add(led);
    var hb = boxMesh(2.05, 0.24, 0.24, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hb.position.set(0, -1.78, 0.10);
    root.add(hb);
    for (var i = 0; i < 8; i++) {
      var pin = boxMesh(0.064, 0.064, 0.52, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(-0.889 + i * 0.254, -1.78, 0.28);
      root.add(pin);
    }
  }

  function buildReedSwitch(item, group, clippingPlanes) {
    var w = Math.max(1.2, Number(item.sx) || 3.2);
    var h = Math.max(0.4, Number(item.sy) || 0.8);
    var d = Math.max(0.6, Number(item.sz) || 1.4);
    var W = 3.2, H = 0.8, D = 1.4;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var yBot = -H / 2, yTop = yBot + 0.16;
    var pcb = boxMesh(2.45, 0.16, D, '#113C8A', { roughness: 0.42 }, clippingPlanes);
    pcb.position.set(0.28, yBot + 0.08, 0);
    root.add(pcb);
    var tube = cylMesh(0.16, 0.16, 1.15, 16, '#bae6fd', { transparent: true, opacity: 0.52, roughness: 0.12, metalness: 0.1 }, clippingPlanes);
    tube.rotation.z = Math.PI / 2;
    tube.position.set(-1.35, yTop + 0.14, 0);
    root.add(tube);
    var blade = boxMesh(1.38, 0.03, 0.07, '#e2e8f0', { metalness: 0.9, roughness: 0.18 }, clippingPlanes);
    blade.position.set(-1.30, yTop + 0.14, 0);
    root.add(blade);
    var pot = boxMesh(0.68, 0.46, 0.68, '#1875D1', { roughness: 0.42 }, clippingPlanes);
    pot.position.set(-0.12, yTop + 0.23, 0);
    root.add(pot);
    var ic = boxMesh(0.42, 0.14, 0.56, '#1a1e24', { roughness: 0.5 }, clippingPlanes);
    ic.position.set(0.70, yTop + 0.07, -0.08);
    root.add(ic);
    var hb = boxMesh(0.24, 0.24, 0.78, '#1b1f24', { roughness: 0.55 }, clippingPlanes);
    hb.position.set(1.38, yTop + 0.12, 0);
    root.add(hb);
    [-0.254, 0, 0.254].forEach(function (pz) {
      var pin = boxMesh(0.58, 0.064, 0.064, '#d8e0e8', { metalness: 0.88, roughness: 0.2 }, clippingPlanes);
      pin.position.set(1.74, yTop + 0.14, pz);
      root.add(pin);
    });
  }

  function buildHumidifier(item, group, clippingPlanes) {
    var w = Math.max(2, Number(item.sx) || 6.2);
    var h = Math.max(0.6, Number(item.sy) || 1.2);
    var d = Math.max(1.5, Number(item.sz) || 2.4);

    if (h >= 4) {
      var box = boxMesh(w, h, d, '#e0f2fe', { transparent: true, opacity: 0.32, roughness: 0.2 }, clippingPlanes);
      group.add(box);
      addEdges(group, box.geometry, '#0284c7', 0.45, 25, clippingPlanes);
    }

    var mGroup = new THREE.Group();
    if (h >= 4) mGroup.position.y = h * 0.44;
    group.add(mGroup);

    var pcb = boxMesh(3.5, 0.16, 2.0, '#1A7F4B', { roughness: 0.44 }, clippingPlanes);
    pcb.position.set(-1.3, 0, 0);
    mGroup.add(pcb);
    var ind = cylMesh(0.45, 0.45, 0.36, 18, '#1a1e24', { roughness: 0.5 }, clippingPlanes);
    ind.position.set(-1.6, 0.26, -0.15);
    mGroup.add(ind);
    var ic = boxMesh(0.55, 0.12, 0.48, '#1a1e24', { roughness: 0.5 }, clippingPlanes);
    ic.position.set(-0.65, 0.14, -0.25);
    mGroup.add(ic);
    var usb = boxMesh(0.42, 0.28, 0.72, '#cbd5e1', { metalness: 0.82, roughness: 0.24 }, clippingPlanes);
    usb.position.set(-3.0, 0.22, 0);
    mGroup.add(usb);
    var sock = boxMesh(0.45, 0.34, 0.68, '#f1f5f9', { roughness: 0.5 }, clippingPlanes);
    sock.position.set(0.22, 0.25, 0);
    mGroup.add(sock);
    var sil = cylMesh(1.0, 1.0, 0.18, 28, '#f1f5f9', { roughness: 0.65 }, clippingPlanes);
    sil.position.set(1.9, 0.01, 0);
    mGroup.add(sil);
    var steel = cylMesh(0.78, 0.78, 0.21, 28, '#cbd5e1', { metalness: 0.82, roughness: 0.24 }, clippingPlanes);
    steel.position.set(1.9, 0.02, 0);
    mGroup.add(steel);
    var ceramic = cylMesh(0.58, 0.58, 0.23, 28, '#ffffff', { roughness: 0.45 }, clippingPlanes);
    ceramic.position.set(1.9, 0.025, 0);
    mGroup.add(ceramic);
    var mesh = cylMesh(0.28, 0.28, 0.25, 20, '#64748b', { metalness: 0.7, roughness: 0.35 }, clippingPlanes);
    mesh.position.set(1.9, 0.03, 0);
    mGroup.add(mesh);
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

  var _sg90Tex = null;
  function getSg90LabelTex() {
    if (_sg90Tex) return _sg90Tex;
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#1C7CD6'; ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 4; ctx.strokeRect(10, 10, 236, 108);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('TowerPro', 128, 52);
    ctx.fillStyle = '#e0f2fe'; ctx.font = 'bold 26px sans-serif';
    ctx.fillText('Micro Servo 9g', 128, 86);
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 24px sans-serif';
    ctx.fillText('SG90', 128, 114);
    _sg90Tex = makeSharedCanvasTex(cv);
    return _sg90Tex;
  }

  function buildServo(item, group, clippingPlanes) {
    var w = item.sx || 2.3, h = item.sy || 2.9, d = item.sz || 1.2;
    var body = boxMesh(w, h * 0.76, d, '#1C7CD6', { transparent: true, opacity: 0.85, roughness: 0.35 }, clippingPlanes);
    body.position.y = -h * 0.08;
    group.add(body);
    var g1 = cylMesh(d * 0.28, d * 0.28, d * 0.32, 12, '#f8fafc', { roughness: 0.5 }, clippingPlanes);
    g1.position.set(w * 0.14, h * 0.14, 0);
    group.add(g1);
    var g2 = cylMesh(d * 0.20, d * 0.20, d * 0.26, 10, '#e2e8f0', { roughness: 0.5 }, clippingPlanes);
    g2.position.set(-w * 0.12, h * 0.08, 0);
    group.add(g2);
    var lbl = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.86, h * 0.36),
      makeStandardMat('#ffffff', { map: getSg90LabelTex(), roughness: 0.4 }, clippingPlanes)
    );
    lbl.position.set(0, -h * 0.10, d / 2 + 0.01);
    group.add(lbl);
    var ear = boxMesh(w * 1.40, h * 0.09, d, '#1864ab', { transparent: true, opacity: 0.88, roughness: 0.4 }, clippingPlanes);
    ear.position.y = h * 0.16;
    group.add(ear);
    var gear = cylMesh(d * 0.44, d * 0.44, h * 0.20, 18, '#1864ab', { roughness: 0.38 }, clippingPlanes);
    gear.position.set(w * 0.22, h * 0.38, 0);
    group.add(gear);
    if (!item.hornless) {
      var horn = boxMesh(w * 0.74, h * 0.08, d * 0.26, '#f8fafc', { roughness: 0.48 }, clippingPlanes);
      horn.position.set(w * 0.46, h * 0.47, 0);
      group.add(horn);
      var scr = cylMesh(d * 0.10, d * 0.10, h * 0.10, 10, '#cbd5e1', { metalness: 0.85, roughness: 0.2 }, clippingPlanes);
      scr.position.set(w * 0.22, h * 0.49, 0);
      group.add(scr);
    }
    [['#f97316', -0.09], ['#dc2626', 0], ['#78350f', 0.09]].forEach(function (wc) {
      var wr = boxMesh(0.42, 0.09, 0.08, wc[0], { roughness: 0.5 }, clippingPlanes);
      wr.position.set(-w / 2 - 0.18, -h * 0.32, wc[1]);
      group.add(wr);
    });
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

  var _megaTopTex = null;
  var _megaBotTex = null;
  var _megaMcuTex = null;

  function getMegaMcuTopTexture() {
    if (_megaMcuTex) return _megaMcuTex;
    var S = 256;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1e2228';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#6c757d';
    ctx.beginPath(); ctx.arc(36, 36, 10, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#9aa4ae';
    ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ATMEL', S / 2, S * 0.34);
    ctx.fillStyle = '#c5ced6';
    ctx.font = 'bold 27px monospace';
    ctx.fillText('ATMEGA2560', S / 2, S * 0.52);
    ctx.fillStyle = '#8f9aa6';
    ctx.font = 'bold 22px monospace';
    ctx.fillText('16U-TH', S / 2, S * 0.69);
    _megaMcuTex = makeSharedCanvasTex(canvas);
    return _megaMcuTex;
  }

  function getMegaTopTexture() {
    if (_megaTopTex) return _megaTopTex;
    var CW = 1024, CH = 538;
    var W = 10.15, D = 5.33;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0d4c92';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle multi-trace copper bus lines
    ctx.strokeStyle = '#1b6bc4';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(toX(-1.1), toY(-2.1)); ctx.lineTo(toX(-1.1), toY(-1.0)); ctx.lineTo(toX(-0.5), toY(-0.6));
    ctx.moveTo(toX(-0.4), toY(-2.1)); ctx.lineTo(toX(-0.4), toY(-1.2)); ctx.lineTo(toX(0.3), toY(-1.2));
    ctx.moveTo(toX(0.8), toY(-0.5)); ctx.lineTo(toX(3.8), toY(-0.5));
    ctx.moveTo(toX(0.8), toY(-0.3)); ctx.lineTo(toX(3.8), toY(-0.3));
    ctx.moveTo(toX(0.8), toY(0.5)); ctx.lineTo(toX(3.8), toY(0.5));
    ctx.moveTo(toX(0.8), toY(0.7)); ctx.lineTo(toX(3.8), toY(0.7));
    ctx.moveTo(toX(-1.6), toY(0.4)); ctx.lineTo(toX(-0.7), toY(0.4)); ctx.lineTo(toX(-0.7), toY(1.9));
    ctx.moveTo(toX(0.4), toY(0.8)); ctx.lineTo(toX(0.4), toY(1.8)); ctx.lineTo(toX(2.9), toY(1.8));
    ctx.stroke();

    // 4 gold-rimmed mounting hole rings
    [[-3.96, -2.32], [-3.26, 2.32], [3.74, -2.30], [3.77, 2.30]].forEach(function (h) {
      ctx.beginPath(); ctx.arc(toX(h[0]), toY(h[1]), toS(0.19), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8'; ctx.fill();
      ctx.strokeStyle = '#b99c4a'; ctx.lineWidth = 4; ctx.stroke();
    });

    // Top-left MADE IN CHINA
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MADE IN', toX(-4.62), toY(-2.43));
    ctx.fillText('CHINA',   toX(-4.62), toY(-2.25));

    // X1 4-pad white silkscreen box
    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(-3.06), toY(0.13), toS(0.82), toS(0.26));
    ctx.fillStyle = '#d8e0e8';
    ctx.fillRect(toX(-2.98), toY(0.19), toS(0.13), toS(0.13));
    [-2.73, -2.55, -2.37].forEach(function (px) {
      ctx.beginPath(); ctx.arc(toX(px), toY(0.26), toS(0.065), 0, Math.PI * 2); ctx.fill();
    });
    ctx.save();
    ctx.translate(toX(-3.18), toY(0.26));
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f1f5f9';
    ctx.font = 'bold 13px monospace';
    ctx.fillText('X1', 0, 0);
    ctx.restore();

    // LED labels
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('TX', toX(-1.50), toY(-0.88));
    ctx.fillText('RX', toX(-1.50), toY(-0.47));
    ctx.fillText('L',  toX(-1.50), toY(0.24));
    ctx.fillText('ON', toX(-1.50), toY(0.65));

    // ICSP & RESET labels
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';
    ctx.fillText('ICSP', toX(1.52), toY(-0.46));
    ctx.fillText('1', toX(1.16), toY(-0.19));
    ctx.save();
    ctx.translate(toX(2.06), toY(0.06));
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RESET', 0, 0);
    ctx.restore();

    // Main title MEGA 2560
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MEGA 2560', toX(2.38), toY(1.00));

    // Vertical pin labels helper
    function drawVertLabels(labels, xc, zStart, align) {
      var p = 0.254;
      labels.forEach(function (t, i) {
        if (!t) return;
        var lx = xc - ((labels.length - 1) * p) / 2 + i * p;
        ctx.save();
        ctx.translate(toX(lx), toY(zStart));
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = align;
        ctx.fillStyle = '#f1f5f9';
        ctx.font = 'bold ' + (t.length >= 5 ? 12 : 14) + 'px monospace';
        ctx.fillText(t, 0, 0);
        ctx.restore();
      });
    }

    drawVertLabels(['SCL','SDA','AREF','GND','13','12','11','10','9','8'], -2.26, -2.17, 'right');
    drawVertLabels(['7','6','5','4','3','2','TX0→1','RX0←0'], 0.16, -2.17, 'right');
    drawVertLabels(['TX3 14','RX3 15','TX2 16','RX2 17','TX1 18','RX1 19','SDA 20','SCL 21'], 2.36, -2.17, 'right');

    ctx.strokeStyle = '#f1f5f9';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(toX(-1.24), toY(-1.55)); ctx.lineTo(toX(0.68), toY(-1.55));
    ctx.moveTo(toX(1.36), toY(-1.52));  ctx.lineTo(toX(3.36), toY(-1.52));
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PWM', toX(-0.28), toY(-1.40));
    ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
    ctx.fillText('COMMUNICATION', toX(2.36), toY(-1.37));

    drawVertLabels(['','5V','RESET','3.3V','5V','GND','GND','VIN'], -1.84, 2.15, 'left');
    drawVertLabels(['A0','A1','A2','A3','A4','A5','A6','A7'], 0.32, 2.15, 'left');
    drawVertLabels(['A8','A9','A10','A11','A12','A13','A14','A15'], 2.46, 2.15, 'left');

    ctx.beginPath();
    ctx.moveTo(toX(-2.58), toY(1.59)); ctx.lineTo(toX(-0.84), toY(1.59));
    ctx.moveTo(toX(-0.68), toY(1.74)); ctx.lineTo(toX(3.46), toY(1.74));
    ctx.stroke();
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('POWER', toX(-1.71), toY(1.44));
    ctx.fillText('ANALOG IN', toX(1.39), toY(1.58));

    // Right 2×18 DIGITAL labels
    ctx.save();
    ctx.translate(toX(3.68), toY(0));
    ctx.rotate(-Math.PI / 2);
    ctx.font = '800 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText('DIGITAL', 0, 0);
    ctx.restore();
    ctx.font = 'bold 13px monospace';
    ctx.fillText('5V', toX(4.34), toY(-2.49));
    ctx.fillText('GND', toX(4.34), toY(2.49));
    for (var lr = 1; lr <= 16; lr++) {
      var lz = -8.5 * 0.254 + lr * 0.254;
      ctx.font = 'bold 12px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(20 + lr * 2), toX(4.01), toY(lz));
      ctx.textAlign = 'left';
      ctx.fillText(String(21 + lr * 2), toX(4.65), toY(lz));
    }

    _megaTopTex = makeSharedCanvasTex(canvas);
    return _megaTopTex;
  }

  function getMegaBottomTexture() {
    if (_megaBotTex) return _megaBotTex;
    var CW = 1024, CH = 538;
    var W = 10.15, D = 5.33;
    // Flip top-to-bottom (matching BH1750/RGB LED/HC-06) so RX=180° rear view is right-side up
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((D / 2 - z) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#0b3e79';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#185ba8';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(toX(-3.0), toY(-1.8)); ctx.lineTo(toX(3.5), toY(-1.8));
    ctx.moveTo(toX(-2.2), toY(1.6));  ctx.lineTo(toX(3.5), toY(1.6));
    ctx.moveTo(toX(0.0), toY(-1.8));  ctx.lineTo(toX(0.0), toY(1.6));
    ctx.moveTo(toX(2.4), toY(-1.8));  ctx.lineTo(toX(2.4), toY(1.6));
    ctx.stroke();

    // Mounting hole rings on rear
    [[-3.96, -2.32], [-3.26, 2.32], [3.74, -2.30], [3.77, 2.30]].forEach(function (h) {
      ctx.beginPath(); ctx.arc(toX(h[0]), toY(h[1]), toS(0.19), 0, Math.PI * 2);
      ctx.fillStyle = '#c8d0d8'; ctx.fill();
      ctx.strokeStyle = '#b99c4a'; ctx.lineWidth = 3.5; ctx.stroke();
    });

    function drawPad(px, pz) {
      ctx.beginPath(); ctx.arc(toX(px), toY(pz), toS(0.078), 0, Math.PI * 2);
      ctx.fillStyle = '#d4dce4'; ctx.fill();
      ctx.beginPath(); ctx.arc(toX(px), toY(pz), toS(0.032), 0, Math.PI * 2);
      ctx.fillStyle = '#343a40'; ctx.fill();
    }
    function drawPadRow(count, xc, zc) {
      for (var i = 0; i < count; i++) drawPad(xc - ((count - 1) * 0.254) / 2 + i * 0.254, zc);
    }
    drawPadRow(10, -2.26, -2.38); drawPadRow(8, 0.16, -2.38); drawPadRow(8, 2.36, -2.38);
    drawPadRow(8, -1.84, 2.38);   drawPadRow(8, 0.32, 2.38);  drawPadRow(8, 2.46, 2.38);
    for (var r = 0; r < 18; r++) {
      var rz = -8.5 * 0.254 + r * 0.254;
      drawPad(4.213, rz); drawPad(4.467, rz);
    }
    // ICSP 6 pads & X1 4 pads
    for (var ix = 0; ix < 2; ix++) for (var iz = 0; iz < 3; iz++) drawPad(1.52 + (ix - 0.5) * 0.254, 0.06 + (iz - 1) * 0.254);
    [-2.92, -2.74, -2.56, -2.38].forEach(function (px) { drawPad(px, 0.26); });

    // USB-B & DC jack mounting solder tabs
    ctx.fillStyle = '#cfd6de';
    [[-4.9, -1.7], [-4.9, -0.7], [-4.3, -1.7], [-4.3, -0.7]].forEach(function (t) {
      ctx.fillRect(toX(t[0]) - 8, toY(t[1]) - 8, 16, 16);
    });
    [[-5.0, 1.87], [-4.3, 1.87], [-4.3, 1.50]].forEach(function (t) {
      ctx.fillRect(toX(t[0]) - 7, toY(t[1]) - 11, 14, 22);
    });

    ctx.fillStyle = '#e7f5ff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText('MEGA 2560 R3 (CH340G)', toX(-0.55), toY(-1.05));

    _megaBotTex = makeSharedCanvasTex(canvas);
    return _megaBotTex;
  }

  function buildArduinoMega(item, group, clippingPlanes) {
    var w = Math.max(2, Number(item.sx) || 10.15);
    var h = Math.max(0.5, Number(item.sy) || 1.26);
    var d = Math.max(2, Number(item.sz) || 5.33);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 10.15, D = 5.33, H = 1.26, pcbT = 0.16, hdrH = 0.80;
    var yBot = -H / 2;       // -0.63
    var yTop = yBot + pcbT;  // -0.47 (female headers reach yTop + 0.80 = +0.33; USB-B/DC reach yTop + 1.10 = +0.63)

    var megaRoot = new THREE.Group();
    megaRoot.scale.set(w / W, h / H, d / D);
    group.add(megaRoot);

    // 1. Stepped-notch PCB (101.5 × 53.3 × 1.6 mm) + 6 mounting holes
    var shape = new THREE.Shape();
    shape.moveTo(-5.075, -2.665);
    shape.lineTo( 4.825, -2.665);
    shape.lineTo( 4.825, -2.35);
    shape.lineTo( 5.075, -2.10);
    shape.lineTo( 5.075,  0.85);
    shape.lineTo( 4.825,  1.10);
    shape.lineTo( 4.825,  2.665);
    shape.lineTo(-5.075,  2.665);
    shape.closePath();

    var goldHoles = [[-3.96, -2.32], [-3.26, 2.32], [3.74, -2.30], [3.77, 2.30]];
    var plainHoles = [[1.50, -1.04], [1.08, 1.14]];
    goldHoles.concat(plainHoles).forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.155, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 16 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#0b4482', mOpts({ roughness: 0.42, metalness: 0.1 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    megaRoot.add(pcbMesh);

    var topGeo = new THREE.ShapeGeometry(shape, 16);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var i = 0; i < tPos.count; i++) tUv.setXY(i, (tPos.getX(i) + W / 2) / W, (tPos.getY(i) + D / 2) / D);
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({ map: getMegaTopTexture(), roughness: 0.36, metalness: 0.08 }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    megaRoot.add(topCap);

    var botGeo = new THREE.ShapeGeometry(shape, 16);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) bUv.setXY(bi, (bPos.getX(bi) + W / 2) / W, (D / 2 - bPos.getY(bi)) / D);
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) { var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp; }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({ map: getMegaBottomTexture(), roughness: 0.45, metalness: 0.05 }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    megaRoot.add(botCap);

    var goldRingMat = makeStandardMat('#b99c4a', mOpts({ metalness: 0.78, roughness: 0.28, side: THREE.DoubleSide }), clippingPlanes);
    goldHoles.forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, pcbT + 0.008, 16, 1, true), goldRingMat);
      r.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      megaRoot.add(r);
    });

    // 2. USB-B silver connector & DC barrel jack (protruding left, height ~11 mm)
    var usbBody = boxMesh(1.60, 1.10, 1.20, '#d6dce2', mOpts({ metalness: 0.85, roughness: 0.22 }), clippingPlanes);
    usbBody.position.set(-4.85, yTop + 0.55, -1.18);
    megaRoot.add(usbBody);
    var usbCav = boxMesh(0.08, 0.82, 0.86, '#15181c', mOpts({ roughness: 0.85 }), clippingPlanes);
    usbCav.position.set(-5.62, yTop + 0.55, -1.18);
    megaRoot.add(usbCav);
    var usbTongue = boxMesh(0.12, 0.30, 0.42, '#e9ecef', mOpts({ roughness: 0.5 }), clippingPlanes);
    usbTongue.position.set(-5.60, yTop + 0.55, -1.18);
    megaRoot.add(usbTongue);

    var dcBody = boxMesh(1.42, 1.08, 0.90, '#1b1f24', mOpts({ roughness: 0.62 }), clippingPlanes);
    dcBody.position.set(-4.74, yTop + 0.54, 1.87);
    megaRoot.add(dcBody);
    var dcBore = cylMesh(0.28, 0.28, 0.14, 16, '#090b0d', mOpts({ roughness: 0.9 }), clippingPlanes);
    dcBore.rotation.z = Math.PI / 2;
    dcBore.position.set(-5.42, yTop + 0.54, 1.87);
    megaRoot.add(dcBore);
    var dcPin = cylMesh(0.085, 0.085, 0.22, 12, '#cfd6de', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    dcPin.rotation.z = Math.PI / 2;
    dcPin.position.set(-5.37, yTop + 0.54, 1.87);
    megaRoot.add(dcPin);

    // 3. Seven beveled female pin headers (EXACT 8.0 mm height above yTop)
    function addFemaleHeaderGrid(colsX, rowsZ, xCenter, zCenter) {
      var pitch = 0.254;
      var lenX = colsX * pitch, lenZ = rowsZ * pitch;
      var hX = lenX / 2, hZ = lenZ / 2;
      var ho = 0.104, hi = 0.048, bevH = 0.068, cavD = 0.24;
      var yBev = hdrH - bevH, yBotH = hdrH - cavD;
      var gH = [], gB = [], gD = [];
      function pq(arr, p0, p1, p2, p3) {
        arr.push(p0[0],p0[1],p0[2], p1[0],p1[1],p1[2], p2[0],p2[1],p2[2], p0[0],p0[1],p0[2], p2[0],p2[1],p2[2], p3[0],p3[1],p3[2]);
      }
      pq(gH, [-hX,hdrH,hZ], [-hX,0,hZ], [hX,0,hZ], [hX,hdrH,hZ]);
      pq(gH, [hX,hdrH,-hZ], [hX,0,-hZ], [-hX,0,-hZ], [-hX,hdrH,-hZ]);
      pq(gH, [-hX,hdrH,-hZ], [-hX,0,-hZ], [-hX,0,hZ], [-hX,hdrH,hZ]);
      pq(gH, [hX,hdrH,hZ], [hX,0,hZ], [hX,0,-hZ], [hX,hdrH,-hZ]);
      pq(gH, [-hX,0,-hZ], [hX,0,-hZ], [hX,0,hZ], [-hX,0,hZ]);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var px = -((colsX - 1) * pitch) / 2 + ix * pitch;
          var pz = -((rowsZ - 1) * pitch) / 2 + iz * pitch;
          var x0 = px - pitch / 2, x1 = px + pitch / 2;
          var z0 = pz - pitch / 2, z1 = pz + pitch / 2;
          pq(gH, [x0,hdrH,z0], [x0,hdrH,pz-ho], [x1,hdrH,pz-ho], [x1,hdrH,z0]);
          pq(gH, [x0,hdrH,pz+ho], [x0,hdrH,z1], [x1,hdrH,z1], [x1,hdrH,pz+ho]);
          pq(gH, [x0,hdrH,pz-ho], [x0,hdrH,pz+ho], [px-ho,hdrH,pz+ho], [px-ho,hdrH,pz-ho]);
          pq(gH, [px+ho,hdrH,pz-ho], [px+ho,hdrH,pz+ho], [x1,hdrH,pz+ho], [x1,hdrH,pz-ho]);
          pq(gB, [px-ho,hdrH,pz-ho], [px-hi,yBev,pz-hi], [px+hi,yBev,pz-hi], [px+ho,hdrH,pz-ho]);
          pq(gB, [px+ho,hdrH,pz+ho], [px+hi,yBev,pz+hi], [px-hi,yBev,pz+hi], [px-ho,hdrH,pz+ho]);
          pq(gB, [px-ho,hdrH,pz+ho], [px-hi,yBev,pz+hi], [px-hi,yBev,pz-hi], [px-ho,hdrH,pz-ho]);
          pq(gB, [px+ho,hdrH,pz-ho], [px+hi,yBev,pz-hi], [px+hi,yBev,pz+hi], [px+ho,hdrH,pz+ho]);
          pq(gD, [px-hi,yBev,pz-hi], [px-hi,yBotH,pz-hi], [px+hi,yBotH,pz-hi], [px+hi,yBev,pz-hi]);
          pq(gD, [px+hi,yBev,pz+hi], [px+hi,yBotH,pz+hi], [px-hi,yBotH,pz+hi], [px-hi,yBev,pz+hi]);
          pq(gD, [px-hi,yBev,pz+hi], [px-hi,yBotH,pz+hi], [px-hi,yBotH,pz-hi], [px-hi,yBev,pz-hi]);
          pq(gD, [px+hi,yBev,pz-hi], [px+hi,yBotH,pz-hi], [px+hi,yBotH,pz+hi], [px+hi,yBev,pz+hi]);
          pq(gD, [px-hi,yBotH,pz-hi], [px-hi,yBotH,pz+hi], [px+hi,yBotH,pz+hi], [px+hi,yBotH,pz-hi]);
        }
      }
      var c0 = gH.length / 3, c1 = gB.length / 3, c2 = gD.length / 3;
      var pos = new Float32Array(gH.length + gB.length + gD.length);
      pos.set(gH, 0); pos.set(gB, gH.length); pos.set(gD, gH.length + gB.length);
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.addGroup(0, c0, 0); geo.addGroup(c0, c1, 1); geo.addGroup(c0 + c1, c2, 2);
      geo.computeVertexNormals();
      var mesh = new THREE.Mesh(geo, [
        makeStandardMat('#23272d', mOpts({ roughness: 0.58, metalness: 0.06 }), clippingPlanes),
        makeStandardMat('#484e57', mOpts({ roughness: 0.30, metalness: 0.16 }), clippingPlanes),
        makeStandardMat('#07080a', mOpts({ roughness: 0.96, metalness: 0.0 }), clippingPlanes)
      ]);
      mesh.position.set(xCenter, yTop, zCenter);
      mesh.castShadow = !isTrans;
      mesh.receiveShadow = true;
      megaRoot.add(mesh);
    }
    addFemaleHeaderGrid(10, 1, -2.26, -2.38);
    addFemaleHeaderGrid(8, 1,   0.16, -2.38);
    addFemaleHeaderGrid(8, 1,   2.36, -2.38);
    addFemaleHeaderGrid(8, 1,  -1.84,  2.38);
    addFemaleHeaderGrid(8, 1,   0.32,  2.38);
    addFemaleHeaderGrid(8, 1,   2.46,  2.38);
    addFemaleHeaderGrid(2, 18,  4.34,  0.0);

    // 4. AMS1117 5.0, two 47 25V electrolytic caps, 12 MHz crystal, CH340G, LM358, 4 LEDs
    var regBody = boxMesh(0.36, 0.16, 0.62, '#1f2328', mOpts({ roughness: 0.52 }), clippingPlanes);
    regBody.position.set(-4.40, yTop + 0.08, 0.58);
    megaRoot.add(regBody);

    var capTopMat = makeStandardMat('#ffffff', mOpts({ map: getUnoCapTopTexture(), metalness: 0.55, roughness: 0.26 }), clippingPlanes);
    [-3.60, -2.92].forEach(function (cx) {
      var cBase = boxMesh(0.60, 0.08, 0.60, '#1c2026', mOpts({ roughness: 0.65 }), clippingPlanes);
      cBase.position.set(cx, yTop + 0.04, 1.54);
      megaRoot.add(cBase);
      var cCan = cylMesh(0.285, 0.285, 0.50, 20, '#d2d9e0', mOpts({ metalness: 0.80, roughness: 0.24 }), clippingPlanes);
      cCan.position.set(cx, yTop + 0.33, 1.54);
      megaRoot.add(cCan);
      var cTop = new THREE.Mesh(new THREE.CircleGeometry(0.275, 20), capTopMat);
      cTop.rotation.x = -Math.PI / 2;
      cTop.position.set(cx, yTop + 0.584, 1.54);
      megaRoot.add(cTop);
    });

    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    var xtalMid = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.28, 0.38), metalMat);
    xtalMid.position.set(-2.65, yTop + 0.14, -1.10);
    megaRoot.add(xtalMid);
    [-0.31, 0.31].forEach(function (ox) {
      var endC = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 14), metalMat);
      endC.position.set(-2.65 + ox, yTop + 0.14, -1.10);
      megaRoot.add(endC);
    });

    var ch340 = boxMesh(1.00, 0.14, 0.46, '#1c2026', mOpts({ roughness: 0.5 }), clippingPlanes);
    ch340.position.set(-2.65, yTop + 0.07, -0.35);
    megaRoot.add(ch340);
    var lm358 = boxMesh(0.52, 0.12, 0.36, '#1c2026', mOpts({ roughness: 0.5 }), clippingPlanes);
    lm358.position.set(-2.65, yTop + 0.06, 0.80);
    megaRoot.add(lm358);

    [
      { z: -0.88, col: '#ffd43b' },
      { z: -0.47, col: '#ffd43b' },
      { z:  0.24, col: '#f8f9fa' },
      { z:  0.65, col: '#51cf66', em: '#40c057' }
    ].forEach(function (ld) {
      var led = boxMesh(0.18, 0.07, 0.11, ld.col, mOpts(ld.em ? { emissive: ld.em, emissiveIntensity: 0.45 } : {}), clippingPlanes);
      led.position.set(-1.68, yTop + 0.035, ld.z);
      megaRoot.add(led);
    });

    // 5. Center 100-pin ATMEGA2560 TQFP-100
    var mcuSide = makeStandardMat('#1e2228', mOpts({ roughness: 0.5 }), clippingPlanes);
    var mcuTop  = makeStandardMat('#ffffff', mOpts({ map: getMegaMcuTopTexture(), roughness: 0.45 }), clippingPlanes);
    var mcu = new THREE.Mesh(new THREE.BoxGeometry(1.50, 0.14, 1.50), [mcuSide, mcuSide, mcuTop, mcuSide, mcuSide, mcuSide]);
    mcu.position.set(0.02, yTop + 0.07, -0.10);
    mcu.castShadow = !isTrans;
    megaRoot.add(mcu);
    // 4-side silver gull-wing pin strips
    [
      [0.02, -0.90, 1.38, 0.10], [0.02, 0.70, 1.38, 0.10],
      [-0.78, -0.10, 0.10, 1.38], [0.82, -0.10, 0.10, 1.38]
    ].forEach(function (ps) {
      var strip = new THREE.Mesh(new THREE.BoxGeometry(ps[2], 0.045, ps[3]), metalMat);
      strip.position.set(ps[0], yTop + 0.022, ps[1]);
      megaRoot.add(strip);
    });

    // 6. Center-right 2×3 ICSP male header + right-adjacent red RESET tactile switch
    var icspBase = boxMesh(0.508, 0.25, 0.762, '#171a1f', mOpts({ roughness: 0.55 }), clippingPlanes);
    icspBase.position.set(1.52, yTop + 0.125, 0.06);
    megaRoot.add(icspBase);
    for (var ix = 0; ix < 2; ix++) {
      for (var iz = 0; iz < 3; iz++) {
        var pin = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.74, 0.064), metalMat);
        pin.position.set(1.52 + (ix - 0.5) * 0.254, yTop + 0.37, 0.06 + (iz - 1) * 0.254);
        megaRoot.add(pin);
      }
    }

    var rstBase = boxMesh(0.60, 0.24, 0.60, '#ced4da', mOpts({ metalness: 0.72, roughness: 0.3 }), clippingPlanes);
    rstBase.position.set(2.48, yTop + 0.12, 0.06);
    megaRoot.add(rstBase);
    var rstBtn = cylMesh(0.16, 0.16, 0.16, 16, '#a84a3b', mOpts({ roughness: 0.45 }), clippingPlanes);
    rstBtn.position.set(2.48, yTop + 0.28, 0.06);
    megaRoot.add(rstBtn);
  }

  var _shieldTopTex = null;
  var _shieldBotTex = null;

  function getSensorShieldTopTexture() {
    if (_shieldTopTex) return _shieldTopTex;
    var CW = 1024, CH = 1024;
    var W = 5.7, D = 5.7;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Deep cobalt navy blue solder mask
    ctx.fillStyle = '#143A82';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle light-blue copper traces
    ctx.save();
    ctx.strokeStyle = '#1F56B3';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var traces = [
      [[-2.5, -1.25], [2.4, -1.25]],
      [[-2.5, -0.15], [2.1, -0.15]],
      [[-2.5, 1.15], [2.4, 1.15]],
      [[-1.9, -2.5], [-1.9, -1.4], [-1.5, -1.0], [-1.5, -0.3]],
      [[-0.9, -2.5], [-0.9, -1.4], [-0.6, -1.1], [-0.6, -0.3]],
      [[0.1, -2.5], [0.1, -1.4], [0.4, -1.1], [0.4, -0.3]],
      [[1.1, -2.5], [1.1, -1.4], [1.4, -1.1], [1.4, -0.3]],
      [[-0.8, 0.2], [-0.8, 1.0], [-0.4, 1.4], [-0.4, 2.0]],
      [[0.2, 0.2], [0.2, 1.0], [0.6, 1.4], [0.6, 2.0]],
      [[1.0, 0.1], [1.8, 0.1], [1.8, 1.1], [2.2, 1.1]]
    ];
    traces.forEach(function (t) {
      ctx.beginPath();
      ctx.moveTo(toX(t[0][0]), toY(t[0][1]));
      for (var i = 1; i < t.length; i++) ctx.lineTo(toX(t[i][0]), toY(t[i][1]));
      ctx.stroke();
    });
    ctx.restore();

    // Mounting hole silver/gold annular rings
    [
      { x: -2.45, z: -2.39, stroke: '#8b98a8' },
      { x:  2.51, z: -1.08, stroke: '#a39c52' },
      { x:  2.51, z:  1.34, stroke: '#a39c52' }
    ].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h.x), toY(h.z), toS(0.22), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
      ctx.strokeStyle = h.stroke;
      ctx.lineWidth = 3;
      ctx.stroke();
    });

    // Helper for white silkscreen pad boxes + solder rings
    function drawPadBox(x, z, bw, bd, count) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(toX(x - bw / 2), toY(z - bd / 2), toS(bw), toS(bd));
      var pitch = 0.22;
      for (var i = 0; i < count; i++) {
        var px = x - ((count - 1) * pitch) / 2 + i * pitch;
        ctx.beginPath();
        ctx.arc(toX(px), toY(z), toS(0.072), 0, Math.PI * 2);
        ctx.fillStyle = '#d8e0e8';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(toX(px), toY(z), toS(0.032), 0, Math.PI * 2);
        ctx.fillStyle = '#0c2454';
        ctx.fill();
      }
    }

    drawPadBox(-0.65, -2.56, 2.34, 0.28, 10); // Top-left 10-pin pass-through
    drawPadBox( 1.56, -2.56, 1.88, 0.28, 8);  // Top-right 8-pin pass-through
    drawPadBox( 0.12,  1.88, 1.46, 0.28, 6);  // POWER 6-pin pass-through
    drawPadBox( 1.76,  1.88, 1.46, 0.28, 6);  // ANALOG IN 6-pin pass-through

    // White component outline boxes (SMD LEDs / 102 resistors / RESET switch)
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.6;
    ctx.strokeRect(toX(-2.55), toY(-1.88), toS(0.42), toS(0.28));
    ctx.strokeRect(toX(-2.55), toY(-1.54), toS(0.42), toS(0.28));
    ctx.strokeRect(toX(-2.50), toY( 0.28), toS(0.76), toS(0.74)); // RESET box
    ctx.strokeRect(toX(-1.05), toY( 1.66), toS(0.36), toS(0.26)); // PWR LED
    ctx.strokeRect(toX(-1.05), toY( 2.00), toS(0.36), toS(0.26)); // PWR 102

    // Main silkscreen texts
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('LCD-Parallel', toX(-0.68), toY(-2.28));
    ctx.fillText('LCD-Serial', toX(1.42), toY(-2.28));

    // Digital G/V/S labels & col labels
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    var dBlkXs = [-2.56, -1.32, -0.08, 1.16];
    dBlkXs.forEach(function (lx) {
      ctx.fillText('G', toX(lx), toY(-1.02));
      ctx.fillText('V', toX(lx), toY(-0.766));
      ctx.fillText('S', toX(lx), toY(-0.512));
    });
    var dCols = [
      { bx: -1.96, names: ['AREF','GND','13','12'] },
      { bx: -0.72, names: ['11','10','9','8'] },
      { bx:  0.52, names: ['7','6','5','4'] },
      { bx:  1.76, names: ['3','2','1','0'] }
    ];
    dCols.forEach(function (blk) {
      blk.names.forEach(function (nm, i) {
        var cx = blk.bx + (i - 1.5) * 0.254;
        ctx.font = (nm === 'AREF' || nm === 'GND') ? 'bold 14px "Segoe UI", Arial, sans-serif' : 'bold 19px monospace';
        ctx.fillText(nm, toX(cx - (nm === 'AREF' ? 0.04 : 0)), toY(-0.26));
      });
    });

    // Main title
    ctx.font = '800 38px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Sensor Shield v5.0', toX(-0.08), toY(0.02));

    // Reset & Analog labels
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RESET.', toX(-2.12), toY(0.16));
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('G', toX(-1.46), toY(0.32));
    ctx.fillText('V', toX(-1.46), toY(0.574));
    ctx.fillText('S', toX(-1.46), toY(0.828));
    ['A0','A1','A2','A3','A4','A5'].forEach(function (nm, i) {
      var cx = -0.58 + (i - 2.5) * 0.254;
      ctx.font = 'bold 19px monospace';
      ctx.fillText(nm, toX(cx), toY(1.08));
    });

    // COM & IIC labels
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('COM', toX(0.46), toY(0.42));
    ctx.fillText('IIC', toX(0.46), toY(0.92));
    ['TX','RX','-','+'].forEach(function (nm, i) {
      var cx = 1.28 + (i - 1.5) * 0.254;
      ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
      ctx.fillText(nm, toX(cx), toY(0.19));
    });
    ['SCL','SDA','-','+'].forEach(function (nm, i) {
      var cx = 1.28 + (i - 1.5) * 0.254;
      ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
      ctx.fillText(nm, toX(cx), toY(0.69));
    });

    // APC220 vertical silkscreen
    ctx.save();
    ctx.translate(toX(1.98), toY(0.62));
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('APC220', 0, 0);
    ctx.restore();

    // Bottom zone labels
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SEL', toX(-2.45), toY(1.30));
    ctx.fillText('PWR', toX(-0.87), toY(1.52));
    ctx.fillText('POWER', toX(0.12), toY(1.36));
    ctx.fillText('ANALOG IN', toX(1.76), toY(1.36));
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SD +', toX(-0.86), toY(2.56));
    ctx.fillText('URF 01 +', toX(1.06), toY(2.56));

    // POWER & ANALOG IN pad labels
    var pwrLbls = ['RESET', '3V3', '5V', 'GND', 'GND', 'VIN'];
    pwrLbls.forEach(function (t, i) {
      var px = 0.12 - 2.5 * 0.22 + i * 0.22;
      ctx.save();
      ctx.translate(toX(px), toY(1.66));
      ctx.rotate(-Math.PI / 2);
      ctx.textAlign = 'left';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(t, 0, 0);
      ctx.restore();
    });
    for (var ai = 0; ai < 6; ai++) {
      var ax = 1.76 - 2.5 * 0.22 + ai * 0.22;
      ctx.textAlign = 'center';
      ctx.font = 'bold 17px monospace';
      ctx.fillText(String(ai), toX(ax), toY(1.62));
    }

    _shieldTopTex = makeSharedCanvasTex(canvas);
    return _shieldTopTex;
  }

  function getSensorShieldBottomTexture() {
    if (_shieldBotTex) return _shieldBotTex;
    var CW = 1024, CH = 1024;
    var W = 5.7, D = 5.7;
    var toX = function (x) { return (1 - (x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#113270';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#1C4DA1';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(-2.4), toY(-1.0)); ctx.lineTo(toX(2.4), toY(-1.0));
    ctx.moveTo(toX(-2.4), toY(0.5));  ctx.lineTo(toX(2.4), toY(0.5));
    ctx.moveTo(toX(-1.5), toY(-2.4)); ctx.lineTo(toX(-1.5), toY(2.2));
    ctx.stroke();

    function solderPad(x, z, r) {
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), toS(r || 0.085), 0, Math.PI * 2);
      ctx.fillStyle = '#cfd6de';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), toS((r || 0.085) * 0.4), 0, Math.PI * 2);
      ctx.fillStyle = '#5c6670';
      ctx.fill();
    }

    // Stacking header solder pads (4 Uno blocks)
    for (var i = 0; i < 10; i++) solderPad(-0.93 - 4.5 * 0.254 + i * 0.254, -2.55, 0.085);
    for (var j = 0; j < 8; j++)  solderPad( 1.505 - 3.5 * 0.254 + j * 0.254, -2.55, 0.085);
    for (var p = 0; p < 6; p++)  solderPad(-0.016 - 2.5 * 0.254 + p * 0.254,  2.29, 0.085);
    for (var a = 0; a < 6; a++)  solderPad( 1.762 - 2.5 * 0.254 + a * 0.254,  2.29, 0.085);

    // Terminal heavy solder pads
    solderPad(-2.15, 1.80, 0.14);
    solderPad(-2.15, 2.32, 0.14);

    // Subtle bottom silkscreen
    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = 'bold 30px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SENSOR SHIELD V5.0', toX(0), toY(-0.05));
    ctx.font = 'bold 18px monospace';
    ctx.fillText('FOR ARDUINO UNO R3', toX(0), toY(0.28));

    _shieldBotTex = makeSharedCanvasTex(canvas);
    return _shieldBotTex;
  }

  function buildSensorShieldV5(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 5.7);
    var h = Math.max(0.3, Number(item.sy) || 2.06);
    var d = Math.max(0.5, Number(item.sz) || 5.7);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 5.7, D = 5.7, H = 2.06;
    var pcbT = 0.16;
    var yBot = -H / 2 + 1.00; // -0.03 (1.00 cm clearance below for downward stacking pins)
    var yTop = yBot + pcbT;   // +0.13

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Contoured PCB Shape (54 mm base, 57 mm max with +3 mm right 45° notch, 57 mm tall)
    // rotateX(-PI/2) maps shape (x, sy) -> (x, -z)
    var shape = new THREE.Shape();
    shape.moveTo(-2.85,  2.85);  // top-left     (x=-2.85, z=-2.85)
    shape.lineTo(-2.85, -2.85);  // bottom-left  (x=-2.85, z=+2.85)
    shape.lineTo( 2.55, -2.85);  // bottom-right (x=+2.55, z=+2.85)
    shape.lineTo( 2.55, -2.35);  // lower notch  (x=+2.55, z=+2.35)
    shape.lineTo( 2.85, -2.05);  // 45° step out (x=+2.85, z=+2.05)
    shape.lineTo( 2.85,  1.35);  // right edge   (x=+2.85, z=-1.35)
    shape.lineTo( 2.55,  1.65);  // 45° step in  (x=+2.55, z=-1.65)
    shape.lineTo( 2.55,  2.85);  // top-right    (x=+2.55, z=-2.85)
    shape.closePath();

    var holePts = [
      [-2.45, -2.39],
      [ 2.51, -1.08],
      [ 2.51,  1.34]
    ];
    holePts.forEach(function (hp) {
      var hpPath = new THREE.Path();
      hpPath.absarc(hp[0], -hp[1], 0.16, 0, Math.PI * 2, true);
      shape.holes.push(hpPath);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 16 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#143A82', mOpts({ roughness: 0.44, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Top silkscreen face
    var topGeo = new THREE.ShapeGeometry(shape, 16);
    var topPos = topGeo.attributes.position, topUv = topGeo.attributes.uv;
    for (var ti = 0; ti < topPos.count; ti++) {
      topUv.setXY(ti, (topPos.getX(ti) + W / 2) / W, (topPos.getY(ti) + D / 2) / D);
    }
    topUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getSensorShieldTopTexture(), roughness: 0.38, metalness: 0.06
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    topCap.receiveShadow = true;
    root.add(topCap);

    // Bottom silkscreen face (flipped winding for FrontSide)
    var botGeo = new THREE.ShapeGeometry(shape, 16);
    var botPos = botGeo.attributes.position, botUv = botGeo.attributes.uv;
    for (var bi = 0; bi < botPos.count; bi++) {
      botUv.setXY(bi, 1 - (botPos.getX(bi) + W / 2) / W, (botPos.getY(bi) + D / 2) / D);
    }
    botUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idxArr = botGeo.index.array;
      for (var ii = 0; ii < idxArr.length; ii += 3) {
        var tmp = idxArr[ii + 1]; idxArr[ii + 1] = idxArr[ii + 2]; idxArr[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getSensorShieldBottomTexture(), roughness: 0.46, metalness: 0.05
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    // Metallic plating rings inside 3 mounting holes
    var ringMat = makeStandardMat('#c8d0d8', mOpts({ metalness: 0.78, roughness: 0.28, side: THREE.DoubleSide }), clippingPlanes);
    holePts.forEach(function (hp) {
      var ring = new THREE.Mesh(new THREE.CylinderGeometry(0.162, 0.162, pcbT + 0.008, 16, 1, true), ringMat);
      ring.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(ring);
    });

    var metalPinMat = makeStandardMat('#d4dce4', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
    var metalTipMat = makeStandardMat('#eef2f6', mOpts({ metalness: 0.92, roughness: 0.16 }), clippingPlanes);
    var blkHdrMat   = makeStandardMat('#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);

    function addMaleHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      var bw = colsX * p, bd = rowsZ * p;
      var base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.25, bd), blkHdrMat);
      base.position.set(xc, yTop + 0.125, zc);
      base.castShadow = !isTrans;
      base.receiveShadow = true;
      root.add(base);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.76, 0.064);
      var tipGeo = new THREE.BoxGeometry(0.044, 0.04, 0.044);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var px = xc - ((colsX - 1) * p) / 2 + ix * p;
          var pz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          var pin = new THREE.Mesh(pinGeo, metalPinMat);
          pin.position.set(px, yTop + 0.38, pz);
          root.add(pin);
          var tip = new THREE.Mesh(tipGeo, metalTipMat);
          tip.position.set(px, yTop + 0.78, pz);
          root.add(tip);
        }
      }
    }

    function addShroudedBoxHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      var bh = 0.90, wallT = 0.12;
      var bw = colsX * p + 0.68;
      var bd = rowsZ * p + 0.36;
      var floor = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.22, bd), blkHdrMat);
      floor.position.set(xc, yTop + 0.11, zc);
      floor.castShadow = !isTrans;
      root.add(floor);
      var backWall = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, wallT), blkHdrMat);
      backWall.position.set(xc, yTop + bh / 2, zc - bd / 2 + wallT / 2);
      backWall.castShadow = !isTrans;
      root.add(backWall);
      var leftWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, bh, bd), blkHdrMat);
      leftWall.position.set(xc - bw / 2 + wallT / 2, yTop + bh / 2, zc);
      leftWall.castShadow = !isTrans;
      root.add(leftWall);
      var rightWall = new THREE.Mesh(new THREE.BoxGeometry(wallT, bh, bd), blkHdrMat);
      rightWall.position.set(xc + bw / 2 - wallT / 2, yTop + bh / 2, zc);
      rightWall.castShadow = !isTrans;
      root.add(rightWall);
      // Split front wall to form polarization key cutout
      var segW = (bw - 0.36) / 2;
      var fLeft = new THREE.Mesh(new THREE.BoxGeometry(segW, bh, wallT), blkHdrMat);
      fLeft.position.set(xc - bw / 2 + segW / 2, yTop + bh / 2, zc + bd / 2 - wallT / 2);
      root.add(fLeft);
      var fRight = new THREE.Mesh(new THREE.BoxGeometry(segW, bh, wallT), blkHdrMat);
      fRight.position.set(xc + bw / 2 - segW / 2, yTop + bh / 2, zc + bd / 2 - wallT / 2);
      root.add(fRight);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.72, 0.064);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var px = xc - ((colsX - 1) * p) / 2 + ix * p;
          var pz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          var pin = new THREE.Mesh(pinGeo, metalPinMat);
          pin.position.set(px, yTop + 0.42, pz);
          root.add(pin);
        }
      }
    }

    // 2. Top-side LCD shrouded box headers
    addShroudedBoxHeader(-0.68, -1.66, 7, 2); // LCD-Parallel 2x7
    addShroudedBoxHeader( 1.42, -1.66, 3, 2); // LCD-Serial 2x3

    // 3. Digital 3x16 (4 blocks of 4x3), Analog 3x6, COM 1x4, IIC 1x4 male headers
    addMaleHeader(-1.96, -0.766, 4, 3);
    addMaleHeader(-0.72, -0.766, 4, 3);
    addMaleHeader( 0.52, -0.766, 4, 3);
    addMaleHeader( 1.76, -0.766, 4, 3);
    addMaleHeader(-0.58,  0.574, 6, 3); // Analog A0..A5 G/V/S
    addMaleHeader( 1.28,  0.42,  4, 1); // COM
    addMaleHeader( 1.28,  0.92,  4, 1); // IIC

    // 4. Left RESET tactile switch (6x6 mm silver frame + black round plunger)
    var rstBase = boxMesh(0.60, 0.28, 0.60, '#d2d9e0', mOpts({ metalness: 0.78, roughness: 0.28 }), clippingPlanes);
    rstBase.position.set(-2.12, yTop + 0.14, 0.65);
    root.add(rstBase);
    var rstBtn = cylMesh(0.175, 0.175, 0.22, 16, '#1f2328', mOpts({ roughness: 0.45 }), clippingPlanes);
    rstBtn.position.set(-2.12, yTop + 0.32, 0.65);
    root.add(rstBtn);

    // 5. Left-bottom blue 2-pin screw terminal block (protrudes ~2.5 mm left past x = -2.85 -> x = -3.10)
    var termBody = boxMesh(1.32, 0.90, 1.12, '#1F82D6', mOpts({ roughness: 0.42, metalness: 0.05 }), clippingPlanes);
    termBody.position.set(-2.44, yTop + 0.45, 2.04);
    root.add(termBody);
    [1.76, 2.32].forEach(function (tz) {
      var entry = boxMesh(0.14, 0.36, 0.34, '#102438', mOpts({ roughness: 0.9 }), clippingPlanes);
      entry.position.set(-3.06, yTop + 0.30, tz);
      root.add(entry);
      var screw = cylMesh(0.18, 0.18, 0.08, 16, '#d8e0e8', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
      screw.position.set(-2.36, yTop + 0.91, tz);
      root.add(screw);
      var slot1 = boxMesh(0.24, 0.03, 0.045, '#343a40', mOpts({ roughness: 0.7 }), clippingPlanes);
      slot1.position.set(-2.36, yTop + 0.952, tz);
      root.add(slot1);
      var slot2 = boxMesh(0.045, 0.03, 0.24, '#343a40', mOpts({ roughness: 0.7 }), clippingPlanes);
      slot2.position.set(-2.36, yTop + 0.952, tz);
      root.add(slot2);
    });

    // Black 2-pin SEL jumper cap above blue terminal
    var selCap = boxMesh(0.48, 0.56, 0.26, '#1b1f24', mOpts({ roughness: 0.55 }), clippingPlanes);
    selCap.position.set(-1.92, yTop + 0.28, 1.30);
    root.add(selCap);

    // SMD LEDs & 102 resistors
    var ledTop = boxMesh(0.22, 0.08, 0.12, '#ffe066', mOpts({ emissive: '#f59f00', emissiveIntensity: 0.3, roughness: 0.3 }), clippingPlanes);
    ledTop.position.set(-2.34, yTop + 0.04, -1.74);
    root.add(ledTop);
    var resTop = boxMesh(0.22, 0.08, 0.12, '#1a1e24', mOpts({ roughness: 0.5 }), clippingPlanes);
    resTop.position.set(-2.34, yTop + 0.04, -1.40);
    root.add(resTop);
    var pwrLed = boxMesh(0.20, 0.08, 0.12, '#51cf66', mOpts({ emissive: '#40c057', emissiveIntensity: 0.5, roughness: 0.25 }), clippingPlanes);
    pwrLed.position.set(-0.87, yTop + 0.04, 1.79);
    root.add(pwrLed);
    var pwrRes = boxMesh(0.20, 0.08, 0.12, '#1a1e24', mOpts({ roughness: 0.5 }), clippingPlanes);
    pwrRes.position.set(-0.87, yTop + 0.04, 2.13);
    root.add(pwrRes);

    // 6. Right APC220 7-pin female header socket + 6-pin right-angle protruding pins
    var apcSock = boxMesh(0.28, 0.80, 1.72, '#23272d', mOpts({ roughness: 0.55 }), clippingPlanes);
    apcSock.position.set(2.30, yTop + 0.40, 0.62);
    root.add(apcSock);
    for (var api = 0; api < 7; api++) {
      var bore = boxMesh(0.11, 0.06, 0.11, '#090b0e', mOpts({ roughness: 0.95 }), clippingPlanes);
      bore.position.set(2.30, yTop + 0.79, 0.62 - 3 * 0.22 + api * 0.22);
      root.add(bore);
    }
    var apcBase = boxMesh(0.26, 0.26, 1.38, '#1b1f24', mOpts({ roughness: 0.55 }), clippingPlanes);
    apcBase.position.set(2.68, yTop + 0.13, 0.62);
    root.add(apcBase);
    for (var ari = 0; ari < 6; ari++) {
      var rPin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.064, 0.064), metalPinMat);
      rPin.position.set(2.91, yTop + 0.13, 0.62 - 2.5 * 0.22 + ari * 0.22);
      root.add(rPin);
    }

    // 7. Bottom 90° right-angle male headers: SD (6-pin) & URF 01 (4-pin)
    function addBottomRightAngleHeader(xc, count) {
      var bw = count * 0.254;
      var base = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.26, 0.30), blkHdrMat);
      base.position.set(xc, yTop + 0.13, 2.56);
      root.add(base);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.064, 0.56);
      for (var k = 0; k < count; k++) {
        var px = xc - ((count - 1) * 0.254) / 2 + k * 0.254;
        var pin = new THREE.Mesh(pinGeo, metalPinMat);
        pin.position.set(px, yTop + 0.13, 2.90);
        root.add(pin);
      }
    }
    addBottomRightAngleHeader(0.12, 6); // SD +
    addBottomRightAngleHeader(1.94, 4); // URF 01 +

    // 8. Underside downward stacking male pin headers (4 Uno R3 mating blocks, ~10 mm below PCB)
    function addBottomStackHeader(xc, zc, count) {
      var p = 0.254;
      var bw = count * p;
      var collar = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.24, p), blkHdrMat);
      collar.position.set(xc, yBot - 0.12, zc);
      root.add(collar);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.96, 0.064);
      var tipGeo = new THREE.BoxGeometry(0.042, 0.04, 0.042);
      for (var k = 0; k < count; k++) {
        var px = xc - ((count - 1) * p) / 2 + k * p;
        var pin = new THREE.Mesh(pinGeo, metalPinMat);
        pin.position.set(px, yBot - 0.48, zc);
        root.add(pin);
        var tip = new THREE.Mesh(tipGeo, metalTipMat);
        tip.position.set(px, yBot - 0.98, zc);
        root.add(tip);
      }
    }
    addBottomStackHeader(-0.93,  -2.55, 10); // Top-Left 10-pin
    addBottomStackHeader( 1.505, -2.55,  8); // Top-Right 8-pin
    addBottomStackHeader(-0.016,  2.29,  6); // Bottom-Left POWER 6-pin
    addBottomStackHeader( 1.762,  2.29,  6); // Bottom-Right ANALOG IN 6-pin
  }

  var _rpi4TopTex = null;
  var _rpi4BotTex = null;

  function getRpi4TopTexture() {
    if (_rpi4TopTex) return _rpi4TopTex;
    var CW = 1024, CH = 675;
    var W = 8.5, D = 5.6;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Classic Raspberry Pi emerald/forest green solder mask
    ctx.fillStyle = '#267339';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle light-green PCB traces
    ctx.save();
    ctx.strokeStyle = '#318C47';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    [
      [[-3.3, -1.6], [-1.5, -1.6], [-1.0, -1.1], [0.5, -1.1]],
      [[-3.2, -0.4], [-1.8, -0.4], [-1.2, 0.2], [0.6, 0.2]],
      [[0.6, -0.8], [1.6, -0.8], [2.2, -1.4], [3.0, -1.4]],
      [[0.7, 0.3], [1.8, 0.3], [2.3, 0.9], [3.2, 0.9]],
      [[-2.5, 1.3], [-1.4, 1.3], [-0.9, 1.8], [0.8, 1.8]],
      [[-1.8, -2.2], [-1.8, -1.3]],
      [[-0.8, -2.2], [-0.8, -1.3]],
      [[0.2, -2.2], [0.2, -1.3]]
    ].forEach(function (t) {
      ctx.beginPath();
      ctx.moveTo(toX(t[0][0]), toY(t[0][1]));
      for (var i = 1; i < t.length; i++) ctx.lineTo(toX(t[i][0]), toY(t[i][1]));
      ctx.stroke();
    });
    ctx.restore();

    // 4 gold-plated M2.5 mounting hole rings (official 58×49 mm spacing)
    [
      [-3.90, -2.45], [1.90, -2.45],
      [-3.90,  2.45], [1.90,  2.45]
    ].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.22), 0, Math.PI * 2);
      ctx.fillStyle = '#D4AF37';
      ctx.fill();
      ctx.strokeStyle = '#9a7b1c';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    });

    // RUN / GLOBAL_EN 3-pin pad box
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(toX(-3.00), toY(0.55), toS(0.28), toS(0.66));
    [0.66, 0.88, 1.10].forEach(function (pz) {
      ctx.beginPath();
      ctx.arc(toX(-2.86), toY(pz), toS(0.072), 0, Math.PI * 2);
      ctx.fillStyle = '#D4AF37';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(-2.86), toY(pz), toS(0.032), 0, Math.PI * 2);
      ctx.fillStyle = '#184a26';
      ctx.fill();
    });

    // White Raspberry Pi logo (left-center below RF shield)
    var lx = toX(-2.40), ly = toY(0.02);
    ctx.save();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.ellipse(lx, ly + 10, 28, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx - 11, ly - 30, 11, 0, Math.PI * 2);
    ctx.arc(lx + 11, ly - 30, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(lx - 10, ly - 4, 8, 0, Math.PI * 2);
    ctx.arc(lx + 10, ly - 4, 8, 0, Math.PI * 2);
    ctx.arc(lx, ly + 12, 8.5, 0, Math.PI * 2);
    ctx.arc(lx - 14, ly + 16, 7.5, 0, Math.PI * 2);
    ctx.arc(lx + 14, ly + 16, 7.5, 0, Math.PI * 2);
    ctx.arc(lx, ly + 28, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Boxed GPIO label & silkscreen text
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.strokeRect(toX(-1.35), toY(-2.07), toS(0.76), toS(0.26));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('GPIO', toX(-0.97), toY(-1.94));
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Raspberry Pi 4 Model B', toX(0.50), toY(-1.95));
    ctx.font = '600 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('© Raspberry Pi 2018', toX(0.50), toY(-1.72));

    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PoE', toX(1.90), toY(-1.30));
    ctx.fillText('USB3', toX(2.15), toY(0.28));

    // Left vertical DISPLAY label
    ctx.save();
    ctx.translate(toX(-3.26), toY(0.05));
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('DISPLAY', 0, 0);
    ctx.restore();

    // RUN / GLOBAL_EN labels
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('RUN', toX(-2.62), toY(0.66));
    ctx.fillText('GLOBAL_EN', toX(-2.62), toY(1.10));

    // Center-bottom regulatory marks
    ctx.textAlign = 'center';
    ctx.font = '800 22px "Segoe UI", Arial, sans-serif';
    ctx.fillText('HDMI', toX(-0.75), toY(0.82));
    ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
    ctx.fillText('FC', toX(-1.18), toY(1.22));
    ctx.fillText('CE', toX(-0.32), toY(1.22));
    ctx.font = '600 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Made in the UK', toX(-0.75), toY(1.62));

    // Bottom & camera port labels
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('POWER IN', toX(-2.85), toY(2.05));
    ctx.fillText('HDMI0', toX(-1.45), toY(2.10));
    ctx.fillText('HDMI1', toX(-0.10), toY(2.10));
    ctx.fillText('CAMERA', toX(0.65), toY(0.54));
    ctx.fillText('A/V', toX(1.30), toY(1.60));
    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PWR', toX(-3.98), toY(1.75));
    ctx.fillText('ACT', toX(-3.98), toY(2.02));

    _rpi4TopTex = makeSharedCanvasTex(canvas);
    return _rpi4TopTex;
  }

  function getRpi4BottomTexture() {
    if (_rpi4BotTex) return _rpi4BotTex;
    var CW = 1024, CH = 675;
    var W = 8.5, D = 5.6;
    var toX = function (x) { return (1 - (x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#216331';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#2B7A3E';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(toX(-3.2), toY(-1.2)); ctx.lineTo(toX(2.4), toY(-1.2));
    ctx.moveTo(toX(-3.2), toY(0.8));  ctx.lineTo(toX(2.6), toY(0.8));
    ctx.stroke();

    function solderPad(x, z, r, sq) {
      var pr = toS(r || 0.085);
      ctx.fillStyle = '#D4AF37';
      if (sq) {
        ctx.fillRect(toX(x) - pr, toY(z) - pr, pr * 2, pr * 2);
      } else {
        ctx.beginPath();
        ctx.arc(toX(x), toY(z), pr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(toX(x), toY(z), pr * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = '#184a26';
      ctx.fill();
    }

    // 40-pin GPIO bottom solder pads (square Pin 1)
    for (var col = 0; col < 20; col++) {
      var gx = -1.00 - 9.5 * 0.254 + col * 0.254;
      solderPad(gx, -2.45 + 0.127, 0.082, col === 0); // odd row (Pin 1 square)
      solderPad(gx, -2.45 - 0.127, 0.082, false);     // even row
    }

    // PoE 2×2 solder pads
    [-0.127, 0.127].forEach(function (ox) {
      [-0.127, 0.127].forEach(function (oz) {
        solderPad(1.90 + ox, -1.72 + oz, 0.08, false);
      });
    });

    // Large Ethernet & USB mechanical anchor solder pads
    [
      [2.65, -2.25], [2.65, -1.05], [3.75, -2.25], [3.75, -1.05],
      [2.85, -0.35], [2.85,  0.85], [3.85, -0.35], [3.85,  0.85],
      [2.85,  1.25], [2.85,  2.45], [3.85,  1.25], [3.85,  2.45]
    ].forEach(function (pt) {
      solderPad(pt[0], pt[1], 0.14, false);
    });

    // Gold mounting rings
    [[-3.90, -2.45], [1.90, -2.45], [-3.90, 2.45], [1.90, 2.45]].forEach(function (h) {
      ctx.beginPath();
      ctx.arc(toX(h[0]), toY(h[1]), toS(0.22), 0, Math.PI * 2);
      ctx.fillStyle = '#D4AF37';
      ctx.fill();
    });

    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = 'bold 28px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('RASPBERRY PI 4 MODEL B', toX(-0.4), toY(-0.15));

    _rpi4BotTex = makeSharedCanvasTex(canvas);
    return _rpi4BotTex;
  }

  function buildRaspberryPi4(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 8.5);
    var h = Math.max(0.3, Number(item.sy) || 1.95);
    var d = Math.max(0.5, Number(item.sz) || 5.6);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 8.5, D = 5.6, H = 1.95;
    var pcbT = 0.15;
    var yBot = -H / 2 + 0.25; // -0.725 (0.25 cm underside clearance for MicroSD slot)
    var yTop = yBot + pcbT;   // -0.575

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Rounded-corner PCB (85 × 56 mm, corner radius 3 mm)
    var hw = W / 2, hd = D / 2, cr = 0.30;
    var shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo( hw - cr, -hd);
    shape.absarc( hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
    shape.lineTo( hw,  hd - cr);
    shape.absarc( hw - cr,  hd - cr, cr, 0, Math.PI / 2, false);
    shape.lineTo(-hw + cr,  hd);
    shape.absarc(-hw + cr,  hd - cr, cr, Math.PI / 2, Math.PI, false);
    shape.lineTo(-hw, -hd + cr);
    shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);

    var holePts = [
      [-3.90, -2.45], [1.90, -2.45],
      [-3.90,  2.45], [1.90,  2.45]
    ];
    holePts.forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.135, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 14 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#267339', mOpts({ roughness: 0.44, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Top UV silkscreen cap
    var topGeo = new THREE.ShapeGeometry(shape, 14);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + W / 2) / W, (tPos.getY(ti) + D / 2) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getRpi4TopTexture(), roughness: 0.38, metalness: 0.06
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    topCap.receiveShadow = true;
    root.add(topCap);

    // Bottom UV silkscreen cap (flipped winding)
    var botGeo = new THREE.ShapeGeometry(shape, 14);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, 1 - (bPos.getX(bi) + W / 2) / W, (bPos.getY(bi) + D / 2) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getRpi4BottomTexture(), roughness: 0.46, metalness: 0.05
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    // Gold hole plating cylinders
    var goldRingMat = makeStandardMat('#D4AF37', mOpts({ metalness: 0.85, roughness: 0.25, side: THREE.DoubleSide }), clippingPlanes);
    holePts.forEach(function (hp) {
      var ring = new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, pcbT + 0.008, 16, 1, true), goldRingMat);
      ring.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(ring);
    });

    var silverMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.84, roughness: 0.24 }), clippingPlanes);
    var goldPinMat = makeStandardMat('#e2c15a', mOpts({ metalness: 0.90, roughness: 0.20 }), clippingPlanes);
    var blkMat = makeStandardMat('#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);

    // 2. Right-edge tall ports (protruding ~0.22 cm past x = +4.25)
    // Gigabit Ethernet RJ45 (h = 1.35)
    var eth = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.35, 1.60), silverMat);
    eth.position.set(3.41, yTop + 0.675, -1.65);
    eth.castShadow = !isTrans;
    eth.receiveShadow = true;
    root.add(eth);
    var ethCav = boxMesh(0.18, 0.92, 1.18, '#101418', mOpts({ roughness: 0.9 }), clippingPlanes);
    ethCav.position.set(4.40, yTop + 0.65, -1.65);
    root.add(ethCav);
    var ethLedG = boxMesh(0.08, 0.14, 0.18, '#40c057', mOpts({ emissive: '#40c057', emissiveIntensity: 0.45 }), clippingPlanes);
    ethLedG.position.set(4.44, yTop + 1.18, -2.26);
    root.add(ethLedG);
    var ethLedA = boxMesh(0.08, 0.14, 0.18, '#fab005', mOpts({ emissive: '#fab005', emissiveIntensity: 0.4 }), clippingPlanes);
    ethLedA.position.set(4.44, yTop + 1.18, -1.04);
    root.add(ethLedA);

    function addDualUsbStack(cz, tongueColor) {
      var body = new THREE.Mesh(new THREE.BoxGeometry(1.78, 1.55, 1.34), silverMat);
      body.position.set(3.58, yTop + 0.775, cz);
      body.castShadow = !isTrans;
      body.receiveShadow = true;
      root.add(body);
      [0.42, 1.12].forEach(function (hy) {
        var cav = boxMesh(0.16, 0.50, 1.06, '#0d1014', mOpts({ roughness: 0.9 }), clippingPlanes);
        cav.position.set(4.41, yTop + hy, cz);
        root.add(cav);
        var tongue = boxMesh(0.18, 0.16, 0.88, tongueColor, mOpts({ roughness: 0.38 }), clippingPlanes);
        tongue.position.set(4.39, yTop + hy + 0.08, cz);
        root.add(tongue);
      });
    }
    addDualUsbStack(0.25, '#1971c2'); // Dual USB 3.0 (blue tongues)
    addDualUsbStack(1.85, '#212529'); // Dual USB 2.0 (black tongues)

    // 3. Top 40-pin (2×20) GPIO gold male pin header (h = 0.85) + PoE 2×2
    function addGoldHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      var base = new THREE.Mesh(new THREE.BoxGeometry(colsX * p, 0.25, rowsZ * p), blkMat);
      base.position.set(xc, yTop + 0.125, zc);
      base.castShadow = !isTrans;
      root.add(base);
      var pinGeo = new THREE.BoxGeometry(0.064, 0.85, 0.064);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var px = xc - ((colsX - 1) * p) / 2 + ix * p;
          var pz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          var pin = new THREE.Mesh(pinGeo, goldPinMat);
          pin.position.set(px, yTop + 0.425, pz);
          root.add(pin);
        }
      }
    }
    addGoldHeader(-1.00, -2.45, 20, 2);
    addGoldHeader( 1.90, -1.72,  2, 2);

    // 4. Center chips (SoC, LPDDR4 RAM, RF shield, PMIC + inductor, GbE PHY, VIA VL805)
    var socSub = boxMesh(1.48, 0.09, 1.48, '#262b33', mOpts({ roughness: 0.6 }), clippingPlanes);
    socSub.position.set(-0.80, yTop + 0.045, -0.15);
    root.add(socSub);
    var socLid = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.16, 1.30), silverMat);
    socLid.position.set(-0.80, yTop + 0.16, -0.15);
    socLid.castShadow = !isTrans;
    root.add(socLid);

    var ram = boxMesh(0.92, 0.14, 1.36, '#1d2127', mOpts({ roughness: 0.52 }), clippingPlanes);
    ram.position.set(0.55, yTop + 0.07, -0.10);
    root.add(ram);

    var rfCan = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.24, 1.08), silverMat);
    rfCan.position.set(-2.45, yTop + 0.12, -1.25);
    rfCan.castShadow = !isTrans;
    root.add(rfCan);

    var pmic = boxMesh(0.50, 0.10, 0.50, '#1d2127', mOpts({ roughness: 0.5 }), clippingPlanes);
    pmic.position.set(-2.65, yTop + 0.05, 1.45);
    root.add(pmic);
    var inductor = boxMesh(0.38, 0.18, 0.38, '#3f4650', mOpts({ roughness: 0.58 }), clippingPlanes);
    inductor.position.set(-2.05, yTop + 0.09, 1.45);
    root.add(inductor);

    var phy = boxMesh(0.58, 0.10, 0.58, '#1d2127', mOpts({ roughness: 0.5 }), clippingPlanes);
    phy.position.set(1.52, yTop + 0.05, -0.95);
    root.add(phy);

    var via = boxMesh(0.76, 0.10, 0.76, '#1d2127', mOpts({ roughness: 0.5 }), clippingPlanes);
    via.position.set(1.55, yTop + 0.05, 0.28);
    root.add(via);

    // 5. Left DSI (DISPLAY) & bottom-center vertical CSI (CAMERA) connectors
    var dsiBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 1.62), blkMat);
    dsiBody.position.set(-3.76, yTop + 0.27, 0.05);
    root.add(dsiBody);
    var dsiLatch = boxMesh(0.18, 0.58, 1.54, '#f1f5f9', mOpts({ roughness: 0.45 }), clippingPlanes);
    dsiLatch.position.set(-3.90, yTop + 0.29, 0.05);
    root.add(dsiLatch);

    var csiBody = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.54, 1.58), blkMat);
    csiBody.position.set(0.65, yTop + 0.27, 1.52);
    root.add(csiBody);
    var csiLatch = boxMesh(0.18, 0.58, 1.50, '#f1f5f9', mOpts({ roughness: 0.45 }), clippingPlanes);
    csiLatch.position.set(0.79, yTop + 0.29, 1.52);
    root.add(csiLatch);

    // 6. Bottom protruding ports: USB-C, micro-HDMI × 2, 3.5 mm A/V jack, PWR/ACT LEDs
    var usbc = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.34, 0.72), silverMat);
    usbc.position.set(-2.85, yTop + 0.17, 2.55);
    root.add(usbc);
    var usbcCav = boxMesh(0.64, 0.16, 0.08, '#101418', mOpts({ roughness: 0.9 }), clippingPlanes);
    usbcCav.position.set(-2.85, yTop + 0.17, 2.90);
    root.add(usbcCav);

    [-1.45, -0.10].forEach(function (hx) {
      var hdmi = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.60), silverMat);
      hdmi.position.set(hx, yTop + 0.14, 2.60);
      root.add(hdmi);
      var hCav = boxMesh(0.48, 0.12, 0.08, '#101418', mOpts({ roughness: 0.9 }), clippingPlanes);
      hCav.position.set(hx, yTop + 0.14, 2.89);
      root.add(hCav);
    });

    var avBody = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.62, 1.06), blkMat);
    avBody.position.set(1.30, yTop + 0.31, 2.28);
    root.add(avBody);
    var avBarrel = cylMesh(0.24, 0.24, 0.34, 16, '#2b303a', mOpts({ roughness: 0.45 }), clippingPlanes);
    avBarrel.rotation.x = Math.PI / 2;
    avBarrel.position.set(1.30, yTop + 0.31, 2.92);
    root.add(avBarrel);
    var avRing = cylMesh(0.16, 0.16, 0.05, 16, '#ced4da', mOpts({ metalness: 0.85, roughness: 0.25 }), clippingPlanes);
    avRing.rotation.x = Math.PI / 2;
    avRing.position.set(1.30, yTop + 0.31, 3.09);
    root.add(avRing);

    var pwrLed = boxMesh(0.18, 0.08, 0.12, '#ff4d4f', mOpts({ emissive: '#e03131', emissiveIntensity: 0.55 }), clippingPlanes);
    pwrLed.position.set(-3.55, yTop + 0.04, 1.75);
    root.add(pwrLed);
    var actLed = boxMesh(0.18, 0.08, 0.12, '#40c057', mOpts({ emissive: '#2f9e44', emissiveIntensity: 0.55 }), clippingPlanes);
    actLed.position.set(-3.55, yTop + 0.04, 2.02);
    root.add(actLed);

    // 7. Underside silver MicroSD card slot + protruding blue MicroSD card
    var sdSlot = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.24, 1.24), silverMat);
    sdSlot.position.set(-3.55, yBot - 0.12, 0.05);
    sdSlot.castShadow = !isTrans;
    root.add(sdSlot);
    var sdCard = boxMesh(0.36, 0.08, 0.96, '#228be6', mOpts({ roughness: 0.38, metalness: 0.1 }), clippingPlanes);
    sdCard.position.set(-4.33, yBot - 0.13, 0.05);
    root.add(sdCard);
  }

  var _ppdFrontTex = null;
  var _ppdBackTex  = null;
  var _ppdCapTex   = null;
  var _ppdStampTex = null;

  function getPpd42FrontTexture() {
    if (_ppdFrontTex) return _ppdFrontTex;
    var CW = 512, CH = 686;
    var W = 4.4, H = 5.9;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (y) { return (1 - (y + H / 2) / H) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Warm phenolic beige CEM-1 solder mask
    ctx.fillStyle = '#C7B87D';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle trace lines
    ctx.strokeStyle = '#B6A569';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(-1.4), toY(1.8)); ctx.lineTo(toX(-0.9), toY(1.8));
    ctx.moveTo(toX(-1.4), toY(1.3)); ctx.lineTo(toX(-0.9), toY(1.3));
    ctx.moveTo(toX(1.35), toY(0.9)); ctx.lineTo(toX(1.90), toY(0.9));
    ctx.lineTo(toX(1.90), toY(-1.8));
    ctx.stroke();

    // Mounting hole ring
    ctx.beginPath();
    ctx.arc(toX(1.68), toY(0.35), toS(0.31), 0, Math.PI * 2);
    ctx.fillStyle = '#D8D0A8';
    ctx.fill();
    ctx.strokeStyle = '#8F824F';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Silkscreen texts (dark brown phenolic ink)
    ctx.fillStyle = '#3B3420';
    ctx.strokeStyle = '#3B3420';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SL2', toX(-1.76), toY(2.42));
    ctx.font = 'bold 17px "Segoe UI", Arial, sans-serif';
    ctx.fillText('5', toX(-1.26), toY(1.98));
    ctx.fillText('1', toX(-1.26), toY(0.98));
    ctx.save();
    ctx.translate(toX(-1.24), toY(1.48));
    ctx.rotate(-Math.PI / 2);
    ctx.font = 'bold 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CN1', 0, 0);
    ctx.restore();

    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('VR', toX(-0.22), toY(1.18));

    ctx.lineWidth = 2.2;
    ctx.strokeRect(toX(1.66), toY(1.56), toS(0.42), toS(0.22));
    ctx.font = 'bold 15px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PbF', toX(1.87), toY(1.45));
    ctx.fillText('RoHS', toX(1.87), toY(1.18));
    ctx.fillText('SL1', toX(1.87), toY(0.90));

    ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('SH', toX(1.70), toY(-0.14));

    // Unpopulated C8 capacitor footprint
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(toX(1.70), toY(-2.06), toS(0.24), 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(59, 52, 32, 0.25)';
    ctx.beginPath();
    ctx.arc(toX(1.70), toY(-2.06), toS(0.24), Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = '#3B3420';
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('C8', toX(1.70), toY(-2.46));
    ctx.fillText('5', toX(2.04), toY(-2.70));

    _ppdFrontTex = makeSharedCanvasTex(canvas);
    return _ppdFrontTex;
  }

  function getPpd42BackTexture() {
    if (_ppdBackTex) return _ppdBackTex;
    var CW = 512, CH = 686;
    var W = 4.4, H = 5.9;
    // Looking at back (-Z): +X is left, -X is right
    var toX = function (x) { return (1 - (x + W / 2) / W) * CW; };
    var toY = function (y) { return (1 - (y + H / 2) / H) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    // Classic green solder mask rear side
    ctx.fillStyle = '#2D6E3E';
    ctx.fillRect(0, 0, CW, CH);

    // Copper traces
    ctx.strokeStyle = '#3D8C51';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    [
      [[-1.8, 1.8], [-0.4, 1.8], [0.0, 1.4], [0.0, 0.3]],
      [[-1.8, 1.5], [-0.6, 1.5], [-0.2, 1.1], [-0.2, 0.3]],
      [[-1.8, 1.2], [-0.9, 1.2], [-0.4, 0.7], [-0.4, -0.5]],
      [[-0.8, 0.2], [-0.8, -1.2], [0.8, -1.2], [0.8, -2.0]],
      [[0.4, 0.4], [1.2, 0.4], [1.2, -1.5], [-0.2, -1.5]]
    ].forEach(function (t) {
      ctx.beginPath();
      ctx.moveTo(toX(t[0][0]), toY(t[0][1]));
      for (var i = 1; i < t.length; i++) ctx.lineTo(toX(t[i][0]), toY(t[i][1]));
      ctx.stroke();
    });

    function pad(x, y, r) {
      ctx.beginPath();
      ctx.arc(toX(x), toY(y), toS(r || 0.08), 0, Math.PI * 2);
      ctx.fillStyle = '#cfd6de';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(x), toY(y), toS((r || 0.08) * 0.4), 0, Math.PI * 2);
      ctx.fillStyle = '#495057';
      ctx.fill();
    }

    // CN1 solder pads
    for (var i = 0; i < 5; i++) pad(-1.76, 1.98 - i * 0.25, 0.085);
    // VR & Cap solder pads
    [[-0.75, 2.15], [-0.55, 2.00], [-0.75, 1.85], [-0.75, 1.35], [-0.55, 1.20], [-0.75, 1.05]].forEach(function (p) { pad(p[0], p[1], 0.075); });
    pad(-0.18, 2.40, 0.085);
    pad( 0.06, 2.40, 0.085);

    // Mounting hole ring
    ctx.beginPath();
    ctx.arc(toX(1.68), toY(0.35), toS(0.31), 0, Math.PI * 2);
    ctx.fillStyle = '#cfd6de';
    ctx.fill();

    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SHINYEI PPD42', toX(0), toY(-2.05));

    _ppdBackTex = makeSharedCanvasTex(canvas);
    return _ppdBackTex;
  }

  function getPpd42CapTexture() {
    if (_ppdCapTex) return _ppdCapTex;
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1F4E46';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#d8e0e8';
    ctx.fillRect(0, 0, 38, 128);
    ctx.fillStyle = '#e9ecef';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('SUNCON', 146, 36);
    ctx.font = 'bold 20px monospace';
    ctx.fillText('100µF 16V', 146, 72);
    _ppdCapTex = makeSharedCanvasTex(canvas);
    return _ppdCapTex;
  }

  function getPpd42StampTexture() {
    if (_ppdStampTex) return _ppdStampTex;
    var canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#15181C';
    ctx.fillRect(0, 0, 128, 256);
    ctx.strokeStyle = '#3A404A';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 116, 244);
    ctx.save();
    ctx.translate(64, 128);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#6C757D';
    ctx.font = '800 48px "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PPD42', 0, 0);
    ctx.restore();
    _ppdStampTex = makeSharedCanvasTex(canvas);
    return _ppdStampTex;
  }

  function buildPPD42NS(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 4.4);
    var h = Math.max(0.5, Number(item.sy) || 5.9);
    var d = Math.max(0.3, Number(item.sz) || 1.6);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 4.4, H = 5.9, D = 1.6;
    var pcbT = 0.10;
    var zBack = -D / 2;       // -0.80
    var zFront = zBack + pcbT; // -0.70

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. PCB (44 × 59 × 1.0 mm) with Ø 4.5 mm mounting hole at (1.68, 0.35)
    var hw = W / 2, hh = H / 2;
    var pcbShape = new THREE.Shape();
    pcbShape.moveTo(-hw, -hh);
    pcbShape.lineTo( hw, -hh);
    pcbShape.lineTo( hw,  hh);
    pcbShape.lineTo(-hw,  hh);
    pcbShape.closePath();
    var mHole = new THREE.Path();
    mHole.absarc(1.68, 0.35, 0.225, 0, Math.PI * 2, true);
    pcbShape.holes.push(mHole);

    var pcbGeo = new THREE.ExtrudeGeometry(pcbShape, { depth: pcbT, bevelEnabled: false, curveSegments: 16 });
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#B2A268', mOpts({ roughness: 0.62, metalness: 0.04 }), clippingPlanes));
    pcbMesh.position.z = zBack;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Front beige phenolic silkscreen face (+Z)
    var fGeo = new THREE.ShapeGeometry(pcbShape, 16);
    var fPos = fGeo.attributes.position, fUv = fGeo.attributes.uv;
    for (var fi = 0; fi < fPos.count; fi++) {
      fUv.setXY(fi, (fPos.getX(fi) + hw) / W, (fPos.getY(fi) + hh) / H);
    }
    fUv.needsUpdate = true;
    var fCap = new THREE.Mesh(fGeo, makeStandardMat('#ffffff', mOpts({
      map: getPpd42FrontTexture(), roughness: 0.56, metalness: 0.02
    }), clippingPlanes));
    fCap.position.z = zFront + 0.004;
    root.add(fCap);

    // Back green solder mask face (-Z, flipped winding)
    var bGeo = new THREE.ShapeGeometry(pcbShape, 16);
    var bPos = bGeo.attributes.position, bUv = bGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, 1 - (bPos.getX(bi) + hw) / W, (bPos.getY(bi) + hh) / H);
    }
    bUv.needsUpdate = true;
    if (bGeo.index) {
      var idx = bGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      bGeo.index.needsUpdate = true;
    }
    bGeo.computeVertexNormals();
    var bCap = new THREE.Mesh(bGeo, makeStandardMat('#ffffff', mOpts({
      map: getPpd42BackTexture(), roughness: 0.44, metalness: 0.08
    }), clippingPlanes));
    bCap.position.z = zBack - 0.004;
    root.add(bCap);

    // Mounting hole plating cylinder
    var ring = new THREE.Mesh(
      new THREE.CylinderGeometry(0.227, 0.227, pcbT + 0.008, 16, 1, true),
      makeStandardMat('#cfd6de', mOpts({ metalness: 0.72, roughness: 0.3, side: THREE.DoubleSide }), clippingPlanes)
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(1.68, 0.35, zBack + pcbT / 2);
    root.add(ring);

    // Rear-side 16-pin black SOIC IC + SMD resistors + through-hole lead pin tips
    var metalMat = makeStandardMat('#cfd6de', mOpts({ metalness: 0.85, roughness: 0.24 }), clippingPlanes);
    var rearIc = boxMesh(0.46, 0.96, 0.14, '#1d2127', mOpts({ roughness: 0.5 }), clippingPlanes);
    rearIc.position.set(-0.20, -0.35, zBack - 0.07);
    root.add(rearIc);
    for (var li = 0; li < 8; li++) {
      var ly = -0.35 - 3.5 * 0.11 + li * 0.11;
      [-0.27, 0.27].forEach(function (ox) {
        var leg = boxMesh(0.12, 0.04, 0.04, '#d8e0e8', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
        leg.position.set(-0.20 + ox, ly, zBack - 0.02);
        root.add(leg);
      });
    }
    for (var ri = 0; ri < 5; ri++) {
      var tip = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.024, 0.12, 8), metalMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(-1.76, 1.98 - ri * 0.25, zBack - 0.06);
      root.add(tip);
    }

    // 2. Black Optical Chamber Housing (15 mm tall, subtle mid-height chamfer)
    // Shape uses local (x, y) matching front view (+Y up, +X right)
    var hShape = new THREE.Shape();
    hShape.moveTo(-2.20,  0.68);
    hShape.lineTo(-0.22,  0.68);
    hShape.lineTo(-0.02,  0.90);
    hShape.lineTo( 1.32,  1.05);
    hShape.lineTo( 1.28,  0.90);
    hShape.lineTo( 1.28, -0.32);
    hShape.lineTo( 1.86, -0.32);
    hShape.lineTo( 1.86, -1.46);
    hShape.lineTo( 1.28, -1.46);
    hShape.lineTo( 1.28, -2.95);
    hShape.lineTo(-0.26, -2.95);
    hShape.lineTo(-0.26, -2.62);
    hShape.lineTo(-1.50, -2.62);
    hShape.lineTo(-1.50, -2.95);
    hShape.lineTo(-2.20, -2.95);
    hShape.closePath();

    var blkMat = makeStandardMat('#1B1E23', mOpts({ roughness: 0.62, metalness: 0.06 }), clippingPlanes);
    var blkDarkMat = makeStandardMat('#0B0D10', mOpts({ roughness: 0.88 }), clippingPlanes);
    var blkMidGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.78, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 1
    });
    var blkMid = new THREE.Mesh(blkMidGeo, blkMat);
    blkMid.position.z = zFront + 0.04;
    blkMid.castShadow = !isTrans;
    blkMid.receiveShadow = true;
    root.add(blkMid);

    var blkTopGeo = new THREE.ExtrudeGeometry(hShape, {
      depth: 0.60, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.03, bevelSegments: 1
    });
    var blkTop = new THREE.Mesh(blkTopGeo, blkMat);
    blkTop.position.z = zFront + 0.84;
    blkTop.castShadow = !isTrans;
    blkTop.receiveShadow = true;
    root.add(blkTop);

    // Front molded details at z ≈ +0.80
    var zFace = zFront + 1.50;
    var chamber = new THREE.Mesh(new THREE.BoxGeometry(2.15, 1.48, 0.08), blkDarkMat);
    chamber.position.set(-0.08, -0.24, zFace - 0.02);
    root.add(chamber);
    var baffle = boxMesh(1.96, 0.18, 0.10, '#252A32', mOpts({ roughness: 0.6 }), clippingPlanes);
    baffle.rotation.z = 0.44;
    baffle.position.set(-0.08, -0.22, zFace);
    root.add(baffle);

    var ventL = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.94, 0.06), blkDarkMat);
    ventL.position.set(-1.82, -0.06, zFace - 0.01);
    root.add(ventL);
    var ventR = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.90, 0.06), blkDarkMat);
    ventR.position.set(1.56, -0.90, zFace - 0.01);
    root.add(ventR);

    var lensBoss = cylMesh(0.22, 0.24, 0.08, 16, '#252A32', mOpts({ roughness: 0.52 }), clippingPlanes);
    lensBoss.rotation.x = Math.PI / 2;
    lensBoss.position.set(-0.72, -1.32, zFace + 0.01);
    root.add(lensBoss);
    var lensGlass = cylMesh(0.13, 0.13, 0.09, 16, '#0B0D10', mOpts({ roughness: 0.2, metalness: 0.4 }), clippingPlanes);
    lensGlass.rotation.x = Math.PI / 2;
    lensGlass.position.set(-0.72, -1.32, zFace + 0.02);
    root.add(lensGlass);

    var diam = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.06), blkDarkMat);
    diam.rotation.z = Math.PI / 4;
    diam.position.set(0.04, -1.70, zFace - 0.01);
    root.add(diam);

    var stampMat = makeStandardMat('#ffffff', mOpts({ map: getPpd42StampTexture(), roughness: 0.65 }), clippingPlanes);
    var stampPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.06), stampMat);
    stampPlate.position.set(0.88, -1.94, zFace + 0.012);
    root.add(stampPlate);

    // 3. Top-right angled brushed silver metal shield (height 15 mm, protrudes ~6.5 mm above PCB top y=+2.95)
    var sShape = new THREE.Shape();
    sShape.moveTo( 0.99, 3.60);
    sShape.lineTo( 2.02, 3.60);
    sShape.lineTo( 2.31, 3.30);
    sShape.lineTo( 2.31, 2.42);
    sShape.lineTo( 1.43, 1.24);
    sShape.lineTo(-0.04, 0.89);
    sShape.lineTo(-0.10, 1.54);
    sShape.closePath();
    var shieldGeo = new THREE.ExtrudeGeometry(sShape, {
      depth: 1.46, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 1
    });
    var shieldMat = makeStandardMat('#C8CFD6', mOpts({ metalness: 0.78, roughness: 0.28 }), clippingPlanes);
    var shield = new THREE.Mesh(shieldGeo, shieldMat);
    shield.position.z = zFront + 0.01;
    shield.castShadow = !isTrans;
    shield.receiveShadow = true;
    root.add(shield);

    // 4. White 5-pin right-angle shrouded CN1 connector (left edge)
    var cn1Body = boxMesh(0.72, 1.46, 0.72, '#F2F4F7', mOpts({ roughness: 0.45 }), clippingPlanes);
    cn1Body.position.set(-1.78, 1.48, zFront + 0.36);
    root.add(cn1Body);
    var cn1Cav = boxMesh(0.18, 1.24, 0.46, '#2b303a', mOpts({ roughness: 0.85 }), clippingPlanes);
    cn1Cav.position.set(-2.08, 1.48, zFront + 0.36);
    root.add(cn1Cav);
    for (var pi = 0; pi < 5; pi++) {
      var mPin = boxMesh(0.36, 0.064, 0.064, '#d8e0e8', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
      mPin.position.set(-2.14, 1.98 - pi * 0.25, zFront + 0.36);
      root.add(mPin);
    }

    // 5. Two blue square trimmers (VR, height ~5 mm) with yellow + rotors
    [2.08, 1.28].forEach(function (vy) {
      var vr = boxMesh(0.68, 0.68, 0.50, '#1875D1', mOpts({ roughness: 0.42 }), clippingPlanes);
      vr.position.set(-0.74, vy, zFront + 0.25);
      root.add(vr);
      var rotor = cylMesh(0.19, 0.19, 0.06, 16, '#EBD834', mOpts({ roughness: 0.4 }), clippingPlanes);
      rotor.rotation.x = Math.PI / 2;
      rotor.position.set(-0.74, vy, zFront + 0.52);
      root.add(rotor);
      var slot1 = boxMesh(0.24, 0.05, 0.04, '#99820B', mOpts({ roughness: 0.6 }), clippingPlanes);
      slot1.position.set(-0.74, vy, zFront + 0.555);
      root.add(slot1);
      var slot2 = boxMesh(0.05, 0.24, 0.04, '#99820B', mOpts({ roughness: 0.6 }), clippingPlanes);
      slot2.position.set(-0.74, vy, zFront + 0.555);
      root.add(slot2);
    });

    // 6. Dark teal cylindrical electrolytic capacitor (SUNCON 100µF 16V, Ø 6.5 mm × 12 mm)
    var capBodyMat = makeStandardMat('#ffffff', mOpts({ map: getPpd42CapTexture(), roughness: 0.35, metalness: 0.12 }), clippingPlanes);
    var capTopMat = makeStandardMat('#CFD6DD', mOpts({ metalness: 0.85, roughness: 0.22 }), clippingPlanes);
    var capCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.325, 0.325, 1.20, 20), [capBodyMat, capTopMat, capTopMat]);
    capCyl.rotation.x = Math.PI / 2;
    capCyl.position.set(-0.06, 2.40, zFront + 0.60);
    capCyl.castShadow = !isTrans;
    root.add(capCyl);
  }

  var _pmg7FrontTex    = null;
  var _pmg7BackTex     = null;
  var _pmg7AdpFrontTex = null;
  var _pmg7AdpBackTex  = null;

  function getPmg7FrontTexture() {
    if (_pmg7FrontTex) return _pmg7FrontTex;
    var CW = 512, CH = 392;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    var grad = ctx.createLinearGradient(0, 0, CW, CH);
    grad.addColorStop(0.0, '#26B8E6');
    grad.addColorStop(0.35, '#0A7BB8');
    grad.addColorStop(0.75, '#076399');
    grad.addColorStop(1.0, '#04416B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle brushed highlight streak
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, 28, CW, 42);

    // Bottom-right white barcode sticker
    var sx = 216, sy = 258, sw = 270, sh = 114;
    ctx.fillStyle = '#F2F4F7';
    ctx.strokeStyle = '#CFD6DF';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(sx + 8, sy); ctx.lineTo(sx + sw - 8, sy); ctx.quadraticCurveTo(sx + sw, sy, sx + sw, sy + 8);
    ctx.lineTo(sx + sw, sy + sh - 8); ctx.quadraticCurveTo(sx + sw, sy + sh, sx + sw - 8, sy + sh);
    ctx.lineTo(sx + 8, sy + sh); ctx.quadraticCurveTo(sx, sy + sh, sx, sy + sh - 8);
    ctx.lineTo(sx, sy + 8); ctx.quadraticCurveTo(sx, sy, sx + 8, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#16191e';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('PM-G7', sx + 16, sy + 20);

    var barW = [4,3,6,2,3,5,2,4,2,3,7,3,2,5,3,2,4,6,2,3,2,5,2,6,3,4,2,5,2,4,2,3,6,2,4];
    var bx = sx + 16;
    for (var i = 0; i < barW.length && bx < sx + sw - 18; i++) {
      if (i % 2 === 0) ctx.fillRect(bx, sy + 36, barW[i], 46);
      bx += barW[i] + 3;
    }

    ctx.textAlign = 'center';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('G7XBYZYP8EA2400055', sx + sw / 2, sy + 98);

    _pmg7FrontTex = makeSharedCanvasTex(canvas);
    return _pmg7FrontTex;
  }

  function getPmg7BackTexture() {
    if (_pmg7BackTex) return _pmg7BackTex;
    var CW = 512, CH = 392;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    var grad = ctx.createLinearGradient(0, 0, CW, CH);
    grad.addColorStop(0.0, '#1FA6D6');
    grad.addColorStop(0.5, '#0973AD');
    grad.addColorStop(1.0, '#043E66');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle dark recessed mating slot for green adapter (rear view upper-left = front upper-right)
    ctx.fillStyle = '#14181D';
    ctx.fillRect(42, 34, 118, 42);
    ctx.strokeStyle = '#032A45';
    ctx.lineWidth = 3;
    ctx.strokeRect(42, 34, 118, 42);

    _pmg7BackTex = makeSharedCanvasTex(canvas);
    return _pmg7BackTex;
  }

  function getPmg7AdapterFrontTexture() {
    if (_pmg7AdpFrontTex) return _pmg7AdpFrontTex;
    var CW = 256, CH = 242;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1C8247';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#279E59';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(30, 36); ctx.lineTo(30, 86);
    ctx.moveTo(64, 36); ctx.lineTo(64, 86);
    ctx.moveTo(98, 36); ctx.lineTo(98, 86);
    ctx.moveTo(132, 36); ctx.lineTo(132, 86);
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('P3', 176, 24);

    ctx.font = 'bold 13px "Segoe UI", Arial, sans-serif';
    ctx.fillText('GND', 28, 60);
    ctx.fillText('VCC', 64, 60);
    ctx.fillText('RX',  98, 60);
    ctx.fillText('TX',  132, 60);

    ['VCC','GND','SET','RX','TX','RST'].forEach(function (t, i) {
      ctx.font = 'bold 12px "Segoe UI", Arial, sans-serif';
      ctx.fillText(t, 182, 74 + i * 21);
    });
    ctx.font = '800 18px "Segoe UI", Arial, sans-serif';
    ctx.fillText('P2', 184, 212);

    _pmg7AdpFrontTex = makeSharedCanvasTex(canvas);
    return _pmg7AdpFrontTex;
  }

  function getPmg7AdapterBackTexture() {
    if (_pmg7AdpBackTex) return _pmg7AdpBackTex;
    var CW = 256, CH = 242;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#17703D';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#248F52';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(124, 30); ctx.lineTo(124, 120); ctx.lineTo(68, 176);
    ctx.moveTo(158, 30); ctx.lineTo(158, 130); ctx.lineTo(108, 180);
    ctx.moveTo(192, 30); ctx.lineTo(192, 110);
    ctx.moveTo(226, 30); ctx.lineTo(226, 120);
    ctx.stroke();

    // 4 upper solder pads for P3 (mirrored horizontally on rear)
    [124, 158, 192, 226].forEach(function (px) {
      ctx.beginPath();
      ctx.arc(px, 24, 9, 0, Math.PI * 2);
      ctx.fillStyle = '#cfd6de';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(px, 24, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#495057';
      ctx.fill();
    });

    // 2 silver via holes
    [[86, 98], [148, 168]].forEach(function (v) {
      ctx.beginPath();
      ctx.arc(v[0], v[1], 7, 0, Math.PI * 2);
      ctx.fillStyle = '#cfd6de';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(v[0], v[1], 2.8, 0, Math.PI * 2);
      ctx.fillStyle = '#0E4D29';
      ctx.fill();
    });

    _pmg7AdpBackTex = makeSharedCanvasTex(canvas);
    return _pmg7AdpBackTex;
  }

  function buildPMG7(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 4.7);
    var h = Math.max(0.3, Number(item.sy) || 1.2);
    var d = Math.max(0.5, Number(item.sz) || 3.6);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 4.7, H = 1.2, D = 3.6;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Two-piece anodized cyan-blue metallic clamshell body (47 × 36 × 12 mm)
    var blueMat = makeStandardMat('#0B7DBB', mOpts({ metalness: 0.72, roughness: 0.28 }), clippingPlanes);
    var blkMat  = makeStandardMat('#14181D', mOpts({ roughness: 0.62, metalness: 0.08 }), clippingPlanes);
    var darkMat = makeStandardMat('#090b0e', mOpts({ roughness: 0.9 }), clippingPlanes);
    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.88, roughness: 0.22 }), clippingPlanes);

    var upperHalf = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.56, D), blueMat);
    upperHalf.position.y = 0.30;
    upperHalf.castShadow = !isTrans;
    upperHalf.receiveShadow = true;
    root.add(upperHalf);

    var lowerHalf = new THREE.Mesh(new THREE.BoxGeometry(W - 0.16, 0.56, D), blueMat);
    lowerHalf.position.y = -0.30;
    lowerHalf.castShadow = !isTrans;
    lowerHalf.receiveShadow = true;
    root.add(lowerHalf);

    // Crisp dark horizontal center seam groove between upper & lower clamshell
    var seam = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, 0.05, D + 0.015), darkMat);
    root.add(seam);

    // Front (+Y) barcode texture & rear (-Y) clean anodized metal plate
    var fPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.16, D),
      makeStandardMat('#ffffff', mOpts({ map: getPmg7FrontTexture(), metalness: 0.32, roughness: 0.36 }), clippingPlanes)
    );
    fPlate.rotation.x = -Math.PI / 2;
    fPlate.position.y = 0.585;
    root.add(fPlate);

    var bPlate = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.16, D),
      makeStandardMat('#ffffff', mOpts({ map: getPmg7BackTexture(), metalness: 0.55, roughness: 0.32 }), clippingPlanes)
    );
    bPlate.rotation.x = Math.PI / 2;
    bPlate.position.y = -0.585;
    root.add(bPlate);

    // Thin black plastic side end caps (~1.2 mm thick) on left (-X) and right (+X)
    var capL = new THREE.Mesh(new THREE.BoxGeometry(0.12, H - 0.04, D), blkMat);
    capL.position.x = -W / 2 + 0.06;
    capL.castShadow = !isTrans;
    root.add(capL);
    var capR = new THREE.Mesh(new THREE.BoxGeometry(0.12, H - 0.04, D), blkMat);
    capR.position.x = W / 2 - 0.06;
    capR.castShadow = !isTrans;
    root.add(capR);

    // 4 symmetric small black square locking recesses on back long +Z side
    [-1.68, 1.68].forEach(function (lx) {
      [-0.24, 0.24].forEach(function (ly) {
        var notch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.04), darkMat);
        notch.position.set(lx, ly, D / 2 + 0.01);
        root.add(notch);
      });
    });

    // Real-photo asymmetric square locking recesses on front/jumper -Z side
    [
      [ 2.06,  0.13, 0.15, 0.15], // upper-left (below slim slot left edge)
      [-2.02,  0.25, 0.16, 0.16], // upper-right (right of fan opening)
      [ 0.10, -0.22, 0.16, 0.16], // lower-center
      [-2.02, -0.19, 0.16, 0.16]  // lower-right (aligned below upper-right)
    ].forEach(function (n) {
      var fn = new THREE.Mesh(new THREE.BoxGeometry(n[2], n[3], 0.02), darkMat);
      fn.position.set(n[0], n[1], -D / 2 - 0.008);
      root.add(fn);
    });

    // Air intake/exhaust holes on the -Z blue metallic face (same face as green adapter P3 jumper pins)
    function makeStadiumShape(sw, sh) {
      var r = sh / 2;
      var hw = Math.max(0, sw / 2 - r);
      var s = new THREE.Shape();
      s.moveTo(-hw, -r);
      s.lineTo(hw, -r);
      s.absarc(hw, 0, r, -Math.PI / 2, Math.PI / 2, false);
      s.lineTo(-hw, r);
      s.absarc(-hw, 0, r, Math.PI / 2, Math.PI * 1.5, false);
      return s;
    }

    var rimMat    = makeStandardMat('#042a40', mOpts({ metalness: 0.45, roughness: 0.45 }), clippingPlanes);
    var cavMat    = makeStandardMat('#050709', mOpts({ roughness: 0.95, metalness: 0.0 }), clippingPlanes);
    var baffleMat = makeStandardMat('#1d242c', mOpts({ roughness: 0.65, metalness: 0.12 }), clippingPlanes);
    var vaneMat   = makeStandardMat('#1d232b', mOpts({ roughness: 0.55, metalness: 0.15 }), clippingPlanes);

    // Left slim rounded horizontal slot (upper-left, directly above P3 jumper wire area)
    var slotRim = new THREE.Mesh(new THREE.ShapeGeometry(makeStadiumShape(1.09, 0.23), 12), rimMat);
    slotRim.rotation.y = Math.PI;
    slotRim.position.set(1.38, 0.30, -D / 2 - 0.004);
    root.add(slotRim);

    var slotCav = new THREE.Mesh(new THREE.ShapeGeometry(makeStadiumShape(1.03, 0.17), 12), cavMat);
    slotCav.rotation.y = Math.PI;
    slotCav.position.set(1.38, 0.30, -D / 2 - 0.009);
    root.add(slotCav);

    var slotBaffle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.032, 0.012), baffleMat);
    slotBaffle.position.set(1.38, 0.30, -D / 2 - 0.010);
    root.add(slotBaffle);

    // Right larger rectangular micro-fan opening (upper-right) with 3 angled internal impeller vanes
    var fanRim = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.43, 0.012), rimMat);
    fanRim.position.set(-1.27, 0.31, -D / 2 - 0.004);
    root.add(fanRim);

    var fanCav = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.38, 0.016), cavMat);
    fanCav.position.set(-1.27, 0.31, -D / 2 - 0.008);
    root.add(fanCav);

    [-1.52, -1.27, -1.02].forEach(function (vx) {
      var vane = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.34, 0.014), vaneMat);
      vane.position.set(vx, 0.31, -D / 2 - 0.012);
      vane.rotation.y = 0.28;
      vane.rotation.z = 0.08;
      root.add(vane);
    });

    // 2. Green adapter PCB (19 × 18 × 1.6 mm) mounted at rear top-right
    // Protrudes ~6.8 mm past -Z (-1.80 -> -2.48) and ~7.5 mm past +X (+2.35 -> +3.10)
    var adpW = 1.90, adpT = 0.16, adpD = 1.80;
    var adpCx = 2.15, adpCy = -0.44, adpCz = -1.58;
    var adpSlab = boxMesh(adpW, adpT, adpD, '#1C8247', mOpts({ roughness: 0.45, metalness: 0.08 }), clippingPlanes);
    adpSlab.position.set(adpCx, adpCy, adpCz);
    root.add(adpSlab);

    var adpTop = new THREE.Mesh(
      new THREE.PlaneGeometry(adpW, adpD),
      makeStandardMat('#ffffff', mOpts({ map: getPmg7AdapterFrontTexture(), roughness: 0.4 }), clippingPlanes)
    );
    adpTop.rotation.x = -Math.PI / 2;
    adpTop.position.set(adpCx, adpCy + adpT / 2 + 0.004, adpCz);
    root.add(adpTop);

    var adpBot = new THREE.Mesh(
      new THREE.PlaneGeometry(adpW, adpD),
      makeStandardMat('#ffffff', mOpts({ map: getPmg7AdapterBackTexture(), roughness: 0.46 }), clippingPlanes)
    );
    adpBot.rotation.x = Math.PI / 2;
    adpBot.position.set(adpCx, adpCy - adpT / 2 - 0.004, adpCz);
    root.add(adpBot);

    // Small black mating bridge connecting adapter to blue body rear slot
    var bridge = boxMesh(0.95, 0.24, 0.36, '#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);
    bridge.position.set(1.68, adpCy + 0.16, -1.48);
    root.add(bridge);

    // Top P3 1×4 straight male header (silver pins extending ~8.5 mm along -Z)
    var p3Base = boxMesh(1.02, 0.25, 0.25, '#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);
    p3Base.position.set(1.78, adpCy + adpT / 2 + 0.125, -2.35);
    root.add(p3Base);
    for (var p3i = 0; p3i < 4; p3i++) {
      var p3x = 1.78 - 1.5 * 0.254 + p3i * 0.254;
      var p3Pin = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.064, 0.85), metalMat);
      p3Pin.position.set(p3x, adpCy + adpT / 2 + 0.125, -2.90);
      root.add(p3Pin);
    }

    // Right P2 white SMD shrouded socket + 8 tiny silver SMD leads along -X
    var p2Sock = boxMesh(0.28, 0.32, 1.18, '#F1F3F6', mOpts({ roughness: 0.45 }), clippingPlanes);
    p2Sock.position.set(adpCx + adpW / 2 - 0.16, adpCy + adpT / 2 + 0.16, adpCz + 0.08);
    root.add(p2Sock);
    var p2Cav = boxMesh(0.08, 0.18, 1.00, '#2b303a', mOpts({ roughness: 0.85 }), clippingPlanes);
    p2Cav.position.set(adpCx + adpW / 2 - 0.02, adpCy + adpT / 2 + 0.16, adpCz + 0.08);
    root.add(p2Cav);
    for (var si = 0; si < 8; si++) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.055), metalMat);
      leg.position.set(adpCx + adpW / 2 - 0.34, adpCy + adpT / 2 + 0.02, adpCz - 0.36 + si * 0.125);
      root.add(leg);
    }
  }

  var _hc06FrontTex    = null;
  var _hc06BackTex     = null;
  var _hc06DaughterTex = null;
  var _hc06SocTex      = null;

  function getHc06FrontTexture() {
    if (_hc06FrontTex) return _hc06FrontTex;
    var CW = 512, CH = 222;
    var W = 3.7, D = 1.6;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#103778';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#1E54AD';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(toX(0.85), toY(-0.38)); ctx.lineTo(toX(1.65), toY(-0.38));
    ctx.moveTo(toX(0.85), toY(-0.12)); ctx.lineTo(toX(1.65), toY(-0.12));
    ctx.moveTo(toX(0.85), toY( 0.13)); ctx.lineTo(toX(1.65), toY( 0.13));
    ctx.moveTo(toX(0.85), toY( 0.38)); ctx.lineTo(toX(1.65), toY( 0.38));
    ctx.stroke();

    // Small white S, C silkscreen markings
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px "Segoe UI", Arial, sans-serif';
    ctx.fillText('S', toX(1.06), toY(-0.62));
    ctx.fillText('C', toX(1.30), toY(-0.62));

    // White square outline around top unpopulated EN hole + silver pad rings
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2;
    ctx.strokeRect(toX(1.57), toY(-0.76), toS(0.26), toS(0.25));
    [-0.635, 0.635].forEach(function (hz) {
      ctx.beginPath();
      ctx.arc(toX(1.70), toY(hz), toS(0.088), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
    });

    _hc06FrontTex = makeSharedCanvasTex(canvas);
    return _hc06FrontTex;
  }

  function getHc06BackTexture() {
    if (_hc06BackTex) return _hc06BackTex;
    var CW = 512, CH = 222;
    var W = 3.7, D = 1.6;
    // Flip top-to-bottom (around X axis) so pins stay RIGHT:
    // +Z (STATE) maps to TOP (cy=0), -Z (EN) maps to BOTTOM (cy=CH)
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((D / 2 - z) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#103778';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle light-blue copper traces
    ctx.strokeStyle = '#1B4FA3';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(toX(-1.2), toY(0.3)); ctx.lineTo(toX(0.9), toY(0.3)); ctx.lineTo(toX(1.3), toY(0.635));
    ctx.moveTo(toX(-0.9), toY(-0.3)); ctx.lineTo(toX(1.0), toY(-0.3)); ctx.lineTo(toX(1.3), toY(-0.381));
    ctx.stroke();

    // Right edge solder pads (EN/STATE empty holes + 4 middle pin solder pads)
    [0.635, 0.381, 0.127, -0.127, -0.381, -0.635].forEach(function (hz) {
      ctx.beginPath();
      ctx.arc(toX(1.70), toY(hz), toS(0.088), 0, Math.PI * 2);
      ctx.fillStyle = '#d8e0e8';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(toX(1.70), toY(hz), toS(0.036), 0, Math.PI * 2);
      ctx.fillStyle = '#09204A';
      ctx.fill();
    });

    // Classic white serif silkscreen markings matching real ZS-040 backside
    ctx.fillStyle = '#f8fafc';
    ctx.textBaseline = 'middle';

    ctx.textAlign = 'center';
    ctx.font = 'bold 20px Georgia, "Times New Roman", serif';
    ctx.fillText('LEVEL:3.3V', toX(-0.15), toY(0.30));
    ctx.font = 'bold 18px Georgia, "Times New Roman", serif';
    ctx.fillText('Power:3.6V—6V', toX(-0.15), toY(-0.18));
    ctx.font = 'bold 16px Georgia, "Times New Roman", serif';
    ctx.fillText('ZS-040', toX(-0.10), toY(-0.56));

    // Right-edge labels (flipped top-to-bottom with pins RIGHT):
    // STATE (top) → RXD → TXD → GND → VCC → EN (bottom)
    ctx.textAlign = 'right';
    ctx.font = 'bold 14px Georgia, "Times New Roman", serif';
    [
      { z:  0.635, t: '→ STATE' },
      { z:  0.381, t: '← RXD'   },
      { z:  0.127, t: '→ TXD'   },
      { z: -0.127, t: '← GND'   },
      { z: -0.381, t: '← VCC'   },
      { z: -0.635, t: '← EN'    }
    ].forEach(function (lbl) {
      ctx.fillText(lbl.t, toX(1.52), toY(lbl.z));
    });

    _hc06BackTex = makeSharedCanvasTex(canvas);
    return _hc06BackTex;
  }

  function getHc06DaughterTexture() {
    if (_hc06DaughterTex) return _hc06DaughterTex;
    var CW = 512, CH = 246;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#1D6B42';
    ctx.fillRect(0, 0, CW, CH);

    // 2.4 GHz silver meander PCB pattern antenna on left end
    ctx.strokeStyle = '#DCE3EC';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'miter';
    ctx.lineCap = 'square';
    ctx.beginPath();
    ctx.moveTo(22, 212);
    ctx.lineTo(22, 34);
    ctx.lineTo(42, 34);
    ctx.lineTo(42, 198);
    ctx.lineTo(62, 198);
    ctx.lineTo(62, 34);
    ctx.lineTo(82, 34);
    ctx.lineTo(82, 198);
    ctx.lineTo(102, 198);
    ctx.lineTo(102, 68);
    ctx.stroke();

    // Castellated silver solder pads (13 top, 13 bottom, 8 right)
    ctx.fillStyle = '#d8e0e8';
    for (var i = 0; i < 13; i++) {
      var px = 122 + i * 30;
      ctx.beginPath(); ctx.arc(px, 0, 9, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(px, CH, 9, 0, Math.PI * 2); ctx.fill();
    }
    for (var j = 0; j < 8; j++) {
      var py = 24 + j * 28;
      ctx.beginPath(); ctx.arc(CW, py, 8.5, 0, Math.PI * 2); ctx.fill();
    }

    _hc06DaughterTex = makeSharedCanvasTex(canvas);
    return _hc06DaughterTex;
  }

  function getHc06SocTexture() {
    if (_hc06SocTex) return _hc06SocTex;
    var S = 128;
    var canvas = document.createElement('canvas');
    canvas.width = S;
    canvas.height = S;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1A1E24';
    ctx.fillRect(0, 0, S, S);
    ctx.fillStyle = '#9aa4ae';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText('CSR', S / 2, S * 0.38);
    ctx.font = 'bold 24px monospace';
    ctx.fillText('BC417', S / 2, S * 0.64);
    _hc06SocTex = makeSharedCanvasTex(canvas);
    return _hc06SocTex;
  }

  function buildHC06(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 3.7);
    var h = Math.max(0.2, Number(item.sy) || 0.6);
    var d = Math.max(0.4, Number(item.sz) || 1.6);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 3.7, H = 0.60, D = 1.6;
    var pcbT = 0.16;
    var yBot = -0.26;
    var yTop = yBot + pcbT; // -0.10

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Blue ZS-040 carrier PCB (37 × 1.6 × 16 mm) with 2 unpopulated holes (EN, STATE)
    var hw = W / 2, hd = D / 2;
    var shape = new THREE.Shape();
    shape.moveTo(-hw, -hd);
    shape.lineTo( hw, -hd);
    shape.lineTo( hw,  hd);
    shape.lineTo(-hw,  hd);
    shape.closePath();
    [[1.70, -0.635], [1.70, 0.635]].forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.06, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 12 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#103778', mOpts({ roughness: 0.44, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Front UV cap (+Y)
    var topGeo = new THREE.ShapeGeometry(shape, 12);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + hw) / W, (tPos.getY(ti) + hd) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getHc06FrontTexture(), roughness: 0.4, metalness: 0.06
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    root.add(topCap);

    // Rear UV cap (-Y, top-to-bottom flipped so pins stay RIGHT and labels match physically)
    var botGeo = new THREE.ShapeGeometry(shape, 12);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, (bPos.getX(bi) + hw) / W, (hd - bPos.getY(bi)) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getHc06BackTexture(), roughness: 0.44, metalness: 0.06
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    // 2. Stacked emerald-green Bluetooth daughterboard (27 × 0.8 × 13 mm)
    var dSlab = boxMesh(2.70, 0.08, 1.30, '#1D6B42', mOpts({ roughness: 0.45 }), clippingPlanes);
    dSlab.position.set(-0.50, yTop + 0.04, 0);
    root.add(dSlab);
    var dFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.70, 1.30),
      makeStandardMat('#ffffff', mOpts({ map: getHc06DaughterTexture(), roughness: 0.42 }), clippingPlanes)
    );
    dFace.rotation.x = -Math.PI / 2;
    dFace.position.set(-0.50, yTop + 0.084, 0);
    root.add(dFace);

    // CSR BC417 Bluetooth SoC + SPI flash IC + 26 MHz crystal
    var socSide = makeStandardMat('#1A1E24', mOpts({ roughness: 0.52 }), clippingPlanes);
    var socTop  = makeStandardMat('#ffffff', mOpts({ map: getHc06SocTexture(), roughness: 0.48 }), clippingPlanes);
    var soc = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.76), [socSide, socSide, socTop, socSide, socSide, socSide]);
    soc.position.set(-0.52, yTop + 0.14, -0.04);
    root.add(soc);

    var flash = boxMesh(0.50, 0.11, 0.74, '#16191F', mOpts({ roughness: 0.52 }), clippingPlanes);
    flash.position.set(0.32, yTop + 0.135, -0.02);
    root.add(flash);

    var xtal = boxMesh(0.24, 0.10, 0.30, '#d5dce3', mOpts({ metalness: 0.84, roughness: 0.24 }), clippingPlanes);
    xtal.position.set(-1.10, yTop + 0.13, 0.38);
    root.add(xtal);

    // 3. Right blue carrier SMD area (SOT-23-5 LDO, red LED, 3 resistors — NO push button)
    var ldo = boxMesh(0.24, 0.09, 0.28, '#1a1e24', mOpts({ roughness: 0.5 }), clippingPlanes);
    ldo.position.set(1.16, yTop + 0.045, -0.02);
    root.add(ldo);
    var led = boxMesh(0.18, 0.06, 0.10, '#ff4d4f', mOpts({ emissive: '#e03131', emissiveIntensity: 0.45 }), clippingPlanes);
    led.position.set(1.18, yTop + 0.03, 0.34);
    root.add(led);
    [[1.08, -0.44], [1.30, -0.44], [1.18, 0.54]].forEach(function (pt) {
      var res = boxMesh(0.14, 0.05, 0.08, '#16191e', mOpts({ roughness: 0.55 }), clippingPlanes);
      res.position.set(pt[0], yTop + 0.025, pt[1]);
      root.add(res);
    });

    // 4. Right 4-pin male header (silver pins protruding ~7.5 mm right past +1.85 -> +2.60)
    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.88, roughness: 0.22 }), clippingPlanes);
    var hdrBase = boxMesh(0.25, 0.25, 1.02, '#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes);
    hdrBase.position.set(1.72, yTop + 0.125, 0);
    root.add(hdrBase);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (pz) {
      var pin = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.064, 0.064), metalMat);
      pin.position.set(2.16, yTop + 0.125, pz);
      root.add(pin);
    });

    // 5. Clear heat-shrink protective sleeve wrapping central daughterboard + SMD section
    var sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(2.97, 0.44, 1.66),
      new THREE.MeshStandardMaterial({
        color: new THREE.Color('#dcefff'),
        transparent: true,
        opacity: isTrans ? Math.min(0.18, op * 0.22) : 0.22,
        roughness: 0.15,
        metalness: 0.05,
        depthWrite: false,
        clippingPlanes: clippingPlanes || []
      })
    );
    sleeve.position.set(0.035, yTop + 0.04, 0);
    sleeve.renderOrder = 2;
    root.add(sleeve);
  }

  var _soundFrontTex = null;
  var _soundBackTex  = null;

  function drawGoldViaHoleCanvas(ctx, cx, cy, outerR, innerR, viaR) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#C8B372';
    ctx.fill();
    ctx.strokeStyle = '#9C8544';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    for (var i = 0; i < 8; i++) {
      var a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * viaR, cy + Math.sin(a) * viaR, 3.8, 0, Math.PI * 2);
      ctx.fillStyle = '#14161A';
      ctx.fill();
      ctx.strokeStyle = '#7d682d';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#07080a';
    ctx.fill();
  }

  function getSoundFrontTexture() {
    if (_soundFrontTex) return _soundFrontTex;
    var CW = 512, CH = 376;
    var W = 3.0, D = 2.2;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle dark-gray PCB traces
    ctx.strokeStyle = '#242830';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(-0.7), toY(-0.2)); ctx.lineTo(toX(0.5), toY(-0.2));
    ctx.moveTo(toX(-0.7), toY( 0.2)); ctx.lineTo(toX(0.5), toY( 0.2));
    ctx.moveTo(toX(-0.2), toY(-0.5)); ctx.lineTo(toX(-0.2), toY(0.5));
    ctx.stroke();

    // 2 ENIG gold 8-via mounting rings
    drawGoldViaHoleCanvas(ctx, toX(0.18), toY(-0.66), toS(0.247), toS(0.155), toS(0.20));
    drawGoldViaHoleCanvas(ctx, toX(0.18), toY( 0.66), toS(0.247), toS(0.155), toS(0.20));

    // White silkscreen texts & icons
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#eef2f6';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.beginPath(); ctx.arc(toX(-1.34), toY(-0.72), 6, 0, Math.PI * 2); ctx.fill();
    ctx.font = 'bold 20px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Analog Sound', toX(-1.24), toY(-0.90));
    ctx.fillText('Sensor V2.2',  toX(-1.24), toY(-0.70));

    ctx.textAlign = 'center';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText('+', toX(-0.72), toY(-0.38));

    // Bottom-left DFRobot robot face icon
    var rx = toX(-1.04), ry = toY(0.81);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(rx, ry - 18); ctx.lineTo(rx, ry - 10);
    ctx.moveTo(rx - 22, ry); ctx.lineTo(rx - 15, ry);
    ctx.moveTo(rx + 15, ry); ctx.lineTo(rx + 22, ry);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(rx - 12, ry - 9); ctx.lineTo(rx + 12, ry - 9); ctx.lineTo(rx + 16, ry);
    ctx.lineTo(rx + 12, ry + 10); ctx.lineTo(rx - 12, ry + 10); ctx.lineTo(rx - 16, ry);
    ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(rx - 5, ry - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(rx + 5, ry - 2, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(rx, ry + 3, 5, 0.2, Math.PI - 0.2); ctx.stroke();

    // Right-top ear & 2 sound wave curves
    var ex = toX(0.86), ey = toY(-0.82);
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(ex - 6, ey - 6);
    ctx.bezierCurveTo(ex - 6, ey - 20, ex + 10, ey - 20, ex + 10, ey - 4);
    ctx.bezierCurveTo(ex + 10, ey + 6, ex + 2, ey + 8, ex + 2, ey + 14);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(ex + 2, ey + 2, 16, 0.35, Math.PI - 0.35); ctx.stroke();
    ctx.beginPath(); ctx.arc(ex + 2, ey + 4, 24, 0.35, Math.PI - 0.35); ctx.stroke();

    // Right-bottom white A badge
    ctx.fillStyle = '#eef2f6';
    ctx.fillRect(toX(0.70), toY(0.64), toS(0.32), toS(0.31));
    ctx.fillStyle = '#14161A';
    ctx.font = '900 34px "Segoe UI", Arial, sans-serif';
    ctx.fillText('A', toX(0.86), toY(0.80));

    _soundFrontTex = makeSharedCanvasTex(canvas);
    return _soundFrontTex;
  }

  function getSoundBackTexture() {
    if (_soundBackTex) return _soundBackTex;
    var CW = 512, CH = 376;
    var W = 3.0, D = 2.2;
    // Flip top-to-bottom so connector stays right
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((D / 2 - z) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    ctx.strokeStyle = '#22262e';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(toX(-0.6), toY(0.0)); ctx.lineTo(toX(0.8), toY(0.0));
    ctx.moveTo(toX(0.18), toY(-0.5)); ctx.lineTo(toX(0.18), toY(0.5));
    ctx.stroke();

    // 2 gold 8-via mounting rings
    drawGoldViaHoleCanvas(ctx, toX(0.18), toY( 0.66), toS(0.247), toS(0.155), toS(0.20));
    drawGoldViaHoleCanvas(ctx, toX(0.18), toY(-0.66), toS(0.247), toS(0.155), toS(0.20));

    // White DFROBOT logo (DF boxed) + www.DFRobot.com
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    var lx = toX(0.50), ly = toY(0.06);
    ctx.strokeRect(lx - 20, ly - 18, 48, 36);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('DF', lx + 4, ly + 1);
    ctx.textAlign = 'left';
    ctx.font = '900 28px "Segoe UI", Arial, sans-serif';
    ctx.fillText('ROBOT', lx + 34, ly + 1);
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px "Segoe UI", Arial, sans-serif';
    ctx.fillText('www.DFRobot.com', lx + 56, ly + 32);

    _soundBackTex = makeSharedCanvasTex(canvas);
    return _soundBackTex;
  }

  function buildSoundSensorDFR0034(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 3.3);
    var h = Math.max(0.3, Number(item.sy) || 1.0);
    var d = Math.max(0.5, Number(item.sz) || 2.2);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 3.0, D = 2.2, pcbT = 0.16;
    var yBot = -pcbT / 2; // -0.08 (PCB centered on y=0 so mic protrudes ~4 mm top & bottom!)
    var yTop =  pcbT / 2; // +0.08
    var root = new THREE.Group();
    root.scale.set(w / 3.25, h / 1.0, d / D);
    root.position.x = 0.12;
    group.add(root);

    // 1. Jet-black rounded PCB (30 × 22 × 1.6 mm, r=2.5 mm) with left center U-notch (11 × 8 mm)
    var hw = W / 2, hd = D / 2, cr = 0.25;
    var shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo( hw - cr, -hd);
    shape.absarc( hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
    shape.lineTo( hw, hd - cr);
    shape.absarc( hw - cr,  hd - cr, cr, 0, Math.PI / 2, false);
    shape.lineTo(-hw + cr,  hd);
    shape.absarc(-hw + cr,  hd - cr, cr, Math.PI / 2, Math.PI, false);
    // Left center U-notch (sy: -0.55..+0.55 inward to x=-0.70)
    shape.lineTo(-hw,  0.55);
    shape.lineTo(-0.70,  0.55);
    shape.lineTo(-0.70, -0.55);
    shape.lineTo(-hw, -0.55);
    shape.lineTo(-hw, -hd + cr);
    shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);

    // 2 M3 mounting holes (Ø 3.1 mm)
    [[0.18, -0.66], [0.18, 0.66]].forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.155, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 14 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#14161A', mOpts({ roughness: 0.42, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Top UV silkscreen cap (+Y)
    var topGeo = new THREE.ShapeGeometry(shape, 14);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + hw) / W, (tPos.getY(ti) + hd) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getSoundFrontTexture(), roughness: 0.38, metalness: 0.06
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    root.add(topCap);

    // Bottom UV silkscreen cap (-Y, flipped winding, top-to-bottom UV)
    var botGeo = new THREE.ShapeGeometry(shape, 14);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, (bPos.getX(bi) + hw) / W, (hd - bPos.getY(bi)) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getSoundBackTexture(), roughness: 0.38, metalness: 0.06
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    var goldRingMat = makeStandardMat('#C8B372', mOpts({ metalness: 0.80, roughness: 0.32, side: THREE.DoubleSide }), clippingPlanes);
    [[0.18, -0.66], [0.18, 0.66]].forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.157, 0.157, pcbT + 0.008, 16, 1, true), goldRingMat);
      r.position.set(hp[0], 0, hp[1]);
      root.add(r);
    });

    // 2. Left horizontal cylindrical electret condenser mic (Ø 9.7 mm × 6.7 mm, centered y=0)
    var micMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.78, roughness: 0.25 }), clippingPlanes);
    var mic = new THREE.Mesh(new THREE.CylinderGeometry(0.485, 0.485, 0.67, 24), micMat);
    mic.rotation.z = Math.PI / 2;
    mic.position.set(-1.41, 0, 0);
    mic.castShadow = !isTrans;
    root.add(mic);
    var feltPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.465, 0.465, 0.04, 24),
      makeStandardMat('#141416', mOpts({ roughness: 0.95, metalness: 0.0 }), clippingPlanes)
    );
    feltPad.rotation.z = Math.PI / 2;
    feltPad.position.set(-1.745, 0, 0);
    root.add(feltPad);
    [-0.18, 0.18].forEach(function (tz) {
      var tab = boxMesh(0.36, 0.08, 0.10, '#d5dce3', mOpts({ metalness: 0.85, roughness: 0.22 }), clippingPlanes);
      tab.position.set(-0.90, 0, tz);
      root.add(tab);
    });

    // 3. Front (+Y) components
    // Right white 3-pin right-angle JST PH2.0-3P true hollow shrouded connector (~6 mm tall)
    var metalMat = makeStandardMat('#eef2f6', mOpts({ metalness: 0.90, roughness: 0.18 }), clippingPlanes);
    var phWhite = '#F2F4F7', phWall = 0.085;
    // Back wall (-X), floor, roof, and left/right side walls (-Z / +Z) leaving open cavity facing +X
    var phBack = boxMesh(0.32, 0.48, 0.96, phWhite, mOpts({ roughness: 0.45 }), clippingPlanes);
    phBack.position.set(0.79, yTop + 0.24, 0);
    root.add(phBack);
    var phFloor = boxMesh(0.54, phWall, 0.96, phWhite, mOpts({ roughness: 0.45 }), clippingPlanes);
    phFloor.position.set(1.22, yTop + phWall / 2, 0);
    root.add(phFloor);
    var phRoof = boxMesh(0.54, phWall, 0.96, phWhite, mOpts({ roughness: 0.45 }), clippingPlanes);
    phRoof.position.set(1.22, yTop + 0.48 - phWall / 2, 0);
    root.add(phRoof);
    [-0.48 + phWall / 2, 0.48 - phWall / 2].forEach(function (sz) {
      var phSide = boxMesh(0.54, 0.48, phWall, phWhite, mOpts({ roughness: 0.45 }), clippingPlanes);
      phSide.position.set(1.22, yTop + 0.24, sz);
      root.add(phSide);
    });
    // Dark recessed backplate inside the hollow cavity for realistic contrast behind the 3 silver pins
    var phInnerBack = boxMesh(0.03, 0.31, 0.78, '#23272e', mOpts({ roughness: 0.85 }), clippingPlanes);
    phInnerBack.position.set(0.965, yTop + 0.24, 0);
    root.add(phInnerBack);
    // 2 top keying ribs
    [-0.22, 0.22].forEach(function (rz) {
      var rib = boxMesh(0.22, 0.06, 0.08, '#dce2e8', mOpts({ roughness: 0.45 }), clippingPlanes);
      rib.position.set(1.18, yTop + 0.51, rz);
      root.add(rib);
    });
    // 3 exposed silver SMD legs (-X) + 3 bright silver male pins clearly visible inside open cavity (+X)
    [-0.20, 0, 0.20].forEach(function (pz) {
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.07), metalMat);
      leg.position.set(0.55, yTop + 0.025, pz);
      root.add(leg);
      var pin = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.064, 0.064), metalMat);
      pin.position.set(1.20, yTop + 0.24, pz);
      root.add(pin);
    });

    // Central 8-pin SOIC Op-Amp IC
    var opamp = boxMesh(0.38, 0.14, 0.50, '#1e2228', mOpts({ roughness: 0.5 }), clippingPlanes);
    opamp.position.set(-0.26, yTop + 0.07, 0);
    root.add(opamp);
    for (var li = 0; li < 4; li++) {
      var lz = -0.18 + li * 0.12;
      [-0.24, 0.24].forEach(function (ox) {
        var oLeg = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.04, 0.045), metalMat);
        oLeg.position.set(-0.26 + ox, yTop + 0.02, lz);
        root.add(oLeg);
      });
    }

    // 2 mustard-yellow tantalum capacitors (+475C) with brown polarity band
    [[-0.30, -0.44], [-0.40, 0.46]].forEach(function (pt) {
      var tant = boxMesh(0.34, 0.14, 0.18, '#D8A334', mOpts({ roughness: 0.45 }), clippingPlanes);
      tant.position.set(pt[0], yTop + 0.07, pt[1]);
      root.add(tant);
      var band = boxMesh(0.07, 0.145, 0.185, '#8C5E12', mOpts({ roughness: 0.5 }), clippingPlanes);
      band.position.set(pt[0] + 0.135, yTop + 0.072, pt[1]);
      root.add(band);
    });
  }

  var _bh1750FrontTex = null;
  var _bh1750BackTex  = null;

  function drawSilverRingCanvas(ctx, cx, cy, outerR, innerR) {
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#C8CFD8';
    ctx.fill();
    ctx.strokeStyle = '#8F99A6';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
    ctx.fillStyle = '#07080a';
    ctx.fill();
  }

  function drawGearOutlineCanvas(ctx, cx, cy, rOuter, rInner, teeth, openTop) {
    ctx.save();
    ctx.beginPath();
    var step = (Math.PI * 2) / teeth;
    var started = false;
    for (var i = 0; i < teeth; i++) {
      var a0 = i * step - Math.PI / 2;
      var a1 = a0 + step * 0.22;
      var a2 = a0 + step * 0.30;
      var a3 = a0 + step * 0.70;
      var a4 = a0 + step * 0.78;
      // Leave top tooth gap open when openTop === true
      if (openTop && i === 0) { started = false; continue; }
      if (openTop && i === teeth - 1) {
        var pe = [cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner];
        if (started) ctx.lineTo(pe[0], pe[1]);
        break;
      }
      var p0 = [cx + Math.cos(a0) * rInner, cy + Math.sin(a0) * rInner];
      if (!started) { ctx.moveTo(p0[0], p0[1]); started = true; }
      else { ctx.lineTo(p0[0], p0[1]); }
      ctx.lineTo(cx + Math.cos(a1) * rInner, cy + Math.sin(a1) * rInner);
      ctx.lineTo(cx + Math.cos(a2) * rOuter, cy + Math.sin(a2) * rOuter);
      ctx.lineTo(cx + Math.cos(a3) * rOuter, cy + Math.sin(a3) * rOuter);
      ctx.lineTo(cx + Math.cos(a4) * rInner, cy + Math.sin(a4) * rInner);
    }
    if (!openTop) ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  function getBh1750FrontTexture() {
    if (_bh1750FrontTex) return _bh1750FrontTex;
    var CW = 512, CH = 426;
    var W = 2.4, D = 2.0;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    // Subtle dark-gray PCB traces
    ctx.strokeStyle = '#242830';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(toX(-0.52), toY(-0.04)); ctx.lineTo(toX(-0.18), toY(-0.04));
    ctx.moveTo(toX(-0.52), toY( 0.16)); ctx.lineTo(toX(-0.18), toY( 0.16));
    ctx.moveTo(toX( 0.07), toY(-0.28)); ctx.lineTo(toX( 0.45), toY(-0.28)); ctx.lineTo(toX(0.45), toY(-0.38)); ctx.lineTo(toX(0.96), toY(-0.38));
    ctx.moveTo(toX( 0.07), toY( 0.00)); ctx.lineTo(toX( 0.45), toY( 0.00)); ctx.lineTo(toX(0.45), toY(-0.13)); ctx.lineTo(toX(0.96), toY(-0.13));
    ctx.moveTo(toX( 0.29), toY( 0.13)); ctx.lineTo(toX( 0.96), toY( 0.13));
    ctx.moveTo(toX( 0.29), toY( 0.38)); ctx.lineTo(toX( 0.96), toY( 0.38));
    ctx.stroke();

    // Two smooth silver M3 mounting rings (no gold vias)
    drawSilverRingCanvas(ctx, toX(0.65), toY(-0.72), toS(0.195), toS(0.155));
    drawSilverRingCanvas(ctx, toX(0.65), toY( 0.72), toS(0.195), toS(0.155));

    // Left-top white lightbulb icon (horizontal, pointing right)
    ctx.save();
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var bx = toX(-0.80), by = toY(-0.62);
    // 5 rays on left
    ctx.beginPath();
    ctx.moveTo(bx - 52, by);      ctx.lineTo(bx - 39, by);
    ctx.moveTo(bx - 44, by - 24); ctx.lineTo(bx - 34, by - 17);
    ctx.moveTo(bx - 44, by + 24); ctx.lineTo(bx - 34, by + 17);
    ctx.moveTo(bx - 26, by - 40); ctx.lineTo(bx - 20, by - 30);
    ctx.moveTo(bx - 26, by + 40); ctx.lineTo(bx - 20, by + 30);
    ctx.stroke();
    // Globe + tapered neck
    ctx.beginPath();
    ctx.arc(bx, by, 26, Math.PI * 0.20, Math.PI * 1.80, false);
    ctx.lineTo(bx + 36, by - 13);
    ctx.lineTo(bx + 36, by + 13);
    ctx.closePath();
    ctx.stroke();
    // Internal C filament
    ctx.beginPath();
    ctx.arc(bx + 2, by, 11, Math.PI * 0.35, Math.PI * 1.65, false);
    ctx.stroke();
    // Screw threads + tip
    ctx.beginPath();
    ctx.moveTo(bx + 43, by - 13); ctx.lineTo(bx + 43, by + 13);
    ctx.moveTo(bx + 50, by - 11); ctx.lineTo(bx + 50, by + 11);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(bx + 55, by, 7, -Math.PI * 0.5, Math.PI * 0.5, false);
    ctx.stroke();
    ctx.restore();

    // Left-mid bold white circle around BH1750FVI
    ctx.beginPath();
    ctx.arc(toX(-0.80), toY(0.06), toS(0.31), 0, Math.PI * 2);
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 8.5;
    ctx.stroke();

    // Top-center silkscreen BH1750 / Sensor
    ctx.fillStyle = '#eef2f6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('BH1750', toX(-0.02), toY(-0.80));
    ctx.font = '700 26px "Segoe UI", Arial, sans-serif';
    ctx.fillText('Sensor', toX(-0.02), toY(-0.56));

    // Bottom left~center YUROBOT logo (squared-rounded U + robot-face O)
    ctx.save();
    ctx.translate(toX(-0.92), toY(0.66));
    ctx.strokeStyle = '#eef2f6';
    ctx.fillStyle = '#eef2f6';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Y
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(13, 21); ctx.lineTo(26, 0);
    ctx.moveTo(13, 21); ctx.lineTo(13, 40);
    ctx.stroke();
    // U
    ctx.beginPath();
    ctx.moveTo(39, 0); ctx.lineTo(39, 31); ctx.quadraticCurveTo(39, 40, 48, 40);
    ctx.lineTo(56, 40); ctx.quadraticCurveTo(65, 40, 65, 31); ctx.lineTo(65, 0);
    ctx.stroke();
    // R
    ctx.beginPath();
    ctx.moveTo(79, 40); ctx.lineTo(79, 0); ctx.lineTo(95, 0);
    ctx.quadraticCurveTo(104, 0, 104, 10); ctx.quadraticCurveTo(104, 21, 95, 21);
    ctx.lineTo(79, 21); ctx.moveTo(92, 21); ctx.lineTo(104, 40);
    ctx.stroke();
    // O (robot face)
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(136, 0); ctx.quadraticCurveTo(146, 0, 146, 12);
    ctx.lineTo(146, 28); ctx.quadraticCurveTo(146, 40, 136, 40);
    ctx.lineTo(128, 40); ctx.quadraticCurveTo(118, 40, 118, 28);
    ctx.lineTo(118, 12); ctx.quadraticCurveTo(118, 0, 128, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.arc(127, 15, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(137, 15, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.arc(132, 24, 6.5, 0.25, Math.PI - 0.25); ctx.stroke();
    // B
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(160, 40); ctx.lineTo(160, 0); ctx.lineTo(176, 0);
    ctx.quadraticCurveTo(185, 0, 185, 10); ctx.quadraticCurveTo(185, 19, 175, 20);
    ctx.lineTo(160, 20);
    ctx.moveTo(175, 20); ctx.quadraticCurveTo(187, 21, 187, 30);
    ctx.quadraticCurveTo(187, 40, 176, 40); ctx.lineTo(160, 40);
    ctx.stroke();
    // O
    ctx.beginPath();
    ctx.moveTo(211, 0); ctx.lineTo(218, 0); ctx.quadraticCurveTo(228, 0, 228, 12);
    ctx.lineTo(228, 28); ctx.quadraticCurveTo(228, 40, 218, 40);
    ctx.lineTo(211, 40); ctx.quadraticCurveTo(201, 40, 201, 28);
    ctx.lineTo(201, 12); ctx.quadraticCurveTo(201, 0, 211, 0);
    ctx.closePath();
    ctx.stroke();
    // T
    ctx.beginPath();
    ctx.moveTo(238, 0); ctx.lineTo(264, 0);
    ctx.moveTo(251, 0); ctx.lineTo(251, 40);
    ctx.stroke();
    ctx.restore();

    // Right pin labels top → bottom: SCL · SDA · VCC · GND + divider segments
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 3.5;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '800 24px "Segoe UI", Arial, sans-serif';
    [
      ['SCL', -0.381],
      ['SDA', -0.127],
      ['VCC',  0.127],
      ['GND',  0.381]
    ].forEach(function (item) {
      var py = toY(item[1]);
      ctx.fillText(item[0], toX(0.82), py);
      ctx.beginPath();
      ctx.moveTo(toX(0.88), py - 14);
      ctx.lineTo(toX(0.88), py + 14);
      ctx.stroke();
    });

    _bh1750FrontTex = makeSharedCanvasTex(canvas);
    return _bh1750FrontTex;
  }

  function getBh1750BackTexture() {
    if (_bh1750BackTex) return _bh1750BackTex;
    var CW = 512, CH = 426;
    var W = 2.4, D = 2.0;
    // Flip top-to-bottom so +X header stays right, front -Z (SCL) moves to bottom
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((D / 2 - z) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    // 2 smooth silver M3 mounting rings
    drawSilverRingCanvas(ctx, toX(0.65), toY( 0.72), toS(0.195), toS(0.155));
    drawSilverRingCanvas(ctx, toX(0.65), toY(-0.72), toS(0.195), toS(0.155));

    // Right 4 solder pads (top 3 circular, bottommost 1 square pad for SCL Pin 1)
    [0.381, 0.127, -0.127].forEach(function (pz) {
      var px = toX(1.06), py = toY(pz);
      ctx.beginPath();
      ctx.arc(px, py, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#C8CFD8';
      ctx.fill();
      ctx.strokeStyle = '#8F99A6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#495057';
      ctx.fill();
    });
    // Bottommost square solder pad (SCL Pin 1, z = -0.381)
    var sqX = toX(1.06), sqY = toY(-0.381);
    ctx.fillStyle = '#C8CFD8';
    ctx.strokeStyle = '#8F99A6';
    ctx.lineWidth = 2;
    ctx.fillRect(sqX - 18, sqY - 18, 36, 36);
    ctx.strokeRect(sqX - 18, sqY - 18, 36, 36);
    ctx.beginPath();
    ctx.arc(sqX, sqY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#495057';
    ctx.fill();

    // Two white icons on top left~center (cy ≈ 0.27 * CH)
    ctx.save();
    ctx.strokeStyle = '#eef2f6';
    ctx.fillStyle = '#eef2f6';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Left icon: open-top white gear (cog) icon
    var g1x = CW * 0.21, g1y = CH * 0.27;
    drawGearOutlineCanvas(ctx, g1x, g1y, 44, 33, 8, true);
    ctx.beginPath();
    ctx.arc(g1x, g1y, 17, 0, Math.PI * 2);
    ctx.stroke();

    // Right icon: white gear outline enclosing downward-pointing droplet / shield icon
    var g2x = CW * 0.43, g2y = CH * 0.27;
    drawGearOutlineCanvas(ctx, g2x, g2y, 44, 33, 8, false);
    ctx.beginPath();
    ctx.moveTo(g2x, g2y - 18);
    ctx.bezierCurveTo(g2x + 17, g2y - 12, g2x + 18, g2y + 8, g2x, g2y + 21);
    ctx.bezierCurveTo(g2x - 18, g2y + 8, g2x - 17, g2y - 12, g2x, g2y - 18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    _bh1750BackTex = makeSharedCanvasTex(canvas);
    return _bh1750BackTex;
  }

  function buildBH1750(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 2.4);
    var h = Math.max(0.2, Number(item.sy) || 0.5);
    var d = Math.max(0.5, Number(item.sz) || 2.0);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 2.4, D = 2.0, H = 0.50, pcbT = 0.16;
    var yBot = -0.22;
    var yTop = yBot + pcbT; // -0.06
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Rounded jet-black PCB (24 × 20 × 1.6 mm, r = 2.5 mm) with 2 M3 silver holes
    var hw = W / 2, hd = D / 2, cr = 0.25;
    var shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo( hw - cr, -hd);
    shape.absarc( hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
    shape.lineTo( hw, hd - cr);
    shape.absarc( hw - cr,  hd - cr, cr, 0, Math.PI / 2, false);
    shape.lineTo(-hw + cr,  hd);
    shape.absarc(-hw + cr,  hd - cr, cr, Math.PI / 2, Math.PI, false);
    shape.lineTo(-hw, -hd + cr);
    shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);

    // 2 M3 mounting holes (Ø 3.1 mm) at world (0.65, ±0.72)
    [[0.65, -0.72], [0.65, 0.72]].forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.155, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 14 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#14161A', mOpts({ roughness: 0.34, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Front UV cap (+Y)
    var topGeo = new THREE.ShapeGeometry(shape, 14);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + hw) / W, (tPos.getY(ti) + hd) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getBh1750FrontTexture(), roughness: 0.32, metalness: 0.08
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    root.add(topCap);

    // Rear UV cap (-Y, flipped winding, top-to-bottom UV)
    var botGeo = new THREE.ShapeGeometry(shape, 14);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, (bPos.getX(bi) + hw) / W, (hd - bPos.getY(bi)) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getBh1750BackTexture(), roughness: 0.28, metalness: 0.08
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    // Smooth silver inner hole barrels
    var silverRingMat = makeStandardMat('#C8CFD8', mOpts({ metalness: 0.80, roughness: 0.26, side: THREE.DoubleSide }), clippingPlanes);
    [[0.65, -0.72], [0.65, 0.72]].forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.157, 0.157, pcbT + 0.008, 16, 1, true), silverRingMat);
      r.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(r);
    });

    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    var goldPinMat = makeStandardMat('#D4BE7A', mOpts({ metalness: 0.88, roughness: 0.22 }), clippingPlanes);

    // 2. Left-mid flat BH1750FVI 6-pin WSOF6 optical sensor IC inside white circle
    var icX = -0.80, icZ = 0.06;
    var icBody = boxMesh(0.18, 0.06, 0.32, '#1e1917', mOpts({ roughness: 0.35, metalness: 0.12 }), clippingPlanes);
    icBody.position.set(icX, yTop + 0.03, icZ);
    root.add(icBody);
    var icDie = boxMesh(0.11, 0.012, 0.18, '#26384d', mOpts({ metalness: 0.65, roughness: 0.15 }), clippingPlanes);
    icDie.position.set(icX, yTop + 0.062, icZ);
    root.add(icDie);
    [-0.055, 0, 0.055].forEach(function (pxOff) {
      [-0.18, 0.18].forEach(function (pzOff) {
        var pad = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.016, 0.05), metalMat);
        pad.position.set(icX + pxOff, yTop + 0.008, icZ + pzOff);
        root.add(pad);
      });
    });

    // 3. Central 4-col × 3-row low-profile SMD array
    var smdX = [-0.32, -0.14, 0.07, 0.29];
    var smdZ = [-0.28, 0.0, 0.28];
    function addChip(cx, cz, isCap) {
      var body = boxMesh(0.095, 0.05, 0.16, isCap ? '#b88652' : '#1b1f25', mOpts({ roughness: isCap ? 0.42 : 0.52 }), clippingPlanes);
      body.position.set(cx, yTop + 0.025, cz);
      root.add(body);
      [-0.075, 0.075].forEach(function (oz) {
        var term = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.052, 0.036), metalMat);
        term.position.set(cx, yTop + 0.026, cz + oz);
        root.add(term);
      });
    }
    // Col 1: 102, cap, 472
    addChip(smdX[0], smdZ[0], false);
    addChip(smdX[0], smdZ[1], true);
    addChip(smdX[0], smdZ[2], false);
    // Col 2: 472, 472, cap
    addChip(smdX[1], smdZ[0], false);
    addChip(smdX[1], smdZ[1], false);
    addChip(smdX[1], smdZ[2], true);
    // Col 3: 3 vertical black 3-pin SOT-23 chips (LDO + 2 level-shifter MOSFETs)
    smdZ.forEach(function (cz) {
      var sot = boxMesh(0.13, 0.11, 0.20, '#171b21', mOpts({ roughness: 0.48 }), clippingPlanes);
      sot.position.set(smdX[2], yTop + 0.055, cz);
      root.add(sot);
      var l1 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.035), metalMat);
      l1.position.set(smdX[2] - 0.08, yTop + 0.014, cz);
      root.add(l1);
      [-0.058, 0.058].forEach(function (oz) {
        var l2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.028, 0.035), metalMat);
        l2.position.set(smdX[2] + 0.08, yTop + 0.014, cz + oz);
        root.add(l2);
      });
    });
    // Col 4: 472, 472, cap
    addChip(smdX[3], smdZ[0], false);
    addChip(smdX[3], smdZ[1], false);
    addChip(smdX[3], smdZ[2], true);

    // 4. Right 1×4 black header base + 4 horizontal light-gold male pins (~8.6 mm protrusion)
    var hdrBase = boxMesh(0.25, 0.25, 1.02, '#1c2026', mOpts({ roughness: 0.56 }), clippingPlanes);
    hdrBase.position.set(1.06, yTop + 0.125, 0);
    root.add(hdrBase);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (pz) {
      var pin = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.064, 0.064), goldPinMat);
      pin.position.set(1.56, yTop + 0.125, pz);
      root.add(pin);
      // Subtle through-hole solder dome on rear (-Y) without hiding the square/round pad texture
      var dome = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.028, 12), metalMat);
      dome.position.set(1.06, yBot - 0.014, pz);
      root.add(dome);
    });
  }

  var _rgbLedFrontTex = null;
  var _rgbLedBackTex  = null;
  var _res221Tex      = null;

  function drawYurobotLogoCanvas(ctx, ox, oy) {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.strokeStyle = '#eef2f6';
    ctx.fillStyle = '#eef2f6';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Y
    ctx.beginPath();
    ctx.moveTo(0, 0); ctx.lineTo(13, 21); ctx.lineTo(26, 0);
    ctx.moveTo(13, 21); ctx.lineTo(13, 40);
    ctx.stroke();
    // U
    ctx.beginPath();
    ctx.moveTo(39, 0); ctx.lineTo(39, 31); ctx.quadraticCurveTo(39, 40, 48, 40);
    ctx.lineTo(56, 40); ctx.quadraticCurveTo(65, 40, 65, 31); ctx.lineTo(65, 0);
    ctx.stroke();
    // R
    ctx.beginPath();
    ctx.moveTo(79, 40); ctx.lineTo(79, 0); ctx.lineTo(95, 0);
    ctx.quadraticCurveTo(104, 0, 104, 10); ctx.quadraticCurveTo(104, 21, 95, 21);
    ctx.lineTo(79, 21); ctx.moveTo(92, 21); ctx.lineTo(104, 40);
    ctx.stroke();
    // O (robot face)
    ctx.beginPath();
    ctx.moveTo(128, 0); ctx.lineTo(136, 0); ctx.quadraticCurveTo(146, 0, 146, 12);
    ctx.lineTo(146, 28); ctx.quadraticCurveTo(146, 40, 136, 40);
    ctx.lineTo(128, 40); ctx.quadraticCurveTo(118, 40, 118, 28);
    ctx.lineTo(118, 12); ctx.quadraticCurveTo(118, 0, 128, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.beginPath(); ctx.arc(127, 15, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(137, 15, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 3.8;
    ctx.beginPath(); ctx.arc(132, 24, 6.5, 0.25, Math.PI - 0.25); ctx.stroke();
    // B
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(160, 40); ctx.lineTo(160, 0); ctx.lineTo(176, 0);
    ctx.quadraticCurveTo(185, 0, 185, 10); ctx.quadraticCurveTo(185, 19, 175, 20);
    ctx.lineTo(160, 20);
    ctx.moveTo(175, 20); ctx.quadraticCurveTo(187, 21, 187, 30);
    ctx.quadraticCurveTo(187, 40, 176, 40); ctx.lineTo(160, 40);
    ctx.stroke();
    // O
    ctx.beginPath();
    ctx.moveTo(211, 0); ctx.lineTo(218, 0); ctx.quadraticCurveTo(228, 0, 228, 12);
    ctx.lineTo(228, 28); ctx.quadraticCurveTo(228, 40, 218, 40);
    ctx.lineTo(211, 40); ctx.quadraticCurveTo(201, 40, 201, 28);
    ctx.lineTo(201, 12); ctx.quadraticCurveTo(201, 0, 211, 0);
    ctx.closePath();
    ctx.stroke();
    // T
    ctx.beginPath();
    ctx.moveTo(238, 0); ctx.lineTo(264, 0);
    ctx.moveTo(251, 0); ctx.lineTo(251, 40);
    ctx.stroke();
    ctx.restore();
  }

  function getRes221Texture() {
    if (_res221Tex) return _res221Tex;
    var CW = 128, CH = 64;
    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#171b21';
    ctx.fillRect(0, 0, CW, CH);
    ctx.fillStyle = '#eef2f6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 38px monospace';
    ctx.fillText('221', CW / 2, CH / 2 + 2);
    _res221Tex = makeSharedCanvasTex(canvas);
    return _res221Tex;
  }

  function getRgbLedFrontTexture() {
    if (_rgbLedFrontTex) return _rgbLedFrontTex;
    var CW = 512, CH = 426;
    var W = 2.4, D = 2.0;
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((z + D / 2) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    // Horizontal dark-gray copper traces (V direct to LED; R/G/B via 221 resistor pads)
    ctx.strokeStyle = '#2d333e';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(toX(-0.22), toY(-0.27)); ctx.lineTo(toX(0.02), toY(-0.381)); ctx.lineTo(toX(0.96), toY(-0.381));
    ctx.moveTo(toX(-0.18), toY(-0.127)); ctx.lineTo(toX(0.96), toY(-0.127));
    ctx.moveTo(toX(-0.18), toY( 0.127)); ctx.lineTo(toX(0.96), toY( 0.127));
    ctx.moveTo(toX(-0.22), toY( 0.27)); ctx.lineTo(toX(0.02), toY( 0.381)); ctx.lineTo(toX(0.96), toY( 0.381));
    ctx.stroke();

    // Two smooth silver M3 mounting rings (identical to BH1750)
    drawSilverRingCanvas(ctx, toX(0.65), toY(-0.72), toS(0.195), toS(0.155));
    drawSilverRingCanvas(ctx, toX(0.65), toY( 0.72), toS(0.195), toS(0.155));

    // Left-top white silhouette LED icon (pointing left: 3 rays + dome + flange + 2 legs)
    ctx.save();
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    var ix = toX(-0.78), iy = toY(-0.68);
    ctx.beginPath();
    ctx.moveTo(ix - 54, iy);      ctx.lineTo(ix - 41, iy);
    ctx.moveTo(ix - 48, iy - 19); ctx.lineTo(ix - 37, iy - 12);
    ctx.moveTo(ix - 48, iy + 19); ctx.lineTo(ix - 37, iy + 12);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ix - 14, iy, 17, Math.PI * 0.5, Math.PI * 1.5, false);
    ctx.lineTo(ix + 12, iy - 17);
    ctx.lineTo(ix + 12, iy + 17);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(ix + 12, iy - 21, 7, 42);
    ctx.beginPath();
    ctx.moveTo(ix + 19, iy - 8); ctx.lineTo(ix + 48, iy - 8);
    ctx.moveTo(ix + 19, iy + 8); ctx.lineTo(ix + 42, iy + 8);
    ctx.stroke();
    ctx.restore();

    // Top-center bold white title LED-RGB
    ctx.fillStyle = '#eef2f6';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 32px "Segoe UI", Arial, sans-serif';
    ctx.fillText('LED-RGB', toX(-0.02), toY(-0.68));

    // Bottom YUROBOT logo (identical to BH1750)
    drawYurobotLogoCanvas(ctx, toX(-0.92), toY(0.66));

    // Right pin labels top → bottom: V · R · G · B + vertical white divider segments
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#eef2f6';
    ctx.lineWidth = 3.5;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    ctx.font = '800 26px "Segoe UI", Arial, sans-serif';
    [
      ['V', -0.381],
      ['R', -0.127],
      ['G',  0.127],
      ['B',  0.381]
    ].forEach(function (item) {
      var py = toY(item[1]);
      ctx.fillText(item[0], toX(0.82), py);
      ctx.beginPath();
      ctx.moveTo(toX(0.88), py - 14);
      ctx.lineTo(toX(0.88), py + 14);
      ctx.stroke();
    });

    _rgbLedFrontTex = makeSharedCanvasTex(canvas);
    return _rgbLedFrontTex;
  }

  function getRgbLedBackTexture() {
    if (_rgbLedBackTex) return _rgbLedBackTex;
    var CW = 512, CH = 426;
    var W = 2.4, D = 2.0;
    // Flip top-to-bottom so +X header stays right, front -Z (V) moves to bottommost square pad
    var toX = function (x) { return ((x + W / 2) / W) * CW; };
    var toY = function (z) { return ((D / 2 - z) / D) * CH; };
    var toS = function (s) { return (s / W) * CW; };

    var canvas = document.createElement('canvas');
    canvas.width = CW;
    canvas.height = CH;
    var ctx = canvas.getContext('2d');

    ctx.fillStyle = '#14161A';
    ctx.fillRect(0, 0, CW, CH);

    // 2 smooth silver M3 mounting rings
    drawSilverRingCanvas(ctx, toX(0.65), toY( 0.72), toS(0.195), toS(0.155));
    drawSilverRingCanvas(ctx, toX(0.65), toY(-0.72), toS(0.195), toS(0.155));

    // Top left~center 2 white gear icons (identical to BH1750)
    ctx.save();
    ctx.strokeStyle = '#eef2f6';
    ctx.fillStyle = '#eef2f6';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var g1x = CW * 0.21, g1y = CH * 0.17;
    drawGearOutlineCanvas(ctx, g1x, g1y, 38, 28, 8, true);
    ctx.beginPath(); ctx.arc(g1x, g1y, 14, 0, Math.PI * 2); ctx.stroke();

    var g2x = CW * 0.43, g2y = CH * 0.17;
    drawGearOutlineCanvas(ctx, g2x, g2y, 38, 28, 8, false);
    ctx.beginPath();
    ctx.moveTo(g2x, g2y - 15);
    ctx.bezierCurveTo(g2x + 14, g2y - 10, g2x + 15, g2y + 7, g2x, g2y + 18);
    ctx.bezierCurveTo(g2x - 15, g2y + 7, g2x - 14, g2y - 10, g2x, g2y - 15);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Center-left: 4 vertical silver circular through-hole pads for the RGB LED legs
    [-0.27, -0.09, 0.09, 0.27].forEach(function (lz) {
      var lx = toX(-0.50), ly = toY(lz);
      ctx.beginPath();
      ctx.arc(lx, ly, 16, 0, Math.PI * 2);
      ctx.fillStyle = '#C8CFD8';
      ctx.fill();
      ctx.strokeStyle = '#8F99A6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(lx, ly, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = '#495057';
      ctx.fill();
    });

    // Right 4 header solder pads (top 3 circular for B/G/R, bottommost 1 square pad for V Pin 1)
    [0.381, 0.127, -0.127].forEach(function (pz) {
      var px = toX(1.06), py = toY(pz);
      ctx.beginPath();
      ctx.arc(px, py, 19, 0, Math.PI * 2);
      ctx.fillStyle = '#C8CFD8';
      ctx.fill();
      ctx.strokeStyle = '#8F99A6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = '#495057';
      ctx.fill();
    });
    var sqX = toX(1.06), sqY = toY(-0.381);
    ctx.fillStyle = '#C8CFD8';
    ctx.strokeStyle = '#8F99A6';
    ctx.lineWidth = 2;
    ctx.fillRect(sqX - 18, sqY - 18, 36, 36);
    ctx.strokeRect(sqX - 18, sqY - 18, 36, 36);
    ctx.beginPath();
    ctx.arc(sqX, sqY, 6.5, 0, Math.PI * 2);
    ctx.fillStyle = '#495057';
    ctx.fill();

    _rgbLedBackTex = makeSharedCanvasTex(canvas);
    return _rgbLedBackTex;
  }

  function buildRgbLed(item, group, clippingPlanes) {
    var w = Math.max(0.5, Number(item.sx) || 2.4);
    var h = Math.max(0.3, Number(item.sy) || 1.26);
    var d = Math.max(0.5, Number(item.sz) || 2.0);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 2.4, D = 2.0, H = 1.26, pcbT = 0.16;
    var yBot = -0.63;
    var yTop = yBot + pcbT; // -0.47; LED top reaches yTop + 1.10 = +0.63
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Rounded jet-black PCB (24 × 20 × 1.6 mm, r = 2.5 mm) with 2 M3 silver holes
    var hw = W / 2, hd = D / 2, cr = 0.25;
    var shape = new THREE.Shape();
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo( hw - cr, -hd);
    shape.absarc( hw - cr, -hd + cr, cr, -Math.PI / 2, 0, false);
    shape.lineTo( hw, hd - cr);
    shape.absarc( hw - cr,  hd - cr, cr, 0, Math.PI / 2, false);
    shape.lineTo(-hw + cr,  hd);
    shape.absarc(-hw + cr,  hd - cr, cr, Math.PI / 2, Math.PI, false);
    shape.lineTo(-hw, -hd + cr);
    shape.absarc(-hw + cr, -hd + cr, cr, Math.PI, Math.PI * 1.5, false);

    [[0.65, -0.72], [0.65, 0.72]].forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.155, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 14 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#14161A', mOpts({ roughness: 0.34, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    // Front UV cap (+Y)
    var topGeo = new THREE.ShapeGeometry(shape, 14);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) {
      tUv.setXY(ti, (tPos.getX(ti) + hw) / W, (tPos.getY(ti) + hd) / D);
    }
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({
      map: getRgbLedFrontTexture(), roughness: 0.32, metalness: 0.08
    }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    root.add(topCap);

    // Rear UV cap (-Y, flipped winding, top-to-bottom UV)
    var botGeo = new THREE.ShapeGeometry(shape, 14);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) {
      bUv.setXY(bi, (bPos.getX(bi) + hw) / W, (hd - bPos.getY(bi)) / D);
    }
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) {
        var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp;
      }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({
      map: getRgbLedBackTexture(), roughness: 0.28, metalness: 0.08
    }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    var silverRingMat = makeStandardMat('#C8CFD8', mOpts({ metalness: 0.80, roughness: 0.26, side: THREE.DoubleSide }), clippingPlanes);
    [[0.65, -0.72], [0.65, 0.72]].forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.157, 0.157, pcbT + 0.008, 16, 1, true), silverRingMat);
      r.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(r);
    });

    var metalMat = makeStandardMat('#d5dce3', mOpts({ metalness: 0.86, roughness: 0.22 }), clippingPlanes);
    var goldPinMat = makeStandardMat('#D4BE7A', mOpts({ metalness: 0.88, roughness: 0.22 }), clippingPlanes);

    // 2. Internal metallic lead frame inside LED (faintly visible through frosted epoxy shell)
    var ledX = -0.50, ledZ = 0.0;
    [-0.27, -0.09, 0.09, 0.27].forEach(function (lz) {
      var lead = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.44, 0.032), metalMat);
      lead.position.set(ledX, yTop + 0.24, lz);
      root.add(lead);
      // Shiny silver solder dome on rear (-Y) for each of the 4 LED legs
      var ledBall = new THREE.Mesh(new THREE.SphereGeometry(0.056, 12, 8), metalMat);
      ledBall.scale.set(1, 0.65, 1);
      ledBall.position.set(ledX, yBot - 0.018, lz);
      root.add(ledBall);
    });
    var cup = boxMesh(0.16, 0.12, 0.26, '#cfd6de', mOpts({ metalness: 0.85, roughness: 0.2 }), clippingPlanes);
    cup.position.set(ledX, yTop + 0.44, ledZ);
    root.add(cup);

    // 3. Milky-white diffused 8 mm bullet RGB LED (total height 11 mm above yTop)
    var ledShellMat = makeStandardMat('#f0f4f8', {
      transparent: true,
      opacity: isTrans ? Math.min(0.84, op * 0.84) : 0.84,
      roughness: 0.45,
      metalness: 0.04
    }, clippingPlanes);
    // Lower flange (Ø 9.2 mm × 1.0 mm)
    var flange = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.10, 28), ledShellMat);
    flange.position.set(ledX, yTop + 0.05, ledZ);
    flange.castShadow = !isTrans;
    flange.receiveShadow = true;
    root.add(flange);
    // Main cylinder (Ø 8.0 mm × 6.0 mm)
    var barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.60, 28), ledShellMat);
    barrel.position.set(ledX, yTop + 0.40, ledZ);
    barrel.castShadow = !isTrans;
    barrel.receiveShadow = true;
    root.add(barrel);
    // Hemispherical top dome (r = 4.0 mm, apex at yTop + 1.10)
    var domeMesh = new THREE.Mesh(new THREE.SphereGeometry(0.40, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), ledShellMat);
    domeMesh.position.set(ledX, yTop + 0.70, ledZ);
    domeMesh.castShadow = !isTrans;
    root.add(domeMesh);

    // 4. Three horizontal black SMD 221 (220 Ω) resistors on R, G, B lines ONLY (V is direct!)
    var resSideMat = makeStandardMat('#171b21', mOpts({ roughness: 0.52 }), clippingPlanes);
    var resTopMat  = makeStandardMat('#ffffff', mOpts({ map: getRes221Texture(), roughness: 0.48 }), clippingPlanes);
    var resMats = [resSideMat, resSideMat, resTopMat, resSideMat, resSideMat, resSideMat];
    [-0.127, 0.127, 0.381].forEach(function (rz) {
      var body = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.055, 0.14), resMats);
      body.position.set(0.22, yTop + 0.028, rz);
      root.add(body);
      [-0.125, 0.125].forEach(function (ox) {
        var term = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.058, 0.145), metalMat);
        term.position.set(0.22 + ox, yTop + 0.029, rz);
        root.add(term);
      });
    });

    // 5. Right 4-pin 90° right-angle male header (V · R · G · B)
    var hdrBase = boxMesh(0.25, 0.25, 1.02, '#1c2026', mOpts({ roughness: 0.56 }), clippingPlanes);
    hdrBase.position.set(1.06, yTop + 0.125, 0);
    root.add(hdrBase);
    [-0.381, -0.127, 0.127, 0.381].forEach(function (pz) {
      // Vertical through-hole pin leg bending 90° into horizontal pin
      var vLeg = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.34, 0.064), goldPinMat);
      vLeg.position.set(1.06, yBot + 0.15, pz);
      root.add(vLeg);
      // Horizontal protruding pin (~8.6 mm past PCB edge +1.20 to +2.06)
      var hPin = new THREE.Mesh(new THREE.BoxGeometry(1.00, 0.064, 0.064), goldPinMat);
      hPin.position.set(1.56, yTop + 0.125, pz);
      root.add(hPin);
      // Subtle through-hole solder dome on rear (-Y) keeping bottommost square V pad clear
      var dome = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.028, 12), metalMat);
      dome.position.set(1.06, yBot - 0.014, pz);
      root.add(dome);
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

    // Hinge axis sits at local x = -w/2 (film hinge: 1mm outside the leaf, on the film face)
    var gapX = item.sealFilm ? 0.1 : 0;
    var faceZ = item.sealFilm ? d / 2 : 0;
    var hinge = new THREE.Group();
    hinge.position.set(-w / 2 - gapX, 0, -faceZ);
    hinge.rotation.y = angleRad;

    var props = resolveMatProps(item);
    var panel = boxMesh(w, h, d, props.color, {
      opacity: props.opacity,
      transparent: props.transparent,
      metalness: props.metalness,
      roughness: props.roughness
    }, clippingPlanes);
    panel.position.set(w / 2 + gapX, 0, faceZ);
    hinge.add(panel);
    addEdges(panel, panel.geometry, '#f59f00', 0.85, 25, clippingPlanes);

    if (!item.plainLeaf) {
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
    }

    if (item.sealFilm) {
      var upSign = Math.cos(((Number(item.rx) || 0) * Math.PI) / 180) < 0 ? -1 : 1;
      var filmT = 0.02;
      [[hinge, w + 0.7, (w + 0.7) / 2, -filmT / 2], [group, 0.5, -w / 2 - gapX - 0.25, -faceZ - filmT / 2]].forEach(function (f) {
        var film = boxMesh(f[1], h + 0.6, filmT, '#bfe3ff', { transparent: true, opacity: 0.35, roughness: 0.1 }, clippingPlanes);
        film.position.set(f[2], upSign * 0.25, f[3]);
        f[0].add(film);
        addEdges(film, film.geometry, '#5db8ff', 0.6, 25, clippingPlanes);
      });
    }
    if (item.magnet) {
      var magnet = cylMesh(0.5, 0.5, 0.25, 28, '#adb5bd', { metalness: 0.15, roughness: 0.25 }, clippingPlanes);
      magnet.rotation.x = Math.PI / 2;
      magnet.position.set(w - 0.8 + gapX, 0, faceZ + d / 2 + 0.125);
      hinge.add(magnet);
    }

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

  function buildSweptTube(item, group, clippingPlanes) {
    var vecs = item.points.map(function (p) { return new THREE.Vector3(p[0], p[1], p[2]); });
    var curve = new THREE.CatmullRomCurve3(vecs, false, 'centripetal');
    curve.arcLengthDivisions = Math.max(200, vecs.length * 12);
    var total = curve.getLength();
    var ro = Math.max(0.05, (Number(item.diameter) || Number(item.sx) || 0.6) / 2);
    var ri = Math.min(ro - 0.01, Math.max(0, (Number(item.innerDiameter) || 0) / 2));
    var hollow = ri > 0.01;
    var wallK = ro * ro - ri * ri;
    var flare = hollow && Array.isArray(item.endFit) ? item.endFit : [];
    var steps = Math.min(480, Math.max(24, Math.ceil(total / (hollow ? 0.05 : ro * 0.8))));
    var segs = hollow ? 32 : 12;
    var frames = curve.computeFrenetFrames(steps, false);

    function innerAt(fromEnd) {
      if (!flare.length) return ri;
      if (fromEnd >= flare[flare.length - 1][0]) return ri;
      for (var i = 0; i < flare.length - 1; i++) {
        var a = flare[i], b = flare[i + 1];
        if (fromEnd >= a[0] && fromEnd <= b[0]) {
          return a[1] + (b[1] - a[1]) * ((fromEnd - a[0]) / Math.max(1e-6, b[0] - a[0]));
        }
      }
      return flare[0][1];
    }

    function shell(inner) {
      var pos = [], nor = [], idx = [];
      for (var i = 0; i <= steps; i++) {
        var u = i / steps;
        var c = curve.getPointAt(u);
        var rIn = innerAt(total * (1 - u));
        var rr = inner ? rIn : (hollow ? Math.sqrt(rIn * rIn + wallK) : ro);
        for (var j = 0; j <= segs; j++) {
          var ang = (j / segs) * Math.PI * 2;
          var n = frames.normals[i].clone().multiplyScalar(Math.cos(ang)).add(frames.binormals[i].clone().multiplyScalar(Math.sin(ang)));
          pos.push(c.x + n.x * rr, c.y + n.y * rr, c.z + n.z * rr);
          if (inner) nor.push(-n.x, -n.y, -n.z); else nor.push(n.x, n.y, n.z);
        }
      }
      for (var a = 0; a < steps; a++) {
        for (var b = 0; b < segs; b++) {
          var p0 = a * (segs + 1) + b, p1 = p0 + segs + 1;
          idx.push(p0, p1, p0 + 1, p1, p1 + 1, p0 + 1);
        }
      }
      var geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      geo.setIndex(idx);
      return geo;
    }

    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var outerMat = makeStandardMat(item.color || '#cfefff', { opacity: op, transparent: op < 0.999, roughness: hollow ? 0.12 : 0.5, metalness: 0.02, side: THREE.DoubleSide }, clippingPlanes);
    var outer = new THREE.Mesh(shell(false), outerMat);
    outer.castShadow = op > 0.999;
    outer.renderOrder = hollow ? 3 : 0;
    group.add(outer);

    if (hollow) {
      var innerMat = makeStandardMat('#eefaff', { opacity: Math.min(1, op * 0.6), transparent: true, roughness: 0.2, metalness: 0.02, side: THREE.DoubleSide }, clippingPlanes);
      var innerMesh = new THREE.Mesh(shell(true), innerMat);
      innerMesh.renderOrder = 2;
      group.add(innerMesh);
    }

    [0, 1].forEach(function (u) {
      var rIn = innerAt(total * (1 - u));
      var rOut = hollow ? Math.sqrt(rIn * rIn + wallK) : ro;
      var capGeo = hollow ? new THREE.RingGeometry(rIn, rOut, segs) : new THREE.CircleGeometry(rOut, segs);
      var capMat = makeStandardMat(hollow ? '#8fcbe6' : (item.color || '#23272e'), { opacity: hollow ? 0.85 : op, transparent: hollow || op < 0.999, roughness: 0.4, side: THREE.DoubleSide }, clippingPlanes);
      var cap = new THREE.Mesh(capGeo, capMat);
      cap.position.copy(curve.getPointAt(u));
      cap.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(u).normalize());
      cap.renderOrder = 3;
      group.add(cap);
    });
  }

  function threadedProfile(rInner, rMinor, rMajor, y0, y1, pitch) {
    var pts = [new THREE.Vector2(rInner, y0), new THREE.Vector2(rMinor, y0)];
    var y = y0;
    while (y + pitch <= y1 + 1e-6) {
      pts.push(new THREE.Vector2(rMajor, y + pitch * 0.5));
      pts.push(new THREE.Vector2(rMinor, y + pitch));
      y += pitch;
    }
    pts.push(new THREE.Vector2(rMinor, y1), new THREE.Vector2(rInner, y1));
    return pts;
  }

  function polygonRing(sides, rOuter, rHole, depth, rippled) {
    var shape = new THREE.Shape();
    for (var i = 0; i < sides; i++) {
      var ang = (i / sides) * Math.PI * 2;
      var rr = rippled && i % 2 ? rOuter * 0.955 : rOuter;
      if (i === 0) shape.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
      else shape.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    }
    shape.closePath();
    var hole = new THREE.Path();
    hole.absarc(0, 0, rHole, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    return new THREE.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: false, curveSegments: 24 });
  }

  function buildBulkheadTap(item, group, clippingPlanes) {
    var SX = 1.3, SY = 2.0, SZ = 2.1;
    var scaled = new THREE.Group();
    scaled.scale.set((Number(item.sx) || SX) / SX, (Number(item.sy) || SY) / SY, (Number(item.sz) || SZ) / SZ);
    group.add(scaled);
    var root = new THREE.Group();
    root.position.set(0, -0.35, -SZ / 2);
    scaled.add(root);

    var nickel = makeStandardMat('#cdd3d9', { metalness: 0.22, roughness: 0.34, side: THREE.DoubleSide }, clippingPlanes);
    var nickelDark = makeStandardMat('#a3abb4', { metalness: 0.22, roughness: 0.42, side: THREE.DoubleSide }, clippingPlanes);
    var rubber = makeStandardMat('#14171b', { metalness: 0, roughness: 0.92, side: THREE.DoubleSide }, clippingPlanes);
    var dark = makeStandardMat('#0a0c0e', { roughness: 0.95, side: THREE.DoubleSide }, clippingPlanes);

    function add(geo, mat, x, y, z) {
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x || 0, y || 0, z || 0);
      m.castShadow = true;
      m.receiveShadow = true;
      root.add(m);
      return m;
    }

    var body = add(new THREE.LatheGeometry(threadedProfile(0.21, 0.36, 0.40, 0, 0.7, 0.075), 40), nickel);
    body.rotation.x = Math.PI / 2;
    var bore = add(new THREE.CylinderGeometry(0.212, 0.212, 0.80, 28, 1, true), nickelDark, 0, 0, 0.40);
    bore.rotation.x = Math.PI / 2;
    add(new THREE.RingGeometry(0.125, 0.215, 28), nickel, 0, 0, 0.80);
    add(new THREE.CircleGeometry(0.125, 24), dark, 0, 0, 0.803);

    var packing = add(polygonRing(48, 0.60, 0.40, 0.094, false), rubber, 0, 0, 0.606);
    packing.castShadow = false;
    var hex = add(polygonRing(6, 0.5774, 0.21, 0.40, false), nickel, 0, 0, 0.70);
    addEdges(hex, hex.geometry, '#6b737c', 0.8, 25, clippingPlanes);

    add(polygonRing(40, 0.36, 0.20, 0.08, false), rubber, 0, 0, 1.10);
    var collar = add(new THREE.CylinderGeometry(0.33, 0.33, 0.13, 28), nickelDark, 0, 0, 1.235);
    collar.rotation.x = Math.PI / 2;
    var elbow = add(new THREE.BoxGeometry(0.80, 0.80, 0.74), nickel, 0, 0, 1.67);
    addEdges(elbow, elbow.geometry, '#6b737c', 0.8, 25, clippingPlanes);
    var top = add(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 28), nickelDark, 0, 0, 2.07);
    top.rotation.x = Math.PI / 2;
    add(new THREE.BoxGeometry(0.56, 0.08, 0.012), dark, 0, 0, 2.098);

    add(new THREE.CylinderGeometry(0.30, 0.34, 0.15, 28), nickelDark, 0, 0.475, 1.70);
    var barb = add(new THREE.LatheGeometry([
      new THREE.Vector2(0.125, 0.50), new THREE.Vector2(0.195, 0.50), new THREE.Vector2(0.195, 1.28),
      new THREE.Vector2(0.175, 1.35), new THREE.Vector2(0.125, 1.35)
    ], 28), nickel, 0, 0, 1.70);
    barb.castShadow = false;
    var nut = add(polygonRing(56, 0.425, 0.304, 0.80, true), nickel, 0, 1.35, 1.70);
    nut.rotation.x = Math.PI / 2;
    addEdges(nut, nut.geometry, '#7b848d', 0.35, 12, clippingPlanes);
  }

  function buildSdpMountBlock(item, group, clippingPlanes) {
    var SX = 3.2, SY = 1.2, SZ = 3.05;
    var root = new THREE.Group();
    root.scale.set((Number(item.sx) || SX) / SX, (Number(item.sy) || SY) / SY, (Number(item.sz) || SZ) / SZ);
    group.add(root);
    var blockD = 1.0;
    var back = -SZ / 2;
    var holeY = Number(item.holeDy) || 0;
    var steel = makeStandardMat('#c6ccd3', { metalness: 0.25, roughness: 0.32 }, clippingPlanes);
    var slotMat = makeStandardMat('#1b1f24', { roughness: 0.9 }, clippingPlanes);

    var shape = new THREE.Shape();
    shape.moveTo(-SX / 2, -SY / 2);
    shape.lineTo(SX / 2, -SY / 2);
    shape.lineTo(SX / 2, SY / 2);
    shape.lineTo(-SX / 2, SY / 2);
    shape.closePath();
    var block = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: blockD, bevelEnabled: false }),
      makeStandardMat(item.color || '#7cc4ea', { opacity: item.opacity !== undefined ? item.opacity : 0.55, transparent: true, roughness: 0.18 }, clippingPlanes));
    block.position.z = back;
    root.add(block);
    addEdges(block, block.geometry, '#2f7fae', 0.9, 25, clippingPlanes);

    [-1.2, 1.2].forEach(function (hx) {
      var shank = new THREE.Mesh(new THREE.CylinderGeometry(0.125, 0.125, 2.5, 18), steel);
      shank.rotation.x = Math.PI / 2;
      shank.position.set(hx, holeY, back + 2.85 - 1.25);
      root.add(shank);
      var washer = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 24), steel);
      washer.rotation.x = Math.PI / 2;
      washer.position.set(hx, holeY, back + 2.825);
      root.add(washer);
      var head = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.235, 0.20, 24), steel);
      head.rotation.x = Math.PI / 2;
      head.position.set(hx, holeY, back + 2.95);
      root.add(head);
      [0, Math.PI / 2].forEach(function (rz) {
        var slot = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.02), slotMat);
        slot.position.set(hx, holeY, back + 3.045);
        slot.rotation.z = rz;
        root.add(slot);
      });
    });
  }

  function buildPipePath(item, group, clippingPlanes) {
    var pts = Array.isArray(item.points) ? item.points : [];
    if (pts.length < 2) return;
    if (item.smooth) {
      buildSweptTube(item, group, clippingPlanes);
      return;
    }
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

  /* ===== Colleague v4.6 New Parts (Additive Only — Existing Refined Parts Untouched) ===== */
  var _lcd1602Tex = null;
  function getLcd1602ScreenTexture() {
    if (_lcd1602Tex) return _lcd1602Tex;
    var canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    var ctx = canvas.getContext('2d');
    // Blue backlit HD44780 LCD background
    var grad = ctx.createLinearGradient(0, 0, 0, 160);
    grad.addColorStop(0, '#0b5fd1');
    grad.addColorStop(0.5, '#1372eb');
    grad.addColorStop(1, '#094db0');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 160);
    // Faint 16x2 character cells
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (var r = 0; r < 2; r++) {
      for (var c = 0; c < 16; c++) {
        ctx.fillRect(16 + c * 30, 18 + r * 68, 24, 54);
      }
    }
    ctx.fillStyle = '#e8f5ff';
    ctx.font = 'bold 42px monospace';
    ctx.textBaseline = 'middle';
    ctx.fillText('READY', 22, 46);
    ctx.font = 'bold 34px monospace';
    ctx.fillStyle = '#d0ebff';
    ctx.fillText('TAP CARD', 22, 114);
    _lcd1602Tex = makeSharedCanvasTex(canvas);
    return _lcd1602Tex;
  }

  function buildAHT20BMP280(item, group, clippingPlanes) {
    var w = item.sx || 2.0, h = item.sy || 0.45, d = item.sz || 1.6;
    var pcbT = h * 0.36;
    var pcb = boxMesh(w, pcbT, d, '#4c2a85', { roughness: 0.42 }, clippingPlanes);
    pcb.position.y = -h * 0.15;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#2e1654', 0.5, 25, clippingPlanes);
    // Mounting holes (gold rings)
    [-0.36, 0.36].forEach(function (fx) {
      var ring = cylMesh(0.16, 0.16, pcbT + 0.02, 14, '#d9b44a', { metalness: 0.75, roughness: 0.25 }, clippingPlanes);
      ring.position.set(w * fx, -h * 0.15, -d * 0.3);
      group.add(ring);
    });
    // White square AHT20 sensor package with dark sensor window
    var aht = boxMesh(0.55, 0.14, 0.55, '#f1f3f5', { roughness: 0.55 }, clippingPlanes);
    aht.position.set(-w * 0.18, pcbT * 0.5 - h * 0.15 + 0.07, -d * 0.02);
    group.add(aht);
    var ahtWin = boxMesh(0.24, 0.03, 0.24, '#212529', { roughness: 0.6 }, clippingPlanes);
    ahtWin.position.set(-w * 0.18, pcbT * 0.5 - h * 0.15 + 0.145, -d * 0.02);
    group.add(ahtWin);
    // Silver metal BMP280 barometer can
    var bmp = boxMesh(0.32, 0.12, 0.26, '#c8d0d8', { metalness: 0.85, roughness: 0.22 }, clippingPlanes);
    bmp.position.set(w * 0.22, pcbT * 0.5 - h * 0.15 + 0.06, -d * 0.05);
    group.add(bmp);
    var bmpHole = cylMesh(0.04, 0.04, 0.03, 10, '#111418', {}, clippingPlanes);
    bmpHole.position.set(w * 0.22, pcbT * 0.5 - h * 0.15 + 0.125, -d * 0.05);
    group.add(bmpHole);
    // 4-pin header along front edge (VIN, GND, SCL, SDA)
    var hdr = boxMesh(w * 0.56, 0.16, 0.22, '#1d2127', { roughness: 0.5 }, clippingPlanes);
    hdr.position.set(0, pcbT * 0.5 - h * 0.15 + 0.08, d * 0.36);
    group.add(hdr);
    for (var i = 0; i < 4; i++) {
      var pin = boxMesh(0.05, 0.32, 0.05, '#e2c15d', { metalness: 0.85, roughness: 0.25 }, clippingPlanes);
      pin.position.set(-w * 0.18 + i * (w * 0.12), pcbT * 0.5 - h * 0.15 + 0.18, d * 0.36);
      group.add(pin);
    }
  }

  function buildLeakCopper(item, group, clippingPlanes) {
    var w = item.sx || 3.0, h = item.sy || 0.25, d = item.sz || 1.4;
    var base = boxMesh(w, h * 0.35, d, '#d8d2c5', { opacity: 0.72, transparent: true, roughness: 0.85 }, clippingPlanes);
    base.position.y = -h * 0.22;
    group.add(base);
    // Two parallel bare copper wires spaced 1.0 cm apart
    [-0.5, 0.5].forEach(function (dz) {
      var wire = cylMesh(0.07, 0.07, w * 0.94, 12, '#c87533', { metalness: 0.88, roughness: 0.24 }, clippingPlanes);
      wire.rotation.z = Math.PI / 2;
      wire.position.set(0, 0.02, dz);
      group.add(wire);
      var tap = boxMesh(0.24, 0.12, 0.24, dz < 0 ? '#ae3ec9' : '#212529', { roughness: 0.5 }, clippingPlanes);
      tap.position.set(-w * 0.44, 0.04, dz);
      group.add(tap);
    });
  }

  function buildDoorFoilContact(item, group, clippingPlanes) {
    var w = item.sx || 3.0, h = item.sy || 0.25, d = item.sz || 1.2;
    var frame = boxMesh(w, h * 0.45, d, '#495057', { roughness: 0.75 }, clippingPlanes);
    frame.position.y = -h * 0.2;
    group.add(frame);
    // Two separated silver foil pads with central insulating gap
    [-w * 0.24, w * 0.24].forEach(function (dx, idx) {
      var pad = boxMesh(w * 0.38, h * 0.22, d * 0.76, '#d9e0e8', { metalness: 0.85, roughness: 0.18 }, clippingPlanes);
      pad.position.set(dx, h * 0.08, 0);
      group.add(pad);
      var tap = cylMesh(0.07, 0.07, 0.18, 10, idx === 0 ? '#2f9e44' : '#212529', {}, clippingPlanes);
      tap.position.set(dx + (idx === 0 ? -w * 0.14 : w * 0.14), h * 0.16, d * 0.32);
      group.add(tap);
    });
  }

  function buildIMX477HQCam(item, group, clippingPlanes) {
    var w = item.sx || 3.8, h = item.sy || 3.8, d = item.sz || 4.2;
    var pcb = boxMesh(w, h, 0.28, '#1f5132', { roughness: 0.42 }, clippingPlanes);
    pcb.position.z = -d * 0.38;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#0f2d1b', 0.45, 25, clippingPlanes);
    // Corner M2.5 mounting pads
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (pt) {
      var m = cylMesh(0.2, 0.2, 0.32, 12, '#d9b44a', { metalness: 0.75, roughness: 0.25 }, clippingPlanes);
      m.rotation.x = Math.PI / 2;
      m.position.set(pt[0] * w * 0.39, pt[1] * h * 0.39, -d * 0.38);
      group.add(m);
    });
    // Silver anodized tripod mount block
    var tripod = boxMesh(w * 0.62, h * 0.36, d * 0.24, '#aeb6bf', { metalness: 0.82, roughness: 0.28 }, clippingPlanes);
    tripod.position.set(0, -h * 0.3, -d * 0.18);
    group.add(tripod);
    // CS-mount base ring
    var cs = cylMesh(1.32, 1.38, d * 0.26, 24, '#212529', { metalness: 0.45, roughness: 0.38 }, clippingPlanes);
    cs.rotation.x = Math.PI / 2;
    cs.position.z = -d * 0.18;
    group.add(cs);
    // 6mm lens barrel (stepped knurled rings)
    var barrel = cylMesh(1.48, 1.48, d * 0.46, 24, '#16191d', { metalness: 0.35, roughness: 0.45 }, clippingPlanes);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = d * 0.12;
    group.add(barrel);
    var accentRing = cylMesh(1.5, 1.5, 0.16, 24, '#c8d0d8', { metalness: 0.85, roughness: 0.22 }, clippingPlanes);
    accentRing.rotation.x = Math.PI / 2;
    accentRing.position.z = d * 0.04;
    group.add(accentRing);
    // Front coated optical glass element
    var glass = cylMesh(1.12, 1.12, 0.12, 24, '#1d4ed8', { metalness: 0.25, roughness: 0.08, opacity: 0.88, transparent: true }, clippingPlanes);
    glass.rotation.x = Math.PI / 2;
    glass.position.z = d * 0.36;
    group.add(glass);
  }

  function buildLCD1602I2C(item, group, clippingPlanes) {
    var w = item.sx || 8.0, h = item.sy || 3.6, d = item.sz || 1.9;
    var pcb = boxMesh(w, h, 0.22, '#1e6f50', { roughness: 0.44 }, clippingPlanes);
    pcb.position.z = -d * 0.08;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#124330', 0.45, 25, clippingPlanes);
    // 4 corner M3 holes
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (pt) {
      var pad = cylMesh(0.24, 0.24, 0.25, 12, '#d8b44e', { metalness: 0.72, roughness: 0.28 }, clippingPlanes);
      pad.rotation.x = Math.PI / 2;
      pad.position.set(pt[0] * (w / 2 - 0.35), pt[1] * (h / 2 - 0.35), -d * 0.08);
      group.add(pad);
    });
    // Black front metal bezel
    var bezel = boxMesh(w * 0.89, h * 0.67, 0.65, '#1b1f24', { metalness: 0.55, roughness: 0.32 }, clippingPlanes);
    bezel.position.z = 0.28;
    group.add(bezel);
    // Blue backlit LCD screen face
    var scrMat = new THREE.MeshStandardMaterial({
      map: getLcd1602ScreenTexture(),
      emissive: new THREE.Color('#0b5fd1'),
      emissiveMap: getLcd1602ScreenTexture(),
      emissiveIntensity: 0.32,
      roughness: 0.2,
      metalness: 0.05,
      clippingPlanes: clippingPlanes || []
    });
    var scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 0.48), scrMat);
    scr.position.z = 0.615;
    group.add(scr);
    // Rear PCF8574 I2C backpack
    var bp = boxMesh(w * 0.52, h * 0.53, 0.26, '#1c2026', { roughness: 0.55 }, clippingPlanes);
    bp.position.set(w * 0.12, 0.0, -0.45);
    group.add(bp);
    // Blue contrast trimmer potentiometer on backpack
    var pot = boxMesh(0.7, 0.7, 0.38, '#1971c2', { roughness: 0.45 }, clippingPlanes);
    pot.position.set(w * 0.24, 0.3, -0.68);
    group.add(pot);
    if (item.i2cSide) {
      var strip = boxMesh(0.25, 1.02, 0.25, '#14171b', { roughness: 0.6 }, clippingPlanes);
      strip.position.set(-w * 0.14 - 0.125, -0.069, -0.45);
      group.add(strip);
      for (var k = 0; k < 4; k++) {
        var sp = boxMesh(0.6, 0.064, 0.064, '#e2c15d', { metalness: 0.82, roughness: 0.24 }, clippingPlanes);
        sp.position.set(-w * 0.14 - 0.55, -0.45 + k * 0.254, -0.45);
        group.add(sp);
      }
      return;
    }
    // 4-pin I2C header (GND/VCC/SDA/SCL)
    for (var i = 0; i < 4; i++) {
      var p = boxMesh(0.08, 0.08, 0.6, '#e2c15d', { metalness: 0.82, roughness: 0.24 }, clippingPlanes);
      p.position.set(-w * 0.12, -0.45 + i * 0.254, -0.68);
      group.add(p);
    }
  }

  function buildServoSF006C(item, group, clippingPlanes) {
    var w = item.sx || 3.25, h = item.sy || 2.73, d = item.sz || 1.63;
    var body = boxMesh(w, h * 0.76, d, item.color || '#2b303a', { roughness: 0.42 }, clippingPlanes);
    body.position.y = -h * 0.08;
    group.add(body);
    addEdges(group, body.geometry, '#111418', 0.45, 25, clippingPlanes);
    // Side mounting ears
    var ear = boxMesh(w * 1.32, h * 0.1, d, '#252a33', { roughness: 0.45 }, clippingPlanes);
    ear.position.y = h * 0.16;
    group.add(ear);
    // SunFounder amber/yellow label stripe on front face
    var lbl = boxMesh(w * 0.68, h * 0.24, 0.04, '#f59f00', { roughness: 0.5 }, clippingPlanes);
    lbl.position.set(-w * 0.08, -h * 0.08, d / 2 + 0.02);
    group.add(lbl);
    // Clutch collar + metal output spline
    var collar = cylMesh(d * 0.36, d * 0.4, h * 0.18, 18, '#3d4450', { roughness: 0.38 }, clippingPlanes);
    collar.position.set(w * 0.22, h * 0.36, 0);
    group.add(collar);
    var spline = cylMesh(d * 0.16, d * 0.16, h * 0.1, 14, '#c8d0d8', { metalness: 0.85, roughness: 0.2 }, clippingPlanes);
    spline.position.set(w * 0.22, h * 0.45, 0);
    group.add(spline);
    // White servo horn arm
    var horn = boxMesh(w * 0.74, h * 0.09, d * 0.28, '#f8f9fa', { roughness: 0.48 }, clippingPlanes);
    horn.position.set(w * 0.44, h * 0.46, 0);
    group.add(horn);
  }

  function buildHumidWick(item, group, clippingPlanes) {
    var w = item.sx || 9.6, h = item.sy || 10.0, d = item.sz || 0.8;
    // Soft white non-woven fabric wrap sheet
    var wrap = boxMesh(w, h, d, '#f1f3f5', { roughness: 0.92, opacity: 0.92, transparent: true }, clippingPlanes);
    group.add(wrap);
    addEdges(group, wrap.geometry, '#ced4da', 0.45, 25, clippingPlanes);
    // 4 internal vertical cotton humidifier filter cores (Ø8mm each)
    for (var i = 0; i < 4; i++) {
      var xPos = -w * 0.36 + i * (w * 0.24);
      var core = cylMesh(Math.min(0.4, d * 0.48), Math.min(0.4, d * 0.48), h * 0.99, 14, '#e4dfd5', { roughness: 0.95 }, clippingPlanes);
      core.position.set(xPos, 0, 0);
      group.add(core);
    }
    // Thin elastic/stitch bands holding the non-woven wrap
    [-h * 0.32, h * 0.32].forEach(function (by) {
      var band = boxMesh(w * 1.01, 0.22, d * 1.04, '#cbd5e1', { roughness: 0.75 }, clippingPlanes);
      band.position.y = by;
      group.add(band);
    });
  }

  var _megaShieldV2TopTex = null;
  var _megaShieldV2BotTex = null;

  function getMegaShieldV2TopTexture() {
    if (_megaShieldV2TopTex) return _megaShieldV2TopTex;
    var CW = 1024, CH = 594;
    var canvas = document.createElement('canvas');
    canvas.width = CW; canvas.height = CH;
    var ctx = canvas.getContext('2d');
    var W = 10.0, D = 5.8;
    var px = function (bx) { return ((bx + W / 2) / W) * CW; };
    var py = function (bz) { return ((bz + D / 2) / D) * CH; };

    // Deep cobalt navy blue soldermask
    var g = ctx.createLinearGradient(0, 0, CW, CH);
    g.addColorStop(0, '#174596');
    g.addColorStop(0.55, '#123A80');
    g.addColorStop(1, '#0D2B61');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, CW, CH);

    // Subtle PCB bus routing traces
    ctx.strokeStyle = 'rgba(42, 108, 214, 0.45)';
    ctx.lineWidth = 2.6;
    [-1.4, 0.0, 1.4].forEach(function (rz) {
      ctx.beginPath(); ctx.moveTo(px(-3.4), py(rz)); ctx.lineTo(px(3.9), py(rz)); ctx.stroke();
    });
    [-2.5, -1.2, 0.1, 1.4, 2.7].forEach(function (rx) {
      ctx.beginPath(); ctx.moveTo(px(rx), py(-2.3)); ctx.lineTo(px(rx), py(2.4)); ctx.stroke();
    });

    function drawPadRow(xCenter, bz, count, pitch, labels, lblYOff, lblFs, headerTxt, headerYOff) {
      var sx0 = xCenter - ((count - 1) * pitch) / 2;
      var rw = (count - 1) * pitch + 0.24;
      ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(px(sx0 - 0.12), py(bz - 0.11), (rw / W) * CW, (0.22 / D) * CH);
      if (headerTxt) {
        ctx.fillStyle = '#f1f5f9';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(headerTxt, px(xCenter), py(bz + headerYOff));
      }
      for (var i = 0; i < count; i++) {
        var cx = px(sx0 + i * pitch), cy = py(bz);
        ctx.beginPath(); ctx.arc(cx, cy, 6.2, 0, Math.PI * 2); ctx.fillStyle = '#d8e0e8'; ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, 2.7, 0, Math.PI * 2); ctx.fillStyle = '#0a224d'; ctx.fill();
        if (labels && labels[i]) {
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold ' + (lblFs || 9.5) + 'px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(labels[i], cx, py(bz + lblYOff));
        }
      }
    }

    // Top 3 pass-through pad blocks aligned to Mega 2560 top sockets
    drawPadRow(-2.006, -2.56, 8, 0.254, ['AREF','GND','13','12','11','10','9','8'], 0.23, 8.2);
    drawPadRow( 0.16,  -2.56, 8, 0.254, ['7','6','5','4','3','2','TX0','RX0'], 0.23, 9.0);
    drawPadRow( 2.36,  -2.56, 8, 0.254, ['TX3','RX3','TX2','RX2','TX1','RX1','SDA','SCL'], 0.23, 8.0);
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(px(-2.40), py(-2.22)); ctx.lineTo(px(0.32), py(-2.22)); ctx.stroke();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PWM', px(-1.04), py(-2.12));

    // Left column silkscreen
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 11px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PWR_SEL', px(-4.15), py(-1.26));
    ctx.save();
    ctx.translate(px(-4.72), py(-0.56)); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('GND', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(px(-4.72), py(0.02)); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 10px sans-serif'; ctx.fillText('VCC', 0, 0);
    ctx.restore();
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText('RESET', px(-4.15), py(0.45));
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 12px sans-serif';
    ctx.fillText('Arduino MEGA', px(-4.15), py(1.38));
    ctx.fillStyle = '#dbeafe'; ctx.font = 'bold 11.5px sans-serif';
    ctx.fillText('Sensor Shield', px(-4.15), py(1.56));
    ctx.fillStyle = '#fde68a'; ctx.font = 'bold 12px sans-serif';
    ctx.fillText('v2.0', px(-4.15), py(1.74));
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 11px sans-serif';
    ctx.fillText('ICSP', px(-4.15), py(2.60));

    // 18 G/V/S block labels
    var blockX = [-2.52, -1.36, -0.20, 0.96, 2.12, 3.28];
    var mRows = [
      { zc: -1.48, lbls: [['AREF','GND','13','12'],['11','10','9','8'],['7','6','5','4'],['3','2','1','0'],['14','15','16','17'],['18','19','20','21']], sec: 'DIGITAL', secX: 0.38 },
      { zc: -0.22, lbls: [['22','23','24','25'],['26','27','28','29'],['30','31','32','33'],['34','35','36','37'],['38','39','40','41'],['42','43','44','45']], sec: 'ANALOG',  secX: 1.54 },
      { zc:  1.04, lbls: [['46','47','48','49'],['50','51','52','53'],['A0','A1','A2','A3'],['A4','A5','A6','A7'],['A8','A9','A10','A11'],['A12','A13','A14','A15']], sec: null }
    ];
    mRows.forEach(function (mr) {
      ['G', 'V', 'S'].forEach(function (rk, ri) {
        ctx.fillStyle = rk === 'G' ? '#cbd5e1' : (rk === 'V' ? '#fca5a5' : '#fde68a');
        ctx.font = 'bold 11.5px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(rk, px(-3.16), py(mr.zc + (ri - 1) * 0.254));
      });
      mr.lbls.forEach(function (cols, bi) {
        var bx = blockX[bi];
        cols.forEach(function (txt, ci) {
          var cx = px(bx + (ci - 1.5) * 0.254);
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold ' + (txt.length >= 3 ? 8.2 : 10.5) + 'px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(txt, cx, py(mr.zc + 0.50));
        });
      });
      if (mr.sec) {
        ctx.fillStyle = '#dbeafe'; ctx.font = 'bold 11.5px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(mr.sec, px(mr.secX), py(mr.zc + 0.70));
      }
    });

    // Bottom peripheral labels + pass-through pad rows
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10.5px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Bluetooth +', px(-1.42), py(1.78));
    ctx.fillText('SD Card +',   px( 0.26), py(1.78));
    ctx.fillText('APC220 -',    px( 2.02), py(1.78));
    ctx.fillStyle = '#bbf7d0';
    ctx.fillText('PWR',         px( 3.36), py(1.78));
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 10px sans-serif';
    ctx.fillText('URF01 +',     px(-2.40), py(2.26));

    drawPadRow(-1.12, 2.58, 6, 0.254, ['RST','3V3','5V','GND','GND','VIN'], -0.22, 7.6);
    drawPadRow( 0.68, 2.58, 8, 0.254, ['0','1','2','3','4','5','6','7'], -0.22, 8.6, 'ANALOG IN', 0.205);
    drawPadRow( 2.74, 2.58, 8, 0.254, ['8','9','10','11','12','13','14','15'], -0.22, 8.4);

    // Right 2×18 pass-through pad column (matches Arduino Mega 2560: 5V/5V, 22..53, GND/GND)
    ctx.save();
    ctx.translate(px(3.92), py(0)); ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#dbeafe'; ctx.font = 'bold 10.5px sans-serif'; ctx.fillText('DIGITAL', 0, 0);
    ctx.restore();
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.85)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(px(4.12), py(-2.38), (0.56 / W) * CW, (4.76 / D) * CH);
    for (var ri = 0; ri < 18; ri++) {
      var pz = -2.16 + ri * 0.254;
      [4.27, 4.53].forEach(function (pxv) {
        ctx.beginPath(); ctx.arc(px(pxv), py(pz), 5.6, 0, Math.PI * 2); ctx.fillStyle = '#d8e0e8'; ctx.fill();
        ctx.beginPath(); ctx.arc(px(pxv), py(pz), 2.5, 0, Math.PI * 2); ctx.fillStyle = '#0a224d'; ctx.fill();
      });
      var lLbl = ri === 0 ? '5V' : (ri === 17 ? 'GND' : String(20 + ri * 2));
      var rLbl = ri === 0 ? '5V' : (ri === 17 ? 'GND' : String(21 + ri * 2));
      ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 7.6px sans-serif';
      ctx.textAlign = 'right'; ctx.fillText(lLbl, px(4.10), py(pz));
      ctx.textAlign = 'left';  ctx.fillText(rLbl, px(4.70), py(pz));
    }

    _megaShieldV2TopTex = makeSharedCanvasTex(canvas);
    return _megaShieldV2TopTex;
  }

  function getMegaShieldV2BottomTexture() {
    if (_megaShieldV2BotTex) return _megaShieldV2BotTex;
    var CW = 1024, CH = 594;
    var canvas = document.createElement('canvas');
    canvas.width = CW; canvas.height = CH;
    var ctx = canvas.getContext('2d');
    var W = 10.0, D = 5.8;
    var px = function (bx) { return ((bx + W / 2) / W) * CW; };
    var py = function (bz) { return ((bz + D / 2) / D) * CH; };

    ctx.fillStyle = '#0E306B';
    ctx.fillRect(0, 0, CW, CH);

    // Copper routing lines
    ctx.strokeStyle = 'rgba(37, 99, 200, 0.5)';
    ctx.lineWidth = 2.4;
    [-1.48, -0.22, 1.04].forEach(function (rz) {
      ctx.beginPath(); ctx.moveTo(px(-3.6), py(rz)); ctx.lineTo(px(4.1), py(rz)); ctx.stroke();
    });

    // 18 blocks × 12 silver solder pad dots = 216 dots
    var blockX = [-2.52, -1.36, -0.20, 0.96, 2.12, 3.28];
    [-1.48, -0.22, 1.04].forEach(function (zc) {
      blockX.forEach(function (bx) {
        for (var ix = 0; ix < 4; ix++) {
          for (var iz = 0; iz < 3; iz++) {
            var sx = px(bx + (ix - 1.5) * 0.254);
            var sy = py(zc + (iz - 1) * 0.254);
            ctx.beginPath(); ctx.arc(sx, sy, 5.2, 0, Math.PI * 2); ctx.fillStyle = '#d4dce4'; ctx.fill();
            ctx.beginPath(); ctx.arc(sx, sy, 1.8, 0, Math.PI * 2); ctx.fillStyle = '#64748b'; ctx.fill();
          }
        }
      });
    });

    // White RoHS check logo (top-left of underside)
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2.6;
    ctx.strokeRect(px(-4.35), py(-2.22), 92, 42);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 20px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('✓ RoHS', px(-4.35) + 46, py(-2.22) + 21);

    ctx.fillStyle = '#93c5fd'; ctx.font = 'bold 14px sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('MEGA Sensor Shield V2.0 · 100×58mm', px(0.2), py(2.12));

    _megaShieldV2BotTex = makeSharedCanvasTex(canvas);
    return _megaShieldV2BotTex;
  }

  function buildMegaSensorShieldV2(item, group, clippingPlanes) {
    // Arduino Mega Sensor Shield V2.0 — 100 × 58 × 20 mm
    // Vertical stack: 9.5 mm downward stacking pins + 1.6 mm PCB + 8.9 mm top blue screw terminal/headers = 20.0 mm
    var w = Math.max(2, Number(item.sx) || 10.0);
    var h = Math.max(0.6, Number(item.sy) || 2.0);
    var d = Math.max(2, Number(item.sz) || 5.8);
    var op = item.opacity !== undefined ? Number(item.opacity) : 1;
    var isTrans = op < 0.999;

    function mOpts(extra) {
      var o = Object.assign({}, extra || {});
      if (isTrans) { o.opacity = op; o.transparent = true; }
      return o;
    }

    var W = 10.0, D = 5.8, H = 2.0, pcbT = 0.16;
    var yBot = -0.05;          // -1.00 to -0.05 = 9.5 mm downward stacking pins
    var yTop = yBot + pcbT;    // +0.11 (+0.11 to +1.00 = 8.9 mm top terminal/headers)

    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    // 1. Stepped-notch PCB (100 × 58 × 1.6 mm) + 4 corner mounting holes
    var shape = new THREE.Shape();
    shape.moveTo(-5.00,  2.90);
    shape.lineTo(-5.00, -2.90);
    shape.lineTo( 4.75, -2.90);
    shape.lineTo( 4.75, -2.36);
    shape.lineTo( 5.00, -2.11);
    shape.lineTo( 5.00,  0.80);
    shape.lineTo( 4.75,  1.05);
    shape.lineTo( 4.75,  2.90);
    shape.closePath();

    var holePts = [[-4.64, -2.56], [3.62, -2.56], [-3.28, 2.58], [4.38, 2.60]];
    holePts.forEach(function (hp) {
      var p = new THREE.Path();
      p.absarc(hp[0], -hp[1], 0.155, 0, Math.PI * 2, true);
      shape.holes.push(p);
    });

    var pcbGeo = new THREE.ExtrudeGeometry(shape, { depth: pcbT, bevelEnabled: false, curveSegments: 16 });
    pcbGeo.rotateX(-Math.PI / 2);
    var pcbMesh = new THREE.Mesh(pcbGeo, makeStandardMat('#143A82', mOpts({ roughness: 0.42, metalness: 0.08 }), clippingPlanes));
    pcbMesh.position.y = yBot;
    pcbMesh.castShadow = !isTrans;
    pcbMesh.receiveShadow = true;
    root.add(pcbMesh);

    var topGeo = new THREE.ShapeGeometry(shape, 16);
    var tPos = topGeo.attributes.position, tUv = topGeo.attributes.uv;
    for (var ti = 0; ti < tPos.count; ti++) tUv.setXY(ti, (tPos.getX(ti) + W / 2) / W, (tPos.getY(ti) + D / 2) / D);
    tUv.needsUpdate = true;
    topGeo.rotateX(-Math.PI / 2);
    var topCap = new THREE.Mesh(topGeo, makeStandardMat('#ffffff', mOpts({ map: getMegaShieldV2TopTexture(), roughness: 0.36, metalness: 0.06 }), clippingPlanes));
    topCap.position.y = yTop + 0.004;
    topCap.receiveShadow = true;
    root.add(topCap);

    var botGeo = new THREE.ShapeGeometry(shape, 16);
    var bPos = botGeo.attributes.position, bUv = botGeo.attributes.uv;
    for (var bi = 0; bi < bPos.count; bi++) bUv.setXY(bi, (bPos.getX(bi) + W / 2) / W, (D / 2 - bPos.getY(bi)) / D);
    bUv.needsUpdate = true;
    botGeo.rotateX(-Math.PI / 2);
    if (botGeo.index) {
      var idx = botGeo.index.array;
      for (var ii = 0; ii < idx.length; ii += 3) { var tmp = idx[ii + 1]; idx[ii + 1] = idx[ii + 2]; idx[ii + 2] = tmp; }
      botGeo.index.needsUpdate = true;
    }
    botGeo.computeVertexNormals();
    var botCap = new THREE.Mesh(botGeo, makeStandardMat('#ffffff', mOpts({ map: getMegaShieldV2BottomTexture(), roughness: 0.45, metalness: 0.05 }), clippingPlanes));
    botCap.position.y = yBot - 0.004;
    root.add(botCap);

    var ringMat = makeStandardMat('#c8d0d8', mOpts({ metalness: 0.78, roughness: 0.28, side: THREE.DoubleSide }), clippingPlanes);
    holePts.forEach(function (hp) {
      var r = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.158, pcbT + 0.008, 16, 1, true), ringMat);
      r.position.set(hp[0], yBot + pcbT / 2, hp[1]);
      root.add(r);
    });

    // 2. Merged BufferGeometry batches for high-performance rendering of 300+ pins & black bases (2 draw calls!)
    var blkPos = [], blkNrm = [];
    var pinPos = [], pinNrm = [];
    function pushMergedBox(posArr, nrmArr, cx, cy, cz, sx, sy, sz) {
      var hx = sx / 2, hy = sy / 2, hz = sz / 2;
      var xA = cx - hx, xB = cx + hx, yA = cy - hy, yB = cy + hy, zA = cz - hz, zB = cz + hz;
      var faces = [
        [[xA,yB,zA],[xA,yB,zB],[xB,yB,zB],[xB,yB,zA],[0,1,0]],
        [[xA,yA,zA],[xB,yA,zA],[xB,yA,zB],[xA,yA,zB],[0,-1,0]],
        [[xA,yB,zA],[xA,yA,zA],[xA,yA,zB],[xA,yB,zB],[-1,0,0]],
        [[xB,yB,zA],[xB,yB,zB],[xB,yA,zB],[xB,yA,zA],[1,0,0]],
        [[xA,yB,zB],[xA,yA,zB],[xB,yA,zB],[xB,yB,zB],[0,0,1]],
        [[xA,yB,zA],[xB,yB,zA],[xB,yA,zA],[xA,yA,zA],[0,0,-1]]
      ];
      faces.forEach(function (fc) {
        var v0 = fc[0], v1 = fc[1], v2 = fc[2], v3 = fc[3], n = fc[4];
        posArr.push(v0[0],v0[1],v0[2], v1[0],v1[1],v1[2], v2[0],v2[1],v2[2],
                    v0[0],v0[1],v0[2], v2[0],v2[1],v2[2], v3[0],v3[1],v3[2]);
        for (var ni = 0; ni < 6; ni++) nrmArr.push(n[0], n[1], n[2]);
      });
    }
    function addMaleHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      pushMergedBox(blkPos, blkNrm, xc, yTop + 0.125, zc, colsX * p, 0.25, rowsZ * p);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var gx = xc - ((colsX - 1) * p) / 2 + ix * p;
          var gz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          pushMergedBox(pinPos, pinNrm, gx, yTop + 0.44, gz, 0.064, 0.78, 0.064);
        }
      }
    }
    function addDownwardStackHeader(xc, zc, colsX, rowsZ) {
      var p = 0.254;
      pushMergedBox(blkPos, blkNrm, xc, yBot - 0.125, zc, colsX * p, 0.25, rowsZ * p);
      for (var ix = 0; ix < colsX; ix++) {
        for (var iz = 0; iz < rowsZ; iz++) {
          var gx = xc - ((colsX - 1) * p) / 2 + ix * p;
          var gz = zc - ((rowsZ - 1) * p) / 2 + iz * p;
          pushMergedBox(pinPos, pinNrm, gx, -0.525, gz, 0.064, 0.95, 0.064); // reaches y = -1.00 (exact 20 mm total height)
        }
      }
    }

    // 18 G/V/S 3×4 male header blocks = 216 pins
    var blockX = [-2.52, -1.36, -0.20, 0.96, 2.12, 3.28];
    [-1.48, -0.22, 1.04].forEach(function (zc) {
      blockX.forEach(function (bx) { addMaleHeader(bx, zc, 4, 3); });
    });

    // Left PWR_SEL jumper cap + ICSP 2×3 male header
    pushMergedBox(blkPos, blkNrm, -4.15, yTop + 0.30, -1.55, 0.56, 0.60, 0.28);
    addMaleHeader(-4.15, 2.15, 3, 2);

    // Bottom peripheral headers: URF01 (4P), Bluetooth (6P), SD Card (6P 90° right-angle), APC220 (7P female socket)
    addMaleHeader(-2.40, 2.58, 4, 1);
    addMaleHeader(-1.42, 2.02, 6, 1);
    // SD Card 90° right-angle pins protruding forward (+Z)
    pushMergedBox(blkPos, blkNrm, 0.26, yTop + 0.125, 1.94, 6 * 0.254, 0.25, 0.24);
    for (var sdi = 0; sdi < 6; sdi++) {
      var sdx = 0.26 - (5 * 0.254) / 2 + sdi * 0.254;
      pushMergedBox(pinPos, pinNrm, sdx, yTop + 0.14, 2.22, 0.064, 0.064, 0.42);
    }
    // APC220 7-pin black female socket body (beveled cavity hints added below)
    pushMergedBox(blkPos, blkNrm, 2.02, yTop + 0.425, 2.02, 7 * 0.254, 0.85, 0.254);

    // 7 downward stacking male pin blocks aligned millimeter-for-millimeter with buildArduinoMega sockets
    addDownwardStackHeader( 2.36,   -2.38, 8, 1);
    addDownwardStackHeader( 0.16,   -2.38, 8, 1);
    addDownwardStackHeader(-2.006,  -2.38, 8, 1);
    addDownwardStackHeader(-1.586,   2.38, 6, 1);
    addDownwardStackHeader( 0.32,    2.38, 8, 1);
    addDownwardStackHeader( 2.46,    2.38, 8, 1);
    addDownwardStackHeader( 4.34,    0.0,  2, 18);

    var blkGeo = new THREE.BufferGeometry();
    blkGeo.setAttribute('position', new THREE.Float32BufferAttribute(blkPos, 3));
    blkGeo.setAttribute('normal',   new THREE.Float32BufferAttribute(blkNrm, 3));
    var blkMesh = new THREE.Mesh(blkGeo, makeStandardMat('#1b1f24', mOpts({ roughness: 0.56 }), clippingPlanes));
    blkMesh.castShadow = !isTrans;
    blkMesh.receiveShadow = true;
    root.add(blkMesh);

    var pinGeo = new THREE.BufferGeometry();
    pinGeo.setAttribute('position', new THREE.Float32BufferAttribute(pinPos, 3));
    pinGeo.setAttribute('normal',   new THREE.Float32BufferAttribute(pinNrm, 3));
    var pinMesh = new THREE.Mesh(pinGeo, makeStandardMat('#d8e0e8', mOpts({ metalness: 0.88, roughness: 0.18 }), clippingPlanes));
    root.add(pinMesh);

    // APC220 top dark socket hole accents
    var cavMat = makeStandardMat('#08090b', mOpts({ roughness: 0.95 }), clippingPlanes);
    for (var ai = 0; ai < 7; ai++) {
      var ax = 2.02 - 3 * 0.254 + ai * 0.254;
      var cav = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.02, 0.11), cavMat);
      cav.position.set(ax, yTop + 0.855, 2.02);
      root.add(cav);
    }

    // 3. Blue 2-pin screw terminal block (height = 8.9 mm -> reaches exact y = +1.00!)
    var term = boxMesh(0.92, 0.89, 1.08, '#1F82D6', mOpts({ roughness: 0.42, metalness: 0.05 }), clippingPlanes);
    term.position.set(-4.15, yTop + 0.445, -0.28);
    root.add(term);
    [-0.55, -0.01].forEach(function (tz) {
      var entry = boxMesh(0.12, 0.34, 0.32, '#0d2238', mOpts({ roughness: 0.9 }), clippingPlanes);
      entry.position.set(-4.58, yTop + 0.30, tz);
      root.add(entry);
      var scr = cylMesh(0.16, 0.16, 0.05, 16, '#d8e0e8', mOpts({ metalness: 0.88, roughness: 0.2 }), clippingPlanes);
      scr.position.set(-4.15, yTop + 0.89, tz);
      root.add(scr);
      var sl1 = boxMesh(0.22, 0.02, 0.04, '#343a40', mOpts({ roughness: 0.7 }), clippingPlanes);
      sl1.position.set(-4.15, yTop + 0.918, tz);
      root.add(sl1);
      var sl2 = boxMesh(0.04, 0.02, 0.22, '#343a40', mOpts({ roughness: 0.7 }), clippingPlanes);
      sl2.position.set(-4.15, yTop + 0.918, tz);
      root.add(sl2);
    });

    // 4. RESET tactile switch (6×6 mm silver housing + black round plunger)
    var rstBase = boxMesh(0.60, 0.28, 0.60, '#d2d9e0', mOpts({ metalness: 0.78, roughness: 0.28 }), clippingPlanes);
    rstBase.position.set(-4.15, yTop + 0.14, 0.88);
    root.add(rstBase);
    var rstBtn = cylMesh(0.175, 0.175, 0.22, 16, '#1f2328', mOpts({ roughness: 0.45 }), clippingPlanes);
    rstBtn.position.set(-4.15, yTop + 0.32, 0.88);
    root.add(rstBtn);

    // 5. PWR green SMD LED + 102 resistor
    var pwrLed = boxMesh(0.22, 0.10, 0.14, '#22c55e', mOpts({ emissive: '#15803d', emissiveIntensity: 0.45, roughness: 0.3 }), clippingPlanes);
    pwrLed.position.set(3.26, yTop + 0.05, 2.02);
    root.add(pwrLed);
    var pwrRes = boxMesh(0.22, 0.08, 0.12, '#1b1f24', mOpts({ roughness: 0.55 }), clippingPlanes);
    pwrRes.position.set(3.58, yTop + 0.04, 2.02);
    root.add(pwrRes);
  }

  function buildFanBoard12V(item, group, clippingPlanes) {
    var w = item.sx || 7.0, h = item.sy || 1.8, d = item.sz || 5.0;
    var pcb = boxMesh(w, 0.2, d, '#2f6f44', { roughness: 0.65 }, clippingPlanes);
    pcb.position.y = -h * 0.35;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#1d472b', 0.45, 25, clippingPlanes);
    // 3x 4-pin fan headers (F1, F2, F3)
    [-1.9, 0, 1.9].forEach(function (hx) {
      var hdr = boxMesh(1.25, 0.55, 0.55, '#1e2228', { roughness: 0.45 }, clippingPlanes);
      hdr.position.set(hx, -h * 0.35 + 0.38, -d * 0.28);
      group.add(hdr);
      for (var p = 0; p < 4; p++) {
        var pin = boxMesh(0.08, 0.72, 0.08, '#e2c15d', { metalness: 0.85, roughness: 0.25 }, clippingPlanes);
        pin.position.set(hx - 0.38 + p * 0.254, -h * 0.35 + 0.48, -d * 0.28);
        group.add(pin);
      }
    });
    // 470uF 35V electrolytic capacitor
    var cap = cylMesh(0.5, 0.5, 1.1, 18, '#1b1f24', { roughness: 0.35 }, clippingPlanes);
    cap.position.set(-w * 0.34, -h * 0.35 + 0.65, d * 0.22);
    group.add(cap);
    var capTop = cylMesh(0.45, 0.45, 0.04, 18, '#ced4da', { metalness: 0.85, roughness: 0.25 }, clippingPlanes);
    capTop.position.set(-w * 0.34, -h * 0.35 + 1.21, d * 0.22);
    group.add(capTop);
    // 6x 10kΩ TACH resistors (tan bodies) + 2x 330Ω PWM protection resistors (blue bodies, v4.6)
    for (var i = 0; i < 6; i++) {
      var r10k = cylMesh(0.11, 0.11, 0.68, 10, '#e3c598', { roughness: 0.5 }, clippingPlanes);
      r10k.rotation.z = Math.PI / 2;
      r10k.position.set(-1.8 + (i % 3) * 1.8, -h * 0.35 + 0.22, i < 3 ? 0.35 : 0.85);
      group.add(r10k);
    }
    [-0.9, 1.2].forEach(function (rx) {
      var r330 = cylMesh(0.13, 0.13, 0.78, 10, '#339af0', { roughness: 0.45 }, clippingPlanes);
      r330.rotation.z = Math.PI / 2;
      r330.position.set(rx, -h * 0.35 + 0.24, 1.65);
      group.add(r330);
    });
  }

  function buildServoBoard5V(item, group, clippingPlanes) {
    var w = item.sx || 7.0, h = item.sy || 1.8, d = item.sz || 5.0;
    var pcb = boxMesh(w, 0.2, d, '#2f6f44', { roughness: 0.65 }, clippingPlanes);
    pcb.position.y = -h * 0.35;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#1d472b', 0.45, 25, clippingPlanes);
    // 4x 470uF 25V electrolytic capacitors (1880uF total)
    for (var c = 0; c < 4; c++) {
      var cap = cylMesh(0.45, 0.45, 1.05, 16, '#1c2b4a', { roughness: 0.38 }, clippingPlanes);
      cap.position.set(-w * 0.36 + c * 1.05, -h * 0.35 + 0.62, -d * 0.26);
      group.add(cap);
      var top = cylMesh(0.4, 0.4, 0.04, 16, '#d0d7e2', { metalness: 0.85, roughness: 0.25 }, clippingPlanes);
      top.position.set(-w * 0.36 + c * 1.05, -h * 0.35 + 1.15, -d * 0.26);
      group.add(top);
    }
    // 7x 5-pin servo headers (H1~H7)
    for (var i = 0; i < 7; i++) {
      var hx = -2.55 + i * 0.85;
      var blk = boxMesh(0.32, 0.32, 1.32, '#1b1f24', { roughness: 0.5 }, clippingPlanes);
      blk.position.set(hx, -h * 0.35 + 0.26, d * 0.16);
      group.add(blk);
      for (var p = 0; p < 5; p++) {
        var pin = boxMesh(0.06, 0.65, 0.06, '#e2c15d', { metalness: 0.85, roughness: 0.25 }, clippingPlanes);
        pin.position.set(hx, -h * 0.35 + 0.46, d * 0.16 - 0.5 + p * 0.25);
        group.add(pin);
      }
    }
    // 5-pin common GND header (v4.4 decision 86)
    var gHdr = boxMesh(1.3, 0.3, 0.3, '#1e2228', { roughness: 0.5 }, clippingPlanes);
    gHdr.position.set(w * 0.28, -h * 0.35 + 0.25, -d * 0.32);
    group.add(gHdr);
  }

  function buildSensorRail5V(item, group, clippingPlanes) {
    var w = item.sx || 8.3, h = item.sy || 1.0, d = item.sz || 5.5;
    var body = boxMesh(w, h * 0.72, d, '#f1f5f9', { roughness: 0.55 }, clippingPlanes);
    body.position.y = -h * 0.1;
    group.add(body);
    addEdges(group, body.geometry, '#94a3b8', 0.4, 25, clippingPlanes);
    // Red + and Blue - power rail stripes along top & bottom edges
    [-d * 0.42, d * 0.34].forEach(function (z) {
      var red = boxMesh(w * 0.94, 0.04, 0.14, '#e03131', {}, clippingPlanes);
      red.position.set(0, h * 0.27, z);
      group.add(red);
      var blu = boxMesh(w * 0.94, 0.04, 0.14, '#1971c2', {}, clippingPlanes);
      blu.position.set(0, h * 0.27, z + 0.42);
      group.add(blu);
    });
    // Central IC trench
    var trench = boxMesh(w * 0.94, 0.06, 0.4, '#cbd5e1', {}, clippingPlanes);
    trench.position.set(0, h * 0.25, 0);
    group.add(trench);
    // 100uF 50V electrolytic + 0.1uF ceramic cap
    var c100 = cylMesh(0.38, 0.38, 0.85, 16, '#1b1f24', {}, clippingPlanes);
    c100.position.set(-w * 0.36, h * 0.6, d * 0.38);
    group.add(c100);
    var cCer = cylMesh(0.22, 0.22, 0.14, 12, '#f08c00', {}, clippingPlanes);
    cCer.rotation.x = Math.PI / 2;
    cCer.position.set(-w * 0.24, h * 0.48, d * 0.38);
    group.add(cCer);
  }

  var _miniBB170Tex = null;
  function getMiniBB170Tex() {
    if (_miniBB170Tex) return _miniBB170Tex;
    var W = 350, H = 460;
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 0, W, H);
    // Subtle outer border
    ctx.strokeStyle = '#c8bfae';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, W - 8, H - 8);
    // Zone highlight tints: S11 (rows 1..8), S12 (rows 10..17)
    var topPad = 24, rowPitch = 25.0;
    ctx.fillStyle = 'rgba(174, 62, 201, 0.08)';
    ctx.fillRect(18, topPad - 10, W - 36, rowPitch * 8 - 4);
    ctx.fillStyle = 'rgba(25, 113, 194, 0.08)';
    ctx.fillRect(18, topPad + rowPitch * 9 - 10, W - 36, rowPitch * 8 - 4);
    // Center DIP trench
    ctx.fillStyle = '#e0d9ca';
    ctx.fillRect(W / 2 - 11, 14, 22, H - 28);
    ctx.strokeStyle = '#b9b09f';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(W / 2 - 11, 14, 22, H - 28);
    // 17 rows x (5 + 5) holes
    var leftCols = [44, 68, 92, 116, 140];
    var rightCols = [210, 234, 258, 282, 306];
    var keyRows = { 1: '#e03131', 5: '#ae3ec9', 8: '#212529', 10: '#e03131', 14: '#1971c2', 17: '#212529' };
    for (var r = 1; r <= 17; r++) {
      var cy = topPad + (r - 1) * rowPitch;
      if (keyRows[r]) {
        ctx.fillStyle = keyRows[r];
        ctx.font = 'bold 12px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(r), 30, cy);
      }
      leftCols.concat(rightCols).forEach(function (cx) {
        ctx.fillStyle = '#252930';
        ctx.fillRect(cx - 5, cy - 5, 10, 10);
        ctx.fillStyle = '#868e96';
        ctx.fillRect(cx - 2, cy - 2, 4, 4);
      });
    }
    // Neat zone labels in center trench
    ctx.save();
    ctx.translate(W / 2, topPad + rowPitch * 3.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#7048e8';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S11 (A0)', 0, 0);
    ctx.restore();
    ctx.save();
    ctx.translate(W / 2, topPad + rowPitch * 12.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#1864ab';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('S12 (A1)', 0, 0);
    ctx.restore();
    _miniBB170Tex = makeSharedCanvasTex(cv);
    return _miniBB170Tex;
  }

  function buildMiniBreadboard170(item, group, clippingPlanes) {
    // Mini Breadboard 170-tie-point (17 rows, 35 × 46 × 9 mm) with 2x 10kΩ axial resistors (v5.1 decision 113)
    var w = Math.max(1.5, Number(item.sx) || 3.5);
    var h = Math.max(0.4, Number(item.sy) || 0.9);
    var d = Math.max(2.0, Number(item.sz) || 4.6);
    var W = 3.5, H = 0.9, D = 4.6;
    var root = new THREE.Group();
    root.scale.set(w / W, h / H, d / D);
    group.add(root);

    var bodyH = 0.85;
    var body = boxMesh(W, bodyH, D, '#f5f0e6', { roughness: 0.62, metalness: 0.02 }, clippingPlanes);
    body.position.y = -H * 0.5 + bodyH * 0.5;
    root.add(body);
    addEdges(root, body.geometry, '#b9b09f', 0.45, 25, clippingPlanes);

    // Top hole grid canvas decal
    var topGeo = new THREE.PlaneGeometry(W - 0.04, D - 0.04);
    var topMat = makeStandardMat('#ffffff', { map: getMiniBB170Tex(), roughness: 0.72 }, clippingPlanes);
    var topPlane = new THREE.Mesh(topGeo, topMat);
    topPlane.rotation.x = -Math.PI / 2;
    topPlane.position.y = body.position.y + bodyH * 0.5 + 0.005;
    root.add(topPlane);

    // Side dovetail tabs (right side) & grooves (left side subtle ribs)
    [-1.1, 1.1].forEach(function (tz) {
      var tab = boxMesh(0.14, bodyH * 0.9, 0.36, '#ebe4d6', { roughness: 0.62 }, clippingPlanes);
      tab.position.set(W / 2 + 0.06, body.position.y, tz);
      root.add(tab);
    });

    // Helper: 3D axial 10kΩ resistor (brown-black-orange-gold) bridging row r1 to r2
    var topY = body.position.y + bodyH * 0.5;
    var rowZ = function (r) { return -D / 2 + 0.24 + (r - 1) * 0.25; };
    function addRes10k(x, r1, r2) {
      var z1 = rowZ(r1), z2 = rowZ(r2), zMid = (z1 + z2) / 2;
      var bodyY = topY + 0.32;
      var resLen = 0.68, resR = 0.115;
      var rBody = cylMesh(resR, resR, resLen, 14, '#e3c598', { roughness: 0.48 }, clippingPlanes);
      rBody.rotation.x = Math.PI / 2;
      rBody.position.set(x, bodyY, zMid);
      root.add(rBody);
      // 4 color bands: brown (1), black (0), orange (x1k), gold (5%)
      var bands = [
        { dz: -0.22, col: '#6b3f1d' },
        { dz: -0.09, col: '#18181b' },
        { dz:  0.04, col: '#e8590c' },
        { dz:  0.22, col: '#d4af37' }
      ];
      bands.forEach(function (b) {
        var bMesh = cylMesh(resR + 0.008, resR + 0.008, 0.055, 14, b.col, { roughness: 0.42 }, clippingPlanes);
        bMesh.rotation.x = Math.PI / 2;
        bMesh.position.set(x, bodyY, zMid + b.dz);
        root.add(bMesh);
      });
      // Vertical leads entering holes + horizontal shoulder segments
      [z1, z2].forEach(function (zl) {
        var vLead = cylMesh(0.025, 0.025, 0.34, 8, '#cbd5e1', { metalness: 0.85, roughness: 0.22 }, clippingPlanes);
        vLead.position.set(x, topY + 0.15, zl);
        root.add(vLead);
      });
      var hLead = cylMesh(0.025, 0.025, Math.abs(z2 - z1), 8, '#cbd5e1', { metalness: 0.85, roughness: 0.22 }, clippingPlanes);
      hLead.rotation.x = Math.PI / 2;
      hLead.position.set(x, bodyY, zMid);
      root.add(hLead);
    }
    // S11 (A0) resistor bridging rows 1..5, S12 (A1) resistor bridging rows 10..14
    addRes10k(-0.82, 1, 5);
    addRes10k(-0.82, 10, 14);
  }

  function buildFuseBlock12V(item, group, clippingPlanes) {
    var w = item.sx || 5.4, h = item.sy || 1.6, d = item.sz || 3.2;
    var base = boxMesh(w, 0.22, d, '#343a40', { roughness: 0.72 }, clippingPlanes);
    base.position.y = -h * 0.38;
    group.add(base);
    // Waterproof ATO 7.5A fuse holder
    var fh = boxMesh(2.0, 1.0, 1.25, '#212529', { roughness: 0.5 }, clippingPlanes);
    fh.position.set(-w * 0.22, 0.05, -d * 0.2);
    group.add(fh);
    var f75 = boxMesh(1.4, 0.6, 0.38, '#a66321', { roughness: 0.35, opacity: 0.9, transparent: true }, clippingPlanes);
    f75.position.set(-w * 0.22, 0.56, -d * 0.2);
    group.add(f75);
    // Inline ATO 2A fan fuse (gray, v4.6 decision 94)
    var f2a = boxMesh(1.45, 0.7, 0.42, '#868e96', { roughness: 0.35, opacity: 0.9, transparent: true }, clippingPlanes);
    f2a.position.set(w * 0.24, 0.22, -d * 0.2);
    group.add(f2a);
    // PCT-212/213/214 lever connectors (gray body + orange levers)
    [-1.4, 0, 1.4].forEach(function (px) {
      var body = boxMesh(1.1, 0.75, 1.05, '#adb5bd', { roughness: 0.55 }, clippingPlanes);
      body.position.set(px, 0.0, d * 0.25);
      group.add(body);
      var lever = boxMesh(0.95, 0.2, 0.5, '#e8590c', { roughness: 0.42 }, clippingPlanes);
      lever.position.set(px, 0.45, d * 0.16);
      group.add(lever);
    });
  }

  function buildEstopButton(item, group, clippingPlanes) {
    // YFROBOT Sensor Module A2 red push button (30 × 22 mm PCB, tactile switch + Ø13 mm red cap + 3-pin V/G/S)
    var w = Math.max(1.2, Number(item.sx) || 3.0);
    var h = Math.max(0.6, Number(item.sy) || 1.5);
    var d = Math.max(1.0, Number(item.sz) || 2.2);
    var pcbT = 0.16;
    var pcb = boxMesh(w, pcbT, d, '#181c24', { roughness: 0.44 }, clippingPlanes);
    pcb.position.y = -h * 0.36;
    group.add(pcb);
    addEdges(group, pcb.geometry, '#0b0e13', 0.45, 25, clippingPlanes);
    // 4 gold corner mounting holes
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (pt) {
      var ring = cylMesh(0.18, 0.18, pcbT + 0.02, 12, '#d8b44e', { metalness: 0.78, roughness: 0.25 }, clippingPlanes);
      ring.position.set(pt[0] * (w / 2 - 0.28), -h * 0.36, pt[1] * (d / 2 - 0.28));
      group.add(ring);
    });
    // Tactile switch square housing
    var base = boxMesh(1.2, 0.45, 1.2, '#343a40', { roughness: 0.5 }, clippingPlanes);
    base.position.set(w * 0.1, -h * 0.36 + pcbT * 0.5 + 0.225, 0);
    group.add(base);
    // Glossy red Ø13mm push button cap
    var cap = cylMesh(0.65, 0.65, 0.68, 22, item.color || '#d92626', { roughness: 0.24, metalness: 0.08 }, clippingPlanes);
    cap.position.set(w * 0.1, -h * 0.36 + pcbT * 0.5 + 0.66, 0);
    group.add(cap);
    // SMD pull-up resistor
    var res = boxMesh(0.24, 0.1, 0.48, '#212529', { roughness: 0.5 }, clippingPlanes);
    res.position.set(-w * 0.2, -h * 0.36 + pcbT * 0.5 + 0.05, 0);
    group.add(res);
    // 3-pin V/G/S male header along left edge
    var hdr = boxMesh(0.28, 0.26, 0.9, '#1c2026', { roughness: 0.5 }, clippingPlanes);
    hdr.position.set(-w * 0.39, -h * 0.36 + pcbT * 0.5 + 0.13, 0);
    group.add(hdr);
    [-0.254, 0, 0.254].forEach(function (pz) {
      var pin = boxMesh(0.06, 0.52, 0.06, '#e2c15d', { metalness: 0.85, roughness: 0.24 }, clippingPlanes);
      pin.position.set(-w * 0.39, -h * 0.36 + pcbT * 0.5 + 0.32, pz);
      group.add(pin);
    });
  }

  var V62_METAL = { metalness: 0.15, roughness: 0.35 };
  var V62_GOLD = { metalness: 0.2, roughness: 0.35 };

  function placeMesh(parent, mesh, x, y, z, rx, ry, rz) {
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    parent.add(mesh);
    return mesh;
  }

  function buildPinBoard(item, group, color, holes, clippingPlanes) {
    var w = item.sx, d = item.sz, t = 0.16, y = -item.sy / 2 + t;
    var pcb = placeMesh(group, boxMesh(w, t, d, color, { roughness: 0.45 }, clippingPlanes), 0, y - t / 2, 0);
    addEdges(pcb, pcb.geometry, '#0b0e13', 0.4, 25, clippingPlanes);
    placeMesh(group, boxMesh(0.25, 0.25, 0.8, '#15181d', {}, clippingPlanes), -w / 2 + 0.2, y + 0.125, 0);
    [-0.254, 0, 0.254].forEach(function (z) {
      placeMesh(group, boxMesh(0.55, 0.06, 0.06, '#e2c15d', V62_GOLD, clippingPlanes), -w / 2 + 0.05, y + 0.13, z);
    });
    holes.forEach(function (p) {
      placeMesh(group, cylMesh(0.16, 0.16, t + 0.02, 16, '#e9ecef', {}, clippingPlanes), p[0] * w, y - t / 2, p[1] * d);
    });
    return y;
  }

  function buildKY021(item, group, clippingPlanes) {
    var y = buildPinBoard(item, group, '#17191e', [[-0.05, -0.38], [-0.05, 0.38], [0.2, -0.38], [0.2, 0.38]], clippingPlanes);
    var x = item.sx / 2 + 0.12;
    placeMesh(group, boxMesh(0.16, 0.06, 0.32, '#2b2f36', {}, clippingPlanes), -0.28, y + 0.03, 0);
    placeMesh(group, cylMesh(0.12, 0.12, 1.0, 20, '#c9f2e4', { transparent: true, opacity: 0.6, roughness: 0.15 }, clippingPlanes), x, y + 0.1, 0, Math.PI / 2);
    placeMesh(group, boxMesh(0.05, 0.05, 1.3, '#dee2e6', V62_METAL, clippingPlanes), x, y + 0.1, 0);
    [-1, 1].forEach(function (k) {
      placeMesh(group, boxMesh(0.6, 0.05, 0.05, '#c79a3a', V62_GOLD, clippingPlanes), x - 0.3, y + 0.1, k * 0.65);
      placeMesh(group, boxMesh(0.05, 0.12, 0.35, '#c79a3a', V62_GOLD, clippingPlanes), x - 0.6, y + 0.06, k * 0.48);
    });
  }

  function buildKY012(item, group, clippingPlanes) {
    var y = buildPinBoard(item, group, '#1f3d2b', [[0.42, -0.4], [0.42, 0.4]], clippingPlanes);
    var h = item.sy - 0.21;
    placeMesh(group, cylMesh(0.6, 0.6, h, 32, '#141619', { roughness: 0.4 }, clippingPlanes), 0.22, y + h / 2, 0);
    placeMesh(group, cylMesh(0.5, 0.5, 0.05, 32, '#f8f9fa', {}, clippingPlanes), 0.22, y + h + 0.025, 0);
  }

  function buildTouchSmartkit(item, group, clippingPlanes) {
    var y = buildPinBoard(item, group, '#1c5fb0', [[-0.36, -0.38], [-0.36, 0.38]], clippingPlanes);
    var x = item.sx * 0.14;
    placeMesh(group, cylMesh(0.72, 0.72, 0.05, 32, '#f1f3f5', {}, clippingPlanes), x, y + 0.02, 0);
    placeMesh(group, cylMesh(0.62, 0.62, 0.05, 32, '#1c5fb0', {}, clippingPlanes), x, y + 0.03, 0);
    placeMesh(group, cylMesh(0.3, 0.3, 0.05, 24, '#f1f3f5', {}, clippingPlanes), x, y + 0.04, 0);
  }

  function buildRgbLedYF(item, group, clippingPlanes) {
    var w = item.sx, d = item.sz, t = 0.16, y = -item.sy / 2 + t;
    var pcb = placeMesh(group, boxMesh(w, t, d, '#1d3f8f', { roughness: 0.4 }, clippingPlanes), 0, y - t / 2, 0);
    addEdges(pcb, pcb.geometry, '#0b1f4d', 0.45, 25, clippingPlanes);
    [-1, 1].forEach(function (s) {
      placeMesh(group, cylMesh(0.24, 0.24, t + 0.02, 18, '#d8c27a', V62_GOLD, clippingPlanes), -w / 2 + 0.32, y - t / 2, s * (d / 2 - 0.32));
      placeMesh(group, boxMesh(0.62, 0.58, 0.14, '#efe6cf', {}, clippingPlanes), -w / 2 + 0.45, y + 0.29, s * 0.36);
    });
    placeMesh(group, boxMesh(0.14, 0.58, 0.8, '#e6dcc2', {}, clippingPlanes), -w / 2 + 0.71, y + 0.29, 0);
    placeMesh(group, boxMesh(0.55, 0.16, 0.55, '#fff3d6', { emissive: '#ffb000', emissiveIntensity: 0.9 }, clippingPlanes), w * 0.24, y + 0.08, 0);
    placeMesh(group, cylMesh(0.2, 0.2, 0.05, 20, '#ffb000', { emissive: '#ffb000', emissiveIntensity: 1 }, clippingPlanes), w * 0.24, y + 0.18, 0);
  }

  function buildWaterSensor(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, t = 0.16, z = -item.sz / 2 + t, red = '#c2182b', i;
    placeMesh(group, boxMesh(w, h * 0.7, t, red, { roughness: 0.4 }, clippingPlanes), 0, -h * 0.15, z - t / 2);
    placeMesh(group, boxMesh(w * 0.72, h * 0.18, t, red, { roughness: 0.4 }, clippingPlanes), 0, h * 0.29, z - t / 2);
    placeMesh(group, boxMesh(w, h * 0.12, t, red, { roughness: 0.4 }, clippingPlanes), 0, h * 0.44, z - t / 2);
    for (i = 0; i < 10; i++) {
      placeMesh(group, boxMesh(0.06, h * 0.66, 0.05, '#dee2e6', V62_METAL, clippingPlanes), (i - 4.5) * w * 0.103, -h * 0.17, z + 0.01);
    }
    placeMesh(group, boxMesh(0.8, 0.25, 0.25, '#15181d', {}, clippingPlanes), 0, h * 0.44, z + 0.12);
    [-0.254, 0, 0.254].forEach(function (x) {
      placeMesh(group, boxMesh(0.06, 0.55, 0.06, '#e2c15d', V62_GOLD, clippingPlanes), x, h * 0.44 + 0.3, z + 0.12);
    });
  }

  function buildNtcBead(item, group, clippingPlanes) {
    var s = item.sx;
    var bead = new THREE.Mesh(new THREE.SphereGeometry(s * 0.34, 20, 14), makeStandardMat('#1b1e23', { roughness: 0.35 }, clippingPlanes));
    placeMesh(group, bead, 0, -s * 0.16, 0);
    [-0.08, 0.08].forEach(function (x) {
      placeMesh(group, cylMesh(0.03, 0.03, s * 0.7, 8, '#e9ecef', V62_METAL, clippingPlanes), x, s * 0.35, 0);
    });
  }

  function buildMaskFilter(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz;
    var sheet = placeMesh(group, boxMesh(w, h, d, item.color || '#eef6fb', { roughness: 0.95, transparent: true, opacity: 0.82 }, clippingPlanes), 0, 0, 0);
    addEdges(sheet, sheet.geometry, '#8fb4c9', 0.5, 25, clippingPlanes);
    [-1, 0, 1].forEach(function (i) {
      placeMesh(group, boxMesh(w * 0.98, 0.05, 0.12, '#a9c9dd', { roughness: 0.95 }, clippingPlanes), 0, h / 2 - 0.02, i * d * 0.24);
    });
  }

  function buildWaterTub(item, group, clippingPlanes) {
    var w = item.sx, h = item.sy, d = item.sz, t = 0.12;
    var fill = Math.min(h - 0.2, Number(item.fillH) || 1.6);
    var shell = { transparent: true, opacity: 0.5, roughness: 0.2 };
    placeMesh(group, boxMesh(w - 0.4, t, d - 0.4, '#cfe8ff', shell, clippingPlanes), 0, -h / 2 + t / 2, 0);
    [-1, 1].forEach(function (k) {
      placeMesh(group, boxMesh(w - 0.4, h, t, '#cfe8ff', shell, clippingPlanes), 0, 0, k * (d / 2 - 0.2));
      placeMesh(group, boxMesh(t, h, d - 0.4, '#cfe8ff', shell, clippingPlanes), k * (w / 2 - 0.2), 0, 0);
      placeMesh(group, boxMesh(w, 0.1, 0.3, '#a5d0f5', {}, clippingPlanes), 0, h / 2 - 0.05, k * (d / 2 - 0.15));
      placeMesh(group, boxMesh(0.3, 0.1, d - 0.6, '#a5d0f5', {}, clippingPlanes), k * (w / 2 - 0.15), h / 2 - 0.05, 0);
      placeMesh(group, boxMesh(w - 0.28, 0.12, 0.05, '#e03131', {}, clippingPlanes), 0, -h / 2 + fill, k * (d / 2 - 0.12));
      placeMesh(group, boxMesh(0.05, 0.12, d - 0.28, '#e03131', {}, clippingPlanes), k * (w / 2 - 0.12), -h / 2 + fill, 0);
    });
    var water = placeMesh(group, boxMesh(w - 0.52, fill - t, d - 0.52, '#4dabf7', { transparent: true, opacity: 0.35, roughness: 0.1 }, clippingPlanes), 0, -h / 2 + (fill + t) / 2, 0);
    water.userData.isFluid = true;
  }

  function buildPeltierKitCH1(item, group, clippingPlanes) {
    var root = new THREE.Group();
    root.scale.set((Number(item.sx) || 10) / 10, (Number(item.sy) || 9.5) / 9.5, (Number(item.sz) || 9.4) / 9.4);
    group.add(root);
    var i;
    function slab(w, h, d, x, y, z, color, opts) {
      return placeMesh(root, boxMesh(w, h, d, color, opts || V62_METAL, clippingPlanes), x, y, z);
    }
    slab(6.5, 4.5, 0.4, 0, 0, 0.9, '#cbd5e1');
    for (i = 0; i < 9; i++) slab(0.1, 4.5, 2.6, (i - 4) * 0.5, 0, 2.4, '#d8e0e8');
    [-1, 1].forEach(function (s) {
      placeMesh(root, cylMesh(0.32, 0.32, 0.3, 6, '#adb5bd', V62_METAL, clippingPlanes), s * 2.75, 0, 1.25, Math.PI / 2);
      slab(1.85, 7.2, 0.4, s * 2.925, 0, 0.5, '#dcd6e6', { roughness: 0.95 });
      slab(4, 1.6, 0.4, 0, s * 2.8, 0.5, '#dcd6e6', { roughness: 0.95 });
    });
    slab(4, 4, 0.1, 0, 0, 0.65, '#f1f3f5', { roughness: 0.6 });
    slab(3.8, 3.8, 0.2, 0, 0, 0.5, '#475569', { roughness: 0.6 });
    slab(4, 4, 0.1, 0, 0, 0.35, '#f1f3f5', { roughness: 0.6 });
    slab(10, 9.5, 0.5, 0, 0, 0.05, '#adb5bd');
    for (i = 0; i < 18; i++) slab(0.12, 9.5, 2.0, (i - 8.5) * 0.57, 0, -1.2, '#ced4da');
    [[9, 2.5, -3.45, 1], [4, 1, 4.2, -1]].forEach(function (f) {
      var fan = new THREE.Group();
      buildFan({ kind: 'fan_kit', sx: f[0], sy: f[1], sz: f[0], flowArrow: false }, fan, clippingPlanes);
      placeMesh(root, fan, 0, 0, f[2], f[3] * -Math.PI / 2);
    });
  }

  function applyGhost(group, ghostOpacity) {
    group.traverse(function (node) {
      if (!node.material || node.userData.isHitbox) return;
      node.castShadow = false;
      [].concat(node.material).forEach(function (m) {
        m.opacity *= ghostOpacity;
        m.transparent = true;
        m.depthWrite = false;
      });
    });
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
      if (item.wire && CRStudio.WireGeometry) CRStudio.WireGeometry.buildWire(item, group, clippingPlanes);
      else buildPipePath(item, group, clippingPlanes);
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
    } else if (item.kind === 'fan_120' || item.kind === 'fan_80_12v') {
      buildFan(item, group, clippingPlanes);
    } else if (item.kind === 'fan_80') {
      buildBlowerFan80(item, group, clippingPlanes);
    } else if (item.kind === 'mosfet_hw532') {
      buildMosfetHW532(item, group, clippingPlanes);
    } else if (item.kind === 'sht31') {
      buildSHT31(item, group, clippingPlanes);
    } else if (item.kind === 'ntc10k') {
      buildNTC10K(item, group, clippingPlanes);
    } else if (item.kind === 'rc522') {
      buildRC522(item, group, clippingPlanes);
    } else if (item.kind === 'reed_sw') {
      buildReedSwitch(item, group, clippingPlanes);
    } else if (item.kind === 'humidifier') {
      buildHumidifier(item, group, clippingPlanes);
    } else if (item.kind === 'aht20_bmp280') {
      buildAHT20BMP280(item, group, clippingPlanes);
    } else if (item.kind === 'leak_copper') {
      buildLeakCopper(item, group, clippingPlanes);
    } else if (item.kind === 'estop_button') {
      buildEstopButton(item, group, clippingPlanes);
    } else if (item.kind === 'door_foil_contact') {
      buildDoorFoilContact(item, group, clippingPlanes);
    } else if (item.kind === 'imx477_hq_cam') {
      buildIMX477HQCam(item, group, clippingPlanes);
    } else if (item.kind === 'lcd1602_i2c') {
      buildLCD1602I2C(item, group, clippingPlanes);
    } else if (item.kind === 'servo_sf006c') {
      buildServoSF006C(item, group, clippingPlanes);
    } else if (item.kind === 'humid_wick') {
      buildHumidWick(item, group, clippingPlanes);
    } else if (item.kind === 'mega_sensor_shield_v2') {
      buildMegaSensorShieldV2(item, group, clippingPlanes);
    } else if (item.kind === 'fan_board_12v') {
      buildFanBoard12V(item, group, clippingPlanes);
    } else if (item.kind === 'servo_board_5v') {
      buildServoBoard5V(item, group, clippingPlanes);
    } else if (item.kind === 'sensor_rail_5v') {
      buildSensorRail5V(item, group, clippingPlanes);
    } else if (item.kind === 'fuse_block_12v') {
      buildFuseBlock12V(item, group, clippingPlanes);
    } else if (item.kind === 'mini_breadboard_170') {
      buildMiniBreadboard170(item, group, clippingPlanes);
    } else if (item.kind === 'hepa_filter') {
      buildHepaFilter(item, group, clippingPlanes);
    } else if (item.kind === 'hepa_paper_16mm') {
      buildHepaPaper16mm(item, group, clippingPlanes);
    } else if (item.kind === 'prefilter') {
      buildFilter(item, group, clippingPlanes);
    } else if (item.kind === 'peltier_kit') {
      buildPeltierKit(item, group, clippingPlanes);
    } else if (item.kind === 'hcsr04') {
      buildHCSR04(item, group, clippingPlanes);
    } else if (item.kind === 'mq135') {
      buildMQ135(item, group, clippingPlanes);
    } else if (item.kind === 'sdp810') {
      buildSDP810(item, group, clippingPlanes);
    } else if (item.kind === 'bulkhead_tap_m5') {
      buildBulkheadTap(item, group, clippingPlanes);
    } else if (item.kind === 'sdp810_mount') {
      buildSdpMountBlock(item, group, clippingPlanes);
    } else if (item.kind === 'dht11') {
      buildDHT11(item, group, clippingPlanes);
    } else if (item.kind === 'ov5647') {
      buildOV5647(item, group, clippingPlanes);
    } else if (item.kind === 'servo_sg90') {
      buildServo(item, group, clippingPlanes);
    } else if (item.kind === 'arduino_uno') {
      buildArduinoUno(item, group, clippingPlanes);
    } else if (item.kind === 'sensor_shield_v5') {
      buildSensorShieldV5(item, group, clippingPlanes);
    } else if (item.kind === 'rpi4') {
      buildRaspberryPi4(item, group, clippingPlanes);
    } else if (item.kind === 'ppd42ns') {
      buildPPD42NS(item, group, clippingPlanes);
    } else if (item.kind === 'pm_g7') {
      buildPMG7(item, group, clippingPlanes);
    } else if (item.kind === 'hc06') {
      buildHC06(item, group, clippingPlanes);
    } else if (item.kind === 'sound_dfr0034') {
      buildSoundSensorDFR0034(item, group, clippingPlanes);
    } else if (item.kind === 'bh1750') {
      buildBH1750(item, group, clippingPlanes);
    } else if (item.kind === 'arduino_mega') {
      buildArduinoMega(item, group, clippingPlanes);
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
      if (!item.capless) {
        var cap = cylMesh(bR * 0.4, bR * 0.4, item.sy * 0.08, 16, '#1c7ed6', {}, clippingPlanes);
        cap.position.y = item.sy * 0.46;
        group.add(cap);
      }
    } else if (item.kind === 'duct_cyl' || item.kind === 'cable_tube') {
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
      buildRgbLed(item, group, clippingPlanes);
    } else if (item.kind === 'peltier_kit_ch1') {
      buildPeltierKitCH1(item, group, clippingPlanes);
    } else if (item.kind === 'ky021') {
      buildKY021(item, group, clippingPlanes);
    } else if (item.kind === 'ky012') {
      buildKY012(item, group, clippingPlanes);
    } else if (item.kind === 'touch_smartkit') {
      buildTouchSmartkit(item, group, clippingPlanes);
    } else if (item.kind === 'rgbled_yf') {
      buildRgbLedYF(item, group, clippingPlanes);
    } else if (item.kind === 'water_sensor') {
      buildWaterSensor(item, group, clippingPlanes);
    } else if (item.kind === 'ntc_bead') {
      buildNtcBead(item, group, clippingPlanes);
    } else if (item.kind === 'mask_filter') {
      buildMaskFilter(item, group, clippingPlanes);
    } else if (item.kind === 'water_tub') {
      buildWaterTub(item, group, clippingPlanes);
    } else if (item.kind === 'wire_seal') {
      CRStudio.WireGeometry.buildSeal(item, group, clippingPlanes);
    } else if (item.kind === 'wire_joint') {
      CRStudio.WireGeometry.buildJoint(item, group, clippingPlanes);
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

    if (item.ghostOpacity > 0 && item.ghostOpacity < 1) applyGhost(group, item.ghostOpacity);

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
