/* V1438 — Phản hồi hoạt động cho BCH, bố cục quyền trên điện thoại và sơ đồ BCH. */
(function () {
  'use strict';
  if (window.__v1438MobileActivityCommitteeUxLoaded) return;
  window.__v1438MobileActivityCommitteeUxLoaded = true;

  const esc = value => typeof window.esc === 'function'
    ? window.esc(value == null ? '' : String(value))
    : String(value == null ? '' : value).replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]));
  const rows = key => Array.isArray(db[key]) ? db[key] : [];
  const isSecretary = () => String(window.currentRole || (typeof currentRole !== 'undefined' ? currentRole : '')) === 'Bí thư';

  /* Mobile account management: keep the desktop table, add a readable card layout for phones. */
  const priorAccountsPage = window.accountsPage;
  if (typeof priorAccountsPage === 'function') {
    window.accountsPage = function () {
      let html = priorAccountsPage.apply(this, arguments);
      html = html.replace('Tạo tài khoản demo, chọn đúng cá nhân và ủy quyền theo từng chức năng.', 'Quản lý tài khoản, vai trò và quyền truy cập theo từng chức năng.');
      html = html.replace('Chỉ Bí thư được tạo tài khoản, cấp quyền hoặc đặt lại mật khẩu trong bản demo.', 'Chỉ Bí thư được tạo tài khoản, cấp quyền hoặc đặt lại mật khẩu.');
      html = html.replace(/<div class="notice">Đây là phân quyền giao diện thử nghiệm;[\s\S]*?<\/div>/i, '');
      html = html.replace(/oninput="document\.querySelectorAll\('#accountRows tr'\)\.forEach\(r=>r\.style\.display=r\.dataset\.search\.includes\(this\.value\.toLowerCase\(\)\)\?'':'none'\)"/, 'oninput="v1438FilterAccounts(this.value)"');
      try {
        const template = document.createElement('template');
        template.innerHTML = html;
        const body = template.content.querySelector('#accountRows');
        const tableWrap = body && body.closest('.tablewrap');
        if (body && tableWrap && !template.content.querySelector('.v1438-account-mobile')) {
          const mobile = document.createElement('div');
          mobile.className = 'v1438-account-mobile';
          mobile.id = 'v1438AccountMobileRows';
          const cards = Array.from(body.querySelectorAll('tr')).map(row => {
            const cells = Array.from(row.querySelectorAll(':scope > td'));
            if (cells.length < 6) return '<div class="v1438-account-empty">' + esc(row.textContent.trim() || 'Chưa có tài khoản.') + '</div>';
            const search = row.getAttribute('data-search') || '';
            return '<article class="v1438-account-card" data-search="' + esc(search) + '">' +
              '<div class="v1438-account-card-head"><div class="v1438-account-identity">' + cells[0].innerHTML + '</div><div class="v1438-account-role">' + cells[1].innerHTML + '</div></div>' +
              '<div class="v1438-account-meta">' +
                '<div><small>Trạng thái</small>' + cells[2].innerHTML + '</div>' +
                '<div><small>Mật khẩu</small>' + cells[3].innerHTML + '</div>' +
                '<div class="v1438-account-grants"><small>Quyền riêng được cấp</small>' + cells[4].innerHTML + '</div>' +
              '</div><div class="v1438-account-actions">' + cells[5].innerHTML + '</div></article>';
          }).join('');
          mobile.innerHTML = cards || '<div class="empty">Chưa có tài khoản.</div>';
          tableWrap.insertAdjacentElement('afterend', mobile);
        }
        return template.innerHTML;
      } catch (_) {
        return html;
      }
    };
    try { accountsPage = window.accountsPage; } catch (_) {}
  }

  window.v1438FilterAccounts = function (value) {
    const query = String(value || '').trim().toLocaleLowerCase('vi');
    document.querySelectorAll('#accountRows tr, #v1438AccountMobileRows .v1438-account-card').forEach(item => {
      const haystack = String(item.getAttribute('data-search') || item.textContent || '').toLocaleLowerCase('vi');
      item.style.display = !query || haystack.includes(query) ? '' : 'none';
    });
  };

  /* BCH hierarchy: Bí thư first, Phó Bí thư second, Ủy viên BCH below. */
  window.bchPage = function () {
    const people = rows('bch').slice();
    const canEdit = isSecretary();
    const add = canEdit ? '<button type="button" class="btn primary" onclick="openBch()">＋ Thêm nhân sự</button>' : '';
    const pageHead = typeof window.head === 'function'
      ? window.head('Nhân sự Ban Chấp hành', 'Danh sách nhân sự Ban Chấp hành theo nhiệm kỳ.', add)
      : '<div class="pagehead"><div><h1>Nhân sự Ban Chấp hành</h1><p class="sub">Danh sách nhân sự Ban Chấp hành theo nhiệm kỳ.</p></div>' + add + '</div>';
    if (!people.length) return pageHead + '<section class="panel"><div class="empty">Chưa có dữ liệu nhân sự BCH.</div></section>';

    const rank = position => {
      const p = String(position || '').toLocaleLowerCase('vi');
      if (p.includes('bí thư') && !p.includes('phó')) return 0;
      if (p.includes('phó bí thư')) return 1;
      if (p.includes('ủy viên')) return 2;
      return 3;
    };
    const terms = Array.from(new Set(people.map(p => String(p.term || 'Chưa xác định nhiệm kỳ')))).sort().reverse();
    const makeCard = person => {
      const photo = person.photo || person.avatar || '';
      const image = photo
        ? '<img src="' + esc(photo) + '" alt="Ảnh ' + esc(person.name || 'cán bộ BCH') + '">'
        : '<div class="v1438-bch-avatar">' + esc(String(person.name || 'B').trim().slice(0,1)) + '</div>';
      const actions = canEdit
        ? '<div class="actions"><button class="actionbtn" type="button" onclick="openBch(\'' + esc(person.id || '') + '\')">Sửa</button><button class="actionbtn danger" type="button" onclick="deleteRecord(\'bch\',\'' + esc(person.id || person.name || '') + '\',\'nhân sự BCH\')">Xóa</button></div>'
        : '';
      return '<article class="v1438-bch-card">' + image + '<div class="v1438-bch-info"><b>' + esc(person.name || 'Chưa cập nhật họ tên') + '</b><span class="pill blue">' + esc(person.position || 'Chưa xác định chức vụ') + '</span><small>' + esc(person.start || '—') + ' – ' + esc(person.end || 'Hiện tại') + '</small>' + actions + '</div></article>';
    };
    const level = (title, list, className) => list.length
      ? '<section class="v1438-bch-level ' + className + '"><h3>' + title + '</h3><div class="v1438-bch-role-grid">' + list.map(makeCard).join('') + '</div></section>'
      : '';

    return pageHead + terms.map(term => {
      const list = people.filter(p => String(p.term || 'Chưa xác định nhiệm kỳ') === term).sort((a,b) => rank(a.position) - rank(b.position) || String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
      const secretaries = list.filter(p => rank(p.position) === 0);
      const deputies = list.filter(p => rank(p.position) === 1);
      const members = list.filter(p => rank(p.position) === 2);
      const other = list.filter(p => rank(p.position) === 3);
      return '<section class="panel v1438-bch-term"><div class="panelhead"><h2>' + esc(term) + '</h2><span class="muted small">' + list.length + ' nhân sự</span></div>' +
        level('BÍ THƯ', secretaries, 'v1438-bch-secretary') +
        level('PHÓ BÍ THƯ', deputies, 'v1438-bch-deputy') +
        level('ỦY VIÊN BAN CHẤP HÀNH', members, 'v1438-bch-members') +
        level('CHỨC DANH KHÁC', other, 'v1438-bch-other') + '</section>';
    }).join('');
  };
  try { bchPage = window.bchPage; } catch (_) {}

  if (!document.getElementById('v1438-mobile-activity-committee-style')) {
    const style = document.createElement('style');
    style.id = 'v1438-mobile-activity-committee-style';
    style.textContent = `
      /* Account permissions: cards on phones, full table on larger screens. */
      .v1438-account-mobile{display:none}
      .v1438-account-card{padding:14px;border:1px solid #dfe7f2;border-radius:14px;background:#fff;box-shadow:0 3px 12px rgba(16,45,84,.05);margin:10px 0;min-width:0}
      .v1438-account-card-head{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;min-width:0;padding-bottom:10px;border-bottom:1px solid #edf1f6}
      .v1438-account-identity{min-width:0;overflow-wrap:anywhere}.v1438-account-identity>b{display:block;font-size:14px;color:#182b49}
      .v1438-account-identity .small{overflow-wrap:anywhere}.v1438-account-role{flex:0 0 auto;font-size:12px;font-weight:750;color:#16478e;background:#edf4ff;padding:5px 9px;border-radius:999px;max-width:46%;white-space:normal;text-align:center}
      .v1438-account-meta{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;padding:12px 0;min-width:0}
      .v1438-account-meta>div{min-width:0;overflow-wrap:anywhere}.v1438-account-meta small{display:block;color:#667085;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px}
      .v1438-account-grants{grid-column:1/-1}.v1438-account-grants .small{display:block;line-height:1.5;overflow-wrap:anywhere}
      .v1438-account-actions,.v1438-account-actions .actions{display:flex;flex-wrap:wrap;gap:7px;min-width:0}
      .v1438-account-actions .actionbtn{min-height:36px;white-space:normal;line-height:1.25}
      .v1438-account-empty{padding:14px;text-align:center;color:#667085}
      /* Permission editor controls remain legible and easy to tap on narrow screens. */
      @media(max-width:760px){
        #content:has(#accountRows) .tablewrap{display:none!important}
        #content .v1438-account-mobile{display:block!important}
        #content .panel:has(.v1438-account-mobile){padding:12px!important}
        #modalForm .permission-grid{grid-template-columns:minmax(0,1fr)!important;max-height:58dvh!important;gap:7px!important;padding:8px!important}
        #modalForm .permission-row{display:grid!important;grid-template-columns:minmax(0,1fr) 124px!important;align-items:center!important;gap:9px!important;padding:8px 5px!important;font-size:12px!important}
        #modalForm .permission-row span{min-width:0!important;line-height:1.35!important;overflow-wrap:anywhere!important}
        #modalForm .permission-row select{width:124px!important;max-width:124px!important;min-height:40px!important;padding:7px 8px!important;font-size:12px!important}
        .v1438-account-card{padding:12px;margin:9px 0}.v1438-account-card-head{gap:8px}
        .v1438-account-actions .actions{gap:6px}.v1438-account-actions .actionbtn{flex:1 1 auto;min-width:calc(50% - 6px)}
      }
      /* BCH cards follow the actual reporting hierarchy. */
      .v1438-bch-term{padding:18px!important;margin-bottom:16px}
      .v1438-bch-level{display:grid;gap:10px;margin:18px 0 22px;min-width:0}
      .v1438-bch-level>h3{margin:0;text-align:center;font-size:12px;letter-spacing:.08em;color:#5a6e89;font-weight:850}
      .v1438-bch-role-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),320px));justify-content:center;gap:12px;min-width:0}
      .v1438-bch-secretary .v1438-bch-role-grid,.v1438-bch-deputy .v1438-bch-role-grid{grid-template-columns:minmax(0,360px)}
      .v1438-bch-card{display:flex;align-items:center;gap:13px;padding:14px;border:1px solid #dce6f3;border-radius:15px;background:linear-gradient(145deg,#fff,#f7faff);min-width:0;box-shadow:0 4px 14px rgba(20,55,100,.05)}
      .v1438-bch-card>img,.v1438-bch-avatar{width:62px;height:62px;flex:0 0 62px;object-fit:cover;border-radius:15px;background:#eaf2ff;color:#004aad;display:grid;place-items:center;font-size:24px;font-weight:800}
      .v1438-bch-info{display:flex;flex-direction:column;align-items:flex-start;gap:7px;min-width:0;flex:1}
      .v1438-bch-info>b{font-size:14px;line-height:1.35;color:#1b2f4e;overflow-wrap:anywhere}
      .v1438-bch-info>small{font-size:11px;color:#667085;overflow-wrap:anywhere}
      .v1438-bch-secretary .v1438-bch-card{border-color:#b7d0f4;box-shadow:0 8px 20px rgba(0,74,173,.09)}
      .v1438-bch-deputy .v1438-bch-card{border-color:#d1def1}
      @media(max-width:760px){
        .v1438-bch-term{padding:13px!important}.v1438-bch-level{margin:16px 0 20px}
        .v1438-bch-role-grid{grid-template-columns:minmax(0,1fr)!important}
        .v1438-bch-secretary .v1438-bch-role-grid,.v1438-bch-deputy .v1438-bch-role-grid{grid-template-columns:minmax(0,1fr)!important}
        .v1438-bch-card{padding:12px}.v1438-bch-card>img,.v1438-bch-avatar{width:56px;height:56px;flex-basis:56px}
      }
      /* Stable answer-choice layout on both touch and desktop displays. */
      #modalRoot .modal.v1415-quiz-modal .v1415-question-card .v1415-quiz-options{display:grid!important;grid-template-columns:minmax(0,1fr)!important;gap:8px!important;width:100%!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-question-card .v1415-quiz-options>label.v1415-quiz-option{display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:flex-start!important;gap:10px!important;width:100%!important;min-height:48px!important;margin:0!important;padding:11px 13px!important;box-sizing:border-box!important;text-align:left!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-question-card .v1415-quiz-options>label.v1415-quiz-option>input[type=radio]{position:static!important;display:inline-block!important;flex:0 0 19px!important;width:19px!important;height:19px!important;min-width:19px!important;min-height:19px!important;margin:0!important;padding:0!important;float:none!important;transform:none!important;justify-self:auto!important;align-self:center!important;accent-color:#004aad!important}
      #modalRoot .modal.v1415-quiz-modal .v1415-question-card .v1415-quiz-options>label.v1415-quiz-option>span{display:block!important;flex:1 1 auto!important;min-width:0!important;margin:0!important;text-align:left!important;line-height:1.45!important;overflow-wrap:anywhere!important}
      @media(max-width:720px){#modalRoot .modal.v1415-quiz-modal .v1415-question-card .v1415-quiz-options>label.v1415-quiz-option{min-height:50px!important;padding:12px!important;font-size:14px!important}}
    `;
    document.head.appendChild(style);
  }
})();
