/* V1432 — lựa chọn bằng nút bấm, hợp nhất Trung tâm cá nhân vào Hồ sơ & lịch sử tham gia. */
(function () {
  'use strict';
  if (window.__BALANG_V1432_UI_PROFILE_MERGE__) return;
  window.__BALANG_V1432_UI_PROFILE_MERGE__ = true;

  function escapeAttr(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function decorateSelect(select) {
    if (!select || select.tagName !== 'SELECT' || select.multiple || select.disabled || select.size > 1) return;
    if (select.closest && select.closest('[data-v1432-no-choices="true"]')) return;
    var options = Array.prototype.slice.call(select.options || []);
    if (options.length < 2 || options.length > 8) return;
    var signature = options.map(function (o) { return String(o.value) + '\u0000' + String(o.textContent); }).join('\u0001');
    var picker = select.nextElementSibling;
    if (picker && picker.classList && picker.classList.contains('v1432-choice-group')) {
      if (picker.dataset.signature === signature) { updateChoices(select, picker); return; }
      picker.remove();
    }
    var parent = select.closest('.field') || select.parentElement;
    var label = parent && parent.querySelector('label');
    var group = document.createElement('div');
    group.className = 'v1432-choice-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', (label && label.textContent.trim()) || select.getAttribute('aria-label') || 'Chọn một phương án');
    group.dataset.signature = signature;

    select.classList.add('v1432-native-choice');
    select.setAttribute('aria-hidden', 'true');
    select.tabIndex = -1;
    options.forEach(function (option) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'v1432-choice-option';
      button.textContent = option.textContent.trim() || 'Chưa đặt tên';
      button.dataset.value = option.value;
      button.disabled = !!option.disabled;
      button.setAttribute('aria-pressed', String(select.value === option.value));
      button.addEventListener('click', function () {
        if (select.disabled) return;
        select.value = button.dataset.value;
        try { select.dispatchEvent(new Event('change', { bubbles: true })); }
        catch (_) { var event = document.createEvent('HTMLEvents'); event.initEvent('change', true, false); select.dispatchEvent(event); }
        updateChoices(select, group);
      });
      group.appendChild(button);
    });
    select.insertAdjacentElement('afterend', group);
    updateChoices(select, group);
  }

  function updateChoices(select, group) {
    if (!select || !group) return;
    Array.prototype.forEach.call(group.querySelectorAll('.v1432-choice-option'), function (button) {
      var selected = String(select.value) === String(button.dataset.value);
      button.setAttribute('aria-pressed', String(selected));
    });
  }

  function decorateForm(form) {
    if (!form || form.id !== 'modalForm') return;
    Array.prototype.forEach.call(form.querySelectorAll('select'), decorateSelect);
    if (!form.dataset.v1432ChoiceListener) {
      form.dataset.v1432ChoiceListener = '1';
      form.addEventListener('change', function (event) {
        if (event.target && event.target.tagName === 'SELECT') {
          // Một số biểu mẫu thay danh sách lựa chọn phụ thuộc vào mục vừa chọn.
          Array.prototype.forEach.call(form.querySelectorAll('select'), decorateSelect);
        }
      });
    }
  }

  window.v1432EnhanceChoiceControls = decorateForm;
  var originalModal = window.modal;
  if (typeof originalModal === 'function' && !originalModal.__v1432Wrapped) {
    var wrappedModal = function () {
      var result = originalModal.apply(this, arguments);
      decorateForm(document.getElementById('modalForm'));
      return result;
    };
    wrappedModal.__v1432Wrapped = true;
    window.modal = wrappedModal;
    try { modal = wrappedModal; } catch (_) {}
  }

  // Hợp nhất điều hướng: đường dẫn cũ vẫn chạy nhưng luôn mở đúng trang hồ sơ duy nhất.
  var oldShowPage = window.showPage;
  if (typeof oldShowPage === 'function' && !oldShowPage.__v1432Merged) {
    var mergedShowPage = function (requestedPage) {
      var target = requestedPage === 'mydesk' ? 'memberprofile' : requestedPage;
      return oldShowPage.apply(this, [target].concat(Array.prototype.slice.call(arguments, 1)));
    };
    mergedShowPage.__v1432Merged = true;
    window.showPage = mergedShowPage;
    try { showPage = mergedShowPage; } catch (_) {}
  }
  var oldRender = window.render;
  if (typeof oldRender === 'function' && !oldRender.__v1432Merged) {
    var mergedRender = function () {
      try { if (typeof page !== 'undefined' && page === 'mydesk') page = 'memberprofile'; } catch (_) {}
      return oldRender.apply(this, arguments);
    };
    mergedRender.__v1432Merged = true;
    window.render = mergedRender;
    try { render = mergedRender; } catch (_) {}
  }

  if (!document.getElementById('v1432-hide-old-mydesk-style')) {
    var css = document.createElement('style');
    css.id = 'v1432-hide-old-mydesk-style';
    css.textContent = '#v1413-mydesk-nav{display:none!important}';
    document.head.appendChild(css);
  }
})();
