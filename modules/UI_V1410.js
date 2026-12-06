
/* V140.10 – Thông báo theo từng người + chọn người nhận hoạt động; màu biểu đồ điểm danh; biểu đồ đường; ghi chú điểm danh;
   quá hạn / sắp hết hạn nhiệm vụ; xóa ảnh khi đăng tin. */
(function () {
'use strict';
var A = function (k) { return db[k] || (db[k] = []); };
var E = function (s) { return esc(s == null ? '' : s); };
var iso = function () { return new Date().toISOString(); };
var hash = function (s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function tpl(html) { var t = document.createElement('template'); t.innerHTML = html; return t; }
var isBch = function () { return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH'].indexOf(String(currentRole || '').trim()) >= 0; };
/* ================= 1. Thông báo: ai đọc người nấy ================= */
function myKey() { return String((sessionStorage.getItem('balang_current_account_id')) || ('role:' + currentRole)); }
function nid(n) { return String(n.id || ('h' + hash(String(n.title || '') + '|' + String(n.date || n.createdAt || '') + '|' + String(n.body || '')))); }
function readSet() { var k = myKey(), s = {}; A('notificationReads').forEach(function (r) { if (String(r.accountId) === k) s[r.notifId] = 1; }); return s; }
function visible(n) { return typeof window.v82Visible === 'function' ? window.v82Visible(n) : true; }
function markNotif(n) {
  var k = myKey(), id = nid(n), rid = 'NR:' + k + ':' + id;
  if (A('notificationReads').some(function (r) { return r.id === rid; })) return;
  var m = typeof demoMember === 'function' ? demoMember() : null;
  A('notificationReads').push({ id: rid, notifId: id, accountId: k, memberId: m ? m.id : '', at: iso() });
}
window.markRead = function (i) { var n = (db.notifications || [])[i]; if (!n) return; markNotif(n); try { logAction('Đánh dấu thông báo đã đọc', n.title || 'Thông báo'); } catch (e) {} save(); render(); };
window.markAllRead = function () { (db.notifications || []).forEach(function (n) { if (visible(n)) markNotif(n); }); try { logAction('Đánh dấu tất cả thông báo đã đọc', 'Thông báo'); } catch (e) {} save(); render(); toast('Đã đánh dấu tất cả thông báo'); };
window.v9MarkNotice = function (id) { var n = (db.notifications || []).find(function (x, i) { return String(x.id || i) === String(id); }); if (n) { markNotif(n); save(); } render(); };
/* ---- chọn người nhận thông báo của hoạt động ---- */
var _oact = window.openActivity;
if (typeof _oact === 'function') window.openActivity = function (id) {
  var r = _oact.apply(this, arguments), form = document.querySelector('#modalForm');
  if (!form || !form.querySelector('[name="requiredMode"]')) return r;
  var a = A('activities').find(function (x) { return String(x.id) === String(id || ''); }) || {}, before = A('activities').map(function (x) { return x.id; }), touched = false;
  var members = A('members'), picked = (a.notifyIds || []).map(String);
  var html = '<div class="field full" id="v1410Notify"><label>Gửi thông báo hoạt động cho</label><select name="notifyTarget"><option value="ALL">Toàn thể đoàn viên, thanh niên</option><option value="REQ">Đoàn viên, thanh niên được phân công</option><option value="REG">Đoàn viên, thanh niên đăng ký tham gia</option>' + (a.notifyTarget === 'PICK' ? '<option value="PICK">Một số người đã chọn (cũ)</option>' : '') + '</select>' +
    '<div id="v1410Pick" style="display:none;max-height:190px;overflow:auto;border:1px solid #dce4de;border-radius:8px;padding:6px;margin-top:6px"><input id="v1410PickSearch" type="text" placeholder="Tìm theo tên hoặc mã…" style="width:100%;margin-bottom:6px">' +
    members.map(function (m) { return '<label class="v1410opt" data-s="' + E((m.name + ' ' + m.id).toLowerCase()) + '" style="display:flex;gap:8px;align-items:center;padding:4px 2px;font-weight:400"><input type="checkbox" name="v1410NotifyId" value="' + E(m.id) + '"' + (picked.indexOf(String(m.id)) >= 0 ? ' checked' : '') + ' style="width:auto"> ' + E(m.name) + ' · ' + E(m.id) + '</label>'; }).join('') + '</div></div>';
  var grid = form.querySelector('.formgrid') || form; grid.insertAdjacentHTML('beforeend', html);
  var sel = form.querySelector('[name="notifyTarget"]'), pick = form.querySelector('#v1410Pick'), mode = form.querySelector('[name="requiredMode"]');
  var toT = function (v) { return /phân công/i.test(v) ? 'REQ' : /đăng ký/i.test(v) ? 'REG' : 'ALL'; };
  sel.value = a.notifyTarget || (mode ? toT(mode.value) : 'ALL');
  var show = function () { pick.style.display = sel.value === 'PICK' ? '' : 'none'; };
  sel.addEventListener('change', function () { touched = true; show(); }); show();
  if (mode) mode.addEventListener('change', function () { if (!touched) { sel.value = toT(mode.value); show(); } });
  form.querySelector('#v1410PickSearch').addEventListener('input', function (e) { var q = e.target.value.trim().toLowerCase(); form.querySelectorAll('.v1410opt').forEach(function (l) { l.style.display = !q || l.getAttribute('data-s').indexOf(q) >= 0 ? '' : 'none'; }); });
  var chosen = null;
  form.addEventListener('submit', function (e) {
    var t = sel.value, ids = [];
    if (t === 'REQ') ids = Array.prototype.map.call(form.querySelectorAll('[name="v131RequiredMember"]:checked'), function (x) { return x.value; });
    if (t === 'PICK') ids = Array.prototype.map.call(form.querySelectorAll('[name="v1410NotifyId"]:checked'), function (x) { return x.value; });
    if (t !== 'ALL' && t !== 'REG' && !ids.length) { e.preventDefault(); e.stopImmediatePropagation(); return toast(t === 'REQ' ? 'Hãy tích chọn đoàn viên, thanh niên được phân công (mục "Chọn đoàn viên") để gửi thông báo cho họ.' : 'Hãy chọn ít nhất một người nhận thông báo.'); }
    chosen = { t: t, ids: ids };
  }, true);
  form.addEventListener('submit', function () {
    var done = false, apply = function () {
      if (done || !chosen) return;
      var act = id ? A('activities').find(function (x) { return String(x.id) === String(id); }) : A('activities').find(function (x) { return before.indexOf(x.id) < 0; });
      if (!act) return; done = true;
      act.notifyTarget = chosen.t; act.notifyIds = (chosen.t === 'ALL' || chosen.t === 'REG') ? [] : chosen.ids;
      if (window.BALANG_API_URL && window.BALANG_PREVIEW_MODE !== true) return; /* máy chủ tạo TB tập trung khi hoạt động được lưu */
      var n = A('notifications').find(function (x) { return String(x.activityId) === String(act.id); });
      if (!n) { n = { id: 'ACT' + act.id, activityId: act.id, title: 'Mời đăng ký: ' + (act.name || 'Hoạt động mới'), body: 'Hoạt động mới được tạo. Vui lòng vào mục Hoạt động để đăng ký tham gia hoặc báo bận.', date: iso(), createdAt: iso(), sender: activeDemoName || currentRole, read: false }; db.notifications.unshift(n); }
      if (chosen.t === 'ALL' || chosen.t === 'REG') { n.target = n.audience = 'Toàn Chi đoàn'; n.recipientIds = []; n.recipients = ''; }
      else { n.target = n.audience = 'Chọn một số người'; n.recipientIds = chosen.ids.slice(); n.recipients = chosen.ids.join(','); }
      save();
    };
    setTimeout(apply, 0); setTimeout(apply, 400);
  });
  return r;
};
/* ================= 2. Màu biểu đồ điểm danh: xanh = có mặt, vàng = trễ, đỏ = vắng ================= */
var SC = { 'Có mặt đúng giờ': '#16a34a', 'Có mặt muộn': '#eab308', 'Vắng có phép': '#f87171', 'Vắng không phép': '#dc2626', 'Được miễn tham gia': '#7c3aed', 'Không thuộc diện điểm danh': '#94a3b8', 'Chưa xác nhận': '#cbd5d1' };
var ORDER = ['Có mặt đúng giờ', 'Có mặt muộn', 'Vắng có phép', 'Vắng không phép', 'Được miễn tham gia','Không thuộc diện điểm danh'];
function cat(s) { return s === 'Có mặt đúng giờ' ? 'ok' : s === 'Có mặt muộn' ? 'late' : /^Vắng|không tham gia/.test(s || '') ? 'abs' : null; }
function actDateOf(aid) { var a = A('activities').find(function (x) { return String(x.id) === String(aid); }); return a && a.date ? String(a.date) : ''; }
function recolor(t) {
  t.content.querySelectorAll('.hrow').forEach(function (row) { var sp = row.querySelector('span'), i = row.querySelector('.htrack i'), c = sp && SC[sp.textContent.trim()]; if (c && i) i.style.background = c; });
  var dn = t.content.querySelector('.donutrow'), ys = t.content.querySelector('#v9DashYear'), ms = t.content.querySelector('#v9DashMonth'); if (!dn) return;
  var y = ys ? ys.value : '', m = ms ? ms.value : '', cnt = {}, total = 0;
  A('attendance').forEach(function (r) {
    if (!SC[r.status] || r.status === 'Chưa xác nhận') return; var d = actDateOf(r.activityId);
    if (y && d.slice(0, 4) !== y) return; if (m && d.slice(5, 7) !== m) return; cnt[r.status] = (cnt[r.status] || 0) + 1; total++;
  });
  if (!total) return;
  var acc = 0, segs = ORDER.filter(function (k) { return cnt[k]; }).map(function (k) { var from = acc / total * 100; acc += cnt[k]; return SC[k] + ' ' + from.toFixed(2) + '% ' + (acc / total * 100).toFixed(2) + '%'; });
  var donut = dn.querySelector('.donut'); if (donut) { donut.style.background = 'conic-gradient(' + segs.join(',') + ')'; donut.innerHTML = '<div>' + total + '<small>tổng</small></div>'; }
  var lg = dn.querySelector('.donutlegend'); if (lg) lg.innerHTML = ORDER.filter(function (k) { return cnt[k]; }).map(function (k) { return '<div style="display:flex;align-items:center;gap:8px;margin:4px 0"><i style="width:12px;height:12px;border-radius:50%;background:' + SC[k] + ';display:inline-block"></i><span>' + k + '</span><b style="margin-left:auto">' + cnt[k] + '</b></div>'; }).join('');
}
/* ================= 3. Biểu đồ đường: tuần / tháng / năm / so sánh các năm ================= */
var LC = { mode: 'month', metric: 'status3', range: 12, years: [] };
var PAL = ['#087f45', '#2456b5', '#d97706', '#9333ea', '#0891b2', '#be123c'];
var p2 = function (n) { return String(n).padStart(2, '0'); };
function dparts(s) { var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s || '')); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
function mondayKey(p) { var dt = new Date(Date.UTC(p.y, p.m - 1, p.d)), wd = (dt.getUTCDay() + 6) % 7; return new Date(dt.getTime() - wd * 864e5).toISOString().slice(0, 10); }
function allYears() { var ys = {}; A('activities').forEach(function (a) { var p = dparts(a.date); if (p) ys[p.y] = 1; }); ys[new Date().getFullYear()] = 1; return Object.keys(ys).map(Number).sort(function (a, b) { return a - b; }); }
function lcBuckets() {
  var now = new Date(), cy = now.getFullYear(), cm = now.getMonth() + 1, n = +LC.range || 12, out = [], i;
  if (LC.mode === 'week') { var mk = mondayKey({ y: cy, m: cm, d: now.getDate() }), base = new Date(mk + 'T00:00:00Z').getTime(); for (i = n - 1; i >= 0; i--) { var k = new Date(base - i * 7 * 864e5).toISOString().slice(0, 10); out.push({ key: k, label: k.slice(8, 10) + '-' + k.slice(5, 7), tip: 'Tuần bắt đầu ' + k.slice(8, 10) + '-' + k.slice(5, 7) + '-' + k.slice(0, 4) }); } }
  else if (LC.mode === 'month') { for (i = n - 1; i >= 0; i--) { var t = cy * 12 + (cm - 1) - i, yy = Math.floor(t / 12), mm = t % 12 + 1; out.push({ key: yy + '-' + p2(mm), label: p2(mm) + '-' + yy, tip: 'Tháng ' + mm + '/' + yy }); } }
  else if (LC.mode === 'year') { var ys = allYears(); if (+LC.range > 0) ys = ys.slice(-LC.range); ys.forEach(function (y) { out.push({ key: String(y), label: String(y), tip: 'Năm ' + y }); }); }
  return out;
}
function bucketKey(d) { var p = dparts(d); if (!p) return null; return LC.mode === 'week' ? mondayKey(p) : LC.mode === 'month' ? p.y + '-' + p2(p.m) : LC.mode === 'year' ? String(p.y) : null; }
function metricOf(rows, acts, metric) {
  var ok = 0, late = 0, abs = 0; rows.forEach(function (r) { var c = cat(r.status); if (c === 'ok') ok++; else if (c === 'late') late++; else if (c === 'abs') abs++; });
  return metric === 'present' ? ok + late : metric === 'late' ? late : metric === 'absent' ? abs : metric === 'acts' ? acts : (ok + late + abs ? Math.round((ok + late) * 1000 / (ok + late + abs)) / 10 : 0);
}
var METRICS = { status3: 'Có mặt / Trễ / Vắng (3 đường)', present: 'Lượt tham gia (có mặt + trễ)', late: 'Lượt đi trễ', absent: 'Lượt vắng', acts: 'Số hoạt động', rate: 'Tỷ lệ tham gia (%)' };
function lcCompute() {
  var att = A('attendance'), acts = A('activities'), series = [], labels = [], tips = [], unit = '';
  var rowsBy = function (pred) { return att.filter(function (r) { return pred(actDateOf(r.activityId)); }); };
  if (LC.mode === 'cmp') {
    var metric = LC.metric === 'status3' ? 'present' : LC.metric; unit = metric === 'rate' ? '%' : '';
    for (var m = 1; m <= 12; m++) { labels.push('T' + m); tips.push('Tháng ' + m); }
    (LC.years.length ? LC.years : allYears().slice(-2)).forEach(function (y, idx) {
      var vals = []; for (var mm = 1; mm <= 12; mm++) { var pr = function (d) { var p = dparts(d); return p && p.y === y && p.m === mm; }; vals.push(metricOf(rowsBy(pr), acts.filter(function (a) { return pr(a.date); }).length, metric)); }
      series.push({ name: 'Năm ' + y, color: PAL[idx % PAL.length], vals: vals });
    });
    return { labels: labels, tips: tips, series: series, unit: unit };
  }
  var bs = lcBuckets(); labels = bs.map(function (b) { return b.label; }); tips = bs.map(function (b) { return b.tip; });
  var per = function (metric) { return bs.map(function (b) { return metricOf(rowsBy(function (d) { return bucketKey(d) === b.key; }), acts.filter(function (a) { return bucketKey(a.date) === b.key; }).length, metric); }); };
  if (LC.metric === 'status3') series = [{ name: 'Có mặt đúng giờ', color: SC['Có mặt đúng giờ'], vals: bs.map(function (b) { return rowsBy(function (d) { return bucketKey(d) === b.key; }).filter(function (r) { return r.status === 'Có mặt đúng giờ'; }).length; }) }, { name: 'Đi trễ', color: SC['Có mặt muộn'], vals: per('late') }, { name: 'Vắng', color: SC['Vắng không phép'], vals: per('absent') }];
  else { unit = LC.metric === 'rate' ? '%' : ''; series = [{ name: METRICS[LC.metric], color: LC.metric === 'absent' ? SC['Vắng không phép'] : LC.metric === 'late' ? SC['Có mặt muộn'] : '#087f45', vals: per(LC.metric) }]; }
  return { labels: labels, tips: tips, series: series, unit: unit };
}
function lcSvg(d) {
  var W = 640, H = 290, L = 42, R = 14, T = 14, B = 46, n = d.labels.length, mx = 1; d.series.forEach(function (s) { s.vals.forEach(function (v) { if (v > mx) mx = v; }); });
  var ymax = d.unit === '%' ? 100 : (mx <= 4 ? 4 : mx <= 8 ? 8 : Math.ceil(mx / 4) * 4), X = function (i) { return n === 1 ? (L + W - R) / 2 : L + (W - L - R) * i / (n - 1); }, Y = function (v) { return T + (H - T - B) * (1 - v / ymax); }, g = '', i;
  for (i = 0; i <= 4; i++) { var v = ymax * i / 4, y = Y(v); g += '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y + '" y2="' + y + '" stroke="#e3ebe5"/><text x="' + (L - 6) + '" y="' + (y + 4) + '" text-anchor="end" font-size="11" fill="#64736a">' + (Math.round(v * 10) / 10) + '</text>'; }
  var step = Math.ceil(n / 12); d.labels.forEach(function (lb, k) { if (k % step === 0 || k === n - 1) g += '<text x="' + X(k) + '" y="' + (H - B + 16) + '" text-anchor="middle" font-size="11" fill="#64736a">' + E(lb) + '</text>'; });
  d.series.forEach(function (s) {
    g += '<polyline fill="none" stroke="' + s.color + '" stroke-width="2.5" stroke-linejoin="round" points="' + s.vals.map(function (v, k) { return X(k).toFixed(1) + ',' + Y(v).toFixed(1); }).join(' ') + '"/>';
    s.vals.forEach(function (v, k) { g += '<circle cx="' + X(k).toFixed(1) + '" cy="' + Y(v).toFixed(1) + '" r="3.5" fill="' + s.color + '"><title>' + E(s.name + ' · ' + d.tips[k] + ': ' + v + (d.unit || '')) + '</title></circle>'; });
  });
  return '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;max-height:340px" role="img" aria-label="Biểu đồ đường">' + g + '</svg><div style="display:flex;gap:14px;flex-wrap:wrap;margin-top:6px">' + d.series.map(function (s) { return '<span style="display:inline-flex;align-items:center;gap:6px;font-size:13px"><i style="width:18px;height:4px;border-radius:2px;background:' + s.color + ';display:inline-block"></i>' + E(s.name) + '</span>'; }).join('') + '</div>';
}
function lcControls() {
  var ranges = { week: [4, 8, 12, 26], month: [6, 12, 24], year: [3, 5, 10, 0] }, rl = { 0: 'Tất cả năm' };
  var sel = function (id, opts, cur) { return '<select id="' + id + '" onchange="v1410LC()">' + opts.map(function (o) { return '<option value="' + o[0] + '"' + (String(o[0]) === String(cur) ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select>'; };
  var h = sel('lcMode', [['week', 'Theo tuần'], ['month', 'Theo tháng'], ['year', 'Theo năm'], ['cmp', 'So sánh các năm (theo tháng)']], LC.mode) + sel('lcMetric', Object.keys(METRICS).map(function (k) { return [k, METRICS[k]]; }), LC.metric);
  if (LC.mode !== 'cmp') h += sel('lcRange', ranges[LC.mode].map(function (n) { return [n, LC.mode === 'week' ? n + ' tuần gần nhất' : LC.mode === 'month' ? n + ' tháng gần nhất' : (rl[n] || n + ' năm gần nhất')]; }), LC.range);
  else { var ys = allYears(), cur = LC.years.length ? LC.years : ys.slice(-2); h += '<span id="lcYears" style="display:inline-flex;gap:10px;flex-wrap:wrap;align-items:center">' + ys.map(function (y) { return '<label style="display:inline-flex;gap:4px;align-items:center;font-weight:400"><input type="checkbox" value="' + y + '"' + (cur.indexOf(y) >= 0 ? ' checked' : '') + ' onchange="v1410LC()" style="width:auto"> ' + y + '</label>'; }).join('') + '</span>'; }
  return h;
}
window.v1410LC = function () {
  var g = function (id) { return document.getElementById(id); };
  if (g('lcMode')) { var nm = g('lcMode').value; if (nm !== LC.mode) { LC.mode = nm; LC.range = nm === 'week' ? 8 : nm === 'year' ? 5 : 12; } else if (g('lcRange')) LC.range = +g('lcRange').value; }
  if (g('lcMetric')) LC.metric = g('lcMetric').value;
  if (g('lcYears')) LC.years = Array.prototype.map.call(g('lcYears').querySelectorAll('input:checked'), function (x) { return +x.value; });
  var tb = g('lcBar'); if (tb) tb.innerHTML = lcControls(); var ar = g('lcArea'); if (ar) ar.innerHTML = lcBody();
};
function lcBody() { var d = lcCompute(); return d.series.some(function (s) { return s.vals.some(function (v) { return v > 0; }); }) ? lcSvg(d) : '<div class="empty">Chưa có dữ liệu điểm danh/hoạt động trong khoảng đã chọn.</div>'; }
function addLine(t) {
  var cards = t.content.querySelector('.cards') || t.content.querySelector('.pagehead'); if (!cards) return;
  cards.insertAdjacentHTML('afterend', '<section class="panel" id="v1410Line" style="margin-top:18px"><div class="panelhead"><h2>Biểu đồ đường theo thời gian</h2></div><div class="toolbar" id="lcBar" style="flex-wrap:wrap;gap:8px">' + lcControls() + '</div><div id="lcArea">' + lcBody() + '</div><p class="muted small">Xanh = có mặt đúng giờ, vàng = đi trễ, đỏ = vắng. Chọn tuần / tháng / năm hoặc so sánh nhiều năm theo từng tháng.</p></section>');
}
if (typeof window.dashboardPage === 'function') { var _dp = window.dashboardPage; window.dashboardPage = function () { var html = _dp.apply(this, arguments); try { var t = tpl(html); recolor(t); addLine(t); return t.innerHTML; } catch (e) { return html; } }; }
/* ================= 4. Điểm danh: cột Ghi chú trước cột Thao tác (hiện ở bảng quản lý điểm danh) ================= */
function postAttendance() {
  var c = document.getElementById('content'), table = c && c.querySelector('table');
  if (!table || !table.querySelector('[onclick*="saveAttendance("]')) return;
  var ths = table.querySelectorAll('thead th'), last = ths[ths.length - 1]; if (!last) return;
  if (!table.querySelector('th[data-v1410="note"]')) { if (!/Thao tác/.test(last.textContent)) return; var th = document.createElement('th'); th.textContent = 'Ghi chú'; th.setAttribute('data-v1410', 'note'); last.before(th); }
  table.querySelectorAll('tbody tr').forEach(function (tr) {
    if (tr.querySelector('[id^="note-"]')) return;
    var b = tr.querySelector('[onclick*="saveAttendance("]'), mm = b && /saveAttendance\('([^']+)','([^']+)'\)/.exec(b.getAttribute('onclick') || ''), tds = tr.querySelectorAll('td'); if (!mm || !tds.length) return;
    var rec = A('attendance').find(function (r) { return String(r.activityId) === mm[1] && String(r.memberId) === mm[2]; }), td = document.createElement('td'); td.setAttribute('data-label', 'Ghi chú');
    td.innerHTML = '<input id="note-' + E(mm[2]) + '" value="' + E(rec && rec.note || '') + '" placeholder="Ghi chú" style="min-width:140px">'; tds[tds.length - 1].before(td);
  });
  /* Lỗi có từ trước: tiêu đề có cột "Bắt buộc?" nhưng dòng đoàn viên thiếu ô này → mọi ô bị lệch cột. Bổ sung ô còn thiếu. */
  var hs = Array.prototype.map.call(table.querySelectorAll('thead th'), function (x) { return x.textContent.trim(); }), reqIx = hs.indexOf('Bắt buộc?');
  if (reqIx >= 0) table.querySelectorAll('tbody tr').forEach(function (tr) {
    var cells = tr.querySelectorAll('td'); if (cells.length >= hs.length || cells.length < 2) return;
    var bt = tr.querySelector('[onclick*="saveAttendance("]'), mm = bt && /saveAttendance\('([^']+)','([^']+)'\)/.exec(bt.getAttribute('onclick') || ''); if (!mm) return;
    var act = A('activities').find(function (x) { return String(x.id) === mm[1]; }) || {}, all = /Tất cả/i.test(String(act.requiredMode || '')), inList = (act.requiredMembers || []).map(String).indexOf(mm[2]) >= 0;
    var td = document.createElement('td'); td.setAttribute('data-label', 'Bắt buộc?'); td.textContent = all || inList ? 'Bắt buộc' : 'Không bắt buộc'; cells[reqIx - 1 >= 0 ? reqIx - 1 : 0].after(td);
  });
}
window.v1410PostAttendance = postAttendance;
if (typeof window.saveAttendance === 'function') { var _sva = window.saveAttendance; window.saveAttendance = function (aid, mid) {
  var inp = document.getElementById('note-' + mid), note = inp ? inp.value : null, self = this, r = _sva.apply(self, arguments);
  var put = function () { if (note === null) return; var rec = A('attendance').find(function (x) { return String(x.activityId) === String(aid) && String(x.memberId) === String(mid); }); if (rec && (rec.note || '') !== note) { rec.note = note; save(); } };
  put(); Promise.resolve(r).then(put); return r;
}; }
/* ================= 5. Nhiệm vụ: quá hạn / sắp hết hạn ================= */
var NEAR = 3 * 864e5, DONE = ['Hoàn thành', 'Chờ xác nhận', 'Nộp quá hạn'];
function dueMs(t) { var s = t.dueAt || (t.due ? (t.due + 'T' + (t.dueTime || '23:59')) : ''); if (!s) return null; var d = new Date(s); return isNaN(d) ? null : d.getTime(); }
function taskState(t) { if (DONE.indexOf(t.status) >= 0) return null; var d = dueMs(t); if (d == null) return null; var diff = d - Date.now(); return diff < 0 ? { k: 'over', ms: -diff } : diff <= NEAR ? { k: 'near', ms: diff } : null; }
function span(ms) { var h = Math.floor(ms / 36e5); if (h < 24) return h <= 0 ? 'dưới 1 giờ' : h + ' giờ'; var d = Math.floor(h / 24); return d + ' ngày' + (h % 24 ? ' ' + (h % 24) + ' giờ' : ''); }
window.v1410TaskState = taskState;
function postTasks() {
  var c = document.getElementById('content'); if (!c) return;
  c.querySelectorAll('tbody tr').forEach(function (tr) {
    if (tr.getAttribute('data-v1410')) return;
    var b = tr.querySelector('[onclick*="viewTaskDetails("]'), mm = b && /viewTaskDetails\('([^']+)'/.exec(b.getAttribute('onclick') || ''), task = mm && A('tasks').find(function (x) { return String(x.id) === mm[1]; }), st = task && taskState(task); if (!st) return;
    var cell = tr.querySelector('td[data-label="Trạng thái"]') || tr.querySelectorAll('td')[4]; if (!cell) return; tr.setAttribute('data-v1410', st.k);
    cell.insertAdjacentHTML('beforeend', '<div style="margin-top:4px"><span class="pill ' + (st.k === 'over' ? 'red' : 'orange') + '">' + (st.k === 'over' ? 'Quá hạn ' + span(st.ms) : 'Sắp hết hạn · còn ' + span(st.ms)) + '</span></div>');
    tr.style.background = st.k === 'over' ? '#fff5f5' : '#fffbeb';
  });
}
/* Tạo thông báo cho người nhận nhiệm vụ khi sắp hết hạn / quá hạn (mỗi trạng thái một lần). Chạy khi BCH mở website. */
var lastDl = 0;
window.v1410CheckDeadlines = function (force) { if (force) lastDl = 0; checkTaskDeadlines(); };
function checkTaskDeadlines() {
  if (window.BALANG_API_URL && window.BALANG_PREVIEW_MODE !== true) return; /* V1434: nhắc hạn do máy chủ phát */
  if (!isBch() || Date.now() - lastDl < 60000) return; lastDl = Date.now(); var made = 0;
  A('tasks').forEach(function (t) {
    var st = taskState(t); if (!st) return; var id = 'DL:' + t.id + ':' + st.k; if (A('notifications').some(function (n) { return n.id === id; })) return;
    var m = A('members').find(function (x) { return String(x.name).trim().toLowerCase() === String(t.assignee || '').trim().toLowerCase(); }), when = (typeof fmtDT === 'function' ? fmtDT(t.dueAt || t.due) : (t.due || ''));
    A('notifications').unshift({ id: id, taskId: t.id, title: (st.k === 'over' ? 'Nhiệm vụ quá hạn: ' : 'Nhiệm vụ sắp hết hạn: ') + (t.name || ''), body: 'Hạn hoàn thành: ' + when + (st.k === 'over' ? '. Đã quá hạn ' : '. Còn ') + span(st.ms) + '. Vui lòng vào mục Nhiệm vụ để xử lý.',
      target: m ? 'Chọn một số người' : 'BCH', audience: m ? 'Chọn một số người' : 'BCH', recipientIds: m ? [String(m.id)] : [], recipients: m ? String(m.id) : '', date: iso(), createdAt: iso(), sender: 'Hệ thống', read: false, systemGenerated: true }); made++;
  });
  if (made) save();
}
/* ================= 6. Tin tức: chọn / xóa từng ảnh, tệp trước khi lưu ================= */
var _onw = window.openNews;
if (typeof _onw === 'function') window.openNews = function (id) {
  var r = _onw.apply(this, arguments), form = document.querySelector('#modalForm'); if (!form) return r;
  var fi = form.querySelector('[name="newsFiles"]'), cap = form.querySelector('[name="newsCaptions"]'); if (!fi || !cap) return r;
  var n = A('news').find(function (x) { return String(x.id) === String(id || ''); }) || null, removed = {}, pending = [];
  cap.closest('.field').style.display = 'none';
  var box = document.createElement('div'); box.className = 'field full'; box.id = 'v1410Media'; fi.closest('.field').after(box);
  var isImg = function (x) { return /^image\//.test(x.type || '') || /^data:image\//.test(x.data || ''); };
  var draw = function () {
    var row = function (kind, i, name, thumb, caption) { return '<div class="v1410row" style="display:flex;gap:8px;align-items:center;border:1px solid #dce4de;border-radius:10px;padding:6px;margin:6px 0"><span style="width:56px;height:56px;flex:0 0 auto;display:grid;place-items:center;background:#f3f6f4;border-radius:8px;overflow:hidden">' + (thumb ? '<img alt="" src="' + E(thumb) + '" style="width:100%;height:100%;object-fit:cover">' : '📎') + '</span><div style="flex:1;min-width:0"><div class="small" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + E(name) + '</div><input data-cap-' + kind + '="' + i + '" value="' + E(caption || '') + '" placeholder="Chú thích (không bắt buộc)" style="width:100%"></div><button type="button" class="btn danger" data-rm-' + kind + '="' + i + '">✕ Xóa</button></div>'; };
    var html = ''; if (n) (n.attachments || []).forEach(function (a, i) { if (!removed[i]) html += row('ex', i, a.name || 'Tệp ' + (i + 1), isImg(a) ? a.data : '', a.caption); });
    pending.forEach(function (f, j) { var th = ''; try { if (/^image\//.test(f.type) && window.URL && URL.createObjectURL) th = URL.createObjectURL(f); } catch (e) {} html += row('nw', j, f.name, th, f._cap); });
    box.innerHTML = '<label>Ảnh / tệp đính kèm</label>' + (html || '<div class="muted small">Chưa có tệp đính kèm.</div>');
  };
  var sync = function () { try { var dt = new DataTransfer(); pending.forEach(function (f) { dt.items.add(f); }); fi.files = dt.files; } catch (e) {} };
  fi.addEventListener('change', function () { pending = pending.concat(Array.prototype.slice.call(fi.files)); sync(); draw(); });
  box.addEventListener('click', function (e) { var b = e.target; if (!b || !b.getAttribute) return; var x = b.getAttribute('data-rm-ex'), y = b.getAttribute('data-rm-nw');
    if (x !== null) { removed[x] = true; draw(); } else if (y !== null) { pending.splice(+y, 1); sync(); draw(); } });
  box.addEventListener('input', function (e) { var y = e.target.getAttribute && e.target.getAttribute('data-cap-nw'); if (y !== null && y !== undefined && pending[+y]) pending[+y]._cap = e.target.value; });
  form.addEventListener('submit', function () {
    if (n) { var keep = []; (n.attachments || []).forEach(function (a, i) { if (removed[i]) return; var inp = box.querySelector('[data-cap-ex="' + i + '"]'); if (inp) a.caption = inp.value; keep.push(a); }); n.attachments = keep; }
    cap.value = pending.map(function (f) { return f._cap || ''; }).join('\n');
  }, true);
  draw(); return r;
};
/* ================= render: thông báo theo từng người + kiểm tra hạn nhiệm vụ ================= */
var _r = window.render;
window.render = function () {
  var list = db.notifications || [], orig = null, out;
  try { var rs = readSet(); orig = list.map(function (n) { return n.read; }); list.forEach(function (n) { n.read = !!rs[nid(n)]; }); } catch (e) { orig = null; }
  try { out = _r.apply(this, arguments); }
  finally { if (orig) list.forEach(function (n, i) { if (i < orig.length) { if (orig[i] === undefined) delete n.read; else n.read = orig[i]; } }); }
  try { postAttendance(); postTasks(); checkTaskDeadlines(); } catch (e) {}
  return out;
};
window.v1410Notif = { mark: markNotif, visible: visible, readSet: readSet, id: nid };
})();

