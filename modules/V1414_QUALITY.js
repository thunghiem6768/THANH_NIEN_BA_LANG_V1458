
/* V1415 QUALITY / COMPATIBILITY PATCH
 * Mục tiêu: hợp nhất giao diện hồ sơ, loại bỏ cột/nhãn trùng, chuẩn hóa CSV theo Excel/WPS Việt Nam.
 * Chạy sau toàn bộ module V1413; không thay đổi mô hình lưu trữ hiện hữu.
 */
(function () {
  'use strict';
  if (window.__BALANG_V1414_QUALITY__) return;
  window.__BALANG_V1414_QUALITY__ = true;

  var text = function (v) { return v == null ? '' : String(v); };
  var H = function (v) {
    return text(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  };
  var jsArg = function (v) { return text(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/[\r\n]/g, ''); };
  var list = function (v) { return Array.isArray(v) ? v : []; };
  var val = function (v) { return text(v).trim(); };
  var currentRoleSafe = function () { try { return text(currentRole || window.currentRole); } catch (e) { return text(window.currentRole); } };
  var canDo = function (key) { try { return typeof can === 'function' ? !!can(key) : currentRoleSafe() === 'Bí thư'; } catch (e) { return currentRoleSafe() === 'Bí thư'; } };
  var isDV = function () { return ['Đoàn viên', 'Thanh niên'].indexOf(currentRoleSafe()) >= 0; };
  var fmtDate = function (v) { if (!v) return '—'; try { return typeof fmt === 'function' ? fmt(v) : text(v); } catch (e) { return text(v); } };
  var dbMembers = function () { try { return list(db.members); } catch (e) { return list(window.db && window.db.members); } };
  var memberById = function (id) { return dbMembers().find(function (m) { return text(m.id) === text(id); }) || null; };
  var canonicalEducation = function (m) { return val(m && (m.education || m.school)); };
  var sameText = function (a, b) { return val(a).toLocaleLowerCase('vi') === val(b).toLocaleLowerCase('vi'); };
  var escField = function (name) { return name; };

  /* ---------- CSV: UTF-16LE BOM + sep=; + quote-all + chống CSV formula injection ---------- */
  function csvCell(value) {
    var s = value == null ? '' : (typeof value === 'object' ? JSON.stringify(value) : String(value));
    // Bảo vệ cả công thức có khoảng trắng/tab đứng trước. Chỉ giữ dấu trừ nếu toàn bộ
    // ô là một số âm đơn thuần; chuỗi như -1+2, -CMD hoặc tab + công thức phải được escape.
    var trimmed = s.replace(/^[\u0000-\u0020\u00a0]+/, '');
    var plainNegativeNumber = /^-\d+(?:\.\d+)?$/.test(s);
    if (/^[=+@-]/.test(trimmed) && !plainNegativeNumber) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }
  function utf16leWithBom(value) {
    // WPS/Excel trên Android ở một số thiết lập vùng không tự nhận UTF-8 CSV.
    // UTF-16LE BOM giúp giữ nguyên tiếng Việt khi mở trực tiếp bằng ứng dụng bảng tính.
    var source = String(value == null ? '' : value);
    var bytes = new Uint8Array(2 + source.length * 2);
    bytes[0] = 0xFF; bytes[1] = 0xFE;
    for (var i = 0; i < source.length; i++) {
      var code = source.charCodeAt(i);
      bytes[2 + i * 2] = code & 0xFF;
      bytes[3 + i * 2] = (code >>> 8) & 0xFF;
    }
    return bytes;
  }
  function csvDownloadV1414(filename, rows) {
    var safeRows = Array.isArray(rows) ? rows : [];
    var body = safeRows.map(function (row) {
      return (Array.isArray(row) ? row : [row]).map(csvCell).join(';');
    }).join('\r\n');
    // Dòng sep=; để Excel dùng đúng dấu phân cách theo thiết lập Việt Nam.
    // Tệp CSV dùng UTF-16LE BOM để WPS Android không giải mã tiếng Việt thành mojibake.
    var content = 'sep=;\r\n' + body + '\r\n';
    var blob = new Blob([utf16leWithBom(content)], { type: 'text/csv;charset=utf-16le;' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = String(filename || 'du-lieu.csv').replace(/[\\/:*?"<>|]/g, '_');
    a.style.display = 'none'; document.body.appendChild(a); a.click();
    setTimeout(function () { try { URL.revokeObjectURL(url); } catch (e) {} try { a.remove(); } catch (e) {} }, 8000);
  }
  window.csvDownload = csvDownloadV1414;
  try { csvDownload = csvDownloadV1414; } catch (e) {}

  function exportMemberRows() {
    var fields = [
      ['Mã hồ sơ', 'id'], ['Họ và tên', 'name'], ['Ngày sinh', 'birth'], ['Giới tính', 'gender'],
      ['Đội dân cư', 'group'], ['Địa chỉ', 'address'], ['Loại hồ sơ', 'kind'],
      ['Tình trạng kết nạp Đoàn', 'joined'], ['Tình trạng sinh hoạt', 'status'], ['Ngày vào Đoàn', 'joinDate'],
      ['Nơi kết nạp', 'admissionPlace'], ['Số quyết định kết nạp', 'admissionDecision'],
      ['Số điện thoại', 'phone'], ['Email', 'email'], ['Link Facebook', 'facebook'],
      ['Trình độ / học vấn', 'education'], ['Nghề nghiệp / nơi học tập, làm việc', 'occupation'],
      ['Ghi chú', 'notes'], ['Thông tin bổ sung', 'extra']
    ];
    var rows = [fields.map(function (x) { return x[0]; })];
    dbMembers().forEach(function (m) {
      rows.push(fields.map(function (f) { return f[1] === 'education' ? canonicalEducation(m) : (m[f[1]] == null ? '' : m[f[1]]); }));
    });
    csvDownloadV1414('danh-sach-doan-vien.csv', rows);
  }
  window.exportMembers = exportMemberRows;
  try { exportMembers = exportMemberRows; } catch (e) {}

  // Generic CSV module export also goes through the same serializer.
  function exportTableV1414(key) {
    var rows = list((typeof db !== 'undefined' && db[key]) || (window.db && window.db[key]));
    var skip = { history: 1, attachments: 1, photoData: 1, avatarData: 1, imageData: 1, dataUrl: 1 };
    var fields = [];
    rows.forEach(function (r) { Object.keys(r || {}).forEach(function (k) { if (!skip[k] && fields.indexOf(k) < 0 && k !== '__v') fields.push(k); }); });
    var data = [fields].concat(rows.map(function (r) { return fields.map(function (k) { var x = r && r[k]; return x && typeof x === 'object' ? JSON.stringify(x) : (x == null ? '' : x); }); }));
    csvDownloadV1414(String(key || 'du-lieu') + '.csv', data);
  }
  window.exportTable = exportTableV1414;
  try { exportTable = exportTableV1414; } catch (e) {}
  if (window.v134Export) window.v134Export = exportTableV1414;

  /* ---------- CSS: thẻ thông tin, bảng, form và điều hướng thống nhất ---------- */
  if (!document.getElementById('v1414-quality-style')) {
    var style = document.createElement('style'); style.id = 'v1414-quality-style';
    style.textContent = `
      :root{--v1414-blue:#004aad;--v1414-ink:#172033;--v1414-muted:#667085;--v1414-line:#e7ebf2;--v1414-bg:#f5f7fb;
        --green:#004aad;--green2:#1d63c8;--mint:#e8f1ff;--mint-soft:#f3f7ff;--navy:#102b50;
        --electric-blue:#004aad;--electric-blue-hover:#003d91;--emerald:#004aad;--blue:#004aad;--blue2:#8cb5ef;
        --bg:#f5f7fb;--panel:#fff;--ink:#172033;--text:#172033;--muted:#667085;--line:#e6ebf2;
        --shadow:0 4px 18px rgba(16,24,40,.045);--shadow-hover:0 10px 24px rgba(0,74,173,.10)}
      .sidebar,#sidebar{background:#0a2e61!important;color:#fff!important}
      .sidebar .brand,.sidebar .brand b,.sidebar .brandtext b{color:#fff!important}
      .sidebar .brand small,.sidebar .brandtext small,.sidebar .sidefoot{color:#d7e6ff!important}
      .sidebar .logo{background:#fff!important;color:#004aad!important;border-color:#d9e7fb!important}
      .sidebar .navlabel{color:#a9c9f5!important}
      .sidebar .nav button,.sidebar .nav .nav-item{color:#e8f1ff!important}
      .sidebar .nav button:hover,.sidebar .nav .nav-item:hover{background:rgba(255,255,255,.10)!important;color:#fff!important}
      .sidebar .nav button.active,.sidebar .nav .nav-item.active,#nav button.active,#nav button[aria-current="page"]{background:#004aad!important;color:#fff!important;border-color:#004aad!important;box-shadow:inset 3px 0 0 #9fc3f5,0 4px 12px rgba(0,34,92,.18)!important}
      .sidebar .nav button.active .ico,.sidebar .nav button.active .navtext{color:#fff!important}
      .sidebar .nav-group-toggle{background:rgba(255,255,255,.055)!important;color:#f5f8ff!important;border-color:rgba(255,255,255,.14)!important}
      .eyebrow{color:#004aad!important}
      .btn.primary,.btn.btn-primary{background:#004aad!important;border-color:#004aad!important;color:#fff!important}
      .btn.primary:hover,.btn.btn-primary:hover{background:#003d91!important;border-color:#003d91!important}
      .staticon,.miniavatar,.avatar{background:#e8f1ff!important;color:#004aad!important}
      .stat strong,.pagehead h1,.panelhead h2,.panel h2,.panel h3{color:#172033!important}
      .tablewrap table thead th,table thead th{background:#f1f5fb!important;color:#4e5c73!important}
      @media(max-width:720px){.sidebar{background:#0a2e61!important}}
      body,button,input,select,textarea{font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif!important}
      body{background:#f5f7fb!important;color:var(--v1414-ink)}
      .content{max-width:1680px!important;padding:26px 28px!important}
      .pagehead{align-items:center!important;margin-bottom:19px!important}
      .pagehead h1{font-size:26px!important;letter-spacing:-.55px!important;font-weight:750!important;color:#172033!important}
      .pagehead .sub{font-size:13px!important;line-height:1.55!important;color:#667085!important;max-width:760px}
      .eyebrow{letter-spacing:.075em!important;font-size:10px!important}
      .panel,.card{border:1px solid #e6ebf2!important;border-radius:15px!important;box-shadow:0 4px 18px rgba(16,24,40,.045)!important}
      .panel{padding:18px!important}
      .panelhead h2,.panel h2,.panel h3{font-weight:700!important;letter-spacing:-.15px}
      .btn{border-radius:10px!important;font-weight:650!important;min-height:38px;transition:background .15s ease,border-color .15s ease,transform .15s ease}
      .btn.primary{background:#004aad!important;border-color:#004aad!important;color:#fff!important}
      .btn.primary:hover{background:#003d91!important;border-color:#003d91!important}
      input:not([type=checkbox]):not([type=radio]),select,textarea{border-color:#dce3ed!important;border-radius:10px!important;min-height:39px}
      input:focus,select:focus,textarea:focus{outline:0!important;border-color:#6c9fe9!important;box-shadow:0 0 0 3px rgba(0,74,173,.10)!important}
      .tablewrap table thead th,table thead th{background:#f3f6fb!important;color:#536176!important;border-color:#e6ebf2!important;font-size:11px!important;font-weight:750!important;letter-spacing:.025em}
      .tablewrap td,table td{border-color:#edf0f5!important}
      #nav button.active,#nav button[aria-current="page"]{background:var(--v1414-blue)!important;color:#fff!important;border-color:var(--v1414-blue)!important;box-shadow:0 5px 14px rgba(0,74,173,.16)}
      #nav button.active .ico,#nav button.active .navtext,#nav button[aria-current="page"] .ico,#nav button[aria-current="page"] .navtext{color:#fff!important}
      #content .v1414-page{display:flex;flex-direction:column;gap:16px}
      #content .v1414-summary{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
      #content .v1414-summary-card{background:#fff;border:1px solid var(--v1414-line);border-radius:15px;padding:15px 16px;min-width:0;box-shadow:0 4px 14px rgba(16,24,40,.035)}
      #content .v1414-summary-card span{display:block;font-size:12px;color:var(--v1414-muted);font-weight:600}
      #content .v1414-summary-card strong{display:block;font-size:25px;line-height:1.25;color:var(--v1414-ink);margin-top:7px;font-variant-numeric:tabular-nums}
      #content .v1414-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px;background:#fff;border:1px solid var(--v1414-line);border-radius:15px}
      #content .v1414-toolbar .v1414-search{flex:1 1 260px;min-width:180px}
      #content .v1414-toolbar input,#content .v1414-toolbar select{min-height:40px;border:1px solid #dce2eb;border-radius:10px;padding:8px 11px;background:#fff;color:var(--v1414-ink);max-width:100%;width:100%}
      #content .v1414-table-panel{background:#fff;border:1px solid var(--v1414-line);border-radius:15px;overflow:hidden;box-shadow:0 4px 14px rgba(16,24,40,.035)}
      #content .v1414-table-head{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:16px 18px;border-bottom:1px solid var(--v1414-line)}
      #content .v1414-table-head h2{margin:0;font-size:16px;color:var(--v1414-ink)}
      #content .v1414-table-wrap{width:100%;overflow:auto}
      #content table.v1414-table{width:100%;border-collapse:separate;border-spacing:0;min-width:900px}
      #content .v1414-table th{background:#f7f9fc;color:#596579;font-size:11px;text-transform:uppercase;letter-spacing:.035em;font-weight:700;padding:12px 14px;border-bottom:1px solid var(--v1414-line);white-space:nowrap;text-align:left}
      #content .v1414-table td{padding:12px 14px;border-bottom:1px solid #eef1f5;color:#273246;font-size:13px;vertical-align:middle}
      #content .v1414-table tbody tr:hover{background:#f8fbff}
      #content .v1414-table tbody tr:last-child td{border-bottom:0}
      #content .v1414-person{display:flex;align-items:center;gap:10px;min-width:190px}
      #content .v1414-avatar{width:38px;height:38px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:#eaf2ff;color:#004aad;font-weight:800;flex:0 0 38px;overflow:hidden}
      #content .v1414-avatar img{width:100%;height:100%;object-fit:cover}
      #content .v1414-person b{display:block;color:#192334;font-size:13px}
      #content .v1414-person small{display:block;color:#7b8494;font-size:11px;margin-top:3px}
      #content .v1414-actions{display:flex;gap:6px;flex-wrap:wrap}
      #content .v1414-actions .actionbtn{white-space:nowrap}
      #content .v1414-profile-hero{display:flex;align-items:center;gap:16px;padding:20px;background:linear-gradient(120deg,#f2f7ff,#fff);border:1px solid #dce8fb;border-radius:17px}
      #content .v1414-profile-hero .v1414-avatar{width:66px;height:66px;flex-basis:66px;border-radius:18px;font-size:22px}
      #content .v1414-profile-hero h2{margin:0 0 5px;font-size:21px;color:#172033}
      #content .v1414-profile-hero .muted{margin:0;font-size:12px}
      #content .v1414-info-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
      #content .v1414-info-card{background:#fff;border:1px solid var(--v1414-line);border-radius:15px;padding:16px;min-width:0}
      #content .v1414-info-card h3{margin:0 0 13px;font-size:14px;color:#172033;display:flex;align-items:center;gap:8px}
      #content .v1414-info-items{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:13px 18px}
      #content .v1414-info-item{min-width:0}
      #content .v1414-info-item small{display:block;color:#7a8494;font-size:11px;margin-bottom:4px}
      #content .v1414-info-item b{display:block;color:#273246;font-size:13px;line-height:1.5;overflow-wrap:anywhere;font-weight:600}
      #content .v1414-form-section{grid-column:1/-1;border:1px solid #e7ebf2;border-radius:13px;padding:14px;background:#fff;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 13px}
      #content .v1414-form-section>header{grid-column:1/-1;margin-bottom:1px}
      #content .v1414-form-section>header b{display:block;font-size:13px;color:#172033}
      #content .v1414-form-section>header small{display:block;color:#7b8494;font-size:11px;margin-top:3px}
      #content .v1414-form-section .field{min-width:0}
      #content .v1414-form-section .field.full{grid-column:1/-1}
      #content .v1414-history{background:#fff;border:1px solid var(--v1414-line);border-radius:15px;overflow:hidden}
      #content .v1414-empty{padding:28px;text-align:center;color:#7b8494}
      @media(max-width:900px){#content .v1414-summary{grid-template-columns:repeat(2,minmax(0,1fr))}}
      @media(max-width:720px){#content table.v1414-table.rt-cards{min-width:0!important;width:100%!important;display:block;border:0}#content table.v1414-table.rt-cards thead{display:none!important}#content table.v1414-table.rt-cards tbody{display:block!important}#content table.v1414-table.rt-cards tr{display:block!important;margin:0 0 12px!important;padding:10px 12px!important;border:1px solid #e6ebf2!important;border-radius:13px!important;background:#fff!important;box-shadow:0 2px 8px rgba(16,24,40,.04)}#content table.v1414-table.rt-cards td{display:block!important;width:auto!important;min-width:0!important;border:0!important;padding:6px 0!important;text-align:left!important;white-space:normal!important;overflow-wrap:anywhere}#content table.v1414-table.rt-cards td:before{content:attr(data-label);display:block;font-size:10px;font-weight:750;letter-spacing:.04em;text-transform:uppercase;color:#78849a;margin-bottom:2px}#content table.v1414-table.rt-cards td[data-label="STT"]{display:none!important}#content table.v1414-table.rt-cards .v1414-actions{display:flex;flex-wrap:wrap;gap:7px}}
      @media(max-width:640px){.content{padding:16px 12px 84px!important}.pagehead h1{font-size:22px!important}.pagehead{margin-bottom:14px!important}.panel{padding:14px!important}#content .v1414-info-grid{grid-template-columns:1fr}#content .v1414-info-items{grid-template-columns:1fr 1fr}#content .v1414-form-section{grid-template-columns:1fr}#content .v1414-profile-hero{align-items:flex-start;padding:14px}#content .v1414-profile-hero h2{font-size:18px}#content .v1414-toolbar{padding:11px}#content .v1414-toolbar .v1414-search{flex-basis:100%}#content .v1414-table-head{align-items:flex-start;flex-direction:column}}
      @media(max-width:390px){#content .v1414-info-items{grid-template-columns:1fr}#content .v1414-summary-card{padding:12px}#content .v1414-summary-card strong{font-size:21px}}
    `;
    document.head.appendChild(style);
  }

  /* ---------- Thông tin đoàn viên: một danh sách trường chuẩn, không chèn cột bằng after() ---------- */
  function fieldValue(m, key) {
    if (key === 'education') return canonicalEducation(m);
    if (key === 'notes') {
      var arr = [val(m.notes), val(m.extra), val(m.personalNote)].filter(function (x, i, a) { return x && a.indexOf(x) === i; });
      return arr.join(' · ');
    }
    return val(m[key]);
  }
  function infoItem(label, value, isLink) {
    var v = val(value) || '—';
    var content = isLink && v !== '—' ? '<a href="' + H(v) + '" target="_blank" rel="noopener noreferrer">Mở liên kết</a>' : H(v);
    return '<div class="v1414-info-item"><small>' + H(label) + '</small><b>' + content + '</b></div>';
  }
  function infoCard(title, items) {
    return '<section class="v1414-info-card"><h3>' + H(title) + '</h3><div class="v1414-info-items">' + items.join('') + '</div></section>';
  }
  function avatarHtml(m) {
    var src = val(m.photoUrl || m.avatarUrl || m.avatar || m.photo || '');
    if (src && (/^https:\/\//i.test(src) || /^data:image\/(png|jpeg|jpg|webp);base64,/i.test(src) || /^drive:[\w-]+$/.test(src))) {
      // URL Drive nội bộ dạng drive: không dùng trực tiếp làm src; chờ bộ tải tệp của ứng dụng.
      if (src.indexOf('drive:') === 0) src = '';
    } else src = '';
    return src ? '<div class="v1414-avatar"><img src="' + H(src) + '" alt="Ảnh ' + H(m.name || 'đoàn viên') + '"></div>' : '<div class="v1414-avatar">' + H((val(m.name).split(/\s+/).pop() || '?').slice(0, 1).toUpperCase()) + '</div>';
  }
  function detailSections(m, includePersonalNote) {
    var base = [
      infoCard('Thông tin cơ bản', [infoItem('Ngày sinh', fmtDate(m.birth)), infoItem('Giới tính', m.gender), infoItem('Đội dân cư', m.group), infoItem('Địa chỉ', m.address)]),
      infoCard('Thông tin Đoàn', [infoItem('Loại hồ sơ', m.kind), infoItem('Tình trạng kết nạp Đoàn', m.joined), infoItem('Tình trạng sinh hoạt', m.status), infoItem('Ngày vào Đoàn', fmtDate(m.joinDate)), infoItem('Nơi kết nạp', m.admissionPlace), infoItem('Số quyết định kết nạp', m.admissionDecision)]),
      infoCard('Liên hệ cá nhân', [infoItem('Số điện thoại', m.phone), infoItem('Email', m.email), infoItem('Facebook', m.facebook, true)]),
      infoCard('Học tập và công việc', [infoItem('Trình độ / học vấn', canonicalEducation(m)), infoItem('Nghề nghiệp / nơi học tập, làm việc', m.occupation)]),
      infoCard('Ghi chú hồ sơ', (function () {
        var items = [], used = [];
        if (val(m.notes)) { items.push(infoItem('Ghi chú', m.notes)); used.push(val(m.notes)); }
        if (val(m.extra) && !used.some(function (x) { return sameText(x, m.extra); })) { items.push(infoItem('Thông tin bổ sung', m.extra)); used.push(val(m.extra)); }
        if (!items.length) items.push(infoItem('Ghi chú', '—'));
        return items;
      })())
    ];
    if (includePersonalNote && val(m.personalNote) && !sameText(m.personalNote, m.notes) && !sameText(m.personalNote, m.extra)) base.push(infoCard('Ghi chú cá nhân', [infoItem('Nội dung', m.personalNote)]));
    return '<div class="v1414-info-grid">' + base.join('') + '</div>';
  }
  function profileHero(m) {
    return '<section class="v1414-profile-hero">' + avatarHtml(m) + '<div style="min-width:0;flex:1"><h2>' + H(m.name) + '</h2><p class="muted">Mã hồ sơ: <b>' + H(m.id) + '</b> · ' + H(m.kind || 'Chưa phân loại') + '</p><div style="margin-top:8px">' + (typeof pill === 'function' ? pill(m.status || 'Chưa cập nhật tình trạng') : H(m.status || 'Chưa cập nhật tình trạng')) + '</div></div></section>';
  }
  window.v1414ViewMember = function (id) {
    var m = memberById(id); if (!m) return typeof toast === 'function' ? toast('Không tìm thấy hồ sơ đoàn viên.') : alert('Không tìm thấy hồ sơ đoàn viên.');
    if (!canDo('members_view')) return typeof toast === 'function' ? toast('Bạn chưa được cấp quyền xem hồ sơ.') : null;
    var body = profileHero(m) + detailSections(m, currentRoleSafe() === 'Bí thư');
    if (typeof modal === 'function') modal('Hồ sơ đoàn viên', body, function () { closeModal(); }, 'Đóng');
  };

  function formSection(title, note, contents) {
    return '<section class="v1414-form-section"><header><b>' + H(title) + '</b>' + (note ? '<small>' + H(note) + '</small>' : '') + '</header>' + contents + '</section>';
  }
  function selectV(label, name, options, value) {
    var opts = options.slice(); if (value && opts.indexOf(value) < 0) opts.unshift(value);
    return '<div class="field"><label>' + H(label) + '</label><select name="' + H(name) + '">' + opts.map(function (x) { return '<option value="' + H(x) + '"' + (x === value ? ' selected' : '') + '>' + H(x) + '</option>'; }).join('') + '</select></div>';
  }
  function f(label, name, value, type, required, full, extra) {
    return typeof field === 'function' ? field(label, name, value == null ? '' : value, type || 'text', !!required, !!full, extra || '') : '<div class="field"><label>' + H(label) + '</label><input name="' + H(name) + '" type="' + H(type || 'text') + '" value="' + H(value) + '"></div>';
  }
  window.openMember = function (id) {
    id = text(id || '');
    // Đoàn viên chỉ gửi yêu cầu; không được ghi thẳng vào bản ghi gốc.
    if (isDV()) {
      var own = typeof window.resolveCurrentProfileMember === 'function' ? window.resolveCurrentProfileMember() : null;
      if (!own || (id && id !== text(own.id))) return typeof toast === 'function' ? toast('Bạn chỉ được đề nghị cập nhật hồ sơ của chính mình.') : null;
      if (typeof window.v1413OpenProfileRequest === 'function') return window.v1413OpenProfileRequest();
      return typeof toast === 'function' ? toast('Chức năng gửi yêu cầu cập nhật hồ sơ chưa sẵn sàng. Vui lòng tải lại trang.') : null;
    }
    if (!canDo('members_edit')) return typeof toast === 'function' ? toast('Bạn chưa được cấp quyền chỉnh sửa hồ sơ đoàn viên.') : null;
    var m = id ? memberById(id) : {}, editing = !!m;
    if (id && !m) return typeof toast === 'function' ? toast('Không tìm thấy hồ sơ cần sửa.') : null;
    var kind = val(m.kind) || (val(m.joined).indexOf('Đã kết nạp') === 0 ? 'Đoàn viên' : 'Thanh niên');
    var joined = val(m.joined) || (kind === 'Đoàn viên' ? 'Đã kết nạp Đoàn' : 'Chưa kết nạp Đoàn');
    var status = val(m.status) || 'Đang sinh hoạt';
    var body = formSection('Thông tin định danh', 'Mã hồ sơ là mã nhận diện, không thay đổi sau khi tạo.',
      f('Mã hồ sơ', 'id', m.id || ('BL' + String(Date.now()).slice(-6)), 'text', true, false, editing ? 'readonly' : '') +
      f('Họ và tên', 'name', m.name || '', 'text', true) + f('Ngày sinh', 'birth', m.birth || '', 'date') +
      selectV('Giới tính', 'gender', ['Không cung cấp', 'Nam', 'Nữ', 'Khác'], val(m.gender) || 'Không cung cấp') +
      f('Đội dân cư', 'group', m.group || '', 'text') + f('Địa chỉ', 'address', m.address || '', 'text', false, true));
    body += formSection('Thông tin Đoàn', 'Tách riêng tình trạng kết nạp và tình trạng sinh hoạt để tránh nhầm lẫn.',
      selectV('Loại hồ sơ', 'kind', ['Đoàn viên', 'Thanh niên'], kind) +
      selectV('Tình trạng kết nạp Đoàn', 'joined', ['Đã kết nạp Đoàn', 'Chưa kết nạp Đoàn', 'Đang xác minh'], joined) +
      selectV('Tình trạng sinh hoạt', 'status', ['Đang sinh hoạt', 'Học tập/làm việc xa', 'Chuyển sinh hoạt', 'Trưởng thành Đoàn', 'Không còn sinh hoạt', 'Chờ bổ sung', 'Chờ xác minh'], status) +
      f('Ngày vào Đoàn', 'joinDate', m.joinDate || '', 'date') + f('Nơi kết nạp', 'admissionPlace', m.admissionPlace || '', 'text') +
      f('Số quyết định kết nạp', 'admissionDecision', m.admissionDecision || '', 'text'));
    body += formSection('Thông tin liên hệ cá nhân', 'Thông tin dùng để liên hệ trực tiếp với đoàn viên.',
      f('Số điện thoại', 'phone', m.phone || '', 'tel') + f('Email', 'email', m.email || '', 'email') +
      f('Link Facebook', 'facebook', m.facebook || '', 'url', false, true));
    body += formSection('Học tập và công việc', '',
      f('Trình độ / học vấn', 'education', canonicalEducation(m), 'text') +
      f('Nghề nghiệp / nơi học tập, làm việc', 'occupation', m.occupation || '', 'text', false, true));
    body += formSection('Ghi chú', 'Chỉ nhập nội dung cần thiết cho việc quản lý hồ sơ.',
      f('Ghi chú', 'notes', m.notes || '', 'textarea', false, true) + f('Thông tin bổ sung', 'extra', m.extra || '', 'textarea', false, true));
    var heading = editing ? 'Cập nhật hồ sơ đoàn viên' : 'Thêm hồ sơ đoàn viên / thanh niên';
    modal(heading, body, function (formData) {
      var get = function (k) { return val(formData.get(k)); };
      var newId = get('id'), name = get('name');
      if (!newId || !name) return typeof toast === 'function' ? toast('Mã hồ sơ và họ tên là bắt buộc.') : null;
      if (!editing && dbMembers().some(function (x) { return text(x.id).toLowerCase() === newId.toLowerCase(); })) return typeof toast === 'function' ? toast('Mã hồ sơ đã tồn tại. Hãy kiểm tra danh sách trước khi thêm.') : null;
      var o = {
        id: editing ? m.id : newId, name: name, birth: get('birth'), gender: get('gender'), group: get('group'), address: get('address'),
        kind: get('kind'), joined: get('joined'), status: get('status'), joinDate: get('joinDate'), admissionPlace: get('admissionPlace'),
        admissionDecision: get('admissionDecision'), phone: get('phone'), email: get('email'), facebook: get('facebook'),
        education: get('education'), occupation: get('occupation'),
        notes: get('notes'), extra: get('extra'), updatedAt: new Date().toISOString()
      };
      if (editing) Object.assign(m, o); else { o.createdAt = new Date().toISOString(); db.members.push(o); }
      if (typeof db.memberHistory === 'undefined') db.memberHistory = [];
      db.memberHistory.push({ id: 'MH' + Date.now(), memberId: o.id, action: editing ? 'Cập nhật hồ sơ' : 'Tạo hồ sơ', detail: editing ? 'Cập nhật nhóm thông tin hồ sơ.' : 'Tạo hồ sơ mới.', at: new Date().toISOString(), by: text(window.activeDemoName || currentRoleSafe()) });
      if (typeof logAction === 'function') logAction(editing ? 'Cập nhật hồ sơ đoàn viên' : 'Thêm hồ sơ đoàn viên', o.name + ' · ' + o.id);
      if (typeof save === 'function' && !save()) return;
      if (typeof closeModal === 'function') closeModal();
      if (typeof render === 'function') render();
      if (typeof toast === 'function') toast(editing ? 'Đã cập nhật hồ sơ.' : 'Đã thêm hồ sơ.');
    }, 'Lưu hồ sơ');
  };
  try { openMember = window.openMember; } catch (e) {}

  window.v1414FilterMembers = function () {
    var q = val(document.getElementById('v1414MemberSearch') && document.getElementById('v1414MemberSearch').value).toLocaleLowerCase('vi');
    var status = val(document.getElementById('v1414StatusFilter') && document.getElementById('v1414StatusFilter').value);
    var group = val(document.getElementById('v1414GroupFilter') && document.getElementById('v1414GroupFilter').value);
    var kind = val(document.getElementById('v1414KindFilter') && document.getElementById('v1414KindFilter').value);
    document.querySelectorAll('#v1414MemberRows tr[data-search]').forEach(function (tr) {
      var ok = tr.getAttribute('data-search').indexOf(q) >= 0 && (!status || tr.getAttribute('data-status') === status) && (!group || tr.getAttribute('data-group') === group) && (!kind || tr.getAttribute('data-kind') === kind);
      tr.style.display = ok ? '' : 'none';
    });
  };
  window.filterMembers = window.v1414FilterMembers;
  try { filterMembers = window.v1414FilterMembers; } catch (e) {}

  function memberTableRow(m, index) {
    var image = avatarHtml(m), name = val(m.name) || '(Chưa có họ tên)', id = text(m.id);
    var search = [m.id, m.name, m.group, m.phone, m.email, m.address, m.status, m.joined].join(' ').toLocaleLowerCase('vi');
    var actions = '<button type="button" class="actionbtn" onclick="v1414ViewMember(\'' + jsArg(id) + '\')">Xem</button>';
    if (canDo('members_edit')) actions += '<button type="button" class="actionbtn" onclick="openMember(\'' + jsArg(id) + '\')">Sửa</button>';
    if (currentRoleSafe() === 'Bí thư' && typeof window.deleteRecord === 'function') actions += '<button type="button" class="actionbtn danger" onclick="deleteRecord(\'members\',\'' + jsArg(id) + '\',\'hồ sơ đoàn viên\')">Xóa</button>';
    return '<tr data-search="' + H(search) + '" data-status="' + H(m.status || '') + '" data-group="' + H(m.group || '') + '" data-kind="' + H(m.kind || '') + '">' +
      '<td data-label="STT">' + (index + 1) + '</td><td data-label="Đoàn viên / thanh niên"><div class="v1414-person">' + image + '<div><b>' + H(name) + '</b><small>' + H(id) + '</small></div></div></td>' +
      '<td data-label="Đội dân cư">' + H(m.group || '—') + '</td><td data-label="Loại hồ sơ">' + H(m.kind || '—') + '</td>' +
      '<td data-label="Tình trạng sinh hoạt">' + (typeof pill === 'function' ? pill(m.status || 'Chưa cập nhật') : H(m.status || 'Chưa cập nhật')) + '</td>' +
      '<td data-label="Kết nạp Đoàn">' + (typeof pill === 'function' ? pill(m.joined || 'Chưa cập nhật') : H(m.joined || 'Chưa cập nhật')) + '</td>' +
      '<td data-label="Liên hệ">' + (m.phone ? '<a href="tel:' + H(m.phone) + '">' + H(m.phone) + '</a>' : '—') + '</td>' +
      '<td data-label="Thao tác"><div class="v1414-actions">' + actions + '</div></td></tr>';
  }
  function membersPageV1414() {
    if (!canDo('members_view')) return (typeof head === 'function' ? head('Đoàn viên','Bạn chỉ được xem hồ sơ và dữ liệu được phân quyền.','') : '') + '<div class="notice">Bạn chưa được cấp quyền xem danh sách đoàn viên. Hồ sơ cá nhân nằm tại mục Hồ sơ.</div>';
    var all = dbMembers();
    var groups = Array.from(new Set(all.map(function (m) { return val(m.group); }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'vi'); });
    var statuses = Array.from(new Set(all.map(function (m) { return val(m.status); }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'vi'); });
    var kinds = Array.from(new Set(all.map(function (m) { return val(m.kind); }).filter(Boolean))).sort(function (a, b) { return a.localeCompare(b, 'vi'); });
    var countDV = all.filter(function (m) { return m.kind === 'Đoàn viên'; }).length;
    var countTN = all.filter(function (m) { return m.kind === 'Thanh niên'; }).length;
    var waiting = all.filter(function (m) { return /chờ|xác minh|bổ sung/i.test(text(m.status || '') + ' ' + text(m.joined || '')); }).length;
    var action = canDo('members_edit') ? '<button class="btn primary" type="button" onclick="openMember()">＋ Thêm hồ sơ</button>' : '';
    if (canDo('members_edit') && typeof window.v1413OpenExcelImport === 'function') action += '<button class="btn" type="button" onclick="v1413OpenExcelImport()">↑ Nhập Excel</button>';
    action += '<button class="btn" type="button" onclick="exportMembers()">↓ Xuất CSV</button>';
    var heading = typeof head === 'function' ? head('Quản lý đoàn viên','Danh sách hồ sơ tập trung. Mở từng hồ sơ để xem thông tin đầy đủ và lịch sử cập nhật.', action) : '<h1>Quản lý đoàn viên</h1>';
    return heading + '<div class="v1414-page"><div class="v1414-summary">' +
      '<div class="v1414-summary-card"><span>Tổng hồ sơ</span><strong>' + all.length + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Đoàn viên</span><strong>' + countDV + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Thanh niên</span><strong>' + countTN + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Cần rà soát</span><strong>' + waiting + '</strong></div></div>' +
      '<div class="v1414-toolbar"><div class="v1414-search"><input id="v1414MemberSearch" type="search" placeholder="Tìm họ tên, mã hồ sơ, số điện thoại, đội dân cư…" oninput="v1414FilterMembers()"></div>' +
      '<select id="v1414StatusFilter" aria-label="Lọc tình trạng sinh hoạt" onchange="v1414FilterMembers()"><option value="">Tất cả tình trạng sinh hoạt</option>' + statuses.map(function (s) { return '<option value="' + H(s) + '">' + H(s) + '</option>'; }).join('') + '</select>' +
      '<select id="v1414GroupFilter" aria-label="Lọc đội dân cư" onchange="v1414FilterMembers()"><option value="">Tất cả đội dân cư</option>' + groups.map(function (g) { return '<option value="' + H(g) + '">' + H(g) + '</option>'; }).join('') + '</select>' +
      '<select id="v1414KindFilter" aria-label="Lọc loại hồ sơ" onchange="v1414FilterMembers()"><option value="">Tất cả loại hồ sơ</option>' + kinds.map(function (k) { return '<option value="' + H(k) + '">' + H(k) + '</option>'; }).join('') + '</select></div>' +
      '<section class="v1414-table-panel"><div class="v1414-table-head"><h2>Danh sách hồ sơ</h2><span class="muted small">' + all.length + ' hồ sơ · Sắp xếp theo tên</span></div><div class="v1414-table-wrap"><table class="v1414-table rt-cards"><thead><tr><th>STT</th><th>Đoàn viên / thanh niên</th><th>Đội dân cư</th><th>Loại hồ sơ</th><th>Tình trạng sinh hoạt</th><th>Kết nạp Đoàn</th><th>Liên hệ</th><th>Thao tác</th></tr></thead><tbody id="v1414MemberRows">' +
      (all.slice().sort(function (a, b) { return val(a.name).localeCompare(val(b.name), 'vi'); }).map(memberTableRow).join('') || '<tr><td colspan="8" class="v1414-empty">Chưa có hồ sơ đoàn viên. Hãy thêm hồ sơ hoặc nhập danh sách từ Excel.</td></tr>') +
      '</tbody></table></div></section></div>';
  }
  window.membersPage = membersPageV1414;
  try { membersPage = membersPageV1414; } catch (e) {}

  /* ---------- Trang hồ sơ: một bản duy nhất, lịch sử theo từng buổi điểm danh ---------- */
  function sessionFor(record) {
    var sessions = list((typeof db !== 'undefined' && db.sessions) || []);
    var found = sessions.find(function (s) { return text(s.id) === text(record.sessionId); });
    return found || null;
  }
  function statusPill(s) { return typeof pill === 'function' ? pill(s || '—') : H(s || '—'); }
  function memberProfilePageV1414() {
    var role = currentRoleSafe(), personal = role === 'Đoàn viên' || role === 'Thanh niên';
    var all = dbMembers(), me = personal && typeof window.resolveCurrentProfileMember === 'function' ? window.resolveCurrentProfileMember() : null;
    if (personal && !me) return (typeof head === 'function' ? head('Hồ sơ cá nhân','Tài khoản chưa được liên kết với mã hồ sơ đoàn viên.','') : '') + '<div class="notice">Vui lòng liên hệ Bí thư để liên kết tài khoản với đúng hồ sơ. Hệ thống không cho phép tự chọn hồ sơ của người khác.</div>';
    if (!personal && !canDo('members_view')) return (typeof head === 'function' ? head('Hồ sơ','Bạn chưa được cấp quyền xem hồ sơ này.','') : '') + '<div class="notice">Bạn chưa được cấp quyền xem hồ sơ đoàn viên.</div>';
    var pool = personal ? [me] : all;
    var chosen = personal ? me : (pool.find(function (m) { return text(m.id) === text(window.profileMemberId || ''); }) || pool[0]);
    if (!chosen) return (typeof head === 'function' ? head('Hồ sơ','Chưa có dữ liệu đoàn viên.','') : '') + '<div class="v1414-empty">Chưa có hồ sơ để hiển thị.</div>';
    var action = personal && typeof window.v1413OpenProfileRequest === 'function' ? '<button class="btn primary" type="button" onclick="v1413OpenProfileRequest()">✎ Đề nghị cập nhật hồ sơ</button>' : (canDo('members_edit') ? '<button class="btn primary" type="button" onclick="openMember(\'' + jsArg(chosen.id) + '\')">✎ Chỉnh sửa hồ sơ</button>' : '');
    var header = typeof head === 'function' ? head(personal ? 'Hồ sơ cá nhân' : 'Hồ sơ đoàn viên','Thông tin được lấy từ một hồ sơ gốc; lịch sử điểm danh hiển thị riêng theo từng buổi.', action) : '<h1>Hồ sơ</h1>';
    var picker = !personal && pool.length > 1 ? '<div class="v1414-toolbar"><label for="v1414ProfilePick">Chọn đoàn viên</label><select id="v1414ProfilePick" onchange="window.profileMemberId=this.value;render()">' + pool.map(function (m) { return '<option value="' + H(m.id) + '"' + (text(m.id) === text(chosen.id) ? ' selected' : '') + '>' + H(m.name) + ' · ' + H(m.id) + '</option>'; }).join('') + '</select></div>' : '';
    var history = list(db.attendance).filter(function (r) { return text(r.memberId) === text(chosen.id); }).map(function (r) {
      var activity = list(db.activities).find(function (a) { return text(a.id) === text(r.activityId); }) || {};
      var session = sessionFor(r) || {};
      var req = list(db.requests).filter(function (x) { return text(x.memberId) === text(chosen.id) && text(x.activityId) === text(r.activityId) && (!x.sessionId || text(x.sessionId) === text(r.sessionId)); }).sort(function (a, b) { return text(b.createdAt || b.date).localeCompare(text(a.createdAt || a.date)); })[0];
      return { activity: activity, record: r, session: session, request: req, date: session.date || r.date || activity.date || '' };
    });
    var seenActivities = {};
    history.forEach(function (x) { seenActivities[text(x.activity.id)] = true; });
    list(db.activities).forEach(function (a) {
      var response = (a.attendees || {})[chosen.id];
      if (response && !seenActivities[text(a.id)]) history.push({ activity: a, record: null, session: {}, request: null, date: a.date || '' });
    });
    history.sort(function (a, b) { return text(b.date).localeCompare(text(a.date)); });
    var rows = history.map(function (x) {
      var r = x.record || {}, s = x.session || {}, a = x.activity || {};
      var sessionName = s.title || s.name || r.sessionName || (r.sessionId ? 'Buổi ' + text(r.sessionId) : '—');
      var time = s.start || s.time || r.time || a.time || '';
      return '<tr><td data-label="Hoạt động"><b>' + H(a.name || 'Hoạt động') + '</b><div class="muted small">' + H(a.id || '') + '</div></td><td data-label="Buổi">' + H(sessionName) + '</td><td data-label="Ngày giờ">' + H(fmtDate(x.date)) + (time ? '<div class="muted small">' + H(time) + '</div>' : '') + '</td><td data-label="Phản hồi">' + statusPill((a.attendees || {})[chosen.id] || 'Chưa phản hồi') + '</td><td data-label="Điểm danh">' + statusPill(r.status || 'Chưa điểm danh') + '</td><td data-label="Trễ (phút)">' + H(r.lateMinutes == null ? '—' : r.lateMinutes) + '</td><td data-label="Yêu cầu điều chỉnh">' + statusPill(x.request && x.request.status || '—') + '</td><td data-label="Lý do / ghi chú">' + H(r.reason || x.request && x.request.reason || '—') + '</td></tr>';
    }).join('');
    var at = list(db.attendance).filter(function (r) { return text(r.memberId) === text(chosen.id); });
    var totalActs = new Set(history.map(function (x) { return text(x.activity.id); })).size;
    var present = at.filter(function (r) { return /^Có mặt/.test(text(r.status)); }).length;
    var late = at.filter(function (r) { return text(r.status) === 'Có mặt muộn' || Number(r.lateMinutes) > 0; }).length;
    var totalRequests = list(db.requests).filter(function (r) { return text(r.memberId) === text(chosen.id); }).length;
    return header + '<div class="v1414-page">' + picker + profileHero(chosen) + '<div class="v1414-summary">' +
      '<div class="v1414-summary-card"><span>Hoạt động có ghi nhận</span><strong>' + totalActs + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Lượt điểm danh</span><strong>' + at.length + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Có mặt</span><strong>' + present + '</strong></div>' +
      '<div class="v1414-summary-card"><span>Đi trễ</span><strong>' + late + '</strong></div></div>' +
      detailSections(chosen, personal || role === 'Bí thư') +
      '<section class="v1414-history"><div class="v1414-table-head"><h2>Lịch sử tham gia theo từng buổi</h2><span class="muted small">' + totalRequests + ' yêu cầu đã gửi</span></div><div class="v1414-table-wrap"><table class="v1414-table rt-cards" style="min-width:1050px"><thead><tr><th>Hoạt động</th><th>Buổi</th><th>Ngày giờ</th><th>Phản hồi</th><th>Điểm danh</th><th>Trễ (phút)</th><th>Yêu cầu điều chỉnh</th><th>Lý do / ghi chú</th></tr></thead><tbody>' + (rows || '<tr><td colspan="8" class="v1414-empty">Chưa có lịch sử tham gia được ghi nhận.</td></tr>') + '</tbody></table></div></section></div>';
  }
  window.memberProfilePage = memberProfilePageV1414;
  try { memberProfilePage = memberProfilePageV1414; } catch (e) {}

  /* ---------- Kiểm tra nhanh để hỗ trợ rà soát thủ công ---------- */
  window.v1414Diagnostics = function () {
    var rows = dbMembers();
    var duplicateIds = [], seen = {};
    rows.forEach(function (m) { var k = text(m.id).trim().toLowerCase(); if (k && seen[k]) duplicateIds.push(k); else if (k) seen[k] = 1; });
    return { version: 'V1415', memberCount: rows.length, duplicateMemberIds: duplicateIds, csvDelimiter: ';', csvEncoding: 'UTF-16LE', csvBOM: true, csvExcelSeparatorDirective: true, profileFieldsShownOnce: true };
  };

  window.v1415Diagnostics = window.v1414Diagnostics;

  // V1413 render có thể đã chạy trước khi module giao diện cuối cùng được nạp.
  // Vẽ lại sau khi ghi đè hàm trang để lần mở đầu tiên cũng dùng giao diện V1414.
  try { if (typeof window.render === 'function') window.render(); } catch (e) { console.warn('V1414 render refresh', e); }
})();

