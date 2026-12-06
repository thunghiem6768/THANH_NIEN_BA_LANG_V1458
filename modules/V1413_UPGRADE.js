
/* V1413 – Hợp nhất tinh hoa Phú Mỹ + Sổ Đoàn Số vào nền V140.11.
 * Tôn trọng dữ liệu gốc: không reset DB, không thay thế các module hiện có.
 */
(function () {
  'use strict';
  if (window.__BALANG_V1413__) return;
  window.__BALANG_V1413__ = true;

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var arr = function (k) { if (!Array.isArray(db[k])) db[k] = []; return db[k]; };
  var safe = function (v) { return typeof esc === 'function' ? esc(String(v == null ? '' : v)) : String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); };
  var id = function (prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var nowIso = function () { return new Date().toISOString(); };
  // Dùng ngày lịch Việt Nam (UTC+7), tránh lệch ngày khi máy chủ/trình duyệt chạy UTC.
  var todayLocal = function () { return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10); };
  var canBch = function () { return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH'].indexOf(currentRole) >= 0; };
  var isSecretary = function () { return currentRole === 'Bí thư'; };
  var notify = function (s) { if (typeof toast === 'function') toast(s); else alert(s); };
  var log = function (a, t) { try { if (typeof logAction === 'function') logAction(a, t); else if (typeof save === 'function') save(); } catch (e) {} };
  var fmtDate = function (v) { if (!v) return '—'; try { return typeof fmt === 'function' ? fmt(String(v).slice(0, 10)) : String(v).slice(0, 10); } catch (e) { return String(v); } };
  var memberNow = function () {
    try {
      var state = window.v1408 && window.v1408.state ? window.v1408.state() : null;
      if (state && state.loggedIn && state.me) {
        var mid = String(state.me.memberId || '');
        // In server mode never infer a member from a stale demo picker.
        return mid ? (arr('members').find(function (x) { return String(x.id) === mid; }) || null) : null;
      }
    } catch (e) {}
    if (typeof demoMember === 'function') { var demo = demoMember(); if (demo) return demo; }
    if (activeDemoName) return arr('members').find(function (x) { return x.name === activeDemoName; }) || null;
    return null;
  };
  var isMemberRole = function () { return currentRole === 'Đoàn viên' || (currentRole !== 'Bí thư' && !!memberNow()); };   /* V1425: Phó Bí thư/Ủy viên BCH có hồ sơ riêng cũng được gửi đề nghị */
  var priorGrantMode = window.delegatedGrantMode;
  function v1413GrantMode(permission) {
    try {
      var st = window.v1408 && window.v1408.state ? window.v1408.state() : null;
      if (st && st.loggedIn && st.me) {
        var grants = db.userGrants || {}, own = grants[String(st.me.id)] || {}, role = grants['role:' + String(st.me.role || currentRole)] || {};
        var value = Object.prototype.hasOwnProperty.call(own, permission) ? own[permission] : role[permission];
        if (value === true || value === 'edit') return 'edit';
        if (value === 'view' || value === 'comment') return value;
        if (value === false || value === 'none') return 'none';
      }
    } catch (e) {}
    return typeof priorGrantMode === 'function' ? priorGrantMode(permission) : 'none';
  }
  window.delegatedGrantMode = v1413GrantMode;
  var priorCan = window.can || can;
  window.can = function (permission) {
    if (currentRole === 'Bí thư') return true;
    var mode = v1413GrantMode(permission);
    if (mode !== 'none') return /_(edit|delete|approve)$/.test(permission) ? mode === 'edit' : true;
    if (/_(edit|delete|approve)$/.test(permission)) return false;
    return typeof priorCan === 'function' ? priorCan(permission) : false;
  };
  try { can = window.can; } catch (e) {}
  var requestMine = function () { var m = memberNow(); return m ? arr('requests').filter(function (r) { return String(r.memberId || r.requesterId || '') === String(m.id); }).sort(function (a, b) { return String(b.createdAt || b.date || '').localeCompare(String(a.createdAt || a.date || '')); }) : []; };

  /* ---------- Menu và quyền trang ---------- */
  var roles = ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Đoàn viên'];
  if (typeof rolePagePermissions !== 'undefined' && rolePagePermissions) {
    roles.forEach(function (r) {
      rolePagePermissions[r] = Array.from(new Set((rolePagePermissions[r] || []).concat(['mydesk', 'map'])));
    });
  }
  function ensureNav() {
    var nav = $('#nav'); if (!nav) return;
    if (!$('#v1413-mydesk-nav')) {
      var b = document.createElement('button'); b.id = 'v1413-mydesk-nav'; b.type = 'button'; b.dataset.page = 'mydesk'; b.innerHTML = '<span class="ico">▣</span><span class="navtext">Hồ sơ & lịch sử tham gia</span>'; b.setAttribute('onclick', "showPage('mydesk')");
      nav.appendChild(b);
    }
    if (!$('#v1413-map-nav')) {
      var b2 = document.createElement('button'); b2.id = 'v1413-map-nav'; b2.type = 'button'; b2.dataset.page = 'map'; b2.innerHTML = '<span class="ico">⌖</span><span class="navtext">Bản đồ số thanh niên</span>'; b2.setAttribute('onclick', "showPage('map')");
      nav.appendChild(b2);
    }
    if (!$('#v1413-nav-label')) {
      var label = document.createElement('div'); label.id = 'v1413-nav-label'; label.className = 'navlabel navlabel-extra'; label.textContent = 'Tiện ích & điều hành';
      nav.insertBefore(label, $('#v1413-mydesk-nav'));
    }
    var permitted = (typeof rolePagePermissions !== 'undefined' && rolePagePermissions[currentRole]) || [];
    var authOk = roles.indexOf(currentRole) >= 0;
    var a = $('#v1413-mydesk-nav'), b = $('#v1413-map-nav'), l = $('#v1413-nav-label');
    if (a) a.style.display = authOk && permitted.indexOf('mydesk') >= 0 ? '' : 'none';
    if (b) b.style.display = authOk && permitted.indexOf('map') >= 0 ? '' : 'none';
    if (l) l.style.display = authOk ? '' : 'none';
  }

  /* ---------- Hồ sơ & lịch sử tham gia: hồ sơ, yêu cầu, lịch, thành tích, QR ---------- */
  function statusPill(s) { return typeof pill === 'function' ? pill(s || 'Chưa xác định') : '<span class="pill">' + safe(s || 'Chưa xác định') + '</span>'; }
  function personalCalendar(m) {
    var tasks = arr('tasks').filter(function (t) {
      return String(t.assigneeId || t.memberId || '') === String(m.id) || String(t.assignee || '') === String(m.name);
    });
    var events = arr('activities').filter(function (a) {
      if (a.status === 'Đã hoàn thành' || a.status === 'Hoàn thành') return false;
      // Tôn trọng nhóm được mời/được yêu cầu tham gia trong dữ liệu hoạt động.
      var target = String(a.notifyTarget || 'ALL'), ids = target === 'PICK' ? (a.notifyIds || []) : (target === 'REQ' ? (a.requiredMembers || []) : []);
      if (target === 'PICK' || target === 'REQ') return ids.map(String).indexOf(String(m.id)) >= 0;
      return true;
    }).map(function (a) {
      return { date: a.date || '', time: a.time || '', title: a.name || 'Hoạt động', type: 'Hoạt động', status: a.status || '', detail: a.place || '', id: a.id };
    });
    tasks.forEach(function (t) { events.push({ date: t.due || (t.dueAt || '').slice(0, 10), time: t.dueTime || (t.dueAt || '').slice(11, 16), title: t.name || 'Nhiệm vụ', type: 'Nhiệm vụ', status: t.status || '', detail: 'Người giao: ' + (t.assigner || t.assignedBy || 'BCH'), id: t.id }); });
    var today = todayLocal();
    events = events.filter(function (x) { return x.date && x.date >= today; }).sort(function (a, b) { return (a.date + ' ' + a.time).localeCompare(b.date + ' ' + b.time); }).slice(0, 16);
    return '<section class="panel"><div class="panelhead"><h2>Lịch cá nhân</h2><span class="muted small">Hoạt động và hạn nhiệm vụ được tổng hợp từ dữ liệu hiện có</span></div>' + (events.length ? '<div class="v1413-agenda">' + events.map(function (e) { return '<div class="v1413-agenda-row"><div class="v1413-agenda-date"><b>' + safe(e.date.slice(8, 10)) + '</b><small>' + safe(e.date.slice(5, 7) + '/' + e.date.slice(0, 4)) + '</small></div><div class="v1413-agenda-main"><b>' + safe(e.title) + '</b><small>' + safe(e.type) + ' · ' + safe(e.time || 'Chưa có giờ') + ' · ' + safe(e.detail) + '</small></div>' + statusPill(e.status) + '</div>'; }).join('') + '</div>' : '<div class="empty">Chưa có lịch sắp tới hoặc nhiệm vụ được giao.</div>') + '</section>';
  }
  function myAchievements(m) {
    var aw = arr('awards').filter(function (x) { return String(x.memberId || '') === String(m.id) || String(x.member || x.memberName || x.name || '') === String(m.name); });
    var cert = arr('certificates').filter(function (x) { return String(x.memberId || '') === String(m.id) || String(x.memberName || '') === String(m.name); });
    var h = arr('honours').filter(function (x) { return String(x.memberId || '') === String(m.id) || String(x.memberName || x.name || '') === String(m.name); });
    var all = aw.map(function (x) { return { title: x.title || x.achievement || 'Khen thưởng', year: x.year || x.date || '', kind: 'Khen thưởng', state: x.status || '' }; })
      .concat(cert.map(function (x) { return { title: x.title || 'Giấy chứng nhận', year: x.year || x.date || '', kind: 'Giấy chứng nhận', state: x.revoked ? 'Đã thu hồi' : 'Đã cấp' }; }))
      .concat(h.map(function (x) { return { title: x.title || x.achievement || 'Vinh danh', year: x.year || x.date || '', kind: 'Vinh danh', state: x.status || '' }; }));
    return '<section class="panel"><div class="panelhead"><h2>Thành tích cá nhân</h2><span class="muted small">Dữ liệu lấy từ Khen thưởng, Giấy chứng nhận và Bảng Vinh danh</span></div>' + (all.length ? '<div class="v1413-ach-grid">' + all.map(function (x) { return '<article class="v1413-ach"><span>🏅 ' + safe(x.kind) + '</span><b>' + safe(x.title) + '</b><small>' + safe(String(x.year)) + ' · ' + safe(x.state) + '</small></article>'; }).join('') + '</div>' : '<div class="empty">Chưa có thành tích được ghi nhận cho hồ sơ này.</div>') + '</section>';
  }
  function myQrPanel(m) {
    var avatar = m.photo || m.avatar;
    return '<section class="panel"><div class="panelhead"><h2>Thẻ đoàn viên điện tử</h2><button class="btn" type="button" onclick="v1413ShowMyQR()">Tạo / làm mới QR</button></div><div class="v1413-member-card"><div class="v1413-member-avatar">' + (avatar ? '<img src="' + safe(avatar) + '" alt="Ảnh đoàn viên">' : safe((m.name || 'Đ').trim().split(/\s+/).pop().charAt(0).toUpperCase())) + '</div><div><b>' + safe(m.name) + '</b><small>' + safe(m.id) + ' · ' + safe(m.group || 'Chưa cập nhật đội dân cư') + '</small><small>QR định danh có chữ ký máy chủ; không chứa số điện thoại, ngày sinh hoặc CCCD. Mỗi mã có hiệu lực 5 phút.</small></div><div id="v1413MyQr" class="v1413-qr-placeholder">Bấm “Tạo / làm mới QR”</div></div></section>';
  }
  function mydeskPage() {
    var m = memberNow();
    if (!m) return head('Hồ sơ & lịch sử tham gia', 'Không xác định được hồ sơ đoàn viên đang gắn với tài khoản.', '') + '<div class="notice">Tài khoản cần được gắn với mã đoàn viên trong mục Tài khoản & phân quyền. Không chọn hồ sơ thay cho tài khoản đang đăng nhập.</div>';
    var pending = requestMine().filter(function (r) { return ['Chờ duyệt', 'Chờ tiếp nhận', 'Chờ bổ sung'].indexOf(r.status || 'Chờ duyệt') >= 0; }).length;
    var at = arr('attendance').filter(function (x) { return String(x.memberId) === String(m.id); });
    var present = at.filter(function (x) { return String(x.status || '').indexOf('Có mặt') === 0; }).length;
    var mineReq = requestMine().slice(0, 6);
    var editable = isMemberRole();
    var requestRows = mineReq.map(function (r) { return '<tr><td>' + safe(r.type || 'Yêu cầu') + '</td><td>' + safe(r.activityName || r.date || r.createdAt || '—') + '</td><td>' + statusPill(r.status || 'Chờ duyệt') + '</td><td>' + safe(r.reviewNote || 'Chưa có phản hồi') + '</td></tr>'; }).join('');
    var actions = '<div class="v1413-quick-actions">' + (editable ? '<button class="btn primary" onclick="v1413OpenProfileRequest()">✎ Đề nghị cập nhật hồ sơ</button><button class="btn" onclick="v1413OpenAttendanceRequest()">↗ Giải trình điểm danh</button>' : '<button class="btn" onclick="showPage(\'requests\')">Mở hộp yêu cầu</button>') + '<button class="btn" onclick="showPage(\'feedback\')">✉ Góp ý – kiến nghị</button><button class="btn" onclick="scanActivityQR()">⌗ Quét QR bằng camera</button><button class="btn" onclick="v1413LogoutOthers()">↪ Đăng xuất thiết bị khác</button></div>';
    return head('Hồ sơ & lịch sử tham gia', 'Không gian riêng để theo dõi hồ sơ, lịch, thành tích và các yêu cầu của bạn.', '') +
      '<div class="cards">' + stat('Hồ sơ', esc(m.name), '♙', esc(m.id)) + stat('Lượt điểm danh', at.length, '✓', present + ' lượt có mặt') + stat('Yêu cầu đang chờ', pending, '◷', 'Theo dõi phản hồi của BCH') + stat('Thành tích', arr('awards').filter(function (x) { return String(x.memberId || '') === String(m.id) || String(x.member || '') === String(m.name); }).length + arr('certificates').filter(function (x) { return String(x.memberId || '') === String(m.id); }).length, '🏅', 'Khen thưởng / chứng nhận') + '</div>' +
      (typeof window.v1421ProfileSheet === 'function' ? '<section class="v1420-profile-card v1424-mydesk-profile">' + window.v1421ProfileSheet(m, 'Hồ sơ: ' + (m.name || 'Đoàn viên')) + '</section>' : '') +
      '<section class="panel"><div class="panelhead"><h2>Thao tác nhanh</h2><span class="muted small">Các yêu cầu mới sẽ chờ BCH xem xét</span></div>' + actions + '</section>' +
      personalCalendar(m) + myAchievements(m) +
      '<section class="panel"><div class="panelhead"><h2>Yêu cầu của tôi</h2><button class="btn" onclick="showPage(\'requests\')">Mở tất cả →</button></div><div class="tablewrap"><table><thead><tr><th>Loại yêu cầu</th><th>Nội dung / thời gian</th><th>Trạng thái</th><th>Phản hồi BCH</th></tr></thead><tbody>' + (requestRows || '<tr><td colspan="4" class="empty">Bạn chưa gửi yêu cầu nào.</td></tr>') + '</tbody></table></div></section>';
  }

  function fileToSmallDataUrl(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return resolve('');
      if (file.size > 12 * 1024 * 1024) return reject(new Error('Ảnh gốc vượt quá 12 MB. Vui lòng chọn ảnh nhỏ hơn.'));
      var name = String(file.name || '').toLowerCase();
      var looksImage = /^image\//i.test(file.type || '') || /\.(jpe?g|png|webp|heic|heif|avif|gif|bmp)$/i.test(name);
      if (!looksImage) return reject(new Error('Tệp đã chọn không phải ảnh. Hãy chọn JPG, PNG, WEBP hoặc định dạng ảnh mà Chrome có thể đọc.'));
      function toJpeg(source, width, height) {
        try {
          if (!width || !height) return reject(new Error('Ảnh không có kích thước hợp lệ.'));
          var maxBytes = 150 * 1024;
          var maxSide = 640;
          var scale = Math.min(1, maxSide / Math.max(width, height));
          var canvas = document.createElement('canvas');
          var ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('Trình duyệt không hỗ trợ chuyển đổi ảnh.'));
          var data = '';
          for (var attempt = 0; attempt < 5; attempt++) {
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
            var quality = [0.76,0.68,0.60,0.52,0.45][attempt];
            data = canvas.toDataURL('image/jpeg', quality);
            if (!data || data === 'data:,') return reject(new Error('Không chuyển đổi được ảnh.'));
            var estimatedBytes = Math.ceil((data.length - data.indexOf(',') - 1) * 3 / 4);
            if (estimatedBytes <= maxBytes) break;
            scale *= 0.82;
          }
          var finalBytes = Math.ceil((data.length - data.indexOf(',') - 1) * 3 / 4);
          if (finalBytes > maxBytes) return reject(new Error('Ảnh sau khi nén vẫn vượt giới hạn. Hãy chọn ảnh nhỏ hơn hoặc cắt ảnh trước khi gửi.'));
          resolve(data);
        } catch (e) { reject(new Error('Không thể xử lý ảnh: ' + (e.message || e))); }
      }
      function fallbackImageDecode() {
        var reader = new FileReader();
        reader.onerror = function () { reject(new Error('Không đọc được ảnh đã chọn.')); };
        reader.onload = function () {
          var img = new Image();
          img.onerror = function () { reject(new Error('Chrome không giải mã được định dạng ảnh này. Hãy mở ảnh trong thư viện, lưu/chia sẻ thành JPG hoặc PNG rồi thử lại.')); };
          img.onload = function () { toJpeg(img, img.naturalWidth || img.width, img.naturalHeight || img.height); };
          img.src = reader.result;
        };
        reader.readAsDataURL(file);
      }
      if (typeof createImageBitmap === 'function') {
        createImageBitmap(file).then(function (bitmap) {
          try { toJpeg(bitmap, bitmap.width, bitmap.height); }
          finally { if (bitmap && bitmap.close) bitmap.close(); }
        }).catch(fallbackImageDecode);
      } else fallbackImageDecode();
    });
  }
  window.v1413CompressProfileImage = fileToSmallDataUrl;
  window.v1413OpenProfileRequest = function () {
    if (!isMemberRole()) return notify('Chức năng tự đề nghị cập nhật dành cho tài khoản Đoàn viên.');
    var m = memberNow(); if (!m) return notify('Tài khoản chưa gắn với hồ sơ đoàn viên.');
    var box = function (label, name, val, type) { return '<div class="field"><label>' + safe(label) + '</label><input name="' + name + '" type="' + (type || 'text') + '" value="' + safe(val || '') + '"></div>'; };
    var body = '<div class="v1413-profile-request-head"><div class="v1413-avatar-upload"><div class="v1413-avatar-preview" id="v1413AvatarPreview">' + (m.photo || m.avatar ? '<img src="' + safe(m.photo || m.avatar) + '" alt="Ảnh hiện tại">' : safe((m.name || 'Đ').split(/\s+/).pop().charAt(0))) + '</div><label class="btn" for="v1413AvatarFile">＋ Thêm / đổi ảnh</label><input id="v1413AvatarFile" name="avatarFile" type="file" accept="image/*,.heic,.heif,.avif" style="display:none" onchange="v1413PreviewAvatar(this)"></div><div><h3>' + safe(m.name) + '</h3><p class="muted small">Mã đoàn viên: ' + safe(m.id) + ' · Họ tên và mã hồ sơ không thể tự sửa.</p><span class="pill blue">Đề nghị thay đổi – chờ BCH xác nhận</span></div></div>' +
      '<div class="formgrid">' + box('Số điện thoại', 'phone', m.phone, 'tel') + box('Email', 'email', m.email, 'email') + box('Địa chỉ', 'address', m.address) + box('Đội dân cư', 'group', m.group) + box('Trường học / nơi học tập', 'school', m.school || m.education) + box('Nghề nghiệp / nơi làm việc', 'occupation', m.occupation || m.job || m.workplace) + box('Facebook', 'facebook', m.facebook, 'url') + '<div class="field full"><label>Thông tin bổ sung / lý do thay đổi</label><textarea name="reason" rows="2" placeholder="Nêu ngắn gọn nội dung cần BCH xác nhận"></textarea></div></div><p class="muted small">Thông tin chính thức không thay đổi ngay khi gửi. BCH sẽ kiểm tra rồi mới cập nhật.</p>';
    modal('Đề nghị cập nhật hồ sơ cá nhân', body, async function (f) {
      try {
        var changes = {}; ['phone', 'email', 'address', 'group', 'school', 'occupation', 'facebook'].forEach(function (k) {
          var value = String(f.get(k) || '').trim();
          var current = k === 'school' ? (m.school || m.education || '') : (k === 'occupation' ? (m.occupation || m.job || m.workplace || '') : (m[k] || ''));
          if (String(current).trim() !== value) changes[k] = value;
        });
        var photo = await fileToSmallDataUrl(f.get('avatarFile'));
        var reason = String(f.get('reason') || '').trim();
        if (!Object.keys(changes).length && !photo) return notify('Không có thông tin nào thay đổi.');
        if (Object.keys(changes).length && !reason) return notify('Vui lòng nêu lý do thay đổi để BCH có căn cứ xác nhận.');
        var rec = { id: id('REQ-PROFILE-'), type: 'Cập nhật hồ sơ', memberId: m.id, memberName: m.name, changes: changes, photoData: photo, reason: reason, status: 'Chờ duyệt', createdAt: nowIso() };
        arr('requests').push(rec);
        if (!Array.isArray(db.audit)) db.audit = [];
        db.audit.push({ id: id('AUD-'), time: nowIso(), actor: activeDemoName || currentRole, action: 'Gửi yêu cầu cập nhật hồ sơ', target: m.name + ' · ' + rec.id });
        if (typeof save !== 'function' || save() === false) { return notify('Không lưu được yêu cầu vào bộ nhớ trình duyệt. Thao tác chưa được ghi nhận; hãy sao lưu dữ liệu, giải phóng bộ nhớ hoặc mở website trong Chrome ở chế độ cho phép lưu trữ rồi thử lại.'); }
        closeModal(); render(); notify('Đã gửi yêu cầu cập nhật hồ sơ. BCH sẽ xem xét trước khi cập nhật hồ sơ chính thức.');
      } catch (e) { notify('Không gửi được yêu cầu: ' + e.message); }
    }, 'Gửi yêu cầu cập nhật');
    if (window.v1408ResolveDrive) setTimeout(window.v1408ResolveDrive, 50);
  };
  window.v1413PreviewAvatar = async function (input) {
    var f = input && input.files && input.files[0], box = $('#v1413AvatarPreview'); if (!f || !box) return;
    if (f.size > 12 * 1024 * 1024) { notify('Ảnh gốc vượt quá 12 MB.'); input.value = ''; return; }
    box.textContent = 'Đang xử lý ảnh…';
    try { var data = await fileToSmallDataUrl(f); box.innerHTML = '<img src="' + safe(data) + '" alt="Ảnh xem trước">'; }
    catch (e) { box.textContent = 'Chưa xem trước được ảnh'; input.value = ''; notify(e.message || 'Không xử lý được ảnh.'); }
  };
  window.v1413OpenAttendanceRequest = function () {
    var m = memberNow(); if (!m || !isMemberRole()) return notify('Chức năng này dành cho đoàn viên đã gắn hồ sơ.');
    var options = arr('activities').map(function (a) { return '<option value="' + safe(a.id) + '">' + safe(a.name) + ' · ' + safe(a.date || '') + '</option>'; }).join('');
    if (!options) return notify('Chưa có hoạt động để gửi giải trình.');
    var allSessions = arr('sessions');
    var firstActivity = arr('activities')[0];
    var firstSessions = firstActivity ? allSessions.filter(function (x) { return String(x.activityId) === String(firstActivity.id); }) : [];
    var sessionOptions = firstSessions.length ? '<option value="">— Chọn đúng buổi —</option>' + firstSessions.map(function (x) { return '<option value="' + safe(x.id) + '">' + safe(x.title || 'Buổi') + ' · ' + safe(x.date || '') + '</option>'; }).join('') : '<option value="">Toàn hoạt động (chưa chia buổi)</option>';
    var body = '<div class="formgrid"><div class="field full"><label>Hoạt động cần điều chỉnh</label><select name="activityId" id="v1413RequestActivity">' + options + '</select></div><div class="field full"><label>Buổi cần điều chỉnh</label><select name="sessionId" id="v1413RequestSession">' + sessionOptions + '</select><small class="muted">Nếu hoạt động có nhiều buổi, hãy chọn đúng buổi để tránh điều chỉnh nhầm lượt điểm danh.</small></div><div class="field"><label>Trạng thái đề nghị</label><select name="requestedStatus"><option>Có mặt đúng giờ</option><option>Có mặt muộn</option><option>Vắng có phép</option><option>Vắng không phép</option><option>Được miễn tham gia</option><option>Không thuộc diện điểm danh</option></select></div><div class="field full"><label>Lý do giải trình</label><textarea name="reason" rows="3" required placeholder="Trình bày nội dung và lý do đề nghị điều chỉnh"></textarea></div></div>';
    modal('Yêu cầu điều chỉnh điểm danh', body, function (f) {
      var a = arr('activities').find(function (x) { return String(x.id) === String(f.get('activityId')); }); if (!a) return notify('Không tìm thấy hoạt động.');
      var sessionId = String(f.get('sessionId') || '');
      if (allSessions.some(function (x) { return String(x.activityId) === String(a.id); }) && !sessionId) return notify('Hoạt động này có nhiều buổi hoặc đã chia buổi. Vui lòng chọn đúng buổi cần giải trình.');
      var rec = arr('attendance').find(function (x) { return String(x.activityId) === String(a.id) && String(x.memberId) === String(m.id) && (!sessionId || String(x.sessionId || '') === sessionId); });
      var reason = String(f.get('reason') || '').trim(); if (!reason) return notify('Vui lòng nhập lý do giải trình.');
      var session = arr('sessions').find(function (x) { return String(x.id) === sessionId; });
      var req = { id: id('REQ-ATT-'), type: 'Điều chỉnh điểm danh', memberId: m.id, memberName: m.name, activityId: a.id, activityName: a.name, sessionId: sessionId, sessionName: session ? (session.title || session.date || 'Buổi') : 'Toàn hoạt động', attendanceId: rec && rec.id || '', currentStatus: rec && rec.status || 'Chưa xác nhận', requestedStatus: String(f.get('requestedStatus') || ''), reason: reason, status: 'Chờ duyệt', createdAt: nowIso() };
      arr('requests').push(req); log('Gửi giải trình điểm danh', m.name + ' · ' + a.name); save(); closeModal(); render(); notify('Đã gửi giải trình. Điểm danh chỉ thay đổi sau khi BCH duyệt.');
    }, 'Gửi giải trình');
    var activitySel = $('#v1413RequestActivity'), sessionSel = $('#v1413RequestSession');
    if (activitySel && sessionSel) {
      var fillSessions = function () {
        var aid = activitySel.value, ss = allSessions.filter(function (x) { return String(x.activityId) === String(aid); });
        sessionSel.innerHTML = ss.length ? '<option value="">— Chọn đúng buổi —</option>' + ss.map(function (x) { return '<option value="' + safe(x.id) + '">' + safe(x.title || 'Buổi') + ' · ' + safe(x.date || '') + '</option>'; }).join('') : '<option value="">Toàn hoạt động (chưa chia buổi)</option>';
        sessionSel.disabled = !ss.length;
      };
      activitySel.addEventListener('change', fillSessions); fillSessions();
    }
  };

  /* ---------- Review requests: reuse requests collection and existing review queue ---------- */
  var previousRespondRequest = window.respondRequestV53;
  window.respondRequestV53 = function (requestId) {
    var r = arr('requests').find(function (x) { return String(x.id) === String(requestId); });
    if (!r || ['Cập nhật hồ sơ', 'Điều chỉnh điểm danh'].indexOf(r.type) < 0) return typeof previousRespondRequest === 'function' ? previousRespondRequest.apply(this, arguments) : notify('Không tìm thấy yêu cầu.');
    if (!canBch() || (currentRole !== 'Bí thư' && !(typeof can === 'function' && can('requests_approve')))) return notify('Bạn chưa được cấp quyền phê duyệt yêu cầu này.');
    if (!['Chờ duyệt', 'Chờ tiếp nhận'].includes(r.status || 'Chờ duyệt')) return notify('Yêu cầu này đã được xử lý.');
    var body = '<div class="notice"><b>' + safe(r.memberName) + '</b> · ' + safe(r.type) + '<br>' + safe(r.activityName || '') + '<br>' + safe(r.reason || '') + '</div>';
    if (r.type === 'Cập nhật hồ sơ') {
      body += '<div class="v1413-diff"><b>Thông tin đề nghị:</b>' + Object.keys(r.changes || {}).map(function (k) { var label = (window.v1425Label ? window.v1425Label(k) : ({ phone: 'Điện thoại', email: 'Email', address: 'Địa chỉ', group: 'Đội dân cư', school: 'Trường học', occupation: 'Nghề nghiệp', facebook: 'Facebook' })[k]) || k; var curM = arr('members').find(function (x) { return String(x.id) === String(r.memberId); }) || {}; return '<div><small>' + safe(label) + ' · hiện tại: ' + safe(curM[k] || '—') + '</small><b>→ ' + safe(r.changes[k] || '—') + '</b></div>'; }).join('') + (r.photoData ? '<div class="field full"><small>Ảnh đại diện đề nghị</small><img src="' + safe(r.photoData) + '" alt="Ảnh đề nghị" style="max-width:140px;max-height:140px;object-fit:cover;border-radius:12px"></div>' : '') + '</div>';
    } else {
      body += '<p>Trạng thái đang ghi nhận: <b>' + safe(r.currentStatus || 'Chưa xác nhận') + '</b></p><p>Trạng thái đề nghị: <b>' + safe(r.requestedStatus || '') + '</b></p>';
    }
    body += '<div class="field"><label>Kết quả xử lý</label><select name="decision"><option>Đồng ý</option><option>Không đồng ý</option></select></div><div class="field"><label>Ghi chú / căn cứ xử lý</label><textarea name="note" rows="3" placeholder="Bắt buộc ghi lý do nếu không đồng ý"></textarea></div>';
    modal('Xử lý yêu cầu của đoàn viên', body, function (f) {
      var approved = f.get('decision') === 'Đồng ý', note = String(f.get('note') || '').trim();
      if (!approved && !note) return notify('Vui lòng nêu lý do khi không đồng ý.');
      // Snapshot tất cả dữ liệu bị tác động để hoàn tác đúng nếu localStorage từ chối ghi.
      var rollback = {
        request: { status: r.status, reviewer: r.reviewer, reviewedAt: r.reviewedAt, reviewNote: r.reviewNote },
        auditWasArray: Array.isArray(db.audit), auditLength: Array.isArray(db.audit) ? db.audit.length : 0,
        memberHistoryWasArray: Array.isArray(db.memberHistory), memberHistoryLength: Array.isArray(db.memberHistory) ? db.memberHistory.length : 0,
        member: null, attendanceWasArray: Array.isArray(db.attendance), attendanceLength: Array.isArray(db.attendance) ? db.attendance.length : 0,
        attendanceRecord: null, attendanceCreated: false
      };
      if (approved && r.type === 'Cập nhật hồ sơ') {
        var memberForSnapshot = arr('members').find(function (x) { return String(x.id) === String(r.memberId); });
        if (!memberForSnapshot) return notify('Không tìm thấy hồ sơ gốc; không thể cập nhật.');
        var snapshotFields = (window.v1425ProfileKeys || []).concat(['phone','email','address','group','school','education','occupation','job','workplace','facebook','photo','avatar']);
        rollback.member = { ref: memberForSnapshot, fields: {} };
        snapshotFields.forEach(function (k) { rollback.member.fields[k] = { own: Object.prototype.hasOwnProperty.call(memberForSnapshot, k), value: memberForSnapshot[k] }; });
      }
      if (approved && r.type === 'Điều chỉnh điểm danh' && r.sessionId) {
        var sessionCheck = arr('sessions').find(function (x) { return String(x.id) === String(r.sessionId) && String(x.activityId) === String(r.activityId); });
        if (!sessionCheck) return notify('Buổi điểm danh không thuộc hoạt động đã chọn; yêu cầu chưa được duyệt.');
      }
      if (approved && r.type === 'Điều chỉnh điểm danh') {
        var attendanceBefore = arr('attendance').find(function (x) { return (r.attendanceId && String(x.id) === String(r.attendanceId)) || (String(x.activityId) === String(r.activityId) && String(x.memberId) === String(r.memberId) && (!r.sessionId || String(x.sessionId || '') === String(r.sessionId))); });
        if (attendanceBefore) rollback.attendanceRecord = { ref: attendanceBefore, data: JSON.parse(JSON.stringify(attendanceBefore)) };
        else rollback.attendanceCreated = true;
      }
      if (approved && r.type === 'Cập nhật hồ sơ') {
        var m = arr('members').find(function (x) { return String(x.id) === String(r.memberId); });
        if (!m) return notify('Không tìm thấy hồ sơ gốc; không thể cập nhật.');
        var allowedProfileFields = (window.v1425ProfileKeys || ['phone','email','address','group','occupation','facebook']).concat(['school']);
        var safeChanges = {}; Object.keys(r.changes || {}).forEach(function (k) { if (allowedProfileFields.indexOf(k) >= 0) safeChanges[k] = String(r.changes[k] == null ? '' : r.changes[k]).slice(0, 500); });
        var verr = typeof window.v1425ValidateChanges === 'function' ? window.v1425ValidateChanges(m, safeChanges) : ''; if (verr) return notify('Không thể duyệt: ' + verr);
        var before = {}; Object.keys(safeChanges).forEach(function (k) { before[k] = m[k] || ''; });
        Object.keys(safeChanges).forEach(function (k) {
          m[k] = safeChanges[k];
          if (k === 'school') m.education = safeChanges[k];
          if (k === 'occupation') { m.job = safeChanges[k]; m.workplace = safeChanges[k]; }
        });
        if (r.photoData) { m.photo = r.photoData; m.avatar = r.photoData; }
        arr('memberHistory').push({ id: id('MH-'), memberId: m.id, memberName: m.name, type: 'Cập nhật thông tin theo yêu cầu', before: before, after: safeChanges, requestId: r.id, at: nowIso(), by: activeDemoName || currentRole });
      }
      if (approved && r.type === 'Điều chỉnh điểm danh') {
        if (r.sessionId) {
          var validSession = arr('sessions').find(function (x) { return String(x.id) === String(r.sessionId) && String(x.activityId) === String(r.activityId); });
          if (!validSession) return notify('Buổi điểm danh không thuộc hoạt động đã chọn; yêu cầu chưa được duyệt.');
        }
        var att = arr('attendance').find(function (x) { return (r.attendanceId && String(x.id) === String(r.attendanceId)) || (String(x.activityId) === String(r.activityId) && String(x.memberId) === String(r.memberId) && (!r.sessionId || String(x.sessionId || '') === String(r.sessionId))); });
        if (!att) { att = { id: id('AT-'), activityId: r.activityId, sessionId: r.sessionId || '', memberId: r.memberId, status: 'Chưa xác nhận' }; arr('attendance').push(att); }
        att.adjustmentHistory = att.adjustmentHistory || [];
        att.adjustmentHistory.push({ from: att.status || 'Chưa xác nhận', to: r.requestedStatus, requestId: r.id, by: activeDemoName || currentRole, at: nowIso(), note: note });
        att.status = r.requestedStatus; att.reason = r.reason; att.adjustedAt = nowIso(); att.adjustedBy = activeDemoName || currentRole;
      }
      r.status = approved ? 'Đã đồng ý' : 'Không đồng ý'; r.reviewer = activeDemoName || currentRole; r.reviewedAt = nowIso(); r.reviewNote = note;
      if (!Array.isArray(db.audit)) db.audit = [];
      db.audit.push({ id: id('AUD-'), time: nowIso(), actor: activeDemoName || currentRole, action: 'Xử lý yêu cầu', target: r.memberName + ' · ' + r.type + ' · ' + r.status });
      if (typeof save !== 'function' || save() === false) {
        var rq = rollback.request;
        ['status','reviewer','reviewedAt','reviewNote'].forEach(function (k) { if (rq[k] === undefined) delete r[k]; else r[k] = rq[k]; });
        if (rollback.member) Object.keys(rollback.member.fields).forEach(function (k) { var old = rollback.member.fields[k]; if (old.own) rollback.member.ref[k] = old.value; else delete rollback.member.ref[k]; });
        if (rollback.memberHistoryWasArray) db.memberHistory.splice(rollback.memberHistoryLength); else delete db.memberHistory;
        if (rollback.attendanceRecord) {
          var currentAtt = rollback.attendanceRecord.ref, oldAtt = rollback.attendanceRecord.data;
          Object.keys(currentAtt).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(oldAtt, k)) delete currentAtt[k]; });
          Object.keys(oldAtt).forEach(function (k) { currentAtt[k] = oldAtt[k]; });
        } else if (rollback.attendanceCreated) {
          if (rollback.attendanceWasArray) db.attendance.splice(rollback.attendanceLength); else delete db.attendance;
        }
        if (rollback.auditWasArray) db.audit.splice(rollback.auditLength); else delete db.audit;
        return notify('Không lưu được kết quả xử lý. Đã hoàn tác yêu cầu, hồ sơ, điểm danh và nhật ký; dữ liệu chính thức chưa thay đổi. Hãy kiểm tra bộ nhớ rồi thử lại.');
      }
      try {   /* V1434: Node.js tạo thông báo kết quả tập trung; chỉ bản xem trước mới tạo tại trình duyệt. */
        if (!window.BALANG_API_URL || window.BALANG_PREVIEW_MODE === true) {
          arr('notifications').push({ id: id('TB-'), title: 'Kết quả yêu cầu ' + r.type + ': ' + r.status, body: (note ? 'Ghi chú của BCH: ' + note : 'BCH đã xử lý yêu cầu của bạn.'), target: 'Chọn một số người', audience: 'Chọn một số người', recipientIds: [String(r.memberId)], date: nowIso().slice(0, 10), createdAt: nowIso(), sender: activeDemoName || currentRole, read: false, systemGenerated: true, eventType: 'request-result' });
          save();
        }
      } catch (e) {}
      closeModal(); render(); notify('Đã lưu kết quả xử lý' + (r.type === 'Cập nhật hồ sơ' && r.status === 'Đã đồng ý' ? ' và cập nhật hồ sơ chính thức.' : '.'));
    }, 'Lưu kết quả');
    if (window.v1408ResolveDrive) setTimeout(window.v1408ResolveDrive, 50);
  };
  try { respondRequestV53 = window.respondRequestV53; } catch (e) {}

  /* ---------- QR cá nhân ký máy chủ + camera scanner ---------- */
  window.v1413ShowMyQR = async function () {
    var m = memberNow(); if (!m) return notify('Không xác định được hồ sơ cá nhân.');
    var token = '';
    try {
      if (window.v1408 && window.v1408.memberQrToken) { var x = await window.v1408.memberQrToken(canBch() ? m.id : undefined); token = x.token; }
      else return notify('Tạo QR định danh cần kết nối máy chủ V1413 để ký mã an toàn.');
    } catch (e) { return notify('Không tạo được QR: ' + e.message); }
    var host = $('#v1413MyQr'); if (host) {
      host.innerHTML = '';
      if (typeof window.v1408Qr === 'function') { var img = document.createElement('img'); img.alt = 'QR định danh đoàn viên'; img.width = 172; img.height = 172; img.src = window.v1408Qr(token, 172); host.appendChild(img); }
      else host.textContent = token;
    } else {
      if (typeof window.v1408Qr !== 'function') return notify('Thiếu thư viện tạo QR. Vui lòng tải lại website.');
      modal('Thẻ QR đoàn viên', '<div style="text-align:center"><img alt="QR đoàn viên" width="220" height="220" src="' + safe(window.v1408Qr(token, 220)) + '"><p><b>' + safe(m.name) + '</b> · ' + safe(m.id) + '</p><p class="muted small">Mã có hiệu lực 5 phút. Tạo mã mới khi hết hạn; không chia sẻ QR lên mạng xã hội.</p></div>', function () { closeModal(); }, 'Đóng');
    }
  };
  function qrScanResult(code) {
    var s = String(code || '').trim();
    // QR hoạt động hiện hữu mã hóa URL đầy đủ kèm #checkin=A1...; tách fragment trước khi xử lý.
    if (/^https?:\/\//i.test(s)) {
      try { var parsedQrUrl = new URL(s); var qrFragment = String(parsedQrUrl.hash || '').replace(/^#/, ''); if (qrFragment.indexOf('checkin=A1.') === 0) s = qrFragment; } catch (e) {}
    }
    if (/^#?checkin=A1\./.test(s)) { closeModal(); location.hash = s.charAt(0) === '#' ? s : '#' + s; return; }
    if (s.indexOf('A1.') === 0) { closeModal(); location.hash = '#checkin=' + s; return; }
    if (s.indexOf('M1.') === 0) {
      if (!canBch() || !window.v1408 || !window.v1408.lookupMemberQr || !window.v1408.checkinMemberQr) return notify('Quét QR cá nhân cần tài khoản BCH và kết nối máy chủ V1413.');
      window.v1408.lookupMemberQr(s).then(function (r) {
        var m = r.member || {};
        var sessions = arr('sessions').filter(function (x) { return !!x.activityId; });
        if (!sessions.length) return notify('Chưa có buổi điểm danh nào. Hãy tạo buổi trong Hoạt động & điểm danh QR trước.');
        var options = sessions.map(function (ss) {
          var a = arr('activities').find(function (x) { return String(x.id) === String(ss.activityId); }) || {};
          return '<option value="' + safe(ss.id) + '">' + safe(a.name || 'Hoạt động') + ' · ' + safe(ss.title || 'Buổi') + ' · ' + safe(ss.date || '') + ' ' + safe(ss.start || '') + '</option>';
        }).join('');
        modal('Thông tin QR đoàn viên', '<div class="v1413-member-scan"><div class="v1413-member-avatar">' + safe((m.name || 'Đ').split(/\s+/).pop().charAt(0)) + '</div><div><h3>' + safe(m.name) + '</h3><p>' + safe(m.id) + ' · ' + safe(m.group || 'Chưa có đội dân cư') + '</p><p>' + safe(m.status || '') + '</p></div></div><p class="notice">QR đã được máy chủ xác thực. BCH cần đối chiếu đúng người trước khi xác nhận. Hệ thống chỉ ghi nhận trong khung giờ của buổi đã chọn và không ghi trùng lượt.</p>' +
          '<div class="field"><label>Chọn đúng buổi điểm danh</label><select name="sessionId" required>' + options + '</select></div>', async function (f) {
          var sessionId = String(f.get('sessionId') || ''); if (!sessionId) return notify('Vui lòng chọn buổi điểm danh.');
          try {
            var result = await window.v1408.checkinMemberQr(s, sessionId);
            if (window.v1408.refreshMe) await window.v1408.refreshMe();
            closeModal();
            notify(result.already ? 'Đoàn viên đã được ghi nhận trong buổi này (' + (result.status || 'đã điểm danh') + ').' : 'Đã điểm danh ' + (result.memberName || m.name) + ' · ' + result.session + '.');
          } catch (e) { notify('Không thể điểm danh: ' + e.message); }
        }, 'Xác nhận điểm danh');
      }).catch(function (e) { notify('Không tra cứu được QR: ' + e.message); });
      return;
    }
    notify('Mã QR không thuộc định dạng điểm danh hoặc thẻ đoàn viên của Chi đoàn Ba Lăng.');
  }
  window.scanActivityQR = function () {
    var supports = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    var body = '<div class="v1413-scanner-frame"><video id="v1413ScanVideo" autoplay muted playsinline></video><div class="v1413-scan-guide"></div></div><p id="v1413ScanStatus" class="muted small">' + (supports ? 'Camera cần quyền truy cập và website HTTPS.' : 'Trình duyệt này chưa hỗ trợ camera trực tiếp.') + '</p><div class="field"><label>Hoặc nhập / dán mã QR</label><input id="v1413ManualQR" placeholder="A1... hoặc M1..."></div><button type="button" class="btn primary" onclick="v1413ManualScan()">Xử lý mã đã nhập</button>';
    var stream = null, raf = 0, detector = null, stopped = false;
    modal('Quét QR trực tiếp trên website', body, function () { stop(); closeModal(); }, 'Đóng');
    function stop() { stopped = true; if (raf) cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    window.__v1413StopScanner = stop;
    var video = $('#v1413ScanVideo'), status = $('#v1413ScanStatus');
    if (!supports || !('BarcodeDetector' in window)) { if (status) status.textContent = !supports ? 'Không có quyền camera hoặc trang không chạy qua HTTPS. Có thể nhập mã thủ công.' : 'Trình duyệt chưa hỗ trợ BarcodeDetector. Hãy dùng trình duyệt Chrome mới hoặc nhập mã thủ công.'; return; }
    try { detector = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { if (status) status.textContent = 'Không khởi tạo được bộ đọc QR; hãy nhập mã thủ công.'; return; }
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } }).then(function (s) {
      if (stopped) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
      stream = s; video.srcObject = s; return video.play();
    }).then(function () {
      async function scan() {
        if (stopped || !video || video.readyState < 2) { if (!stopped) raf = requestAnimationFrame(scan); return; }
        try { var codes = await detector.detect(video); if (codes && codes.length && codes[0].rawValue) { stop(); closeModal(); qrScanResult(codes[0].rawValue); return; } }
        catch (e) { if (status) status.textContent = 'Không đọc được khung hình; hãy giữ mã QR rõ nét hoặc nhập mã thủ công.'; }
        if (!stopped) raf = requestAnimationFrame(scan);
      }
      if (status) status.textContent = 'Đang quét bằng camera sau. Giữ mã QR trong khung hình.';
      scan();
    }).catch(function (e) { if (status) status.textContent = e && e.name === 'NotAllowedError' ? 'Bạn chưa cấp quyền camera. Hãy cho phép trong cài đặt trình duyệt.' : 'Không mở được camera: ' + (e.message || e); });
  };
  window.v1413ManualScan = function () { var el = $('#v1413ManualQR'); if (!el || !el.value.trim()) return notify('Hãy nhập mã QR.'); if (window.__v1413StopScanner) window.__v1413StopScanner(); closeModal(); qrScanResult(el.value.trim()); };
  try { new MutationObserver(function () { if (!$('#v1413ScanVideo') && window.__v1413StopScanner) { window.__v1413StopScanner(); window.__v1413StopScanner = null; } }).observe(document.getElementById('modalRoot') || document.body, { childList: true, subtree: true }); } catch (e) {}

  /* ---------- Nhập Excel .xlsx có xem trước và kiểm tra trùng ---------- */
  var importRows = [], importFileName = '';
  function bytesToText(bytes) { return new TextDecoder('utf-8').decode(bytes); }
  async function unzipEntry(buf, name) {
    var view = new DataView(buf), u8 = new Uint8Array(buf), eocd = -1;
    for (var i = Math.max(0, u8.length - 65557); i <= u8.length - 22; i++) if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new Error('Tệp không phải gói XLSX hợp lệ.');
    var count = view.getUint16(eocd + 10, true), off = view.getUint32(eocd + 16, true), ptr = off;
    for (var n = 0; n < count; n++) {
      if (view.getUint32(ptr, true) !== 0x02014b50) break;
      var method = view.getUint16(ptr + 10, true), csize = view.getUint32(ptr + 20, true), nlen = view.getUint16(ptr + 28, true), elen = view.getUint16(ptr + 30, true), clen = view.getUint16(ptr + 32, true), local = view.getUint32(ptr + 42, true);
      var fileName = bytesToText(u8.slice(ptr + 46, ptr + 46 + nlen));
      if (fileName === name) {
        var ln = view.getUint16(local + 26, true), le = view.getUint16(local + 28, true), start = local + 30 + ln + le, comp = u8.slice(start, start + csize);
        if (method === 0) return bytesToText(comp);
        if (method === 8 && typeof DecompressionStream !== 'undefined') {
          var stream = new Blob([comp]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
          return await new Response(stream).text();
        }
        throw new Error('Trình duyệt không hỗ trợ giải nén định dạng XLSX này. Hãy lưu thành CSV UTF-8 hoặc UTF-16LE có BOM để nhập.');
      }
      ptr += 46 + nlen + elen + clen;
    }
    return '';
  }
  function xmlDoc(s) { return new DOMParser().parseFromString(s, 'application/xml'); }
  async function readXlsx(file) {
    if (!file || file.size > 10 * 1024 * 1024) throw new Error('Tệp phải nhỏ hơn hoặc bằng 10 MB.');
    var buf = await file.arrayBuffer();
    var workbook = xmlDoc(await unzipEntry(buf, 'xl/workbook.xml'));
    var rels = xmlDoc(await unzipEntry(buf, 'xl/_rels/workbook.xml.rels'));
    var sh = workbook.getElementsByTagName('sheet')[0]; if (!sh) throw new Error('Không tìm thấy trang tính trong Excel.');
    var rid = sh.getAttribute('r:id') || sh.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    var target = '';
    Array.prototype.forEach.call(rels.getElementsByTagName('Relationship'), function (r) { if (r.getAttribute('Id') === rid) target = r.getAttribute('Target') || ''; });
    var sheetPath = target ? (target.charAt(0) === '/' ? target.slice(1) : 'xl/' + target.replace(/^\.\//, '')) : 'xl/worksheets/sheet1.xml';
    var sheetXml = xmlDoc(await unzipEntry(buf, sheetPath));
    var ssXml = await unzipEntry(buf, 'xl/sharedStrings.xml'), shared = [];
    if (ssXml) { var sdoc = xmlDoc(ssXml); Array.prototype.forEach.call(sdoc.getElementsByTagName('si'), function (si) { shared.push(Array.prototype.map.call(si.getElementsByTagName('t'), function (t) { return t.textContent; }).join('')); }); }
    var rows = Array.prototype.map.call(sheetXml.getElementsByTagName('row'), function (row) {
      var vals = []; Array.prototype.forEach.call(row.getElementsByTagName('c'), function (c) {
        var ref = c.getAttribute('r') || '', letters = (ref.match(/[A-Z]+/) || ['A'])[0], col = 0; for (var j = 0; j < letters.length; j++) col = col * 26 + letters.charCodeAt(j) - 64; col--;
        var type = c.getAttribute('t'), v = c.getElementsByTagName('v')[0], value = v ? v.textContent : '';
        if (type === 's') value = shared[Number(value)] || '';
        else if (type === 'inlineStr') value = Array.prototype.map.call(c.getElementsByTagName('t'), function (t) { return t.textContent; }).join('');
        else if (type === 'b') value = value === '1' ? 'TRUE' : 'FALSE';
        vals[col] = value;
      }); return vals;
    });
    return rows;
  }
  function parseCsv(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    // Excel/WPS có thể xuất chỉ thị phân cách ở dòng đầu: sep=; hoặc sep=,
    // bỏ chỉ thị trước khi phân tích để không biến nó thành tên cột.
    var directive = /^sep=([,;\t])(?:\r\n|\n|\r)/i.exec(text), forcedDelimiter = directive ? directive[1] : '';
    if (directive) text = text.slice(directive[0].length);
    var first = text.split(/\r?\n/, 1)[0] || '', counts = { ',': 0, ';': 0, '\t': 0 }, quote = false;
    for (var i = 0; i < first.length; i++) { if (first[i] === '"') { if (quote && first[i + 1] === '"') i++; else quote = !quote; } else if (!quote && Object.prototype.hasOwnProperty.call(counts, first[i])) counts[first[i]]++; }
    var delimiter = forcedDelimiter || Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })[0];
    var rows = [], row = [], cell = '', inQuotes = false;
    for (var j = 0; j < text.length; j++) {
      var ch = text[j];
      if (ch === '"') { if (inQuotes && text[j + 1] === '"') { cell += '"'; j++; } else inQuotes = !inQuotes; }
      else if (!inQuotes && ch === delimiter) { row.push(cell); cell = ''; }
      else if (!inQuotes && (ch === '\n' || ch === '\r')) { if (ch === '\r' && text[j + 1] === '\n') j++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += ch;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  window.v1414ParseCsv = parseCsv;
  // Đọc CSV theo BOM thực tế: V1415 xuất UTF-16LE để WPS Android giữ đúng tiếng Việt.
  // Vẫn hỗ trợ CSV UTF-8 (có/không BOM) và UTF-16BE từ các phần mềm khác.
  async function readCsvFileText(file) {
    if (!file || typeof file.arrayBuffer !== 'function') throw new Error('Không đọc được tệp CSV.');
    var bytes = new Uint8Array(await file.arrayBuffer());
    var decoder = typeof TextDecoder === 'function' ? TextDecoder : null;
    if (!decoder) throw new Error('Trình duyệt không hỗ trợ giải mã văn bản CSV.');
    if (bytes.length >= 2 && bytes[0] === 0xFF && bytes[1] === 0xFE) return new decoder('utf-16le').decode(bytes.subarray(2));
    if (bytes.length >= 2 && bytes[0] === 0xFE && bytes[1] === 0xFF) return new decoder('utf-16be').decode(bytes.subarray(2));
    if (bytes.length >= 3 && bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new decoder('utf-8').decode(bytes.subarray(3));
    return new decoder('utf-8').decode(bytes);
  }
  window.v1415ReadCsvFileText = readCsvFileText;
  function headerKey(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]/g, ''); }
  var headerAliases = {
    id: ['mahoso', 'madoanvien', 'madoanthanhnien', 'ma'], name: ['hovaten', 'hoten', 'ten', 'fullname'], kind: ['loaihoso', 'loaidoanvien', 'loai'], birth: ['ngaysinh', 'birthdate'], gender: ['gioitinh'], group: ['doidancu', 'doi', 'khupho', 'to'],
    joined: ['tinhtrangketnap', 'ketnapdoan', 'tinhtrangdoan'], status: ['tinhtrangsinhhoat', 'trangthai', 'status'], joinDate: ['ngayvaodoan', 'ngayketnap'], phone: ['sodienthoai', 'dienthoai', 'phone'], email: ['email', 'gmail'], address: ['diachi', 'diachihientai'],
    education: ['trinhdohocvan', 'trinhdohoc', 'hocvan', 'truonghoc', 'noihoc', 'hoctap', 'education'], occupation: ['nghenghiep', 'noilamviec'], facebook: ['facebook', 'linkfacebook'],
    admissionPlace: ['noiketnap', 'diadiemketnap'], admissionDecision: ['soquyetdinhketnap', 'quyetdinhketnap'],
    notes: ['ghichu'], personalNote: ['ghichucanhan'],
    parents: ['hotenbome', 'bome', 'phuhuynh', 'hotenphuhuynh'], cccd: ['socccd', 'cccd', 'cancuoc', 'socancuoc'], extra: ['thongtinsung', 'thongtinbosung', 'thongtinchitiet', 'extra']
  };
  function normalizeImport(rows) {
    if (!rows || rows.length < 2) throw new Error('Bảng Excel cần có dòng tiêu đề và ít nhất một dòng dữ liệu.');
    var heads = (rows[0] || []).map(headerKey), indexes = {};
    Object.keys(headerAliases).forEach(function (k) { var aliases = headerAliases[k].map(headerKey); indexes[k] = heads.findIndex(function (h) { return aliases.indexOf(h) >= 0; }); });
    if (indexes.id < 0 || indexes.name < 0) throw new Error('Không tìm thấy hai cột bắt buộc: Mã hồ sơ và Họ và tên. Hãy tải mẫu Excel của Chi đoàn hoặc đặt đúng tên cột.');
    var seen = {}, seenCccd = {}, out = [];
    rows.slice(1).forEach(function (r, idx) {
      if (!r || !r.some(function (x) { return String(x || '').trim(); })) return;
      var m = {}; Object.keys(indexes).forEach(function (k) { var ix = indexes[k]; if (ix >= 0) m[k] = String(r[ix] == null ? '' : r[ix]).trim(); });
      if (m.birth && /^\d+(\.\d+)?$/.test(m.birth)) { var dt = new Date(Date.UTC(1899, 11, 30) + Number(m.birth) * 86400000); if (!isNaN(dt.getTime())) m.birth = dt.toISOString().slice(0, 10); }
      var errors = []; if (!m.id) errors.push('Thiếu mã hồ sơ'); if (!m.name) errors.push('Thiếu họ tên');
      if (m.phone && !/^[0-9+().\s-]{8,18}$/.test(m.phone)) errors.push('Số điện thoại không hợp lệ');
      if (!(window.v1426CccdOn && window.v1426CccdOn())) m.cccd = '';   /* CCCD đang tắt: bỏ qua cột này */
      if (m.cccd) { m.cccd = m.cccd.replace(/\s+/g, ''); if (!/^(\d{9}|\d{12})$/.test(m.cccd)) errors.push('Số CCCD phải gồm 9 hoặc 12 chữ số'); else if (seenCccd[m.cccd]) errors.push('Số CCCD trùng trong tệp (dòng ' + seenCccd[m.cccd] + ')'); else { seenCccd[m.cccd] = idx + 2; if (arr('members').some(function (x) { return String(x.cccd || '') === m.cccd; })) errors.push('Số CCCD đã dùng ở hồ sơ khác'); } }
      var normalizedId = String(m.id || '').trim().toLowerCase();
      if (normalizedId && seen[normalizedId]) errors.push('Mã hồ sơ trùng trong tệp (dòng ' + seen[normalizedId] + ')'); else if (normalizedId) seen[normalizedId] = idx + 2;
      var existing = arr('members').find(function (x) { return String(x.id).toLowerCase() === String(m.id).toLowerCase(); }); if (existing) errors.push('Mã hồ sơ đã tồn tại');
      var samePerson = arr('members').find(function (x) { return headerKey(x.name) === headerKey(m.name) && m.birth && String(x.birth || '') === String(m.birth); }); if (samePerson) errors.push('Nghi trùng người đã có (' + samePerson.id + ')');
      out.push({ rowNumber: idx + 2, member: m, errors: errors });
    });
    return out;
  }
  window.v1413OpenExcelImport = function () {
    if (!canBch() || !(typeof can === 'function' && can('members_edit'))) return notify('Bạn chưa được cấp quyền chỉnh sửa danh sách đoàn viên.');
    importRows = []; importFileName = '';
    modal('Nhập danh sách đoàn viên từ Excel', '<p class="muted small">Hỗ trợ .xlsx và .csv UTF-8 / UTF-16LE (tối đa 10 MB, 500 hồ sơ/lần). Tệp chỉ được đọc và xem trước trước khi ghi vào hệ thống; mã đã tồn tại hoặc nghi trùng sẽ bị bỏ qua, không ghi đè hồ sơ cũ.</p><div class="field"><label>Chọn tệp Excel</label><input id="v1413ExcelFile" type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"></div><div id="v1413ImportPreview" class="v1413-import-preview">Chưa chọn tệp.</div><div class="modalfoot"><button type="button" class="btn" onclick="closeModal()">Hủy</button><button type="button" class="btn primary" id="v1413ImportConfirm" disabled onclick="v1413ImportExcel()">Nhập dòng hợp lệ</button></div>', function () { closeModal(); }, 'Đóng');
    var input = $('#v1413ExcelFile'); if (input) input.addEventListener('change', async function () {
      var box = $('#v1413ImportPreview'), btn = $('#v1413ImportConfirm'), file = input.files && input.files[0]; if (!file) return;
      if (btn) btn.disabled = true; if (box) box.textContent = 'Đang đọc và kiểm tra tệp…';
      try {
        var rows;
        if (/\.xlsx$/i.test(file.name)) rows = await readXlsx(file);
        else if (/\.csv$/i.test(file.name)) { if (file.size > 10 * 1024 * 1024) throw new Error('Tệp phải nhỏ hơn hoặc bằng 10 MB.'); rows = parseCsv(await readCsvFileText(file)); }
        else throw new Error('Chỉ hỗ trợ tệp .xlsx hoặc .csv UTF-8 / UTF-16LE.');
        importRows = normalizeImport(rows); importFileName = file.name;
        var valid = importRows.filter(function (x) { return !x.errors.length; }).length, bad = importRows.length - valid;
        if (box) box.innerHTML = '<div class="cards"><div class="card stat"><span>Tổng dòng</span><strong>' + importRows.length + '</strong></div><div class="card stat"><span>Hợp lệ</span><strong>' + valid + '</strong></div><div class="card stat"><span>Cần bỏ qua / sửa</span><strong>' + bad + '</strong></div></div><div class="tablewrap"><table><thead><tr><th>Dòng</th><th>Mã</th><th>Họ tên</th><th>Kết quả kiểm tra</th></tr></thead><tbody>' + importRows.slice(0, 30).map(function (x) { return '<tr><td>' + x.rowNumber + '</td><td>' + safe(x.member.id || '') + '</td><td>' + safe(x.member.name || '') + '</td><td>' + (x.errors.length ? '<span class="pill red">' + safe(x.errors.join('; ')) + '</span>' : '<span class="pill green">Hợp lệ</span>') + '</td></tr>'; }).join('') + '</tbody></table></div>' + (importRows.length > 30 ? '<p class="muted small">Chỉ hiển thị 30 dòng đầu để xem trước; vẫn kiểm tra toàn bộ ' + importRows.length + ' dòng.</p>' : '');
        if (btn) btn.disabled = valid === 0; if (importRows.length > 500) { if (btn) btn.disabled = true; notify('Tệp có hơn 500 hồ sơ; hãy chia thành nhiều tệp nhỏ.'); }
      } catch (e) { importRows = []; if (box) box.textContent = 'Không đọc được tệp: ' + e.message; if (btn) btn.disabled = true; }
    });
  };
  window.v1413ImportExcel = function () {
    if (!canBch() || !(typeof can === 'function' && can('members_edit'))) return notify('Không có quyền nhập danh sách.');
    var valid = importRows.filter(function (x) { return !x.errors.length; });
    if (!valid.length) return notify('Không có dòng hợp lệ để nhập.');

    // Snapshot trước khi ghi: không báo thành công nếu localStorage bị đầy hoặc save() thất bại.
    var oldMembers = arr('members').slice();
    var oldBookHistory = arr('bookEntryHistory').slice();
    var oldAudit = Array.isArray(db.audit) ? db.audit.slice() : [];
    var added = 0;
    valid.forEach(function (x) {
      var m = x.member;
      arr('members').push({ id: m.id, name: m.name, birth: m.birth || '', gender: m.gender || '', group: m.group || '', joined: m.joined || 'Đang xác minh', status: m.status || 'Đang sinh hoạt', joinDate: m.joinDate || '', phone: m.phone || '', email: m.email || '', address: m.address || '', education: m.education || '', occupation: m.occupation || '', facebook: m.facebook || '', admissionPlace: m.admissionPlace || '', admissionDecision: m.admissionDecision || '', parents: m.parents || '', cccd: m.cccd || '', notes: m.notes || '', personalNote: m.personalNote || '', extra: m.extra || '', kind: m.kind ? (headerKey(m.kind).indexOf('thanhnien') >= 0 ? 'Thanh niên' : 'Đoàn viên') : (headerKey(m.joined || '').indexOf('daketnap') >= 0 ? 'Đoàn viên' : 'Thanh niên') });
      added++;
    });
    var nowText = typeof now === 'function' ? now() : new Date().toISOString();
    var actorText = typeof actor === 'function' ? actor() : (typeof currentRole !== 'undefined' ? currentRole : 'Người dùng demo');
    arr('bookEntryHistory').push({ id: 'BH' + Date.now() + Math.random().toString(36).slice(2, 6), entryId: '', action: 'Nhập danh sách đoàn viên Excel', oldValue: '', newValue: importFileName + ' · ' + added + ' hồ sơ', performedBy: actorText, performedAt: nowText, reason: '' });
    db.audit = Array.isArray(db.audit) ? db.audit : [];
    db.audit.push({ time: typeof fmtDT === 'function' ? fmtDT(nowText) : nowText, actor: actorText, role: typeof currentRole !== 'undefined' ? currentRole : '', action: 'Nhập danh sách đoàn viên Excel', target: importFileName + ' · ' + added + ' hồ sơ' });

    if (save() === false) {
      db.members = oldMembers;
      db.bookEntryHistory = oldBookHistory;
      db.audit = oldAudit;
      return notify('Không lưu được dữ liệu nhập Excel. Đã hoàn tác; bạn vẫn có thể kiểm tra và thử nhập lại.');
    }
    importRows = [];
    closeModal();
    render();
    notify('Đã nhập ' + added + ' hồ sơ hợp lệ. Các dòng trùng hoặc lỗi được bỏ qua.');
  };
  var oldMembersPage = window.membersPage;
  if (typeof oldMembersPage === 'function') {
    window.membersPage = function () {
      var html = oldMembersPage.apply(this, arguments);
      if (!(typeof can === 'function' && can('members_edit'))) return String(html);
      return String(html).replace(/(<button\b[^>]*onclick=["']exportMembers\(\)["'][^>]*>[\s\S]*?<\/button>)/, '$1<button class="btn" type="button" onclick="v1413OpenExcelImport()">↑ Nhập Excel</button>');
    };
    try { membersPage = window.membersPage; } catch (e) {}
  }

  /* ---------- Bản đồ số: đã chuyển sang src/js/map/91-v1423-map.js (V1423). Giữ hai hàm ủy quyền để hook render bên dưới vẫn chạy. ---------- */
  function mapPage() { return window.v1423Map ? window.v1423Map.page() : ''; }
  function renderMap() { if (window.v1423Map) window.v1423Map.render(); }

  /* ---------- Bảng điều hành: mở rộng dashboard cũ, không thay thế dashboard ---------- */
  var oldDashboard = window.dashboardPage;
  if (typeof oldDashboard === 'function') {
    window.dashboardPage = function () {
      var base = oldDashboard.apply(this, arguments), req = arr('requests'), pending = req.filter(function (x) { return ['Chờ duyệt', 'Chờ tiếp nhận'].includes(x.status || 'Chờ duyệt'); });
      var taskDue = arr('tasks').filter(function (t) { var d = t.due || (t.dueAt || '').slice(0, 10); return d && d < todayLocal() && t.status !== 'Hoàn thành'; });
      var upcoming = arr('activities').filter(function (a) { return a.date && a.date >= todayLocal() && !['Đã hoàn thành', 'Hoàn thành'].includes(a.status); }).sort(function (a, b) { return a.date.localeCompare(b.date); }).slice(0, 4);
      var extra = '<section class="panel v1413-exec-panel"><div class="panelhead"><h2>Bàn làm việc điều hành</h2><span class="muted small">Tổng hợp từ dữ liệu dùng chung</span></div><div class="cards">' +
        (canBch() ? '<div class="card stat"><span>Yêu cầu chờ xử lý</span><strong>' + pending.length + '</strong><div class="trend">Cập nhật hồ sơ, điểm danh và yêu cầu khác</div></div>' : '<div class="card stat"><span>Yêu cầu của tôi đang chờ</span><strong>' + requestMine().filter(function (x) { return ['Chờ duyệt', 'Chờ tiếp nhận'].includes(x.status || 'Chờ duyệt'); }).length + '</strong><div class="trend">Theo dõi tại Hồ sơ & lịch sử tham gia</div></div>') +
        '<div class="card stat"><span>Nhiệm vụ quá hạn</span><strong>' + (canBch() ? taskDue.length : '—') + '</strong><div class="trend">Không tính nhiệm vụ đã hoàn thành</div></div><div class="card stat"><span>Địa điểm bản đồ</span><strong>' + arr('mapPoints').filter(function (p) { return p.status === 'Đã công khai' || canBch(); }).length + '</strong><div class="trend">Điểm hoạt động / công trình thanh niên</div></div></div>' +
        '<div class="grid2"><div><h3>Việc cần lưu ý</h3>' + (canBch() ? (pending.length ? '<div class="v1413-list">' + pending.slice(0, 4).map(function (r) { return '<div><b>' + safe(r.memberName || 'Đoàn viên') + '</b><small>' + safe(r.type || 'Yêu cầu') + ' · ' + safe(r.createdAt || '') + '</small></div>'; }).join('') + '</div>' : '<p class="muted small">Không có yêu cầu đang chờ.</p>') : '<p class="muted small">Mở Hồ sơ & lịch sử tham gia để kiểm tra yêu cầu và lịch của bạn.</p>') + '</div><div><h3>Hoạt động sắp tới</h3>' + (upcoming.length ? upcoming.map(function (a) { return '<div class="v1413-upcoming"><b>' + safe(a.name) + '</b><small>' + safe(fmtDate(a.date)) + ' · ' + safe(a.place || 'Chưa có địa điểm') + '</small></div>'; }).join('') : '<p class="muted small">Chưa có hoạt động sắp tới.</p>') + '</div></div><div class="toolbar"><button class="btn" onclick="showPage(\'mydesk\')">Hồ sơ & lịch sử tham gia</button><button class="btn" onclick="showPage(\'map\')">Bản đồ số</button>' + (canBch() ? '<button class="btn" onclick="showPage(\'requests\')">Hộp yêu cầu</button>' : '') + '</div></section>';
      return base + extra;
    };
    try { dashboardPage = window.dashboardPage; } catch (e) {}
  }

  /* ---------- Đăng xuất các phiên khác: không làm mất phiên hiện tại ---------- */
  window.v1413LogoutOthers = async function () {
    if (!window.v1408 || !window.v1408.logoutOthers) return notify('Tính năng này cần kết nối máy chủ và tài khoản đăng nhập thật.');
    if (!confirm('Đăng xuất tài khoản này khỏi tất cả thiết bị khác? Thiết bị hiện tại vẫn được giữ đăng nhập.')) return;
    try { var r = await window.v1408.logoutOthers(); notify('Đã kết thúc ' + Number(r.removed || 0) + ' phiên trên thiết bị khác.'); }
    catch (e) { notify('Không đăng xuất được: ' + e.message); }
  };

  /* ---------- Wrapper render / showPage cho 2 trang mới ---------- */
  var priorRender = window.render;
  window.render = function () {
    var result;
    try {
      ensureNav();
      // The legacy renderer has no entries for these two new pages; render them directly.
      if (page === 'mydesk' || page === 'map') {
        var target = $('#content');
        if (target) {
          $('#crumb').textContent = page === 'mydesk' ? 'Hồ sơ & lịch sử tham gia' : 'Bản đồ số';
          target.innerHTML = page === 'mydesk' ? mydeskPage() : mapPage();
          if (page === 'map') renderMap();
          if (window.v1408ResolveDrive) setTimeout(window.v1408ResolveDrive, 30);
        }
      } else result = priorRender.apply(this, arguments);
      $$('input[type="radio"],input[type="checkbox"]').forEach(function (input) { var label = input.closest('label'); if (label) label.classList.toggle('v1413-answer-selected', !!input.checked); });
    } catch (e) { console.error('[V1413 render]', e); if (page !== 'mydesk' && page !== 'map') throw e; }
    return result;
  };
  try { render = window.render; } catch (e) {}
  var priorShow = window.showPage;
  window.showPage = function (p) {
    if (['mydesk', 'map'].indexOf(p) >= 0) {
      if (['Bí thư', 'Phó Bí thư', 'Ủy viên BCH', 'Đoàn viên'].indexOf(currentRole) < 0) return notify('Bạn cần đăng nhập để mở khu vực này.');
    }
    return priorShow.apply(this, arguments);
  };
  try { showPage = window.showPage; } catch (e) {}

  /* ---------- UI fixes yêu cầu trước: thanh điều hướng xanh, radio chọn dạng thẻ, tổng thu/chi ---------- */
  var css = document.createElement('style'); css.id = 'v1413-style'; css.textContent = [
    ':root{--v1413-blue:#004aad;--v1413-blue-soft:#eaf2ff}',
    '.sidebar{background:#004aad!important;color:#fff!important}',
    '.nav{scrollbar-color:rgba(255,255,255,.5) transparent!important}',
    '.nav button,.nav .nav-item{color:#fff!important;border-radius:10px!important}',
    '.nav button:hover,.nav .nav-item:hover,.nav button.active,.nav .nav-item.active{background:rgba(255,255,255,.17)!important;color:#fff!important;box-shadow:inset 3px 0 0 #9ec5ff!important}',
    '.navlabel,.navlabel-extra{color:#dbeafe!important}',
    '.v1409-account{display:block!important;flex:0 0 auto!important;min-width:max-content!important;visibility:visible!important;opacity:1!important}',
    '.v1409-account .nav-group-items{display:grid!important;gap:4px!important}',
    '.v1409-account .nav-item{display:flex!important;align-items:center!important;white-space:nowrap!important}',
    '.finance-grid{table-layout:auto!important;width:100%!important;min-width:620px!important}',
    '.finance-grid tfoot th{white-space:normal!important;overflow-wrap:anywhere!important;word-break:normal!important;font-weight:800!important}',
    '.finance-income-table tfoot th[colspan="3"]{width:220px!important;min-width:220px!important;white-space:normal!important;text-align:right!important}',
    '.finance-expense-table tfoot th[colspan="2"]{width:220px!important;min-width:220px!important;white-space:normal!important;text-align:right!important}',
    '.finance-income-wrap,.finance-expense-wrap{width:100%;max-width:100%;overflow-x:auto!important}',
    '.finance-grid tfoot th#financeIncomeFoot,.finance-grid tfoot th#financeExpenseFoot{white-space:nowrap!important;text-align:right!important;font-variant-numeric:tabular-nums!important}',
    '.survey-option,.v1411opt label,.v1411q label,.library-question label{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1.5px solid #d4deec;border-radius:11px;background:#fff;transition:all .15s ease}',
    '.v1413-answer-selected{border-color:#004aad!important;background:#eaf2ff!important;box-shadow:0 0 0 2px rgba(0,74,173,.12)!important}',
    '.v1413-answer-selected input{accent-color:#004aad!important}',
    'input[type="radio"],input[type="checkbox"]{accent-color:#004aad}',
    '.v1413-quick-actions{display:flex;gap:9px;flex-wrap:wrap}',
    '.v1413-agenda{display:grid;gap:8px}.v1413-agenda-row{display:flex;align-items:center;gap:12px;padding:10px 0;border-bottom:1px solid var(--line)}.v1413-agenda-row:last-child{border-bottom:0}',
    '.v1413-agenda-date{flex:0 0 58px;text-align:center;border-radius:10px;padding:7px;background:#eaf2ff;color:#004aad}.v1413-agenda-date b{display:block;font-size:20px;line-height:1.1}.v1413-agenda-date small{font-size:10px}',
    '.v1413-agenda-main{flex:1;min-width:0}.v1413-agenda-main b,.v1413-agenda-main small{display:block}.v1413-agenda-main small{color:var(--muted);overflow-wrap:anywhere}',
    '.v1413-ach-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px}.v1413-ach{border:1px solid #dce7f5;border-radius:12px;padding:13px;display:grid;gap:6px;background:#f8fbff}.v1413-ach span{font-size:11px;color:#004aad;font-weight:700}.v1413-ach small{color:var(--muted)}',
    '.v1413-member-card{display:grid;grid-template-columns:64px minmax(0,1fr) 190px;gap:14px;align-items:center;border:1px solid #d7e5fb;border-radius:14px;padding:14px;background:linear-gradient(120deg,#f8fbff,#fff)}.v1413-member-avatar{width:58px;height:58px;border-radius:16px;background:#dbeafe;color:#004aad;display:grid;place-items:center;font-size:24px;font-weight:800;overflow:hidden}.v1413-member-avatar img{width:100%;height:100%;object-fit:cover}.v1413-member-card b,.v1413-member-card small{display:block}.v1413-member-card small{color:var(--muted);font-size:12px;overflow-wrap:anywhere}.v1413-qr-placeholder{min-height:120px;display:grid;place-items:center;color:var(--muted);font-size:12px;text-align:center}.v1413-qr-placeholder img{max-width:100%;height:auto}',
    '.v1413-profile-request-head{display:grid;grid-template-columns:118px 1fr;gap:18px;align-items:center;margin-bottom:18px;padding:14px;background:#f7faff;border:1px solid #dce8fb;border-radius:13px}.v1413-avatar-upload{display:grid;gap:7px;justify-items:center}.v1413-avatar-preview{width:96px;height:96px;border-radius:18px;background:#eaf2ff;color:#004aad;display:grid;place-items:center;overflow:hidden;font-size:28px;font-weight:800}.v1413-avatar-preview img{width:100%;height:100%;object-fit:cover}.v1413-profile-request-head h3{margin:0 0 5px}.v1413-diff{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:9px;margin:12px 0}.v1413-diff>div{padding:9px;border:1px solid var(--line);border-radius:9px}.v1413-diff small,.v1413-diff b{display:block;overflow-wrap:anywhere}',
    '.v1413-map{width:100%;height:430px;border-radius:12px;z-index:1}.v1413-map-empty-note{padding:10px 12px;margin-top:8px;border-radius:10px;background:#eff6ff;color:#1e40af;font-size:13px}.v1413-pin{background:none;border:0}.v1413-map-legend{display:flex;gap:14px;flex-wrap:wrap;margin-top:10px;color:var(--muted);font-size:12px}.v1413-map-legend span:nth-child(1){color:#004aad}.v1413-map-legend span:nth-child(2){color:#16834a}.v1413-map-legend span:nth-child(3){color:#c17b13}',
    '.v1413-scanner-frame{position:relative;overflow:hidden;background:#071426;border-radius:14px;min-height:230px;aspect-ratio:4/3}.v1413-scanner-frame video{width:100%;height:100%;object-fit:cover;display:block}.v1413-scan-guide{position:absolute;left:18%;top:15%;width:64%;height:70%;border:3px solid #60a5fa;border-radius:16px;box-shadow:0 0 0 999px rgba(0,0,0,.12) inset;pointer-events:none}.v1413-member-scan{display:flex;gap:14px;align-items:center;margin-bottom:12px}.v1413-list{display:grid;gap:7px}.v1413-list>div,.v1413-upcoming{padding:8px 0;border-bottom:1px solid var(--line)}.v1413-list b,.v1413-list small,.v1413-upcoming b,.v1413-upcoming small{display:block}.v1413-list small,.v1413-upcoming small{font-size:12px;color:var(--muted)}.v1413-exec-panel{margin-top:18px}.v1413-import-preview{margin-top:12px;max-height:360px;overflow:auto}.v1413-import-preview .cards{grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:12px}.v1413-import-preview .stat{padding:10px}.v1413-import-preview .stat strong{font-size:22px;margin:4px 0}',
    '@media(max-width:720px){.v1413-member-card{grid-template-columns:54px minmax(0,1fr);}.v1413-member-card #v1413MyQr{grid-column:1/-1}.v1413-map{height:330px}.v1413-profile-request-head{grid-template-columns:1fr;text-align:center}.v1413-import-preview .cards{grid-template-columns:repeat(3,minmax(0,1fr))}.nav .v1409-account{min-width:max-content!important}.nav .v1409-account .nav-item{font-size:10px!important;padding:6px 8px!important}.finance-grid tfoot th{font-size:11px!important;padding:7px 4px!important}.finance-grid tfoot th[colspan]{text-align:right!important}}'
  ].join(''); document.head.appendChild(css);

  /* Ensure account actions survive responsive navigation changes and rerenders. */
  function reensure() { ensureNav(); var acc = window.v1409Account; if (acc && $('#nav') && !$('#logoutBtn')) { var sec = document.createElement('section'); sec.className = 'nav-group v1409-account'; sec.innerHTML = '<div class="nav-group-items"><button type="button" class="nav-item" id="pwBtn">🔑 Đổi mật khẩu</button><button type="button" class="nav-item" id="logoutBtn">⎋ Đăng xuất</button></div>'; $('#nav').appendChild(sec); $('#pwBtn').onclick = function () { acc.password(); }; $('#logoutBtn').onclick = function () { acc.logout(); }; } }
  reensure();
  try { new MutationObserver(function () { reensure(); }).observe($('#nav') || document.body, { childList: true }); } catch (e) {}
  window.addEventListener('resize', reensure);

  // Mark the chosen full answer card as a rectangle, not a small circular ring.
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t || !/^(radio|checkbox)$/i.test(t.type || '')) return;
    if (t.type === 'radio' && t.name) $$('input[type="radio"][name="' + CSS.escape(t.name) + '"]').forEach(function (x) { var l = x.closest('label'); if (l) l.classList.toggle('v1413-answer-selected', x.checked); });
    else { var l2 = t.closest('label'); if (l2) l2.classList.toggle('v1413-answer-selected', t.checked); }
  });

  // Initial arrays for local/demo mode; Apps Script snapshot also receives the new collection.
  arr('mapPoints'); arr('memberHistory'); arr('requests');
  setTimeout(reensure, 100); setTimeout(reensure, 700);
})();

