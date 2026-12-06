/* V1427 – Đồng bộ thông báo hoạt động với "Thành phần tham gia".
   Trước đây thông báo tự sinh khi tạo hoạt động (id ACT<mã>) chỉ được ghi một lần; khi người dùng đổi "Thành phần tham gia"
   hoặc danh sách người tham gia, thông báo vẫn giữ nội dung và danh sách người nhận cũ.
   Nay trước mỗi lần vẽ lại giao diện:
     - mọi thông báo gắn hoạt động lưu thành phần tham gia hiện tại (participantMode);
     - thông báo TỰ SINH được viết lại dòng "Thành phần tham gia: …" và danh sách người nhận theo cách gửi đã chọn
       (Toàn Chi đoàn / theo thành phần tham gia / chọn một số người). Danh sách chọn/phân công/đăng ký rỗng thì không tự chuyển thành gửi toàn Chi đoàn. Thông báo do người dùng tự soạn không bị sửa nội dung. */
(function () {
  'use strict';
  var ALL = 'Toàn thể đoàn viên, thanh niên', REG = 'Đoàn viên, thanh niên đăng ký tham gia', LINE = /^Thành phần tham gia:.*$/m;
  function arr(k) { return (typeof db !== 'undefined' && db && Array.isArray(db[k])) ? db[k] : []; }
  function sync() {
    var ch = false, acts = arr('activities'), pend = window.__v1428Reg;
    if (pend) {   /* thông báo vừa lưu từ biểu mẫu với nhãn "đăng ký tham gia" */
      var hit = arr('notifications').find(function (x) { return x && !x.regMode && String(x.activityId) === String(pend.aid) && x.title === pend.title; });
      if (hit) { hit.regMode = true; hit.participantMode = REG; ch = true; window.__v1428Reg = null; }
    }
    arr('notifications').forEach(function (n) {
      if (!n || !n.activityId) return;
      if (n.regMode) {   /* người nhận = những người đã đăng ký, cập nhật khi có thêm người */
        var ra = acts.find(function (x) { return String(x.id) === String(n.activityId); });
        if (ra) { var rid = Object.keys(ra.attendees || {}).filter(function (i) { return /^Đăng ký/.test(String(ra.attendees[i])); }).map(String).sort(), cr = (n.recipientIds || []).map(String).sort();
          if (rid.length && rid.join('|') !== cr.join('|')) { n.recipientIds = rid; n.recipients = rid.join(','); n.target = n.audience = 'Chọn một số người'; ch = true; } }
        return;
      }
      var a = acts.find(function (x) { return String(x.id) === String(n.activityId); }); if (!a) return;
      var mode = a.requiredMode || ALL;
      if (n.participantMode !== mode) { n.participantMode = mode; ch = true; }
      if (String(n.id) !== 'ACT' + a.id) return;            /* chỉ thông báo tự sinh */
      var line = 'Thành phần tham gia: ' + mode, body = String(n.body || '');
      var nb = LINE.test(body) ? body.replace(LINE, line) : body.replace(/\s+$/, '') + '\n' + line;
      if (nb !== body) { n.body = nb; ch = true; }
      var t = a.notifyTarget, ids = null;
      if (!t) { t = /phân công/i.test(mode) ? 'REQ' : (mode === REG ? 'REG' : 'ALL'); a.notifyTarget = t; ch = true; }   /* hoạt động cũ chưa có cách gửi: suy từ thành phần tham gia */
      if (t === 'REQ') ids = a.requiredMembers || [];
      else if (t === 'REG') ids = Object.keys(a.attendees || {}).filter(function (i) { return /^Đăng ký/i.test(String(a.attendees[i] || '')); });
      else if (t === 'PICK') ids = a.notifyIds || [];
      /* Danh sách người nhận riêng đang rỗng phải giữ là rỗng; không được tự mở rộng thành gửi toàn Chi đoàn. */
      ids = ids === null ? null : ids.map(String).sort();
      var cur = (n.recipientIds || []).map(String).sort();
      if (ids === null) {
        if (n.target !== 'Toàn Chi đoàn' || cur.length) { n.target = n.audience = 'Toàn Chi đoàn'; n.recipientIds = []; n.recipients = ''; ch = true; }
      } else if (n.target !== 'Chọn một số người' || ids.join('|') !== cur.join('|')) {
        n.target = n.audience = 'Chọn một số người'; n.recipientIds = ids; n.recipients = ids.join(','); ch = true;
      }
    });
    return ch;
  }
  window.v1427SyncNotifications = sync;
  /* Nhãn "Đối tượng nhận" hiển thị bằng đúng 3 nhãn thành phần tham gia (chỉ cho thông báo tự sinh của hoạt động) */
  window.v1427AudienceLabel = function (n) {
    if (!n) return '';
    if (n.regMode) return REG;
    if (!n.activityId || String(n.id) !== 'ACT' + n.activityId) {
      var t0 = n.target || n.audience || '';
      if (t0 === 'Toàn Chi đoàn') return ALL;
      if (t0 === 'BCH') return 'Ban Chấp hành';
      if (t0 === 'Chọn một số người' || t0 === 'Một số người') {
        var nm = (n.recipientIds || []).map(function (i) { var m = arr('members').find(function (x) { return String(x.id) === String(i); }); return m ? m.name : ''; }).filter(Boolean);
        return 'Đoàn viên, thanh niên được phân công' + (nm.length ? ' (' + (nm.length <= 3 ? nm.join(', ') : nm.length + ' người') + ')' : '');
      }
      return '';
    }
    var a = arr('activities').find(function (x) { return String(x.id) === String(n.activityId); }); if (!a) return '';
    var mode = a.requiredMode || ALL, t = a.notifyTarget || (/phân công/i.test(mode) ? 'REQ' : (mode === REG ? 'REG' : 'ALL'));
    return t === 'ALL' ? ALL : t === 'REG' ? REG : (mode !== ALL ? mode : 'Đoàn viên, thanh niên được phân công');
  };
  var orig = window.render;
  if (typeof orig === 'function' && !orig.__v1427sync) {
    window.render = function () { try { if (sync() && typeof save === 'function') save(); } catch (e) {} return orig.apply(this, arguments); };
    window.render.__v1427sync = true; try { render = window.render; } catch (e) {}
  }
  try { if (sync() && typeof save === 'function') save(); } catch (e) {}
})();
