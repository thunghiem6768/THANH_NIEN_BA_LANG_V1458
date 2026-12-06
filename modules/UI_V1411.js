
/* V140.11 – Đọc tất cả theo từng người; biểu tượng thống nhất toàn hệ thống; sửa bảng điểm danh + nút Điểm danh tất cả;
   bỏ Ngân hàng câu hỏi, tạo bài thi kiểu Google Form (nhiều kiểu câu hỏi, tự thêm đáp án). */
(function () {
'use strict';
var A = function (k) { return db[k] || (db[k] = []); };
var E = function (s) { return esc(s == null ? '' : s); };
var iso = function () { return new Date().toISOString(); };
var uid = function (p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); };
function tpl(html) { var t = document.createElement('template'); t.innerHTML = html; return t; }
/* ================= 1. "Đọc tất cả thông báo": ghi theo từng tài khoản ================= */
window.markAllVisibleNotificationsReadV1383 = function () {
  var N = window.v1410Notif; if (!N) return;
  var list = (db.notifications || []).filter(function (n) { return n && typeof n === 'object' && N.visible(n); });
  if (!list.length) return toast('Không có thông báo để đánh dấu đã đọc.');
  var rs = N.readSet(), un = list.filter(function (n) { return !rs[N.id(n)]; });
  if (!un.length) return toast('Tất cả thông báo đã được đọc.');
  var before = A('notificationReads').length; un.forEach(N.mark);
  try { logAction('Đọc tất cả thông báo', 'Đã đọc ' + un.length + ' thông báo'); } catch (e) {}
  if (save() === false) { A('notificationReads').length = before; toast('Không lưu được trạng thái đã đọc. Vui lòng thử lại.'); render(); return; }
  render(); toast('Đã đánh dấu ' + un.length + ' thông báo đã đọc.');
};
/* ================= 2. Biểu tượng thống nhất toàn hệ thống ================= */
var SVG = function (inner) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + inner + '</svg>'; };
var IC = {
  eye: SVG('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  pen: SVG('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/>'),
  trash: SVG('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/>'),
  scan: SVG('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><rect x="8" y="8" width="3" height="3"/><rect x="13" y="8" width="3" height="3"/><rect x="8" y="13" width="3" height="3"/><path d="M13 13h3v3"/>'),
  qr: SVG('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3M21 14v1M14 21h1M18 21h3v-3"/>'),
  tick: SVG('<path d="M5 12.5l4.5 4.5L19 7.5"/>')
};
function mk(b, cls, icon, label, text) { b.setAttribute('data-v1411', '1'); b.classList.add('iconact', cls); b.setAttribute('aria-label', label); b.title = label; b.innerHTML = icon + (text ? '<span>' + E(text) + '</span>' : ''); }
function activityIdOf(b) {
  var row = b.closest('tr') || b.closest('article') || b.closest('.actions') || b.parentElement, ms = row ? row.querySelectorAll('[onclick]') : [], i, m;
  for (i = 0; i < ms.length; i++) { m = /(?:viewActivityInfo|openActivity|showActivityQR|scanActivityQR)\('([^']+)'/.exec(ms[i].getAttribute('onclick') || ''); if (m) return m[1]; }
  return '';
}
function iconize(root) {
  if (!root) return;
  root.querySelectorAll('button').forEach(function (b) {
    if (b.getAttribute('data-v1411')) return; var t = b.textContent.replace(/\s+/g, ' ').trim();
    if (b.classList.contains('qr-scan-entry')) mk(b, 'scan', IC.scan, 'Quét QR điểm danh');
    else if (b.classList.contains('qr-show-entry')) mk(b, 'qrshow', IC.qr, 'Hiện mã QR', 'Hiện mã QR');
    else if (b.classList.contains('qr-end-entry')) {
      var a = A('activities').find(function (x) { return String(x.id) === activityIdOf(b); }), ended = !!(a && typeof activityEnded === 'function' && activityEnded(a));
      b.setAttribute('data-v1411', '1'); b.classList.add('iconact', 'endbox'); var lb = ended ? 'Hoạt động đã kết thúc' : 'Kết thúc hoạt động'; b.setAttribute('aria-label', lb); b.title = lb;
      b.innerHTML = '<span class="chkbox' + (ended ? ' on' : '') + '">' + IC.tick + '</span>';
    }
    else if (/^(Xem|Xem chi tiết)$/.test(t)) mk(b, 'eye', IC.eye, t);
    else if (/^(Sửa|Sửa bài|Sửa hồ sơ|Sửa thông báo|Chỉnh sửa)$/.test(t)) mk(b, 'pen', IC.pen, t);
    else if (/^(Xóa|Xóa bài|Xóa hồ sơ)$/.test(t)) mk(b, 'trash', IC.trash, t);
  });
}
/* ================= 3. Điểm danh: nút "Điểm danh tất cả" ================= */
var STATUSES = ['Có mặt đúng giờ', 'Có mặt muộn', 'Vắng có phép', 'Vắng không phép', 'Được miễn tham gia','Không thuộc diện điểm danh'];
function bulkBar() {
  var c = document.getElementById('content'); if (!c || !c.querySelector('[onclick*="saveAttendance("]') || document.getElementById('v1411Bulk')) return;
  var ph = c.querySelector('.pagehead'); if (!ph) return;
  ph.insertAdjacentHTML('afterend', '<div class="toolbar" id="v1411Bulk" style="gap:8px;flex-wrap:wrap;margin:8px 0"><label style="font-weight:600">Điểm danh tất cả đoàn viên đang hiển thị:</label><select id="attendanceBulkStatus">' + STATUSES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select><button type="button" class="btn primary" id="v1411BulkBtn">✓ Điểm danh tất cả</button></div>');
  document.getElementById('v1411BulkBtn').addEventListener('click', window.v1411BulkAttendance);
}
window.v1411BulkAttendance = function () {
  var c = document.getElementById('content'), st = document.getElementById('attendanceBulkStatus'); if (!c || !st) return;
  var pairs = []; c.querySelectorAll('[onclick*="saveAttendance("]').forEach(function (b) { var m = /saveAttendance\('([^']+)','([^']+)'\)/.exec(b.getAttribute('onclick') || ''); if (m) pairs.push([m[1], m[2]]); });
  if (!pairs.length) return toast('Không có đoàn viên nào để điểm danh.');
  if (!confirm('Đặt trạng thái “' + st.value + '” cho ' + pairs.length + ' đoàn viên đang hiển thị?')) return;
  var status = st.value, loc = function () { var d = new Date(), p = function (x) { return String(x).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); };
  pairs.forEach(function (p) {
    var sel = document.getElementById('att-' + p[1]), tm = document.getElementById('att-time-' + p[1]); if (!sel) return;
    var act = A('activities').find(function (x) { return String(x.id) === String(p[0]); }) || {}, start = act.date && act.time ? act.date + 'T' + String(act.time).slice(0, 5) : '';
    sel.value = status;
    if (tm && status === 'Có mặt đúng giờ') tm.value = start || loc(); /* giờ điểm danh = giờ bắt đầu để không bị tính là muộn */
    else if (tm && !tm.value && /^Có mặt/.test(status)) tm.value = loc();
    window.saveAttendance(p[0], p[1]);
  });
  toast('Đã điểm danh ' + pairs.length + ' đoàn viên: ' + status + '.');
};
/* ================= 4. Bài thi kiểu Google Form (không còn Ngân hàng câu hỏi) ================= */
var QT = { single: 'Trắc nghiệm (chọn một đáp án)', multi: 'Hộp kiểm (chọn nhiều đáp án)', dropdown: 'Danh sách thả xuống (chọn một)', short: 'Trả lời ngắn', long: 'Đoạn văn (trả lời dài)' };
var isChoice = function (t) { return t === 'single' || t === 'multi' || t === 'dropdown'; };
var canManage = function () { return isSecretary() || (typeof can === 'function' && (can('library_exam_manage') || can('library_edit') || can('media_edit'))); };
function newQ(type) { var q = { id: uid('Q'), type: type || 'single', text: '', required: false, points: 1, options: [], correct: [], answers: '', explanation: '' }; if (isChoice(q.type)) q.options = [{ id: uid('o'), text: '' }, { id: uid('o'), text: '' }]; return q; }
function qList(e) {
  if (Array.isArray(e.questions) && e.questions.length) return e.questions;
  return (e.questionIds || []).map(function (id) { var q = A('libraryQuestions').find(function (x) { return x.id === id; }); return q ? { id: q.id, type: 'single', text: q.question, required: false, points: 1, options: (q.options || []).map(function (t, i) { return { id: 'o' + i, text: t }; }), correct: ['o' + q.answerIndex], answers: '', explanation: q.explanation || '' } : null; }).filter(Boolean);
}
window.v1411ExamQuestions = qList;
var norm = function (s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim(); };
function qHtml(q, i) {
  var body = '';
  if (isChoice(q.type)) body = q.options.map(function (o) {
    var multi = q.type === 'multi';
    return '<div class="v1411opt"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="c_' + q.id + '" data-role="correct" data-o="' + o.id + '" title="Đáp án đúng"' + (q.correct.indexOf(o.id) >= 0 ? ' checked' : '') + '><input type="text" data-role="opt" data-o="' + o.id + '" value="' + E(o.text) + '" placeholder="Đáp án"><button type="button" class="v1411ib" data-act="delopt" data-o="' + o.id + '" title="Xóa đáp án">✕</button></div>';
  }).join('') + '<button type="button" class="btn" data-act="addopt">＋ Thêm đáp án</button><div class="muted small">Tích vào ô bên trái đáp án để đánh dấu đáp án đúng.</div>';
  else if (q.type === 'short') body = '<input type="text" data-f="answers" value="' + E(q.answers) + '" placeholder="Đáp án chấp nhận được, cách nhau bằng dấu | (để trống = không chấm tự động)">';
  else body = '<div class="muted small">Câu trả lời dài: không chấm tự động, người quản lý xem lại nội dung.</div>';
  return '<div class="v1411q" data-i="' + i + '"><div class="v1411qh"><b>Câu ' + (i + 1) + '</b><select data-f="type">' + Object.keys(QT).map(function (k) { return '<option value="' + k + '"' + (k === q.type ? ' selected' : '') + '>' + QT[k] + '</option>'; }).join('') + '</select></div>' +
    '<textarea data-f="text" rows="2" placeholder="Nội dung câu hỏi">' + E(q.text) + '</textarea>' + body +
    '<div class="v1411qf"><label>Điểm <input type="number" data-f="points" min="0" step="0.5" value="' + q.points + '" style="width:72px"></label><label><input type="checkbox" data-f="required"' + (q.required ? ' checked' : '') + '> Bắt buộc</label><span class="v1411sp"></span>' +
    '<button type="button" class="v1411ib" data-act="up" title="Chuyển lên">↑</button><button type="button" class="v1411ib" data-act="down" title="Chuyển xuống">↓</button><button type="button" class="v1411ib" data-act="dup" title="Nhân bản câu hỏi">⧉</button><button type="button" class="v1411ib" data-act="del" title="Xóa câu hỏi">🗑</button></div>' +
    '<textarea data-f="explanation" rows="1" placeholder="Giải thích đáp án (tùy chọn, hiện sau khi nộp bài)">' + E(q.explanation) + '</textarea></div>';
}
window.v128AddExam = function (examId) {
  if (!canManage()) return toast('Bạn chưa được cấp quyền tạo bài thi.');
  var ex = examId ? A('libraryExams').find(function (x) { return String(x.id) === String(examId); }) : null, qs = ex ? JSON.parse(JSON.stringify(qList(ex))) : [newQ('single')];
  qs.forEach(function (q) { q.answers = q.answers || (q.answerList || []).join(' | '); });
  var v = function (k, d) { return ex ? (ex[k] == null ? d : ex[k]) : d; };
  var body = '<div class="field full"><label>Tên bài thi *</label><input id="exTitle" value="' + E(v('title', '')) + '" required></div><div class="field full"><label>Mô tả</label><textarea id="exDesc" rows="2">' + E(v('description', '')) + '</textarea></div>' +
    '<div class="field"><label>Thời gian (phút)</label><input id="exDur" type="number" min="1" max="180" value="' + v('durationMinutes', 30) + '"></div><div class="field"><label>Điểm đạt (%)</label><input id="exPass" type="number" min="0" max="100" value="' + v('passScore', 50) + '"></div>' +
    '<div class="field"><label>Đối tượng</label><select id="exAud">' + ['Công khai', 'Toàn Chi đoàn', 'Đoàn viên', 'BCH'].map(function (a) { return '<option' + (a === v('audience', 'Công khai') ? ' selected' : '') + '>' + a + '</option>'; }).join('') + '</select></div>' +
    '<div class="field full"><label>Câu hỏi</label><div id="v1411QBox"></div><button type="button" class="btn primary" id="v1411AddQ">＋ Thêm câu hỏi</button></div>';
  modal(ex ? 'Sửa bài thi' : 'Tạo bài thi trực tuyến', body, function () {
    var title = document.getElementById('exTitle').value.trim(); if (!title) return toast('Hãy nhập tên bài thi.'); if (!qs.length) return toast('Bài thi cần ít nhất một câu hỏi.');
    var out = [], i;
    for (i = 0; i < qs.length; i++) {
      var q = JSON.parse(JSON.stringify(qs[i])); q.text = String(q.text || '').trim(); if (!q.text) return toast('Câu ' + (i + 1) + ' chưa có nội dung.');
      q.points = Math.max(0, Number(q.points) || 0);
      if (isChoice(q.type)) { q.options = q.options.filter(function (o) { return String(o.text).trim(); }).map(function (o) { return { id: o.id, text: String(o.text).trim() }; }); var ids = q.options.map(function (o) { return o.id; }); q.correct = q.correct.filter(function (c) { return ids.indexOf(c) >= 0; });
        if (q.options.length < 2) return toast('Câu ' + (i + 1) + ' cần ít nhất 2 đáp án.'); if (!q.correct.length) return toast('Câu ' + (i + 1) + ': hãy chọn ít nhất một đáp án đúng.'); if (q.type !== 'multi') q.correct = [q.correct[0]]; q.answers = ''; }
      else { q.options = []; q.correct = []; }
      q.answerList = q.type === 'short' ? String(q.answers || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean) : []; out.push(q);
    }
    var o = { title: title, description: document.getElementById('exDesc').value, durationMinutes: Math.max(1, Math.min(180, Number(document.getElementById('exDur').value) || 30)), passScore: Math.max(0, Math.min(100, Number(document.getElementById('exPass').value) || 50)), audience: document.getElementById('exAud').value, questions: out, questionIds: [] };
    if (ex) { Object.assign(ex, o); if (!isSecretary()) ex.status = 'Chờ duyệt'; ex.updatedAt = iso(); }
    else { o.id = uid('EX'); o.status = isSecretary() ? 'Đã xuất bản' : 'Chờ duyệt'; o.createdAt = iso(); o.createdBy = activeDemoName || currentRole; ex = o; A('libraryExams').push(o); }
    try { logAction(examId ? 'Sửa bài thi' : 'Tạo bài thi', title); } catch (e) {}
    save(); closeModal(); render(); toast(ex.status === 'Đã xuất bản' ? 'Đã lưu và xuất bản bài thi.' : 'Đã gửi bài thi chờ duyệt.');
  }, ex ? 'Lưu bài thi' : 'Tạo bài thi');
  var box = document.getElementById('v1411QBox'), draw = function () { box.innerHTML = qs.map(qHtml).join(''); };
  draw();
  document.getElementById('v1411AddQ').addEventListener('click', function () { qs.push(newQ('single')); draw(); });
  var qi = function (el) { var c = el.closest('.v1411q'); return c ? +c.getAttribute('data-i') : -1; };
  box.addEventListener('input', function (e) {
    var el = e.target, i = qi(el), q = qs[i]; if (!q) return; var f = el.getAttribute('data-f'), role = el.getAttribute('data-role');
    if (f === 'text' || f === 'explanation' || f === 'answers') q[f] = el.value; else if (f === 'points') q.points = el.value;
    else if (role === 'opt') { var o = q.options.find(function (x) { return x.id === el.getAttribute('data-o'); }); if (o) o.text = el.value; }
  });
  box.addEventListener('change', function (e) {
    var el = e.target, i = qi(el), q = qs[i]; if (!q) return; var f = el.getAttribute('data-f'), role = el.getAttribute('data-role');
    if (f === 'required') q.required = el.checked;
    else if (f === 'type') { q.type = el.value; if (isChoice(q.type) && !q.options.length) q.options = [{ id: uid('o'), text: '' }, { id: uid('o'), text: '' }]; if (q.type !== 'multi' && q.correct.length > 1) q.correct = [q.correct[0]]; if (!isChoice(q.type)) q.correct = []; draw(); }
    else if (role === 'correct') { var id = el.getAttribute('data-o'); if (q.type === 'multi') { var k = q.correct.indexOf(id); if (el.checked && k < 0) q.correct.push(id); if (!el.checked && k >= 0) q.correct.splice(k, 1); } else q.correct = [id]; }
  });
  box.addEventListener('click', function (e) {
    var b = e.target; if (!b || !b.getAttribute) return; var act = b.getAttribute('data-act'); if (!act) return; var i = qi(b), q = qs[i]; if (!q) return;
    if (act === 'addopt') q.options.push({ id: uid('o'), text: '' });
    else if (act === 'delopt') { var oid = b.getAttribute('data-o'); q.options = q.options.filter(function (o) { return o.id !== oid; }); q.correct = q.correct.filter(function (c) { return c !== oid; }); }
    else if (act === 'del') { if (qs.length === 1) return toast('Bài thi cần ít nhất một câu hỏi.'); qs.splice(i, 1); }
    else if (act === 'dup') { var cp = JSON.parse(JSON.stringify(q)); cp.id = uid('Q'); var map = {}; cp.options.forEach(function (o) { var n = uid('o'); map[o.id] = n; o.id = n; }); cp.correct = cp.correct.map(function (c) { return map[c]; }); qs.splice(i + 1, 0, cp); }
    else if (act === 'up' && i > 0) { qs.splice(i - 1, 0, qs.splice(i, 1)[0]); } else if (act === 'down' && i < qs.length - 1) { qs.splice(i + 1, 0, qs.splice(i, 1)[0]); }
    draw();
  });
};
window.v128AddQuestion = function () { toast('Ngân hàng câu hỏi đã được bỏ. Hãy thêm câu hỏi trực tiếp khi tạo bài thi.'); };
function inputHtml(q) {
  var n = 'q_' + q.id;
  if (q.type === 'single') return q.options.map(function (o) { return '<label style="display:block;margin:7px 0;font-weight:400"><input type="radio" name="' + n + '" value="' + E(o.id) + '"> ' + E(o.text) + '</label>'; }).join('');
  if (q.type === 'multi') return q.options.map(function (o) { return '<label style="display:block;margin:7px 0;font-weight:400"><input type="checkbox" name="' + n + '" value="' + E(o.id) + '"> ' + E(o.text) + '</label>'; }).join('');
  if (q.type === 'dropdown') return '<select name="' + n + '"><option value="">— Chọn —</option>' + q.options.map(function (o) { return '<option value="' + E(o.id) + '">' + E(o.text) + '</option>'; }).join('') + '</select>';
  if (q.type === 'short') return '<input type="text" name="' + n + '" placeholder="Câu trả lời của bạn">';
  return '<textarea name="' + n + '" rows="4" placeholder="Câu trả lời của bạn"></textarea>';
}
window.v128TakeExam = function (examId) {
  var e = A('libraryExams').find(function (x) { return x.id === examId && x.status === 'Đã xuất bản'; }); if (!e) return toast('Bài thi chưa được xuất bản.');
  var qs = qList(e); if (!qs.length) return toast('Bài thi chưa có câu hỏi hợp lệ.'); var started = Date.now();
  var body = '<p class="notice">' + E(e.description || 'Bài thi trực tuyến') + ' · Thời gian: ' + e.durationMinutes + ' phút · Điểm đạt: ' + e.passScore + '%</p>' + qs.map(function (q, i) { return '<div class="field full"><label>' + (i + 1) + '. ' + E(q.text) + (q.required ? ' <span style="color:#d92d20">*</span>' : '') + '</label>' + inputHtml(q) + '</div>'; }).join('');
  modal('Bài thi: ' + E(e.title), body, function (f) {
    var elapsed = Math.round((Date.now() - started) / 60000); if (elapsed > e.durationMinutes) return toast('Đã hết thời gian làm bài. Bài thi không được ghi nhận.');
    var answers = {}, earned = 0, graded = 0, correct = 0, gradedN = 0, manual = 0, review = [], i;
    for (i = 0; i < qs.length; i++) {
      var q = qs[i], key = 'q_' + q.id, val = q.type === 'multi' ? f.getAll(key) : String(f.get(key) == null ? '' : f.get(key)), empty = q.type === 'multi' ? !val.length : !String(val).trim();
      if (q.required && empty) return toast('Câu ' + (i + 1) + ' là câu bắt buộc, hãy trả lời trước khi nộp.');
      answers[q.id] = val; var pts = Number(q.points) || 0, ok = null, shown = '';
      if (isChoice(q.type)) { graded += pts; gradedN++; ok = q.type === 'multi' ? (val.length === q.correct.length && q.correct.every(function (c) { return val.indexOf(c) >= 0; })) : q.correct[0] === val; shown = q.options.filter(function (o) { return q.correct.indexOf(o.id) >= 0; }).map(function (o) { return o.text; }).join(', '); }
      else if (q.type === 'short') { var list = (q.answerList && q.answerList.length ? q.answerList : String(q.answers || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean)); if (list.length) { graded += pts; gradedN++; ok = list.map(norm).indexOf(norm(val)) >= 0; shown = list.join(' | '); } else manual++; }
      else manual++;
      if (ok) { earned += pts; correct++; } review.push({ q: q, ok: ok, shown: shown });
    }
    var score = graded ? Math.round(earned / graded * 100) : 0, member = typeof window.demoMember === 'function' ? window.demoMember() : null;
    var attempt = { id: uid('LA'), examId: e.id, memberId: member ? member.id : '', participant: activeDemoName || currentRole, role: currentRole, answers: answers, correct: correct, total: gradedN, score: score, earnedPoints: earned, gradedPoints: graded, manualPending: manual, passed: graded ? score >= e.passScore : false, elapsedMinutes: elapsed, submittedAt: iso() };
    A('libraryAttempts').push(attempt); save(); closeModal(); render();
    var rows = review.map(function (r, k) { return '<div class="v1411res"><b>' + (k + 1) + '. ' + E(r.q.text) + '</b><div>' + (r.ok === null ? '<span class="pill">Chờ xem lại</span>' : r.ok ? '<span class="pill green">Đúng</span>' : '<span class="pill red">Sai</span> · Đáp án đúng: ' + E(r.shown)) + '</div>' + (r.q.explanation ? '<div class="muted small">' + E(r.q.explanation) + '</div>' : '') + '</div>'; }).join('');
    modal('Kết quả: ' + E(e.title), '<p class="notice"><b>' + score + '%</b> (' + correct + '/' + gradedN + ' câu chấm tự động đúng) · ' + (attempt.passed ? 'Đạt' : 'Chưa đạt') + (manual ? ' · ' + manual + ' câu cần người quản lý xem lại' : '') + '</p>' + rows, function () { closeModal(); }, 'Đóng');
  }, 'Nộp bài');
};
/* Trang Thư viện được vẽ bên trong module nên xử lý trên trang đã vẽ xong. */
function libPost() {
  var c = document.getElementById('content'); if (!c) return; var mgr = canManage();
  c.querySelectorAll('section.library-learning').forEach(function (s) { var h = s.querySelector('h2'); if (h && /Ngân hàng câu hỏi/.test(h.textContent)) s.remove(); });
  c.querySelectorAll('.library-exam').forEach(function (row) {
    if (row.getAttribute('data-v1411')) return;
    var b = row.querySelector('[onclick*="v128TakeExam("],[onclick*="v128ApproveExam("]'), m = b && /\('([^']+)'\)/.exec(b.getAttribute('onclick') || ''), e = m && A('libraryExams').find(function (x) { return String(x.id) === m[1]; }); if (!e) return;
    row.setAttribute('data-v1411', '1');
    var sm = row.querySelector('small'); if (sm) sm.textContent = sm.textContent.replace(/^\d+ câu/, qList(e).length + ' câu');
    var acts = row.querySelector('.library-card-actions'); if (acts && mgr) acts.insertAdjacentHTML('beforeend', '<button class="btn" onclick="v128AddExam(\'' + E(e.id) + '\')" type="button">Sửa</button><button class="btn" onclick="deleteRecord(\'libraryExams\',\'' + E(e.id) + '\',\'bài thi\')" type="button">Xóa</button>');
  });
}
/* ================= áp dụng sau khi vẽ trang ================= */
var timer = 0;
function post() { var c = document.getElementById('content'); libPost(); iconize(c); if (window.v1410PostAttendance) window.v1410PostAttendance(); bulkBar(); }
function schedule() { if (timer) return; timer = setTimeout(function () { timer = 0; try { post(); } catch (e) {} }, 20); }
try { new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
var _r = window.render;
window.render = function () { var r = _r.apply(this, arguments); try { post(); } catch (e) {} return r; };
if (!document.getElementById('v1411-style')) {
  var st = document.createElement('style'); st.id = 'v1411-style';
  st.textContent = '.iconact{display:inline-flex!important;align-items:center;justify-content:center;gap:6px;min-width:36px;height:36px;padding:0 8px!important}.iconact svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}' +
    '.iconact.eye{color:#2456b5}.iconact.pen{color:#087f45}.iconact.trash{color:#d92d20}.iconact.scan,.iconact.qrshow{color:#0f172a}.iconact:hover{background:#f1f5f3}' +
    '.iconact.endbox .chkbox{width:22px;height:22px;border:2px solid #16a34a;border-radius:6px;display:inline-grid;place-items:center;background:#fff}.iconact.endbox .chkbox svg{width:14px;height:14px;stroke:#bbf7d0}.iconact.endbox .chkbox.on{background:#16a34a}.iconact.endbox .chkbox.on svg{stroke:#fff}' +
    '.v1411q{border:1px solid #dce4de;border-radius:12px;padding:12px;margin:10px 0;background:#fff}.v1411qh{display:flex;justify-content:space-between;gap:8px;align-items:center;margin-bottom:6px}.v1411q textarea,.v1411q input[type=text],.v1411q select{width:100%;box-sizing:border-box}' +
    '.v1411opt{display:flex;gap:8px;align-items:center;margin:6px 0}.v1411opt input[type=text]{flex:1}.v1411opt input[type=radio],.v1411opt input[type=checkbox]{width:auto}.v1411qf{display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin:8px 0}.v1411sp{flex:1}.v1411qf input[type=checkbox]{width:auto}' +
    '.v1411ib{border:1px solid #dce4de;background:#fff;border-radius:8px;min-width:34px;height:34px;cursor:pointer}.v1411ib:hover{background:#f1f5f3}.v1411res{border-bottom:1px solid #e3ebe5;padding:8px 0}';
  document.head.appendChild(st);
}
})();

