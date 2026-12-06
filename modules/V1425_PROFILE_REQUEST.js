/* V1425 – Đề nghị cập nhật hồ sơ cá nhân (làm lại).
   Trước đây: biểu mẫu chỉ có 7 trường (không có giới tính, ngày sinh, họ tên bố/mẹ…), chỉ tài khoản "Đoàn viên" gửi được,
   và yêu cầu chỉ nằm im trong danh sách mà BCH không được báo.
   Nay: (1) biểu mẫu đủ mọi mục của hồ sơ theo lưới 3 cột (trừ mã hồ sơ và tài khoản liên kết do BCH quản lý);
        (2) mọi vai trò có hồ sơ riêng (Đoàn viên, Thanh niên, Phó Bí thư, Ủy viên BCH) đều gửi được – Bí thư tự sửa trực tiếp;
        (3) gửi xong BCH nhận thông báo (target "BCH") và Bí thư xử lý ở mục "Yêu cầu & xin phép";
        (4) khi BCH duyệt/từ chối, người gửi nhận thông báo kết quả (xem V1413 respondRequestV53).
   Lưu ý: bản xem trước lưu dữ liệu trong trình duyệt của TỪNG thiết bị; yêu cầu gửi trên điện thoại này không tự sang điện thoại khác
   cho đến khi có máy chủ dùng chung. */
(function () {
  'use strict';
  var F = window.v1425MemberFields, control = window.v1425Control;
  if (!Array.isArray(F) || typeof control !== 'function') return;   /* cần mô-đun hồ sơ V1423 nạp trước */
  var FIELDS_ALL = F.filter(function (fd) { return fd.k !== 'id' && fd.k !== 'accountId'; });
  function fieldsNow() { return FIELDS_ALL.filter(function (fd) { return fd.k !== 'cccd' || (window.v1426CccdOn && window.v1426CccdOn()); }); }
  window.v1425ProfileKeys = FIELDS_ALL.map(function (fd) { return fd.k; });
  var LABELS = { school: 'Trường học' }; FIELDS_ALL.forEach(function (fd) { LABELS[fd.k] = fd.l.replace(/ \(không bắt buộc\)/, ''); });
  window.v1425Label = function (k) { return LABELS[k] || ''; };

  function E(s) { s = s == null ? '' : String(s); return typeof esc === 'function' ? esc(s) : s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(v) { return v == null ? '' : String(v).trim(); }
  function say(m) { if (typeof toast === 'function') toast(m); else alert(m); }
  function me() { try { return typeof window.demoMember === 'function' ? window.demoMember() : null; } catch (e) { return null; } }
  function canRequest() { return String(currentRole) !== 'Bí thư' && !!me(); }
  window.v1425CanRequest = canRequest;

  window.v1425ValidateChanges = function (m, changes) {
    var o = {}; Object.keys(changes || {}).forEach(function (k) { o[k] = changes[k]; });
    var err = typeof window.v1425Validate === 'function' ? window.v1425Validate(o, m && m.id) : '';
    if (!err) Object.keys(o).forEach(function (k) { changes[k] = o[k]; });
    return err;
  };

  function current(m, fd) { var v = T(m[fd.k]); if (!v && fd.k === 'education') v = T(m.school); if (!v && fd.k === 'occupation') v = T(m.job || m.workplace); return v || (fd.def || ''); }

  window.v1418OpenProfileRequest = window.v1413OpenProfileRequest = function () {
    if (String(currentRole) === 'Bí thư') return say('Bí thư chỉnh sửa trực tiếp trong mục Đoàn viên.');
    var m = me();
    if (!m) return say('Hãy chọn hồ sơ của bạn ở thanh trên (hoặc nhờ Bí thư liên kết tài khoản với hồ sơ) trước khi gửi đề nghị.');
    var pending = (db.requests || []).some(function (r) { return String(r.memberId) === String(m.id) && r.type === 'Cập nhật hồ sơ' && ['Chờ duyệt', 'Chờ tiếp nhận'].indexOf(r.status || 'Chờ duyệt') >= 0; });
    if (pending) return say('Bạn đang có một đề nghị cập nhật hồ sơ chờ BCH xử lý. Hãy chờ kết quả trước khi gửi đề nghị mới.');
    var avatar = m.photo || m.avatar || '';
    var head = '<div class="field full"><div class="v1419-profile-head"><div class="v1419-avatar-box">' + (avatar ? '<img src="' + E(avatar) + '" alt="Ảnh đại diện hiện tại">' : '<span>' + E(T(m.name || 'Đ').slice(0, 1)) + '</span>') + '</div><div><b>' + E(m.name) + '</b><p class="muted small">Mã hồ sơ: ' + E(m.id) + '. Sửa mục nào thì chỉ mục đó được gửi; BCH kiểm tra rồi mới cập nhật hồ sơ chính thức.</p><label class="btn" for="v1418AvatarFile">＋ Thêm / đổi ảnh</label><input id="v1418AvatarFile" name="avatarFile" type="file" accept="image/*,.heic,.heif,.avif" hidden></div></div></div>';
    var grid = fieldsNow().map(function (fd) { return control(fd, current(m, fd), false); }).join('');
    var tail = '<div class="field full"><label>Lý do thay đổi * <small class="muted">(bắt buộc khi sửa thông tin)</small></label><textarea name="reason" rows="3" placeholder="Ví dụ: nhập sai giới tính khi tạo hồ sơ; đổi số điện thoại mới…"></textarea></div>' +
      '<div class="field full"><div class="notice">Thông tin chính thức không thay đổi ngay khi gửi. Bí thư sẽ nhận thông báo, sau đó phân công xử lý trong mục “Yêu cầu & xin phép”.</div></div>';
    modal('Đề nghị cập nhật hồ sơ: ' + (m.name || ''), head + grid + tail, async function (f) {
      try {
        var changes = {};
        fieldsNow().forEach(function (fd) { var proposed = T(f.get(fd.k)); if (proposed !== current(m, fd)) changes[fd.k] = proposed; });
        var err = window.v1425ValidateChanges(m, changes); if (err) return say(err);
        var file = f.get('avatarFile'), photo = '';
        if (file && file.size) {
          if (file.size > 12 * 1024 * 1024) return say('Ảnh gốc vượt quá 12 MB.');
          if (!window.v1413CompressProfileImage) return say('Bộ xử lý ảnh chưa được nạp. Hãy tải lại trang rồi thử lại.');
          photo = await window.v1413CompressProfileImage(file);
        }
        var reason = T(f.get('reason'));
        if (!Object.keys(changes).length && !photo) return say('Bạn chưa thay đổi thông tin hoặc ảnh đại diện.');
        if (Object.keys(changes).length && !reason) return say('Vui lòng nêu lý do để BCH có căn cứ xác nhận thay đổi.');
        var now = new Date().toISOString(), labels = Object.keys(changes).map(function (k) { return LABELS[k] || k; }).concat(photo ? ['Ảnh đại diện'] : []);
        var rec = { id: 'REQ-PROFILE-' + Date.now(), type: 'Cập nhật hồ sơ', memberId: String(m.id), memberName: m.name, changes: changes, photoData: photo, reason: reason, status: 'Chờ duyệt', createdAt: now, previewOnly: true };
        var note = { id: 'TB' + Date.now().toString(36).toUpperCase(), title: 'Đề nghị cập nhật hồ sơ: ' + m.name, body: m.name + ' đề nghị cập nhật: ' + labels.join(', ') + '. Lý do: ' + reason + '. Mở mục “Yêu cầu & xin phép” để xử lý.', target: 'Bí thư', audience: 'Bí thư', date: now.slice(0, 10), createdAt: now, sender: m.name, read: false, systemGenerated: true, eventType: 'profile-request', requestId: rec.id };
        var audit = { id: 'AUD-' + Date.now(), time: now, actor: m.name, action: 'Gửi yêu cầu cập nhật hồ sơ', target: m.name + ' · ' + rec.id };
        ['requests', 'notifications', 'audit'].forEach(function (k) { if (!Array.isArray(db[k])) db[k] = []; });
        var serverMode = !!window.BALANG_API_URL;   /* chế độ máy chủ: máy chủ tự tạo thông báo cho BCH (đoàn viên không được ghi thông báo) */
        db.requests.push(rec); if (!serverMode) db.notifications.push(note); db.audit.push(audit);
        if (typeof save === 'function' && save() === false) {
          db.requests = db.requests.filter(function (x) { return x !== rec; }); db.notifications = db.notifications.filter(function (x) { return x !== note; }); db.audit = db.audit.filter(function (x) { return x !== audit; });
          return say('Không lưu được yêu cầu vào bộ nhớ trình duyệt. Hồ sơ chính thức không bị thay đổi. Hãy xuất bản sao JSON, kiểm tra dung lượng rồi thử lại.');
        }
        closeModal(); render(); say('Đã gửi đề nghị. Bí thư đã nhận yêu cầu và sẽ phân công xử lý.');
      } catch (e) { say('Không gửi được yêu cầu: ' + (e && e.message ? e.message : 'Lỗi xử lý ảnh hoặc lưu dữ liệu.')); }
    }, 'Gửi đề nghị');
    var grid3 = document.querySelector('#modalForm .formgrid'); if (grid3) grid3.classList.add('v1423-profile-form');
    var fi = document.getElementById('v1418AvatarFile');
    if (fi) fi.addEventListener('change', function () {
      var file = fi.files && fi.files[0], box = document.querySelector('.v1419-avatar-box'); if (!file || !box) return;
      if (file.size > 12 * 1024 * 1024) { fi.value = ''; return say('Ảnh gốc vượt quá 12 MB.'); }
      if (!/^image\//i.test(file.type || '') && !/\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i.test(file.name || '')) { fi.value = ''; return say('Tệp đã chọn không được nhận diện là ảnh.'); }
      if (!window.v1413CompressProfileImage) { fi.value = ''; return say('Bộ chuyển đổi ảnh chưa sẵn sàng. Hãy tải lại website.'); }
      box.textContent = 'Đang nén ảnh…';
      window.v1413CompressProfileImage(file).then(function (c) { box.innerHTML = '<img src="' + E(c) + '" alt="Ảnh xem trước">'; }).catch(function (e) { fi.value = ''; box.textContent = '!'; say(e && e.message ? e.message : 'Không đọc được ảnh này.'); });
    });
  };
  try { v1413OpenProfileRequest = window.v1413OpenProfileRequest; } catch (e) {}
})();
