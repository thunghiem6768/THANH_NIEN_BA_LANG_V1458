
/* V138.1 HOTFIX — sửa lỗi nút Xóa trong Tài khoản & phân quyền.
 * Nguyên nhân gốc: deleteRecord() cũ chỉ thay đổi db trong RAM, không gọi save().
 * Bản vá này thay riêng nhánh xóa tài khoản; không thay đổi luồng xóa các phân hệ khác.
 */
(function(){
  const previousDeleteRecord = window.deleteRecord;
  window.deleteRecord = function(collection, id, label){
    if (collection !== 'accounts') {
      return typeof previousDeleteRecord === 'function'
        ? previousDeleteRecord.apply(this, arguments)
        : undefined;
    }

    if (typeof currentRole === 'undefined' || currentRole !== 'Bí thư') {
      return toast('Chỉ Bí thư được xóa tài khoản.');
    }
    if (id == null || String(id).trim() === '' || String(id) === 'undefined') {
      return toast('Tài khoản chưa có mã ID hợp lệ; không thể xóa an toàn.');
    }

    const accounts = Array.isArray(db.accounts) ? db.accounts : [];
    const targetIndex = accounts.findIndex(a => String(a.id) === String(id));
    if (targetIndex < 0) return toast('Không tìm thấy tài khoản cần xóa. Vui lòng tải lại danh sách.');
    const target = accounts[targetIndex];

    // Không cho xóa chính tài khoản đang đăng nhập/đang được chọn trong bản demo.
    if (typeof activeDemoName !== 'undefined' && activeDemoName &&
        String(target.name || target.username || '') === String(activeDemoName) &&
        String(target.role || '') === String(currentRole)) {
      return toast('Không thể xóa tài khoản đang được sử dụng. Hãy chuyển sang tài khoản Bí thư khác trước.');
    }

    // Không để hệ thống mất tài khoản Bí thư đang hoạt động cuối cùng.
    const activeSecretaries = accounts.filter(a => a.role === 'Bí thư' && a.status !== 'Đã khóa');
    if (target.role === 'Bí thư' && target.status !== 'Đã khóa' && activeSecretaries.length <= 1) {
      return toast('Không thể xóa tài khoản Bí thư đang hoạt động cuối cùng.');
    }

    // Không xóa tài khoản đang chịu trách nhiệm một phiếu chưa hoàn tất.
    const pendingEvaluations = Array.isArray(db.selfEvaluations) ? db.selfEvaluations : [];
    const assignedOpen = pendingEvaluations.some(e =>
      String(e.assignedCommitteeId || '') === String(id) &&
      !['Đã hoàn thành', 'Hoàn thành'].includes(String(e.workflowStatus || e.status || '')) &&
      !e.finalDecision
    );
    if (assignedOpen) {
      return toast('Tài khoản này đang phụ trách phiếu đánh giá chưa hoàn tất. Hãy phân công lại phiếu trước khi xóa tài khoản.');
    }

    const displayName = String(target.name || target.username || id);
    if (!confirm('Bạn có chắc chắn muốn xóa tài khoản "' + displayName + '"?\n\nQuyền riêng của tài khoản sẽ bị xóa. Lịch sử thao tác và lịch sử đánh giá đã phát sinh vẫn được giữ.')) return;

    // Xóa tài khoản và quyền riêng trong cùng một lần ghi dữ liệu.
    db.accounts.splice(targetIndex, 1);
    if (db.userGrants && Object.prototype.hasOwnProperty.call(db.userGrants, String(id))) {
      delete db.userGrants[String(id)];
    }
    db.audit = Array.isArray(db.audit) ? db.audit : [];
    db.audit.push({
      time: new Date().toISOString(),
      actor: (typeof activeDemoName !== 'undefined' && activeDemoName) || currentRole,
      action: 'Xóa tài khoản',
      target: displayName + ' · ' + String(id)
    });

    // Chỉ thông báo thành công sau khi localStorage xác nhận lưu thành công.
    const saved = typeof save === 'function' ? save() : false;
    if (!saved) {
      if (typeof render === 'function') render();
      return toast('Không lưu được thao tác xóa. Dữ liệu chưa được xác nhận đã xóa; vui lòng kiểm tra bộ nhớ và thử lại.');
    }

    if (typeof render === 'function') render();
    toast('Đã xóa tài khoản và quyền riêng thành công.');
  };
})();

