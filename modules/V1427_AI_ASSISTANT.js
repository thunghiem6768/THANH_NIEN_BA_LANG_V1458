/* V1427 – Trợ lý Ba Lăng: nút bong bóng góc phải mở khung chat (giống Trợ lý Công tác Đoàn của Tuổi trẻ Phú Mỹ).
   Mặc định trợ lý chạy ngay trên máy, không gửi dữ liệu ra ngoài: hiểu câu hỏi tiếng Việt (có/không dấu) theo chủ đề
   rồi trả lời từ dữ liệu của chính Chi đoàn, theo đúng vai trò đang đăng nhập (đoàn viên chỉ hỏi được dữ liệu của mình;
   không bao giờ trả lời số CCCD hay số điện thoại của người khác). */
(function () {
  'use strict';
  if (window.v1427Assistant) return;
  var BCH = ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH'], ROLES = BCH.concat(['Đoàn viên']);
  var log = [];   /* lịch sử hội thoại trong phiên */
  function A(k) { return (typeof db !== 'undefined' && db && Array.isArray(db[k])) ? db[k] : []; }
  function T(v) { return v == null ? '' : String(v).trim(); }
  function E(s) { s = T(s); return typeof esc === 'function' ? esc(s) : s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function N(s) { return T(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
  function isBch() { return BCH.indexOf(role()) >= 0; }
  function role() { return String(typeof currentRole !== 'undefined' ? currentRole : (window.currentRole || '')); }
  function me() { try { return typeof demoMember === 'function' ? demoMember() : null; } catch (e) { return null; } }
  function dmy(v) { v = T(v); var m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? ('0' + m[3]).slice(-2) + '/' + ('0' + m[2]).slice(-2) + '/' + m[1] : v; }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function go(page, label) { return '<a class="go" onclick="showPage(\'' + page + '\')">' + E(label) + ' →</a>'; }
  var DONE = /hoan thanh|huy|hoan$/;
  function upcoming() {
    return A('activities').filter(function (a) { return a && T(a.date) >= today() && !DONE.test(N(a.status)); }).sort(function (a, b) { return T(a.date).localeCompare(T(b.date)); });
  }
  var ctx = { act: null };
  function actLine(a) { return '• ' + T(a.name) + ' — ' + dmy(a.date) + (a.time ? ' ' + a.time : '') + (a.place ? ' · ' + a.place : '') + (a.requiredMode ? '\n   Thành phần tham gia: ' + a.requiredMode : ''); }
  function needMember() { return me() || null; }

  var INTENTS = [
    { id: 'upcoming', k: ['sap toi', 'lich', 'hoat dong nao', 'sap dien ra'], f: function (q) {
      if (range(q)) return schedF(q);
      var l = upcoming().slice(0, 6);
      return l.length ? { t: 'Các hoạt động sắp tới:\n' + l.map(actLine).join('\n'), a: go('activities', 'Mở trang Hoạt động') } : { t: 'Hiện chưa có hoạt động nào sắp diễn ra trong dữ liệu.', a: go('activities', 'Mở trang Hoạt động') };
    } },
    { id: 'mine-att', k: ['toi da tham gia', 'diem danh cua toi', 'toi co mat', 'toi vang', 'ti le tham gia cua toi', 'lich su tham gia'], f: function () {
      var m = needMember(); if (!m) return { t: 'Hãy chọn "người demo"/đăng nhập bằng tài khoản đoàn viên để tôi tra cứu điểm danh của bạn.' };
      var rec = A('attendance').filter(function (r) { return String(r.memberId) === String(m.id); }), on = 0, late = 0, abs = 0;
      rec.forEach(function (r) { var s = T(r.status); if (s === 'Có mặt đúng giờ') on++; else if (s === 'Có mặt muộn') late++; else if (/^Vắng/.test(s)) abs++; });
      var tot = on + late + abs;
      return { t: 'Điểm danh của ' + m.name + ':\n• Có mặt đúng giờ: ' + on + '\n• Có mặt muộn: ' + late + '\n• Vắng: ' + abs + (tot ? '\n• Tỷ lệ có mặt: ' + Math.round((on + late) * 100 / tot) + '%' : '\n(Chưa có buổi điểm danh nào được ghi nhận.)'), a: go('memberprofile', 'Xem hồ sơ & lịch sử') };
    } },
    { id: 'tasks', k: ['nhiem vu', 'cong viec duoc giao', 'qua han', 'han chot'], f: function () {
      var m = needMember(), l = A('tasks').filter(function (t) { return isBch() && !m ? true : (m && (String(t.assigneeId || t.memberId || '') === String(m.id) || T(t.assignee) === T(m.name))); }).filter(function (t) { return !/hoan thanh/.test(N(t.status)); });
      if (!l.length) return { t: 'Không có nhiệm vụ nào đang chờ xử lý.', a: go('tasks', 'Mở trang Nhiệm vụ') };
      return { t: 'Nhiệm vụ đang xử lý (' + l.length + '):\n' + l.slice(0, 8).map(function (t) { return '• ' + T(t.name) + (t.due ? ' — hạn ' + dmy(t.due) : '') + (t.status ? ' [' + t.status + ']' : ''); }).join('\n'), a: go('tasks', 'Mở trang Nhiệm vụ') };
    } },
    { id: 'notif', k: ['thong bao', 'chua doc', 'tin nhan'], f: function () {
      var l = A('notifications').filter(function (n) { return n && !n.read; });
      return { t: l.length ? 'Bạn có ' + l.length + ' thông báo chưa đọc. Mới nhất:\n' + l.slice(0, 4).map(function (n) { return '• ' + T(n.title); }).join('\n') : 'Bạn đã đọc hết thông báo.', a: go('notifications', 'Mở hộp thông báo') };
    } },
    { id: 'members', k: ['bao nhieu doan vien', 'so doan vien', 'tong doan vien', 'quan so', 'thong ke doan vien'], f: function () {
      if (!isBch()) return { t: 'Thống kê toàn Chi đoàn chỉ dành cho Ban Chấp hành.' };
      var l = A('members'), act = l.filter(function (m) { return !/khong con|ngung/.test(N(m.status)); }).length;
      return { t: 'Chi đoàn có ' + l.length + ' hồ sơ, trong đó ' + act + ' đang sinh hoạt.', a: go('members', 'Mở danh sách đoàn viên') };
    } },
    { id: 'rate', k: ['ti le tham gia', 'ti le diem danh', 'thong ke diem danh', 'hoat dong gan nhat'], f: function () {
      if (!isBch()) return { t: 'Thống kê điểm danh toàn Chi đoàn chỉ dành cho Ban Chấp hành. Bạn có thể hỏi "điểm danh của tôi".' };
      var r = A('attendance'), on = 0, tot = 0; r.forEach(function (x) { var s = T(x.status); if (s === 'Có mặt đúng giờ' || s === 'Có mặt muộn') { on++; tot++; } else if (/^Vắng/.test(s)) tot++; });
      return { t: tot ? 'Tỷ lệ có mặt toàn Chi đoàn: ' + Math.round(on * 100 / tot) + '% (' + on + '/' + tot + ' lượt điểm danh được tính).' : 'Chưa có dữ liệu điểm danh.', a: go('attendance', 'Mở trang Điểm danh') };
    } },
    { id: 'find-member', k: ['tim doan vien', 'tra cuu doan vien', 'ai la', 'thong tin cua'], f: function (q) {
      if (!isBch()) return { t: 'Tra cứu thông tin đoàn viên khác chỉ dành cho Ban Chấp hành. Bạn có thể xem hồ sơ của mình ở mục Hồ sơ.' };
      var key = N(q).replace(/tim doan vien|tra cuu doan vien|thong tin cua|ai la/g, '').trim();
      if (key.length < 2) return { t: 'Bạn muốn tìm đoàn viên nào? Ví dụ: "tìm đoàn viên Nguyễn Văn A".' };
      var l = A('members').filter(function (m) { return N(m.name).indexOf(key) >= 0 || N(m.id) === key; }).slice(0, 5);
      return { t: l.length ? l.map(function (m) { return '• ' + m.name + ' (' + m.id + ')' + (m.group ? ' · ' + m.group : '') + (m.status ? ' · ' + m.status : ''); }).join('\n') + '\n(Không hiển thị số CCCD, số điện thoại.)' : 'Không tìm thấy đoàn viên khớp "' + key + '".', a: go('members', 'Mở danh sách đoàn viên') };
    } },
    { id: 'help-reg', k: ['dang ky', 'bao ban', 'xin phep', 'xin vang', 'de nghi cap nhat', 'sua ho so', 'cap nhat ho so'], f: function () {
      return { t: 'Cách làm:\n• Đăng ký/báo bận hoạt động: mở Hoạt động → chọn hoạt động → Đăng ký.\n• Xin phép vắng: mở Yêu cầu & xin phép → tạo yêu cầu, nêu lý do.\n• Sửa thông tin hồ sơ: ở Hồ sơ bấm "Đề nghị cập nhật hồ sơ", ghi lý do; Bí thư duyệt (Bí thư sửa trực tiếp).', a: go('activities', 'Hoạt động') + go('requests', 'Yêu cầu & xin phép') };
    } },
    { id: 'help-qr', k: ['qr', 'quet ma', 'check in', 'diem danh bang'], f: function () {
      return { t: 'Điểm danh bằng QR: Ban Chấp hành mở hoạt động và hiển thị mã QR; đoàn viên mở mục quét QR trên điện thoại và quét mã. Chỉ người thuộc "Thành phần tham gia" của hoạt động mới được ghi nhận.' };
    } },
    { id: 'help-map', k: ['ban do', 'dia diem', 'cham toa do'], f: function () {
      return { t: 'Bản đồ số có 4 chế độ: Đường phố, Ảnh vệ tinh, Google Maps nhúng, Google vệ tinh. Ban Chấp hành bấm "Chấm tọa độ trên bản đồ" rồi bấm vào vị trí (ở bản đồ Google dùng nút ◀▲▼▶＋－ để dời/phóng trước khi bấm).', a: go('map', 'Mở Bản đồ số') };
    } },
    { id: 'hello', k: ['xin chao', 'chao', 'hello', 'hi ', 'giup', 'lam duoc gi'], f: function () {
      return { t: 'Xin chào! Tôi là Trợ lý Ba Lăng. Tôi trả lời từ dữ liệu của Chi đoàn: hoạt động sắp tới, điểm danh của bạn, nhiệm vụ, thông báo, cách đăng ký/xin phép/cập nhật hồ sơ' + (isBch() ? ', thống kê và tra cứu đoàn viên (dành cho BCH)' : '') + '. Bạn muốn hỏi gì?' };
    } }
  ];

  /* ===== V1428: hiểu câu hỏi sâu hơn ===== */
  function tok(x) { return N(x).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 1; }); }
  function lev1(a, b) { if (a === b) return true; var la = a.length, lb = b.length; if (Math.abs(la - lb) > 1) return false; var i = 0, j = 0, e = 0; while (i < la && j < lb) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (la > lb) i++; else if (lb > la) j++; else { i++; j++; } } return e + (la - i) + (lb - j) <= 1; }
  function hasTok(qt, w) { return qt.some(function (x) { return x === w || (w.length >= 5 && lev1(x, w)); }); }
  var SW = ' va cua cho chi doan thang nam o tai la mot cac nhung ';
  function actByName(q) {
    var qt = tok(q), best = null, bs = 0;
    A('activities').forEach(function (a) {
      var nt = tok(a.name).filter(function (w) { return SW.indexOf(' ' + w + ' ') < 0; }); if (!nt.length) return;
      var h = nt.filter(function (w) { return hasTok(qt, w); }).length, sc = h / nt.length;
      if ((h >= 2 || (nt.length === 1 && h === 1)) && sc >= 0.5 && sc > bs) { bs = sc; best = a; }
    });
    return best;
  }
  function memByName(q) {
    var qt = tok(q), cand = [];
    A('members').forEach(function (m) {
      var nt = tok(m.name), h = nt.filter(function (w) { return qt.indexOf(w) >= 0; }).length, last = nt[nt.length - 1];
      if (h >= 2 || (h === 1 && last && last.length >= 3 && qt.indexOf(last) >= 0)) cand.push({ m: m, h: h });
    });
    cand.sort(function (a, b) { return b.h - a.h; });
    return cand.length && (cand.length === 1 || cand[0].h > cand[1].h) ? cand[0].m : null;
  }
  function f2(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
  function range(q) {
    var n = N(q), d = new Date(), m;
    if (/hom nay/.test(n)) return { a: f2(d), b: f2(d), l: 'hôm nay' };
    if (/ngay mai/.test(n)) { var x = new Date(d); x.setDate(x.getDate() + 1); return { a: f2(x), b: f2(x), l: 'ngày mai' }; }
    if (/tuan nay|tuan sau/.test(n)) { var off = /tuan sau/.test(n) ? 7 : 0, dow = (d.getDay() + 6) % 7, s0 = new Date(d); s0.setDate(d.getDate() - dow + off); var e0 = new Date(s0); e0.setDate(s0.getDate() + 6); return { a: f2(s0), b: f2(e0), l: off ? 'tuần sau' : 'tuần này' }; }
    if ((m = n.match(/thang (\d{1,2})/))) { var mo = ('0' + (+m[1])).slice(-2), y = d.getFullYear(); return { a: y + '-' + mo + '-01', b: y + '-' + mo + '-31', l: 'tháng ' + (+m[1]) }; }
    if (/thang nay/.test(n)) { var mm = ('0' + (d.getMonth() + 1)).slice(-2); return { a: d.getFullYear() + '-' + mm + '-01', b: d.getFullYear() + '-' + mm + '-31', l: 'tháng này' }; }
    return null;
  }
  function yes(v) { return /^Đăng ký/.test(T(v)); }
  function nameOf(id) { var m = A('members').find(function (x) { return String(x.id) === String(id); }); return m ? m.name : String(id); }
  function actDetail(a) {
    ctx.act = a.id;
    var at = a.attendees || {}, reg = Object.keys(at).filter(function (i) { return yes(at[i]); }).length, resp = Object.keys(at).length, m = me();
    return '**' + T(a.name) + '**\n• Thời gian: ' + dmy(a.date) + (a.time ? ' lúc ' + a.time : '') + (a.endTime ? ' – ' + a.endTime : '') + '\n• Địa điểm: ' + (a.place || 'chưa ghi') + (a.organizer ? '\n• Đơn vị tổ chức: ' + a.organizer : '') +
      '\n• Thành phần tham gia: ' + (a.requiredMode || 'Toàn thể đoàn viên, thanh niên') + (a.registrationEndAt ? '\n• Hạn đăng ký: ' + T(a.registrationEndAt).replace('T', ' ') : '') +
      '\n• Đã đăng ký: ' + reg + ' người (' + resp + ' phản hồi)' + (m ? '\n• Phản hồi của bạn: ' + (at[m.id] || 'chưa phản hồi') : '');
  }
  function actFromQ(q) { var a = actByName(q); if (!a && ctx.act) a = A('activities').find(function (x) { return String(x.id) === String(ctx.act); }); return a || null; }
  var KB = {
    ketnap: 'Quy trình kết nạp đoàn viên (tóm tắt chung):\n• Điều kiện: thanh niên Việt Nam từ 16 đến 30 tuổi, tán thành Điều lệ Đoàn, tự nguyện làm đơn xin vào Đoàn.\n• Bước 1: bồi dưỡng nhận thức về Đoàn; làm đơn xin gia nhập.\n• Bước 2: được đoàn viên (hoặc đảng viên) giới thiệu; chi đoàn họp xét, biểu quyết.\n• Bước 3: Ban Chấp hành Đoàn cơ sở xem xét, ra quyết định kết nạp.\n• Bước 4: tổ chức lễ kết nạp, trao thẻ/sổ đoàn viên.\nĐây là tóm tắt tham khảo — hãy đối chiếu Điều lệ Đoàn và hướng dẫn mới nhất của cấp trên về hồ sơ cụ thể.',
    chuyen: 'Chuyển sinh hoạt Đoàn (tóm tắt chung): đoàn viên làm đề nghị, Chi đoàn nơi đi xác nhận và giới thiệu, Đoàn cơ sở nơi đi cấp giấy giới thiệu sinh hoạt Đoàn; đoàn viên nộp giấy cho Chi đoàn nơi đến để tiếp nhận. Đối chiếu hướng dẫn hiện hành của cấp trên về biểu mẫu và thời hạn.',
    ideas: 'Gợi ý chủ đề sinh hoạt Chi đoàn:\n• **Học tập – chính trị:** thời sự trong tháng; học tập, làm theo tư tưởng, đạo đức, phong cách Hồ Chí Minh; kiến thức pháp luật (an toàn giao thông, an ninh mạng).\n• **Kỹ năng số:** nhận biết tin giả, bảo mật tài khoản, dùng dịch vụ công trực tuyến; hướng dẫn người lớn tuổi.\n• **Tình nguyện:** ngày chủ nhật xanh, dọn vệ sinh thôn, trồng cây, thăm hỏi gia đình chính sách, hỗ trợ học sinh khó khăn.\n• **Văn hóa – thể thao:** giao lưu bóng chuyền, kéo co, văn nghệ chào mừng ngày lễ.\n• **Phát triển kinh tế:** chia sẻ mô hình khởi nghiệp, kỹ thuật canh tác, tiêu thụ nông sản.\nCó thể gắn với các mốc: 26/3 (thành lập Đoàn), 19/5, 2/9, 20/11, 22/12.'
  };
  function schedF(q) {
    var r = range(q); if (!r) return null;
    var l = A('activities').filter(function (a) { return T(a.date) >= r.a && T(a.date) <= r.b; }).sort(function (x, y) { return T(x.date).localeCompare(T(y.date)); });
    if (l.length === 1) ctx.act = l[0].id;
    return l.length ? { t: 'Hoạt động ' + r.l + ' (' + l.length + '):\n' + l.map(actLine).join('\n'), a: go('activities', 'Mở trang Hoạt động'), f: l.length > 1 ? ['Chi tiết hoạt động đầu tiên'] : ['Mấy giờ, ở đâu?'] } : { t: 'Không có hoạt động nào ' + r.l + '.', a: go('activities', 'Mở trang Hoạt động') };
  }
  INTENTS.push(
    { id: 'schedule', k: ['hom nay', 'ngay mai', 'tuan sau', 'tuan nay', 'thang nay', 'thang 1', 'thang 2', 'thang 3', 'thang 4', 'thang 5', 'thang 6', 'thang 7', 'thang 8', 'thang 9'], f: function (q) { return schedF(q); } },
    { id: 'act-detail', k: ['o dau', 'dia diem', 'may gio', 'khi nao', 'chi tiet', 'bao nhieu nguoi', 'han dang ky', 'thanh phan', 'ai tham gia', 'cua hoat dong', 've hoat dong'], f: function (q) {
      var a = /hoat dong dau tien/.test(N(q)) ? upcoming()[0] : actFromQ(q); if (!a) return null;
      return { t: actDetail(a), a: go('activities', 'Mở trang Hoạt động') };
    } },
    { id: 'not-reg', k: ['chua dang ky', 'chua phan hoi', 'ai chua', 'ai da dang ky', 'danh sach dang ky'], f: function (q) {
      if (!isBch()) return { t: 'Danh sách đăng ký của từng người chỉ dành cho Ban Chấp hành. Bạn có thể hỏi "phản hồi của tôi" ở từng hoạt động.' };
      var a = actFromQ(q) || upcoming()[0]; if (!a) return { t: 'Chưa có hoạt động để tra cứu.' };
      ctx.act = a.id; var at = a.attendees || {}, ids = Object.keys(at), regs = ids.filter(function (i) { return yes(at[i]); }), no = A('members').filter(function (m) { return !at[m.id]; });
      if (/chua/.test(N(q))) return { t: 'Hoạt động "' + T(a.name) + '": ' + no.length + ' người chưa phản hồi' + (no.length ? ':\n' + no.slice(0, 12).map(function (m) { return '• ' + m.name; }).join('\n') + (no.length > 12 ? '\n…và ' + (no.length - 12) + ' người nữa' : '') : '.') };
      return { t: 'Hoạt động "' + T(a.name) + '": ' + regs.length + ' người đã đăng ký' + (regs.length ? ':\n' + regs.slice(0, 15).map(function (i) { return '• ' + nameOf(i); }).join('\n') : '.') };
    } },
    { id: 'top-absent', k: ['vang nhieu', 'di muon nhieu', 'vang nhat', 'chuyen can', 'ai hay vang', 'ai hay di muon'], f: function (q) {
      if (!isBch()) return { t: 'Thống kê chuyên cần của từng người chỉ dành cho Ban Chấp hành.' };
      var late = /muon/.test(N(q)), cnt = {}; A('attendance').forEach(function (r) { var st = T(r.status); if (late ? st === 'Có mặt muộn' : /^Vắng/.test(st)) cnt[r.memberId] = (cnt[r.memberId] || 0) + 1; });
      var top = Object.keys(cnt).sort(function (x, y) { return cnt[y] - cnt[x]; }).slice(0, 5);
      return top.length ? { t: (late ? 'Đi muộn nhiều nhất:\n' : 'Vắng nhiều nhất:\n') + top.map(function (i) { return '• ' + nameOf(i) + ' — ' + cnt[i] + ' lần'; }).join('\n'), a: go('attendance', 'Mở trang Điểm danh') } : { t: 'Chưa có dữ liệu ' + (late ? 'đi muộn' : 'vắng') + '.' };
    } },
    { id: 'person-att', k: ['diem danh cua', 'tham gia cua', 'chuyen can cua', 'tinh hinh cua'], f: function (q) {
      var m = memByName(q); if (!m) return null;
      if (!isBch() && String((me() || {}).id) !== String(m.id)) return { t: 'Bạn chỉ xem được dữ liệu điểm danh của chính mình.' };
      var on = 0, late = 0, abs = 0; A('attendance').forEach(function (r) { if (String(r.memberId) !== String(m.id)) return; var st = T(r.status); if (st === 'Có mặt đúng giờ') on++; else if (st === 'Có mặt muộn') late++; else if (/^Vắng/.test(st)) abs++; });
      var tot = on + late + abs;
      return { t: 'Điểm danh của ' + m.name + ': đúng giờ ' + on + ', muộn ' + late + ', vắng ' + abs + (tot ? ' — tỷ lệ có mặt ' + Math.round((on + late) * 100 / tot) + '%.' : ' (chưa có dữ liệu).') };
    } },
    { id: 'todo', k: ['can lam gi', 'viec can lam', 'tom tat cho toi', 'tong hop cho toi', 'co gi moi', 'hom nay co gi'], f: function () {
      var up = upcoming().slice(0, 3), un = A('notifications').filter(function (n) { return n && !n.read; }).length, m = me();
      var tk = A('tasks').filter(function (t) { return !/hoan thanh/.test(N(t.status)) && (!m || T(t.assignee) === T(m.name) || String(t.assigneeId || '') === String(m.id) || isBch()); }).length;
      return { t: 'Tóm tắt cho bạn:\n• ' + un + ' thông báo chưa đọc\n• ' + tk + ' nhiệm vụ đang xử lý\n• Hoạt động sắp tới: ' + (up.length ? '\n' + up.map(actLine).join('\n') : 'chưa có'), f: ['Thông báo chưa đọc', 'Nhiệm vụ của tôi'] };
    } },
    { id: 'kb-ketnap', k: ['ket nap', 'vao doan', 'xin vao doan'], f: function () { return { t: KB.ketnap }; } },
    { id: 'kb-chuyen', k: ['chuyen sinh hoat', 'chuyen doan', 'gioi thieu sinh hoat'], f: function () { return { t: KB.chuyen }; } },
    { id: 'kb-ideas', k: ['chu de sinh hoat', 'y tuong sinh hoat', 'goi y sinh hoat', 'noi dung sinh hoat', 'hoat dong y nghia'], f: function () { return { t: KB.ideas, f: ['Hoạt động sắp tới'] }; } },
    { id: 'thanks', k: ['cam on', 'thanks', 'tam biet', 'bye'], f: function () { return { t: 'Rất vui được hỗ trợ bạn! Cần gì cứ hỏi mình nhé.' }; } }
  );
  var STOP = ' cua cho toi ban hay nhu the nao la cac mot nhung nguyen van thi tran le pham hoang ';
  function search(q) {
    var key = N(q).split(/\s+/).filter(function (w) { return w.length > 2 && STOP.indexOf(' ' + w + ' ') < 0; });
    if (!key.length) return null;
    var pool = [];
    A('activities').forEach(function (a) { pool.push({ t: 'Hoạt động: ' + T(a.name) + ' — ' + dmy(a.date), s: N([a.name, a.place, a.status].join(' ')), p: 'activities', l: 'Hoạt động' }); });
    A('news').forEach(function (n) { pool.push({ t: 'Tin: ' + T(n.title), s: N([n.title, n.summary].join(' ')), p: 'news', l: 'Tin tức' }); });
    A('libraryItems').filter(function (x) { return x.status === 'Đã xuất bản'; }).forEach(function (x) { pool.push({ t: 'Tài liệu: ' + T(x.title), s: N([x.title, x.description].join(' ')), p: 'media', l: 'Thư viện' }); });
    var hit = pool.map(function (r) { return { r: r, n: key.filter(function (w) { return r.s.indexOf(w) >= 0; }).length }; }).filter(function (x) { return x.n >= Math.max(1, Math.ceil(key.length / 2)); }).sort(function (a, b) { return b.n - a.n; }).slice(0, 5);
    return hit.length ? { t: 'Tôi tìm thấy:\n' + hit.map(function (h) { return '• ' + h.r.t; }).join('\n'), a: hit.map(function (h) { return go(h.r.p, h.r.l); }).filter(function (v, i, s) { return s.indexOf(v) === i; }).join('') } : null;
  }
  function local(q) {
    var n = ' ' + N(q) + ' ', best = null, score = 0;
    if (/cccd|can cuoc|so dien thoai|sdt|mat khau|password/.test(n) && !/cach|huong dan|dang ky|cap nhat|sua/.test(n)) return { t: 'Tôi không trả lời số CCCD, số điện thoại hay mật khẩu. Bạn có thể xem thông tin của chính mình ở mục Hồ sơ.', a: go('memberprofile', 'Mở Hồ sơ') };
    INTENTS.forEach(function (it) { var s = 0; it.k.forEach(function (k) { if (n.indexOf(k) >= 0) s += k.length; }); if (s > score) { score = s; best = it; } });
    var r = best ? best.f(q) : null;
    return r || search(q);
  }
  var MISS = 'Tôi chưa hiểu rõ câu hỏi. Bạn thử hỏi: "hoạt động sắp tới", "điểm danh của tôi", "nhiệm vụ của tôi", "thông báo chưa đọc", hoặc "cách xin phép vắng".';
  function answer(q) { return local(q) || { t: MISS }; }

  /* ---------- khung chat nổi ---------- */
  var KEY = 'balang_ai_key', OPEN = 'balang_ai_open', HIST = 'balang_ai_hist';
  function getKey() { try { return sessionStorage.getItem(KEY) || ''; } catch (e) { return ''; } }
  function chips() {
    var c = ['Hoạt động sắp tới', 'Điểm danh của tôi', 'Nhiệm vụ của tôi', 'Thông báo chưa đọc', 'Cách xin phép vắng'];
    if (isBch()) c.push('Thống kê đoàn viên');
    return c.concat(['Hôm nay có gì', 'Gợi ý chủ đề sinh hoạt Chi đoàn', 'Quy trình kết nạp đoàn viên']);
  }
  var FOLLOW = { upcoming: ['Cách đăng ký hoạt động'], 'mine-att': ['Nhiệm vụ của tôi'], tasks: ['Hoạt động sắp tới'], notif: ['Hoạt động sắp tới'], 'help-reg': ['Hoạt động sắp tới'] };
  function fmt(text) {   /* văn bản -> HTML an toàn: **đậm**, gạch đầu dòng, liên kết */
    var h = E(text).replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(https?:\/\/[^\s<)]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    return h.split('\n').map(function (l) { return /^\s*[•\-*]\s+/.test(l) ? '<div style="padding-left:12px;text-indent:-10px">• ' + l.replace(/^\s*[•\-*]\s+/, '') + '</div>' : l; }).join('<br>').replace(/<\/div><br>/g, '</div>');
  }
  function srcHtml(list) {
    if (!list || !list.length) return '';
    return '<div class="v1427-src">Nguồn tham khảo:' + list.slice(0, 4).map(function (x) { return '<a href="' + E(x.uri) + '" target="_blank" rel="noopener noreferrer">' + E(x.title || x.uri) + '</a>'; }).join('') + '</div>';
  }
  function ctxSnapshot() {   /* chỉ số liệu tổng hợp, KHÔNG gồm họ tên, CCCD, số điện thoại của đoàn viên */
    var up = upcoming().slice(0, 8), att = A('attendance'), on = 0, tot = 0;
    att.forEach(function (x) { var st = T(x.status); if (st === 'Có mặt đúng giờ' || st === 'Có mặt muộn') { on++; tot++; } else if (/^Vắng/.test(st)) tot++; });
    return 'Chi đoàn Thôn Ba Lăng (phường Phú Hồ, Thành phố Huế). Hôm nay: ' + today() + '. Vai trò người hỏi: ' + role() + '.\n' +
      'Số hồ sơ đoàn viên: ' + A('members').length + '. Tỷ lệ có mặt toàn Chi đoàn: ' + (tot ? Math.round(on * 100 / tot) + '%' : 'chưa có dữ liệu') + '.\n' +
      'Hoạt động sắp tới:\n' + (up.length ? up.map(actLine).join('\n') : '(chưa có)');
  }
  function histTurns() { var l = hist.slice(-9, -1).filter(function (m) { return m.t; }).map(function (m) { return { role: m.me ? 'user' : 'model', parts: [{ text: String(m.t).slice(0, 700) }] }; }); while (l.length && l[0].role !== 'user') l.shift(); return l; }
  function gemini(q) {
    var key = getKey(); if (!key) return Promise.resolve(null);
    return fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: 'Bạn là Trợ lý của Chi đoàn Thôn Ba Lăng (Đoàn TNCS Hồ Chí Minh). Với câu hỏi số liệu nội bộ, chỉ dùng đúng dữ liệu được cung cấp, không bịa số liệu, không suy đoán thông tin cá nhân. Với câu hỏi nghiệp vụ công tác Đoàn – Hội – Đội, gợi ý hoạt động hoặc thông tin bên ngoài, có thể dùng Google Search và trả lời cụ thể, dễ áp dụng bằng tiếng Việt, ngắn gọn.' }] },
        contents: histTurns().concat([{ role: 'user', parts: [{ text: 'DỮ LIỆU NỘI BỘ:\n' + ctxSnapshot() + '\n\nCÂU HỎI:\n' + q }] }]),
        tools: [{ google_search: {} }], generationConfig: { temperature: 0.3, maxOutputTokens: 1100 }
      })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); }).then(function (x) {
      var c = x.j && x.j.candidates && x.j.candidates[0], t = c && c.content ? (c.content.parts || []).map(function (p) { return p.text || ''; }).join('').trim() : '';
      var ch = (c && c.groundingMetadata && c.groundingMetadata.groundingChunks) || [];
      return x.ok && t ? { t: t, src: ch.filter(function (z) { return z && z.web && z.web.uri; }).map(function (z) { return { title: z.web.title, uri: z.web.uri }; }) } : null;
    }).catch(function () { return null; });
  }
  function wiki(q) {
    return fetch('https://vi.wikipedia.org/w/api.php?action=query&list=search&srsearch=' + encodeURIComponent(q) + '&srlimit=1&utf8=1&format=json&origin=*').then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      var h = j && j.query && j.query.search && j.query.search[0]; if (!h) return null;
      return fetch('https://vi.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(h.title)).then(function (r) { return r.ok ? r.json() : null; }).then(function (sj) {
        if (!sj || !sj.extract) return null;
        return { t: 'Kết quả tra cứu bên ngoài về "' + h.title + '":\n' + (sj.extract.length > 460 ? sj.extract.slice(0, 460) + '...' : sj.extract), src: [{ title: h.title + ' (Wikipedia tiếng Việt)', uri: (sj.content_urls && sj.content_urls.desktop && sj.content_urls.desktop.page) || ('https://vi.wikipedia.org/wiki/' + encodeURIComponent(h.title.replace(/ /g, '_'))) }] };
      });
    }).catch(function () { return null; });
  }
  function outLinks(q) {
    return { t: 'Chưa tìm thấy mục nội bộ khớp "' + q + '". Bạn có thể mở nhanh nguồn tra cứu bên ngoài:', src: [{ title: 'Tra cứu trên doanthanhnien.vn', uri: 'https://www.google.com/search?q=site:doanthanhnien.vn+' + encodeURIComponent(q) }, { title: 'Tìm kiếm Google về "' + q + '"', uri: 'https://www.google.com/search?q=' + encodeURIComponent(q) }], tip: isBch() ? 'Mẹo cho Ban Chấp hành: bấm ⚙ để nhập Gemini API Key, trợ lý sẽ tự tổng hợp câu trả lời chi tiết bằng AI + Google Search.' : '' };
  }
  var hist = []; try { hist = JSON.parse(sessionStorage.getItem(HIST) || '[]'); } catch (e) {}
  function saveHist() { try { sessionStorage.setItem(HIST, JSON.stringify(hist.slice(-30))); } catch (e) {} }
  function msgHtml(m) {
    if (m.me) return '<div class="v1427-m me">' + E(m.t) + '</div>';
    return '<div class="v1427-m bot">' + fmt(m.t) + (m.a ? '<span class="src">' + m.a + '</span>' : '') + srcHtml(m.src) + (m.tip ? '<div class="v1427-tip">' + E(m.tip) + '</div>' : '') +
      '<div class="v1427-acts"><button type="button" onclick="v1427Assistant.copy(this)" title="Sao chép">⧉ Sao chép</button>' + (m.f || []).map(function (f) { return '<button type="button" onclick="v1427Assistant.ask(this.textContent)">' + E(f) + '</button>'; }).join('') + '</div></div>';
  }
  function box() { return document.getElementById('v1427Msgs'); }
  function paint() {
    var b = box(); if (!b) return;
    b.innerHTML = hist.length ? hist.map(msgHtml).join('') : '<div class="v1427-m bot">Xin chào! Mình là <strong>Trợ lý Ba Lăng</strong> của Chi đoàn. Mình tra cứu nhanh hoạt động, điểm danh, nhiệm vụ, thông báo và hướng dẫn sử dụng hệ thống; cũng có thể tra cứu bên ngoài để gợi ý nghiệp vụ công tác Đoàn. Bạn cần hỗ trợ gì?</div>';
    b.scrollTop = b.scrollHeight;
  }
  function badge() {
    var l = document.getElementById('v1427Mode'), g = document.getElementById('v1427Cfg');
    if (l) l.textContent = getKey() ? 'Kết nối AI (Gemini) · có tra cứu Google' : 'Tra cứu dữ liệu tức thì · chạy trên máy bạn';
    if (g) g.style.display = isBch() ? '' : 'none';
  }
  var busy = false;
  function ask(text) {
    var inp = document.getElementById('v1427Q'), q = T(text != null ? text : inp && inp.value); if (!q || busy) return;
    if (inp) inp.value = ''; busy = true;
    hist.push({ me: true, t: q }); paint();
    var b = box(); if (b) { b.insertAdjacentHTML('beforeend', '<div class="v1427-m bot" id="v1427Typing"><span class="v1427-dots"><i></i><i></i><i></i></span></div>'); b.scrollTop = b.scrollHeight; }
    function done(r, id) { busy = false; var f = (r.f || FOLLOW[id] || []); hist.push({ me: false, t: r.t, a: r.a || '', src: r.src || [], tip: r.tip || '', f: f }); saveHist(); paint(); }
    function fallback() {
      var r = null; try { r = local(q); } catch (e) { r = { t: 'Có lỗi khi tra cứu dữ liệu. Vui lòng thử lại.' }; }
      if (r) return done(r, intentId(q));
      wiki(q).then(function (w) { done(w || outLinks(q)); });
    }
    if (/chi tiet hoat dong dau tien/.test(N(q))) { var f0 = upcoming()[0]; if (f0) return done({ t: actDetail(f0), a: go('activities', 'Mở trang Hoạt động') }, 'act-detail'); }
    function intentId(x) { var n = ' ' + N(x) + ' ', best = null, sc = 0; INTENTS.forEach(function (it) { var s2 = 0; it.k.forEach(function (k) { if (n.indexOf(k) >= 0) s2 += k.length; }); if (s2 > sc) { sc = s2; best = it; } }); return best ? best.id : ''; }
    /* Câu hỏi về dữ liệu của Chi đoàn luôn ưu tiên trả lời nội bộ (chính xác, riêng tư); AI chỉ dùng cho câu hỏi còn lại */
    var internal = null; try { internal = intentId(q) ? local(q) : null; } catch (e) {}
    if (internal) return done(internal, intentId(q));
    gemini(q).then(function (g) { if (g) done(g); else fallback(); });
  }
  function ensureUi() {
    var ok = authOk(), fab = document.getElementById('v1427-fab'), dr = document.getElementById('v1427-drawer');
    if (!fab) {
      fab = document.createElement('button'); fab.id = 'v1427-fab'; fab.type = 'button'; fab.className = 'v1427-fab'; fab.title = 'Mở Trợ lý Ba Lăng'; fab.setAttribute('aria-label', 'Mở Trợ lý Ba Lăng');
      fab.innerHTML = '<svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c.4 4.8 4.2 8.6 9 9-4.8.4-8.6 4.2-9 9-.4-4.8-4.2-8.6-9-9 4.8-.4 8.6-4.2 9-9Z"/></svg><span class="v1427-fab-label">Trợ lý Ba Lăng</span>';
      document.body.appendChild(fab);
      dr = document.createElement('div'); dr.id = 'v1427-drawer'; dr.className = 'v1427-drawer'; dr.setAttribute('role', 'dialog'); dr.setAttribute('aria-label', 'Trợ lý Ba Lăng');
      dr.innerHTML = '<div class="v1427-dh"><div class="v1427-dht"><div class="v1427-ava">✦</div><div style="min-width:0"><b>Trợ lý Ba Lăng</b><small id="v1427Mode"></small></div></div><div class="v1427-dhb"><button type="button" id="v1427Cfg" title="Cấu hình Gemini API Key" style="display:none" onclick="v1427Assistant.config()">⚙</button><button type="button" title="Làm mới hội thoại" onclick="v1427Assistant.clear()">↻</button><button type="button" title="Đóng" onclick="v1427Assistant.toggle(false)">×</button></div></div>' +
        '<div class="v1427-chips" id="v1427Chips"></div><div class="v1427-msgs" id="v1427Msgs"></div>' +
        '<form class="v1427-input" onsubmit="v1427Assistant.ask();return false"><input id="v1427Q" type="text" placeholder="Hỏi hoạt động, điểm danh, nghiệp vụ Đoàn…" autocomplete="off"><button type="button" class="v1427-mic" id="v1427Mic" title="Nói để hỏi" onclick="v1427Assistant.mic()">🎤</button><button type="submit" class="v1427-send" title="Gửi">➤</button></form>';
      document.body.appendChild(dr);
      fab.onclick = function () { toggle(); };
      dr.querySelector('#v1427Chips').addEventListener('click', function (e) { var c = e.target.closest('button'); if (c) ask(c.textContent); });
      paint();
      if (!window.SpeechRecognition && !window.webkitSpeechRecognition) dr.querySelector('#v1427Mic').style.display = 'none';
      try { if (sessionStorage.getItem(OPEN) === '1') dr.classList.add('open'); } catch (e) {}
    }
    document.getElementById('v1427Chips').innerHTML = chips().map(function (c) { return '<button type="button" class="v1427-chip">' + E(c) + '</button>'; }).join('');
    badge();
    fab.style.display = ok ? '' : 'none'; if (!ok) dr.classList.remove('open');
  }
  function authOk() { return ROLES.indexOf(role()) >= 0; }
  function toggle(force) {
    var dr = document.getElementById('v1427-drawer'); if (!dr) return;
    var on = force == null ? !dr.classList.contains('open') : !!force; dr.classList.toggle('open', on);
    try { sessionStorage.setItem(OPEN, on ? '1' : '0'); } catch (e) {}
    if (on) { badge(); var b = box(); if (b) b.scrollTop = b.scrollHeight; var i = document.getElementById('v1427Q'); if (i && window.innerWidth > 820) i.focus(); }
  }
  function mic() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return;
    var r = new SR(), btn = document.getElementById('v1427Mic'); r.lang = 'vi-VN'; r.interimResults = false;
    r.onstart = function () { if (btn) btn.classList.add('on'); };
    r.onend = function () { if (btn) btn.classList.remove('on'); };
    r.onresult = function (e) { var t = e.results[0][0].transcript; var i = document.getElementById('v1427Q'); if (i) i.value = t; ask(t); };
    try { r.start(); } catch (e) {}
  }
  function config() {
    if (!isBch() || typeof modal !== 'function') return;
    modal('Cấu hình Trợ lý Ba Lăng',
      '<div class="notice" style="margin-bottom:12px"><b>Tùy chọn:</b> dán Gemini API Key (lấy tại aistudio.google.com/apikey) để trợ lý trả lời câu hỏi nghiệp vụ bằng AI có tra cứu Google. Khóa chỉ lưu trong phiên trình duyệt hiện tại (sessionStorage), không ghi vào mã nguồn/GitHub. Khi có khóa, nội dung câu hỏi và một bản tóm tắt số liệu tổng hợp (hoạt động sắp tới, tỷ lệ có mặt) sẽ được gửi tới Google Gemini; không gửi danh sách họ tên, CCCD hoặc số điện thoại đoàn viên. Để trống để chỉ dùng chế độ tra cứu trên máy.</div>' +
      '<div class="field full"><label>Gemini API Key</label><input type="password" name="aikey" value="' + E(getKey()) + '" placeholder="AIzaSy…" autocomplete="off"></div>',
      function (f) { var v = T(f.get('aikey')); try { if (v) sessionStorage.setItem(KEY, v); else sessionStorage.removeItem(KEY); } catch (e) {} badge(); if (typeof closeModal === 'function') closeModal(); if (typeof toast === 'function') toast(v ? 'Đã lưu Gemini API Key cho phiên trình duyệt này.' : 'Đã chuyển về chế độ tra cứu trên máy.'); }, 'Lưu cấu hình');
  }
  function clear() { hist = []; saveHist(); paint(); }
  function copy(btn) { var m = btn.closest('.v1427-m'); var t = m ? m.innerText.replace(/⧉ Sao chép[\s\S]*$/, '').trim() : ''; try { navigator.clipboard.writeText(t); btn.textContent = '✓ Đã chép'; } catch (e) {} }
  window.v1427Assistant = { ask: ask, answer: answer, toggle: toggle, mic: mic, config: config, clear: clear, copy: copy };

  var priorRender = window.render;
  window.render = function () {
    var r; try { r = priorRender.apply(this, arguments); } finally { try { ensureUi(); } catch (e) { console.error('[V1427 assistant]', e); } }
    return r;
  };
  try { render = window.render; } catch (e) {}
  try { ensureUi(); } catch (e) {}
})();
