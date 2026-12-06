
/* V140.8 – Chế độ Google Apps Script: đăng nhập, đồng bộ Google Sheets qua Apps Script, điểm danh QR theo buổi, QR giấy chứng nhận.
   Chỉ bật khi config.js có BALANG_API_URL. Không lưu dữ liệu vào localStorage ở chế độ này. */
(function () {
'use strict';
var API = window.BALANG_API_URL; if (!window.BALANG_GAS_BRIDGE_URL || window.BALANG_PREVIEW_MODE === true) return;
var TK = 'balang_srv_token', ITER = 600000, MIN = 8;
var q = function (s) { return document.querySelector(s); };
var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
var isCert = function () { return /^#certificate=/.test(location.hash); };
var isBch = function (r) { return ['Bí thư', 'Phó Bí thư', 'Ủy viên BCH'].indexOf(r) >= 0; };
var lastRev = 0, pollTimer = null, pollOff = false, pulling = false, loginBrand = { brandName: 'CHI ĐOÀN THÔN BA LĂNG', logoData: '' };
var COLS = [], DOCS = [], versions = {}, synced = {}, docsSynced = {}, me = null, syncing = false, dirty = false, timer = null, loggedIn = false, needsSetup = false, loginPaused = false, netErr = '', lastWarn = 0;
var hx = function (b) { return Array.from(new Uint8Array(b)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); };
var hash = function (s) { var h = 5381, i; for (i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(16); };
async function api(action, body, auth) {
  var payload = Object.assign({}, body || {});
  if (auth !== false) { var token = sessionStorage.getItem(TK); if (token) payload.token = token; }
  var j = await window.BalangGasApi(action, payload);
  if (!j || j.ok !== true) { var e = new Error(j && j.error || 'Lỗi máy chủ Google Apps Script'); e.code = j && j.code || 'GAS_ERROR'; e.data = j && j.data || null; throw e; }
  var data = j.data || {}; if (data.token) { try { sessionStorage.setItem(TK, data.token); } catch (_) {} }
  return data;
}
window.BalangBackendRequest = api;
async function derive(pw, salt, iterations) {
  var rounds = Math.max(150000, Number(iterations) || ITER);
  var S = window.crypto && window.crypto.subtle;
  if (!S) { if (window.BalangPbkdf2Hex) return window.BalangPbkdf2Hex(String(pw), String(salt), rounds); throw new Error('Trình duyệt không hỗ trợ mã hóa an toàn (cần mở bằng HTTPS).'); }
  var enc = new window.TextEncoder(), k = await S.importKey('raw', enc.encode(String(pw)), 'PBKDF2', false, ['deriveBits']);
  return hx(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(String(salt)), iterations: rounds }, k, 256));
}
var newSalt = function () { if (!window.crypto || !window.crypto.getRandomValues) throw new Error('Thiết bị không có bộ sinh số ngẫu nhiên an toàn.'); return hx(window.crypto.getRandomValues(new Uint8Array(16))); };
/* ---- dữ liệu ---- */
function resetDb() { Object.keys(db).forEach(function (k) { delete db[k]; }); Object.assign(db, JSON.parse(JSON.stringify(initial))); }
function mapOf(arr) { var o = {}; arr.forEach(function (r) { if (r && typeof r === 'object') { if (!r.id) r.id = 'g' + hash(JSON.stringify(r)); o[r.id] = JSON.stringify(r); } }); return o; }
function applySnap(s) {
  resetDb(); COLS = s.cols; DOCS = s.docKeys; versions = {}; synced = {}; docsSynced = {};
  COLS.forEach(function (c) { db[c] = (s.data[c] || []).map(function (r) { (versions[c] = versions[c] || {})[r.id] = r.__v; delete r.__v; return r; }); synced[c] = mapOf(db[c]); });
  db.notificationManagement = Array.isArray(s.managedNotifications) ? s.managedNotifications : [];
  DOCS.forEach(function (k) { if (k in s.docs) db[k] = s.docs[k]; docsSynced[k] = JSON.stringify(db[k] === undefined ? null : db[k]); });
  lastRev = s.rev || 0; me = s.me; currentRole = me.role; sessionStorage.setItem('balang_role', currentRole); sessionStorage.setItem('balang_current_account_id', String(me.id));
  var m = (db.members || []).find(function (x) { return String(x.id) === String(me.memberId); });
  activeDemoName = m ? m.name : ''; sessionStorage.setItem('balang_demo_name', activeDemoName);
}
async function loadSnapshot() { applySnap(await api('snapshot')); }
function diff() {
  var ops = [], docs = {}, sent = {};
  COLS.forEach(function (c) {
    var arr = Array.isArray(db[c]) ? db[c] : [], cur = mapOf(arr), s = synced[c] || {}, v = versions[c] || {};
    if (!canWriteCol(c)) { synced[c] = cur; return; }   /* vai trò này không được ghi: bỏ thay đổi cục bộ, không gửi lên máy chủ */
    Object.keys(cur).forEach(function (id) { if (s[id] !== cur[id]) {
      if (c === 'notifications' && localOnlyNotice(JSON.parse(cur[id]))) return;   /* thông báo do trình duyệt tự sinh: chỉ hiển thị trên máy này */ ops.push({ col: c, id: id, base: v[id] || 0, rec: JSON.parse(cur[id]) }); sent[c + '|' + id] = cur[id]; } });
    Object.keys(s).forEach(function (id) { if (!(id in cur)) ops.push({ col: c, id: id, base: v[id] || 0, rec: null }); });
  });
  DOCS.forEach(function (k) { var j = JSON.stringify(db[k] === undefined ? null : db[k]); if (j !== docsSynced[k]) docs[k] = db[k] === undefined ? null : db[k]; });
  return { ops: ops, docs: docs, sent: sent };
}
async function syncNow() {
  if (!loggedIn) return; if (syncing) { dirty = true; return; }
  var d = diff(); if (!d.ops.length && !Object.keys(d.docs).length) return;
  syncing = true;
  try {
    var r = await api('sync', { ops: d.ops, docs: d.docs }), rerender = false, othersWrote = !!(lastRev && r.revBefore !== undefined && r.revBefore !== lastRev);
    if (r.rev !== undefined) lastRev = r.rev;
    r.applied.forEach(function (a) {
      if (a.deleted) { delete (synced[a.col] || {})[a.id]; delete (versions[a.col] || {})[a.id]; return; }
      var rec = a.rec, v = rec.__v; delete rec.__v; var arr = db[a.col], i = arr.findIndex(function (x) { return x && x.id === a.id; });
      var unchanged = i >= 0 && JSON.stringify(arr[i]) === d.sent[a.col + '|' + a.id];
      if (unchanged) arr[i] = rec; else if (i < 0) arr.push(rec);
      synced[a.col][a.id] = JSON.stringify(rec); (versions[a.col] = versions[a.col] || {})[a.id] = v;
      if (a.col === 'certificates') rerender = true;
    });
    Object.keys(r.docValues || {}).forEach(function (k) { db[k] = r.docValues[k]; docsSynced[k] = JSON.stringify(db[k] === undefined ? null : db[k]); });
    (r.docs || []).forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(r.docValues || {}, k)) docsSynced[k] = JSON.stringify(db[k] === undefined ? null : db[k]); });
    if (r.conflicts.length || r.rejected.length) {
      toast(r.conflicts.length ? 'Dữ liệu vừa được người khác cập nhật; đã tải lại bản mới nhất.' : 'Một số thay đổi không được phép nên đã hoàn tác.');
      await loadSnapshot(); render();
    } else if (othersWrote && !dirty) { await loadSnapshot(); render(); }
    else if (rerender) render();
  } catch (e) {
    if (e.code === 'AUTH') { wipe(); toast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'); await refreshPublicStatus(); render(); }
    else { dirty = true; if (Date.now() - lastWarn > 20000) { lastWarn = Date.now(); toast('⚠ Chưa lưu được lên máy chủ: ' + e.message + '. Sẽ tự thử lại.'); } setTimeout(syncNow, 5000); }
  } finally { syncing = false; if (dirty && loggedIn) { dirty = false; schedule(); } }
}
function schedule() { clearTimeout(timer); timer = setTimeout(syncNow, 500); }
/* ---- V1426: quyền ghi phía trình duyệt (phản chiếu luật của máy chủ; máy chủ vẫn là nơi quyết định) ---- */
var DV_WRITE = ['requests', 'selfEvaluations', 'feedbackItems', 'surveyResponses', 'libraryAttempts', 'notificationReads', 'activities', 'sessions', 'tasks'];
function canWriteCol(c) { if (!me) return false; if (me.role === 'Bí thư') return true; if (isBch(me.role)) return c !== 'accounts'; return DV_WRITE.indexOf(c) >= 0; }
function localOnlyNotice(n) { return !!(n && n.systemGenerated === true); }
/* ---- V1426: tự làm mới khi người khác thay đổi (BCH thấy yêu cầu mới mà không phải đăng nhập lại) ---- */
function uiBusy() {
  var modal = q('#modalRoot .modal, .modal-backdrop, dialog[open]'), a = document.activeElement;
  return !!modal || !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && q('#content') && q('#content').contains(a));
}
async function poll() {
  if (!loggedIn || pollOff || pulling || syncing || dirty || document.hidden) return;
  pulling = true;
  try {
    var r = await api('ping');
    if (lastRev && r.rev !== lastRev) { if (uiBusy() || diff().ops.length) return; await loadSnapshot(); render(); }
    else if (!lastRev) lastRev = r.rev;
  } catch (e) { if (e.code === 'NO_ACTION') pollOff = true; else if (e.code === 'AUTH') { wipe(); toast('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.'); await refreshPublicStatus(); render(); } }
  finally { pulling = false; }
}
function startPoll() { clearInterval(pollTimer); pollTimer = setInterval(poll, window.BALANG_POLL_MS || 15000); }
document.addEventListener('visibilitychange', function () { if (!document.hidden) poll(); });
async function flush() { clearTimeout(timer); var n = 0; while (syncing && n++ < 100) await new Promise(function (r) { setTimeout(r, 50); }); await syncNow(); }
window.save = function () { try { if (window.v1455TestData && typeof window.v1455TestData.markNewRows === 'function') window.v1455TestData.markNewRows(); } catch (_) {} if (loggedIn) schedule(); return true; };
/* ---- cổng đăng nhập ---- */
var IN = 'width:100%;box-sizing:border-box;padding:10px;margin:4px 0 10px;border:1px solid #c9d6ce;border-radius:8px;font-size:15px', LB = 'font-size:13px;font-weight:600';
var BTN = 'width:100%;padding:11px;border:0;border-radius:8px;background:#087f45;color:#fff;font-size:15px;font-weight:700;cursor:pointer', LINK = 'background:none;border:0;color:#087f45;cursor:pointer;font-size:13px;margin-top:10px;padding:0';
function fld(id, label, type, ac) { return '<label style="' + LB + '" for="' + id + '">' + label + '</label><input id="' + id + '" type="' + (type || 'text') + '" autocomplete="' + (ac || 'off') + '" required style="' + IN + '">'; }
function gate(title, sub, inner, onSubmit, btnText) {
  var g = q('#loginGate'); if (!g) { g = document.createElement('div'); g.id = 'loginGate'; document.body.appendChild(g); }
  g.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:#eef5f0;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto');
  var brandSrc = loginBrand.logoData || window.BALANG_DEFAULT_LOGO || 'assets/logo-doan.png';
  var brandTitle = esc(loginBrand.brandName || 'CHI ĐOÀN THÔN BA LĂNG');
  g.innerHTML = '<form id="loginForm" style="background:#fff;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12);padding:24px 22px;max-width:420px;width:100%"><div style="display:flex;align-items:center;gap:13px;margin:0 0 16px"><img src="' + esc(brandSrc) + '" alt="Logo Chi đoàn" style="width:58px;height:58px;flex:0 0 58px;object-fit:contain;border-radius:50%;background:#fff;border:1px solid #e2e8f0;padding:3px"><div style="min-width:0"><h1 style="margin:0 0 3px;font-size:17px;line-height:1.25;color:#004aad;overflow-wrap:anywhere">' + brandTitle + '</h1><small style="color:#64748b">Cổng thông tin &amp; điều hành</small></div></div><p style="margin:0 0 14px;color:#5b6b63;font-size:14px">' + sub + '</p>' + inner +
    '<p style="font-size:11px;color:#8a978f;margin:0 0 6px">Đăng nhập bảo mật · Google Apps Script</p><p id="lgErr" role="alert" style="color:#b42318;min-height:18px;font-size:13px;margin:4px 0 8px"></p>' + (onSubmit ? '<button type="submit" id="lgBtn" style="' + BTN + '">' + btnText + '</button>' : '') + '<div id="lgLinks"></div></form>';
  var f = g.querySelector('form');
  if (onSubmit) f.addEventListener('submit', function (e) {
    e.preventDefault(); var b = f.querySelector('#lgBtn'); if (b) { b.disabled = true; b.textContent = 'Đang xử lý…'; }
    Promise.resolve().then(onSubmit).catch(function (er) { if (f.isConnected) { var m = f.querySelector('#lgErr'); if (m) m.textContent = er.message || String(er); } }).then(function () { if (b && b.isConnected) { b.disabled = false; b.textContent = btnText; } });
  });
  return f;
}
function link(text, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.setAttribute('style', LINK); b.addEventListener('click', fn); q('#lgLinks').appendChild(b); }
var val = function (id) { return q('#' + id).value; };
function checkPw(pw, pw2, name) { if (pw.length < MIN) throw new Error('Mật khẩu cần từ ' + MIN + ' ký tự.'); if (pw !== pw2) throw new Error('Hai mật khẩu chưa trùng khớp.'); if (String(name).trim().toLowerCase() === pw.toLowerCase()) throw new Error('Mật khẩu không được trùng tên đăng nhập.'); }
function screenLogin() {
  gate('', loginPaused ? 'Đăng nhập dành cho tài khoản Bí thư.' : 'Đăng nhập bằng tên tài khoản và mật khẩu được cấp.', fld('lgUser', 'Tên đăng nhập', 'text', 'username') + fld('lgPw', 'Mật khẩu', 'password', 'current-password'), async function () {
    var u = val('lgUser').trim();
    try {
      var saltInfo = await api('getSalt', { username: u }, false);
      var derived = await derive(val('lgPw'), saltInfo.salt, saltInfo.iterations);
      var result = await api('login', { username: u, derived: derived }, false);
      await enter(result);
    } catch (e) {
      if (e.code === 'LOGIN_PAUSED') { loginPaused = true; screenMaintenance(); return; }
      if (e.code === 'LOCKED' || e.code === 'ACCOUNT_BLOCKED') { screenAccessDenied(e.data || {}); return; }
      throw e;
    }
  }, 'Đăng nhập');
  var g = q('#loginGate'); if (g) { g.className = 'v1439-login-screen'; applyLoginBackground(); }
  if (loginPaused) link('← Quay lại thông báo bảo trì', screenMaintenance);
  else link('Quên mật khẩu? Dùng mã khôi phục', screenRecover);
}
function isPhonePosterDisplay() {
  var ua = String((window.navigator && window.navigator.userAgent) || '');
  var narrow = !!(window.matchMedia && window.matchMedia('(max-width: 767px)').matches);
  return narrow || /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);
}
/* V1456: chọn nền đăng nhập theo thiết bị, không thay đổi ảnh nền máy tính hiện có. */
function applyLoginBackground() {
  var g = q('#loginGate.v1439-login-screen');
  if (!g) return;
  var mobile = isPhonePosterDisplay();
  var src = mobile ? 'assets/balang-login-background-mobile.png' : 'assets/balang-login-background.jpg';
  g.style.backgroundImage = 'url(\"' + src + '\")';
  g.dataset.loginBackground = mobile ? 'mobile' : 'desktop';
}
function applyMaintenancePosterSource(poster) {
  if (!poster) return;
  var mobile = isPhonePosterDisplay();
  var mobileSrc = window.BALANG_MAINTENANCE_MOBILE_IMAGE_DATA;
  var desktopSrc = window.BALANG_MAINTENANCE_IMAGE_DATA;
  poster.src = mobile ? (mobileSrc || 'assets/balang-maintenance-mobile.png') : (desktopSrc || 'assets/balang-maintenance.jpg');
  poster.classList.toggle('v1444-poster-mobile', mobile);
  poster.classList.toggle('v1444-poster-desktop', !mobile);
  poster.style.objectFit = 'contain';
  poster.style.objectPosition = 'center center';
}
function applyAccessDeniedPosterSource(poster) {
  if (!poster) return;
  var mobile = isPhonePosterDisplay();
  var mobileSrc = window.BALANG_ACCESS_DENIED_MOBILE_IMAGE_DATA;
  var desktopSrc = window.BALANG_ACCESS_DENIED_DESKTOP_IMAGE_DATA;
  poster.src = mobile ? (mobileSrc || 'assets/balang-access-denied-mobile.png') : (desktopSrc || 'assets/balang-access-denied.jpg');
  poster.classList.toggle('v1444-poster-mobile', mobile);
  poster.classList.toggle('v1444-poster-desktop', !mobile);
  poster.style.objectFit = 'contain';
  poster.style.objectPosition = 'center center';
}
function posterScreen(className, image, alt) {
  var g = q('#loginGate'); if (!g) { g = document.createElement('div'); g.id = 'loginGate'; document.body.appendChild(g); }
  g.className = className; g.setAttribute('style', 'position:fixed;inset:0;z-index:99999;margin:0;padding:0;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#eaf3ff');
  var poster = document.createElement('img');
  poster.className = 'v1439-poster-image';
  if (image === 'balang-maintenance.jpg') applyMaintenancePosterSource(poster);
  else if (image === 'balang-access-denied.jpg') applyAccessDeniedPosterSource(poster);
  else poster.src = 'assets/' + image;
  poster.alt = alt;
  g.replaceChildren(poster);
  return g;
}
window.addEventListener('resize', function () {
  var loginGate = q('#loginGate.v1439-login-screen');
  if (loginGate) applyLoginBackground();
  var maintenanceGate = q('#loginGate.v1439-maintenance-screen');
  if (maintenanceGate) applyMaintenancePosterSource(maintenanceGate.querySelector('.v1439-poster-image'));
  var deniedGate = q('#loginGate.v1439-access-denied-screen');
  if (deniedGate) applyAccessDeniedPosterSource(deniedGate.querySelector('.v1439-poster-image'));
});
function screenMaintenance() {
  var g = posterScreen('v1439-maintenance-screen', 'balang-maintenance.jpg', 'Website đang bảo trì');
  /* Chỉ người chưa có phiên đăng nhập mới nhìn thấy màn hình này. Lối vào Bí thư không cấp quyền; máy chủ vẫn kiểm tra vai trò thật. */
  var b = document.createElement('button'); b.type = 'button'; b.className = 'v1439-secretary-entry'; b.textContent = 'Đăng nhập dành cho Bí thư';
  b.addEventListener('click', function () { screenLogin(); }); g.appendChild(b);
}
var accessDeniedCountdown = null;
function screenAccessDenied(lockInfo) {
  if (accessDeniedCountdown) { clearInterval(accessDeniedCountdown); accessDeniedCountdown = null; }
  var g = posterScreen('v1439-access-denied-screen', 'balang-access-denied.jpg', 'Không được phép truy cập');
  g.style.cssText = 'position:fixed;inset:0;z-index:99999;box-sizing:border-box;margin:0;padding:max(8px,env(safe-area-inset-top)) 12px max(12px,env(safe-area-inset-bottom));overflow-x:hidden;overflow-y:auto;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:8px;background:#eaf3ff';

  var footer = document.createElement('section');
  footer.className = 'v1446-access-denied-footer';
  footer.setAttribute('aria-live', 'polite');
  var message = document.createElement('p');
  message.className = 'v1446-access-denied-message';
  var countdown = document.createElement('p');
  countdown.className = 'v1446-access-denied-countdown';
  var hasTimer = lockInfo && lockInfo.type === 'temporary' && Number(lockInfo.lockUntil) > 0;
  var deadline = hasTimer ? Date.now() + Math.max(0, Number(lockInfo.lockUntil) - Number(lockInfo.serverNow || Date.now())) : 0;

  if (hasTimer) {
    message.textContent = Number(lockInfo.lockStage) === 2
      ? 'Bạn đã nhập sai mật khẩu thêm 3 lần. Hệ thống tạm khóa đăng nhập trong 10 phút.'
      : 'Bạn đã nhập sai mật khẩu 5 lần liên tiếp. Hệ thống tạm khóa đăng nhập trong 5 phút.';
    var updateCountdown = function () {
      var seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (seconds > 0) {
        var mm = String(Math.floor(seconds / 60)).padStart(2, '0');
        var ss = String(seconds % 60).padStart(2, '0');
        countdown.textContent = 'Thời gian còn lại: ' + mm + ':' + ss + '. Bạn có thể đăng nhập lại khi bộ đếm kết thúc.';
      } else {
        countdown.textContent = 'Đã hết thời gian tạm khóa. Bạn có thể quay lại đăng nhập.';
        if (accessDeniedCountdown) { clearInterval(accessDeniedCountdown); accessDeniedCountdown = null; }
      }
    };
    updateCountdown();
    accessDeniedCountdown = setInterval(updateCountdown, 1000);
  } else {
    message.textContent = lockInfo && lockInfo.automatic
      ? 'Tài khoản đã bị tự động khóa do nhập sai mật khẩu nhiều lần. Vui lòng liên hệ Bí thư để được mở khóa.'
      : 'Tài khoản của bạn đã bị khóa bởi Ban quản trị hoặc hiện không có quyền truy cập. Vui lòng liên hệ Bí thư để được hỗ trợ.';
  }

  var home = document.createElement('button');
  home.type = 'button';
  home.className = 'v1446-access-denied-home';
  home.innerHTML = '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7"></path><path d="M5 9.5V21h14V9.5"></path><path d="M9 21v-7h6v7"></path></svg><span>Trở về trang chủ</span>';
  home.addEventListener('click', function () {
    if (accessDeniedCountdown) { clearInterval(accessDeniedCountdown); accessDeniedCountdown = null; }
    screenLogin();
  });
  footer.appendChild(message);
  if (hasTimer) footer.appendChild(countdown);
  footer.appendChild(home);
  g.appendChild(footer);
  return g;
}
async function refreshPublicStatus() {
  try { try { var brand = await api('publicBrand', {}, false); if (brand && typeof brand === 'object') loginBrand = { brandName: String(brand.brandName || 'CHI ĐOÀN THÔN BA LĂNG').slice(0,90), logoData: typeof brand.logoData === 'string' ? brand.logoData : '' }; } catch (_) {}
    var st = await api('status', {}, false); needsSetup = !!st.needsSetup; loginPaused = st.loginPaused === true; netErr = ''; }
  catch (e) { netErr = 'Không kết nối được máy chủ (' + e.message + ').'; }
}
function screenSetup() {
  gate('', 'Thiết lập lần đầu: tạo tài khoản Bí thư. Mã thiết lập chỉ được tạo trong Google Apps Script và sử dụng một lần.', fld('lgKey', 'Mã thiết lập (xem trong nhật ký chạy Apps Script)', 'text') + fld('lgUser', 'Tên đăng nhập', 'text', 'username') + fld('lgPw', 'Mật khẩu (từ ' + MIN + ' ký tự)', 'password', 'new-password') + fld('lgPw2', 'Nhập lại mật khẩu', 'password', 'new-password'), async function () {
    var u = val('lgUser').trim(); checkPw(val('lgPw'), val('lgPw2'), u);
    var salt = newSalt(), derived = await derive(val('lgPw'), salt, ITER);
    var r = await api('setup', { setupKey: val('lgKey'), username: u, salt: salt, derived: derived }, false);
    screenRecoveryCode(r.recoveryCode, function () { return enter(r); }, 'Mã khôi phục tài khoản', '');
  }, 'Tạo tài khoản Bí thư');
}
function screenRecover() {
  gate('', 'Đặt lại mật khẩu bằng mã khôi phục dùng một lần.', fld('lgUser', 'Tên đăng nhập', 'text', 'username') + fld('lgCode', 'Mã khôi phục', 'text') + fld('lgPw', 'Mật khẩu mới (từ ' + MIN + ' ký tự)', 'password', 'new-password') + fld('lgPw2', 'Nhập lại mật khẩu mới', 'password', 'new-password'), async function () {
    var u = val('lgUser').trim(); checkPw(val('lgPw'), val('lgPw2'), u);
    var salt = newSalt(), derived = await derive(val('lgPw'), salt, ITER);
    var r = await api('recover', { username: u, recoveryCode: val('lgCode'), salt: salt, derived: derived }, false);
    screenRecoveryCode(r.recoveryCode, function () { screenLogin(); }, 'Mã khôi phục mới', '');
  }, 'Đặt lại mật khẩu');
  link('← Quay lại đăng nhập', screenLogin);
}
function screenRecoveryCode(code, next, extraTitle, extraCode) {
  gate('', 'Mã khôi phục chỉ hiển thị một lần. Hãy lưu ở nơi an toàn, không gửi trong nhóm chat.', '<div id="lgRec" style="font:700 18px monospace;letter-spacing:1px;background:#f3f7f4;border-radius:8px;padding:12px;text-align:center;word-break:break-all">' + esc(code) + '</div><p class="muted small">Mã chỉ sử dụng một lần. Nếu làm mất, cần Bí thư xác minh danh tính và cấp lại theo quy trình.</p><label style="display:block;margin:12px 0;font-size:13px"><input id="lgSaved" type="checkbox"> Tôi đã lưu mã khôi phục ở nơi an toàn</label>', function () {
    if (!q('#lgSaved').checked) throw new Error('Vui lòng xác nhận đã lưu mã.'); return next();
  }, 'Tôi đã lưu mã');
}
function screenMsg(text, retry) { gate('', esc(text), '', null); if (retry) link('Thử lại', retry); }
function showAuth() { if (q('#loginGate')) return; if (netErr) screenMsg(netErr, boot); else if (needsSetup) screenSetup(); else if (loginPaused) screenMaintenance(); else screenLogin(); }
async function enter(r) {
  if (r && r.token) sessionStorage.setItem(TK, r.token); await loadSnapshot(); loggedIn = true; lastHumanActivity = 0; lastActivitySent = 0; needsSetup = false; startPoll(); unlock(); render();
  if (me && me.role === 'Bí thư' && localStorage.getItem('balang_local_backup') && !(db.members || []).length) setTimeout(function () { window.v1426ImportLocal(); }, 800);   /* máy chủ còn trống mà máy này có dữ liệu cũ: đề nghị nhập */
  if (r.mustChange) window.openMyPassword(true);
}
function lockUI() { var lay = q('.layout'); if (lay) { lay.style.visibility = 'hidden'; lay.setAttribute('inert', ''); } var c = q('#content'); if (c) c.innerHTML = ''; document.body.classList.remove('cert-public'); dropPickers(); showAuth(); }
function unlock() { var g = q('#loginGate'); if (g) g.remove(); var lay = q('.layout'); if (lay) { lay.style.visibility = ''; lay.removeAttribute('inert'); } }
function dropPickers() { var rp = q('#rolePicker'); if (rp && rp.parentElement) rp.parentElement.remove(); }
function wipe() { sessionStorage.removeItem(TK); loggedIn = false; me = null; resetDb(); COLS = []; localStorage.removeItem('balang_db'); sessionStorage.removeItem('balang_current_account_id'); sessionStorage.removeItem('balang_demo_name'); sessionStorage.removeItem('balang_role'); currentRole = 'Đoàn viên'; activeDemoName = ''; }
/* Chỉ thao tác thật của người dùng mới gia hạn phiên; ping nền 15 giây không gia hạn. */
var lastHumanActivity = 0, lastActivitySent = 0;
function markHumanActivity() { if (loggedIn && !document.hidden) lastHumanActivity = Date.now(); }
['pointerdown','keydown','touchstart','wheel','scroll'].forEach(function (name) { document.addEventListener(name, markHumanActivity, { passive: true, capture: true }); });
setInterval(function () { if (!loggedIn || document.hidden || !lastHumanActivity || lastHumanActivity <= lastActivitySent || Date.now() - lastHumanActivity > 20000) return; lastActivitySent = lastHumanActivity; api('activity').catch(function (e) { if (e.code === 'AUTH' || e.code === 'AUTH_IDLE') { wipe(); refreshPublicStatus().then(render); toast('Phiên đăng nhập đã hết hạn do không hoạt động. Vui lòng đăng nhập lại.'); } }); }, 10000);
async function logout() { try { await flush(); await api('logout'); } catch (e) {} wipe(); await refreshPublicStatus(); render(); }
/* ---- mật khẩu ---- */
function pwForm(cur) { var f = function (n, l, ac) { return '<div class="field"><label>' + l + '</label><input name="' + n + '" type="password" autocomplete="' + ac + '" required minlength="' + MIN + '"></div>'; }; return (cur ? f('cur', 'Mật khẩu hiện tại', 'current-password') : '') + f('pw', 'Mật khẩu mới (từ ' + MIN + ' ký tự)', 'new-password') + f('pw2', 'Nhập lại mật khẩu mới', 'new-password'); }
window.openMyPassword = function (force) {
  modal(force ? 'Bạn cần đổi mật khẩu trước khi dùng tiếp' : 'Đổi mật khẩu của tôi', pwForm(true), async function (f) {
    try { checkPw(String(f.get('pw')), String(f.get('pw2')), me.username || me.name);
      var si = await api('getSalt', { username: me.username || me.name }, false), s = newSalt();
      await api('changePassword', { oldDerived: await derive(String(f.get('cur')), si.salt, si.iterations), salt: s, derived: await derive(String(f.get('pw')), s, ITER) }); closeModal(); toast('Đã đổi mật khẩu.');
    } catch (e) { toast('⚠ ' + e.message); }
  });
};
window.openAdminPassword = function (id) {
  if (currentRole !== 'Bí thư') return toast('Chỉ Bí thư được đặt mật khẩu cho tài khoản khác.');
  var a = (db.accounts || []).find(function (x) { return String(x.id) === String(id); }); if (!a) return toast('Không tìm thấy tài khoản.');
  modal('Đặt mật khẩu tạm — ' + a.name, pwForm(false) + '<p class="muted small">Người dùng sẽ phải đổi mật khẩu ở lần đăng nhập đầu tiên.</p>', async function (f) {
    try { checkPw(String(f.get('pw')), String(f.get('pw2')), a.name); await flush(); var s = newSalt();
      var result = await api('adminSetPassword', { accountId: a.id, salt: s, derived: await derive(String(f.get('pw')), s, ITER) });
      closeModal(); await loadSnapshot(); render();
      if (!result || !result.recoveryCode) throw new Error('Máy chủ không trả mã khôi phục một lần; chưa thể bàn giao tài khoản an toàn.');
      screenRecoveryCode(result.recoveryCode, function () { var overlay = q('#loginGate'); if (overlay) overlay.remove(); return true; }, 'Mã khôi phục cho ' + (a.username || a.name), '');
    } catch (e) { toast('⚠ ' + e.message); }
  });
};
/* ---- giấy chứng nhận ---- */
window.v1407CertToken = function (c) { return (c && c.qrToken) || ''; };
window.renderPublicCertificate = function (code) {
  document.querySelectorAll('#nav button').forEach(function (b) { b.style.display = 'none'; });
  var cr = q('#crumb'); if (cr) cr.textContent = 'Xác minh giấy chứng nhận'; var c = q('#content');
  var head = '<div class="publichero"><div><div class="eyebrow">CHI ĐOÀN THÔN BA LĂNG</div><h2>Giấy chứng nhận điện tử</h2><p>Chi đoàn thôn Ba Lăng - Xã Phú Hồ - Thành phố Huế · Thuộc Đoàn Xã Phú Hồ</p></div></div>';
  c.innerHTML = head + '<div class="panel">Đang tải…</div>';
  api('certPublic', { qr: String(code) }, false).then(function (r) {
    c.innerHTML = head + '<div class="panel">' + (r.valid ? '<h2>' + esc(r.title) + '</h2><p>Người được chứng nhận: <b>' + esc(r.memberName) + '</b></p><p>Năm: ' + esc(r.year) + '</p>' +
      (r.image ? '<img src="' + esc(r.image) + '" alt="Giấy chứng nhận" style="max-width:100%;max-height:600px">' : '') + '<p>Mã xác minh: ' + esc(r.code) + '</p><p class="muted small">Giấy chứng nhận hợp lệ, được xác thực bởi máy chủ của Chi đoàn.</p>'
      : (r.reason === 'revoked' ? 'Giấy chứng nhận này đã bị thu hồi.' : 'Không tìm thấy giấy chứng nhận hoặc mã không hợp lệ.')) + '</div>';
  }).catch(function () { c.innerHTML = head + '<div class="panel">Không kết nối được máy chủ. Vui lòng thử lại.</div>'; });
};
/* ---- điểm danh QR theo buổi ---- */
async function doCheckin(token) {
  try {
    var r = await api('checkin', { qr: token });
    var label = r.status || 'Có mặt';
    toast(r.already ? 'Bạn đã được ghi nhận trước đó: ' + label + ' · ' + (r.session || '') : '✓ Điểm danh thành công · ' + label + ' · ' + (r.activity || '') + ' — ' + (r.session || ''));
    if (r.checkedAt) console.info('Ba Lang check-in:', r.checkedAt);
  } catch (e) { toast('⚠ ' + e.message); }
}
async function showQr(sid) {
  await flush();
  var sessionRec = (db.sessions || []).find(function (x) { return String(x.id) === String(sid); });
  var parentRec = sessionRec && (db.activities || []).find(function (x) { return String(x.id) === String(sessionRec.activityId); });
  modal('QR riêng · ' + (sessionRec && sessionRec.title || 'Buổi hoạt động'),
    '<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:12px"><div style="text-align:center"><p><b>' + esc(parentRec && parentRec.name || '') + '</b></p><p class="muted small">' + esc(sessionRec && sessionRec.date || '') + ' · ' + esc(sessionRec && sessionRec.start || '') + '–' + esc(sessionRec && sessionRec.end || '') + '</p><img id="v1408qr" alt="Mã QR riêng của buổi" width="300" height="300"><p id="v1408info" class="muted"></p></div><section class="panel" style="margin:0"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><b>Điểm danh trực tiếp</b><span id="v1437-live-updated" class="muted small">Đang tải…</span></div><div id="v1437-live-count" class="notice" style="margin:8px 0">Đang tải danh sách điểm danh…</div><div id="v1437-live-rows" class="tablewrap"></div></section></div>', function () { closeModal(); });
  var qrTimer, liveTimer, liveBusy = false;
  var stop = function () { clearInterval(qrTimer); clearInterval(liveTimer); };
  var tick = async function () {
    var img = q('#v1408qr'); if (!img) { stop(); return; }
    try { var r = await api('sessionToken', { sessionId: sid }); img.src = window.v1408Qr(location.href.split('#')[0] + '#checkin=' + r.token, 320); var inf=q('#v1408info'); if(inf)inf.textContent = 'QR chỉ điểm danh cho buổi “' + (sessionRec && sessionRec.title || sid) + '”. Mã tự đổi mỗi 2 phút.'; }
    catch (e) { var i = q('#v1408info'); if (i) i.textContent = '⚠ ' + e.message; }
  };
  var refreshLive = async function () {
    if (liveBusy || document.hidden) return;
    if (!q('#v1437-live-rows')) { stop(); return; }
    liveBusy = true;
    try {
      var r = await api('sessionAttendance', { sessionId: sid });
      var count = q('#v1437-live-count'), rows = q('#v1437-live-rows'), updated = q('#v1437-live-updated');
      if (count) count.textContent = 'Đã ghi nhận ' + r.checked + '/' + r.expected + ' người · Có mặt ' + r.present + ' · Muộn ' + r.late;
      if (updated) updated.textContent = 'Cập nhật ' + new Date(r.serverTime).toLocaleTimeString('vi-VN');
      if (rows) rows.innerHTML = r.rows.length ? '<table><thead><tr><th>Đoàn viên</th><th>Trạng thái</th><th>Thời điểm</th></tr></thead><tbody>' + r.rows.map(function (x) { return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.status) + '</td><td>' + esc(x.checkedAt ? new Date(x.checkedAt).toLocaleTimeString('vi-VN') : '—') + '</td></tr>'; }).join('') + '</tbody></table>' : '<p class="muted small">Buổi này chưa có người thuộc diện điểm danh.</p>';
    } catch (e) { var count2=q('#v1437-live-count'); if(count2)count2.textContent='Không tải được trạng thái trực tiếp: '+e.message; }
    finally { liveBusy = false; }
  };
  qrTimer = setInterval(tick, 30000); liveTimer = setInterval(refreshLive, 3000); tick(); refreshLive();
}
async function showSummary(aid) {
  try { await flush(); var s = await api('attendanceSummary', { activityId: aid });
    modal('Tổng hợp điểm danh', '<p>' + s.total + ' buổi · ngưỡng tối thiểu ' + s.min + ' buổi (tính trên số buổi mỗi người thuộc diện tham gia)</p><div class="tablewrap"><table><thead><tr><th>Buổi</th><th>Ngày</th><th>Đã có mặt</th><th>Thuộc diện</th></tr></thead><tbody>' + s.sessions.map(function (x) { return '<tr><td>' + esc(x.title) + '</td><td>' + esc(x.date || '') + '</td><td>' + x.count + '</td><td>' + x.expected + '</td></tr>'; }).join('') + '</tbody></table></div><div class="tablewrap"><table><thead><tr><th>Đoàn viên</th><th>Số buổi</th><th>Tỷ lệ</th><th>Kết quả</th></tr></thead><tbody>' + s.rows.map(function (r) { return '<tr><td>' + esc(r.name) + '</td><td>' + r.attended + '/' + r.expected + '</td><td>' + r.rate + '%</td><td>' + (r.ok ? 'Đạt' : (r.expected ? 'Chưa đạt' : 'Không thuộc diện')) + '</td></tr>'; }).join('') + '</tbody></table></div>', function () { closeModal(); });
  } catch (e) { toast('⚠ ' + e.message); }
}
window.openQrAttendance = window.showActivityQR = function (preId) {
  if (!isBch(currentRole)) return toast('Chỉ BCH quản lý điểm danh QR.');
  var acts = db.activities || []; if (!acts.length) return toast('Chưa có hoạt động nào.');
  modal('Điểm danh bằng mã QR theo buổi', '<div class="field full"><label>Hoạt động</label><select id="qaAct">' + acts.map(function (a) { return '<option value="' + esc(a.id) + '"' + (String(a.id) === String(preId) ? ' selected' : '') + '>' + esc(a.name) + '</option>'; }).join('') + '</select></div><div id="qaBody" class="field full"></div>', function () { closeModal(); });
  var sel = q('#qaAct'), body = q('#qaBody');
  var draw = function () {
    var list = (db.sessions || []).filter(function (s) { return s.activityId === sel.value; });
    body.innerHTML = '<p class="muted small">Mỗi buổi có mã QR riêng, chỉ dùng được trong giờ của buổi đó.</p>' + (list.length ? list.map(function (s) {
      return '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin:6px 0"><b>' + esc(s.title) + '</b> ' + esc(s.date) + ' ' + esc(s.start) + '–' + esc(s.end) + ' <button type="button" class="btn" data-qr="' + esc(s.id) + '">Hiện QR</button><button type="button" class="btn" data-del="' + esc(s.id) + '">Xóa</button></div>'; }).join('') : '<p>Chưa có buổi nào.</p>') +
      '<hr><div style="display:flex;gap:6px;flex-wrap:wrap"><input id="qaT" placeholder="Tên buổi (vd: Buổi 1)" style="flex:1;min-width:120px"><input id="qaD" type="date"><input id="qaS" type="time"><input id="qaE" type="time"><button type="button" class="btn primary" id="qaAdd">Thêm buổi</button></div><p><button type="button" class="btn" id="qaSum">Xem tổng hợp điểm danh</button></p>';
  };
  sel.addEventListener('change', draw);
  body.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.getAttribute) return;
    if (t.getAttribute('data-qr')) return showQr(t.getAttribute('data-qr'));
    if (t.getAttribute('data-del')) { db.sessions = (db.sessions || []).filter(function (s) { return s.id !== t.getAttribute('data-del'); }); save(); return draw(); }
    if (t.id === 'qaSum') return showSummary(sel.value);
    if (t.id === 'qaAdd') {
      var title = val('qaT').trim(), d = val('qaD'), s = val('qaS'), en = val('qaE');
      if (!title || !d || !s || !en) return toast('Nhập đủ tên buổi, ngày, giờ bắt đầu và giờ kết thúc.'); if (en <= s) return toast('Giờ kết thúc phải sau giờ bắt đầu.');
      (db.sessions = db.sessions || []).push({ id: 'S' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), activityId: sel.value, title: title, date: d, start: s, end: en, openBefore: 30, openAfter: 60 }); save(); draw();
    }
  });
  draw();
};
/* Quét QR trong ứng dụng chưa hỗ trợ mã điểm danh của máy chủ: dùng Camera điện thoại. */
window.scanActivityQR = function () { modal('Điểm danh bằng mã QR', '<div class="notice">Mở ứng dụng <b>Camera</b> của điện thoại, quét mã QR đang được chiếu rồi bấm vào liên kết hiện ra. Nếu chưa đăng nhập, hệ thống sẽ yêu cầu đăng nhập rồi tự điểm danh.</div>', function () { closeModal(); }, 'Đóng'); };
/* ---- ảnh trên Drive ---- */
var dcache = {};
function resolveDrive() {
  document.querySelectorAll('img[src^="drive:"],video[src^="drive:"],iframe[src^="drive:"],a[href^="drive:"]').forEach(async function (el) {
    var at = el.tagName === 'A' ? 'href' : 'src', id = el.getAttribute(at);
    try { dcache[id] = dcache[id] || api('fileGet', { id: id }).then(function (r) { return r.data; }); el.setAttribute(at, await dcache[id]); } catch (e) {}
  });
}
window.v1408ResolveDrive = resolveDrive;
/* ---- render có cổng ---- */
function bar() {
  var ta = q('.top-actions'); if (!ta) return;
  if (!q('#qrBtn')) {
    ta.insertAdjacentHTML('beforeend', '<button class="btn" id="qrBtn" type="button">Điểm danh QR</button>');
    q('#qrBtn').addEventListener('click', function () { window.openQrAttendance(); });
  }
  q('#qrBtn').style.display = isBch(currentRole) ? '' : 'none';
}
window.v1409Account = { password: function () { window.openMyPassword(); }, logout: logout }; /* nút hiện ở thanh tab dưới (UI_V1409.js) */
var _render = window.render;
window.render = function () {
  if (isCert()) { unlock(); dropPickers(); document.body.classList.add('cert-public'); return _render.apply(this, arguments); }
  document.body.classList.remove('cert-public');
  if (!loggedIn) { lockUI(); return; }
  unlock();
  var m = location.hash.match(/^#checkin=(A1\.[\w.-]+)$/); if (m) { location.hash = ''; doCheckin(m[1]); }
  var r = _render.apply(this, arguments);
  var lbl = q('#activeUserLabel'); if (lbl && me) lbl.textContent = (window.v1409DispName ? window.v1409DispName(me) : me.name) + ' · ' + me.role;
  dropPickers(); bar(); resolveDrive(); return r;
};
window.addEventListener('hashchange', function () { window.render(); });
window.addEventListener('pagehide', function () { if (loggedIn) syncNow(); });
if (!q('#v1408-style')) { var st = document.createElement('style'); st.id = 'v1408-style'; st.textContent = '.cert-public .sidebar,.cert-public .topbar,.cert-public .footer{display:none!important}.cert-public .layout{display:block}'; document.head.appendChild(st); }
async function boot() {
  netErr = '';
  if (isCert()) {
    /* Trang xác minh công khai cần đợi toàn bộ module (đặc biệt bộ xác minh V1437) và markup được nạp. */
    var renderCertificateRoute = function () { document.body.classList.add('cert-public'); window.render(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderCertificateRoute, { once: true });
    else renderCertificateRoute();
    return;
  }
  if (sessionStorage.getItem(TK)) { try { await loadSnapshot(); loggedIn = true; startPoll(); window.render(); return; } catch (e) { sessionStorage.removeItem(TK); } }
  await refreshPublicStatus();
  var g = q('#loginGate'); if (g) g.remove(); window.render();
}
/* V1426: KHÔNG xóa dữ liệu trên máy khi chuyển sang máy chủ — chép sang bản dự phòng (chỉ một lần), có thể nhập lên máy chủ sau. */
try { var rawLocal = localStorage.getItem('balang_db'); if (rawLocal && !localStorage.getItem('balang_local_backup')) localStorage.setItem('balang_local_backup', rawLocal); } catch (e) {}
resetDb(); localStorage.removeItem('balang_db'); currentRole = 'Đoàn viên'; activeDemoName = '';
async function importLegacyObject(old,sourceLabel) {
  if (!me || me.role !== 'Bí thư') throw new Error('Chỉ Bí thư được nhập dữ liệu cũ lên máy chủ.');
  if (!old || typeof old !== 'object' || !Array.isArray(old.members) || !Array.isArray(old.activities)) throw new Error('Tệp không đúng cấu trúc backup website V1.');
  if (!confirm('Nhập '+sourceLabel+' lên Google Sheets?\n\nĐây là thao tác CỘNG THÊM: chỉ thêm ID chưa có, không ghi đè dữ liệu máy chủ. ID và quan hệ hồ sơ được giữ nguyên. Mật khẩu/Passkey cũ không được nhập; tài khoản cần được cấp mật khẩu mới sau khi đối soát.')) return;
  var rows=[],imported=0,skipped=0,rejected=0;
  COLS.forEach(function(c){if(!Array.isArray(old[c]))return;old[c].forEach(function(rec){if(rec&&typeof rec==='object'&&rec.id)rows.push({col:c,id:String(rec.id),rec:rec});});});
  var docs={};DOCS.forEach(function(k){if(old[k]!==undefined&&old[k]!==null)docs[k]=old[k];});
  var batch=[],bytes=0,first=true;
  async function send(finalize){
    if(!batch.length&&!first&&!finalize)return;
    var payload={records:batch,finalize:!!finalize};if(first){payload.docs=docs;first=false;}
    var result=await api('legacyImport',payload);
    imported+=(result.imported||[]).length;skipped+=(result.skipped||[]).length;rejected+=(result.rejected||[]).length;
    if(result.rejected&&result.rejected.length)console.warn('Một số bản ghi cũ không nhập được:',result.rejected.slice(0,20));
    batch=[];bytes=0;
  }
  try {
    for(var i=0;i<rows.length;i++){
      var itemSize=JSON.stringify(rows[i]).length;
      if(batch.length>=35||(batch.length&&bytes+itemSize>1800000))await send(false);
      batch.push(rows[i]);bytes+=itemSize;
    }
    await send(true);await loadSnapshot();render();
    toast('Đã kết thúc nhập backup: thêm '+imported+', bỏ qua '+skipped+', lỗi '+rejected+'. Hãy đối soát số lượng theo từng nhóm và tài khoản trước khi tiếp tục.');
    return {imported:imported,skipped:skipped,rejected:rejected};
  } catch(e) {
    toast('Nhập backup chưa hoàn tất: '+e.message+'. Các lô đã nhập thành công không bị xóa; có thể chạy lại vì ID đã tồn tại sẽ được bỏ qua.');
    throw e;
  }
}
window.v1426ImportLocal = async function () {
  if (!me || me.role !== 'Bí thư') return toast('Chỉ Bí thư được nhập dữ liệu cũ lên máy chủ.');
  var raw=localStorage.getItem('balang_local_backup');if(!raw)return toast('Không có bản sao cũ trên thiết bị này. Hãy dùng nút Nhập backup V1 để chọn tệp JSON đã xuất từ website cũ.');
  var old;try{old=JSON.parse(raw);}catch(e){return toast('Bản dữ liệu cũ bị hỏng, không đọc được.');}
  try{return await importLegacyObject(old,'bản sao trên thiết bị này');}catch(e){console.error(e);}
};
window.v1426ImportBackupFile = async function(file){
  if(!me||me.role!=='Bí thư')return toast('Chỉ Bí thư được nhập dữ liệu cũ lên máy chủ.');
  if(!file)return; if(file.size>30*1024*1024)return toast('Backup JSON vượt 30 MB. Hãy chia nhỏ backup hoặc dùng phương án chuyển dữ liệu có kiểm soát.');
  try{var raw=await file.text(),old=JSON.parse(raw);return await importLegacyObject(old,'tệp '+String(file.name||'backup JSON'));}
  catch(e){if(e&&e.message)toast('Không nhập được backup: '+e.message);else toast('Tệp JSON không đọc được.');}
};
window.uploadData = async function (form, name) {
  var file = form && form.get ? form.get(name) : null; if (!file || !file.size) return '';
  if (file.size > 8 * 1024 * 1024) { toast('Tệp vượt quá 8 MB. Vui lòng nén hoặc giảm dung lượng.'); return ''; }
  var data = await new Promise(function (resolve, reject) { var reader = new FileReader(); reader.onload = function () { resolve(String(reader.result || '')); }; reader.onerror = function () { reject(new Error('Không đọc được tệp.')); }; reader.readAsDataURL(file); });
  var saved = await api('filePut', { name: String(file.name || name || 'tep-dinh-kem').slice(0,160), mimeType: String(file.type || 'application/octet-stream'), data: data }); return saved.ref || '';
};
window.v1408 = { refreshMe: async function () { await flush(); await loadSnapshot(); render(); }, flush: flush, syncNow: syncNow, loadSnapshot: loadSnapshot, publicCertificate: async function (qr) { return await api('certPublic', { qr: String(qr || '') }, false); }, state: function () { return { loggedIn: loggedIn, me: me, cols: COLS, loginPaused: loginPaused }; }, loginGateStatus: function () { return { enabled: loginPaused }; }, manageLoginGate: async function (enabled, note) { await flush(); var r = await api('loginGateManage', { enabled: enabled === true, note: String(note || '') }); loginPaused = r.loginPaused === true; return r; }, changeAccountRole: async function (accountId, newRole, reason, term, effectiveDate) { await flush(); return await api('changeAccountRole', { accountId: String(accountId || ''), newRole: String(newRole || ''), reason: String(reason || ''), term: String(term || ''), effectiveDate: String(effectiveDate || '') }); }, manageNotification: async function (id, base, patch) { await flush(); return await api('notificationManage', Object.assign({ id: String(id || ''), base: Number(base) || 0 }, patch || {})); }, logoutOthers: async function () { await flush(); return await api('logoutOthers', {}); }, memberQrToken: async function (memberId) { await flush(); return await api('memberQrToken', memberId ? { memberId: memberId } : {}); }, lookupMemberQr: async function (qr) { return await api('lookupMemberQr', { qr: String(qr || '') }); }, checkinMemberQr: async function (qr, sessionId) { await flush(); return await api('checkinMemberQr', { qr: String(qr || ''), sessionId: String(sessionId || '') }); }, showSessionQR: showQr, showAttendanceSummary: showSummary, testDataPreview: async function () { await flush(); return await api('testDataPreview', {}); }, purgeTestData: async function (confirmPhrase) { await flush(); return await api('purgeTestData', { confirmPhrase: String(confirmPhrase || '') }); }, versionOf: function (collection, id) { return Number((versions[String(collection)] || {})[String(id)] || 0); } };
boot();
})();

