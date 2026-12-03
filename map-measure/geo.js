/* Geometry on the WGS84 ellipsoid (no DOM) – window.Geo.
   Points are { lat, lon } in degrees.
   - distance(a, b): shortest way on the ellipsoid (Vincenty's inverse formula, mm-accurate; for nearly
     antipodal points, where it does not converge, the great circle on the mean sphere).
   - pathLength(points, closed): sum of the distances (closed = back to the first point).
   - area(points): area of the polygon in m². The points are mapped onto the authalic sphere (same surface as the
     ellipsoid) and summed in Lambert's cylindrical equal-area projection – exact for edges that are straight there
     (e.g. along parallels and meridians), for the short edges of plots and fields the difference to geodesic edges
     is far below a square metre.
   - selfIntersects(points): true if edges of the closed polygon cross (then the area is meaningless).
   - parseLatLon(text): "52.52, 13.40", "52,52 13,40", "52°31'N 13°24'E" … → { lat, lon } or null. */
(function (root) {
  'use strict';
  const A = 6378137, F = 1 / 298.257223563, B = A * (1 - F), E2 = F * (2 - F), E = Math.sqrt(E2);
  const RAD = Math.PI / 180;
  const R_MEAN = (2 * A + B) / 3;

  function haversine(a, b) {
    const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
    return 2 * R_MEAN * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  // Vincenty (1975), inverse problem
  function distance(a, b) {
    if (a.lat === b.lat && a.lon === b.lon) return 0;
    let L = (b.lon - a.lon) * RAD;
    L = Math.atan2(Math.sin(L), Math.cos(L)); // -π..π
    const U1 = Math.atan((1 - F) * Math.tan(a.lat * RAD)), U2 = Math.atan((1 - F) * Math.tan(b.lat * RAD));
    const sU1 = Math.sin(U1), cU1 = Math.cos(U1), sU2 = Math.sin(U2), cU2 = Math.cos(U2);
    let lambda = L, prev, sinS, cosS, sigma, cos2A, cos2Sm;
    for (let i = 0; i < 200; i++) {
      const sL = Math.sin(lambda), cL = Math.cos(lambda);
      sinS = Math.sqrt((cU2 * sL) ** 2 + (cU1 * sU2 - sU1 * cU2 * cL) ** 2);
      if (sinS === 0) return 0;
      cosS = sU1 * sU2 + cU1 * cU2 * cL;
      sigma = Math.atan2(sinS, cosS);
      const sinA = cU1 * cU2 * sL / sinS;
      cos2A = 1 - sinA * sinA;
      cos2Sm = cos2A ? cosS - 2 * sU1 * sU2 / cos2A : 0; // on the equator
      const C = F / 16 * cos2A * (4 + F * (4 - 3 * cos2A));
      prev = lambda;
      lambda = L + (1 - C) * F * sinA * (sigma + C * sinS * (cos2Sm + C * cosS * (-1 + 2 * cos2Sm * cos2Sm)));
      if (Math.abs(lambda - prev) < 1e-12) {
        const u2 = cos2A * (A * A - B * B) / (B * B);
        const k1 = (Math.sqrt(1 + u2) - 1) / (Math.sqrt(1 + u2) + 1);
        const AA = (1 + k1 * k1 / 4) / (1 - k1), BB = k1 * (1 - 3 / 8 * k1 * k1);
        const dS = BB * sinS * (cos2Sm + BB / 4 * (cosS * (-1 + 2 * cos2Sm * cos2Sm) -
          BB / 6 * cos2Sm * (-3 + 4 * sinS * sinS) * (-3 + 4 * cos2Sm * cos2Sm)));
        return B * AA * (sigma - dS);
      }
    }
    return haversine(a, b); // nearly antipodal: no convergence
  }

  function pathLength(points, closed) {
    let s = 0;
    for (let i = 1; i < points.length; i++) s += distance(points[i - 1], points[i]);
    if (closed && points.length > 2) s += distance(points[points.length - 1], points[0]);
    return s;
  }

  // q(φ) of the authalic latitude: sin β = q(φ) / q(90°) on the authalic sphere with R² = a²·q(90°)/2,
  // so R²·Δλ·Δsin β = a²/2·Δλ·Δq (the area of a cell between two parallels)
  const q = s => (1 - E2) * (s / (1 - E2 * s * s) - Math.log((1 - E * s) / (1 + E * s)) / (2 * E));
  function area(points) {
    const n = points.length;
    if (n < 3) return 0;
    let sum = 0, lon = points[0].lon * RAD;
    const lons = [lon];
    for (let i = 1; i < n; i++) { // unwrapped longitudes (polygons across the 180° meridian)
      let d = points[i].lon * RAD - points[i - 1].lon * RAD;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      lon += d; lons.push(lon);
    }
    let dClose = lons[0] - lons[n - 1];
    dClose = Math.atan2(Math.sin(dClose), Math.cos(dClose));
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const dl = j ? lons[j] - lons[i] : dClose;
      sum += dl * (q(Math.sin(points[i].lat * RAD)) + q(Math.sin(points[j].lat * RAD))) / 2;
    }
    return Math.abs(sum) * A * A / 2;
  }

  // Edges cross? Checked in a local flat projection (fine for the sizes measured here)
  function selfIntersects(points) {
    const n = points.length;
    if (n < 4) return false;
    const lat0 = points[0].lat * RAD, lon0 = points[0].lon;
    const p = points.map(o => {
      let d = o.lon - lon0; d = ((d + 540) % 360) - 180;
      return { x: d * Math.cos(lat0), y: o.lat };
    });
    const cross = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const hit = (a, b, c, d) => {
      const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
      return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
    };
    for (let i = 0; i < n; i++) {
      for (let j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue; // neighbours via the closing edge
        if (hit(p[i], p[(i + 1) % n], p[j], p[(j + 1) % n])) return true;
      }
    }
    return false;
  }

  // One coordinate: "52.52", "52,52", "52°31'12\"N", "52 31.2", with N/S/E/W/O
  function parseCoord(s, pos, neg) {
    s = s.trim().toUpperCase();
    let sign = 1;
    const h = s.match(/^([NSEWO])\s*|\s*([NSEWO])$/);
    if (h) {
      const c = h[1] || h[2];
      if (!pos.includes(c) && !neg.includes(c)) return NaN;
      if (neg.includes(c)) sign = -1;
      s = s.replace(h[0], '').trim();
    }
    const nums = s.replace(/[°'′"″]/g, ' ').trim().split(/\s+/).map(x => x.replace(',', '.'));
    if (!nums.length || nums.length > 3 || !nums.every(x => /^-?\d+(\.\d+)?$/.test(x))) return NaN;
    const [d, m = 0, sec = 0] = nums.map(Number);
    if (m >= 60 || sec >= 60 || ((nums.length > 1) && !Number.isInteger(+nums[0]))) return NaN;
    const v = Math.abs(d) + m / 60 + sec / 3600;
    return sign * (d < 0 || Object.is(d, -0) ? -v : v);
  }
  function parseLatLon(text) {
    const s = String(text || '').trim();
    if (!s || s.length > 80) return null;
    let parts;
    // "52.52, 13.40" / "52.52 13.40" / "52,52 13,40" / "52,52; 13,40" / with N/E letters
    const hemi = s.toUpperCase().match(/^(.*?[NS])\s*,?\s*(.*[EWO])$/);
    if (hemi) parts = [hemi[1], hemi[2]];
    else if (s.includes(';')) parts = s.split(';');
    else if (/^\S+\s*,\s+\S+$/.test(s) || /^-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?$/.test(s)) parts = s.split(/\s*,\s*/);
    else if (/^\S+\s+\S+$/.test(s)) parts = s.split(/\s+/);
    if (!parts || parts.length !== 2) return null;
    const lat = parseCoord(parts[0], 'N', 'S'), lon = parseCoord(parts[1], 'EO', 'W');
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  }

  root.Geo = { distance, haversine, pathLength, area, selfIntersects, parseLatLon, A, F };
})(typeof window !== 'undefined' ? window : globalThis);
