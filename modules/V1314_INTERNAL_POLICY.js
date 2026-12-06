
/* V131.4 - Chuyen sang he thong noi bo; giu nguyen che do demo va cac chuc nang khac. */
(function(){
  'use strict';
  try {
    // Remove guest accounts only; retain all other demo accounts and records.
    if (typeof db !== 'undefined' && db && Array.isArray(db.accounts)) {
      db.accounts = db.accounts.filter(a => String(a.role || '').trim() !== 'Khách');
    }
    // Remove Guest from every role selector, including dynamically rendered account forms.
    document.querySelectorAll('select#rolePicker option, select[name="role"] option').forEach(o => {
      if (o.value === 'Khách' || o.textContent.trim() === 'Khách') o.remove();
    });
    // Keep a compatibility key for old permission code, but it grants no access and is not selectable.
    if (typeof rolePagePermissions !== 'undefined' && rolePagePermissions) rolePagePermissions['Khách'] = [];
    if (typeof currentRole !== 'undefined' && currentRole === 'Khách') {
      currentRole = 'Bí thư';
      try { localStorage.setItem('balang_role', 'Bí thư'); } catch (_) {}
    }
    // Convert legacy public audiences to the internal Chi đoàn audience.
    if (typeof db !== 'undefined' && db) {
      ['news','media','libraryItems','tradition','surveys','feedbackItems','awards','honours','certificates'].forEach(key => {
        if (!Array.isArray(db[key])) return;
        db[key].forEach(item => {
          if (item.audience === 'Công khai' || item.audience === 'Công khai - ai có link cũng có thể điền') item.audience = 'Toàn Chi đoàn';
          if (item.visibility === 'Công khai') item.visibility = 'Toàn Chi đoàn';
        });
      });
      if (Array.isArray(db.accounts)) db.accounts = db.accounts.filter(a => String(a.role || '').trim() !== 'Khách');
      try { if (typeof save === 'function') save(); } catch (_) {}
    }
    // The public landing page and anonymous public routes are disabled for the internal website.
    try { if (window.PAGE_ACCESS) window.PAGE_ACCESS.public = []; } catch (_) {}
    document.querySelectorAll('#nav [data-page="public"]').forEach(el => el.remove());
    if (typeof page !== 'undefined' && page === 'public') page = 'dashboard';
    if (location.hash && (/^#survey=/i).test(location.hash)) location.hash = '';
    const previousShowPage = window.showPage;
    if (typeof previousShowPage === 'function') {
      window.showPage = function(p) {
        if (p === 'public') p = 'dashboard';
        return previousShowPage.call(this, p);
      };
    }
    const previousRender = window.render;
    if (typeof previousRender === 'function') {
      window.render = function() {
        if (typeof page !== 'undefined' && page === 'public') page = 'dashboard';
        if (location.hash && (/^#survey=/i).test(location.hash)) location.hash = '';
        document.querySelectorAll('select#rolePicker option, select[name="role"] option').forEach(o => {
          if (o.value === 'Khách' || o.textContent.trim() === 'Khách') o.remove();
        });
        return previousRender.apply(this, arguments);
      };
    }
    if (typeof window.render === 'function') window.render();
  } catch (e) {
    console.error('[V131.4 internal-only policy]', e);
  }
})();
