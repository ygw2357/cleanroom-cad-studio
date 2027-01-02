(function (global) {
  'use strict';

  var CRStudio = global.CRStudio = global.CRStudio || {};
  var W = CRStudio.WireGeometry = {};

  var PITCH = 0.254;
  var HOUSING = { dupont: 1.4, fan4: 1.25, jst: 1.0, usb_a: 3.0, usb_b: 3.2, usb_c: 2.4, none: 0 };
  W.HOUSING = HOUSING;
  W.PITCH = PITCH;

  W.bundleDiameter = function (strands) {
    return Math.round(1.2 * Math.sqrt(strands) * 0.14 * 1000) / 1000;
  };

  function V(a) { return new THREE.Vector3(a[0], a[1], a[2]); }

  W.fillet = function (points, bend) {
    var v = points.map(V);
    if (v.length < 3) return v;
    var out = [v[0].clone()];
    for (var i = 1; i < v.length - 1; i++) {
      var p = v[i], a = v[i - 1].clone().sub(p), b = v[i + 1].clone().sub(p);
      var la = a.length(), lb = b.length();
      if (la < 1e-4 || lb < 1e-4) continue;
      var k = Math.min(bend, la * 0.49, lb * 0.49);
      var s = p.clone().addScaledVector(a, k / la), e = p.clone().addScaledVector(b, k / lb);
      for (var j = 0; j <= 6; j++) {
        var u = j / 6;
        out.push(s.clone().multiplyScalar((1 - u) * (1 - u)).addScaledVector(p, 2 * u * (1 - u)).addScaledVector(e, u * u));
      }
    }
    out.push(v[v.length - 1].clone());
    return out.filter(function (q, n) { return n === 0 || q.distanceTo(out[n - 1]) > 1e-4; });
  };

  function trimmed(pts, from, to) {
    var acc = [0], i;
    for (i = 1; i < pts.length; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]));
    var total = acc[acc.length - 1], a = from, b = total - to;
    if (b - a < 0.1) return pts;
    function at(s) {
      for (var n = 1; n < pts.length; n++) {
        if (s <= acc[n]) return pts[n - 1].clone().lerp(pts[n], (s - acc[n - 1]) / Math.max(1e-6, acc[n] - acc[n - 1]));
      }
      return pts[pts.length - 1].clone();
    }
    var out = [at(a)];
    for (i = 0; i < pts.length; i++) if (acc[i] > a + 1e-3 && acc[i] < b - 1e-3) out.push(pts[i].clone());
    out.push(at(b));
    return out;
  }

  function nearestOn(pts, q) {
    var best = null, bd = Infinity;
    for (var i = 1; i < pts.length; i++) {
      var ab = pts[i].clone().sub(pts[i - 1]), l2 = ab.lengthSq();
      var t = l2 ? Math.max(0, Math.min(1, q.clone().sub(pts[i - 1]).dot(ab) / l2)) : 0;
      var c = pts[i - 1].clone().addScaledVector(ab, t), d = c.distanceTo(q);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  function curve(a, b, c, d, n) {
    var out = [];
    for (var i = 0; i <= n; i++) {
      var u = i / n, v = 1 - u;
      out.push(a.clone().multiplyScalar(v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u));
    }
    return out;
  }

  W.layout = function (item) {
    var bend = item.bend !== undefined ? item.bend : 0.9;
    var d0 = (Number(item.diameter) || 0.2) / 2;
    var d1 = item.diameterEnd !== undefined ? item.diameterEnd / 2 : d0;
    var main = W.fillet(item.points, bend);
    var plugs = item.plugs || [];
    var trim = [0, 0];
    plugs.forEach(function (pl) { if (!pl.spine && pl.pins.length > 1) trim[pl.at] = pl.trim !== undefined ? pl.trim : 0.55; });
    var path = trimmed(main, trim[0], trim[1]);
    var out = { tubes: [], strands: [], housings: [], center: main };
    if (Array.isArray(item.cores) && item.cores.length) {
      item.cores.forEach(function (c) {
        var o = V(c.off || [0, 0, 0]);
        out.tubes.push({ pts: path.map(function (p) { return p.clone().add(o); }), r0: d0, r1: d1, color: c.color });
      });
    } else {
      out.tubes.push({ pts: path, r0: d0, r1: d1, color: item.color });
    }
    plugs.forEach(function (pl) {
      var d = V(pl.d).normalize(), row = V(pl.row || [1, 0, 0]).normalize();
      var len = HOUSING[pl.type] || 0;
      var sr = pl.r || Math.min(0.07, d0 * 0.9);
      if (pl.type === 'fan4' || pl.type === 'jst' || (pl.type || '').indexOf('usb') === 0) {
        var c = new THREE.Vector3();
        pl.pins.forEach(function (p) { c.add(V(p)); });
        c.multiplyScalar(1 / pl.pins.length);
        out.housings.push({ type: pl.type, p: c, d: d, row: row, n: pl.slots || pl.pins.length, len: len });
      } else if (len) {
        pl.pins.forEach(function (p) { out.housings.push({ type: 'dupont', p: V(p), d: d, row: row, n: 1, len: len }); });
      }
      if (pl.pins.length < 2 && !pl.spine) return;
      var join = pl.at === 0 ? path[0] : path[path.length - 1];
      var next = pl.at === 0 ? path[1] : path[path.length - 2];
      pl.pins.forEach(function (p, i) {
        var e = V(p).addScaledVector(d, len), pts;
        if (pl.spine) {
          var j = nearestOn(path, e.clone().addScaledVector(d, 0.8)), g = e.distanceTo(j);
          pts = curve(e, e.clone().addScaledVector(d, Math.min(1, g * 0.6)), j.clone().addScaledVector(d, -Math.min(0.15, g * 0.1)), j, 10);
        } else {
          var g2 = e.distanceTo(join), back = next.clone().sub(join).normalize();
          pts = curve(e, e.clone().addScaledVector(d, g2 * 0.45), join.clone().addScaledVector(back, -g2 * 0.35), join, 8);
        }
        out.strands.push({ pts: pts, r0: sr, r1: sr, color: (pl.colors && pl.colors[i]) || item.color });
      });
    });
    return out;
  };

  function Buf() { this.pos = []; this.nor = []; this.col = []; this.idx = []; }

  Buf.prototype.push = function (p, n, c) {
    this.pos.push(p.x, p.y, p.z); this.nor.push(n.x, n.y, n.z); this.col.push(c.r, c.g, c.b);
  };

  Buf.prototype.tube = function (pts, r0, r1, hex, segs) {
    var n = pts.length, c = new THREE.Color(hex), i, j;
    if (n < 2) return;
    var acc = [0];
    for (i = 1; i < n; i++) acc.push(acc[i - 1] + pts[i].distanceTo(pts[i - 1]));
    var total = acc[n - 1] || 1, base = this.pos.length / 3, nrm = null, first = null, last = null;
    for (i = 0; i < n; i++) {
      var t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize();
      if (!nrm) nrm = Math.abs(t.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
      nrm.addScaledVector(t, -nrm.dot(t));
      if (nrm.lengthSq() < 1e-6) nrm.set(t.y, t.z, t.x).addScaledVector(t, -(t.y * t.x + t.z * t.y + t.x * t.z));
      nrm.normalize();
      var bin = new THREE.Vector3().crossVectors(t, nrm), r = r0 + (r1 - r0) * acc[i] / total;
      for (j = 0; j < segs; j++) {
        var ang = j / segs * Math.PI * 2;
        var v = nrm.clone().multiplyScalar(Math.cos(ang)).addScaledVector(bin, Math.sin(ang));
        this.push(pts[i].clone().addScaledVector(v, r), v, c);
      }
      if (i === 0) first = t.clone().negate();
      if (i === n - 1) last = t.clone();
    }
    for (i = 0; i < n - 1; i++) {
      for (j = 0; j < segs; j++) {
        var a = base + i * segs + j, b = base + i * segs + (j + 1) % segs, e = a + segs, f = b + segs;
        this.idx.push(a, b, e, b, f, e);
      }
    }
    var self = this;
    [[0, first, 1], [n - 1, last, 0]].forEach(function (q) {
      var m = self.pos.length / 3, ring = base + q[0] * segs;
      self.push(pts[q[0]], q[1], c);
      for (var k = 0; k < segs; k++) {
        self.push(new THREE.Vector3(self.pos[(ring + k) * 3], self.pos[(ring + k) * 3 + 1], self.pos[(ring + k) * 3 + 2]), q[1], c);
      }
      for (k = 0; k < segs; k++) {
        if (q[2]) self.idx.push(m, m + 1 + (k + 1) % segs, m + 1 + k); else self.idx.push(m, m + 1 + k, m + 1 + (k + 1) % segs);
      }
    });
  };

  Buf.prototype.box = function (center, x, y, z, hx, hy, hz, hex) {
    var c = new THREE.Color(hex), self = this;
    [[x, y, z, hx, hy, hz], [y, z, x, hy, hz, hx], [z, x, y, hz, hx, hy]].forEach(function (f) {
      [1, -1].forEach(function (s) {
        var n = f[0].clone().multiplyScalar(s), b = self.pos.length / 3;
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (k) {
          self.push(center.clone().addScaledVector(f[0], s * f[3]).addScaledVector(f[1], k[0] * f[4]).addScaledVector(f[2], k[1] * f[5]), n, c);
        });
        if (s > 0) self.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else self.idx.push(b, b + 2, b + 1, b, b + 3, b + 2);
      });
    });
  };

  Buf.prototype.mesh = function (opts, clip) {
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setIndex(this.idx);
    var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial(Object.assign({
      color: 0xffffff, vertexColors: true, roughness: 0.5, metalness: 0.02, clippingPlanes: clip || [], clipShadows: true
    }, opts || {})));
    m.castShadow = false;
    m.receiveShadow = true;
    return m;
  };

  function ties(buf, pts, r, gap) {
    var acc = 0, next = gap * 0.5;
    for (var i = 1; i < pts.length; i++) {
      var seg = pts[i].distanceTo(pts[i - 1]);
      while (seg > 1e-4 && acc + seg >= next) {
        var dir = pts[i].clone().sub(pts[i - 1]).normalize();
        var c = pts[i - 1].clone().addScaledVector(dir, next - acc);
        buf.tube([c.clone().addScaledVector(dir, -0.09), c.clone().addScaledVector(dir, 0.09)], r * 1.14 + 0.01, r * 1.14 + 0.01, '#16191d', 14);
        next += gap;
      }
      acc += seg;
    }
  }

  function housing(buf, h) {
    var y = new THREE.Vector3().crossVectors(h.d, h.row).normalize();
    function at(s) { return h.p.clone().addScaledVector(h.d, s); }
    if (h.type === 'dupont') {
      buf.box(at(h.len / 2), h.row, h.d, y, 0.12, h.len / 2, 0.12, '#1d2127');
    } else if (h.type === 'fan4') {
      buf.box(at(h.len / 2), h.row, h.d, y, h.n * PITCH / 2 + 0.06, h.len / 2, 0.29, '#2a2f37');
    } else if (h.type === 'jst') {
      buf.box(at(h.len / 2), h.row, h.d, y, h.n * 0.25 / 2 + 0.2, h.len / 2, 0.24, '#f8f9fa');
    } else {
      var k = { usb_a: [0.6, 0.225, 0.8, 0.4], usb_b: [0.6, 0.55, 0.72, 0.66], usb_c: [0.42, 0.13, 0.55, 0.32] }[h.type];
      buf.box(at(0.3), h.row, h.d, y, k[0], 0.3, k[1], '#d5dce3');
      buf.box(at(0.6 + (h.len - 0.6) / 2), h.row, h.d, y, k[2], (h.len - 0.6) / 2, k[3], '#1d2127');
    }
  }

  W.buildWire = function (item, group, clip) {
    var L = W.layout(item), buf = new Buf(), hit = new Buf();
    L.tubes.forEach(function (t) {
      buf.tube(t.pts, t.r0, t.r1, t.color, t.r0 > 0.2 ? 16 : 10);
      if (item.tieGap) ties(buf, t.pts, Math.max(t.r0, t.r1), item.tieGap);
      if (t.r0 < 0.24) hit.tube(t.pts, 0.28, 0.28, '#ffffff', 6);
    });
    L.strands.forEach(function (t) { buf.tube(t.pts, t.r0, t.r1, t.color, 7); });
    L.housings.forEach(function (h) { housing(buf, h); });
    var m = buf.mesh(null, clip);
    m.userData.isWire = true;
    group.add(m);
    if (hit.pos.length) {
      var hm = hit.mesh({ transparent: true, opacity: 0, depthWrite: false }, clip);
      hm.userData.isHitbox = true;
      hm.receiveShadow = false;
      group.add(hm);
    }
    tag(group, item.id);
  };

  function tag(group, id) { group.traverse(function (n) { n.userData.itemId = id; }); }

  var X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

  W.buildSeal = function (item, group, clip) {
    var w = item.sx, h = item.sy, d = item.sz, glue = new Buf(), ring = new Buf(), s = item.faceSign || 1;
    var o = new THREE.Vector3();
    glue.box(o, X, Y, Z, w / 2 - 0.02, h / 2 - 0.02, d / 2, item.glueColor || '#fff0c2');
    var gm = glue.mesh({ transparent: true, opacity: 0.72, roughness: 0.25, depthWrite: false }, clip);
    group.add(gm);
    [-1, 1].forEach(function (k) {
      var g = new THREE.SphereGeometry(0.5, 24, 14);
      g.scale(Math.min(w, item.domeW || w) * 0.96, h * 0.96, 0.34);
      g.translate(0, 0, k * d / 2);
      var m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({
        color: new THREE.Color(item.glueColor || '#fff0c2'), transparent: true, opacity: 0.78, roughness: 0.18, depthWrite: false, clippingPlanes: clip || []
      }));
      group.add(m);
    });
    var z = s * (d / 2 + 0.05), b = 0.18;
    [[0, h / 2 + b / 2, w / 2 + b, b / 2], [0, -h / 2 - b / 2, w / 2 + b, b / 2], [w / 2 + b / 2, 0, b / 2, h / 2], [-w / 2 - b / 2, 0, b / 2, h / 2]].forEach(function (e) {
      ring.box(new THREE.Vector3(e[0], e[1], z), X, Y, Z, e[2], e[3], 0.05, item.color || '#ff922b');
    });
    group.add(ring.mesh({ roughness: 0.4 }, clip));
    tag(group, item.id);
  };

  W.buildJoint = function (item, group, clip) {
    var w = item.sx, h = item.sy, d = item.sz, buf = new Buf(), i;
    var o = new THREE.Vector3();
    if (item.jointType === 'lever') {
      buf.box(o, X, Y, Z, w / 2, h / 2, d / 2, '#c5ccd4');
      var n = item.ports || 2, pw = w / n;
      for (i = 0; i < n; i++) {
        var px = -w / 2 + pw * (i + 0.5);
        buf.box(new THREE.Vector3(px, h * 0.12, d / 2 + 0.05), X, Y, Z, pw * 0.38, h * 0.3, 0.06, '#f76707');
        buf.box(new THREE.Vector3(px, -h / 2 - 0.005, 0), X, Y, Z, 0.17, 0.01, 0.17, '#14171b');
      }
    } else if (item.jointType === 'comb') {
      buf.box(o, X, Y, Z, w / 2, h / 2, d / 2, item.color || '#2b303a');
      for (i = -3; i <= 3; i++) {
        buf.box(new THREE.Vector3(0, i * h / 7.4, 0), X, Y, Z, w / 2 + 0.03, 0.02, d / 2 - 0.1, '#4b535e');
      }
    } else {
      var half = w / 2 - 0.06;
      buf.box(new THREE.Vector3(-half / 2 - 0.06, 0, 0), X, Y, Z, half / 2, h / 2, d / 2, '#1d2127');
      buf.box(new THREE.Vector3(half / 2 + 0.06, 0, 0), X, Y, Z, half / 2, h / 2, d / 2, '#343a40');
      buf.box(o, X, Y, Z, 0.06, h / 2 - 0.05, d / 2 - 0.05, '#e2c15d');
      buf.box(new THREE.Vector3(0, h / 2 + 0.03, 0), X, Y, Z, w * 0.28, 0.03, d / 2, item.color || '#ffd43b');
    }
    group.add(buf.mesh({ roughness: 0.5 }, clip));
    tag(group, item.id);
  };
})(window);
