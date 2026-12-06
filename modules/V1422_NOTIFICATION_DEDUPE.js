/* V1422 – Bộ chuẩn hóa thông báo (điểm cuối duy nhất).
   Nhiều lớp vá cũ (v94, v99, v125, v131, v1410) cùng tạo thông báo cho MỘT sự kiện
   (ví dụ hoạt động mới: "Hoạt động mới: X" + "Mời đăng ký: X" + "Có mới hoạt động").
   Mô-đun này gộp chúng thành một: giữ bản đầy đủ nhất, giữ trạng thái "đã đọc" nếu có bản nào đã đọc.
   Chạy khi vẽ trang và trước khi lưu; idempotent, không đụng tới thông báo thủ công của Bí thư. */
(function () {
  'use strict';
  var RANK = { invite: 3, specific: 2, generic: 1 };
  function head(body) { return String(body || '').split(' · ')[0].trim(); }
  function classify(n) {
    var t = String(n.title || ''), m;
    if ((m = t.match(/^Mời đăng ký: (.+)$/))) return { kind: 'activity', name: m[1], rank: RANK.invite };
    if ((m = t.match(/^Hoạt động mới: (.+)$/))) return { kind: 'activity', name: m[1], rank: RANK.specific };
    if (t === 'Có mới hoạt động') return { kind: 'activity', name: head(n.body), rank: RANK.generic };
    if ((m = t.match(/^Nhiệm vụ mới: (.+)$/))) return { kind: 'task', name: m[1], rank: RANK.specific };
    if (t === 'Có mới nhiệm vụ') return { kind: 'task', name: head(n.body), rank: RANK.generic };
    if ((m = t.match(/^Tin tức mới: (.+)$/))) return { kind: 'news', name: m[1], rank: RANK.specific };
    if (t === 'Có mới tin tức' || t === 'Cập nhật tin tức') return { kind: 'news', name: head(n.body), rank: RANK.generic };
    if (t === 'Bạn được ghi nhận khen thưởng') return { kind: 'award', name: String(n.body || '').split(' · ')[0].trim(), rank: RANK.specific };
    if (t === 'Có mới khen thưởng') return { kind: 'award', name: head(n.body), rank: RANK.generic };
    return null;
  }
  function audienceKey(n) {
    var ids = Array.isArray(n.recipientIds) ? n.recipientIds.slice().sort().join(',') : '';
    var aud = String(n.audience || n.target || '');
    /* "Toàn Chi đoàn" và danh sách đủ mọi đoàn viên đều là thông báo chung: gộp được với nhau */
    if (aud === 'Toàn Chi đoàn' || ids.split(',').length >= 5) return 'ALL';
    return ids || aud;
  }
  window.v1422DedupeNotifications = function () {
    var db = window.db || (typeof db !== 'undefined' ? db : null);
    var list = db && Array.isArray(db.notifications) ? db.notifications : null;
    if (!list || list.length < 2) return false;
    var groups = Object.create(null), drop = Object.create(null), changed = false;
    list.forEach(function (n, i) {
      var c = classify(n); if (!c || !c.name) return;
      var key = c.kind + '|' + c.name + '|' + audienceKey(n);
      (groups[key] = groups[key] || []).push({ n: n, i: i, rank: c.rank });
    });
    Object.keys(groups).forEach(function (k) {
      var g = groups[k]; if (g.length < 2) return;
      g.sort(function (a, b) { return b.rank - a.rank || a.i - b.i; });
      var keep = g[0].n, anyRead = g.some(function (x) { return x.n.read === true; });
      if (anyRead && keep.read !== true) keep.read = true;
      g.slice(1).forEach(function (x) { drop[x.i] = true; changed = true; });
    });
    if (!changed) return false;
    db.notifications = list.filter(function (n, i) { return !drop[i]; });
    return true;
  };
  function persist() { try { if (typeof window.save === 'function') window.__v1422OrigSave.call(window); } catch (e) {} }
  var origRender = window.render;
  if (typeof origRender === 'function' && !origRender.__v1422) {
    window.render = function () {
      try { if (window.v1422DedupeNotifications()) persist(); } catch (e) {}
      return origRender.apply(this, arguments);
    };
    window.render.__v1422 = true;
    try { render = window.render; } catch (e) {}
  }
  var origSave = window.save;
  window.__v1422OrigSave = origSave;
  if (typeof origSave === 'function' && !origSave.__v1422) {
    window.save = function () {
      try { window.v1422DedupeNotifications(); } catch (e) {}
      return origSave.apply(this, arguments);
    };
    window.save.__v1422 = true;
    try { save = window.save; } catch (e) {}
  }
})();
