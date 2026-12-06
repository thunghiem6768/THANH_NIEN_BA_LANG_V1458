
/* V138.3.1 HOTFIX — sửa lỗi nút Xóa hoạt động không xuất hiện và bị chặn quyền. */
(function(){
  'use strict';
  const isSecretaryNow = function(){
    try { return (typeof isSecretary === 'function' && isSecretary()) || String(window.currentRole || currentRole || '') === 'Bí thư'; }
    catch (_) { return String(window.currentRole || '') === 'Bí thư'; }
  };
  const escAttr = function(value){
    return String(value == null ? '' : value).replace(/[&<>"']/g, function(ch){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]); });
  };

  // Không dựa vào data-activity-id vì renderer hiện hành không tạo thuộc tính này.
  // Lấy ID trực tiếp từ nút Phản hồi/Xem trong từng hàng do activityRows dựng ra.
  const baseActivityRows = window.activityRows;
  if (typeof baseActivityRows === 'function') {
    window.activityRows = function(list){
      const html = baseActivityRows.apply(this, arguments);
      const canDelete = isSecretaryNow() || (typeof can === 'function' && can('activities_delete'));
      if (!canDelete || typeof html !== 'string') return html;
      return html.replace(/<tr\b([^>]*)>([\s\S]*?)<\/tr>/g, function(row, attrs, body){
        if (/deleteActivityV1383\(/.test(body)) return row;
        const actionsMatch = body.match(/<div class="actions">([\s\S]*?)<\/div>/);
        if (!actionsMatch) return row;
        const idMatch = actionsMatch[1].match(/onclick="(?:openRegistration|viewActivityInfo|openActivity)\('([^']+)'\)"/);
        if (!idMatch) return row;
        const id = idMatch[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
        const button = '<button type="button" class="actionbtn danger" onclick="deleteActivityV1383(\'' + escAttr(id) + '\')">Xóa hoạt động</button>';
        const updatedBody = body.replace('<div class="actions">', '<div class="actions">' + button);
        const attrText = /\bdata-activity-id=/.test(attrs) ? attrs : attrs + ' data-activity-id="' + escAttr(id) + '"';
        return '<tr' + attrText + '>' + updatedBody + '</tr>';
      });
    };
  }

  // Xóa hoạt động trực tiếp, không gọi deleteRecord() cũ vì nhánh đó kiểm tra activities_delete
  // và có thể từ chối chính Bí thư. Có rollback nếu save() thất bại.
  window.deleteActivityV1383 = function(id){
    const allowed = isSecretaryNow() || (typeof can === 'function' && can('activities_delete'));
    if (!allowed) return window.toast ? window.toast('Bạn chưa được cấp quyền xóa hoạt động.') : undefined;
    const activities = Array.isArray(db.activities) ? db.activities : [];
    const index = activities.findIndex(function(item){ return String(item && item.id) === String(id); });
    if (index < 0) return window.toast ? window.toast('Không tìm thấy hoạt động cần xóa. Vui lòng tải lại danh sách.') : undefined;
    const activity = activities[index];
    const title = String(activity.name || 'Hoạt động');
    const relatedAttendance = Array.isArray(db.attendance) ? db.attendance.filter(function(record){ return String(record.activityId) === String(id); }).length : 0;
    const warning = relatedAttendance ? '\n\nLưu ý: hoạt động có ' + relatedAttendance + ' bản ghi điểm danh. Các bản ghi lịch sử sẽ được giữ nguyên, không bị xóa.' : '';
    if (!window.confirm('Bạn có chắc chắn muốn xóa hoạt động “' + title + '”?\n\nHoạt động sẽ bị xóa khỏi danh sách. Nhật ký thao tác vẫn được lưu.' + warning)) return false;

    const beforeActivities = activities.slice();
    const beforeAudit = Array.isArray(db.audit) ? db.audit.slice() : [];
    db.activities = activities.filter(function(item){ return String(item && item.id) !== String(id); });
    db.audit = beforeAudit.slice();
    db.audit.push({
      time: new Date().toISOString(),
      actor: (typeof activeDemoName !== 'undefined' && activeDemoName) || currentRole || 'Bí thư',
      role: currentRole || 'Bí thư',
      action: 'Xóa hoạt động',
      target: title + ' · ID: ' + String(id)
    });
    try {
      const saved = typeof window.save === 'function' ? window.save() : (typeof save === 'function' ? save() : false);
      if (saved !== true) throw new Error('save() không xác nhận lưu thành công');
    } catch (error) {
      db.activities = beforeActivities;
      db.audit = beforeAudit;
      console.error('V138.3.1 không lưu được thao tác xóa hoạt động', error);
      if (window.toast) window.toast('Không lưu được thao tác xóa. Hoạt động đã được khôi phục; vui lòng thử lại.');
      return false;
    }
    if (typeof window.render === 'function') window.render();
    if (window.toast) window.toast('Đã xóa hoạt động “' + title + '”.');
    return true;
  };
  window.__BALANG_V1383_1_ACTIVITY_DELETE__ = true;
})();
