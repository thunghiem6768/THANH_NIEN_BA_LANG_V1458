/* V1433 — Phân phối thông báo đúng đích, lọc ở giao diện và tách trạng thái đã đọc theo tài khoản. */
(function () {
  'use strict';
  function norm(value) {
    return String(value == null ? '' : value).normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
  }
  function listIds(value, fallback) {
    var raw = Array.isArray(value) ? value : (typeof fallback === 'string' ? fallback.split(',') : []);
    var out = [], seen = {};
    raw.forEach(function (item) {
      var id = String(item == null ? '' : item).trim();
      if (id && !seen[id]) { seen[id] = true; out.push(id); }
    });
    return out;
  }
  function roleNow() { return String(window.currentRole || currentRole || '').trim(); }
  function memberIdNow() {
    /* Chế độ máy chủ: tuyệt đối không lấy hồ sơ demo thay cho danh tính tài khoản thật. */
    if (window.me && window.me.id) return String(window.me.memberId || '');
    var storedAccount = '';
    try { storedAccount = (sessionStorage.getItem('balang_current_account_id')) || ''; } catch (_) {}
    if (storedAccount) {
      var account = (db.accounts || []).find(function (item) { return String(item.id) === storedAccount; });
      if (account) return String(account.memberId || '');
    }
    var demo = typeof window.demoMember === 'function' ? window.demoMember() : null;
    return demo && demo.id ? String(demo.id) : '';
  }
  function activityRestriction(notice) {
    if (!notice || !notice.activityId) return null;
    var activity = (db.activities || []).find(function (item) { return String(item.id) === String(notice.activityId); });
    if (!activity) return notice.regMode === true ? [] : null;
    var mode = norm(activity.requiredMode || ''), delivery = String(activity.notifyTarget || '').toUpperCase();
    if (!delivery) delivery = mode === norm('Đoàn viên, thanh niên đăng ký tham gia') ? 'REG' :
      (mode === norm('Đoàn viên, thanh niên được phân công') ? 'REQ' : 'ALL');
    if (notice.regMode === true || delivery === 'REG') {
      return Object.keys(activity.attendees || {}).filter(function (id) { return /^đăng ký/i.test(String(activity.attendees[id] || '')); });
    }
    if (delivery === 'PICK') return listIds(activity.notifyIds, '');
    if (delivery === 'REQ') return listIds(activity.requiredMembers, '');
    if (delivery === 'ALL') return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Đoàn viên'].indexOf(roleNow()) >= 0;
    return null;
  }
  function noticeVisible(notice) {
    if (!notice || typeof notice !== 'object') return false;
    if (window.BALANG_API_URL && window.BALANG_PREVIEW_MODE !== true) return notice.__recipientAuthorized === true;
    var role = norm(roleNow()), memberId = memberIdNow();

    /* Cấu hình thành phần tham gia của hoạt động là nguồn chính, không tin target rộng cũ của TB. */
    var restricted = activityRestriction(notice);
    if (restricted === true) return true;
    if (restricted === false) return false;
    if (restricted !== null) return !!memberId && restricted.map(String).indexOf(memberId) >= 0;

    var target = norm(notice.target || notice.audience || '').replace(/[,:;()\[\]{}]/g, ' ').replace(/\s+/g, ' ').trim();
    var selectedTarget = ['chon mot so nguoi', 'mot so nguoi', 'nguoi duoc chon', 'doan vien thanh nien duoc phan cong', 'doan vien, thanh nien duoc phan cong', 'doan vien thanh nien dang ky tham gia', 'doan vien, thanh nien dang ky tham gia'].indexOf(target) >= 0;
    var memberIds = listIds(notice.recipientIds, notice.recipients);
    var accountIds = listIds(notice.recipientAccountIds, notice.recipientAccounts);
    if (selectedTarget || (!target && (memberIds.length || accountIds.length))) {
      var accountId = window.me && window.me.id ? String(window.me.id) : '';
      try { accountId = accountId || String((sessionStorage.getItem('balang_current_account_id')) || ''); } catch (_) {}
      return !!((memberId && memberIds.indexOf(memberId) >= 0) || (accountId && accountIds.indexOf(accountId) >= 0));
    }
    if (!target) return false; // Không có đích nhận rõ ràng: không phát mặc định cho toàn Chi đoàn.
    if (['toan chi doan', 'ca chi doan', 'cong khai', 'tat ca', 'all', 'everyone', 'toan the doan vien thanh nien', 'toan the doan vien, thanh nien'].indexOf(target) >= 0) return ['bi thu', 'pho bi thu', 'uy vien bch', 'uy vien ban chap hanh', 'doan vien'].indexOf(role) >= 0;
    if (['bch', 'ban chap hanh', 'uy vien ban chap hanh'].indexOf(target) >= 0) return ['bi thu', 'pho bi thu', 'uy vien bch', 'uy vien ban chap hanh'].indexOf(role) >= 0;
    if (['doan vien', 'doan vien khong thuoc bch', 'cac doan vien'].indexOf(target) >= 0) return role === 'doan vien';
    if (['chon mot so nguoi', 'mot so nguoi', 'nguoi duoc chon', 'doan vien thanh nien duoc phan cong', 'doan vien, thanh nien duoc phan cong', 'doan vien thanh nien dang ky tham gia', 'doan vien, thanh nien dang ky tham gia'].indexOf(target) >= 0) return false;
    return target === role; // Đích là một vai trò cụ thể.
  }
  window.v82Visible = noticeVisible;
  window.v1434UnreadNotifications = function () { var receipts = readMap(); return (db.notifications || []).filter(noticeVisible).filter(function (n) { return !isRead(n, receipts); }); };

  /* Mỗi tài khoản có khóa đọc riêng; tài khoản chưa liên kết vẫn không dùng chung trạng thái theo vai trò. */
  function readKey() {
    if (window.me && window.me.id) return String(window.me.id);
    try {
      var stored = (sessionStorage.getItem('balang_current_account_id'));
      if (stored) return String(stored);
    } catch (_) {}
    var mid = memberIdNow();
    return mid ? 'member:' + mid : 'role:' + roleNow();
  }
  window.myKey = readKey;
  function readMap() {
    var map = {}, key = readKey();
    (Array.isArray(db.notificationReads) ? db.notificationReads : []).forEach(function (row) {
      if (row && String(row.accountId) === key && row.notifId) map[String(row.notifId)] = true;
    });
    return map;
  }
  function noticeId(notice) {
    return typeof window.nid === 'function' ? window.nid(notice) : String(notice.id || '');
  }
  function isRead(notice, receipts) {
    /* Không tin cờ read chung trên bản ghi cũ: nó có thể làm tài khoản khác bị đánh dấu đã đọc. */
    return !!receipts[noticeId(notice)];
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function isManager() {
    return roleNow() === 'Bí thư' || (typeof window.can === 'function' && window.can('notifications_edit'));
  }
  function canManageNotice(notice) {
    if (!isManager()) return false;
    if (roleNow() === 'Bí thư' || !window.BALANG_API_URL) return true;
    var id = String(notice && notice.id || '');
    return !!id && (db.notificationManagement || []).some(function (item) { return String(item.id) === id; });
  }
  function markOne(notice) {
    if (!notice || typeof notice !== 'object') return;
    var accountKey = readKey();
    var noticeKey = typeof window.v1410Notif === 'object' && typeof window.v1410Notif.id === 'function'
      ? String(window.v1410Notif.id(notice)) : String(notice.id || '');
    if (!noticeKey || !accountKey) return;
    var receiptId = 'NR:' + accountKey + ':' + noticeKey;
    if (!Array.isArray(db.notificationReads)) db.notificationReads = [];
    if (!db.notificationReads.some(function (row) { return row && String(row.id) === receiptId; })) {
      db.notificationReads.push({ id: receiptId, notifId: noticeKey, accountId: accountKey, memberId: memberIdNow(), at: new Date().toISOString() });
    }
  }
  window.markNotif = markOne;
  if (window.v1410Notif && typeof window.v1410Notif === 'object') {
    window.v1410Notif.mark = markOne;
    window.v1410Notif.readSet = readMap;
  }
  window.v9MarkNotice = function (id) {
    var notice = (db.notifications || []).find(function (item, index) { return String(item.id || index) === String(id); });
    if (notice && noticeVisible(notice)) markOne(notice);
    if (typeof window.save === 'function') window.save();
    if (typeof window.render === 'function') window.render();
  };
  window.markRead = function (index) {
    var notice = (db.notifications || [])[index];
    if (notice && noticeVisible(notice)) markOne(notice);
    if (typeof window.save === 'function') window.save();
    if (typeof window.render === 'function') window.render();
  };
  window.v1433MarkAllVisibleRead = function () {
    var notices = (db.notifications || []).filter(noticeVisible), receipts = readMap();
    var unread = notices.filter(function (notice) { return !isRead(notice, receipts); });
    if (!unread.length) return window.toast && window.toast('Tất cả thông báo dành cho tài khoản này đã được đọc.');
    unread.forEach(markOne);
    try { if (typeof window.logAction === 'function') window.logAction('Đánh dấu thông báo đã đọc', 'Đã đọc ' + unread.length + ' thông báo dành cho tài khoản này'); } catch (_) {}
    if (typeof window.save === 'function') window.save();
    if (typeof window.render === 'function') window.render();
    if (typeof window.toast === 'function') window.toast('Đã đánh dấu ' + unread.length + ' thông báo là đã đọc.');
  };
  window.markAllVisibleNotificationsReadV1383 = window.v1433MarkAllVisibleRead;
  window.markAllRead = window.v1433MarkAllVisibleRead;

  window.notificationsPage = function () {
    var receipts = readMap();
    var notices = (db.notifications || []).filter(noticeVisible).slice().sort(function (a, b) {
      return (Date.parse(b.createdAt || b.date || '') || 0) - (Date.parse(a.createdAt || a.date || '') || 0);
    });
    var unread = notices.filter(function (notice) { return !isRead(notice, receipts); }).length;
    var items = notices.map(function (notice) {
      var id = String(notice.id || ''), safeId = escapeHtml(id);
      var read = isRead(notice, receipts), activity = notice.activityId && (db.activities || []).find(function (a) { return String(a.id) === String(notice.activityId); });
      var html = '<article class="notificationitem" data-v1434-notification-id="' + safeId + '" style="' + (read ? 'opacity:.72' : '') + '"><div style="display:flex;justify-content:space-between;gap:10px"><b>' + escapeHtml(notice.title || 'Thông báo') + '</b>' +
        (read ? '<span class="pill">Đã đọc</span>' : '<span class="pill green">Mới</span>') + '</div>' +
        '<p style="white-space:pre-wrap;overflow-wrap:anywhere">' + escapeHtml(notice.body || '') + '</p><span class="muted small">' + escapeHtml(notice.sender || 'Chi đoàn') + ' · ' + escapeHtml(notice.date || notice.createdAt || '') + '</span>';
      var audience = typeof window.v1427AudienceLabel === 'function' ? window.v1427AudienceLabel(notice) : (notice.target || notice.audience || '');
      if (audience) html += '<p class="muted small">Đối tượng nhận: ' + escapeHtml(audience) + '</p>';
      if (activity) html += '<p class="muted small">Hoạt động: ' + escapeHtml(activity.name || 'Hoạt động') + '</p>';
      if (notice.activityId && activity) html += '<p><button type="button" class="actionbtn" data-v1434-notification-action="open-activity" data-activity-id="' + escapeHtml(notice.activityId) + '">Mở hoạt động</button></p>';
      html += '<button type="button" class="actionbtn" data-v1434-notification-action="mark-one" data-notification-id="' + safeId + '">' + (read ? 'Đã đọc' : 'Đánh dấu đã đọc') + '</button>';
      if (canManageNotice(notice) && typeof window.v84EditNotification === 'function' && id) html += ' <button type="button" class="actionbtn" data-v1434-notification-action="edit" data-notification-id="' + safeId + '">Sửa thông báo</button>'; 
      return html + '</article>';
    }).join('');
    var actions = (isManager() ? '<button type="button" class="btn primary" data-v1434-notification-action="create">＋ Nhập thông báo</button>' : '') +
      '<button type="button" class="btn" data-v1434-notification-action="mark-all">✓ Đánh dấu tất cả đã đọc</button>';
    var header = typeof window.head === 'function' ? window.head('Thông báo', 'Chỉ hiển thị thông báo được gửi đến tài khoản hoặc nhóm của bạn.', actions) : '<h1>Thông báo</h1>' + actions;
    return header + '<div class="panel"><div class="panelhead"><h2>Hộp thông báo của bạn</h2><span class="pill green">' + unread + ' chưa đọc</span></div>' +
      (items || '<div class="empty">Hiện không có thông báo nào được gửi đến tài khoản này.</div>') + '</div>';
  };

  /* Event delegation: không nhúng ID dữ liệu vào thuộc tính onclick. */
  if (!window.__v1434NotificationActionsBound && document && typeof document.addEventListener === 'function') {
    window.__v1434NotificationActionsBound = true;
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('[data-v1434-notification-action]') : null;
      if (!button) return;
      var action = button.getAttribute('data-v1434-notification-action');
      var id = button.getAttribute('data-notification-id') || '';
      if (action === 'create' && typeof window.v9OpenNotification === 'function') window.v9OpenNotification();
      else if (action === 'mark-all') window.v1433MarkAllVisibleRead();
      else if (action === 'mark-one') window.v9MarkNotice(id);
      else if (action === 'edit' && typeof window.v84EditNotification === 'function') window.v84EditNotification(id);
      else if (action === 'open-activity') {
        var activityId = button.getAttribute('data-activity-id') || '';
        if (typeof window.showPage === 'function') window.showPage('activities');
        setTimeout(function () { if (typeof window.openRegistration === 'function') window.openRegistration(activityId); }, 0);
      }
    });
  }

  var oldUpdateBell = window.updateBell;
  window.updateBell = function () {
    if (typeof oldUpdateBell === 'function') oldUpdateBell.apply(this, arguments);
    var dot = document.getElementById('notificationDot');
    if (!dot) return;
    var receipts = readMap(), count = (db.notifications || []).filter(function (notice) { return noticeVisible(notice) && !isRead(notice, receipts); }).length;
    dot.style.display = count ? 'block' : 'none';
    dot.textContent = count > 9 ? '9+' : String(count || '');
  };
  var oldRender = window.render;
  if (typeof oldRender === 'function' && !oldRender.__v1433UnreadBadge) {
    var renderWithAccountUnread = function () {
      var result = oldRender.apply(this, arguments);
      try { window.updateBell(); } catch (_) {}
      return result;
    };
    renderWithAccountUnread.__v1433UnreadBadge = true;
    window.render = renderWithAccountUnread;
    try { render = window.render; } catch (_) {}
  }
  window.__BALANG_V1433_NOTIFICATION_ROUTING__ = true;
})();
