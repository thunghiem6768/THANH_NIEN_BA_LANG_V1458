/* V1435 – đổi vai trò tài khoản có lịch sử, giữ nguyên định danh và dữ liệu đoàn viên.
   - Tài khoản chỉ đổi vai trò qua API chuyên biệt changeAccountRole.
   - Chỉnh sửa tài khoản thông thường không được tự đổi vai trò hoặc đổi liên kết hồ sơ.
   - Lịch sử vai trò là dữ liệu máy chủ quản lý, không được đồng bộ sửa/xóa bằng sync thông thường.
*/
(function () {
  'use strict';
  var ROLES = ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Đoàn viên'];
  var arr = function (key) { return Array.isArray(db[key]) ? db[key] : (db[key] = []); };
  var text = function (value) { return String(value == null ? '' : value); };
  var escRole = function (value) { return typeof window.esc === 'function' ? window.esc(value) : text(value).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var dateNow = function () {
    var d = new Date(Date.now() + 7 * 3600000);
    return d.toISOString().slice(0, 10);
  };
  var fmt = function (value) {
    if (!value) return '—';
    try { return typeof window.fmtDT === 'function' ? window.fmtDT(value) : (typeof window.fmtDateTime === 'function' ? window.fmtDateTime(value) : text(value)); }
    catch (_) { return text(value); }
  };
  var accountById = function (id) { return arr('accounts').find(function (a) { return String(a.id) === String(id); }) || null; };

  /* Khóa đổi vai trò/đổi người dùng trong biểu mẫu sửa thông tin chung.
     Hai thay đổi nhạy cảm phải đi qua luồng riêng để lưu lịch sử và kiểm soát phiên. */
  var priorOpenAccount = window.openAccount;
  if (typeof priorOpenAccount === 'function' && !priorOpenAccount.__v1435Wrapped) {
    var safeOpenAccount = function (id) {
      var result = priorOpenAccount.apply(this, arguments);
      if (!id) return result;
      var form = document.querySelector('#modalForm');
      var account = accountById(id);
      if (!form || !account) return result;
      function lockSelect(name, value, labelText, note) {
        var select = form.querySelector('select[name="' + name + '"]');
        if (!select) return;
        var wrapper = select.closest('.field') || select.parentElement;
        var hidden = document.createElement('input');
        hidden.type = 'hidden'; hidden.name = name; hidden.value = text(value);
        var display = document.createElement('input');
        display.type = 'text'; display.readOnly = true; display.value = labelText;
        display.setAttribute('aria-readonly', 'true');
        display.style.cssText = 'width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#f4f7fb;color:#334155';
        select.removeAttribute('name');
        select.replaceWith(display, hidden);
        if (note && wrapper) {
          var small = document.createElement('div'); small.className = 'muted small'; small.textContent = note; wrapper.appendChild(small);
        }
      }
      var role = String(account.role || 'Đoàn viên');
      var roleSelect = form.querySelector('select[name="role"]');
      if (roleSelect) lockSelect('role', role, role, 'Muốn đổi vai trò, sử dụng nút “Đổi vai trò” trong danh sách tài khoản để hệ thống ghi lịch sử và thu hồi phiên đăng nhập cũ.');
      var member = arr('members').find(function (m) { return String(m.id) === String(account.memberId || ''); });
      var personName = member ? member.name : (account.personName || account.name || '');
      var personSelect = form.querySelector('select[name="person"]');
      if (personSelect) lockSelect('person', personName, personName || 'Chưa gắn hồ sơ đoàn viên', 'Liên kết hồ sơ là định danh ổn định. Muốn bàn giao người sử dụng, dùng chức năng “Đổi người dùng” riêng.');
      return result;
    };
    safeOpenAccount.__v1435Wrapped = true;
    window.openAccount = safeOpenAccount;
  }

  window.openAccountRoleChange = function (accountId) {
    if (currentRole !== 'Bí thư') return toast('Chỉ Bí thư được thay đổi vai trò tài khoản.');
    var account = accountById(accountId);
    if (!account) return toast('Không tìm thấy tài khoản.');
    var currentId = text((sessionStorage.getItem('balang_current_account_id')) || '');
    if (currentId && currentId === String(account.id)) return toast('Không thể tự đổi vai trò tài khoản đang đăng nhập. Hãy chuyển quyền quản trị sang tài khoản Bí thư khác trước.');
    if (ROLES.indexOf(String(account.role || '')) < 0 && String(account.role || '') !== 'Quản trị viên') return toast('Vai trò hiện tại không hợp lệ. Cần kiểm tra tài khoản trước khi thay đổi.');

    var options = ROLES.map(function (role) { return '<option value="' + escRole(role) + '">' + escRole(role) + '</option>'; }).join('');
    var body = '<div class="notice"><b>Đổi vai trò không tạo tài khoản mới.</b> Tên đăng nhập, mã tài khoản, liên kết hồ sơ đoàn viên và dữ liệu đã phát sinh sẽ được giữ nguyên.</div>' +
      '<div class="field"><label>Người sử dụng</label><input type="text" value="' + escRole(account.name || account.username || '') + '" readonly></div>' +
      '<div class="field"><label>Tên đăng nhập</label><input type="text" value="' + escRole(account.username || account.name || '') + '" readonly></div>' +
      '<div class="field"><label>Vai trò hiện tại</label><input type="text" value="' + escRole(account.role) + '" readonly></div>' +
      '<div class="field"><label>Vai trò mới *</label><select name="newRole" required><option value="">— Chọn vai trò mới —</option>' + options + '</select></div>' +
      '<div class="field"><label>Nhiệm kỳ liên quan (nếu có)</label><input name="term" type="text" maxlength="100" placeholder="Ví dụ: 2025–2027"></div>' +
      '<div class="field"><label>Ngày áp dụng *</label><input name="effectiveDate" type="date" required max="' + dateNow() + '" value="' + dateNow() + '"></div>' +
      '<div class="field full"><label>Lý do thay đổi *</label><textarea name="reason" required minlength="3" maxlength="500" rows="3" placeholder="Ví dụ: Kết thúc nhiệm kỳ BCH 2025–2027"></textarea></div>' +
      '<div class="notice"><b>Thời điểm áp dụng:</b> Việc đổi vai trò có hiệu lực ngay khi Bí thư xác nhận. Hệ thống chưa tự động hẹn đổi theo ngày tương lai; hãy thực hiện khi nhiệm kỳ kết thúc hoặc vào đúng ngày áp dụng.<br><br><b>Sau khi xác nhận:</b><ul style="margin:6px 0 0;padding-left:20px"><li>Giữ nguyên hồ sơ, hoạt động, điểm danh, nhiệm vụ, đánh giá, thành tích, yêu cầu và thông báo.</li><li>Lưu lịch sử vai trò cũ/mới, người thực hiện, ngày áp dụng, nhiệm kỳ và lý do.</li><li>Quyền cấp riêng của vai trò cũ được lưu trong lịch sử nhưng ngừng hiệu lực; vai trò mới áp dụng quyền tương ứng.</li><li>Đăng xuất các phiên của tài khoản đó để quyền cũ không còn hiệu lực; người dùng cần đăng nhập lại.</li></ul></div>' +
      '<p class="muted small">Ghi chú: Bản ghi nhân sự BCH theo nhiệm kỳ trong Sổ truyền thống được giữ nguyên, không tự xóa hoặc sửa khi đổi quyền tài khoản. Nếu nhiệm kỳ vừa kết thúc, hãy cập nhật ngày kết thúc tại mục Nhân sự BCH để lịch sử chức vụ phản ánh đúng thời gian thực tế.</p>';

    modal('Đổi vai trò tài khoản · ' + (account.name || account.username || account.id), body, async function (form) {
      var newRole = text(form.get('newRole')).trim();
      var effectiveDate = text(form.get('effectiveDate')).trim();
      var term = text(form.get('term')).trim();
      var reason = text(form.get('reason')).trim();
      if (ROLES.indexOf(newRole) < 0) return toast('Vui lòng chọn vai trò mới hợp lệ.');
      if (newRole === account.role) return toast('Vai trò mới đang trùng với vai trò hiện tại.');
      if (!effectiveDate) return toast('Vui lòng chọn ngày áp dụng.');
      if (reason.length < 3) return toast('Vui lòng ghi rõ lý do thay đổi.');
      if (!confirm('Xác nhận đổi vai trò của ' + (account.name || account.username) + ' từ “' + account.role + '” sang “' + newRole + '”?\n\nTài khoản này sẽ phải đăng nhập lại.')) return;
      try {
        if (window.v1408 && typeof window.v1408.changeAccountRole === 'function') {
          await window.v1408.changeAccountRole(account.id, newRole, reason, term, effectiveDate);
          closeModal();
          await window.v1408.loadSnapshot();
          render();
          toast('Đã đổi vai trò và lưu lịch sử. Tài khoản được đổi phải đăng nhập lại.');
          return;
        }
        if (window.BALANG_PREVIEW_MODE === true) {
          var previousRole = account.role;
          var previousGrants = JSON.parse(JSON.stringify((db.userGrants || {})[account.id] || {}));
          var at = new Date().toISOString();
          arr('accountRoleHistory').push({ id: 'ARH-' + Date.now(), accountId: account.id, accountName: account.name || '', username: account.username || '', memberId: account.memberId || '', previousRole: previousRole, newRole: newRole, effectiveDate: effectiveDate, term: term, reason: reason, changedAt: at, changedByName: activeDemoName || currentRole, changedByAccountId: currentId, previousPersonalGrants: previousGrants, grantsCleared: Object.keys(previousGrants).length > 0, isPreview: true });
          account.role = newRole; account.roleChangedAt = at; account.roleChangeReason = reason;
          if (db.userGrants) delete db.userGrants[account.id];
          if (account.memberId) {
            arr('memberHistory').push({ id: 'MH-ROLE-' + Date.now(), memberId: account.memberId, memberName: account.name || '', type: 'Thay đổi vai trò tài khoản', action: 'Thay đổi vai trò tài khoản', date: effectiveDate, description: 'Vai trò tài khoản thay đổi từ ' + previousRole + ' sang ' + newRole + '. Lý do: ' + reason + (term ? '. Nhiệm kỳ: ' + term : ''), createdBy: activeDemoName || currentRole, createdAt: at, accountId: account.id });
          }
          if (typeof logAction === 'function') logAction('Thay đổi vai trò tài khoản', (account.name || account.username) + ' · ' + newRole);
          save(); closeModal(); render(); toast('Đã cập nhật vai trò trong bản xem trước. Đây chưa phải thay đổi trên máy chủ dùng chung.');
          return;
        }
        throw new Error('Không có kết nối máy chủ hỗ trợ đổi vai trò. Không thực hiện thay đổi cục bộ để tránh lệch dữ liệu.');
      } catch (error) {
        toast('Không đổi được vai trò: ' + text(error && error.message || error));
      }
    });
  };

  window.openAccountRoleHistory = function (accountId) {
    if (currentRole !== 'Bí thư') return toast('Chỉ Bí thư được xem lịch sử thay đổi vai trò tài khoản.');
    var account = accountById(accountId);
    if (!account) return toast('Không tìm thấy tài khoản.');
    var rows = arr('accountRoleHistory').filter(function (h) { return String(h.accountId) === String(accountId); }).sort(function (a, b) { return String(b.changedAt || '').localeCompare(String(a.changedAt || '')); });
    var html = '<div class="notice"><b>Vai trò hiện tại:</b> ' + escRole(account.role || '—') + '<br><b>Mã tài khoản:</b> ' + escRole(account.id) + '<br><b>Tên đăng nhập:</b> ' + escRole(account.username || account.name || '') + '</div>';
    if (rows.length) {
      html += '<div class="tablewrap"><table><thead><tr><th>Thời điểm ghi nhận</th><th>Vai trò cũ</th><th>Vai trò mới</th><th>Ngày áp dụng</th><th>Nhiệm kỳ</th><th>Lý do</th><th>Người thực hiện</th></tr></thead><tbody>' + rows.map(function (h) {
        return '<tr><td>' + escRole(fmt(h.changedAt)) + '</td><td>' + escRole(h.previousRole || '—') + '</td><td><b>' + escRole(h.newRole || '—') + '</b></td><td>' + escRole(fmt(h.effectiveDate)) + '</td><td>' + escRole(h.term || '—') + '</td><td class="longtext">' + escRole(h.reason || '—') + (h.grantsCleared ? '<div class="muted small">Đã lưu quyền cá nhân cũ trong bản ghi lịch sử.</div>' : '') + '</td><td>' + escRole(h.changedByName || '—') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    } else html += '<div class="panel empty">Chưa có lịch sử thay đổi vai trò được ghi nhận trong hệ thống.</div>';
    modal('Lịch sử vai trò · ' + (account.name || account.username || account.id), html, function () { closeModal(); }, 'Đóng');
  };

  /* Thêm hai thao tác chuyên biệt vào bảng quản lý, không thay thế các nút sửa/cấp quyền cũ. */
  var priorAccountsPage = window.accountsPage;
  if (typeof priorAccountsPage === 'function') {
    window.accountsPage = function () {
      var html = priorAccountsPage.apply(this, arguments);
      if (currentRole !== 'Bí thư') return html;
      try {
        var template = document.createElement('template'); template.innerHTML = html;
        template.content.querySelectorAll('#accountRows tr').forEach(function (row) {
          var edit = row.querySelector('[onclick*="openAccount("]');
          var match = edit && /openAccount\('([^']+)'\)/.exec(edit.getAttribute('onclick') || '');
          var actions = row.querySelector('.actions');
          if (!match || !actions) return;
          var id = match[1], myId = text((sessionStorage.getItem('balang_current_account_id')) || '');
          if (myId && myId === id) return;
          var change = document.createElement('button'); change.type = 'button'; change.className = 'actionbtn'; change.textContent = 'Đổi vai trò'; change.setAttribute('data-v1435-role-change', id);
          var history = document.createElement('button'); history.type = 'button'; history.className = 'actionbtn'; history.textContent = 'Lịch sử vai trò'; history.setAttribute('data-v1435-role-history', id);
          actions.insertBefore(history, actions.firstChild); actions.insertBefore(change, actions.firstChild);
        });
        return template.innerHTML;
      } catch (_) { return html; }
    };
  }

  document.addEventListener('click', function (event) {
    var target = event.target && event.target.closest ? event.target.closest('[data-v1435-role-change],[data-v1435-role-history]') : null;
    if (!target) return;
    event.preventDefault();
    if (target.hasAttribute('data-v1435-role-change')) window.openAccountRoleChange(target.getAttribute('data-v1435-role-change'));
    else window.openAccountRoleHistory(target.getAttribute('data-v1435-role-history'));
  });
})();
