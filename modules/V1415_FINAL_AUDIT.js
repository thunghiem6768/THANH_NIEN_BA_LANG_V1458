
/* V1415 FINAL AUDIT
 * Bản hiệu chỉnh tập trung: hiện/ẩn mật khẩu, hệ màu xanh #004aad,
 * bố cục bài thi, form di động và typography. Không thay đổi schema dữ liệu.
 */
(function () {
  'use strict';
  if (window.__BALANG_V1415_FINAL_AUDIT__) return;
  window.__BALANG_V1415_FINAL_AUDIT__ = true;

  var BLUE = '#004aad';
  var BLUE_DARK = '#003d91';
  var BLUE_SOFT = '#eaf2ff';

  /* ---------- Hiện / ẩn mật khẩu cho mọi form hiện tại và form mở động ---------- */
  var passwordSequence = 0;
  function enhancePasswordInput(input) {
    if (!input || input.dataset.v1415Reveal === '1' || !input.parentNode) return;
    if (input.type !== 'password') return;

    var parent = input.parentNode;
    var wrapper = document.createElement('div');
    wrapper.className = 'v1415-password-control';
    parent.insertBefore(wrapper, input);
    wrapper.appendChild(input);

    if (!input.id) {
      passwordSequence += 1;
      input.id = 'v1415-password-' + passwordSequence;
    }
    input.dataset.v1415Reveal = '1';
    input.setAttribute('autocomplete', input.getAttribute('autocomplete') || 'current-password');

    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'v1415-password-toggle';
    toggle.textContent = 'Hiện';
    toggle.setAttribute('aria-controls', input.id);
    toggle.setAttribute('aria-label', 'Hiện mật khẩu');
    toggle.setAttribute('aria-pressed', 'false');
    toggle.title = 'Hiện mật khẩu';
    toggle.addEventListener('click', function () {
      var reveal = input.type === 'password';
      input.type = reveal ? 'text' : 'password';
      toggle.textContent = reveal ? 'Ẩn' : 'Hiện';
      toggle.setAttribute('aria-label', reveal ? 'Ẩn mật khẩu' : 'Hiện mật khẩu');
      toggle.setAttribute('aria-pressed', reveal ? 'true' : 'false');
      toggle.title = reveal ? 'Ẩn mật khẩu' : 'Hiện mật khẩu';
      try { input.focus({ preventScroll: true }); } catch (e) { try { input.focus(); } catch (_) {} }
    });
    wrapper.appendChild(toggle);
  }

  function scanPasswordInputs(root) {
    if (!root) return;
    if (root.nodeType === 1 && root.matches && root.matches('input[type="password"]')) enhancePasswordInput(root);
    if (root.querySelectorAll) root.querySelectorAll('input[type="password"]').forEach(enhancePasswordInput);
  }

  scanPasswordInputs(document);
  if (window.MutationObserver && document.documentElement) {
    var passwordObserver = new MutationObserver(function (records) {
      records.forEach(function (record) {
        record.addedNodes.forEach(function (node) {
          if (node.nodeType === 1) scanPasswordInputs(node);
        });
      });
    });
    passwordObserver.observe(document.documentElement, { childList: true, subtree: true });
  }

  /* ---------- Làm rõ lựa chọn trong bài thi; không thay đổi cách chấm điểm ---------- */
  function enhanceQuizModal() {
    var modal = document.querySelector('#modalRoot .modal');
    if (!modal) return;
    modal.classList.add('v1415-quiz-modal');

    modal.querySelectorAll('.field.full').forEach(function (question) {
      var radios = question.querySelectorAll('input[type="radio"]');
      if (!radios.length) return;
      question.classList.add('v1415-question-card');
      var title = question.querySelector(':scope > label');
      if (title) title.classList.add('v1415-question-title');

      var labels = Array.from(question.querySelectorAll(':scope > label.v1415-quiz-option'));
      if (labels.length && !question.querySelector('.v1415-quiz-options')) {
        var list = document.createElement('div');
        list.className = 'v1415-quiz-options';
        labels.forEach(function (label) { list.appendChild(label); });
        question.appendChild(list);
      }
      radios.forEach(function (radio) {
        var label = radio.closest('label');
        if (label && radio.checked) label.classList.add('is-selected');
      });
    });

    if (modal.dataset.v1415QuizBound === '1') return;
    modal.dataset.v1415QuizBound = '1';
    modal.addEventListener('change', function (event) {
      var target = event.target;
      if (!target || !target.matches('input[type="radio"]')) return;
      var name = target.name;
      modal.querySelectorAll('input[type="radio"]').forEach(function (radio) {
        if (radio.name !== name) return;
        var label = radio.closest('label');
        if (label) label.classList.toggle('is-selected', radio.checked);
      });
    });
  }

  if (typeof window.modal === 'function') {
    var originalModal = window.modal;
    window.modal = function (title, body, submit, label) {
      var isQuiz = /^\s*Bài thi\s*:/i.test(String(title || '').replace(/<[^>]*>/g, ''));
      var args = Array.prototype.slice.call(arguments);
      if (isQuiz && typeof body === 'string') {
        args[1] = body.replace(
          /<label style="display:block;margin:7px 0"><input type="radio" name="(answer_[^"]+)" value="(\d+)">([\s\S]*?)<\/label>/g,
          '<label class="v1415-quiz-option"><input type="radio" name="$1" value="$2"><span>$3</span></label>'
        );
      }
      var result = originalModal.apply(this, args);
      if (isQuiz) {
        enhanceQuizModal();
        if (window.requestAnimationFrame) window.requestAnimationFrame(enhanceQuizModal);
      }
      return result;
    };
  }

  /* ---------- Hệ màu cuối cùng: thắng các CSS cũ V140.2/V1413/V1414 ---------- */
  if (!document.getElementById('v1415-final-design-system')) {
    var style = document.createElement('style');
    style.id = 'v1415-final-design-system';
    style.textContent = `
      :root{
        --primary:#004aad;--primary-hover:#003d91;--primary-soft:#eaf2ff;
        --v1415-blue:#004aad;--v1415-blue-dark:#003d91;--v1415-blue-soft:#eaf2ff;
        --v1415-ink:#172033;--v1415-muted:#667085;--v1415-line:#e6ebf2;--v1415-bg:#f5f7fb;
      }
      html,body,body *{font-family:Roboto,"Segoe UI",Arial,sans-serif!important}
      body{background:#f5f7fb!important;color:#172033!important;-webkit-font-smoothing:antialiased}
      button,input,select,textarea{font:inherit!important}

      /* Thanh điều hướng dùng đúng màu người dùng yêu cầu; áp dụng cả sidebar có inline style. */
      html body aside.sidebar,
      html body aside.sidebar[style],
      html body .layout aside.sidebar,
      html body .layout .sidebar,
      html body .layout .sidebar[style],
      html body .layout #sidebar,
      html body .sidebar[style],
      html body #sidebar{
        background:#004aad!important;background-image:none!important;color:#fff!important;
        border-right:1px solid rgba(255,255,255,.18)!important;
      }
      html body .layout .sidebar .brand,
      html body .layout .sidebar .brand b,
      html body .layout .sidebar .brandtext b{color:#fff!important;border-bottom-color:rgba(255,255,255,.2)!important}
      html body .layout .sidebar .brand small,
      html body .layout .sidebar .brandtext small,
      html body .layout .sidebar .sidefoot{color:#e2edff!important}
      html body .layout .sidebar .logo{background:#fff!important;color:#004aad!important;border:1px solid #dce8ff!important}
      html body .layout .sidebar .navlabel,
      html body .layout .sidebar .navlabel-extra{color:#d9e8ff!important}
      html body aside.sidebar .nav button,
      html body aside.sidebar .nav .nav-item,
      html body aside.sidebar .nav .nav-group-toggle,
      html body .layout .sidebar .nav button,
      html body .layout .sidebar .nav .nav-item,
      html body .layout .sidebar .nav .nav-group-toggle,
      html body .layout .sidebar .nav-group-toggle{color:#fff!important;background:transparent!important;border-color:transparent!important;text-shadow:none!important}
      html body aside.sidebar .nav button:hover,
      html body aside.sidebar .nav .nav-item:hover,
      html body aside.sidebar .nav .nav-group-toggle:hover,
      html body .layout .sidebar .nav button:hover,
      html body .layout .sidebar .nav .nav-item:hover,
      html body .layout .sidebar .nav .nav-group-toggle:hover,
      html body .layout .sidebar .nav-group.is-open>.nav-group-toggle{background:rgba(255,255,255,.14)!important;color:#fff!important;border-color:rgba(255,255,255,.22)!important}
      html body aside.sidebar .nav button.active,
      html body aside.sidebar .nav .nav-item.active,
      html body aside.sidebar .nav-group-items .nav-item.active,
      html body .layout .sidebar .nav button.active,
      html body .layout .sidebar .nav .nav-item.active,
      html body .layout .sidebar .nav-group-items .nav-item.active,
      html body .layout .sidebar #nav button[aria-current="page"]{
        background:#003d91!important;color:#fff!important;border-color:rgba(255,255,255,.28)!important;
        border-left:3px solid #fff!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.08)!important;font-weight:750!important;
      }
      html body .layout .sidebar .nav button.active *,
      html body .layout .sidebar .nav .nav-item.active *{color:#fff!important}
      html body .layout .sidebar .nav-group-items{background:transparent!important;border-color:rgba(255,255,255,.16)!important}
      html body .layout .sidebar .nav-group-items .nav-item{color:#edf4ff!important;background:transparent!important}
      html body .layout .sidebar .nav-group-items .nav-item:hover{background:rgba(255,255,255,.14)!important;color:#fff!important}
      html body .layout .sidebar .sidefoot{border-top-color:rgba(255,255,255,.2)!important}

      .btn.primary,.btn.btn-primary,#loginGate button[type="submit"]{background:#004aad!important;border-color:#004aad!important;color:#fff!important}
      .btn.primary:hover,.btn.btn-primary:hover,#loginGate button[type="submit"]:hover{background:#003d91!important;border-color:#003d91!important}
      .library-tab.active,.tab.active,[role="tab"][aria-selected="true"]{background:#004aad!important;border-color:#004aad!important;color:#fff!important}
      input:focus,select:focus,textarea:focus{border-color:#6d9fe8!important;box-shadow:0 0 0 3px rgba(0,74,173,.13)!important}
      #loginGate{background:#f5f7fb!important}
      #loginGate form h1{color:#004aad!important}

      /* Nút hiện/ẩn mật khẩu */
      .v1415-password-control{position:relative!important;display:block!important;width:100%!important;min-width:0!important}
      .v1415-password-control>input{display:block!important;width:100%!important;max-width:100%!important;box-sizing:border-box!important;padding-right:70px!important;margin:0!important}
      .v1415-password-toggle{position:absolute!important;z-index:2!important;right:7px!important;top:50%!important;transform:translateY(-50%)!important;
        min-width:48px!important;min-height:30px!important;padding:4px 7px!important;border:0!important;border-radius:7px!important;
        background:#edf4ff!important;color:#004aad!important;font-size:12px!important;font-weight:750!important;line-height:1!important;cursor:pointer!important}
      .v1415-password-toggle:focus-visible{outline:2px solid #004aad!important;outline-offset:2px!important}

      /* Form hồ sơ: tiêu đề và mô tả luôn tách dòng; khối liên hệ được nhóm rõ. */
      #content .v1414-form-section{align-items:start!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:12px 14px!important}
      #content .v1414-form-section>header{display:block!important;grid-column:1/-1!important;min-width:0!important;line-height:1.4!important}
      #content .v1414-form-section>header>b{display:block!important;margin:0!important}
      #content .v1414-form-section>header>small{display:block!important;margin-top:5px!important;line-height:1.45!important;color:#667085!important;font-size:11px!important}
      #content .v1414-form-section .field{min-width:0!important}
      #content .v1414-form-section .field label{display:block!important;line-height:1.4!important;margin:0 0 2px!important;color:#344054!important;font-weight:650!important}
      #content .v1414-form-section textarea{min-height:88px!important;resize:vertical!important}

      /* Bài thi: mỗi phương án là một hàng chọn hình chữ nhật; radio nằm sát nhãn. */
      #modalRoot .modal.v1415-quiz-modal{width:min(720px,calc(100vw - 24px))!important;height:auto!important;min-height:0!important;
        max-height:calc(100dvh - 24px)!important;overflow-x:hidden!important;overflow-y:auto!important;padding:18px!important}
      #modalRoot .modal.v1415-quiz-modal form{min-height:0!important}
      #modalRoot .modal.v1415-quiz-modal form>.formgrid{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:13px!important;align-content:start!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-question-card{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:10px!important;
        padding:14px!important;border:1px solid #e4eaf2!important;border-radius:13px!important;background:#fff!important;min-width:0!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-question-title{display:block!important;font-size:14px!important;font-weight:750!important;color:#172033!important;line-height:1.45!important;margin:0!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-quiz-options{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:8px!important;width:100%!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-quiz-option{display:grid!important;grid-template-columns:22px minmax(0,1fr)!important;align-items:center!important;justify-content:start!important;
        gap:10px!important;width:100%!important;min-height:44px!important;margin:0!important;padding:10px 12px!important;border:1px solid #e2e8f0!important;
        border-radius:10px!important;background:#fff!important;color:#273246!important;font-size:13px!important;line-height:1.45!important;cursor:pointer!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-quiz-option input[type="radio"]{display:block!important;width:18px!important;height:18px!important;min-height:18px!important;
        margin:0!important;padding:0!important;justify-self:center!important;accent-color:#004aad!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-quiz-option span{display:block!important;min-width:0!important;overflow-wrap:anywhere!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-quiz-option.is-selected{border:1.5px solid #004aad!important;background:#eaf2ff!important;color:#003d91!important;
        box-shadow:0 0 0 2px rgba(0,74,173,.08)!important;font-weight:650!important}
      #modalRoot .modal.v1415-quiz-modal .modalfoot{position:sticky!important;bottom:-18px!important;z-index:3!important;background:#fff!important;
        padding:12px 0 2px!important;margin-top:5px!important;border-top:1px solid #edf0f5!important}

      @media(max-width:720px){
        html body aside.sidebar,html body aside.sidebar[style],html body .layout aside.sidebar,html body .layout .sidebar,html body .layout .sidebar[style],html body .layout #sidebar{background:#004aad!important;background-color:#004aad!important;background-image:none!important;color:#fff!important}
        #content .v1414-form-section{grid-template-columns:minmax(0,1fr)!important}
        #content .v1414-form-section .field.full{grid-column:1/-1!important}
        #modalRoot .modal.v1415-quiz-modal{width:calc(100vw - 16px)!important;max-height:calc(100dvh - 16px)!important;padding:13px!important;border-radius:14px!important}
        #modalRoot .modal.v1415-quiz-modal .v1415-question-card{padding:11px!important}
        #modalRoot .modal.v1415-quiz-modal .v1415-quiz-option{min-height:46px!important;padding:10px!important}
      }
    `;
    document.head.appendChild(style);
  }

  window.v1415FinalAudit = {
    version: 'V1415',
    enhancePasswordInput: enhancePasswordInput,
    scanPasswordInputs: scanPasswordInputs,
    enhanceQuizModal: enhanceQuizModal,
    utf16leNote: 'CSV UTF-16LE BOM; delimiter semicolon; no font styling in CSV.'
  };
})();

