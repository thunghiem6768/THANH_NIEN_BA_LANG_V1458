/* V1437 — QR điểm danh trực tiếp và phát hành/xác minh giấy chứng nhận.
 * Nguồn dữ liệu chính thức là Node.js server. QR chứng nhận chỉ dùng token C1 do máy chủ ký.
 */
(function () {
  'use strict';
  if (window.__v1437QrCertificateWorkflowLoaded) return;
  window.__v1437QrCertificateWorkflowLoaded = true;

  const escv = v => typeof window.esc === 'function' ? window.esc(v == null ? '' : String(v)) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const allCerts = () => Array.isArray(db.certificates) ? db.certificates : (db.certificates = []);
  const isSecretary = () => String(window.currentRole || currentRole || '') === 'Bí thư';
  const demoMember = () => { try { return typeof window.demoMember === 'function' ? window.demoMember() : null; } catch (_) { return null; } };
  const hasServer = () => !!(window.v1408 && typeof window.v1408.flush === 'function' && typeof window.v1408.publicCertificate === 'function');
  const tokenOf = c => /^C1\.[A-Za-z0-9_-]{1,80}\.[a-f0-9]{20}$/.test(String(c && c.qrToken || '')) ? String(c.qrToken) : '';
  const urlFor = token => window.location.href.split('#')[0] + '#certificate=' + encodeURIComponent(String(token || ''));
  const codeFor = year => 'BL-GCN-' + String(year || new Date().getFullYear()) + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  const statusOf = c => c && (c.revoked || c.status === 'Đã thu hồi') ? 'Đã thu hồi' : String(c && c.status || (c && c.certificateFile ? 'Đã phát hành' : 'Chờ tải bản chứng nhận'));
  const pill = status => '<span class="pill ' + (status === 'Đã phát hành' ? 'green' : status === 'Đã thu hồi' ? 'red' : 'orange') + '">' + escv(status) + '</span>';

  async function flushReload() {
    if (!hasServer()) { if (typeof window.save === 'function') window.save(); return; }
    await window.v1408.flush();
    await window.v1408.refreshMe();
  }
  function certificatePublicFile(c) {
    const f = String(c && c.certificateFile || '');
    if (/^data:application\/pdf;base64,/i.test(f)) return 'PDF';
    if (/^data:image\//i.test(f)) return 'Ảnh';
    if (c && /^application\/pdf$/i.test(c.certificateFileType || '')) return 'PDF';
    if (c && /^image\//i.test(c.certificateFileType || '')) return 'Ảnh';
    return f ? 'Tệp đã tải lên' : 'Chưa tải bản giấy';
  }
  function certCard(c) {
    const status = statusOf(c), token = tokenOf(c), canAdmin = isSecretary();
    const qr = token && status !== 'Đã thu hồi' && typeof window.v1408Qr === 'function'
      ? '<div class="v1437-cert-qr"><img alt="QR xác minh giấy chứng nhận" width="150" height="150" src="' + escv(window.v1408Qr(urlFor(token), 150)) + '"><div><a download="QR-' + escv(c.code || c.id) + '.svg" href="' + escv(window.v1408Qr(urlFor(token), 500)) + '">Tải mã QR</a><br><a href="' + escv(urlFor(token)) + '" target="_blank" rel="noopener">Mở trang xác minh</a><small class="muted">QR do máy chủ ký; giữ nguyên mã khi tải bản chứng nhận lên.</small></div></div>'
      : '<div class="notice">' + (status === 'Đã thu hồi' ? 'Mã xác minh đã bị thu hồi.' : 'Chưa nhận được mã QR ký bởi máy chủ. Hãy kết nối máy chủ và đồng bộ trước khi in QR.') + '</div>';
    const owner = escv(c.memberName || '');
    return '<article class="panel feedpost v1437-cert-card"><div class="panelhead"><div><h2>' + escv(c.title || 'Giấy chứng nhận') + '</h2><p class="muted small">' + owner + ' · ' + escv(c.year || '') + ' · ' + escv(c.recipientType || (c.memberId ? 'Đoàn viên' : 'Người ngoài')) + '</p></div>' + pill(status) + '</div>' +
      '<p class="muted small">Mã chứng nhận: <code>' + escv(c.code || '—') + '</code> · ' + escv(certificatePublicFile(c)) + '</p>' + qr +
      (canAdmin ? '<div class="actions"><button type="button" class="actionbtn" data-v1437-cert-edit="' + escv(c.id) + '">Sửa thông tin</button>' + (status !== 'Đã thu hồi' ? '<button type="button" class="actionbtn" data-v1437-cert-upload="' + escv(c.id) + '">' + (c.certificateFile ? 'Thay bản chứng nhận' : 'Tải bản chứng nhận lên') + '</button><button type="button" class="actionbtn danger" data-v1437-cert-revoke="' + escv(c.id) + '">Thu hồi</button>' : '') + '</div>' : '') + '</article>';
  }

  window.certificatesPage = function () {
    const member = demoMember();
    const rows = isSecretary() ? allCerts() : allCerts().filter(c => member && String(c.memberId || '') === String(member.id));
    const head = typeof window.head === 'function' ? window.head('Giấy chứng nhận điện tử', 'Quản lý bản chứng nhận và mã QR xác minh. Người quét QR chỉ xem đúng giấy chứng nhận đã phát hành.', isSecretary() ? '<button class="btn primary" type="button" id="v1437CertCreate">＋ Tạo giấy chứng nhận</button>' : '') : '<h2>Giấy chứng nhận điện tử</h2>';
    const empty = isSecretary() ? 'Chưa có giấy chứng nhận. Hãy tạo hồ sơ, tải QR, sau đó tải bản giấy đã ký lên để phát hành.' : 'Bạn chưa có giấy chứng nhận được cấp.';
    return head + '<div class="panel"><div class="v1437-cert-intro"><b>Quy trình:</b> Tạo thông tin → nhận QR từ máy chủ → tải/in QR dán lên bản giấy → tải bản giấy đã ký (ảnh/PDF) lên → QR công khai hiển thị đúng bản chứng nhận.</div></div><div class="feed" id="v1437CertList">' + (rows.length ? rows.slice().sort((a,b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).map(certCard).join('') : '<div class="panel empty">' + empty + '</div>') + '</div>';
  };

  window.openCertificate = function (id) {
    if (!isSecretary()) return toast('Chỉ Bí thư được tạo hoặc sửa giấy chứng nhận.');
    const c = allCerts().find(x => String(x.id) === String(id || '')) || {};
    const isEdit = !!c.id;
    const recipientType = c.recipientType || (c.memberId ? 'Đoàn viên' : 'Người ngoài');
    const memberOpts = db.members.map(m => String(m.id) + ' — ' + String(m.name));
    const bchOpts = [...new Set((db.bch || []).map(b => String(b.name || '')).filter(Boolean))];
    const body = selectField('Nhóm người nhận', 'recipientType', ['Đoàn viên','BCH','Người ngoài'], recipientType) +
      selectField('Chọn đoàn viên', 'memberId', memberOpts, c.memberId ? (String(c.memberId) + ' — ' + (db.members.find(m => String(m.id) === String(c.memberId)) || {}).name) : (memberOpts[0] || '')) +
      selectField('Chọn nhân sự BCH', 'bchName', bchOpts, c.recipientType === 'BCH' ? c.memberName : (bchOpts[0] || '')) +
      field('Họ tên người ngoài danh sách', 'externalName', recipientType === 'Người ngoài' ? (c.memberName || '') : '', 'text', false, true) +
      field('Tên giấy chứng nhận', 'title', c.title || '', 'text', true, true) +
      field('Năm cấp', 'year', c.year || String(new Date().getFullYear()), 'number', true) +
      field('Mã chứng nhận (để trống để tự tạo)', 'code', c.code || '', 'text', false, true) +
      '<div class="field full"><small class="muted">Bước này chỉ tạo thông tin và mã QR. Bản scan giấy chứng nhận sẽ được tải lên ở bước tiếp theo. QR chỉ xác minh hợp lệ sau khi bản giấy đã được tải lên và máy chủ ghi nhận phát hành.</small></div>';
    modal(isEdit ? 'Sửa thông tin giấy chứng nhận' : 'Tạo giấy chứng nhận', body, async function (f) {
      const type = String(f.get('recipientType') || '');
      let memberId = '', memberName = '';
      if (type === 'Đoàn viên') {
        const picked = String(f.get('memberId') || ''), split = picked.split(' — ');
        memberId = split[0]; const m = db.members.find(x => String(x.id) === memberId);
        if (!m) return toast('Hãy chọn đoàn viên hợp lệ.'); memberName = m.name;
      } else if (type === 'BCH') {
        memberName = String(f.get('bchName') || '').trim();
        if (!memberName) return toast('Hãy chọn nhân sự BCH.');
        const m = db.members.find(x => String(x.name) === memberName); memberId = m ? String(m.id) : '';
      } else {
        memberName = String(f.get('externalName') || '').trim();
        if (!memberName) return toast('Hãy nhập họ tên người ngoài.');
      }
      const title = String(f.get('title') || '').trim(), year = String(f.get('year') || '').trim();
      if (!title || !/^\d{4}$/.test(year)) return toast('Vui lòng nhập tên giấy chứng nhận và năm cấp hợp lệ.');
      const rec = Object.assign({}, c, { id: c.id || ('GCN-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,7).toUpperCase()), recipientType: type, memberId, memberName, title, year, code: String(f.get('code') || c.code || codeFor(year)), status: c.status || 'Chờ tải bản chứng nhận' });
      if (c.id) Object.assign(c, rec); else allCerts().push(rec);
      if (typeof window.save === 'function') window.save();
      try {
        await flushReload();
        const saved = allCerts().find(x => String(x.id) === String(rec.id));
        if (saved && tokenOf(saved)) { window.render(); window.v1437ShowCertificateQR(saved.id); }
        else { window.render(); toast('Đã lưu hồ sơ. QR chính thức sẽ xuất hiện sau khi máy chủ cấp token.'); }
      } catch (e) { toast('Không đồng bộ được giấy chứng nhận: ' + e.message); }
    }, isEdit ? 'Lưu thông tin' : 'Tạo và cấp mã QR');
    const typeSelect = document.querySelector('#modalForm select[name="recipientType"]');
    if (typeSelect) {
      const sync = function () {
        const v = typeSelect.value;
        const toggle = (name, show) => { const el = document.querySelector('#modalForm [name="' + name + '"]'); if (el && el.closest('.field')) el.closest('.field').classList.toggle('hidden', !show); };
        toggle('memberId', v === 'Đoàn viên'); toggle('bchName', v === 'BCH'); toggle('externalName', v === 'Người ngoài');
      };
      typeSelect.addEventListener('change', sync); sync();
    }
  };

  window.v1437ShowCertificateQR = function (id) {
    const c = allCerts().find(x => String(x.id) === String(id)); if (!c) return toast('Không tìm thấy giấy chứng nhận.');
    const token = tokenOf(c); if (!token || typeof window.v1408Qr !== 'function') return toast('Chưa có QR ký bởi máy chủ. Hãy đồng bộ hoặc kiểm tra kết nối.');
    const url = urlFor(token), qr = window.v1408Qr(url, 300), status = statusOf(c);
    modal('Mã QR giấy chứng nhận', '<div style="text-align:center"><h3>' + escv(c.title) + '</h3><p>' + escv(c.memberName) + ' · ' + escv(c.year) + '</p><img alt="QR xác minh" width="300" height="300" src="' + escv(qr) + '"><p>' + (status === 'Đã phát hành' ? '<span class="pill green">Đã phát hành</span>' : '<span class="pill orange">Chờ tải bản chứng nhận</span>') + '</p><p class="muted small">Bạn có thể tải mã QR và dán lên bản giấy. Khi quét trước lúc phát hành, hệ thống chỉ báo đang chờ, không xác nhận giấy chứng nhận hợp lệ.</p><a class="btn primary" download="QR-' + escv(c.code || c.id) + '.svg" href="' + escv(window.v1408Qr(url, 700)) + '">Tải mã QR chất lượng cao</a></div>', function () { closeModal(); }, 'Đóng');
  };

  async function readCertificateFile(file) {
    if (!file) throw new Error('Chưa chọn tệp.');
    if (file.size > 10 * 1024 * 1024) throw new Error('Tệp vượt quá 10 MB. Hãy nén hoặc xuất PDF dung lượng nhỏ hơn.');
    const ext = String(file.name || '').split('.').pop().toLowerCase();
    const mimeByExt = { pdf:'application/pdf', jpg:'image/jpeg', jpeg:'image/jpeg', png:'image/png', webp:'image/webp' };
    let mime = String(file.type || '').toLowerCase();
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(mime) && mimeByExt[ext]) mime = mimeByExt[ext];
    if (!['application/pdf','image/jpeg','image/png','image/webp'].includes(mime)) throw new Error('Chỉ nhận PDF, JPG, PNG hoặc WEBP.');
    const data = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result || '')); reader.onerror = () => reject(new Error('Không đọc được tệp.')); reader.readAsDataURL(file); });
    return data.replace(/^data:[^;]+;base64,/i, 'data:' + mime + ';base64,');
  }

  window.v1437UploadCertificate = function (id) {
    if (!isSecretary()) return toast('Chỉ Bí thư được tải bản giấy chứng nhận lên.');
    const c = allCerts().find(x => String(x.id) === String(id)); if (!c || statusOf(c) === 'Đã thu hồi') return toast('Không tìm thấy giấy chứng nhận hoặc giấy đã bị thu hồi.');
    const body = '<div class="field full"><label>Chọn bản giấy đã ký (PDF/JPG/PNG/WEBP) *</label><input type="file" name="certificateDocument" accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png,.webp" required><small class="muted">Tối đa 10 MB. Hệ thống giữ nguyên độ phân giải để bản scan dễ đọc; máy chủ kiểm tra loại tệp và chữ ký định dạng.</small></div>' +
      '<div class="notice">QR đã tạo ở bước trước sẽ giữ nguyên. Sau khi tải bản giấy lên và lưu thành công, máy chủ tự chuyển trạng thái sang <b>Đã phát hành</b>.</div>';
    modal('Tải bản giấy chứng nhận lên', body, async function (f) {
      const file = f.get('certificateDocument');
      try {
        const data = await readCertificateFile(file);
        const current = allCerts().find(x => String(x.id) === String(id)); if (!current) throw new Error('Giấy chứng nhận không còn trong danh sách.');
        current.certificateFile = data; current.certificateFileName = String(file.name || 'Giay-chung-nhan').replace(/[\\/]/g, '-'); current.certificateFileType = data.slice(5, data.indexOf(';'));
        if (typeof window.save === 'function') window.save();
        await flushReload();
        const saved = allCerts().find(x => String(x.id) === String(id));
        closeModal(); window.render();
        if (saved && statusOf(saved) === 'Đã phát hành') toast('Đã tải bản chứng nhận lên và phát hành QR xác minh.');
        else toast('Đã lưu tệp nhưng máy chủ chưa xác nhận phát hành. Hãy kiểm tra lại kết nối.');
      } catch (e) { toast('Không tải được bản chứng nhận: ' + e.message); }
    }, 'Tải lên và phát hành');
  };

  window.v1437RevokeCertificate = async function (id) {
    if (!isSecretary()) return toast('Chỉ Bí thư được thu hồi giấy chứng nhận.');
    const c = allCerts().find(x => String(x.id) === String(id)); if (!c || statusOf(c) === 'Đã thu hồi') return;
    const reason = prompt('Nhập lý do thu hồi giấy chứng nhận ' + (c.code || c.id) + ':');
    if (reason === null) return; if (!String(reason).trim()) return toast('Phải ghi rõ lý do thu hồi.');
    c.revoked = true; c.revocationReason = String(reason).trim();
    if (typeof window.save === 'function') window.save();
    try { await flushReload(); window.render(); toast('Đã thu hồi mã xác minh. QR cũ không còn hợp lệ.'); }
    catch (e) { toast('Không thu hồi được: ' + e.message); }
  };

  window.v1407CertToken = function (c) { return tokenOf(c); };
  window.renderPublicCertificate = function (code) {
    document.body.classList.add('cert-public');
    document.querySelectorAll('#nav button,.sidebar,.topbar,.footer').forEach(el => { el.style.display = 'none'; });
    const crumb = document.querySelector('#crumb'); if (crumb) crumb.textContent = 'Xác minh giấy chứng nhận';
    const content = document.querySelector('#content'); if (!content) return;
    const header = '<div class="publichero"><div><div class="eyebrow">CHI ĐOÀN THÔN BA LĂNG</div><h2>Xác minh giấy chứng nhận</h2><p>Quét mã QR để xem bản chứng nhận đã được Chi đoàn phát hành.</p></div></div>';
    content.innerHTML = header + '<div class="panel">Đang xác minh mã QR…</div>';
    if (!hasServer()) { content.innerHTML = header + '<div class="panel notice">Không thể xác minh giấy chứng nhận ở chế độ xem trước. Hãy mở đường dẫn trên máy chủ chính thức.</div>'; return; }
    window.v1408.publicCertificate(String(code || '')).then(function (r) {
      if (!content.isConnected) return;
      if (!r.valid) {
        const message = r.reason === 'revoked' ? 'Giấy chứng nhận này đã bị thu hồi; mã QR không còn hiệu lực.' : r.reason === 'pending' ? 'QR đã được tạo nhưng bản giấy chưa được tải lên hoặc chưa phát hành. Vui lòng liên hệ Chi đoàn.' : 'Không tìm thấy giấy chứng nhận hoặc mã QR không hợp lệ.';
        content.innerHTML = header + '<div class="panel"><h2>Chưa thể xác minh</h2><p>' + escv(message) + '</p></div>';
        return;
      }
      let fileHtml = '';
      if (r.documentType === 'application/pdf') {
        fileHtml = '<div class="v1437-public-document"><iframe title="Bản giấy chứng nhận" src="' + escv(r.document) + '#toolbar=0&navpanes=0&scrollbar=1" loading="eager" referrerpolicy="no-referrer"></iframe><p class="muted small">Nếu trình duyệt không hiển thị PDF trực tiếp, hãy mở bằng trình đọc PDF trên thiết bị.</p></div>';
      } else if (/^image\/(png|jpeg|webp)$/.test(String(r.documentType || ''))) {
        fileHtml = '<div class="v1437-public-document"><img src="' + escv(r.document) + '" alt="Bản giấy chứng nhận đã phát hành" draggable="false" oncontextmenu="return false"></div>';
      }
      content.innerHTML = header + '<article class="panel v1437-public-cert"><div class="v1437-cert-verified">✓ Đã xác minh bởi máy chủ Chi đoàn</div><h2>' + escv(r.title) + '</h2><p><b>Người được chứng nhận:</b> ' + escv(r.memberName) + '</p><p><b>Năm cấp:</b> ' + escv(r.year) + '</p><p><b>Mã chứng nhận:</b> <code>' + escv(r.code) + '</code></p>' + fileHtml + '</article>';
    }).catch(function () { if (content.isConnected) content.innerHTML = header + '<div class="panel">Không kết nối được máy chủ để xác minh. Vui lòng thử lại.</div>'; });
  };

  document.addEventListener('click', function (event) {
    const btn = event.target && event.target.closest ? event.target.closest('[data-v1437-cert-edit],[data-v1437-cert-upload],[data-v1437-cert-revoke]') : null;
    if (!btn) return;
    if (btn.hasAttribute('data-v1437-cert-edit')) window.openCertificate(btn.getAttribute('data-v1437-cert-edit'));
    else if (btn.hasAttribute('data-v1437-cert-upload')) window.v1437UploadCertificate(btn.getAttribute('data-v1437-cert-upload'));
    else if (btn.hasAttribute('data-v1437-cert-revoke')) window.v1437RevokeCertificate(btn.getAttribute('data-v1437-cert-revoke'));
  });
  document.addEventListener('click', function (event) {
    if (event.target && event.target.id === 'v1437CertCreate') window.openCertificate('');
  });

  if (!document.getElementById('v1437-qr-cert-style')) {
    const style = document.createElement('style'); style.id = 'v1437-qr-cert-style';
    style.textContent = '.v1437-cert-intro{padding:12px;border-radius:10px;background:#f2f6ff;color:#23436d}.v1437-cert-qr{display:flex;gap:14px;align-items:center;flex-wrap:wrap;margin:12px 0;padding:12px;border:1px solid #dbe5f3;border-radius:12px}.v1437-cert-qr img{width:150px;height:150px;object-fit:contain;background:#fff}.v1437-cert-qr a{display:inline-block;margin:4px 0;font-weight:700}.v1437-cert-qr small{display:block;max-width:250px;margin-top:5px}.v1437-cert-card .panelhead{align-items:flex-start}.v1437-public-cert{max-width:980px;margin:14px auto}.v1437-cert-verified{color:#167548;font-weight:700;margin-bottom:12px}.v1437-public-document{margin:16px 0;text-align:center;background:#f4f6f9;border-radius:10px;overflow:hidden}.v1437-public-document img{display:block;max-width:100%;max-height:82vh;margin:auto;object-fit:contain}.v1437-public-document iframe{display:block;width:100%;height:78vh;min-height:520px;border:0;background:#fff}.cert-public .layout{display:block!important}.cert-public #content{margin:0 auto!important;max-width:1100px;padding:12px!important}.cert-public .sidebar,.cert-public .topbar,.cert-public .footer{display:none!important}@media(max-width:640px){.v1437-cert-qr{justify-content:center}.v1437-cert-qr>div{width:100%}.v1437-public-document iframe{height:72vh;min-height:420px}}';
    document.head.appendChild(style);
  }
})();
