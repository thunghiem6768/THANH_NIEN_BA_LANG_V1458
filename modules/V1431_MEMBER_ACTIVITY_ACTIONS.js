/* V1431 – Khôi phục thao tác phản hồi hoạt động cho đoàn viên.
   - Đoàn viên nhìn thấy phản hồi của CHÍNH MÌNH, không thấy số người đăng ký/báo bận của người khác.
   - Có hai thao tác riêng: Đăng ký tham gia (ghi nhận ngay) và Báo bận (bắt buộc nêu lý do, tạo yêu cầu chờ BCH duyệt).
   - Hoạt động theo chế độ "được phân công" chỉ cho người nằm trong danh sách phản hồi.
   - Bí thư/BCH giữ bảng quản lý và thống kê số đăng ký/số báo bận như trước.
   - Trang Yêu cầu & xin phép của đoàn viên ghi rõ đây là nơi theo dõi yêu cầu do chính mình gửi.
*/
(function () {
  'use strict';

  function arr(key) {
    if (typeof db === 'undefined' || !db) return [];
    if (!Array.isArray(db[key])) db[key] = [];
    return db[key];
  }
  function roleNow() { try { return String(currentRole || window.currentRole || ''); } catch (e) { return String(window.currentRole || ''); } }
  function actorNow() { try { return String(activeDemoName || window.activeDemoName || roleNow() || 'Đoàn viên'); } catch (e) { return roleNow() || 'Đoàn viên'; } }
  function pageNow() { try { return String(page || window.page || ''); } catch (e) { return String(window.page || ''); } }
  function text(value) {
    return value == null ? '' : String(value);
  }
  function html(value) {
    return typeof window.esc === 'function' ? window.esc(text(value)) : text(value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function say(message) {
    if (typeof window.toast === 'function') window.toast(message);
    else window.alert(message);
  }
  function currentMember() {
    try {
      if (typeof window.resolveCurrentProfileMember === 'function') {
        var linked = window.resolveCurrentProfileMember();
        if (linked) return linked;
      }
      return typeof window.demoMember === 'function' ? window.demoMember() : null;
    } catch (e) { return null; }
  }
  function activityById(id) {
    return arr('activities').find(function (a) { return String(a.id) === String(id); });
  }
  function isEnded(activity) {
    return !!activity && (String(activity.status || '') === 'Đã kết thúc' || !!activity.endedAt);
  }
  function isAssigned(activity, member) {
    if (String(activity.requiredMode || '') !== 'Đoàn viên, thanh niên được phân công') return true;
    return (Array.isArray(activity.requiredMembers) ? activity.requiredMembers : [])
      .some(function (id) { return String(id) === String(member.id); });
  }
  function pill(value) {
    return typeof window.pill === 'function' ? window.pill(value) : '<span>' + html(value) + '</span>';
  }
  function dateTime(activity) {
    var raw = (activity.date || '') + 'T' + (activity.time || '00:00');
    return typeof fmtDT === 'function' ? fmtDT(raw) : html(activity.date || '—') + ' ' + html(activity.time || '');
  }
  function audit(action, target) {
    if (!Array.isArray(db.audit)) db.audit = [];
    db.audit.push({
      time: typeof fmtDT === 'function' ? fmtDT(new Date().toISOString()) : new Date().toISOString(),
      actor: actorNow(),
      role: roleNow() || 'Đoàn viên',
      action: action,
      target: target
    });
  }
  function restoreKey(object, key, hadValue, value) {
    if (!object) return;
    if (hadValue) object[key] = value;
    else delete object[key];
  }

  function saveMemberResponse(activity, member, response, reason, closeAfterSave) {
    var aid = String(activity.id), mid = String(member.id), now = new Date().toISOString();
    var hadAttendees = !!activity.attendees, oldAttendees = activity.attendees ? Object.assign({}, activity.attendees) : null;
    var hadNotes = !!activity.responseNotes, oldNotes = activity.responseNotes ? Object.assign({}, activity.responseNotes) : null;
    var hadAbsenceRequests = !!activity.absenceRequests, oldAbsenceRequests = activity.absenceRequests ? Object.assign({}, activity.absenceRequests) : null;
    var hadRequests = Array.isArray(db.requests);
    var requestSnapshots = [];
    var hadAudit = Array.isArray(db.audit), auditLength = hadAudit ? db.audit.length : 0;
    var newRequest = null, linkedRequest = null;

    activity.attendees = activity.attendees && typeof activity.attendees === 'object' ? activity.attendees : {};
    activity.responseNotes = activity.responseNotes && typeof activity.responseNotes === 'object' ? activity.responseNotes : {};
    db.requests = Array.isArray(db.requests) ? db.requests : [];

    if (response === 'Đăng ký tham gia') {
      /* Rút các yêu cầu báo bận còn chờ duyệt khi đoàn viên đổi lại quyết định. */
      db.requests.forEach(function (request) {
        if (String(request.memberId) === mid && String(request.activityId) === aid &&
            request.type === 'Báo bận khi đăng ký hoạt động' &&
            ['Chờ duyệt', 'Chờ tiếp nhận'].indexOf(request.status || 'Chờ duyệt') >= 0) {
          requestSnapshots.push({ ref: request, data: Object.assign({}, request) });
          request.status = 'Đã rút lại';
          request.withdrawnAt = now;
          request.withdrawnBy = member.name;
        }
      });
      if (activity.absenceRequests && typeof activity.absenceRequests === 'object') delete activity.absenceRequests[mid];
      activity.attendees[mid] = response;
      activity.responseNotes[mid] = '';
    } else {
      activity.attendees[mid] = response;
      activity.responseNotes[mid] = reason;
      var pending = db.requests.filter(function (request) {
        return String(request.memberId) === mid && String(request.activityId) === aid &&
          request.type === 'Báo bận khi đăng ký hoạt động' &&
          ['Chờ duyệt', 'Chờ tiếp nhận'].indexOf(request.status || 'Chờ duyệt') >= 0;
      }).sort(function (a, b) { return text(b.createdAt).localeCompare(text(a.createdAt)); })[0];
      if (pending) {
        linkedRequest = pending;
        requestSnapshots.push({ ref: pending, data: Object.assign({}, pending) });
        pending.reason = reason;
        pending.createdAt = now;
        pending.memberName = member.name;
        pending.activityName = activity.name;
        pending.date = activity.date || '';
      } else {
        newRequest = {
          id: 'YC' + Date.now(),
          memberId: member.id,
          memberName: member.name,
          type: 'Báo bận khi đăng ký hoạt động',
          activityId: activity.id,
          activityName: activity.name,
          date: activity.date || '',
          reason: reason,
          details: '',
          status: 'Chờ duyệt',
          createdAt: now,
          reviewer: '',
          reviewedAt: '',
          reviewNote: ''
        };
        db.requests.push(newRequest);
        linkedRequest = newRequest;
      }
      activity.absenceRequests = activity.absenceRequests || {};
      activity.absenceRequests[mid] = linkedRequest.id;
    }

    audit('Phản hồi hoạt động', member.name + ' · ' + activity.name + ' · ' + response);
    var saved = typeof window.save === 'function' ? window.save() : false;
    if (saved === false) {
      restoreKey(activity, 'attendees', hadAttendees, oldAttendees);
      restoreKey(activity, 'responseNotes', hadNotes, oldNotes);
      restoreKey(activity, 'absenceRequests', hadAbsenceRequests, oldAbsenceRequests);
      requestSnapshots.forEach(function (snapshot) {
        var ref = snapshot.ref, data = snapshot.data;
        Object.keys(ref).forEach(function (key) { if (!Object.prototype.hasOwnProperty.call(data, key)) delete ref[key]; });
        Object.keys(data).forEach(function (key) { ref[key] = data[key]; });
      });
      if (newRequest) db.requests = db.requests.filter(function (request) { return request !== newRequest; });
      if (!hadRequests) delete db.requests;
      if (hadAudit) db.audit.splice(auditLength);
      else delete db.audit;
      return say('Không lưu được phản hồi. Dữ liệu hoạt động và yêu cầu đã được hoàn tác; vui lòng thử lại.');
    }

    if (closeAfterSave && typeof window.closeModal === 'function') window.closeModal();
    if (typeof window.render === 'function') window.render();
    say(response === 'Bận không tham gia' ? 'Đã gửi báo bận. Yêu cầu đang chờ Bí thư/BCH xử lý.' : 'Đã ghi nhận bạn đăng ký tham gia hoạt động.');
  }

  window.v1431RespondActivity = function (activityId, response) {
    if (!['Đoàn viên', 'Phó Bí thư', 'Ủy viên BCH'].includes(roleNow())) return say('Vai trò hiện tại không có quyền phản hồi hoạt động cá nhân.');
    var member = currentMember();
    if (!member) return say('Tài khoản chưa được liên kết với hồ sơ đoàn viên. Vui lòng liên hệ Bí thư.');
    var activity = activityById(activityId);
    if (!activity) return say('Không tìm thấy hoạt động.');
    if (isEnded(activity)) return say('Hoạt động đã kết thúc; không thể thay đổi phản hồi.');
    if (!isAssigned(activity, member)) return say('Bạn không nằm trong danh sách đoàn viên được phân công hoạt động này.');
    if (response !== 'Đăng ký tham gia' && response !== 'Bận không tham gia') return say('Phản hồi không hợp lệ.');

    if (response === 'Đăng ký tham gia') {
      return saveMemberResponse(activity, member, response, '');
    }

    var currentReason = text((activity.responseNotes || {})[member.id] || '');
    var details = '<div class="field full"><label>Hoạt động</label><b>' + html(activity.name) + '</b><div class="muted small">' + dateTime(activity) + ' · ' + html(activity.place || '') + '</div></div>' +
      (typeof window.field === 'function' ? window.field('Lý do bận (bắt buộc)', 'reason', currentReason, 'textarea', true, true) : '<div class="field full"><label>Lý do bận (bắt buộc)</label><textarea name="reason" required rows="3">' + html(currentReason) + '</textarea></div>') +
      '<div class="notice">Báo bận sẽ được gửi đến Bí thư/BCH để xem xét. Bạn có thể đổi lại phản hồi trước khi hoạt động kết thúc.</div>';
    if (typeof window.modal !== 'function') return say('Không mở được biểu mẫu báo bận. Vui lòng tải lại trang.');
    window.modal('Báo bận không tham gia', details, function (form) {
      var reason = text(form.get('reason')).trim();
      if (!reason) return say('Vui lòng nêu lý do bận.');
      saveMemberResponse(activity, member, response, reason, true);
    }, 'Gửi báo bận');
  };

  /* Danh sách hoạt động dành riêng cho đoàn viên: chỉ hiện dữ liệu phản hồi cá nhân. */
  window.activitiesPage = function () {
    var activities = arr('activities').filter(function (activity) {
      return !window.activityFilter || window.activityFilter === 'Tất cả' || activity.organizer === window.activityFilter;
    });
    var memberView = ['Đoàn viên', 'Phó Bí thư', 'Ủy viên BCH'].includes(roleNow());
    var member = memberView ? currentMember() : null;
    var canEdit = typeof window.can === 'function' && window.can('activities_edit');
    var canDelete = typeof window.can === 'function' && window.can('activities_delete');
    var secretary = roleNow() === 'Bí thư';
    var add = (secretary || canEdit) && typeof window.btn === 'function' ? window.btn('＋ Tạo hoạt động', 'openActivity()', 'primary') : '';
    var columns = memberView
      ? '<th>Hoạt động</th><th>Thời gian</th><th>Thành phần tham gia</th><th>Phản hồi của bạn</th><th>Trạng thái</th><th>Thao tác</th>'
      : '<th>Hoạt động</th><th>Ngày giờ</th><th>Đơn vị</th><th>Đăng ký</th><th>Trạng thái</th><th>Thao tác</th>';

    var rows = activities.map(function (activity) {
      var id = html(activity.id);
      var ended = isEnded(activity);
      var status = activity.status || 'Dự kiến';
      var viewButton = '<button type="button" class="actionbtn" onclick="viewActivityInfo(\'' + id + '\')">Xem</button>';
      if (memberView) {
        var sessionRows = arr('sessions').filter(function (s) { return String(s.activityId) === String(activity.id); });
        var sessionResponses = member ? sessionRows.map(function (s) { return (s.attendees || {})[member.id] || ''; }).filter(Boolean) : [];
        var response = member ? ((activity.attendees || {})[member.id] || (sessionResponses.length === 1 ? sessionResponses[0] : sessionResponses.length ? 'Đã phản hồi ' + sessionResponses.length + '/' + sessionRows.length + ' buổi' : 'Chưa phản hồi')) : 'Chưa liên kết hồ sơ';
        /* Điều kiện tham gia được xét riêng cho từng buổi trong màn hình Các buổi & phản hồi. */
        var actions = viewButton;
        if (!member) {
          actions += ' <span class="muted small">Chưa liên kết hồ sơ</span>';
        } else if (ended) {
          actions += ' <button type="button" class="actionbtn" disabled>Đã kết thúc</button>';
        }
        return '<tr data-search="' + html((activity.name + ' ' + activity.place + ' ' + activity.organizer).toLowerCase()) + '">' +
          '<td><b>' + html(activity.name || 'Hoạt động') + '</b><div class="muted small">' + html(activity.place || '') + '</div></td>' +
          '<td>' + dateTime(activity) + (activity.endTime ? '<div class="muted small">Kết thúc: ' + html(activity.endTime) + '</div>' : '') + '</td>' +
          '<td>' + html(activity.requiredMode || 'Chưa xác định') + '</td>' +
          '<td>' + pill(response) + '</td>' +
          '<td>' + pill(status) + '</td>' +
          '<td><div class="actions">' + actions + '</div></td></tr>';
      }

      var yes = Object.keys(activity.attendees || {}).filter(function (key) { return activity.attendees[key] === 'Đăng ký tham gia'; }).length;
      var no = Object.keys(activity.attendees || {}).filter(function (key) { return activity.attendees[key] === 'Bận không tham gia'; }).length;
      var actions = viewButton;
      if (canEdit || secretary) actions += ' <button type="button" class="actionbtn" onclick="openActivity(\'' + id + '\')">Sửa</button>';
      if (canDelete || secretary) actions += ' <button type="button" class="actionbtn danger" onclick="deleteRecord(\'activities\',\'' + id + '\',\'hoạt động\')">Xóa</button>';
      return '<tr data-search="' + html((activity.name + ' ' + activity.place + ' ' + activity.organizer).toLowerCase()) + '">' +
        '<td><b>' + html(activity.name || 'Hoạt động') + '</b><div class="muted small">' + html(activity.place || '') + '</div></td>' +
        '<td>' + dateTime(activity) + '</td><td>' + html(activity.organizer || '—') + '</td>' +
        '<td>' + yes + ' tham gia · ' + no + ' bận</td><td>' + pill(status) + '</td>' +
        '<td><div class="actions">' + actions + '</div></td></tr>';
    }).join('') || '<tr><td colspan="6" class="empty">Chưa có hoạt động phù hợp.</td></tr>';

    var intro = typeof window.head === 'function'
      ? window.head(memberView ? 'Hoạt động của tôi' : 'Hoạt động & đăng ký', memberView
        ? 'Theo dõi hoạt động và phản hồi đăng ký hoặc báo bận theo từng buổi.'
        : 'Tạo, chỉnh sửa, theo dõi đăng ký và quản lý hoạt động Chi đoàn.', add)
      : '<h1>' + (memberView ? 'Hoạt động của tôi' : 'Hoạt động & đăng ký') + '</h1>';
    var filters = '<div class="toolbar"><div class="search"><input id="activitySearch" placeholder="Tìm tên hoạt động, địa điểm..." oninput="filterActivityRows()"></div>' +
      '<select id="organizerFilter" onchange="window.activityFilter=this.value;render()"><option value="Tất cả">Tất cả đơn vị</option>' +
      Array.from(new Set(activities.map(function (activity) { return activity.organizer; }).filter(Boolean))).map(function (name) {
        return '<option value="' + html(name) + '"' + (window.activityFilter === name ? ' selected' : '') + '>' + html(name) + '</option>';
      }).join('') + '</select></div>';
    return intro + (memberView && !member ? '<div class="notice">Tài khoản chưa được liên kết với hồ sơ đoàn viên. Vui lòng liên hệ Bí thư để được liên kết trước khi đăng ký hoặc báo bận.</div>' : '') +
      '<div class="panel">' + filters + '<div class="tablewrap"><table><thead><tr>' + columns + '</tr></thead><tbody id="activityRows">' + rows + '</tbody></table></div></div>';
  };
  window.filterActivityRows = function () {
    var input = document.getElementById('activitySearch'), query = input ? input.value.toLowerCase() : '';
    document.querySelectorAll('#activityRows tr[data-search]').forEach(function (row) {
      row.style.display = row.dataset.search.indexOf(query) >= 0 ? '' : 'none';
    });
  };

  /* Giải thích rõ bản ghi ở trang cá nhân là bản theo dõi, không phải một yêu cầu bị nhân đôi. */
  var previousRender = window.render;
  if (typeof previousRender === 'function' && !previousRender.__v1431MemberActivity) {
    window.render = function () {
      var result = previousRender.apply(this, arguments);
      try {
        if (roleNow() === 'Đoàn viên' && pageNow() === 'requests') {
          var content = document.getElementById('content');
          if (content && !content.querySelector('[data-v1431-own-request-note]')) {
            var panel = content.querySelector('.panel');
            if (panel) panel.insertAdjacentHTML('beforebegin', '<div class="notice" data-v1431-own-request-note><b>Yêu cầu của tôi:</b> Đây là nơi bạn theo dõi những yêu cầu chính mình đã gửi và kết quả xử lý. Đây không phải yêu cầu thứ hai; chỉ bạn và người có quyền xử lý mới xem được.</div>');
          }
        }
      } catch (e) {}
      return result;
    };
    window.render.__v1431MemberActivity = true;
    try { render = window.render; } catch (e) {}
  }

  window.__BALANG_V1431__ = { version: 'V1431', memberActivityActions: true, memberRequestTrackingLabel: true };
})();
