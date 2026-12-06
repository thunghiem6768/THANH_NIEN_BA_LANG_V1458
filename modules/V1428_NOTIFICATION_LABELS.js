/* V1428 – Biểu mẫu Nhập/Chỉnh sửa thông báo dùng cùng bộ nhãn với "Thành phần tham gia":
     Toàn thể đoàn viên, thanh niên / Đoàn viên, thanh niên được phân công / Đoàn viên, thanh niên đăng ký tham gia (+ Đoàn viên, Ban Chấp hành).
   Giá trị lưu trong dữ liệu GIỮ NGUYÊN (Toàn Chi đoàn, Chọn một số người, BCH…) để quyền xem thông báo không đổi; chỉ đổi chữ hiển thị.
   Riêng "đăng ký tham gia": gắn với một hoạt động, người nhận = những người đã đăng ký hoạt động đó, tự cập nhật khi có thêm người đăng ký (n.regMode). */
(function () {
  'use strict';
  var ALL = 'Toàn thể đoàn viên, thanh niên', ASG = 'Đoàn viên, thanh niên được phân công', REG = 'Đoàn viên, thanh niên đăng ký tham gia';
  var MAP = { 'Toàn Chi đoàn': ALL, 'Chọn một số người': ASG, 'Một số người': ASG, 'BCH': 'Ban Chấp hành' };
  function arr(k) { return (typeof db !== 'undefined' && db && Array.isArray(db[k])) ? db[k] : []; }
  function registered(a) { return Object.keys((a && a.attendees) || {}).filter(function (i) { return /^Đăng ký/.test(String(a.attendees[i])); }).map(String); }
  function relabel() {
    [].forEach.call(document.querySelectorAll('#modalForm select[name="target"]'), function (sel) {
      if (sel.__v1428) return; sel.__v1428 = true;
      [].forEach.call(sel.options, function (o) { var v = o.value; if (MAP[v]) { o.value = v; o.textContent = MAP[v]; } });
      var o = document.createElement('option'); o.value = REG; o.textContent = REG; sel.appendChild(o);
      var eid = window.__v1428EditId; window.__v1428EditId = null;
      if (eid) { var n = arr('notifications').find(function (x) { return String(x.id) === String(eid); }); if (n && n.regMode) { sel.value = REG; sel.dispatchEvent(new Event('change', { bubbles: true })); } }
      var form = sel.closest('form'); if (form && !form.__v1428) { form.__v1428 = true; form.addEventListener('submit', onSubmit, true); }
    });
  }
  function onSubmit(e) {
    var form = e.target, sel = form.querySelector('[name="target"]'); if (!sel || sel.value !== REG) return;
    var av = form.querySelector('[name="activityId"]'), v = av ? av.value : '';
    function stop(msg) { e.preventDefault(); e.stopImmediatePropagation(); if (typeof toast === 'function') toast(msg); }
    if (!v || v === 'Không gắn hoạt động') return stop('Hãy chọn "Liên kết hoạt động" để gửi cho những người đã đăng ký tham gia hoạt động đó.');
    var aid = v.split(' — ')[0], a = arr('activities').find(function (x) { return String(x.id) === aid; }), ids = registered(a);
    if (!ids.length) return stop('Hoạt động này chưa có ai đăng ký. Hãy gửi cho "' + ALL + '" hoặc chờ có người đăng ký.');
    [].forEach.call(form.querySelectorAll('input[name="recipientIds"]'), function (c) { c.checked = ids.indexOf(String(c.value)) >= 0; });
    sel.value = 'Chọn một số người';
    var t = form.querySelector('[name="title"]'); window.__v1428Reg = { aid: aid, title: t ? t.value : '' };
  }
  new MutationObserver(function () { relabel(); }).observe(document.body, { childList: true, subtree: true });
  ['v84EditNotification'].forEach(function (k) { var o = window[k]; if (typeof o === 'function') window[k] = function (id) { window.__v1428EditId = id; return o.apply(this, arguments); }; });
  relabel();
})();
