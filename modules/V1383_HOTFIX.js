
/* V138.3 — Bổ sung xóa hoạt động cho Bí thư và nút đọc tất cả thông báo. */
(function(){
  'use strict';
  const secretary = () => (typeof isSecretary === 'function' && isSecretary()) || String(currentRole || '') === 'Bí thư';
  const safeText = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  // Bí thư được xóa hoạt động trực tiếp; vai trò khác chỉ được xóa nếu đã có quyền activities_delete.
  window.deleteActivityV1383 = function(id){
    if (!secretary() && !(typeof can === 'function' && can('activities_delete'))) return window.toast?.('Bạn chưa được cấp quyền xóa hoạt động.');
    const activities = Array.isArray(db.activities) ? db.activities : [];
    const activity = activities.find(item => String(item.id) === String(id));
    if (!activity) return window.toast?.('Không tìm thấy hoạt động cần xóa.');
    const title = String(activity.name || 'Hoạt động');
    if (!window.confirm('Bạn có chắc chắn muốn xóa hoạt động "' + title + '"?\n\nThao tác này sẽ xóa hoạt động khỏi danh sách và được ghi vào nhật ký thao tác.')) return;
    if (typeof window.deleteRecord !== 'function') return window.toast?.('Chức năng xóa chưa sẵn sàng. Vui lòng tải lại trang.');
    window.deleteRecord('activities', String(id), 'hoạt động');
  };

  // Đảm bảo nút xóa hiện rõ với Bí thư kể cả khi quyền riêng bị cấu hình sai.
  // Không mở rộng quyền cho vai trò khác ngoài quyền đã được cấp.
  const previousActivityRows = window.activityRows;
  if (typeof previousActivityRows === 'function') {
    window.activityRows = function(list){
      const html = previousActivityRows.apply(this, arguments);
      if (!secretary()) return html;
      // Bản activityRows ở cuối mã nguồn đã dựng thao tác theo từng hàng.
      // Nếu nút xóa hiện hữu bị thiếu, chèn nút theo data-activity-id của hàng.
      return html.replace(/(<tr\b[^>]*data-activity-id="([^"]+)"[\s\S]*?<div class="actions">)([\s\S]*?)(<\/div><\/td><\/tr>)/g,
        function(match, start, id, actions, end){
          if (/deleteActivityV1383\(/.test(actions)) return match;
          const encoded = id.replace(/&amp;/g,'&').replace(/&#39;/g,"'").replace(/&quot;/g,'"');
          return start + actions + ' <button type="button" class="actionbtn danger" onclick="deleteActivityV1383(\'' + safeText(encoded) + '\')">Xóa hoạt động</button>' + end;
        });
    };
  }

  // Bí thư được xem mọi thông báo; nút này đánh dấu tất cả thông báo đang hiển thị là đã đọc.
  window.markAllVisibleNotificationsReadV1383 = function(){
    const notices = Array.isArray(db.notifications) ? db.notifications : [];
    const visible = notices.filter(n => typeof v82Visible !== 'function' || v82Visible(n));
    if (!visible.length) return window.toast?.('Không có thông báo để đánh dấu đã đọc.');
    const unread = visible.filter(n => !n.read);
    if (!unread.length) return window.toast?.('Tất cả thông báo đã được đọc.');
    unread.forEach(n => { n.read = true; });
    try { if (typeof window.logAction === 'function') window.logAction('Đọc tất cả thông báo', 'Đã đọc ' + unread.length + ' thông báo'); }
    catch (error) { console.error('Không ghi được nhật ký đọc thông báo', error); }
    const saved = typeof save === 'function' ? save() : false;
    if (saved === false) {
      unread.forEach(n => { n.read = false; });
      return window.toast?.('Không lưu được trạng thái đã đọc. Vui lòng thử lại.');
    }
    if (typeof render === 'function') render();
    window.toast?.('Đã đọc tất cả ' + unread.length + ' thông báo.');
  };

  // Bản dựng hộp thông báo cuối cùng: giữ lọc đối tượng, thứ tự mới nhất, đánh dấu từng tin và chỉnh sửa.
  window.notificationsPage = function(){
    const notices = Array.isArray(db.notifications) ? db.notifications : [];
    const visible = notices.filter(n => !!n && typeof n === 'object' && (typeof v82Visible !== 'function' || v82Visible(n)))
      .slice().sort((a,b) => (Date.parse(b.createdAt || b.date || '') || 0) - (Date.parse(a.createdAt || a.date || '') || 0));
    const canCreate = secretary() || (typeof can === 'function' && can('notifications_edit'));
    const items = visible.map(n => {
      const originalIndex = notices.indexOf(n);
      const id = n.id || originalIndex;
      const safeId = String(id).replace(/\\/g,'\\\\').replace(/'/g,"\\'").replace(/[\r\n]/g,' ');
      const activity = n.activityId ? (db.activities || []).find(a => String(a.id) === String(n.activityId)) : null;
      let out = '<article class="notificationitem" style="'+(n.read?'opacity:.68':'')+'"><div style="display:flex;justify-content:space-between;gap:10px"><b>'+safeText(n.title || 'Thông báo')+'</b>'+(n.read?'<span class="pill">Đã đọc</span>':'<span class="pill green">Mới</span>')+'</div>';
      out += '<p style="white-space:pre-wrap;overflow-wrap:anywhere">'+safeText(n.body || '')+'</p><span class="muted small">'+safeText(n.sender || 'Chi đoàn')+' · '+safeText(n.date || n.createdAt || '')+'</span>';
      if (n.target) out += '<p class="muted small">Đối tượng nhận: '+safeText((typeof window.v1427AudienceLabel === 'function' && window.v1427AudienceLabel(n)) || n.target)+'</p>';
      if (activity && !/Thành phần tham gia:/.test(String(n.body || ''))) out += '<p class="muted small">Thành phần tham gia: '+safeText(activity.requiredMode || 'Toàn thể đoàn viên, thanh niên')+'</p>';
      if (n.activityId) out += '<p><button type="button" class="actionbtn" onclick="showPage(\'activities\');setTimeout(function(){openRegistration(\''+safeText(n.activityId)+'\')},0)">Mở đăng ký hoạt động: '+safeText(activity?.name || 'Hoạt động')+'</button></p>';
      out += '<button type="button" class="actionbtn" onclick="v9MarkNotice(\''+safeId+'\')">'+(n.read?'Đã đọc':'Đánh dấu đã đọc')+'</button>';
      if (canCreate && typeof v84EditNotification === 'function') out += ' <button type="button" class="actionbtn" onclick="v84EditNotification(\''+safeId+'\')">Sửa thông báo</button>';
      return out + '</article>';
    }).join('');
    const actions = (canCreate ? '<button type="button" class="btn primary" onclick="v9OpenNotification()">＋ Nhập thông báo</button>' : '') +
      '<button type="button" class="btn" onclick="markAllVisibleNotificationsReadV1383()">✓ Đọc tất cả thông báo</button>';
    return (typeof head === 'function' ? head('Thông báo','Thông báo dành cho đúng đối tượng nhận; Bí thư xem được toàn bộ thông báo.',actions) : '<h1>Thông báo</h1>'+actions) +
      '<div class="panel"><div class="panelhead"><h2>Hộp thông báo</h2><span class="pill green">'+visible.filter(n => !n.read).length+' chưa đọc</span></div>'+(items || '<div class="empty">Không có thông báo dành cho tài khoản này.</div>')+'</div>';
  };
  window.__BALANG_V1383_PATCH__ = 'activity-delete-and-read-all';
})();
