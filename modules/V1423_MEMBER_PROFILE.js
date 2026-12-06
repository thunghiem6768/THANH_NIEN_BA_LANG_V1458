/* V1423 – Hồ sơ đoàn viên
   1) Biểu mẫu nhập/sửa theo bố cục 3 cột như mẫu người dùng gửi (đủ 23 mục) + các mục có sẵn trong hệ thống mà mẫu còn thiếu:
      Tài khoản liên kết, Số CCCD (tùy chọn, chỉ Bí thư thấy, kiểm tra trùng — học từ "Sổ Đoàn Số").
   2) Danh sách hồ sơ hiển thị đầy đủ thông tin, có chọn cột, tìm trên mọi trường, lọc nhiều tiêu chí.
   3) Nút "Xóa" trở lại đúng nghĩa (trước đây nhãn "Lưu trữ" nhưng thực chất vẫn xóa vĩnh viễn).
   4) In phiếu hồ sơ; tải mẫu Excel nhập danh sách.
   Tệp này nạp sau các lớp cũ nên là bản có hiệu lực. */
(function () {
  'use strict';
  if (window.__BALANG_V1423_MEMBERS__) return;
  window.__BALANG_V1423_MEMBERS__ = true;

  var COL_KEY = 'balang_member_cols_v1423';
  var STATUS = ['Đang sinh hoạt', 'Học tập/làm việc xa', 'Chuyển sinh hoạt', 'Trưởng thành Đoàn', 'Không còn sinh hoạt', 'Chờ bổ sung', 'Chờ xác minh'];
  var JOINED = ['Đã kết nạp Đoàn', 'Chưa kết nạp Đoàn', 'Đang xác minh'];
  var KINDS = ['Đoàn viên', 'Thanh niên', 'Đã trưởng thành Đoàn'];
  /* Thứ tự đúng như ảnh mẫu; 2 mục cuối là mục bổ sung. s = chỉ Bí thư; self = người dùng tự sửa hồ sơ của mình */
  var F = [
    { k: 'name', l: 'Họ và tên', req: 1 },
    { k: 'id', l: 'Mã hồ sơ', req: 1 },
    { k: 'birth', l: 'Ngày sinh', t: 'date' },
    { k: 'gender', l: 'Giới tính', sel: ['Nam', 'Nữ', 'Khác'], def: 'Nam' },
    { k: 'address', l: 'Địa chỉ', self: 1 },
    { k: 'parents', l: 'Họ tên bố/mẹ', self: 1 },
    { k: 'group', l: 'Đội dân cư' },
    { k: 'kind', l: 'Loại hồ sơ', sel: KINDS, def: 'Thanh niên' },
    { k: 'status', l: 'Tình trạng sinh hoạt', sel: STATUS, def: 'Đang sinh hoạt' },
    { k: 'joined', l: 'Tình trạng kết nạp Đoàn', sel: JOINED, def: 'Chưa kết nạp Đoàn' },
    { k: 'joinDate', l: 'Ngày vào Đoàn', t: 'date' },
    { k: 'admissionPlace', l: 'Nơi kết nạp' },
    { k: 'admissionDecision', l: 'Số quyết định kết nạp' },
    { k: 'phone', l: 'Số điện thoại', t: 'tel', self: 1 },
    { k: 'email', l: 'Email', t: 'email', self: 1 },
    { k: 'facebook', l: 'Link Facebook', ph: 'https://facebook.com/…', self: 1 },
    { k: 'education', l: 'Trình độ / học vấn', self: 1 },
    { k: 'occupation', l: 'Nghề nghiệp / nơi học tập, làm việc', self: 1 },
    { k: 'notes', l: 'Ghi chú', t: 'textarea' },
    { k: 'extra', l: 'Thông tin bổ sung', t: 'textarea' },
    { k: 'personalNote', l: 'Ghi chú cá nhân', t: 'textarea', self: 1 },
    { k: 'accountId', l: 'Tài khoản liên kết', acct: 1 },
    { k: 'cccd', l: 'Số CCCD (không bắt buộc)', s: 1, ph: '9 hoặc 12 chữ số', self: 1 }
  ];

  function arr(v) { return Array.isArray(v) ? v : []; }
  function E(s) { s = s == null ? '' : String(s); return typeof esc === 'function' ? esc(s) : s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(v) { return v == null ? '' : String(v).trim(); }
  function role() { try { return String(currentRole || ''); } catch (e) { return ''; } }
  function isSec() { return role() === 'Bí thư'; }
  function members() { if (!Array.isArray(db.members)) db.members = []; return db.members; }
  function canManage() { try { return typeof can === 'function' ? !!can('members_edit') : isSec(); } catch (e) { return isSec(); } }
  function me() { try { return typeof window.demoMember === 'function' ? window.demoMember() : null; } catch (e) { return null; } }
  function isOwn(m) { var x = me(); return !!(x && m && String(x.id) === String(m.id)); }
  function dmy(v) { v = T(v); var m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? ('0' + m[3]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + m[1] : v; }
  function nowIso() { return new Date().toISOString(); }
  function norm(s) { return T(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
  function history(m, type, desc) {
    /* Hai lớp cũ dùng hai lược đồ lịch sử khác nhau (V130: type/description; V1409: action/detail) → ghi đủ cả hai để không lớp nào mất dữ liệu. */
    if (!Array.isArray(db.memberHistory)) db.memberHistory = [];
    var by = (typeof activeDemoName !== 'undefined' && activeDemoName) || role();
    db.memberHistory.push({ id: 'MH' + Date.now() + Math.random().toString(36).slice(2, 5), memberId: m.id, memberName: m.name, type: type, action: type, date: nowIso().slice(0, 10), description: desc, detail: desc, createdBy: by, by: by, createdAt: nowIso(), at: nowIso() });
  }
  function maskCccd(v) { v = T(v); return v.length > 4 ? '••••••' + v.slice(-4) : v; }

  /* ---------------- 1. Biểu mẫu nhập / sửa ---------------- */
  function control(fd, val, ro) {
    var lab = E(fd.l) + (fd.req ? ' *' : '');
    if (fd.t === 'textarea') return '<div class="field full"><label>' + lab + '</label><textarea name="' + fd.k + '" rows="2"' + (ro ? ' readonly' : '') + '>' + E(val) + '</textarea></div>';
    if (fd.sel) {
      var opts = fd.sel.slice(); if (val && opts.indexOf(val) < 0) opts.unshift(val);
      var cur = val || fd.def;
      return '<div class="field"><label>' + lab + '</label><select name="' + fd.k + '"' + (ro ? ' disabled' : '') + '>' + opts.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + '>' + E(o) + '</option>'; }).join('') + '</select></div>';
    }
    if (fd.acct) {
      var accts = arr(db.accounts);
      return '<div class="field"><label>' + lab + '</label><select name="' + fd.k + '"><option value="">Chưa liên kết</option>' + accts.map(function (a) { return '<option value="' + E(a.id) + '"' + (String(a.id) === String(val) ? ' selected' : '') + '>' + E(a.id + ' — ' + (a.name || a.username || a.email || 'Tài khoản')) + '</option>'; }).join('') + '</select></div>';
    }
    return '<div class="field"><label>' + lab + '</label><input name="' + fd.k + '" type="' + (fd.t || 'text') + '" value="' + E(val) + '"' + (fd.req ? ' required' : '') + (ro ? ' readonly' : '') + (fd.ph ? ' placeholder="' + E(fd.ph) + '"' : '') + (fd.k === 'cccd' ? ' inputmode="numeric" maxlength="12" autocomplete="off"' : '') + '></div>';
  }
  function newId() { var id; do { id = 'BL' + String(Date.now()).slice(-5) + Math.floor(Math.random() * 10); } while (members().some(function (x) { return String(x.id) === id; })); return id; }

  window.openMember = function (memberId) {
    memberId = memberId == null ? '' : String(memberId);
    var existing = memberId ? members().find(function (x) { return String(x.id) === memberId; }) : null;
    if (memberId && !existing) return toast('Không tìm thấy hồ sơ.');
    var m = existing || {};
    var manage = canManage(), self = !manage;
    if (self && window.BALANG_API_URL && typeof window.v1413OpenProfileRequest === 'function') return window.v1413OpenProfileRequest();   /* máy chủ không cho đoàn viên ghi trực tiếp: dùng đề nghị cập nhật */
    if (self && !(existing && isOwn(existing))) return toast(role() === 'Đoàn viên' || role() === 'Thanh niên' ? 'Đoàn viên chỉ được xem và cập nhật hồ sơ cá nhân.' : 'Bạn không có quyền sửa hồ sơ đoàn viên.');
    var sec = isSec();
    var shown = F.filter(function (fd) {
      if (fd.k === 'cccd' && !window.v1426CccdOn()) return false;
      if (fd.s && !(sec || (self && isOwn(existing)))) return false;
      if (fd.acct && !manage) return false;
      if (self && !fd.self) return false;
      return true;
    });
    var body = shown.map(function (fd) {
      var v = m[fd.k] != null ? m[fd.k] : (fd.k === 'id' ? newId() : '');
      var ro = self ? false : (fd.k === 'id' && !!existing);   /* mã hồ sơ gắn với điểm danh/khen thưởng: không đổi khi sửa */
      return control(fd, T(v), ro);
    }).join('');
    if (self) body = '<div class="field full"><div class="notice">Bạn chỉ được cập nhật thông tin cá nhân. Họ tên, mã hồ sơ, tình trạng sinh hoạt và thông tin kết nạp do Ban Chấp hành quản lý.</div></div>' + body;
    modal(existing ? 'Hồ sơ: ' + esc(m.name || '') : 'Thêm hồ sơ đoàn viên', body, function (f) { submit(f, existing, shown, self); }, 'Lưu hồ sơ');
    var grid = document.querySelector('#modalForm .formgrid'); if (grid) grid.classList.add('v1423-profile-form');
    var j = document.querySelector('#modalForm [name="joined"]'), k = document.querySelector('#modalForm [name="kind"]');
    if (j && k) j.addEventListener('change', function () { if (j.value === 'Đã kết nạp Đoàn' && k.value === 'Thanh niên') k.value = 'Đoàn viên'; });
  };

  /* Kiểm tra dữ liệu hồ sơ dùng chung cho biểu mẫu sửa hồ sơ và đề nghị cập nhật (chuẩn hóa o tại chỗ). Trả về chuỗi lỗi hoặc ''. */
  function validate(o, rid) {
    var today = nowIso().slice(0, 10);
    if (o.name !== undefined && T(o.name).length < 2) return 'Họ và tên là bắt buộc (tối thiểu 2 ký tự).';
    if (o.birth && o.birth > today) return 'Ngày sinh không được ở tương lai.';
    if (o.birth && o.joinDate && o.joinDate < o.birth) return 'Ngày vào Đoàn không thể trước ngày sinh.';
    if (o.phone && !/^[0-9+().\s-]{8,18}$/.test(o.phone)) return 'Số điện thoại không hợp lệ.';
    if (o.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(o.email)) return 'Email không hợp lệ.';
    if (o.facebook && !/^https?:\/\//i.test(o.facebook)) o.facebook = 'https://' + o.facebook.replace(/^\/+/, '');
    if (o.cccd !== undefined) {
      o.cccd = T(o.cccd).replace(/\s+/g, '');
      if (o.cccd && !/^(\d{9}|\d{12})$/.test(o.cccd)) return 'Số CCCD phải gồm 9 hoặc 12 chữ số.';
      if (o.cccd && members().some(function (x) { return T(x.cccd) === o.cccd && String(x.id) !== String(rid); })) return 'Số CCCD này đã được dùng ở hồ sơ khác.';
    }
    if (o.accountId !== undefined && o.accountId && members().some(function (x) { return T(x.accountId) === o.accountId && String(x.id) !== String(rid); })) return 'Tài khoản này đã được liên kết với hồ sơ khác.';
    return '';
  }
  window.v1425MemberFields = F; window.v1425Control = control; window.v1425Validate = validate;

  function submit(f, existing, shown, self) {
    var g = function (k) { return f.get(k) == null ? null : T(f.get(k)); };
    var o = {}, i;
    shown.forEach(function (fd) { if (fd.k === 'id' && existing) return; if (g(fd.k) !== null) o[fd.k] = g(fd.k); });
    if (!existing) { if (!T(o.name) || T(o.name).length < 2) return toast('Họ và tên là bắt buộc (tối thiểu 2 ký tự).'); if (!T(o.id)) return toast('Mã hồ sơ là bắt buộc.'); }
    var rid = existing ? existing.id : o.id;
    if (!existing && members().some(function (x) { return String(x.id).toLowerCase() === String(o.id).toLowerCase(); })) return toast('Mã hồ sơ đã tồn tại.');
    if (o.name !== undefined && (!o.name || o.name.length < 2)) return toast('Họ và tên là bắt buộc (tối thiểu 2 ký tự).');
    var verr = validate(o, rid); if (verr) return toast(verr);
    if (o.joined === 'Đã kết nạp Đoàn' && o.kind === 'Thanh niên') o.kind = 'Đoàn viên';
    var before = existing ? JSON.stringify(existing) : '', m = existing;
    if (existing) {
      var old = { status: existing.status, group: existing.group, joined: existing.joined, joinDate: existing.joinDate };
      Object.keys(o).forEach(function (k) { existing[k] = o[k]; });
      existing.updatedAt = nowIso();
      if (before !== JSON.stringify(existing)) {
        if (!self && (old.status !== existing.status || old.group !== existing.group || old.joined !== existing.joined || old.joinDate !== existing.joinDate))
          history(existing, 'Thay đổi thông tin sinh hoạt', 'Tình trạng: ' + (old.status || '—') + ' → ' + (existing.status || '—') + '; nhóm: ' + (old.group || '—') + ' → ' + (existing.group || '—') + '; kết nạp: ' + (old.joined || '—') + ' → ' + (existing.joined || '—'));
        else history(existing, 'Cập nhật thông tin cá nhân', 'Thông tin hồ sơ được chỉnh sửa');
      }
    } else {
      m = {}; Object.keys(o).forEach(function (k) { m[k] = o[k]; });
      m.createdAt = nowIso(); m.updatedAt = m.createdAt; members().push(m);
      history(m, 'Tạo hồ sơ', 'Khởi tạo hồ sơ đoàn viên/thanh niên');
    }
    if (typeof logAction === 'function') logAction(existing ? 'Cập nhật hồ sơ đoàn viên' : 'Tạo hồ sơ đoàn viên', T(m.name) + ' · ' + m.id);
    if (save() === false) return;
    closeModal(); render(); toast('Đã lưu hồ sơ đoàn viên');
  }

  /* ---------------- 2. Danh sách hồ sơ đầy đủ thông tin ---------------- */
  var prevPage = window.membersPage;
  function lnk(href, txt) { return '<a href="' + E(href) + '"' + (/^https?:/.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + E(txt) + '</a>'; }
  function acctName(id) { var a = arr(db.accounts).find(function (x) { return String(x.id) === String(id); }); return a ? (a.name || a.username || a.id) : id; }
  var COLS = [
    ['birth', 'Ngày sinh', function (m) { return E(dmy(m.birth)); }],
    ['gender', 'Giới tính', function (m) { return E(m.gender); }],
    ['address', 'Địa chỉ', function (m) { return E(m.address); }, 'long'],
    ['parents', 'Họ tên bố/mẹ', function (m) { return E(m.parents); }],
    ['group', 'Đội dân cư', function (m) { return E(m.group); }],
    ['kind', 'Loại hồ sơ', function (m) { return E(m.kind || m.type || ''); }],
    ['status', 'Tình trạng sinh hoạt', function (m) { return m.status ? pill(m.status) : ''; }],
    ['joined', 'Kết nạp Đoàn', function (m) { return m.joined ? pill(m.joined) : ''; }],
    ['joinDate', 'Ngày vào Đoàn', function (m) { return E(dmy(m.joinDate)); }],
    ['admissionPlace', 'Nơi kết nạp', function (m) { return E(m.admissionPlace); }],
    ['admissionDecision', 'Số QĐ kết nạp', function (m) { return E(m.admissionDecision); }],
    ['phone', 'Số điện thoại', function (m) { return m.phone ? lnk('tel:' + m.phone, m.phone) : ''; }],
    ['email', 'Email', function (m) { return m.email ? lnk('mailto:' + m.email, m.email) : ''; }],
    ['facebook', 'Facebook', function (m) { return m.facebook ? lnk(/^https?:/i.test(m.facebook) ? m.facebook : 'https://' + m.facebook, 'Mở liên kết') : ''; }],
    ['education', 'Trình độ / học vấn', function (m) { return E(m.education); }],
    ['occupation', 'Nghề nghiệp / nơi học tập, làm việc', function (m) { return E(m.occupation); }, 'long'],
    ['notes', 'Ghi chú', function (m) { return E(m.notes); }, 'long'],
    ['extra', 'Thông tin bổ sung', function (m) { return E(m.extra); }, 'long'],
    ['personalNote', 'Ghi chú cá nhân', function (m) { return E(m.personalNote); }, 'long'],
    ['accountId', 'Tài khoản liên kết', function (m) { return m.accountId ? E(acctName(m.accountId)) : ''; }],
    ['cccd', 'Số CCCD', function (m) { return E(maskCccd(m.cccd)); }]
  ];
  var DEFAULT_OFF = ['facebook', 'notes', 'extra', 'personalNote', 'accountId', 'cccd'];
  function visibleCols() {
    var saved = null; try { saved = JSON.parse(localStorage.getItem(COL_KEY) || 'null'); } catch (e) {}
    if (Array.isArray(saved)) return saved;
    return COLS.map(function (c) { return c[0]; }).filter(function (k) { return DEFAULT_OFF.indexOf(k) < 0; });
  }
  function colCss(vis) { return COLS.filter(function (c) { return vis.indexOf(c[0]) < 0; }).map(function (c) { return '#v1423Members [data-col="' + c[0] + '"]{display:none!important}'; }).join(''); }
  function opt(vals, label, cur) { return '<option value="">' + E(label) + '</option>' + vals.map(function (v) { return '<option value="' + E(v) + '"' + (v === cur ? ' selected' : '') + '>' + E(v) + '</option>'; }).join(''); }
  function uniq(list) { return list.filter(function (v, i, a) { return v && a.indexOf(v) === i; }).sort(function (a, b) { return a.localeCompare(b, 'vi'); }); }
  function needsReview(m) { return !T(m.birth) || !T(m.phone) || !T(m.address) || ['Chờ bổ sung', 'Chờ xác minh'].indexOf(T(m.status)) >= 0; }

  window.membersPage = function () {
    if (!isSec()) return typeof prevPage === 'function' ? prevPage.apply(this, arguments) : '';
    var list = members().slice().sort(function (a, b) { return T(a.name).localeCompare(T(b.name), 'vi'); });
    var vis = visibleCols(), sec = isSec();
    var cols = COLS.filter(function (c) { return c[0] !== 'cccd' || (sec && window.v1426CccdOn()); });
    var actions = '';
    if (canManage()) actions += '<button class="btn primary" type="button" onclick="openMember()">＋ Thêm hồ sơ</button>';
    if (canManage() && typeof window.v1413OpenExcelImport === 'function') actions += '<button class="btn" type="button" onclick="v1413OpenExcelImport()">↑ Nhập Excel</button>';
    actions += '<button class="btn" type="button" onclick="exportMembers()">↓ Xuất CSV</button>';
    if (typeof window.v1416ExportMembersXlsx === 'function') actions += '<button type="button" id="v1416ExportMembersBtn" class="btn xlsx-export-btn" onclick="v1416ExportMembersXlsx()">↓ Xuất Excel XLSX</button>';
    var rows = list.map(function (m, i) {
      var search = norm(COLS.map(function (c) { return c[0] === 'cccd' ? '' : T(m[c[0]]); }).concat([m.id, m.name]).join(' '));
      var tds = cols.map(function (c) { return '<td data-col="' + c[0] + '" data-label="' + E(c[1]) + '"' + (c[3] ? ' class="' + c[3] + '"' : '') + '>' + (c[2](m) || '<span class="muted">—</span>') + '</td>'; }).join('');
      var act = '<button type="button" class="actionbtn" onclick="v1414ViewMember(\'' + E(m.id) + '\')">Xem</button>' +
        (canManage() ? '<button type="button" class="actionbtn" onclick="openMember(\'' + E(m.id) + '\')">Sửa</button>' : '') +
        '<button type="button" class="actionbtn iconact" title="In hồ sơ" aria-label="In hồ sơ" onclick="v1423PrintMember(\'' + E(m.id) + '\')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9V3h12v6"></path><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="7"></rect></svg></button>' +
        (canManage() ? '<button type="button" class="actionbtn danger" onclick="v1423DeleteMember(\'' + E(m.id) + '\')">Xóa</button>' : '');
      return '<tr data-search="' + E(search) + '" data-status="' + E(m.status || '') + '" data-group="' + E(m.group || '') + '" data-kind="' + E(m.kind || '') + '" data-joined="' + E(m.joined || '') + '">' +
        '<td class="v1423-stt" data-label="STT">' + (i + 1) + '</td>' +
        '<td class="v1423-name" data-label="Họ và tên"><b>' + E(m.name) + '</b><small>' + E(m.id) + '</small></td>' + tds +
        '<td class="v1423-act" data-label="Thao tác"><div class="v1423-actions">' + act + '</div></td></tr>';
    }).join('');
    var menu = cols.map(function (c) { return '<label><input type="checkbox" ' + (vis.indexOf(c[0]) >= 0 ? 'checked ' : '') + 'onchange="v1423ToggleCol(\'' + c[0] + '\',this.checked)"> ' + E(c[1]) + '</label>'; }).join('');
    return head('Quản lý đoàn viên', 'Danh sách hồ sơ tập trung, đầy đủ thông tin. Mở từng hồ sơ để xem chi tiết và lịch sử tham gia.', '<div class="page-actions">' + actions + '</div>') +
      '<div id="v1423Members"><style id="v1423ColStyle">' + colCss(vis) + '</style>' +
      '<div class="v1414-summary"><div class="v1414-summary-card"><span>Tổng hồ sơ</span><strong>' + list.length + '</strong></div><div class="v1414-summary-card"><span>Đoàn viên</span><strong>' + list.filter(function (m) { return m.kind === 'Đoàn viên'; }).length + '</strong></div><div class="v1414-summary-card"><span>Thanh niên</span><strong>' + list.filter(function (m) { return m.kind === 'Thanh niên'; }).length + '</strong></div><div class="v1414-summary-card"><span>Cần rà soát</span><strong>' + list.filter(needsReview).length + '</strong></div></div>' +
      '<div class="v1423-toolbar"><input id="v1423Search" type="search" placeholder="Tìm theo mã, họ tên, địa chỉ, số điện thoại, đội dân cư, thông tin riêng…" oninput="v1423FilterMembers()">' +
      '<select id="v1423Status" onchange="v1423FilterMembers()" aria-label="Lọc tình trạng sinh hoạt">' + opt(uniq(list.map(function (m) { return m.status; }).concat(STATUS.slice(0, 1))), 'Tất cả tình trạng sinh hoạt') + '</select>' +
      '<select id="v1423Group" onchange="v1423FilterMembers()" aria-label="Lọc đội dân cư">' + opt(uniq(list.map(function (m) { return m.group; })), 'Tất cả đội dân cư') + '</select>' +
      '<select id="v1423Kind" onchange="v1423FilterMembers()" aria-label="Lọc loại hồ sơ">' + opt(uniq(list.map(function (m) { return m.kind; })), 'Tất cả loại hồ sơ') + '</select>' +
      '<select id="v1423Joined" onchange="v1423FilterMembers()" aria-label="Lọc kết nạp">' + opt(uniq(list.map(function (m) { return m.joined; })), 'Tất cả tình trạng kết nạp') + '</select>' +
      '<details class="v1423-colmenu"><summary>⚙ Cột hiển thị</summary><div class="v1423-colbox">' + menu + '<div class="v1423-colbtns"><button type="button" class="btn" onclick="v1423Cols(\'all\')">Hiện tất cả</button><button type="button" class="btn" onclick="v1423Cols(\'default\')">Mặc định</button></div></div></details></div>' +
      '<section class="v1414-table-panel"><div class="v1414-table-head"><h2>Danh sách hồ sơ</h2><span class="muted small" id="v1423Count">' + list.length + ' hồ sơ · Sắp xếp theo tên · kéo ngang để xem thêm cột</span></div>' +
      '<div class="v1423-table-wrap"><table class="v1423-table rt-cards"><thead><tr><th class="v1423-stt">STT</th><th class="v1423-name">Họ và tên / mã hồ sơ</th>' + cols.map(function (c) { return '<th data-col="' + c[0] + '">' + E(c[1]) + '</th>'; }).join('') + '<th class="v1423-act">Thao tác</th></tr></thead><tbody id="v1423Rows">' +
      (rows || '<tr><td colspan="' + (cols.length + 3) + '" class="empty">Chưa có hồ sơ. Bấm “Thêm hồ sơ” hoặc “Nhập Excel”.</td></tr>') + '</tbody></table></div></section></div>';
  };
  try { membersPage = window.membersPage; } catch (e) {}

  window.v1423FilterMembers = function () {
    var q = norm((document.getElementById('v1423Search') || {}).value || ''), s = (document.getElementById('v1423Status') || {}).value || '', gp = (document.getElementById('v1423Group') || {}).value || '', k = (document.getElementById('v1423Kind') || {}).value || '', j = (document.getElementById('v1423Joined') || {}).value || '';
    var shown = 0, rows = document.querySelectorAll('#v1423Rows tr[data-search]');
    rows.forEach(function (r) {
      var ok = (!q || r.dataset.search.indexOf(q) >= 0) && (!s || r.dataset.status === s) && (!gp || r.dataset.group === gp) && (!k || r.dataset.kind === k) && (!j || r.dataset.joined === j);
      r.style.display = ok ? '' : 'none'; if (ok) shown++;
    });
    var c = document.getElementById('v1423Count'); if (c) c.textContent = shown + '/' + rows.length + ' hồ sơ';
  };
  function saveCols(list) { try { localStorage.setItem(COL_KEY, JSON.stringify(list)); } catch (e) {} var st = document.getElementById('v1423ColStyle'); if (st) st.textContent = colCss(list); }
  window.v1423ToggleCol = function (k, on) { var v = visibleCols().filter(function (x) { return x !== k; }); if (on) v.push(k); saveCols(v); };
  window.v1423Cols = function (mode) {
    saveCols(mode === 'all' ? COLS.map(function (c) { return c[0]; }) : COLS.map(function (c) { return c[0]; }).filter(function (k) { return DEFAULT_OFF.indexOf(k) < 0; }));
    document.querySelectorAll('.v1423-colbox input[type=checkbox]').forEach(function (cb) { var m = /'([^']+)'/.exec(cb.getAttribute('onchange') || ''); if (m) cb.checked = visibleCols().indexOf(m[1]) >= 0; });
  };

  /* ---------------- 3. Xóa hồ sơ (đúng nghĩa "Xóa") ---------------- */
  window.v1423DeleteMember = function (id) {
    if (!canManage()) return toast('Bạn không có quyền xóa hồ sơ đoàn viên.');
    var m = members().find(function (x) { return String(x.id) === String(id); }); if (!m) return;
    var att = arr(db.attendance).filter(function (r) { return String(r.memberId) === String(id); }).length;
    var aw = arr(db.awards).filter(function (a) { return String(a.memberId) === String(id) || (a.member && T(a.member) === T(m.name)); }).length;
    var msg = 'XÓA VĨNH VIỄN hồ sơ “' + T(m.name) + '” (' + m.id + ')?\n\n' + (att || aw ? 'Hồ sơ này đang có ' + att + ' lượt điểm danh và ' + aw + ' khen thưởng liên quan; các bản ghi đó sẽ không còn gắn với hồ sơ.\n\n' : '') +
      'Thao tác này không thể hoàn tác. Nếu chỉ muốn ngừng theo dõi, hãy bấm Hủy rồi đổi “Tình trạng sinh hoạt” sang “Không còn sinh hoạt”.';
    if (!confirm(msg)) return;
    db.members = members().filter(function (x) { return String(x.id) !== String(id); });
    if (typeof logAction === 'function') logAction('Xóa hồ sơ đoàn viên', T(m.name) + ' · ' + m.id);
    if (save() === false) return;
    render(); toast('Đã xóa hồ sơ ' + T(m.name));
  };

  /* ---------------- 4. In phiếu hồ sơ ---------------- */
  window.v1423PrintMember = function (id) {
    var m = members().find(function (x) { return String(x.id) === String(id); }); if (!m) return toast('Không tìm thấy hồ sơ.');
    var sec = isSec() || isOwn(m);
    var rows = F.filter(function (fd) { return fd.k !== 'name' && !(fd.s && !sec) && !fd.acct && (fd.k !== 'cccd' || window.v1426CccdOn()); }).map(function (fd) {
      var v = T(m[fd.k]); if (fd.t === 'date') v = dmy(v);
      return '<tr><th>' + E(fd.l) + '</th><td>' + (E(v) || '—') + '</td></tr>';
    }).join('');
    var doc = '<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Hồ sơ ' + E(m.name) + '</title><style>body{font:14px/1.5 "Times New Roman",serif;margin:28px;color:#111}h1,h2,p{text-align:center;margin:0}h1{font-size:16px;text-transform:uppercase}h2{font-size:20px;margin:16px 0 4px;text-transform:uppercase}table{width:100%;border-collapse:collapse;margin-top:14px}th,td{border:1px solid #444;padding:6px 8px;vertical-align:top;text-align:left}th{width:34%;background:#f1f5f9;font-weight:600}.sign{display:flex;justify-content:space-between;margin-top:34px;text-align:center}.sign div{width:42%}.sign i{display:block;margin-top:70px;font-style:normal;color:#555}@media print{body{margin:14mm}}</style></head><body>' +
      '<h1>Đoàn TNCS Hồ Chí Minh</h1><h1>Chi đoàn Thôn Ba Lăng</h1><h2>Hồ sơ ' + (m.kind === 'Đoàn viên' ? 'đoàn viên' : 'thanh niên') + '</h2><p>' + E(m.name) + ' — ' + E(m.id) + '</p>' +
      '<table><tbody>' + rows + '</tbody></table><p style="text-align:right;margin-top:18px">Ngày in: ' + dmy(nowIso().slice(0, 10)) + '</p>' +
      '<div class="sign"><div><b>Người lập phiếu</b><i>(Ký, ghi rõ họ tên)</i></div><div><b>Bí thư Chi đoàn xác nhận</b><i>(Ký, ghi rõ họ tên)</i></div></div></body></html>';
    var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(fr);
    fr.srcdoc = doc; fr.onload = function () { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Không mở được hộp thoại in.'); } setTimeout(function () { fr.remove(); }, 60000); };
  };
  function wrapView(name) {
    var o = window[name]; if (typeof o !== 'function' || o.__v1423) return;
    window[name] = function (id) {
      var r = o.apply(this, arguments);
      try { var foot = document.querySelector('.modal .modalfoot'); if (foot && !foot.querySelector('.v1423-print')) foot.insertAdjacentHTML('afterbegin', '<button type="button" class="btn v1423-print" onclick="v1423PrintMember(\'' + E(id) + '\')">🖨 In hồ sơ</button>'); } catch (e) {}
      return r;
    };
    window[name].__v1423 = true;
  }
  wrapView('v1414ViewMember'); wrapView('viewMember');

  /* ---------------- 5. Mẫu Excel nhập danh sách ---------------- */
  var TEMPLATE_HEAD = ['Mã hồ sơ', 'Họ và tên', 'Ngày sinh', 'Giới tính', 'Địa chỉ', 'Họ tên bố/mẹ', 'Đội dân cư', 'Loại hồ sơ', 'Tình trạng sinh hoạt', 'Tình trạng kết nạp Đoàn', 'Ngày vào Đoàn', 'Nơi kết nạp', 'Số quyết định kết nạp', 'Số điện thoại', 'Email', 'Link Facebook', 'Trình độ / học vấn', 'Nghề nghiệp / nơi học tập, làm việc', 'Ghi chú', 'Thông tin bổ sung', 'Ghi chú cá nhân', 'Số CCCD'];
  window.v1423DownloadMemberTemplate = function () {
    var ex = ['BL001', 'Nguyễn Văn A', '2002-05-20', 'Nam', 'Thôn Ba Lăng', 'Nguyễn Văn B', 'Đội 1', 'Đoàn viên', 'Đang sinh hoạt', 'Đã kết nạp Đoàn', '2020-03-26', 'Chi đoàn Thôn Ba Lăng', '', '0900000000', '', '', 'THPT', 'Sinh viên', '', '', '', ''];
    var idx = TEMPLATE_HEAD.indexOf('Số CCCD'), th = TEMPLATE_HEAD.slice(), te = ex.slice(); if (!window.v1426CccdOn() && idx >= 0) { th.splice(idx, 1); te.splice(idx, 1); }
    var rows = [th, te];
    if (window.BalangXlsx && typeof window.BalangXlsx.download === 'function') { window.BalangXlsx.download([{ name: 'Mau_nhap_doan_vien', rows: rows }], 'Mau_nhap_doan_vien.xlsx'); return; }
    if (typeof csvDownload === 'function') csvDownload('mau-nhap-doan-vien.csv', rows);
  };
  var origImport = window.v1413OpenExcelImport;
  if (typeof origImport === 'function' && !origImport.__v1423) {
    window.v1413OpenExcelImport = function () {
      var r = origImport.apply(this, arguments);
      try {
        var foot = document.querySelector('.modal .modalfoot');
        if (foot && !foot.querySelector('.v1423-template')) foot.insertAdjacentHTML('afterbegin', '<button type="button" class="btn v1423-template" onclick="v1423DownloadMemberTemplate()">↓ Tải mẫu Excel</button>');
        var note = document.querySelector('.modal p.muted.small');
        if (note) note.insertAdjacentHTML('beforeend', ' Cột <b>Số CCCD</b> nên định dạng kiểu Văn bản để không mất số 0 đầu.');
      } catch (e) {}
      return r;
    };
    window.v1413OpenExcelImport.__v1423 = true;
  }
})();
