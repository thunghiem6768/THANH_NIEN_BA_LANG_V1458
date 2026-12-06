
/* V140.9 – Sửa giao diện theo phản hồi: hồ sơ đoàn viên đầy đủ, khen thưởng, tin tức dạng bài đăng, BCH các nhiệm kỳ,
   tên đăng nhập tách khỏi tên hiển thị, sửa quét QR (window.db). */
(function () {
'use strict';
/* window.db: `db` khai báo kiểu let nên trước đây window.db luôn trống → "Không tìm thấy hoạt động cần điểm danh". */
try { Object.defineProperty(window, 'db', { get: function () { return db; }, set: function (v) { db = v; }, configurable: true }); } catch (e) {}
var A = function (k) { return db[k] || (db[k] = []); };
var E = function (s) { return esc(s == null ? '' : s); };
var D = function (s) { return s ? (typeof fmt === 'function' ? fmt(s) : String(s)) : ''; };
var norm = function (s) { return String(s == null ? '' : s).trim().toLowerCase(); };
var iso = function () { return new Date().toISOString(); };
var curName = function () { return norm(activeDemoName); };
function tpl(html) { var t = document.createElement('template'); t.innerHTML = html; return t; }
/* ================= 1. Hồ sơ đoàn viên đầy đủ ================= */
var MF = [['birth', 'Ngày sinh', 'date'], ['gender', 'Giới tính'], ['address', 'Địa chỉ'], ['group', 'Đội dân cư'], ['kind', 'Loại hồ sơ'], ['status', 'Tình trạng sinh hoạt'],
  ['joined', 'Tình trạng kết nạp Đoàn'], ['joinDate', 'Ngày vào Đoàn', 'date'], ['admissionPlace', 'Nơi kết nạp'], ['admissionDecision', 'Số quyết định kết nạp'], ['phone', 'Số điện thoại'], ['email', 'Email'], ['facebook', 'Link Facebook'],
  ['education', 'Trình độ / học vấn'], ['occupation', 'Nghề nghiệp / nơi học tập, làm việc'],
  ['notes', 'Ghi chú'], ['extra', 'Thông tin bổ sung'], ['personalNote', 'Ghi chú cá nhân']];
function memberDetail(m) {
  return '<div class="detailgrid"><div><small>Họ và tên</small><b>' + E(m.name) + '</b></div><div><small>Mã hồ sơ</small><b>' + E(m.id) + '</b></div>' +
    MF.map(function (f) { var v = m[f[0]]; return '<div><small>' + f[1] + '</small><b>' + (v ? E(f[2] === 'date' ? D(v) : v) : '—') + '</b></div>'; }).join('') + '</div>';
}
window.viewMember = function (id) {
  var m = A('members').find(function (x) { return String(x.id) === String(id); }); if (!m) return toast('Không tìm thấy hồ sơ.');
  modal('Hồ sơ: ' + esc(m.name), memberDetail(m), function () { closeModal(); }, 'Đóng');
};
var _mp = window.membersPage;
window.membersPage = function () {
  var html = _mp.apply(this, arguments);
  try {
    var t = tpl(html), table = t.content.querySelector('table'); if (!table) return html;
    var ths = Array.prototype.slice.call(table.querySelectorAll('thead th')), ix = ths.findIndex(function (x) { return /Hồ sơ/.test(x.textContent); }); if (ix < 0) return html;
    var cols = ['Ngày sinh', 'Giới tính', 'Địa chỉ'], ref = ths[ix];
    cols.slice().reverse().forEach(function (c) { var th = document.createElement('th'); th.textContent = c; ref.after(th); });
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      var tds = tr.querySelectorAll('td');
      if (tds.length === 1 && tds[0].getAttribute('colspan')) { tds[0].setAttribute('colspan', String(+tds[0].getAttribute('colspan') + 3)); return; }
      var btn = tr.querySelector('[onclick*="openMember("]'), mm = btn && /openMember\('([^']+)'/.exec(btn.getAttribute('onclick') || ''), m = null;
      if (mm) m = A('members').find(function (x) { return String(x.id) === mm[1]; });
      if (!m) { var ds = tr.getAttribute('data-search') || ''; m = A('members').find(function (x) { return ds.indexOf(norm(x.id) + ' ') === 0; }); }
      m = m || {}; var cell = tds[ix];
      [['Địa chỉ', m.address || '—'], ['Giới tính', m.gender || '—'], ['Ngày sinh', m.birth ? D(m.birth) : '—']].forEach(function (c) { var td = document.createElement('td'); td.setAttribute('data-label', c[0]); td.textContent = c[1]; if (c[0] === 'Địa chỉ') td.className = 'longtext'; cell.after(td); });
      var act = tr.querySelector('.actions'); if (act && m.id) act.insertAdjacentHTML('afterbegin', '<button class="actionbtn" onclick="viewMember(\'' + E(m.id) + '\')" type="button">Xem</button>');
    });
    return t.innerHTML;
  } catch (e) { return html; }
};
window.openMember = function (memberId) {
  memberId = memberId || '';
  var m = A('members').find(function (x) { return x.id === memberId; }) || {}, rn = String(currentRole || '').trim(), isDv = ['Đoàn viên', 'Thanh niên'].indexOf(rn) >= 0;
  var own = !!memberId && !!curName() && norm(m.name) === curName();
  if (isDv && (!own || !memberId)) return toast('Đoàn viên chỉ được xem và cập nhật hồ sơ cá nhân.');
  var before = JSON.stringify(m), v = function (k, d) { return m[k] || d || ''; };
  var body = isDv
    ? field('Họ và tên', 'name', v('name'), 'text', true, false, 'readonly') + field('Mã hồ sơ', 'id', v('id'), 'text', true, false, 'readonly') + field('Số điện thoại', 'phone', v('phone'), 'tel') + field('Email', 'email', v('email'), 'email') +
      field('Địa chỉ', 'address', v('address'), 'text', false, true) + field('Link Facebook', 'facebook', v('facebook'), 'url') + field('Ghi chú cá nhân', 'personalNote', v('personalNote'), 'textarea', false, true)
    : field('Họ và tên', 'name', v('name'), 'text', true) + field('Mã hồ sơ', 'id', v('id', 'BL' + String(Date.now()).slice(-5)), 'text', true) + field('Ngày sinh', 'birth', v('birth'), 'date') +
      selectField('Giới tính', 'gender', ['Nam', 'Nữ', 'Khác'], v('gender')) + field('Địa chỉ', 'address', v('address'), 'text', false, true) + field('Đội dân cư', 'group', v('group', 'Đội 1')) +
      selectField('Loại hồ sơ', 'kind', ['Đoàn viên', 'Thanh niên', 'Đã trưởng thành Đoàn'], v('kind', 'Đoàn viên')) +
      selectField('Tình trạng sinh hoạt', 'status', ['Đang sinh hoạt', 'Học tập/làm việc xa', 'Chuyển sinh hoạt', 'Trưởng thành Đoàn', 'Chờ bổ sung', 'Chờ xác minh'], v('status', 'Đang sinh hoạt')) +
      selectField('Tình trạng kết nạp Đoàn', 'joined', ['Đã kết nạp Đoàn', 'Chưa kết nạp Đoàn', 'Đang xác minh'], v('joined', 'Chưa kết nạp Đoàn')) + field('Ngày vào Đoàn', 'joinDate', v('joinDate'), 'date') + field('Nơi kết nạp', 'admissionPlace', v('admissionPlace')) + field('Số quyết định kết nạp', 'admissionDecision', v('admissionDecision')) +
      field('Số điện thoại', 'phone', v('phone'), 'tel') + field('Email', 'email', v('email'), 'email') + field('Link Facebook', 'facebook', v('facebook'), 'url') +
      field('Trình độ / học vấn', 'education', v('education')) + field('Nghề nghiệp / nơi học tập, làm việc', 'occupation', v('occupation')) +
      field('Ghi chú', 'notes', v('notes'), 'textarea', false, true) + field('Thông tin bổ sung', 'extra', v('extra'), 'textarea', false, true);
  modal(memberId ? 'Cập nhật hồ sơ đoàn viên' : 'Thêm đoàn viên / thanh niên', body, function (f) {
    var g = function (k) { return f.get(k); }, o;
    if (isDv) o = { phone: g('phone'), email: g('email'), address: g('address'), facebook: g('facebook'), personalNote: g('personalNote') };
    else { o = {}; ['id', 'name', 'birth', 'gender', 'address', 'joined', 'group', 'kind', 'status', 'joinDate', 'admissionPlace', 'admissionDecision', 'phone', 'email', 'facebook', 'education', 'occupation', 'notes', 'extra'].forEach(function (k) { o[k] = g(k); }); }
    if (memberId) { Object.assign(m, o); if (before !== JSON.stringify(m)) A('memberHistory').push({ id: 'MH' + Date.now(), memberId: m.id, action: 'Cập nhật thông tin cá nhân', detail: 'Thông tin hồ sơ được chỉnh sửa', at: iso(), by: activeDemoName || currentRole }); }
    else { if (A('members').some(function (x) { return x.id === o.id; })) return alert('Mã hồ sơ đã tồn tại.'); o.createdAt = iso(); A('members').push(o); A('memberHistory').push({ id: 'MH' + Date.now(), memberId: o.id, action: 'Tạo hồ sơ', detail: 'Tạo hồ sơ đoàn viên/thanh niên', at: iso(), by: activeDemoName || currentRole }); }
    if (!save()) return; closeModal(); render(); toast('Đã lưu hồ sơ.');
  });
};
var _mpp = window.memberProfilePage;
if (typeof _mpp === 'function') window.memberProfilePage = function () {
  var html = _mpp.apply(this, arguments), m = A('members').find(function (x) { return norm(x.name) === curName(); });
  if (!m) return html; var panel = '<div class="panel"><div class="panelhead"><h2>Thông tin cá nhân đầy đủ</h2></div>' + memberDetail(m) + '</div>', i = html.indexOf('<div class="panel');
  return i < 0 ? html + panel : html.slice(0, i) + panel + html.slice(i);
};
/* ================= 2. Khen thưởng ================= */
window.awardsPage = function () {
  var edit = can('awards_edit'), rows = A('awards').slice();
  if (!edit) rows = rows.filter(function (a) { return norm(a.member) === curName(); });
  rows.sort(function (a, b) { return String(b.awardDate || b.date || b.year || '').localeCompare(String(a.awardDate || a.date || a.year || '')); });
  return head('Khen thưởng', 'Danh hiệu và nội dung thành tích được ghi riêng; mỗi hồ sơ có số quyết định.', edit ? btn('＋ Thêm khen thưởng', 'openAward()', 'primary') : '') +
    '<div class="panel"><div class="panelhead"><h2>' + (edit ? 'Danh sách khen thưởng' : 'Lịch sử khen thưởng của ' + E(activeDemoName || 'bạn')) + '</h2><span class="muted">' + rows.length + ' hồ sơ</span></div><div class="tablewrap"><table><thead><tr><th class="col-stt">STT</th><th>Họ và tên</th><th class="col-title">Danh hiệu</th><th class="col-wide">Nội dung thành tích</th><th class="col-center">Đơn vị khen</th><th class="col-center">Hình thức</th><th class="col-center col-nowrap">Số quyết định</th><th class="col-center col-nowrap">Ngày khen</th><th>Năm</th><th>Ghi chú</th>' + (edit ? '<th>Thao tác</th>' : '') + '</tr></thead><tbody>' +
    (rows.map(function (a, i) {
      return '<tr><td class="col-stt" data-label="STT">' + (i + 1) + '</td><td data-label="Họ và tên"><b>' + E(a.member || '—') + '</b></td><td class="col-title" data-label="Danh hiệu">' + E(a.title || '—') + '</td><td class="longtext col-wide" data-label="Nội dung thành tích">' + E(a.achievement || '—') + '</td><td class="col-center" data-label="Đơn vị khen">' + E(a.unit || a.level || '—') + '</td><td class="col-center" data-label="Hình thức">' + E(a.form || '—') + '</td><td class="col-center col-nowrap" data-label="Số quyết định">' + E(a.decision || '—') + '</td><td class="col-center col-nowrap" data-label="Ngày khen">' + E(D(a.awardDate || a.date || '') || '—') + '</td><td data-label="Năm">' + E(a.year || '—') + '</td><td class="longtext" data-label="Ghi chú">' + E(a.notes || '—') + '</td>' +
        (edit ? '<td data-label="Thao tác"><div class="actions"><button class="actionbtn" onclick="openAward(\'' + E(a.id) + '\')" type="button">Sửa</button><button class="actionbtn danger" onclick="deleteRecord(\'awards\',\'' + E(a.id) + '\',\'khen thưởng\')" type="button">Xóa</button></div></td>' : '') + '</tr>';
    }).join('') || '<tr><td colspan="' + (edit ? 11 : 10) + '" class="empty">' + (edit ? 'Chưa có hồ sơ khen thưởng.' : 'Bạn chưa có hồ sơ khen thưởng nào được ghi nhận.') + '</td></tr>') + '</tbody></table></div></div>';
};
window.openAward = function (id) {
  id = id || ''; if (!can('awards_edit')) return toast('Bạn không có quyền quản lý khen thưởng');
  var a = A('awards').find(function (x) { return String(x.id) === String(id); }) || {}, names = A('members').map(function (m) { return m.name; });
  if (!names.length) return toast('Chưa có đoàn viên nào để khen thưởng. Hãy thêm hồ sơ đoàn viên trước.');
  var forms = ['Giấy khen', 'Bằng khen', 'Tuyên dương', 'Khác'], curForm = a.form && forms.indexOf(a.form) < 0 ? 'Khác' : (a.form || 'Giấy khen');
  modal(id ? 'Sửa hồ sơ khen thưởng' : 'Thêm người được khen thưởng',
    selectField('Họ và tên người được khen', 'member', names, a.member || names[0]) + field('Danh hiệu', 'title', a.title || '', 'text', true, true, 'placeholder="Ví dụ: Đoàn viên xuất sắc"') +
    field('Nội dung thành tích', 'achievement', a.achievement || '', 'textarea', true, true, 'placeholder="Mô tả thành tích được ghi nhận"') + field('Số quyết định', 'decision', a.decision || '', 'text', false, false, 'placeholder="Ví dụ: 12/QĐ-ĐTN"') +
    field('Đơn vị khen', 'unit', a.unit || a.level || '', 'text', true, false, 'placeholder="Đoàn xã, Chi đoàn…"') + selectField('Hình thức khen thưởng', 'form', forms, curForm) +
    field('Hình thức khác', 'formOther', curForm === 'Khác' ? (a.form || '') : '', 'text', false, true, 'placeholder="Chỉ điền khi chọn Khác"') + field('Ngày khen thưởng', 'date', a.awardDate || a.date || new Date().toISOString().slice(0, 10), 'date', true) +
    field('Năm khen thưởng', 'year', a.year || String(new Date().getFullYear()), 'number', true) + field('Ghi chú', 'notes', a.notes || '', 'textarea', false, true),
    function (f) {
      var form = f.get('form') === 'Khác' ? (f.get('formOther') || 'Khác') : f.get('form');
      var o = { id: a.id || 'KT' + Date.now(), member: f.get('member'), title: f.get('title'), achievement: f.get('achievement'), decision: f.get('decision'), unit: f.get('unit'), level: f.get('unit'), form: form, formOther: f.get('formOther'), date: f.get('date'), awardDate: f.get('date'), year: f.get('year'), notes: f.get('notes') };
      if (a.id) Object.assign(a, o); else { o.createdAt = iso(); A('awards').push(o); }
      logAction(id ? 'Sửa khen thưởng' : 'Thêm khen thưởng', o.member + ' · ' + o.title); save(); closeModal(); render(); toast('Đã lưu khen thưởng');
    });
  var sel = document.querySelector('#modalForm select[name="form"]'), other = document.querySelector('#modalForm [name="formOther"]'), box = other && other.closest('.field');
  if (sel && box) { var sync = function () { box.style.display = sel.value === 'Khác' ? '' : 'none'; }; sel.addEventListener('change', sync); sync(); }
};
/* ================= 3. Tin tức dạng bài đăng (giống Facebook) ================= */
window.toggleFeedText = function (b) { if (!b || !b.closest) return; var box = b.closest('.feedtext'); if (!box) return; var open = box.classList.toggle('open'); b.textContent = open ? 'Thu gọn' : 'Xem thêm'; };
window.openFeedImage = function (src) { modal('Ảnh', '<div style="text-align:center"><img alt="" style="max-width:100%;max-height:75vh" src="' + E(src) + '"></div>', function () { closeModal(); }, 'Đóng'); };
var _np = window.newsPage;
window.newsPage = function () {
  var html = _np.apply(this, arguments);
  try {
    var t = tpl(html);
    t.content.querySelectorAll('article.feedpost').forEach(function (a) {
      var av = a.querySelector('.feedavatar'); if (av) { av.textContent = 'CĐ'; av.style.fontSize = '13px'; }
      var nm = a.querySelector('.feedhead b'); if (nm) { nm.textContent = 'Chi Đoàn thôn Ba Lăng'; var pl = a.querySelector('.feedhead .pill'); if (pl) { pl.style.marginLeft = '8px'; pl.style.verticalAlign = 'middle'; nm.insertAdjacentElement('afterend', pl); } }
      var p = a.querySelector(':scope > p');
      if (p) { var box = document.createElement('div'); box.className = 'feedtext'; p.className = 'feedclamp'; p.style.whiteSpace = 'pre-wrap'; p.replaceWith(box); box.appendChild(p); box.insertAdjacentHTML('beforeend', '<button type="button" class="seemore" onclick="toggleFeedText(this)">Xem thêm</button>'); }
      var media = a.querySelector('.feedmedia');
      if (media) {
        var items = Array.prototype.slice.call(media.children); media.setAttribute('data-n', String(Math.min(items.length, 4)));
        items.forEach(function (it, i) {
          var img = it.querySelector('img'); if (img) img.setAttribute('onclick', 'openFeedImage(this.src)');
          if (i >= 4) it.style.display = 'none';
          if (i === 3 && items.length > 4) { it.style.position = 'relative'; it.insertAdjacentHTML('beforeend', '<span class="feedmore">+' + (items.length - 4) + '</span>'); }
        });
      }
    });
    return t.innerHTML;
  } catch (e) { return html; }
};
/* ================= 5. Tên đăng nhập tách riêng khỏi tên hiển thị ================= */
var dispName = function (a) { var m = A('members').find(function (x) { return String(x.id) === String(a.memberId); }); return a.name || (m && m.name) || a.personName || a.username || ''; };
window.v1409DispName = dispName;
var _oa = window.openAccount;
window.openAccount = function (id) {
  id = id || ''; var before = A('accounts').map(function (a) { return a.id; });
  var r = _oa.apply(this, arguments), form = document.querySelector('#modalForm'); if (!form) return r;
  var a = A('accounts').find(function (x) { return x.id === id; }) || {}, un = form.querySelector('[name="username"]'), ps = form.querySelector('[name="person"]');
  if (un) { un.value = a.username || a.name || ''; var lb = un.closest('.field') && un.closest('.field').querySelector('label'); if (lb) lb.textContent = 'Tên đăng nhập * (chỉ dùng để đăng nhập; viết liền, không dấu)'; un.setAttribute('autocapitalize', 'off'); un.setAttribute('autocomplete', 'off'); }
  if (ps) { var lp = ps.closest('.field') && ps.closest('.field').querySelector('label'); if (lp) lp.textContent = 'Người sử dụng tài khoản (hiển thị tên đoàn viên này)'; var rs0 = form.querySelector('[name="role"]'), cp = a.personName || a.name; ps.innerHTML = '<option value="">-- Chọn người sử dụng --</option>' + A('members').map(function (m) { return '<option' + (m.name === cp ? ' selected' : '') + '>' + E(m.name) + '</option>'; }).join(''); if (rs0) rs0.onchange = null; ps.closest('.field').insertAdjacentHTML('beforeend', '<div class="muted small">Tên hiển thị trong website sẽ lấy theo hồ sơ đoàn viên được chọn.</div>'); }
  var typed = '';
  form.addEventListener('submit', function (e) {
    typed = un ? un.value.trim() : ''; if (!typed) { e.preventDefault(); e.stopImmediatePropagation(); return toast('Vui lòng nhập tên đăng nhập.'); }
    var rl = form.querySelector('[name="role"]'); if (ps && rl && rl.value !== 'Bí thư' && !ps.value) { e.preventDefault(); e.stopImmediatePropagation(); return toast('Hãy chọn người sử dụng từ danh sách hồ sơ đoàn viên (tên hiển thị sẽ lấy theo hồ sơ này).'); }
    var dup = A('accounts').some(function (x) { return x.id !== id && norm(x.username || x.name) === norm(typed); });
    if (dup) { e.preventDefault(); e.stopImmediatePropagation(); toast('Tên đăng nhập này đã có người dùng. Vui lòng chọn tên khác.'); }
  }, true);
  form.addEventListener('submit', function () {
    var apply = function () { var acc = id ? A('accounts').find(function (x) { return x.id === id; }) : A('accounts').find(function (x) { return before.indexOf(x.id) < 0; }); if (acc && typed && acc.username !== typed) { acc.username = typed; save(); } };
    setTimeout(apply, 0); setTimeout(apply, 400);
  });
  return r;
};

/* ================= 5b. Đổi người sử dụng tài khoản (bàn giao Bí thư) / gắn hồ sơ đoàn viên ================= */
function curAcc() { var id = (sessionStorage.getItem('balang_current_account_id')); return A('accounts').find(function (a) { return String(a.id) === String(id); }) || null; }
window.openUserIdentity = function (accountId, note) {
  if (currentRole !== 'Bí thư') return toast('Chỉ Bí thư được đổi người sử dụng tài khoản. Hãy nhờ Bí thư thực hiện.');
  var a = accountId ? A('accounts').find(function (x) { return String(x.id) === String(accountId); }) : curAcc(); if (!a) return toast('Không tìm thấy tài khoản.');
  var ms = A('members').slice().sort(function (x, y) { return String(x.name).localeCompare(String(y.name), 'vi'); }), cur = ms.find(function (m) { return String(m.id) === String(a.memberId); });
  var body = (note ? '<div class="notice">' + E(note) + '</div>' : '') +
    '<div class="field full"><label>Người sử dụng tài khoản</label><select name="memberId"><option value="">— Không có trong danh sách (nhập họ tên bên dưới) —</option>' + ms.map(function (m) { return '<option value="' + E(m.id) + '"' + (cur && cur.id === m.id ? ' selected' : '') + '>' + E(m.name) + ' · ' + E(m.id) + '</option>'; }).join('') + '</select></div>' +
    field('Họ tên hiển thị (chỉ cần khi người này chưa có hồ sơ đoàn viên)', 'displayName', cur ? '' : (a.name || ''), 'text', false, true) +
    '<p class="muted small">Tên đăng nhập: <b>' + E(a.username || a.name) + '</b> — không thay đổi, chỉ dùng để đăng nhập. Dùng mục này khi bàn giao tài khoản cho người khác hoặc để gắn tài khoản với hồ sơ đoàn viên của chính mình.</p>';
  modal('Người sử dụng tài khoản · ' + (a.username || a.name), body, function (f) {
    var mid = f.get('memberId'), m = mid ? ms.find(function (x) { return String(x.id) === String(mid); }) : null, nm = m ? m.name : String(f.get('displayName') || '').trim();
    if (!nm) return toast('Hãy chọn người sử dụng hoặc nhập họ tên hiển thị.');
    var old = a.name; if (!a.username) a.username = old; /* giữ nguyên tên đăng nhập khi đổi tên hiển thị */ a.name = nm; a.personName = nm; a.memberId = m ? m.id : '';
    if (String(a.id) === String((sessionStorage.getItem('balang_current_account_id')))) { activeDemoName = m ? m.name : ''; sessionStorage.setItem('balang_demo_name', activeDemoName); }
    logAction('Đổi người sử dụng tài khoản', (a.username || old) + ': ' + old + ' → ' + nm); save(); closeModal();
    if (window.v1408 && window.v1408.refreshMe) window.v1408.refreshMe(); else render();
    toast(m ? 'Đã gắn tài khoản với hồ sơ ' + m.name + '. Hãy thực hiện lại thao tác bạn vừa làm.' : 'Đã cập nhật người sử dụng tài khoản.');
  });
};
/* Gọi từ các chức năng cần biết "bạn là đoàn viên nào" (xin phép, quét QR…) khi tài khoản chưa gắn hồ sơ. */
window.v1409NeedMember = function () {
  if (currentRole === 'Bí thư') return window.openUserIdentity(null, 'Tài khoản của bạn chưa được gắn với hồ sơ đoàn viên. Hãy chọn hồ sơ của bạn rồi bấm Lưu, sau đó thực hiện lại thao tác.');
  return toast('Tài khoản của bạn chưa được gắn với hồ sơ đoàn viên. Hãy nhờ Bí thư gắn ở mục Tài khoản & phân quyền.');
};
function fixLegacyNotices() {
  var unlinked = typeof demoMember === 'function' && !demoMember(), c = document.getElementById('content'); if (!c || !unlinked) return;
  var re = /thanh trên|người demo|hồ sơ demo|tên đoàn viên demo|tài khoản demo|Bản demo chưa có đăng nhập thật/i;
  var msg = currentRole === 'Bí thư' ? '<b>Tài khoản của bạn chưa được gắn với hồ sơ đoàn viên.</b> <button type="button" class="btn primary" onclick="openUserIdentity(null)">Gắn hồ sơ của tôi</button>' : '<b>Tài khoản của bạn chưa được gắn với hồ sơ đoàn viên.</b> Hãy nhờ Bí thư gắn ở mục Tài khoản &amp; phân quyền.';
  c.querySelectorAll('.notice').forEach(function (n) { if (re.test(n.textContent)) n.innerHTML = msg; });
  c.querySelectorAll('.pagehead p').forEach(function (p) { if (re.test(p.textContent)) p.textContent = 'Cần gắn tài khoản với hồ sơ đoàn viên để xem và gửi dữ liệu cá nhân.'; });
}
function identityButtons() {
  var ta = document.querySelector('.top-actions'); if (!ta) return;
  var b = document.getElementById('identityBtn');
  if (!b) { b = document.createElement('button'); b.id = 'identityBtn'; b.type = 'button'; b.className = 'btn'; b.textContent = 'Người sử dụng'; b.title = 'Đổi tên/bàn giao người sử dụng tài khoản'; b.addEventListener('click', function () { window.openUserIdentity(null); }); ta.appendChild(b); }
  b.style.display = currentRole === 'Bí thư' ? '' : 'none';
}
var _acp = window.accountsPage;
window.accountsPage = function () {
  var html = _acp.apply(this, arguments);
  try {
    var t = tpl(html), table = t.content.querySelector('table'); if (!table) return html;
    table.querySelectorAll('thead th').forEach(function (th) { if (/Tên hiển thị/.test(th.textContent)) th.textContent = 'Tên hiển thị · Tên đăng nhập'; });
    table.querySelectorAll('tbody tr').forEach(function (tr) {
      var b = tr.querySelector('[onclick*="openAccount("]'), mm = b && /openAccount\('([^']+)'/.exec(b.getAttribute('onclick') || ''); if (!mm) return;
      var a = A('accounts').find(function (x) { return String(x.id) === mm[1]; }), td = tr.querySelector('td'); if (!a || !td) return;
      td.innerHTML = '<b>' + E(dispName(a)) + '</b><div class="muted small">Đăng nhập: ' + E(a.username || a.name) + '</div>'; var ac = tr.querySelector('.actions'); if (ac && currentRole === 'Bí thư') ac.insertAdjacentHTML('afterbegin', '<button class="actionbtn" onclick="openUserIdentity(\'' + E(a.id) + '\')" type="button">Đổi người dùng</button>');
    });
    return t.innerHTML;
  } catch (e) { return html; }
};
/* ================= 6. Tin tức: ẩn nút "Xem thêm" khi nội dung ngắn; kiểu dáng ================= */
function enhance() {
  document.querySelectorAll('.feedtext').forEach(function (box) {
    var p = box.querySelector('.feedclamp'), b = box.querySelector('.seemore'); if (!p || !b || box.classList.contains('open')) return;
    if (p.clientHeight > 0 && p.scrollHeight <= p.clientHeight + 1) b.style.display = 'none';
  });
}

/* ================= 7. Nút Đổi mật khẩu / Đăng xuất ở thanh tab dưới ================= */
function ensureAccountNav() {
  var nav = document.getElementById('nav'), acc = window.v1409Account; if (!nav || !acc) return;
  var sec = nav.querySelector('.v1409-account');
  if (!sec) {
    sec = document.createElement('section'); sec.className = 'nav-group v1409-account';
    sec.innerHTML = '<div class="nav-group-items"><button type="button" class="nav-item" id="pwBtn">🔑 Đổi mật khẩu</button><button type="button" class="nav-item" id="logoutBtn">⎋ Đăng xuất</button></div>';
    nav.appendChild(sec);
    sec.querySelector('#pwBtn').addEventListener('click', function () { window.v1409Account.password(); });
    sec.querySelector('#logoutBtn').addEventListener('click', function () { window.v1409Account.logout(); });
  } else if (nav.lastElementChild !== sec) nav.appendChild(sec);
}
/* ================= 8. Số thông báo chưa đọc trên chuông ================= */
function updateBell() {
  var dot = document.getElementById('notificationDot'); if (!dot) return;
  var n = (db.notifications || []).filter(function (x) { return !x.read && (typeof window.v82Visible !== 'function' || window.v82Visible(x)); }).length;
  dot.className = 'dot badge'; dot.textContent = n > 99 ? '99+' : String(n); dot.style.display = n > 0 ? 'grid' : 'none';
  var b = dot.closest('button'); if (b) b.setAttribute('aria-label', n ? 'Thông báo (' + n + ' chưa đọc)' : 'Thông báo');
}
/* ================= 9. Ngày giờ thống nhất: "18:30 30-12-2026" (giờ Việt Nam) ================= */
var p2 = function (n) { return String(n).padStart(2, '0'); };
function normDates(text) {
  var okAround = function (str, i, len) { var a = i > 0 ? str.charAt(i - 1) : '', z = str.charAt(i + len); return !/[\w\/\-.:]/.test(a) && !/[\w\/\-]/.test(z); };
  var out = text;
  out = out.replace(/(\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)/g, function (m, g, i, str) { return okAround(str, i, m.length) ? fmtDT(m) : m; });
  out = out.replace(/(\d{1,2}):(\d{2})(?::\d{2})?\s+(\d{1,2})\/(\d{1,2})\/(\d{4})/g, function (m, h, mi, d, mo, y) { return p2(h) + ':' + mi + ' ' + p2(d) + '-' + p2(mo) + '-' + y; });
  out = out.replace(/(\d{1,2})\/(\d{1,2})\/(\d{4}),?\s+(\d{1,2}):(\d{2})(?::\d{2})?/g, function (m, d, mo, y, h, mi) { return p2(h) + ':' + mi + ' ' + p2(d) + '-' + p2(mo) + '-' + y; });
  out = out.replace(/\d{4}-\d{2}-\d{2}/g, function (m, i, str) { return okAround(str, i, m.length) ? fmt(m) : m; });
  out = out.replace(/(\d{1,2})\/(\d{1,2})\/(\d{4})/g, function (m, d, mo, y, i, str) { return okAround(str, i, m.length) ? p2(d) + '-' + p2(mo) + '-' + y : m; });
  return out;
}
window.v1409NormDates = function (root) {
  root = root || document.body; if (!root) return;
  var skip = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|CODE|PRE)$/, w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n, list = [];
  while ((n = w.nextNode())) { var p = n.parentNode; if (p && !skip.test(p.nodeName) && /\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/.test(n.nodeValue)) list.push(n); }
  list.forEach(function (t) { var v = normDates(t.nodeValue); if (v !== t.nodeValue) t.nodeValue = v; });
};
var normTimer = 0;
function scheduleNorm() { if (normTimer) return; normTimer = setTimeout(function () { normTimer = 0; try { window.v1409NormDates(document.body); } catch (e) {} }, 30); }
try { new MutationObserver(scheduleNorm).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
var _r = window.render;
window.render = function () { var r = _r.apply(this, arguments); try { enhance(); fixLegacyNotices(); identityButtons(); ensureAccountNav(); updateBell(); window.v1409NormDates(document.body); } catch (e) {} return r; };
if (!document.getElementById('v1409-style')) {
  var st = document.createElement('style'); st.id = 'v1409-style';
  st.textContent = '.feedpost{max-width:680px;width:100%;min-width:0;overflow:hidden;box-sizing:border-box;margin-left:auto;margin-right:auto}.feedpost *{max-width:100%}.feedhead>div:nth-child(2){flex:1;min-width:0}.feedhead{display:flex;gap:10px;align-items:center}.feedavatar{width:42px;height:42px;border-radius:50%;background:#087f45;color:#fff;display:grid;place-items:center;font-weight:700;flex:0 0 auto}' +
    '.feedclamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:8px 0}.feedtext.open .feedclamp{display:block;-webkit-line-clamp:unset;overflow:visible}.seemore{background:none;border:0;color:#087f45;font-weight:700;cursor:pointer;padding:0 0 6px}' +
    '.feedmedia{display:grid;gap:3px;grid-template-columns:repeat(2,minmax(0,1fr));margin:6px 0;border-radius:10px;overflow:hidden}.feedmedia[data-n="1"]{grid-template-columns:minmax(0,1fr)}.feedmedia>*{min-width:0}.feedmedia[data-n="3"]>:first-child{grid-column:1/-1}' +
    '.feedmedia img,.feedmedia video{width:100%;display:block;object-fit:cover;max-height:420px;cursor:zoom-in}.feedmedia[data-n="1"] img{max-height:560px;object-fit:contain;background:#f3f6f4}.feedmedia>div>.small{padding:2px 6px}' +
    '.feedmore{position:absolute;inset:0;background:rgba(0,0,0,.5);color:#fff;display:grid;place-items:center;font-size:28px;font-weight:700;pointer-events:none}' +
    '.col-stt{width:44px!important;min-width:44px!important;max-width:44px!important;padding-left:4px!important;padding-right:4px!important;text-align:center;white-space:nowrap}.col-title{min-width:190px}.col-wide{min-width:460px;width:34%}.col-center{text-align:center}.col-nowrap{white-space:nowrap}@media(max-width:720px){.col-wide,.col-title{min-width:0;width:auto}.col-stt{width:auto!important;min-width:0!important;max-width:none!important;text-align:left}}.iconbtn{position:relative}#notificationDot.badge{position:absolute;top:-6px;right:-6px;width:auto!important;min-width:18px;height:18px!important;padding:0 5px;border-radius:9px;background:#d92d20;color:#fff;font-size:11px;font-weight:700;line-height:18px;text-align:center;box-sizing:border-box;border:2px solid #fff;place-items:center}.v1409-account .nav-group-items{display:block!important}.detailgrid{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px 18px}.detailgrid small{display:block;color:#64736a;font-size:12px}.detailgrid b{display:block;font-weight:600;overflow-wrap:anywhere}' +
    '.bchterms{display:grid;gap:16px}.bchterm{border:1px solid var(--line,#dce4de);border-radius:14px;padding:14px;background:#fff}.bchterm header{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:8px}.bchterm h3{margin:0;color:#087f45}' +
    '.bchtable td{vertical-align:top}.bchtable .person{display:flex;align-items:center;gap:10px}.miniphoto{width:44px;height:44px;border-radius:50%;object-fit:cover}@media(max-width:720px){.bchtable thead{display:none}.bchtable tr{display:block;border-bottom:1px solid #e3ebe5;padding:8px 0}.bchtable td{display:block;padding:3px 0}.bchtable td::before{content:attr(data-label)": ";font-size:12px;color:#64736a}}';
  document.head.appendChild(st);
}
})();

