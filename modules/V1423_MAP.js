/* V1423 – Bản đồ số thanh niên Ba Lăng (làm lại).
   Học cách tổ chức của "Hệ thống điều hành Tuổi trẻ Phú Mỹ": tìm kiếm + lọc theo loại, danh sách bên cạnh bản đồ, đổi lớp nền,
   chấm tọa độ trực tiếp trên bản đồ, tách tọa độ từ link Google Maps, ghim màu theo loại, chỉ đường.
   Khác biệt có chủ ý: không nạp dữ liệu/địa chỉ mẫu của đơn vị khác; nền bản đồ dùng OpenStreetMap / ảnh vệ tinh Esri / Google Maps nhúng
   (không gọi trực tiếp máy chủ ô nền Google vì trái điều khoản sử dụng); dữ liệu cũ (db.mapPoints) vẫn dùng được. */
(function () {
  'use strict';
  if (window.v1423Map) return;
  var CENTER = [16.46667, 107.71667];   /* tọa độ tham chiếu khu vực, KHÔNG phải ghim địa điểm */
  var CATS = { 'Công trình thanh niên': '#dc2626', 'Điểm hoạt động': '#059669', 'Nhà văn hóa': '#d97706', 'Địa chỉ đỏ': '#9f1239', 'Địa điểm cộng đồng': '#0284c7', 'Địa điểm sinh hoạt': '#7c3aed', 'Khác': '#64748b' };
  var PROGRESS = ['Đang triển khai', 'Đã hoàn thành', 'Hoạt động thường xuyên'];
  var VIS = ['Bản nháp', 'Đã công khai', 'Đã xác minh'];
  var PUBLIC = ['Đã công khai', 'Đã xác minh'];
  var S = { q: '', cat: 'all', vis: 'all', mode: 'street', sel: null, pick: false, gc: null, gz: 16 };
  var map = null, layers = {}, group = null, markers = {}, icons = {};

  function A() { if (!Array.isArray(db.mapPoints)) db.mapPoints = []; return db.mapPoints; }
  function E(s) { s = s == null ? '' : String(s); return typeof esc === 'function' ? esc(s) : s.replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function T(v) { return v == null ? '' : String(v).trim(); }
  function norm(s) { return T(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); }
  function canBch() { return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH'].indexOf(String(currentRole)) >= 0; }
  function isSec() { return String(currentRole) === 'Bí thư'; }
  function notify(s) { if (typeof toast === 'function') toast(s); else alert(s); }
  function color(p) { return CATS[p.category] || CATS['Khác']; }
  function ok(p) { return isFinite(Number(p.lat)) && isFinite(Number(p.lng)) && T(p.lat) !== '' && T(p.lng) !== ''; }
  function dir(p) { return 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.lat + ',' + p.lng); }
  function view(p) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(p.lat + ',' + p.lng); }
  function dmy(v) { v = T(v); var m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? ('0' + m[3]).slice(-2) + '-' + ('0' + m[2]).slice(-2) + '-' + m[1] : v; }

  function pool() { return A().filter(function (p) { return canBch() || PUBLIC.indexOf(p.status) >= 0; }); }
  function filtered() {
    var q = norm(S.q);
    return pool().filter(function (p) {
      return (S.cat === 'all' || p.category === S.cat) && (S.vis === 'all' || p.status === S.vis) &&
        (!q || norm([p.title, p.category, p.address, p.description, p.unit, p.progress, p.scale].join(' ')).indexOf(q) >= 0);
    });
  }
  function canEditPoint(p) { return canBch() && (isSec() || PUBLIC.indexOf(String(p && p.status || '')) < 0); }

  /* ---------- trang ---------- */
  function pills() {
    return ['all'].concat(Object.keys(CATS)).map(function (c) {
      return '<button type="button" class="v1423-pill' + (S.cat === c ? ' active' : '') + '" onclick="v1423Map.cat(this.getAttribute(\'data-c\'))" data-c="' + E(c) + '">' + (c === 'all' ? 'Tất cả' : E(c)) + '</button>';
    }).join('');
  }
  function page() {
    var add = canBch() ? '<button class="btn" type="button" onclick="v1423Map.pick()">◎ Chấm tọa độ trên bản đồ</button><button class="btn primary" type="button" onclick="v1423Map.edit()">＋ Thêm địa điểm</button>' : '';
    var visSel = canBch() ? '<select id="v1423VisFilter" onchange="v1423Map.visFilter(this.value)" aria-label="Lọc trạng thái hiển thị"><option value="all">Mọi trạng thái hiển thị</option>' + VIS.map(function (v) { return '<option' + (S.vis === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') + '</select>' : '';
    var modeBtn = function (m, l) { return '<button type="button" class="v1423-pill' + (S.mode === m ? ' active' : '') + '" data-m="' + m + '" onclick="v1423Map.mode(\'' + m + '\')">' + l + '</button>'; };
    return head('Bản đồ số thanh niên Ba Lăng', 'Các địa điểm hoạt động, công trình thanh niên và điểm sinh hoạt đã được Chi đoàn cho phép công khai.', add) +
      '<div class="notice">Chỉ đưa địa điểm công cộng hoặc địa điểm đã được phép công khai lên bản đồ. Không đăng địa chỉ nhà riêng, số điện thoại cá nhân hoặc vị trí nhạy cảm.</div>' +
      '<div class="v1423-map-toolbar"><input id="v1423MapSearch" type="search" placeholder="Tìm công trình, địa điểm sinh hoạt, địa chỉ…" value="' + E(S.q) + '" oninput="v1423Map.search(this.value)"><div class="v1423-pills" id="v1423Pills">' + pills() + '</div>' + visSel + '</div>' +
      '<div class="v1423-map-layout"><div class="v1423-map-box"><div class="v1423-mode-bar"><div class="v1423-pills" id="v1423Modes">' + modeBtn('street', 'Đường phố') + modeBtn('sat', 'Ảnh vệ tinh') + modeBtn('gmap', 'Google Maps nhúng') + modeBtn('gsat', 'Google vệ tinh') + '</div><a id="v1423OpenG" class="btn" target="_blank" rel="noopener noreferrer" href="https://www.google.com/maps/search/?api=1&query=' + CENTER.join(',') + '">Mở Google Maps ↗</a></div>' +
      '<div class="v1423-pick-banner" id="v1423Pick" hidden><span>Chế độ chấm tọa độ: bấm vào vị trí trên bản đồ để mở biểu mẫu thêm địa điểm. Dùng được ở cả 4 chế độ (với bản đồ Google: dùng nút ◀ ▲ ▼ ▶ ＋ － để dời/phóng, rồi bấm vào điểm cần chấm).</span><button type="button" class="btn" onclick="v1423Map.cancelPick()">Hủy</button></div>' +
      '<div id="v1423MapCanvas" class="v1423-map"></div><iframe id="v1423Gframe" class="v1423-gframe" title="Google Maps" loading="lazy" referrerpolicy="no-referrer-when-downgrade" hidden></iframe></div>' +
      '<aside class="v1423-map-list"><div class="v1423-list-head"><b>Danh sách địa điểm (<span id="v1423Count">0</span>)</b></div><div id="v1423List"></div></aside></div>';
  }

  /* ---------- bản đồ ---------- */
  function icon(c, sel) {
    var key = c + (sel ? '*' : '');
    if (icons[key]) return icons[key];
    return icons[key] = L.divIcon({ className: 'v1423-pin' + (sel ? ' sel' : ''), iconSize: [30, 40], iconAnchor: [15, 40], popupAnchor: [0, -36],
      html: '<svg width="30" height="40" viewBox="0 0 28 38" xmlns="http://www.w3.org/2000/svg"><path d="M14 0C6.3 0 0 6.2 0 13.9 0 24.4 14 38 14 38s14-13.6 14-24.1C28 6.2 21.7 0 14 0z" fill="' + c + '"/><circle cx="14" cy="14" r="5.5" fill="#fff"/></svg>' });
  }
  function popup(p) {
    return '<div class="v1423-popup"><b>' + E(p.title) + '</b><span class="v1423-badge" style="background:' + color(p) + '1f;color:' + color(p) + '">' + E(p.category || 'Khác') + '</span><div>' + E(p.address || '') + '</div>' +
      (p.progress ? '<div class="muted small">' + E(p.progress) + '</div>' : '') + '<a target="_blank" rel="noopener noreferrer" href="' + dir(p) + '">Chỉ đường Google Maps ↗</a></div>';
  }
  function destroy() { if (map) { try { map.remove(); } catch (e) {} } map = null; group = null; markers = {}; layers = {}; }
  function render() {
    var el = document.getElementById('v1423MapCanvas'); if (!el) return;
    destroy();
    if (!window.L) { el.innerHTML = '<div class="v1423-empty">Không tải được thư viện bản đồ Leaflet. Danh sách địa điểm bên cạnh vẫn dùng được.</div>'; refresh(false); return; }
    map = L.map(el, { scrollWheelZoom: false, attributionControl: false }).setView(CENTER, 15);
    layers.street = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 });
    layers.sat = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 17, maxNativeZoom: 16, className: 'v1427-sat' });
    group = L.layerGroup().addTo(map);
    map.on('click', function (e) {
      if (!S.pick) return;
      S.pick = false; var b = document.getElementById('v1423Pick'); if (b) b.hidden = true; overlay();
      edit(null, e.latlng);
    });
    mode(S.mode, true);
    refresh(true);
    setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 150);
  }
  function refresh(fit) {
    var list = filtered(), box = document.getElementById('v1423List'), cnt = document.getElementById('v1423Count');
    if (cnt) cnt.textContent = list.length;
    if (box) {
      box.innerHTML = list.length ? list.map(function (p) {
        var c = color(p);
        return '<div class="v1423-card' + (S.sel === p.id ? ' active' : '') + '" onclick="v1423Map.select(\'' + E(p.id) + '\')"><div class="v1423-card-top"><b>' + E(p.title) + '</b><span class="v1423-badge" style="background:' + c + '1f;color:' + c + '">' + E(p.category || 'Khác') + '</span></div>' +
          '<div class="v1423-meta">' + E(p.address || 'Chưa có địa chỉ') + '</div>' +
          '<div class="v1423-meta">' + [p.unit ? 'Đơn vị: ' + E(p.unit) : '', p.progress ? E(p.progress) : ''].filter(Boolean).join(' • ') + (canBch() ? ' ' + (typeof pill === 'function' ? pill(p.status || 'Bản nháp') : E(p.status)) : '') + '</div>' +
          '<div class="v1423-card-actions" onclick="event.stopPropagation()">' + (ok(p) ? '<a class="v1423-sbtn" target="_blank" rel="noopener noreferrer" href="' + dir(p) + '">Chỉ đường ↗</a>' : '') +
          '<button type="button" class="v1423-sbtn" onclick="v1423Map.detail(\'' + E(p.id) + '\')">Chi tiết</button>' +
          (canEditPoint(p) ? '<button type="button" class="v1423-sbtn" onclick="v1423Map.edit(\'' + E(p.id) + '\')">Sửa</button><button type="button" class="v1423-sbtn danger" onclick="v1423Map.remove(\'' + E(p.id) + '\')">Xóa</button>' : '') + '</div></div>';
      }).join('') : '<div class="v1423-empty">' + (pool().length ? 'Không có địa điểm khớp bộ lọc.' : 'Chưa có địa điểm nào. ' + (canBch() ? 'Bấm “Thêm địa điểm” hoặc “Chấm tọa độ trên bản đồ”.' : 'Chi đoàn sẽ cập nhật khi có địa điểm công khai.')) + '</div>';
    }
    if (!map || !group) return;
    group.clearLayers(); markers = {};
    var pts = list.filter(ok);
    pts.forEach(function (p) {
      var mk = L.marker([Number(p.lat), Number(p.lng)], { icon: icon(color(p), S.sel === p.id), title: p.title }).addTo(group).bindPopup(popup(p));
      mk.on('click', function () { S.sel = p.id; markCards(); });
      markers[p.id] = mk;
    });
    if (!pool().length) {
      L.marker(CENTER, { icon: icon('#64748b', false) }).addTo(group).bindPopup('<b>Thôn Ba Lăng</b><br>Điểm tham chiếu khu vực (không phải ghim địa điểm chính xác).');
    }
    if (fit) {
      if (pts.length > 1) { try { map.fitBounds(pts.map(function (p) { return [Number(p.lat), Number(p.lng)]; }), { padding: [36, 36], maxZoom: 17 }); } catch (e) {} }
      else if (pts.length === 1) map.setView([Number(pts[0].lat), Number(pts[0].lng)], 16);
    }
  }
  function markCards() { document.querySelectorAll('#v1423List .v1423-card').forEach(function (c) { var m = /select\('([^']*)'\)/.exec(c.getAttribute('onclick') || ''); c.classList.toggle('active', !!m && m[1] === String(S.sel)); }); }
  function mode(m, silent) {
    S.mode = m;
    document.querySelectorAll('#v1423Modes .v1423-pill').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-m') === m); });
    var cv = document.getElementById('v1423MapCanvas'), fr = document.getElementById('v1423Gframe'); if (!cv || !fr) return;
    var sel = A().find(function (p) { return p.id === S.sel; }), ref = sel && ok(sel) ? [Number(sel.lat), Number(sel.lng)] : (filtered().filter(ok)[0] ? [Number(filtered().filter(ok)[0].lat), Number(filtered().filter(ok)[0].lng)] : CENTER);
    var g = document.getElementById('v1423OpenG'); if (g) g.href = 'https://www.google.com/maps/search/?api=1&query=' + ref.join(',');
    if (m === 'gmap' || m === 'gsat') { cv.style.display = 'none'; fr.hidden = false; S.gc = ref.slice(); S.gz = m === 'gsat' ? 18 : 16; frameLoad(); overlay(); return; }
    fr.hidden = true; cv.style.display = ''; overlay();
    if (!map) return;
    ['street', 'sat'].forEach(function (k) { if (map.hasLayer(layers[k])) map.removeLayer(layers[k]); });
    layers[m === 'sat' ? 'sat' : 'street'].addTo(map);
    if (!silent) setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 60);
  }

  /* ---------- V1427: chấm tọa độ trên bản đồ Google nhúng ----------
     Khung Google (iframe) không cho trang đọc vị trí bấm hay tâm bản đồ. Khi đang chấm, một lớp phủ trong suốt phủ lên khung,
     trang tự điều khiển tâm/độ phóng (nút ◀▲▼▶＋－ nạp lại khung) và đổi vị trí bấm (pixel) ra vĩ/kinh độ bằng phép chiếu Web Mercator. */
  function embedded() { return S.mode === 'gmap' || S.mode === 'gsat'; }
  function proj(ll, z) { var s = 256 * Math.pow(2, z), sn = Math.sin(ll[0] * Math.PI / 180); return [(ll[1] + 180) / 360 * s, (0.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * s]; }
  function unproj(p, z) { var s = 256 * Math.pow(2, z), n = Math.PI - 2 * Math.PI * p[1] / s; return [180 / Math.PI * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))), p[0] / s * 360 - 180]; }
  function frameLoad() {
    var fr = document.getElementById('v1423Gframe'); if (!fr || !S.gc) return;
    fr.src = 'https://maps.google.com/maps?q=' + S.gc[0].toFixed(6) + ',' + S.gc[1].toFixed(6) + '&z=' + S.gz + (S.mode === 'gsat' ? '&t=k' : '') + '&output=embed';
  }
  function shift(dx, dy) {
    var fr = document.getElementById('v1423Gframe'); if (!fr || !S.gc) return;
    var c = proj(S.gc, S.gz); S.gc = unproj([c[0] + dx * fr.offsetWidth, c[1] + dy * fr.offsetHeight], S.gz); frameLoad();
  }
  function zoomBy(d) { S.gz = Math.max(3, Math.min(20, S.gz + d)); frameLoad(); }
  function overlay() {
    var box = document.querySelector('.v1423-map-box'), fr = document.getElementById('v1423Gframe'), ov = document.getElementById('v1427GOverlay');
    if (!box) return;
    if (!(S.pick && embedded() && fr && !fr.hidden)) { if (ov) ov.remove(); return; }
    if (!ov) {
      ov = document.createElement('div'); ov.id = 'v1427GOverlay'; ov.className = 'v1427-goverlay';
      ov.innerHTML = '<div class="v1427-gctl"><button type="button" data-a="l" aria-label="Dời sang trái">◀</button><button type="button" data-a="u" aria-label="Dời lên">▲</button><button type="button" data-a="d" aria-label="Dời xuống">▼</button><button type="button" data-a="r" aria-label="Dời sang phải">▶</button><button type="button" data-a="+" aria-label="Phóng to">＋</button><button type="button" data-a="-" aria-label="Thu nhỏ">－</button></div>';
      box.appendChild(ov);
      ov.addEventListener('click', function (e) {
        var bt = e.target.closest && e.target.closest('button[data-a]');
        if (bt) { var a = bt.getAttribute('data-a'); if (a === 'l') shift(-0.3, 0); else if (a === 'r') shift(0.3, 0); else if (a === 'u') shift(0, -0.3); else if (a === 'd') shift(0, 0.3); else if (a === '+') zoomBy(1); else zoomBy(-1); return; }
        var r = ov.getBoundingClientRect(), c = proj(S.gc, S.gz), ll = unproj([c[0] + (e.clientX - r.left - r.width / 2), c[1] + (e.clientY - r.top - r.height / 2)], S.gz);
        S.pick = false; var b = document.getElementById('v1423Pick'); if (b) b.hidden = true; overlay();
        edit(null, { lat: ll[0], lng: ll[1] });
      });
    }
    ov.style.top = fr.offsetTop + 'px'; ov.style.left = fr.offsetLeft + 'px'; ov.style.width = fr.offsetWidth + 'px'; ov.style.height = fr.offsetHeight + 'px';
  }
  function select(id) {
    var p = A().find(function (x) { return String(x.id) === String(id); }); if (!p) return;
    S.sel = p.id; markCards();
    if (S.mode === 'gmap' || S.mode === 'gsat') return mode(S.mode);
    if (map && ok(p)) { map.flyTo([Number(p.lat), Number(p.lng)], 17, { duration: 0.5 }); Object.keys(markers).forEach(function (k) { markers[k].setIcon(icon(color(A().find(function (x) { return String(x.id) === k; }) || {}), k === String(p.id))); }); if (markers[p.id]) markers[p.id].openPopup(); }
    var g = document.getElementById('v1423OpenG'); if (g && ok(p)) g.href = view(p);
  }

  /* ---------- tách tọa độ từ link Google Maps ---------- */
  function parseLink(raw) {
    var s = T(raw); if (!s) return null;
    try { s = decodeURIComponent(s); } catch (e) {}
    var pats = [/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /[?&](?:q|ll|query|destination)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/, /^(-?\d+\.\d+)\s*[,;\s]\s*(-?\d+\.\d+)$/];
    for (var i = 0; i < pats.length; i++) {
      var m = s.match(pats[i]); if (!m) continue;
      var la = parseFloat(m[1]), ln = parseFloat(m[2]);
      if (la >= -90 && la <= 90 && ln >= -180 && ln <= 180) return { lat: +la.toFixed(6), lng: +ln.toFixed(6) };
    }
    return null;
  }

  /* ---------- biểu mẫu thêm / sửa ---------- */
  function edit(id, ll) {
    if (!canBch()) return notify('Chỉ BCH được quản lý bản đồ.');
    var old = id ? A().find(function (x) { return String(x.id) === String(id); }) : null;
    if (id && !old) return;
    if (old && !canEditPoint(old)) return notify('Chỉ Bí thư được chỉnh sửa địa điểm đã công khai hoặc đã xác minh.');
    var p = old || {}, v = function (k, d) { return p[k] != null && p[k] !== '' ? p[k] : (d || ''); };
    var lat = old ? p.lat : (ll ? ll.lat.toFixed(6) : ''), lng = old ? p.lng : (ll ? ll.lng.toFixed(6) : '');
    var inp = function (label, name, val, type, full, extra) { return '<div class="field' + (full ? ' full' : '') + '"><label>' + label + '</label><input name="' + name + '" type="' + (type || 'text') + '" value="' + E(val) + '" ' + (extra || '') + '></div>'; };
    var sel = function (label, name, list, cur) { return '<div class="field"><label>' + label + '</label><select name="' + name + '">' + list.map(function (o) { return '<option' + (o === cur ? ' selected' : '') + (name === 'status' && o !== 'Bản nháp' && !isSec() ? ' disabled' : '') + '>' + E(o) + '</option>'; }).join('') + '</select></div>'; };
    var cats = Object.keys(CATS); if (p.category && cats.indexOf(p.category) < 0) cats.unshift(p.category);
    var body = inp('Tên địa điểm / công trình *', 'title', v('title'), 'text', true, 'required') +
      sel('Phân loại', 'category', cats, v('category', cats[0])) + sel('Tình trạng triển khai', 'progress', PROGRESS, v('progress', PROGRESS[0])) +
      inp('Đơn vị phụ trách', 'unit', v('unit', 'Chi đoàn Thôn Ba Lăng')) + inp('Ngày thực hiện / khánh thành', 'date', v('date'), 'date') +
      inp('Quy mô / kết quả đạt được', 'scale', v('scale'), 'text', true) + inp('Địa chỉ công khai', 'address', v('address'), 'text', true) +
      '<div class="field full"><label>Dán link Google Maps để tự tách tọa độ (không bắt buộc)</label><div style="display:flex;gap:8px"><input name="glink" type="text" placeholder="https://www.google.com/maps/…@16.46,107.71…" style="flex:1"><button type="button" class="btn" onclick="v1423Map.fillFromLink()">Tách tọa độ</button></div><small class="muted">Link rút gọn (maps.app.goo.gl) cần mở ra rồi sao chép địa chỉ đầy đủ trên thanh địa chỉ.</small></div>' +
      inp('Vĩ độ (latitude) *', 'lat', lat, 'number', false, 'step="0.000001" required') + inp('Kinh độ (longitude) *', 'lng', lng, 'number', false, 'step="0.000001" required') +
      '<div class="field full"><button type="button" class="btn" onclick="v1423Map.useGeo()">◎ Lấy tọa độ vị trí hiện tại</button></div>' +
      '<div class="field full"><label>Mô tả</label><textarea name="description" rows="3">' + E(v('description')) + '</textarea></div>' +
      sel('Trạng thái hiển thị', 'status', isSec() ? VIS : ['Bản nháp'], v('status', 'Bản nháp')) +
      '<div class="field full"><small class="muted">Chỉ Bí thư được chuyển địa điểm sang “Đã công khai / Đã xác minh”. Bản nháp chỉ BCH nhìn thấy.</small></div>';
    modal(old ? 'Cập nhật địa điểm' : 'Thêm địa điểm bản đồ', body, function (f) {
      var rl = T(f.get('lat')), rg = T(f.get('lng')), la = Number(rl), ln = Number(rg);
      if (!T(f.get('title'))) return notify('Nhập tên địa điểm.');
      if (!rl || !rg || !isFinite(la) || !isFinite(ln) || la < -90 || la > 90 || ln < -180 || ln > 180) return notify('Tọa độ không hợp lệ.');
      var st = f.get('status'); if (PUBLIC.indexOf(st) >= 0 && !isSec()) return notify('Chỉ Bí thư được công khai địa điểm.');
      var rec = old || { id: 'MAP-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), createdAt: new Date().toISOString(), createdBy: (typeof activeDemoName !== 'undefined' && activeDemoName) || currentRole };
      Object.assign(rec, { title: T(f.get('title')), category: f.get('category'), progress: f.get('progress'), unit: T(f.get('unit')), date: T(f.get('date')), scale: T(f.get('scale')), address: T(f.get('address')), lat: la, lng: ln, description: T(f.get('description')), status: st, updatedAt: new Date().toISOString(), updatedBy: (typeof activeDemoName !== 'undefined' && activeDemoName) || currentRole });
      if (!old) A().push(rec);
      if (typeof logAction === 'function') logAction(old ? 'Cập nhật địa điểm bản đồ' : 'Thêm địa điểm bản đồ', rec.title);
      if (save() === false) return;
      S.sel = rec.id; closeModal(); render_(); notify('Đã lưu địa điểm.');
    }, 'Lưu địa điểm');
  }
  function render_() { try { window.render(); } catch (e) {} }
  function fillFromLink() {
    var el = document.querySelector('#modalForm [name="glink"]'), r = parseLink(el && el.value);
    if (!r) return notify('Không tách được tọa độ. Hãy dán link Google Maps đầy đủ có dạng …@16.46,107.71… hoặc nhập “vĩ độ, kinh độ”.');
    document.querySelector('#modalForm [name="lat"]').value = r.lat; document.querySelector('#modalForm [name="lng"]').value = r.lng; notify('Đã tách tọa độ: ' + r.lat + ', ' + r.lng);
  }
  function useGeo() {
    if (!navigator.geolocation) return notify('Thiết bị không hỗ trợ định vị.');
    navigator.geolocation.getCurrentPosition(function (p) { var a = document.querySelector('#modalForm [name="lat"]'), b = document.querySelector('#modalForm [name="lng"]'); if (a) a.value = p.coords.latitude.toFixed(6); if (b) b.value = p.coords.longitude.toFixed(6); }, function (e) { notify('Không lấy được tọa độ: ' + e.message); }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }
  function remove(id) {
    var p = A().find(function (x) { return String(x.id) === String(id); }); if (!p) return;
    if (!canEditPoint(p)) return notify('Chỉ Bí thư được xóa địa điểm đã công khai hoặc đã xác minh.');
    if (!confirm('Xóa địa điểm “' + p.title + '”?')) return;
    db.mapPoints = A().filter(function (x) { return String(x.id) !== String(id); });
    if (S.sel === p.id) S.sel = null;
    if (typeof logAction === 'function') logAction('Xóa địa điểm bản đồ', p.title);
    if (save() === false) return; refresh(false); notify('Đã xóa địa điểm.');
  }
  function detail(id) {
    var p = A().find(function (x) { return String(x.id) === String(id); }); if (!p) return;
    var row = function (l, v) { return v ? '<dt>' + l + '</dt><dd>' + v + '</dd>' : ''; };
    modal('Chi tiết địa điểm', '<div class="field full v1423-detail"><dl>' + row('Tên', E(p.title)) + row('Phân loại', E(p.category)) + row('Tình trạng', E(p.progress)) + row('Đơn vị phụ trách', E(p.unit)) + row('Ngày thực hiện', E(dmy(p.date))) + row('Quy mô / kết quả', E(p.scale)) + row('Địa chỉ', E(p.address)) + row('Tọa độ', ok(p) ? E(p.lat + ', ' + p.lng) : '') + row('Mô tả', E(p.description)) + (canBch() ? row('Hiển thị', E(p.status)) : '') + '</dl>' +
      (ok(p) ? '<div class="v1423-card-actions"><a class="v1423-sbtn" target="_blank" rel="noopener noreferrer" href="' + dir(p) + '">Chỉ đường Google Maps ↗</a><a class="v1423-sbtn" target="_blank" rel="noopener noreferrer" href="' + view(p) + '">Mở Google Maps ↗</a></div>' : '') + '</div>', function () { closeModal(); }, 'Đóng');
  }

  window.v1423Map = {
    page: page, render: render, parseLink: parseLink, edit: edit, remove: remove, detail: detail, select: select, mode: mode, fillFromLink: fillFromLink, useGeo: useGeo,
    search: function (q) { S.q = q; refresh(false); },
    cat: function (c) { S.cat = c; var b = document.getElementById('v1423Pills'); if (b) b.innerHTML = pills(); refresh(true); },
    visFilter: function (v) { S.vis = v; refresh(true); },
    pick: function () { S.pick = true; var b = document.getElementById('v1423Pick'); if (b) b.hidden = false; if (embedded()) mode(S.mode); else overlay(); },
    cancelPick: function () { S.pick = false; var b = document.getElementById('v1423Pick'); if (b) b.hidden = true; overlay(); }
  };
  /* tương thích với tên hàm cũ */
  window.v1413AddMapPoint = function () { edit(null); };
  window.v1413EditMapPoint = function (id) { edit(id); };
  window.v1413DeleteMapPoint = function (id) { remove(id); };
  window.v1413UseGeo = useGeo;
})();
