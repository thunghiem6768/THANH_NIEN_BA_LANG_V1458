/* V1440 — Điều khiển màn hình bảo trì: hiện rõ trong trang Tài khoản & phân quyền. */
(function () {
  'use strict';
  if (window.__v1440MaintenanceControlLoaded) return;
  window.__v1440MaintenanceControlLoaded = true;

  var STORAGE_KEY = 'balang_v1440_maintenance_preview';
  var DESKTOP_IMAGE_URL = 'assets/balang-maintenance.jpg';
  var MOBILE_IMAGE_URL = 'assets/balang-maintenance-mobile.png';
  var ACCESS_DENIED_DESKTOP_IMAGE_URL = 'assets/balang-access-denied.jpg';
  var ACCESS_DENIED_MOBILE_IMAGE_URL = 'assets/balang-access-denied-mobile.png';
  window.BALANG_MAINTENANCE_IMAGE_DATA = DESKTOP_IMAGE_URL;
  window.BALANG_MAINTENANCE_MOBILE_IMAGE_DATA = MOBILE_IMAGE_URL;
  window.BALANG_ACCESS_DENIED_DESKTOP_IMAGE_DATA = ACCESS_DENIED_DESKTOP_IMAGE_URL;
  window.BALANG_ACCESS_DENIED_MOBILE_IMAGE_DATA = ACCESS_DENIED_MOBILE_IMAGE_URL;
  var demoGuardId = 'v1443-demo-maintenance-guard';

  function isPhoneDisplay() {
    var width = Math.min(Number(window.innerWidth || 0), Number((window.screen && window.screen.width) || 0)) || Number(window.innerWidth || 0);
    var ua = String((window.navigator && window.navigator.userAgent) || '');
    return width <= 767 || /iPhone|iPod|Android.*Mobile|Windows Phone/i.test(ua);
  }

  function selectedMaintenanceImage() {
    return isPhoneDisplay() ? MOBILE_IMAGE_URL : DESKTOP_IMAGE_URL;
  }

  function roleNow() {
    try {
      var state = window.v1408 && typeof window.v1408.state === 'function' ? window.v1408.state() : null;
      if (state && state.loggedIn && state.me) return String(state.me.role || '');
    } catch (_) {}
    try {
      if (typeof currentRole !== 'undefined' && currentRole) return String(currentRole);
    } catch (_) {}
    try { return String(window.currentRole || localStorage.getItem('balang_role') || ''); }
    catch (_) { return String(window.currentRole || ''); }
  }

  function isSecretary() {
    if (roleNow() !== 'Bí thư') return false;
    var api = window.v1408;
    if (api && typeof api.state === 'function') {
      try {
        var state = api.state();
        return !!(state && state.loggedIn && state.me && state.me.role === 'Bí thư');
      } catch (_) { return false; }
    }
    /* Chỉ cho phép điều khiển mô phỏng trong chế độ xem trước cục bộ. */
    return window.BALANG_PREVIEW_MODE === true;
  }

  function hasLiveBackend() {
    return !!(window.v1408 && typeof window.v1408.loginGateStatus === 'function' && typeof window.v1408.manageLoginGate === 'function');
  }

  function pausedNow() {
    if (hasLiveBackend()) {
      try { return window.v1408.loginGateStatus().enabled === true; } catch (_) {}
    }
    try { return localStorage.getItem(STORAGE_KEY) === '1'; } catch (_) { return false; }
  }

  function statusMarkup(paused) {
    return '<span class="v1440-state ' + (paused ? 'is-paused' : 'is-open') + '" id="v1440MaintenanceStatus">' +
      (paused ? 'Đang bật màn hình bảo trì' : 'Màn hình bảo trì đang tắt') + '</span>';
  }

  function panelMarkup() {
    var paused = pausedNow();
    var localOnly = !hasLiveBackend();
    return '<section class="panel v1440-maintenance-control" id="v1440MaintenanceControl" aria-label="Điều khiển màn hình bảo trì">' +
      '<div class="v1440-maintenance-head"><div><span class="v1440-maintenance-kicker">QUẢN TRỊ HỆ THỐNG</span>' +
      '<h2>Điều khiển màn hình bảo trì</h2>' +
      '<p>' + (localOnly ? 'Mô phỏng bảo trì theo vai trò đang chọn trên thiết bị này.' : 'Tạm ngừng đăng nhập mới đối với tài khoản ngoài Bí thư. Phiên đang hoạt động vẫn được sử dụng.') + '</p>' +
      '<p class="v1444-responsive-note">Hệ thống tự chọn ảnh dọc cho điện thoại và ảnh ngang cho máy tính.</p></div>' + statusMarkup(paused) + '</div>' +
      '<div class="v1440-maintenance-actions">' +
      '<button type="button" class="btn primary" id="v1440ToggleMaintenance">' + (paused ? 'Mở lại đăng nhập' : (localOnly ? 'Bật bảo trì (demo)' : 'Bật màn hình bảo trì')) + '</button>' +
      '</div>' +
      (localOnly ? '<p class="v1440-local-mode">Bản demo không có xác thực tài khoản thật. Khi bật, đổi sang vai trò khác Bí thư sẽ bị chặn bằng màn hình bảo trì; trạng thái chỉ lưu trên trình duyệt này.</p>' : '') +
      '</section>';
  }

  function isLocalDemo() {
    return window.BALANG_PREVIEW_MODE === true && !hasLiveBackend();
  }

  function demoMaintenanceBlocked() {
    return isLocalDemo() && pausedNow() && roleNow() !== 'Bí thư';
  }

  function restoreDemoApp() {
    var layout = document.querySelector('.layout');
    if (layout) {
      layout.style.visibility = '';
      layout.removeAttribute('inert');
    }
    var old = document.getElementById(demoGuardId);
    if (old) old.remove();
  }

  function showDemoMaintenanceGuard() {
    var layout = document.querySelector('.layout');
    if (layout) {
      layout.style.visibility = 'hidden';
      layout.setAttribute('inert', '');
    }
    var old = document.getElementById(demoGuardId);
    if (old) old.remove();

    var overlay = document.createElement('section');
    overlay.id = demoGuardId;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Website đang bảo trì');
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:#eaf3ff;display:flex;align-items:center;justify-content:center;overflow:hidden;';

    var image = document.createElement('img');
    image.src = selectedMaintenanceImage();
    image.alt = 'Website đang bảo trì';
    image.className = isPhoneDisplay() ? 'v1444-poster-mobile' : 'v1444-poster-desktop';
    image.style.cssText = 'width:100%;height:100%;object-fit:contain;object-position:center;display:block;background:#dceeff;';
    overlay.appendChild(image);

    var secretary = document.createElement('button');
    secretary.type = 'button';
    secretary.textContent = 'Trở lại Bí thư (demo)';
    secretary.style.cssText = 'position:absolute;top:max(10px,env(safe-area-inset-top));right:max(10px,env(safe-area-inset-right));border:1px solid rgba(255,255,255,.85);border-radius:999px;padding:8px 12px;background:rgba(13,55,110,.78);color:#fff;font:600 11px/1.2 Arial,sans-serif;box-shadow:0 3px 12px rgba(0,40,100,.16);';
    secretary.addEventListener('click', function () {
      /* Bản demo chỉ mô phỏng vai trò; đây không phải cơ chế xác thực tài khoản. */
      try { currentRole = 'Bí thư'; } catch (_) {}
      try { window.currentRole = 'Bí thư'; } catch (_) {}
      try { window.localStorage.setItem('balang_role', 'Bí thư'); } catch (_) {}
      var picker = document.getElementById('rolePicker');
      if (picker) picker.value = 'Bí thư';
      restoreDemoApp();
      if (typeof window.render === 'function') window.render();
    });
    overlay.appendChild(secretary);
    document.body.appendChild(overlay);
  }

  async function toggleMaintenance() {
    if (!isSecretary()) {
      if (typeof toast === 'function') toast('Chỉ tài khoản Bí thư được bật hoặc tắt màn hình bảo trì.');
      return;
    }
    var enable = !pausedNow();
    var question = enable
      ? 'Bật màn hình bảo trì? Tài khoản ngoài Bí thư sẽ không thể đăng nhập mới. Những phiên đang hoạt động không bị đăng xuất.'
      : 'Tắt màn hình bảo trì và mở lại đăng nhập cho các tài khoản?';
    if (!window.confirm(question)) return;

    try {
      if (hasLiveBackend()) {
        await window.v1408.manageLoginGate(enable, enable ? 'Bí thư bật màn hình bảo trì.' : 'Bí thư tắt màn hình bảo trì.');
      } else if (window.BALANG_PREVIEW_MODE === true) {
        localStorage.setItem(STORAGE_KEY, enable ? '1' : '0');
      } else {
        throw new Error('Chưa kết nối máy chủ để điều khiển bảo trì toàn hệ thống.');
      }
      ensurePanel(true);
      if (typeof toast === 'function') {
        toast(hasLiveBackend()
          ? (enable ? 'Đã bật màn hình bảo trì cho lượt đăng nhập mới.' : 'Đã mở lại đăng nhập.')
          : (enable ? 'Đã bật chế độ xem trước trên thiết bị này.' : 'Đã tắt chế độ xem trước trên thiết bị này.'));
      }
    } catch (error) {
      if (typeof toast === 'function') toast('Không thể thay đổi trạng thái: ' + (error.message || error));
    }
  }

  function ensurePanel(force) {
    if (!isSecretary()) return;
    var content = document.getElementById('content');
    if (!content) return;
    var heading = content.querySelector('.pagehead h1, .pagehead h2, h1');
    if (!heading || !/tài khoản\s*&\s*phân quyền/i.test(heading.textContent || '')) {
      return;
    }

    var old = document.getElementById('v1440MaintenanceControl');
    if (old) old.remove();
    var holder = document.createElement('div');
    holder.innerHTML = panelMarkup();
    var panel = holder.firstElementChild;
    var pageHead = content.querySelector('.pagehead');
    if (pageHead) pageHead.insertAdjacentElement('afterend', panel);
    else content.insertBefore(panel, content.firstChild);

    var toggle = panel.querySelector('#v1440ToggleMaintenance');
    if (toggle) toggle.addEventListener('click', toggleMaintenance);
  }

  /* Hook vào render sau cùng để nút luôn được gắn sau khi trang tài khoản dựng xong. */
  var previousRender = window.render;
  if (typeof previousRender === 'function') {
    window.render = function () {
      if (demoMaintenanceBlocked()) {
        showDemoMaintenanceGuard();
        return;
      }
      if (isLocalDemo()) restoreDemoApp();
      var result = previousRender.apply(this, arguments);
      try { ensurePanel(false); } catch (_) {}
      return result;
    };
  }

  window.v1439ToggleLoginGate = toggleMaintenance; /* tương thích nút từ bản trước */
  window.v1440ToggleMaintenance = toggleMaintenance;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      if (demoMaintenanceBlocked()) showDemoMaintenanceGuard();
      else ensurePanel(false);
    });
  } else {
    if (demoMaintenanceBlocked()) showDemoMaintenanceGuard();
    else ensurePanel(false);
    setTimeout(function () {
      if (demoMaintenanceBlocked()) showDemoMaintenanceGuard();
      else ensurePanel(false);
      /* V1443: áp dụng trạng thái bảo trì đã lưu khi tải lại bản demo. */
      if (typeof window.render === 'function') window.render();
    }, 250);
  }
})();
