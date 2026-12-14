/* =========================================================
   圈词几何判定（纯函数，无 DOM，便于回归测试）
   ---------------------------------------------------------
   v128：真手写圈词的三个现实问题，都在这里处理：
   ① 孩子画的圈常常差一点点没接上 → 不再只看「首尾距离」，
      改算「圈住了整个环的百分之多少」（cover ≥ 0.84 即算一圈）。
   ② 字本身的盒子含上行留白/行高，四角天生露在圈外 →
      判定允许 tol 像素误差（默认 14px）。
   ③ 只圈住半个词 → 仍必须四角都被包住，不放行。
   ========================================================= */
var CircleUtils = (function () {
  function bounds(pts) {
    if (!Array.isArray(pts) || pts.length < 2) return { ok: false };
    var x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, len = 0;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (!p || !isFinite(p.x) || !isFinite(p.y)) return { ok: false };
      x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y);
      x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
      if (i) len += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    }
    var w = x1 - x0, h = y1 - y0;
    var close = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y);
    /* 这笔迹大概围着一个多大的环：用椭圆周长估 */
    var a = Math.max(w / 2, 1), b = Math.max(h / 2, 1);
    var ring = Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    var cover = ring > 1 ? len / ring : 1;
    return {
      x0: x0, y0: y0, x1: x1, y1: y1, w: w, h: h,
      len: len, close: close, ring: ring, cover: cover,
      /* 闭合：首尾够近，或者已经画满一整圈的 84%（差一点点没接上也算） */
      ok: pts.length >= 6 && len > 55 && w > 14 && h > 9 &&
          (close < Math.max(40, (w + h) * 0.42) || cover >= 0.84)
    };
  }

  /* 射线法：点是否在多边形内（笔迹点集即多边形顶点） */
  function pointInPolygon(pt, poly) {
    if (!pt || !Array.isArray(poly) || poly.length < 3) return false;
    var inside = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if (!a || !b) continue;
      if ((a.y > pt.y) !== (b.y > pt.y) &&
          pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }

  function distToSeg(p, a, b) {
    var dx = b.x - a.x, dy = b.y - a.y;
    var L = dx * dx + dy * dy;
    if (L < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    var t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  }

  /* 点在圈内，或离圈的边不超过 tol 像素（容忍字盒留白 / 手抖） */
  function pointCovered(pt, poly, tol) {
    if (pointInPolygon(pt, poly)) return true;
    if (!(tol > 0)) return false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if (distToSeg(pt, poly[j], poly[i]) <= tol) return true;
    }
    return false;
  }

  /* 词的完整外接矩形四角都在圈内（tol 内算在内），才算「把整个词圈起来」 */
  function rectFullyInside(rect, poly, tol) {
    if (!rect) return false;
    var corners = [
      { x: rect.left, y: rect.top }, { x: rect.right, y: rect.top },
      { x: rect.right, y: rect.bottom }, { x: rect.left, y: rect.bottom }
    ];
    return corners.every(function (c) { return pointCovered(c, poly, tol || 0); });
  }

  /* words: [{key, rect:{left,top,right,bottom}}] → 完整被包围的 key 列表
     一次最多收 8 个，防止误圈整页把整本书都塞进词库 */
  function enclosedKeys(pts, words, opts) {
    var b = bounds(pts);
    if (!b.ok) return { ok: false, keys: [] };
    var tol = (opts && opts.tol != null) ? opts.tol : 14;
    var keys = [];
    (words || []).forEach(function (w) {
      if (keys.length >= 8) return;
      if (rectFullyInside(w.rect, pts, tol)) keys.push(w.key);
    });
    return { ok: true, keys: keys };
  }

  return { bounds: bounds, pointInPolygon: pointInPolygon, pointCovered: pointCovered,
           rectFullyInside: rectFullyInside, enclosedKeys: enclosedKeys };
})();
