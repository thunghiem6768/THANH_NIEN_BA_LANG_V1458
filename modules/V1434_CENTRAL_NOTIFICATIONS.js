/* V1434 — Hộp thông báo tập trung và quy trình Bí thư tiếp nhận/phân công yêu cầu.
   Backend Node.js là nguồn sự thật: người nhận được cố định ở thời điểm gửi. */
(function () {
  'use strict';
  function text(value) { return String(value == null ? '' : value); }
  function escapeHtml(value) {
    return text(value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }
  function activeAccounts() {
    return (db.accounts || []).filter(function (a) { return a && a.status === 'Đang hoạt động'; });
  }
  function hasApprovalGrant(account) {
    var grants = db.userGrants || {};
    var personal = grants[String(account.id)] || {};
    var byRole = grants['role:' + String(account.role || '')] || {};
    var value = Object.prototype.hasOwnProperty.call(personal, 'requests_approve') ? personal.requests_approve : byRole.requests_approve;
    return value === true || value === 'edit';
  }
  function assignableAccounts() {
    return activeAccounts().filter(function (a) {
      return ['Phó Bí thư', 'Ủy viên BCH'].indexOf(String(a.role || '')) >= 0 && hasApprovalGrant(a);
    }).sort(function (a, b) { return text(a.name).localeCompare(text(b.name), 'vi'); });
  }

  /* Biểu mẫu chọn người bằng danh sách, tránh nhập sai mã đoàn viên bằng dấu phẩy. */
  window.v9OpenNotification = function () {
    if (!(currentRole === 'Bí thư' || (typeof window.can === 'function' && window.can('notifications_edit')))) {
      return toast('Bạn chưa được cấp quyền tạo thông báo.');
    }
    var targets = ['Toàn Chi đoàn', 'BCH', 'Đoàn viên (không thuộc BCH)', 'Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Chọn một số người'];
    var linkedActiveMembers = {};
    activeAccounts().filter(function (a) { return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Đoàn viên'].indexOf(String(a.role || '')) >= 0 && a.memberId; })
      .forEach(function (a) { linkedActiveMembers[String(a.memberId)] = true; });
    var members = (db.members || []).filter(function (m) { return !!linkedActiveMembers[String(m.id)]; })
      .slice().sort(function (a, b) { return text(a.name).localeCompare(text(b.name), 'vi'); });
    var checkboxes = members.map(function (m) {
      return '<label class="v1434-recipient-option" data-search="' + escapeHtml((text(m.name) + ' ' + text(m.id)).toLowerCase()) + '">' +
        '<input type="checkbox" name="v1434Recipient" value="' + escapeHtml(m.id) + '"> ' + escapeHtml(m.name || m.id) +
        ' <span class="muted small">' + escapeHtml(m.id) + '</span></label>';
    }).join('');
    var html = '<div class="field full"><label>Tiêu đề thông báo *</label><input name="title" required maxlength="180"></div>' +
      '<div class="field full"><label>Nội dung thông báo *</label><textarea name="body" rows="5" required maxlength="8000"></textarea></div>' +
      '<div class="field full"><label>Đối tượng nhận *</label><select name="target">' + targets.map(function (v) { return '<option value="' + escapeHtml(v) + '">' + escapeHtml(v) + '</option>'; }).join('') + '</select></div>' +
      '<div class="field full" id="v1434RecipientPicker" style="display:none"><label>Chọn đoàn viên nhận thông báo *</label>' +
      '<input id="v1434RecipientSearch" type="search" placeholder="Tìm theo tên hoặc mã đoàn viên…" style="width:100%;margin:6px 0">' +
      '<div class="v1434-recipient-list">' + (checkboxes || '<p class="muted">Chưa có hồ sơ đoàn viên.</p>') + '</div>' +
      '<small class="muted">Chỉ những tài khoản đang hoạt động được liên kết với đoàn viên được chọn mới nhận thông báo.</small></div>' +
      '<div class="field full"><label>Thời điểm thông báo</label><input name="date" type="datetime-local" value="' + escapeHtml(new Date().toISOString().slice(0, 16)) + '"></div>';
    modal('Tạo thông báo mới', html, async function (form) {
      var title = text(form.get('title')).trim(), body = text(form.get('body')).trim(), target = text(form.get('target')).trim();
      var ids = typeof form.getAll === 'function' ? form.getAll('v1434Recipient').map(String) : [];
      if (!title || !body) return toast('Vui lòng nhập đầy đủ tiêu đề và nội dung.');
      if (target === 'Chọn một số người' && !ids.length) return toast('Hãy chọn ít nhất một đoàn viên nhận thông báo.');
      var now = new Date().toISOString();
      var rec = { id: 'TB-' + Date.now().toString(36).toUpperCase(), title: title, body: body, target: target, audience: target,
        date: text(form.get('date') || now), createdAt: now, sender: text(activeDemoName || currentRole || 'Chi đoàn'), read: false };
      if (target === 'Chọn một số người') { rec.recipientIds = ids; rec.recipients = ids.join(','); }
      db.notifications = Array.isArray(db.notifications) ? db.notifications : [];
      db.notifications.push(rec);
      if (typeof window.logAction === 'function') window.logAction('Tạo thông báo', title + ' · ' + target);
      if (typeof window.save === 'function' && window.save() === false) {
        db.notifications = db.notifications.filter(function (x) { return x !== rec; });
        return toast('Không lưu được thông báo. Vui lòng thử lại.');
      }
      closeModal(); render();
      if (window.BALANG_API_URL && window.v1408 && typeof window.v1408.flush === 'function') {
        try {
          await window.v1408.flush(); await window.v1408.loadSnapshot(); render();
          var saved = (db.notificationManagement || []).some(function (x) { return String(x.id) === String(rec.id); });
          var received = (db.notifications || []).some(function (x) { return String(x.id) === String(rec.id) && x.__recipientAuthorized === true; });
          toast(saved ? (received ? 'Thông báo đã được gửi và cố định người nhận.' : 'Thông báo đã gửi thành công. Bạn không thuộc đối tượng nhận nên không thấy trong hộp thư cá nhân.') : 'Chưa xác nhận được thông báo trên máy chủ; hãy kiểm tra đồng bộ trước khi gửi lại.');
        } catch (e) { toast('Chưa xác nhận được thông báo trên máy chủ: ' + text(e.message)); }
      } else toast('Đã tạo thông báo trong bản xem trước trên thiết bị này.');
    }, 'Gửi thông báo');
    setTimeout(function () {
      var form = document.querySelector('#modalForm'); if (!form) return;
      var target = form.querySelector('[name="target"]'), picker = form.querySelector('#v1434RecipientPicker'), search = form.querySelector('#v1434RecipientSearch');
      function updatePicker() { if (picker) picker.style.display = target && target.value === 'Chọn một số người' ? '' : 'none'; }
      if (target) target.addEventListener('change', updatePicker);
      if (search) search.addEventListener('input', function () {
        var q = text(search.value).trim().toLowerCase();
        form.querySelectorAll('.v1434-recipient-option').forEach(function (label) {
          label.style.display = !q || text(label.getAttribute('data-search')).indexOf(q) >= 0 ? '' : 'none';
        });
      });
      updatePicker();
    }, 0);
  };

  /* Hộp phân công chỉ xuất hiện với Bí thư; người nhận được chọn phải có quyền duyệt cụ thể. */
  function assignmentPanel() {
    var pending = (db.requests || []).filter(function (r) { return ['Chờ duyệt', 'Chờ tiếp nhận', 'Chờ bổ sung'].indexOf(text(r.status || 'Chờ duyệt')) >= 0; });
    var candidates = assignableAccounts();
    var rows = pending.map(function (r) {
      var opts = '<option value="">Chưa phân công</option>' + candidates.map(function (a) {
        var selected = String(r.assignedToAccountId || '') === String(a.id) ? ' selected' : '';
        return '<option value="' + escapeHtml(a.id) + '"' + selected + '>' + escapeHtml(a.name || a.username || a.id) + ' — ' + escapeHtml(a.role) + '</option>';
      }).join('');
      return '<div class="v1434-assignment-row"><div class="v1434-assignment-info"><b>' + escapeHtml(r.memberName || 'Đoàn viên') + '</b>' +
        '<div class="muted small">' + escapeHtml(r.type || 'Yêu cầu') + ' · ' + escapeHtml(r.createdAt || '') + '</div>' +
        '<div class="small">' + escapeHtml(r.reason || r.details || 'Không có lý do kèm theo') + '</div></div>' +
        '<div class="v1434-assignment-control"><select data-v1434-request="' + escapeHtml(r.id) + '">' + opts + '</select>' +
        '<button type="button" class="actionbtn" data-v1434-assign="' + escapeHtml(r.id) + '">Phân công</button></div></div>';
    }).join('');
    return '<section class="panel v1434-assignment-panel"><div class="panelhead"><h2>Tiếp nhận và phân công xử lý</h2><span class="pill">Bí thư</span></div>' +
      '<p class="muted small">Yêu cầu mới được gửi đến Bí thư trước. Chỉ tài khoản Phó Bí thư hoặc Ủy viên BCH được Bí thư cấp quyền “Duyệt yêu cầu” mới xuất hiện trong danh sách phân công.</p>' +
      (!candidates.length ? '<div class="notice">Chưa có Phó Bí thư/Ủy viên BCH được cấp quyền requests_approve = edit. Hãy cấp quyền trước khi phân công.</div>' : '') +
      (rows || '<div class="empty">Không có yêu cầu đang chờ phân công hoặc xử lý.</div>') + '</section>';
  }
  window.v1434AssignRequest = async function (requestId, accountId) {
    if (currentRole !== 'Bí thư') return toast('Chỉ Bí thư được phân công yêu cầu.');
    var request = (db.requests || []).find(function (r) { return String(r.id) === String(requestId); });
    if (!request || ['Chờ duyệt', 'Chờ tiếp nhận', 'Chờ bổ sung'].indexOf(text(request.status || 'Chờ duyệt')) < 0) return toast('Yêu cầu không còn ở trạng thái chờ xử lý.');
    var account = accountId ? activeAccounts().find(function (a) { return String(a.id) === String(accountId); }) : null;
    if (accountId && (!account || ['Phó Bí thư', 'Ủy viên BCH'].indexOf(text(account.role)) < 0 || !hasApprovalGrant(account))) return toast('Tài khoản được chọn chưa có quyền duyệt yêu cầu.');
    var old = { assignedToAccountId: request.assignedToAccountId, assignedToName: request.assignedToName, assignedAt: request.assignedAt, assignedByAccountId: request.assignedByAccountId, assignedBy: request.assignedBy };
    if (account) {
      request.assignedToAccountId = String(account.id); request.assignedToName = text(account.name || account.username);
      request.assignedAt = new Date().toISOString(); request.assignedByAccountId = text(window.me && window.me.id || sessionStorage.getItem('balang_current_account_id'));
      request.assignedBy = text(window.me && window.me.name || activeDemoName || 'Bí thư');
    } else {
      ['assignedToAccountId','assignedToName','assignedAt','assignedByAccountId','assignedBy'].forEach(function (k) { delete request[k]; });
    }
    if (typeof window.save === 'function' && window.save() === false) {
      Object.keys(old).forEach(function (k) { if (old[k] === undefined) delete request[k]; else request[k] = old[k]; });
      return toast('Không lưu được phân công.');
    }
    if (window.BALANG_API_URL && window.v1408 && typeof window.v1408.flush === 'function') {
      try {
        await window.v1408.flush(); await window.v1408.loadSnapshot();
        var latest = (db.requests || []).find(function (r) { return String(r.id) === String(requestId); });
        var success = latest && String(latest.assignedToAccountId || '') === String(accountId || '');
        render(); toast(success ? (account ? 'Đã phân công cho ' + text(account.name) + '.' : 'Đã bỏ phân công.') : 'Máy chủ chưa chấp nhận phân công. Kiểm tra quyền duyệt và trạng thái yêu cầu.');
      } catch (e) { await window.v1408.loadSnapshot(); render(); toast('Không xác nhận được phân công: ' + text(e.message)); }
    } else { render(); toast('Đã cập nhật phân công trong bản xem trước cục bộ.'); }
  };

  /* Danh sách quản lý là hộp riêng; không làm thông báo của người khác xuất hiện trong hộp thư cá nhân. */
  function isNotificationManager() {
    return currentRole === 'Bí thư' || (typeof window.can === 'function' && window.can('notifications_edit'));
  }
  window.v1434EditManagedNotification = async function (notificationId) {
    if (!isNotificationManager()) return toast('Bạn chưa được cấp quyền quản lý thông báo.');
    var record = (db.notificationManagement || []).find(function (item) { return String(item.id) === String(notificationId); });
    if (!record) return toast('Không tìm thấy thông báo trong danh sách quản lý. Hãy tải lại dữ liệu.');
    if (record.systemGenerated) return toast('Thông báo tự động do hệ thống quản lý, không chỉnh sửa thủ công.');
    var dateValue = record.date || record.createdAt || new Date().toISOString();
    try { var dt = new Date(dateValue); if (!isNaN(dt.getTime())) dateValue = new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16); } catch (_) {}
    var html = '<div class="field full"><label>Tiêu đề *</label><input name="title" maxlength="180" required value="' + escapeHtml(record.title || '') + '"></div>' +
      '<div class="field full"><label>Nội dung *</label><textarea name="body" rows="6" maxlength="8000" required>' + escapeHtml(record.body || '') + '</textarea></div>' +
      '<div class="field full"><label>Thời điểm thông báo</label><input name="date" type="datetime-local" required value="' + escapeHtml(dateValue) + '"></div>' +
      '<div class="notice"><b>Đối tượng nhận đã được cố định.</b> Bạn chỉ có thể sửa tiêu đề, nội dung và thời điểm; không thể đổi người nhận sau khi gửi.</div>' +
      '<p class="muted small">Đối tượng: ' + escapeHtml(record.target || record.audience || 'Không xác định') + ' · Số người nhận: ' + escapeHtml(record.recipientCount || 0) + '</p>';
    modal('Chỉnh sửa thông báo đã phát', html, async function (form) {
      var title = text(form.get('title')).trim(), body = text(form.get('body')).trim(), date = text(form.get('date')).trim();
      if (!title || !body) return toast('Vui lòng nhập tiêu đề và nội dung.');
      if (window.BALANG_API_URL && window.v1408 && typeof window.v1408.manageNotification === 'function') {
        try {
          await window.v1408.manageNotification(record.id, record.__v, { title: title, body: body, date: date });
          await window.v1408.loadSnapshot(); closeModal(); render(); toast('Đã cập nhật nội dung. Đối tượng nhận được giữ nguyên.');
        } catch (error) { toast('Không cập nhật được: ' + text(error && error.message || error)); }
      } else {
        var local = (db.notifications || []).find(function (item) { return String(item.id) === String(record.id); });
        if (!local) return toast('Bản xem trước không có bản ghi này trong dữ liệu cục bộ.');
        local.title = title; local.body = body; local.date = date; local.updatedAt = new Date().toISOString();
        if (typeof window.save === 'function') window.save(); closeModal(); render(); toast('Đã cập nhật trong bản xem trước cục bộ.');
      }
    }, 'Lưu nội dung');
  };
  var previousNoticePage = window.notificationsPage;
  if (typeof previousNoticePage === 'function' && !previousNoticePage.__v1434Management) {
    var noticePageWithManagement = function () {
      var content = previousNoticePage.apply(this, arguments);
      if (!isNotificationManager()) return content;
      var records = (db.notificationManagement || []).slice().sort(function (a, b) {
        return (Date.parse(b.createdAt || b.date || '') || 0) - (Date.parse(a.createdAt || a.date || '') || 0);
      });
      var rows = records.map(function (item) {
        var system = item.systemGenerated === true, noRecipients = item.deliveryStatus === 'no_recipients' || Number(item.recipientCount || 0) === 0;
        var status = noRecipients ? '<span class="pill red">Không phát — cần tạo lại</span>' : (system ? '<span class="pill">Tự động</span>' : '<span class="pill">Đã phát</span>');
        return '<article class="v1434-managed-notice"><div><b>' + escapeHtml(item.title || 'Thông báo') + '</b> ' + status +
          '<p class="muted small">' + escapeHtml(item.target || item.audience || 'Không xác định') + ' · ' + escapeHtml(item.recipientCount || 0) + ' người nhận · ' + escapeHtml(item.date || item.createdAt || '') + '</p>' +
          '<p>' + escapeHtml(item.body || '') + '</p>' + (noRecipients ? '<p class="muted small">Bản ghi được giữ để tra soát, nhưng không có người nhận hợp lệ. Hãy tạo thông báo mới với đích nhận chính xác.</p>' : '') + '</div>' +
          (!system && !noRecipients ? '<button type="button" class="actionbtn" data-v1434-managed-edit="' + escapeHtml(item.id) + '">Sửa nội dung</button>' : '') + '</article>';
      }).join('');
      return content + '<section class="panel v1434-notice-management"><div class="panelhead"><h2>Quản lý thông báo đã phát</h2><span class="pill">Chỉ người có quyền quản lý</span></div>' +
        '<p class="muted small">Danh sách này phục vụ quản trị, tách biệt với hộp thư cá nhân. Người quản lý không mặc nhiên nhận thông báo nếu không thuộc đối tượng gửi.</p>' +
        (rows || '<div class="empty">Chưa có thông báo được quản lý.</div>') + '</section>';
    };
    noticePageWithManagement.__v1434Management = true;
    window.notificationsPage = noticePageWithManagement;
  }
  if (!window.__v1434ManagedNoticeActionsBound && document && typeof document.addEventListener === 'function') {
    window.__v1434ManagedNoticeActionsBound = true;
    document.addEventListener('click', function (event) {
      var button = event.target && event.target.closest ? event.target.closest('[data-v1434-managed-edit]') : null;
      if (!button) return;
      window.v1434EditManagedNotification(button.getAttribute('data-v1434-managed-edit') || '');
    });
  }
  var oldV84Edit = window.v84EditNotification;
  if (typeof oldV84Edit === 'function') window.v84EditNotification = function (id) {
    if (window.BALANG_API_URL) return window.v1434EditManagedNotification(id);
    return oldV84Edit.apply(this, arguments);
  };
  var managedStyle = document.createElement('style');
  managedStyle.textContent = '.v1434-notice-management{margin-top:18px;border-top:3px solid #004aad}.v1434-managed-notice{display:flex;gap:12px;align-items:flex-start;justify-content:space-between;padding:12px 0;border-bottom:1px solid var(--line)}.v1434-managed-notice>div{min-width:0;flex:1}.v1434-managed-notice p{white-space:pre-wrap;overflow-wrap:anywhere}.v1434-managed-notice button{flex-shrink:0}@media(max-width:650px){.v1434-managed-notice{flex-direction:column}.v1434-managed-notice button{width:100%}}';
  document.head.appendChild(managedStyle);

  var previousRender = window.render;
  if (typeof previousRender === 'function') window.render = function () {
    var result = previousRender.apply(this, arguments);
    if (page === 'requests' && currentRole === 'Bí thư') {
      var host = document.getElementById('content');
      if (host && !host.querySelector('.v1434-assignment-panel')) {
        host.insertAdjacentHTML('afterbegin', assignmentPanel());
        host.querySelectorAll('[data-v1434-assign]').forEach(function (button) {
          button.addEventListener('click', function () {
            var id = button.getAttribute('data-v1434-assign'), select = Array.prototype.find.call(host.querySelectorAll('select[data-v1434-request]'), function (item) { return item.getAttribute('data-v1434-request') === id; });
            window.v1434AssignRequest(id, select ? select.value : '');
          });
        });
      }
    }
    return result;
  };
  var style = document.createElement('style');
  style.textContent = '.v1434-recipient-list{max-height:240px;overflow:auto;border:1px solid #d7e2ef;border-radius:10px;padding:8px}.v1434-recipient-option{display:flex;gap:7px;align-items:center;padding:6px 4px;border-bottom:1px solid #edf1f6;font-weight:400}.v1434-recipient-option:last-child{border-bottom:0}.v1434-recipient-option input{width:auto}.v1434-assignment-panel{border-left:4px solid #004aad;margin-bottom:16px}.v1434-assignment-row{display:flex;gap:12px;align-items:center;justify-content:space-between;padding:12px 0;border-top:1px solid #e8edf3}.v1434-assignment-info{min-width:0;flex:1}.v1434-assignment-control{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.v1434-assignment-control select{min-width:210px;max-width:100%}@media(max-width:700px){.v1434-assignment-row{align-items:stretch;flex-direction:column}.v1434-assignment-control select{flex:1;min-width:0;width:100%}.v1434-assignment-control button{width:100%}}';
  document.head.appendChild(style);
})();
