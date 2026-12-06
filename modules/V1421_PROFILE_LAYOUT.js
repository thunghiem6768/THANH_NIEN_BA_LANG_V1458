
/* V1421 PROFILE LAYOUT
 * Mục tiêu:
 * - Hồ sơ đoàn viên theo bố cục 3 cột giống mẫu người dùng cung cấp.
 * - Giữ lịch sử tham gia theo từng buổi ở phía dưới.
 * - (V1423: hiển thị lại Họ tên bố/mẹ; V1425: bỏ Người liên hệ khẩn cấp theo yêu cầu.)
 * - Gỡ các nhãn/banner xem trước khỏi giao diện; giới hạn kỹ thuật vẫn ghi trong tài liệu.
 * - Không thay đổi schema, không xóa dữ liệu cũ, không kết nối backend.
 */
(function () {
  'use strict';
  if (window.__BALANG_V1421_PROFILE_LAYOUT__) return;
  window.__BALANG_V1421_PROFILE_LAYOUT__ = true;

  function arr(v) { return Array.isArray(v) ? v : []; }
  function database() {
    try { return typeof db !== 'undefined' && db && typeof db === 'object' ? db : (window.db || {}); }
    catch (_) { return window.db || {}; }
  }
  function role() {
    try { return String(typeof currentRole !== 'undefined' ? currentRole : (window.currentRole || '')); }
    catch (_) { return String(window.currentRole || ''); }
  }
  function esc(value) {
    var s = value == null ? '' : String(value);
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function text(value) { return value == null ? '' : String(value).trim(); }
  function first(obj, keys) {
    for (var i = 0; i < keys.length; i++) {
      var v = obj && obj[keys[i]];
      if (v != null && String(v).trim() !== '') return v;
    }
    return '';
  }
  function dateText(value) {
    if (!value) return '—';
    var raw = String(value).trim();
    var m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return String(m[3]).padStart(2, '0') + '-' + String(m[2]).padStart(2, '0') + '-' + m[1];
    try { return typeof fmt === 'function' ? String(fmt(value)) : raw; }
    catch (_) { return raw; }
  }
  function dateTimeText(value) {
    if (!value) return '—';
    var raw = String(value).trim(), d = new Date(raw);
    if (/T|\d{2}:\d{2}/.test(raw) && !isNaN(d.getTime())) {
      return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' ' +
        String(d.getDate()).padStart(2, '0') + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + d.getFullYear();
    }
    return dateText(value);
  }
  function safePhoto(member) {
    var src = text(first(member, ['photo', 'avatar', 'photoUrl', 'avatarUrl']));
    if (/^data:image\/(?:png|jpe?g|webp|gif);base64,/i.test(src)) return src;
    if (/^https:\/\//i.test(src)) return src;
    return '';
  }
  function statusPill(value) {
    var s = text(value) || '—';
    try { return typeof pill === 'function' ? pill(s) : '<span class="v1420-status">' + esc(s) + '</span>'; }
    catch (_) { return '<span class="v1420-status">' + esc(s) + '</span>'; }
  }
  function listFor(key) { var d = database(); return arr(d[key]); }
  function canViewMembers() { try { return typeof can === 'function' ? !!can('members_view') : role() === 'Bí thư'; } catch (_) { return role() === 'Bí thư'; } }
  function canEditMembers() { try { return typeof can === 'function' ? !!can('members_edit') : role() === 'Bí thư'; } catch (_) { return role() === 'Bí thư'; } }
  function memberRole() { return role() === 'Đoàn viên' || role() === 'Thanh niên'; }
  // Preserve V1419 privacy rule: every non-Secretary profile page is personal-only.
  function personalPageRole() { return role() !== 'Bí thư'; }

  function ownRecord(member) { try { var x = typeof window.demoMember === 'function' ? window.demoMember() : null; return !!(x && member && String(x.id) === String(member.id)); } catch (_) { return false; } }
  function profileFields(member) {
    var kind = text(first(member, ['kind', 'type'])) || (text(first(member, ['joined', 'joinStatus', 'unionStatus'])).indexOf('Đã kết nạp') === 0 ? 'Đoàn viên' : 'Thanh niên');
    var education = first(member, ['education', 'school', 'educationLevel']);
    var occupation = first(member, ['occupation', 'job', 'workplace', 'studyPlace']);
    var canId = role() === 'Bí thư' || ownRecord(member);
    var acct = first(member, ['accountId']);
    if (acct) { var ac = arr(database().accounts).filter(function (x) { return String(x.id) === String(acct); })[0]; acct = ac ? (ac.id + ' — ' + (ac.name || ac.username || '')) : acct; }
    /* Thứ tự đúng như mẫu người dùng; hai mục cuối (Tài khoản liên kết, Số CCCD) là mục bổ sung, chỉ hiện với Bí thư / chính chủ. */
    var fields = [
      ['Họ và tên', first(member, ['name', 'fullName'])],
      ['Mã hồ sơ', first(member, ['id', 'memberId', 'code'])],
      ['Ngày sinh', dateText(first(member, ['birth', 'birthDate', 'dob']))],
      ['Giới tính', first(member, ['gender'])],
      ['Địa chỉ', first(member, ['address'])],
      ['Họ tên bố/mẹ', first(member, ['parents', 'parentName'])],
      ['Đội dân cư', first(member, ['group', 'residentialGroup', 'team'])],
      ['Loại hồ sơ', kind],
      ['Tình trạng sinh hoạt', first(member, ['status', 'activityStatus'])],
      ['Tình trạng kết nạp Đoàn', first(member, ['joined', 'joinStatus', 'unionStatus'])],
      ['Ngày vào Đoàn', dateText(first(member, ['joinDate', 'unionDate']))],
      ['Nơi kết nạp', first(member, ['admissionPlace', 'joinPlace'])],
      ['Số quyết định kết nạp', first(member, ['admissionDecision', 'joinDecisionNo', 'decisionNo'])],
      ['Số điện thoại', first(member, ['phone', 'mobile'])],
      ['Email', first(member, ['email'])],
      ['Link Facebook', first(member, ['facebook', 'facebookUrl'])],
      ['Trình độ / học vấn', education],
      ['Nghề nghiệp / nơi học tập, làm việc', occupation],
      ['Ghi chú', first(member, ['notes', 'note'])],
      ['Thông tin bổ sung', first(member, ['extra', 'additionalInfo'])],
      ['Ghi chú cá nhân', first(member, ['personalNote'])],
      ['Ngày tạo hồ sơ', dateTimeText(first(member, ['createdAt', 'createdDate']))],
      ['Cập nhật hồ sơ lần cuối', dateTimeText(first(member, ['updatedAt', 'modifiedAt', 'lastUpdatedAt']))]
    ];
    if (role() === 'Bí thư') fields.push(['Tài khoản liên kết', acct]);
    if (canId && window.v1426CccdOn && window.v1426CccdOn()) fields.push(['Số CCCD', first(member, ['cccd'])]);
    return fields;
  }
  function renderField(label, value) {
    var v = text(value) || '—';
    var content = esc(v);
    if (v !== '—' && (label === 'Số điện thoại' || label === 'SĐT người liên hệ') && /^[+0-9 ()-]{6,}$/.test(v)) content = '<a href="tel:' + esc(v) + '">' + esc(v) + '</a>';
    else if (v !== '—' && label === 'Email' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) content = '<a href="mailto:' + esc(v) + '">' + esc(v) + '</a>';
    else if (v !== '—' && label === 'Link Facebook' && /^(https?:\/\/|www\.)/i.test(v)) {
      var href = /^www\./i.test(v) ? 'https://' + v : v;
      content = '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(v) + '</a>';
    }
    return '<div class="v1420-profile-item"><span class="v1420-profile-label">' + esc(label) + '</span><strong class="v1420-profile-value">' + content + '</strong></div>';
  }
  function profileSheet(member, title) {
    // title === false: modal đã có tiêu đề ở modalhead, không lặp lại tiêu đề bên trong.
    var heading = title === false ? '' : '<div class="v1420-profile-sheet-head"><h2>' + esc(title || ('Hồ sơ: ' + (member.name || 'Đoàn viên'))) + '</h2></div>';
    return '<section class="v1420-profile-sheet">' + heading + '<div class="v1420-profile-grid">' + profileFields(member).map(function (x) { return renderField(x[0], x[1]); }).join('') + '</div></section>';
  }

  function attendanceHistory(member) {
    var d = database(), mid = text(member.id), activities = arr(d.activities), sessions = arr(d.sessions), attendance = arr(d.attendance).filter(function (r) { return text(r.memberId) === mid; }), requests = arr(d.requests).filter(function (r) { return text(r.memberId) === mid && /điều chỉnh điểm danh/i.test(text(r.type)); });
    var rows = [], used = Object.create(null);
    function latestRequest(activityId, sessionId) {
      return requests.filter(function (r) {
        return text(r.activityId) === text(activityId) && (!sessionId || !r.sessionId || text(r.sessionId) === text(sessionId));
      }).sort(function (a, b) { return text(b.createdAt || b.date).localeCompare(text(a.createdAt || a.date)); })[0] || null;
    }
    function pushRow(activity, session, record, response) {
      var aid = text(activity && activity.id), sid = text(session && session.id || record && record.sessionId), rid = text(record && record.id);
      var key = aid + '|' + (sid || (rid ? 'record:' + rid : 'activity'));
      if (used[key]) return;
      used[key] = true;
      var req = latestRequest(aid, sid);
      var sessionName = first(session, ['title', 'name', 'sessionName']) || (sid ? 'Buổi ' + sid : 'Toàn hoạt động');
      var day = first(session, ['date', 'startDate', 'startAt']) || first(record, ['date', 'checkedAt', 'createdAt']) || first(activity, ['date', 'startDate']);
      var time = first(session, ['time', 'startTime', 'start']) || first(record, ['time']) || first(activity, ['time']);
      rows.push({
        date: day,
        html: '<tr>' +
          '<td data-label="Hoạt động"><b>' + esc(first(activity, ['name', 'title']) || 'Hoạt động đã lưu') + '</b><small>' + esc(aid) + '</small></td>' +
          '<td data-label="Buổi">' + esc(sessionName) + '</td>' +
          '<td data-label="Ngày giờ">' + esc(dateText(day)) + (time ? '<small>' + esc(time) + '</small>' : '') + '</td>' +
          '<td data-label="Phản hồi">' + statusPill(response || 'Chưa phản hồi') + '</td>' +
          '<td data-label="Điểm danh">' + statusPill(record && record.status || 'Chưa điểm danh') + '</td>' +
          '<td data-label="Trễ (phút)">' + esc(record && record.lateMinutes != null ? record.lateMinutes : '—') + '</td>' +
          '<td data-label="Yêu cầu điều chỉnh">' + statusPill(req && (req.status || req.requestStatus) || '—') + '</td>' +
          '<td data-label="Lý do / ghi chú">' + esc(record && record.reason || req && req.reason || '—') + '</td>' +
          '</tr>'
      });
    }

    activities.forEach(function (activity) {
      var attendeeMap = activity.attendees || {};
      var response = attendeeMap[mid];
      var hasResponse = Object.prototype.hasOwnProperty.call(attendeeMap, mid);
      var records = attendance.filter(function (r) { return text(r.activityId) === text(activity.id); });
      var sessionsForActivity = sessions.filter(function (s) { return text(s.activityId) === text(activity.id); });
      var hasRequest = requests.some(function (r) { return text(r.activityId) === text(activity.id); });
      if (!hasResponse && !records.length && !hasRequest) return;
      if (sessionsForActivity.length) {
        sessionsForActivity.forEach(function (session) {
          var record = records.find(function (r) { return text(r.sessionId) === text(session.id); }) || null;
          if (record || hasResponse || requests.some(function (r) { return text(r.activityId) === text(activity.id) && text(r.sessionId) === text(session.id); })) pushRow(activity, session, record, response);
        });
        records.filter(function (r) { return !r.sessionId || !sessionsForActivity.some(function (s) { return text(s.id) === text(r.sessionId); }); }).forEach(function (record) {
          pushRow(activity, null, record, response);
        });
      } else if (records.length) {
        records.forEach(function (record) { pushRow(activity, null, record, response); });
      } else {
        pushRow(activity, null, null, response);
      }
    });
    // Keep historical attendance even when the related activity was archived/deleted.
    attendance.forEach(function (record) {
      if (rows.some(function (row) { return row.html.indexOf('>' + esc(text(record.activityId)) + '</small>') >= 0; })) return;
      var activity = activities.find(function (a) { return text(a.id) === text(record.activityId); }) || { id: record.activityId, name: 'Hoạt động đã lưu' };
      var session = sessions.find(function (s) { return text(s.id) === text(record.sessionId); }) || null;
      pushRow(activity, session, record, '—');
    });
    rows.sort(function (a, b) { return text(b.date).localeCompare(text(a.date)); });
    return rows;
  }

  function profileHero(member) {
    var name = text(first(member, ['name', 'fullName'])) || 'Đoàn viên';
    var photo = safePhoto(member), initials = name.trim().split(/\s+/).pop().charAt(0).toUpperCase();
    var status = text(first(member, ['status', 'activityStatus'])) || 'Chưa cập nhật tình trạng';
    var kind = text(first(member, ['kind', 'type'])) || 'Đoàn viên / thanh niên';
    return '<section class="v1432-profile-hero"><div class="v1432-profile-avatar">' +
      (photo ? '<img src="' + esc(photo) + '" alt="Ảnh đại diện ' + esc(name) + '">' : '<span>' + esc(initials || 'Đ') + '</span>') +
      '</div><div class="v1432-profile-identity"><span class="v1432-profile-eyebrow">HỒ SƠ ĐOÀN VIÊN</span><h2>' + esc(name) + '</h2><p>' + esc(text(member.id) || 'Chưa có mã hồ sơ') + ' · ' + esc(text(member.group) || 'Chưa cập nhật đội dân cư') + '</p><div class="v1432-profile-tags"><span>' + esc(kind) + '</span><span>' + esc(status) + '</span></div></div></section>';
  }

  function memberLifecycle(member) {
    var d = database(), mid = text(member.id), rows = [];
    arr(d.memberHistory).filter(function (x) { return text(x.memberId) === mid; }).forEach(function (x) {
      var detail = first(x, ['detail', 'description', 'note']);
      if (detail && typeof detail === 'string' && detail.trim().charAt(0) === '{') {
        try {
          var parsed = JSON.parse(detail), bits = [];
          ['stage', 'fromUnit', 'toUnit', 'decisionNo', 'decisionDate'].forEach(function (k) { if (parsed[k]) bits.push(k === 'stage' ? 'Bước xử lý: ' + parsed[k] : (k === 'fromUnit' ? 'Đơn vị chuyển đi: ' : k === 'toUnit' ? 'Đơn vị chuyển đến: ' : k === 'decisionNo' ? 'Số quyết định: ' : 'Ngày quyết định: ') + parsed[k]); });
          detail = bits.join(' · ') || 'Đã ghi nhận thay đổi hồ sơ';
        } catch (_) {}
      }
      rows.push({ date: first(x, ['at', 'createdAt', 'date']), type: first(x, ['action', 'type']) || 'Cập nhật hồ sơ', detail: detail || 'Có ghi nhận thay đổi hồ sơ.', by: first(x, ['by', 'createdBy']) });
    });
    arr(d.memberMovements).filter(function (x) { return text(x.memberId) === mid; }).forEach(function (x) {
      var detail = [];
      if (x.stage) detail.push('Bước xử lý: ' + x.stage);
      if (x.fromUnit) detail.push('Đơn vị chuyển đi: ' + x.fromUnit);
      if (x.toUnit) detail.push('Đơn vị chuyển đến: ' + x.toUnit);
      if (x.decisionNo) detail.push('Số quyết định: ' + x.decisionNo);
      if (x.decisionDate) detail.push('Ngày quyết định: ' + dateText(x.decisionDate));
      if (x.note) detail.push(x.note);
      rows.push({ date: first(x, ['updatedAt', 'createdAt', 'date']), type: x.type || 'Biến động sinh hoạt', detail: detail.join(' · ') || 'Đã ghi nhận hồ sơ biến động.', by: first(x, ['createdBy', 'updatedBy']) });
    });
    rows.sort(function (a, b) { return text(b.date).localeCompare(text(a.date)); });
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Quá trình công tác Đoàn và biến động hồ sơ</h2><p>Các lần cập nhật, kết nạp, chuyển sinh hoạt và trưởng thành Đoàn đã được ghi nhận.</p></div><span>' + rows.length + ' mốc</span></div>' +
      (rows.length ? '<ol class="v1432-timeline">' + rows.map(function (r) { return '<li><span class="v1432-timeline-dot"></span><div><div class="v1432-timeline-top"><b>' + esc(r.type) + '</b><time>' + esc(dateTimeText(r.date)) + '</time></div><p>' + esc(r.detail) + '</p>' + (r.by ? '<small>Người ghi nhận: ' + esc(r.by) + '</small>' : '') + '</div></li>'; }).join('') + '</ol>' : '<div class="v1420-empty">Chưa có lịch sử biến động hồ sơ.</div>') + '</section>';
  }

  function memberDocuments(member) {
    var docs = arr(database().NEW07).filter(function (x) { return text(x.memberId).split(' · ')[0] === text(member.id); });
    docs.sort(function (a, b) { return text(b.date || b.createdAt).localeCompare(text(a.date || a.createdAt)); });
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Giấy tờ và quyết định liên quan</h2><p>Tổng hợp giấy tờ đã được liên kết với hồ sơ đoàn viên.</p></div><span>' + docs.length + ' giấy tờ</span></div>' +
      (docs.length ? '<div class="v1432-document-list">' + docs.map(function (x) { return '<article><div><b>' + esc(x.type || 'Giấy tờ đoàn viên') + '</b><small>' + esc(x.docNo || 'Chưa có số hiệu') + ' · ' + esc(dateText(x.date)) + (x.issuer ? ' · ' + esc(x.issuer) : '') + '</small></div>' + statusPill(x.status || 'Chưa xác minh') + '</article>'; }).join('') + '</div>' : '<div class="v1420-empty">Chưa có giấy tờ được liên kết với hồ sơ.</div>') + '</section>';
  }

  function personalCalendar(member) {
    var d = database(), mid = text(member.id), events = [];
    arr(d.activities).forEach(function (a) {
      if (/^(Đã hoàn thành|Hoàn thành)$/.test(text(a.status))) return;
      var target = text(a.notifyTarget || 'ALL'), ids = target === 'PICK' ? arr(a.notifyIds).map(String) : (target === 'REQ' ? arr(a.requiredMembers).map(String) : []);
      if ((target === 'PICK' || target === 'REQ') && ids.indexOf(mid) < 0) return;
      events.push({ date: first(a, ['date', 'startDate']), time: first(a, ['time', 'startTime']), title: first(a, ['name', 'title']) || 'Hoạt động', type: 'Hoạt động', status: a.status || 'Đang triển khai', detail: a.place || '' });
    });
    arr(d.tasks).filter(function (t) { return text(t.assigneeId || t.memberId) === mid || text(t.assignee) === text(member.name); }).forEach(function (t) {
      var dueAt = text(t.dueAt || '');
      events.push({ date: t.due || dueAt.slice(0, 10), time: t.dueTime || dueAt.slice(11, 16), title: t.name || 'Nhiệm vụ', type: 'Nhiệm vụ', status: t.status || 'Chưa thực hiện', detail: 'Người giao: ' + (t.assigner || t.assignedBy || 'BCH') });
    });
    var today = new Date(); today = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    events = events.filter(function (x) { return x.date && x.date >= today; }).sort(function (a, b) { return (a.date + ' ' + a.time).localeCompare(b.date + ' ' + b.time); }).slice(0, 12);
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Lịch cá nhân và nhiệm vụ</h2><p>Những hoạt động sắp tới và hạn nhiệm vụ được giao cho bạn.</p></div><span>' + events.length + ' mục</span></div>' +
      (events.length ? '<div class="v1432-agenda">' + events.map(function (e) { return '<article><div class="v1432-agenda-date"><b>' + esc(e.date.slice(8, 10)) + '</b><small>' + esc(e.date.slice(5, 7) + '/' + e.date.slice(0, 4)) + '</small></div><div class="v1432-agenda-main"><b>' + esc(e.title) + '</b><small>' + esc(e.type) + ' · ' + esc(e.time || 'Chưa có giờ') + (e.detail ? ' · ' + esc(e.detail) : '') + '</small></div>' + statusPill(e.status) + '</article>'; }).join('') + '</div>' : '<div class="v1420-empty">Chưa có lịch sắp tới hoặc nhiệm vụ được giao.</div>') + '</section>';
  }

  function personalAchievements(member) {
    var d = database(), mid = text(member.id), name = text(member.name);
    var items = arr(d.awards).filter(function (x) { return text(x.memberId) === mid || text(x.member || x.memberName || x.name) === name; }).map(function (x) { return { type: 'Khen thưởng', title: x.title || x.achievement || 'Khen thưởng', date: x.year || x.date, status: x.status || 'Đã ghi nhận' }; });
    items = items.concat(arr(d.certificates).filter(function (x) { return text(x.memberId) === mid || text(x.memberName) === name; }).map(function (x) { return { type: 'Giấy chứng nhận', title: x.title || 'Giấy chứng nhận', date: x.year || x.date, status: x.revoked ? 'Đã thu hồi' : 'Đã cấp' }; }));
    items = items.concat(arr(d.honours).filter(function (x) { return text(x.memberId) === mid || text(x.memberName || x.name) === name; }).map(function (x) { return { type: 'Vinh danh', title: x.title || x.achievement || 'Vinh danh', date: x.year || x.date, status: x.status || 'Đã ghi nhận' }; }));
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Thành tích và khen thưởng</h2><p>Các khen thưởng, giấy chứng nhận và nội dung vinh danh liên quan đến hồ sơ.</p></div><span>' + items.length + ' mục</span></div>' +
      (items.length ? '<div class="v1432-achievements">' + items.map(function (x) { return '<article><span>🏅 ' + esc(x.type) + '</span><b>' + esc(x.title) + '</b><small>' + esc(x.date || 'Chưa ghi ngày') + ' · ' + esc(x.status) + '</small></article>'; }).join('') + '</div>' : '<div class="v1420-empty">Chưa có thành tích được ghi nhận.</div>') + '</section>';
  }

  function myRequests(member) {
    var rows = arr(database().requests).filter(function (x) { return text(x.memberId || x.requesterId) === text(member.id); }).sort(function (a, b) { return text(b.createdAt || b.date).localeCompare(text(a.createdAt || a.date)); }).slice(0, 8);
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Yêu cầu của tôi</h2><p>Theo dõi các đề nghị đã gửi và phản hồi của Ban Chấp hành.</p></div><span>' + rows.length + ' gần đây</span></div>' +
      (rows.length ? '<div class="v1432-request-list">' + rows.map(function (x) { return '<article><div><b>' + esc(x.type || 'Yêu cầu') + '</b><small>' + esc(x.activityName || x.date || dateTimeText(x.createdAt)) + '</small>' + (x.reviewNote ? '<p>Phản hồi BCH: ' + esc(x.reviewNote) + '</p>' : '') + '</div>' + statusPill(x.status || 'Chờ duyệt') + '</article>'; }).join('') + '</div>' : '<div class="v1420-empty">Bạn chưa gửi yêu cầu nào.</div>') + '</section>';
  }

  function personalQuickActions() {
    var buttons = [];
    if (typeof window.v1413OpenAttendanceRequest === 'function') buttons.push('<button type="button" class="btn" onclick="v1413OpenAttendanceRequest()">Giải trình điểm danh</button>');
    buttons.push('<button type="button" class="btn" onclick="showPage(\'feedback\')">Góp ý và kiến nghị</button>');
    if (typeof window.scanActivityQR === 'function') buttons.push('<button type="button" class="btn" onclick="scanActivityQR()">Quét QR bằng camera</button>');
    if (typeof window.v1413LogoutOthers === 'function') buttons.push('<button type="button" class="btn" onclick="v1413LogoutOthers()">Đăng xuất thiết bị khác</button>');
    return '<section class="v1432-info-panel"><div class="v1432-section-head"><div><h2>Thao tác nhanh</h2><p>Các tiện ích cá nhân thường dùng; đề nghị cập nhật hồ sơ nằm ở đầu trang.</p></div></div><div class="v1432-quick-actions">' + buttons.join('') + '</div></section>';
  }

  function profilePage() {
    var d = database(), members = arr(d.members), isPersonal = personalPageRole(), own = isPersonal && typeof window.resolveCurrentProfileMember === 'function' ? window.resolveCurrentProfileMember() : null;
    if (isPersonal && !own) {
      var notice = typeof head === 'function' ? head('Hồ sơ & lịch sử tham gia', 'Hồ sơ cá nhân', '') : '<h1>Hồ sơ & lịch sử tham gia</h1>';
      return notice + '<section class="panel"><p class="muted">Tài khoản hiện chưa được liên kết với hồ sơ đoàn viên. Vui lòng liên hệ Bí thư để kiểm tra liên kết hồ sơ.</p></section>';
    }
    if (!isPersonal && !canViewMembers()) {
      return (typeof head === 'function' ? head('Hồ sơ & lịch sử tham gia', 'Bạn chưa được cấp quyền xem hồ sơ.', '') : '<h1>Hồ sơ & lịch sử tham gia</h1>') + '<section class="panel"><p class="muted">Bạn chưa được cấp quyền xem hồ sơ đoàn viên.</p></section>';
    }
    var member = isPersonal ? own : (members.find(function (m) { return text(m.id) === text(window.profileMemberId || ''); }) || members[0]);
    if (!member) return (typeof head === 'function' ? head('Hồ sơ & lịch sử tham gia', 'Chưa có hồ sơ đoàn viên.', '') : '<h1>Hồ sơ & lịch sử tham gia</h1>') + '<section class="panel"><div class="empty">Chưa có hồ sơ để hiển thị.</div></section>';

    var selector = !isPersonal && members.length > 1 ? '<div class="v1420-profile-picker"><label for="v1420ProfileMember">Chọn hồ sơ</label><select id="v1420ProfileMember" onchange="window.profileMemberId=this.value;render()">' + members.map(function (m) {
      return '<option value="' + esc(m.id) + '"' + (text(m.id) === text(member.id) ? ' selected' : '') + '>' + esc(m.name) + ' · ' + esc(m.id) + '</option>';
    }).join('') + '</select></div>' : '';

    var history = attendanceHistory(member), records = arr(d.attendance).filter(function (r) { return text(r.memberId) === text(member.id); });
    var registeredActivities = arr(d.activities).filter(function (a) { return Object.prototype.hasOwnProperty.call(a.attendees || {}, text(member.id)); });
    var present = records.filter(function (r) { return /^Có mặt/i.test(text(r.status)); }).length;
    var late = records.filter(function (r) { return text(r.status) === 'Có mặt muộn' || Number(r.lateMinutes) > 0; }).length;
    var pending = arr(d.requests).filter(function (r) { return text(r.memberId) === text(member.id) && /điều chỉnh điểm danh/i.test(text(r.type)) && /chờ/i.test(text(r.status)); }).length;
    var actions = '';
    if (personalPageRole() && typeof window.v1413OpenProfileRequest === 'function') actions = '<button type="button" class="btn primary" onclick="v1413OpenProfileRequest()">Đề nghị cập nhật hồ sơ</button>';
    else if (canEditMembers()) actions = '<button type="button" class="btn primary" onclick="openMember(\'' + esc(member.id).replace(/'/g, '&#39;') + '\')">Chỉnh sửa hồ sơ</button>';
    var title = typeof head === 'function' ? head('Hồ sơ & lịch sử tham gia', 'Thông tin hồ sơ và quá trình tham gia hoạt động.', actions) : '<h1>Hồ sơ & lịch sử tham gia</h1>';
    var stats = '<div class="v1420-profile-stats">' +
      '<div><span>Hoạt động đã đăng ký</span><strong>' + registeredActivities.length + '</strong></div>' +
      '<div><span>Lượt điểm danh</span><strong>' + records.length + '</strong></div>' +
      '<div><span>Có mặt</span><strong>' + present + '</strong></div>' +
      '<div><span>Đi trễ</span><strong>' + late + '</strong></div>' +
      '<div><span>Yêu cầu chờ xử lý</span><strong>' + pending + '</strong></div>' +
      '</div>';
    var table = '<section class="v1420-history-panel"><div class="v1420-history-head"><h2>Lịch sử tham gia theo từng buổi</h2><span>' + history.length + ' lượt ghi nhận</span></div><div class="v1420-history-wrap"><table class="v1420-history-table"><thead><tr><th>Hoạt động</th><th>Buổi</th><th>Ngày giờ</th><th>Phản hồi</th><th>Điểm danh</th><th>Trễ (phút)</th><th>Yêu cầu điều chỉnh</th><th>Lý do / ghi chú</th></tr></thead><tbody>' + (history.map(function (r) { return r.html; }).join('') || '<tr><td colspan="8" class="v1420-empty">Chưa có lịch sử tham gia được ghi nhận.</td></tr>') + '</tbody></table></div></section>';
    var personalExtras = isPersonal ? personalQuickActions() + personalCalendar(member) + personalAchievements(member) + myRequests(member) : '';
    var photoHero = profileHero(member);
    return title + '<div class="v1420-profile-page v1432-profile-page">' + selector + photoHero + '<section class="v1420-profile-card">' + profileSheet(member, 'Thông tin hồ sơ') + '</section>' + stats + memberLifecycle(member) + memberDocuments(member) + table + personalExtras + '</div>';
  }

  function viewMember(id) {
    var d = database(), member = arr(d.members).find(function (m) { return text(m.id) === text(id); });
    if (!member) return typeof toast === 'function' ? toast('Không tìm thấy hồ sơ đoàn viên.') : null;
    if (!memberRole() && !canViewMembers()) return typeof toast === 'function' ? toast('Bạn chưa được cấp quyền xem hồ sơ.') : null;
    if (memberRole()) {
      var own = typeof window.resolveCurrentProfileMember === 'function' ? window.resolveCurrentProfileMember() : null;
      if (!own || text(own.id) !== text(member.id)) return typeof toast === 'function' ? toast('Bạn chỉ được xem hồ sơ của chính mình.') : null;
    }
    if (typeof modal === 'function') {
      modal('Hồ sơ: ' + esc(member.name || 'Đoàn viên'), '<div class="v1420-profile-modal-body">' + profileSheet(member, false) + '</div>', function () { if (typeof closeModal === 'function') closeModal(); }, 'Đóng');
      var root = document.querySelector('#modalRoot .modal');
      if (root) root.classList.add('v1420-profile-modal');
    }
  }

  window.v1421ProfileSheet = profileSheet;   /* V1424: dùng lại bảng hồ sơ 3 cột trong Trung tâm cá nhân */

  /* ----- CSS: đúng bố cục 3 cột của mẫu, co giãn trên điện thoại ----- */
  if (!document.getElementById('v1420-profile-layout-style')) {
    var css = document.createElement('style');
    css.id = 'v1420-profile-layout-style';
    css.textContent = `
      #content .v1420-profile-page{display:grid;gap:16px;min-width:0}
      #content .v1420-profile-picker{display:flex;align-items:center;gap:12px;flex-wrap:wrap;background:#fff;border:1px solid #e4eaf2;border-radius:13px;padding:13px 16px}
      #content .v1420-profile-picker label{font-weight:700;color:#344054}
      #content .v1420-profile-picker select{min-width:min(360px,100%);max-width:100%}
      #content .v1420-profile-card{background:#fff;border:1px solid #e5eaf1;border-radius:17px;padding:24px 26px;box-shadow:0 4px 18px rgba(16,24,40,.045);min-width:0}
      #content .v1420-profile-sheet{width:100%;min-width:0}
      #content .v1420-profile-sheet-head{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 22px}
      #content .v1420-profile-sheet-head h2{font-size:23px;line-height:1.25;letter-spacing:-.35px;color:#172033;margin:0;font-weight:760}
      #content .v1420-profile-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));column-gap:28px;row-gap:22px;min-width:0}
      #content .v1420-profile-item{display:flex;flex-direction:column;gap:5px;min-width:0;overflow-wrap:anywhere}
      #content .v1420-profile-label{font-size:13px;line-height:1.35;color:#7a8494;font-weight:500}
      #content .v1420-profile-value{font-size:15px;line-height:1.45;color:#202b3b;font-weight:730;overflow-wrap:anywhere;word-break:break-word;white-space:pre-wrap}
      #content .v1420-profile-value a{color:#004aad;text-decoration:none}
      #content .v1420-profile-value a:hover{text-decoration:underline}
      #content .v1420-profile-stats{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px}
      #content .v1420-profile-stats>div{background:#fff;border:1px solid #e5eaf1;border-radius:13px;padding:14px 16px;min-width:0}
      #content .v1420-profile-stats span{display:block;color:#667085;font-size:12px;line-height:1.4}
      #content .v1420-profile-stats strong{display:block;margin-top:6px;font-size:23px;line-height:1.2;color:#172033}
      #content .v1420-history-panel{background:#fff;border:1px solid #e5eaf1;border-radius:16px;overflow:hidden;min-width:0}
      #content .v1420-history-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:17px 20px;border-bottom:1px solid #edf0f5}
      #content .v1420-history-head h2{font-size:16px;margin:0;color:#172033}
      #content .v1420-history-head span{font-size:12px;color:#667085}
      #content .v1420-history-wrap{width:100%;overflow:auto}
      #content .v1420-history-table{width:100%;min-width:900px;border-collapse:collapse;white-space:normal}
      #content .v1420-history-table th{background:#f4f7fb;color:#586579;font-size:11px;text-transform:uppercase;letter-spacing:.035em;padding:12px 13px;text-align:left}
      #content .v1420-history-table td{padding:12px 13px;border-top:1px solid #edf0f5;font-size:12px;vertical-align:top;overflow-wrap:anywhere}
      #content .v1420-history-table td small{display:block;color:#7a8494;margin-top:3px;font-size:11px}
      #content .v1420-history-table .pill{white-space:normal}
      #content .v1420-empty{padding:26px!important;text-align:center;color:#7a8494}
      .modal.v1420-profile-modal{width:min(1120px,calc(100vw - 32px))!important;max-width:1120px!important;padding:26px 30px!important}
      .modal.v1420-profile-modal .formgrid{display:block!important;width:100%!important}
      .modal.v1420-profile-modal .v1420-profile-modal-body{width:100%;min-width:0}
      .modal.v1420-profile-modal .v1420-profile-sheet-head{margin-bottom:22px}
      .modal.v1420-profile-modal .v1420-profile-sheet-head h2{display:none}
      .modal.v1420-profile-modal .v1420-profile-grid{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:30px;row-gap:21px}
      @media(max-width:1000px){#content .v1420-profile-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#content .v1420-profile-stats{grid-template-columns:repeat(3,minmax(0,1fr))}.modal.v1420-profile-modal .v1420-profile-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:700px){#content .v1420-history-wrap{overflow:visible}#content .v1420-history-table{display:block;min-width:0;width:100%}#content .v1420-history-table thead{display:none}#content .v1420-history-table tbody{display:block}#content .v1420-history-table tr{display:block;margin:0 12px 12px;border:1px solid #e5eaf1;border-radius:12px;background:#fff;overflow:hidden}#content .v1420-history-table td{display:block;padding:9px 12px;border-top:0;border-bottom:1px solid #f0f2f5}#content .v1420-history-table td:last-child{border-bottom:0}#content .v1420-history-table td:before{content:attr(data-label);display:block;margin-bottom:3px;color:#7a8494;font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:.035em}}
      @media(max-width:640px){#content .v1420-profile-card{padding:17px 15px}#content .v1420-profile-sheet-head h2{font-size:20px}#content .v1420-profile-grid{grid-template-columns:1fr;row-gap:15px}#content .v1420-profile-stats{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#content .v1420-profile-stats>div{padding:12px}#content .v1420-history-head{align-items:flex-start;flex-direction:column}.modal.v1420-profile-modal{width:calc(100vw - 16px)!important;max-width:calc(100vw - 16px)!important;max-height:94dvh!important;padding:20px 17px!important}.modal.v1420-profile-modal .v1420-profile-grid{grid-template-columns:1fr;row-gap:15px}.modal.v1420-profile-modal .v1420-profile-value{font-size:14px}}
      #content .v1432-profile-page{gap:18px}
      #content .v1432-profile-hero{display:flex;align-items:center;gap:18px;padding:20px 22px;background:linear-gradient(115deg,#eff5ff,#fff);border:1px solid #dce7f8;border-radius:17px;min-width:0}
      #content .v1432-profile-avatar{width:82px;height:82px;flex:0 0 82px;border-radius:50%;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#dce9ff;color:#004aad;font-size:30px;font-weight:800;border:3px solid #fff;box-shadow:0 2px 12px rgba(0,74,173,.12)}
      #content .v1432-profile-avatar img{width:100%;height:100%;object-fit:cover}
      #content .v1432-profile-identity{min-width:0}#content .v1432-profile-eyebrow{font-size:10px;letter-spacing:.09em;font-weight:800;color:#3569b3}#content .v1432-profile-identity h2{margin:3px 0 4px;font-size:22px;color:#172b4d}#content .v1432-profile-identity p{margin:0;color:#64748b;font-size:13px;overflow-wrap:anywhere}
      #content .v1432-profile-tags{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px}#content .v1432-profile-tags span{display:inline-flex;padding:4px 9px;border-radius:999px;background:#fff;border:1px solid #d8e4f5;color:#315b94;font-size:11px;font-weight:700}
      #content .v1432-info-panel{background:#fff;border:1px solid #e5eaf1;border-radius:16px;overflow:hidden;min-width:0}
      #content .v1432-section-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:17px 20px;border-bottom:1px solid #edf0f5}#content .v1432-section-head h2{font-size:16px;line-height:1.35;margin:0;color:#172033}#content .v1432-section-head p{font-size:12px;color:#7a8494;margin:4px 0 0}#content .v1432-section-head>span{font-size:11px;white-space:nowrap;color:#667085;background:#f3f6fb;border-radius:999px;padding:4px 9px}
      #content .v1432-timeline{list-style:none;margin:0;padding:18px 22px 8px 29px}#content .v1432-timeline li{position:relative;display:flex;gap:14px;padding:0 0 20px 14px;border-left:2px solid #dbe7f7}#content .v1432-timeline li:last-child{border-left-color:transparent;padding-bottom:8px}#content .v1432-timeline-dot{position:absolute;left:-7px;top:3px;width:12px;height:12px;border-radius:50%;background:#004aad;border:2px solid #fff;box-shadow:0 0 0 2px #cbdcf5}#content .v1432-timeline li>div{min-width:0;flex:1}#content .v1432-timeline-top{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}#content .v1432-timeline-top b{font-size:13px;color:#23334d}#content .v1432-timeline time{font-size:11px;color:#667085}#content .v1432-timeline p{margin:4px 0;color:#566277;font-size:12px;overflow-wrap:anywhere}#content .v1432-timeline small{color:#8993a4;font-size:10px}
      #content .v1432-document-list,#content .v1432-request-list{padding:0 18px}#content .v1432-document-list article,#content .v1432-request-list article{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:13px 2px;border-bottom:1px solid #f0f2f6}#content .v1432-document-list article:last-child,#content .v1432-request-list article:last-child{border-bottom:0}#content .v1432-document-list article>div,#content .v1432-request-list article>div{min-width:0}#content .v1432-document-list b,#content .v1432-request-list b{display:block;color:#26364f;font-size:13px}#content .v1432-document-list small,#content .v1432-request-list small{display:block;color:#7a8494;font-size:11px;margin-top:4px}#content .v1432-request-list p{font-size:11px;color:#53627a;margin:5px 0 0}
      #content .v1432-agenda{padding:4px 18px}#content .v1432-agenda article{display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid #f0f2f6}#content .v1432-agenda article:last-child{border-bottom:0}#content .v1432-agenda-date{width:43px;flex:0 0 43px;text-align:center;background:#eff5ff;color:#004aad;border-radius:10px;padding:5px 3px}#content .v1432-agenda-date b{display:block;font-size:18px;line-height:1.1}#content .v1432-agenda-date small{font-size:9px}#content .v1432-agenda-main{flex:1;min-width:0}#content .v1432-agenda-main b{display:block;font-size:13px;color:#26364f}#content .v1432-agenda-main small{display:block;font-size:11px;color:#7a8494;margin-top:3px;overflow-wrap:anywhere}
      #content .v1432-achievements{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;padding:15px 18px}#content .v1432-achievements article{border:1px solid #e6ebf3;border-radius:12px;padding:12px;min-width:0}#content .v1432-achievements article span{display:block;color:#5272a4;font-size:10px;font-weight:700}#content .v1432-achievements article b{display:block;color:#26364f;font-size:13px;margin:6px 0;overflow-wrap:anywhere}#content .v1432-achievements article small{font-size:11px;color:#7a8494}
      #content .v1432-quick-actions{display:flex;gap:9px;flex-wrap:wrap;padding:15px 18px}#content .v1432-quick-actions .btn{min-height:40px}
      @media(max-width:640px){#content .v1432-profile-hero{padding:15px;gap:12px}#content .v1432-profile-avatar{width:64px;height:64px;flex-basis:64px;font-size:24px}#content .v1432-profile-identity h2{font-size:18px}#content .v1432-section-head{padding:14px;gap:8px}#content .v1432-timeline{padding:15px 14px 6px 20px}#content .v1432-document-list,#content .v1432-request-list{padding:0 13px}#content .v1432-document-list article,#content .v1432-request-list article{align-items:flex-start;flex-direction:column;gap:8px}#content .v1432-agenda{padding:3px 13px}#content .v1432-agenda article{align-items:flex-start;flex-wrap:wrap}#content .v1432-agenda-main{flex-basis:calc(100% - 60px)}#content .v1432-achievements{grid-template-columns:1fr;padding:12px}#content .v1432-quick-actions{padding:12px}}
    `;
    document.head.appendChild(css);
  }

  // Replace both the full page and the detail modal with the same canonical profile layout.
  window.memberProfilePage = profilePage;
  window.v1420ViewMember = viewMember;
  window.v1414ViewMember = viewMember;
  try { memberProfilePage = profilePage; } catch (_) {}
  try { v1414ViewMember = viewMember; } catch (_) {}

  // Remove only obsolete preview badges/disclaimers from the UI; technical limits remain in docs.
  function cleanPreviewUi() {
    try {
      document.querySelectorAll('#v1416PreviewBanner,.preview-banner,.preview-status,#v1416PreviewStatus').forEach(function (el) { el.remove(); });
      var label = document.getElementById('activeUserLabel');
      if (label) label.textContent = label.textContent.replace(/\s*[·|—-]\s*(Xem trước|Demo)$/i, '').trim();
    } catch (_) {}
  }
  var priorRender = window.render;
  if (typeof priorRender === 'function' && !priorRender.__v1420CleanUi) {
    var wrappedRender = function () {
      var result = priorRender.apply(this, arguments);
      cleanPreviewUi();
      return result;
    };
    wrappedRender.__v1420CleanUi = true;
    window.render = wrappedRender;
    try { render = wrappedRender; } catch (_) {}
  }
  var priorApply = window.applyRoleVisibility;
  if (typeof priorApply === 'function' && !priorApply.__v1420CleanUi) {
    var wrappedApply = function () {
      var result = priorApply.apply(this, arguments);
      cleanPreviewUi();
      return result;
    };
    wrappedApply.__v1420CleanUi = true;
    window.applyRoleVisibility = wrappedApply;
    try { applyRoleVisibility = wrappedApply; } catch (_) {}
  }
  cleanPreviewUi();
})();

