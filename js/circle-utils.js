/* =========================================================
   v120 · 圈词几何判定（纯函数，无 DOM，便于回归测试）
   ---------------------------------------------------------
   「收录」的唯一标准：用触控笔画出的笔迹首尾接近（闭合），
   且这个词的整个外接矩形四个角都落在闭合多边形内部。
   只圈到半个词、或笔迹没闭合，一律不放行。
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
    return {
      x0: x0, y0: y0, x1: x1, y1: y1, w: w, h: h, len: len, close: close,
      ok: pts.length >= 8 && len > 70 && w > 18 && h > 10 && close < Math.max(28, (w + h) * 0.32)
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

  /* 词的完整外接矩形四角都在圈内，才算「把整个词圈起来」 */
  function rectFullyInside(rect, poly) {
    if (!rect) return false;
    var corners = [
      { x: rect.left, y: rect.top }, { x: rect.right, y: rect.top },
      { x: rect.right, y: rect.bottom }, { x: rect.left, y: rect.bottom }
    ];
    return corners.every(function (c) { return pointInPolygon(c, poly); });
  }

  /* words: [{key, rect:{left,top,right,bottom}}] → 完整被包围的 key 列表
     一次最多收 8 个，防止误圈整页把整本书都塞进词库 */
  function enclosedKeys(pts, words) {
    var b = bounds(pts);
    if (!b.ok) return { ok: false, keys: [] };
    var keys = [];
    (words || []).forEach(function (w) {
      if (keys.length >= 8) return;
      if (rectFullyInside(w.rect, pts)) keys.push(w.key);
    });
    return { ok: true, keys: keys };
  }

  return { bounds: bounds, pointInPolygon: pointInPolygon,
           rectFullyInside: rectFullyInside, enclosedKeys: enclosedKeys };
})();
