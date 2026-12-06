/* V1426 – Menu gọn theo vai trò. Đoàn viên trước đây thấy 19 mục trải trên 7 nhóm dành cho BCH.
   Nay đoàn viên chỉ thấy 4 nhóm theo việc mình làm (không bỏ chức năng nào, chỉ gom lại); vai trò khác giữ nhóm cũ. */
(function () {
  'use strict';
  var DV_GROUPS = [
    ['Trang chủ', ['dashboard']],
    ['Hoạt động của tôi', ['activities', 'attendance', 'tasks', 'requests']],
    ['Hồ sơ & thành tích', ['memberprofile', 'kpi', 'awards', 'certificates', 'honours']],
    ['Tin tức & thông báo', ['notifications', 'news', 'surveys', 'feedback', 'tradition', 'media', 'bch']]
  ];
  var saved = null;
  function groups() { var nav = document.getElementById('nav'); return nav ? [].slice.call(nav.querySelectorAll('.nav-group')).filter(function (g) { return g.querySelector('.nav-group-title') && g.querySelector('.nav-group-items'); }) : []; }
  function snapshot(gs) {
    saved = gs.map(function (g) { return { title: g.querySelector('.nav-group-title').textContent, items: [].slice.call(g.querySelectorAll('.nav-group-items > button')) }; });
  }
  function apply() {
    var nav = document.getElementById('nav'); if (!nav) return;
    var gs = groups(); if (!gs.length) return;
    var dv = String(typeof currentRole !== 'undefined' ? currentRole : window.currentRole) === 'Đoàn viên';
    var cur = nav.dataset.menuRole || '';
    if (dv && cur !== 'dv') {
      if (!saved) snapshot(gs);
      var by = {}; gs.forEach(function (g) { [].slice.call(g.querySelectorAll('.nav-group-items > button')).forEach(function (b) { by[b.dataset.page] = b; }); });
      gs.forEach(function (g, i) {
        var list = g.querySelector('.nav-group-items'), spec = DV_GROUPS[i];
        if (!spec) return;
        g.querySelector('.nav-group-title').textContent = spec[0];
        spec[1].forEach(function (k) { if (by[k]) list.appendChild(by[k]); });
      });
      nav.dataset.menuRole = 'dv';
    } else if (!dv && cur === 'dv' && saved) {
      gs.forEach(function (g, i) {
        var s = saved[i]; if (!s) return;
        g.querySelector('.nav-group-title').textContent = s.title;
        var list = g.querySelector('.nav-group-items'); s.items.forEach(function (b) { list.appendChild(b); });
      });
      nav.dataset.menuRole = '';
    }
  }
  var origRender = window.render;
  if (typeof origRender === 'function' && !origRender.__v1426menu) {
    window.render = function () { try { apply(); } catch (e) {} return origRender.apply(this, arguments); };
    window.render.__v1426menu = true; try { render = window.render; } catch (e) {}
  }
  try { apply(); } catch (e) {}
})();
