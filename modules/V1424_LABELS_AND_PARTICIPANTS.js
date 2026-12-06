/* V1424 – Nhãn trạng thái điểm danh + "Thành phần tham gia" của hoạt động.
   1) Chuyển dữ liệu đã lưu sang nhãn mới (chạy một lần cho mỗi bộ dữ liệu, kể cả khi khôi phục bản sao lưu cũ):
        Vắng có lý do → Vắng có phép · Vắng không lý do → Vắng không phép · Đã đăng ký nhưng không tham gia → Vắng không phép
        Tất cả đoàn viên phải đi → Toàn thể đoàn viên, thanh niên · Chỉ một số đoàn viên phải đi → Đoàn viên, thanh niên được phân công
   2) "Đoàn viên, thanh niên đăng ký tham gia": danh sách tham gia = những người đã bấm "Đăng ký tham gia"; đồng bộ vào requiredMembers
      để mọi màn hình điểm danh cũ (đang đọc requiredMembers) dùng đúng danh sách.
   Hai trạng thái mới "Được miễn tham gia", "Không thuộc diện điểm danh" không bắt đầu bằng "Có mặt"/"Vắng" nên tự nằm ngoài
   số buổi có mặt, số buổi vắng và mẫu số tỷ lệ. */
(function () {
  'use strict';
  var MAP = {
    'Vắng có lý do': 'Vắng có phép',
    'Vắng không lý do': 'Vắng không phép',
    'Đã đăng ký nhưng không tham gia': 'Vắng không phép',
    'Tất cả đoàn viên phải đi': 'Toàn thể đoàn viên, thanh niên',
    'Chỉ một số đoàn viên phải đi': 'Đoàn viên, thanh niên được phân công'
  };
  var TEXT_KEYS = ['body', 'title', 'message', 'detail', 'description', 'note', 'target'];
  var REG_MODE = 'Đoàn viên, thanh niên đăng ký tham gia';
  function walk(v, depth) {
    var n = 0;
    if (depth > 8 || v == null || typeof v !== 'object') return 0;
    Object.keys(v).forEach(function (k) {
      var x = v[k];
      if (typeof x === 'string') {
        if (MAP.hasOwnProperty(x)) { v[k] = MAP[x]; n++; }
        else if (TEXT_KEYS.indexOf(k) >= 0) {   /* câu thông báo/ghi chú có chứa nhãn cũ giữa câu */
          var y = x; Object.keys(MAP).forEach(function (a) { if (y.indexOf(a) >= 0) y = y.split(a).join(MAP[a]); });
          if (y !== x) { v[k] = y; n++; }
        }
      }
      else if (x && typeof x === 'object') n += walk(x, depth + 1);
    });
    return n;
  }
  function migrate() {
    var changed = 0;
    try {
      if (typeof db === 'undefined' || !db) return false;
      if (!db.__v1424Labels) { changed += walk(db, 0); db.__v1424Labels = true; changed++; }
      (db.activities || []).forEach(function (a) {
        if (a && a.requiredMode === REG_MODE) {
          var reg = Object.keys(a.attendees || {}).filter(function (id) { return a.attendees[id] === 'Đăng ký tham gia'; }).sort();
          var cur = (a.requiredMembers || []).slice().sort();
          if (reg.join('|') !== cur.join('|')) { a.requiredMembers = reg; changed++; }
        }
      });
    } catch (e) {}
    return changed > 0;
  }
  var HINT = 'Toàn thể: mọi đoàn viên, thanh niên đều thuộc thành phần tham gia · Được phân công: chỉ những người được chọn · Đăng ký tham gia: chỉ những người đã bấm đăng ký.';
  function addHint() {
    var sel = document.querySelector('#modalForm select[name="requiredMode"]');
    if (sel && !document.getElementById('v1424ModeHint')) sel.closest('.field').insertAdjacentHTML('afterend', '<div class="field full" id="v1424ModeHint"><small class="muted">' + HINT + '</small></div>');
  }
  var origRender = window.render;
  if (typeof origRender === 'function' && !origRender.__v1424) {
    window.render = function () { try { if (migrate() && typeof save === 'function') save(); } catch (e) {} return origRender.apply(this, arguments); };
    window.render.__v1424 = true; try { render = window.render; } catch (e) {}
  }
  var origOpen = window.openActivity;
  if (typeof origOpen === 'function' && !origOpen.__v1424) {
    window.openActivity = function () { var r = origOpen.apply(this, arguments); try { addHint(); } catch (e) {} return r; };
    window.openActivity.__v1424 = true; try { openActivity = window.openActivity; } catch (e) {}
  }
  try { if (migrate() && typeof save === 'function') save(); } catch (e) {}
})();
