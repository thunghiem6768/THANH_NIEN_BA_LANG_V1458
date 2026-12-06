/* V1436 — Một hoạt động có nhiều buổi; mỗi buổi có danh sách, điểm danh và QR riêng.
 * Giữ tương thích dữ liệu cũ: buổi mặc định được tạo bởi máy chủ khi lưu hoạt động.
 */
(function () {
  'use strict';
  if (window.__v1436ActivitySessionsLoaded) return;
  window.__v1436ActivitySessionsLoaded = true;

  const $ = s => document.querySelector(s);
  const escv = v => typeof window.esc === 'function' ? window.esc(v == null ? '' : String(v)) : String(v == null ? '' : v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const arr = key => Array.isArray(db[key]) ? db[key] : (db[key] = []);
  const REG = 'Đoàn viên, thanh niên đăng ký tham gia';
  const ASSIGNED = 'Đoàn viên, thanh niên được phân công';
  const SESSION_MODES = ['Theo hoạt động','Toàn thể đoàn viên, thanh niên',ASSIGNED,REG];
  const role = () => String(window.currentRole || currentRole || '');
  const member = () => {
    try {
      if (typeof window.resolveCurrentProfileMember === 'function') {
        const linked = window.resolveCurrentProfileMember();
        if (linked) return linked;
      }
      return typeof window.demoMember === 'function' ? window.demoMember() : null;
    } catch (_) { return null; }
  };
  const secretary = () => role() === 'Bí thư';
  const canManage = () => secretary() || (typeof window.can === 'function' && window.can('activities_edit'));
  const canTakeAttendance = () => secretary() || (['Phó Bí thư','Ủy viên BCH'].includes(role()) && typeof window.can === 'function' && window.can('attendance_edit'));
  const iso = () => new Date().toISOString();
  const idPart = () => Date.now().toString(36) + Math.random().toString(36).slice(2,7);
  const activityById = id => arr('activities').find(a => String(a.id) === String(id));
  const sessionsFor = aid => arr('sessions').filter(s => String(s.activityId) === String(aid)).sort((a,b) => String(a.date||'').localeCompare(String(b.date||'')) || String(a.start||'').localeCompare(String(b.start||'')));
  const isEnded = a => !!a && (['Đã kết thúc','Đã hủy'].includes(String(a.status||'')) || !!a.endedAt);
  const isSessionClosed = (s,a) => !s || !a || ['Đã hủy','Đã kết thúc','Đã khóa'].includes(String(s.status||'')) || isEnded(a) || !!s.cancelledAt;
  const modeOf = (s,a) => String(s && s.requiredMode || 'Theo hoạt động') === 'Theo hoạt động' ? String(a && a.requiredMode || 'Toàn thể đoàn viên, thanh niên') : String(s.requiredMode);
  const inheritsActivity = (s,a) => String(s && s.requiredMode || 'Theo hoạt động') === 'Theo hoạt động';
  function memberCanAttend(m) {
    if (!m) return false;
    const normalize = v => String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[đĐ]/g,'d').toLowerCase().trim();
    const status=normalize(m.status), kind=normalize(m.kind);
    return !['truong thanh doan','khong con sinh hoat','chuyen sinh hoat'].some(x=>status===x||status.includes(x)) && kind!=='da truong thanh doan';
  }
  function eligible(s,a,mid) {
    const mode = modeOf(s,a), inherit = inheritsActivity(s,a), key = String(mid||'');
    const m = arr('members').find(x=>String(x.id)===key); if(!memberCanAttend(m))return false;
    if (mode === 'Toàn thể đoàn viên, thanh niên') return true;
    if (mode === ASSIGNED) return (inherit ? (a.requiredMembers||[]) : (s.requiredMembers||[])).some(x => String(x) === key);
    if (mode === REG) return String(((inherit ? a.attendees : s.attendees)||{})[key]||'') === 'Đăng ký tham gia';
    return false;
  }
  function canRespondToSession(s,a,m) {
    if (!m || !['Đoàn viên','Phó Bí thư','Ủy viên BCH'].includes(role()) || !memberCanAttend(m)) return false;
    const mode = modeOf(s,a), mid = String(m.id);
    if (mode === REG || mode === 'Toàn thể đoàn viên, thanh niên') return true;
    if (mode === ASSIGNED) return (inheritsActivity(s,a) ? (a.requiredMembers||[]) : (s.requiredMembers||[])).some(x=>String(x)===mid);
    return false;
  }
  function responseSource(s,a) { return inheritsActivity(s,a) && String(a.requiredMode||'') === REG ? a : s; }
  function localDefaultSession(a) {
    if (!a || !a.date) return null;
    const start = String(a.time || '08:00').slice(0,5), rawEnd = String(a.endTime || a.time || '09:00').slice(0,5);
    const end = rawEnd > start ? rawEnd : String(Math.min(23, Number(start.slice(0,2))+1)).padStart(2,'0') + ':' + start.slice(3,5);
    const sid = 'SES_' + String(a.id) + '_' + idPart();
    return { id:sid, activityId:String(a.id), title:'Buổi 1', date:String(a.date).slice(0,10), start, end, place:a.place||'', openBefore:30, openAfter:60, requiredMode:'Theo hoạt động', requiredMembers:[], attendees:{}, responseNotes:{}, status:'Dự kiến', createdFrom:'local-v1436', syncActivitySchedule:true };
  }
  async function refreshFromServer() {
    if (window.v1408 && typeof window.v1408.flush === 'function') {
      await window.v1408.flush();
      if (typeof window.v1408.loadSnapshot === 'function') await window.v1408.loadSnapshot();
    }
  }
  async function persistAndVerify(id, collection, fields) {
    const before = arr(collection).find(x => String(x.id) === String(id));
    const expected = before ? JSON.parse(JSON.stringify(before)) : null;
    if (typeof window.save === 'function') window.save();
    if (window.v1408 && typeof window.v1408.flush === 'function') {
      await window.v1408.flush();
      if (typeof window.v1408.loadSnapshot === 'function') await window.v1408.loadSnapshot();
      const actual = arr(collection).find(x => String(x.id) === String(id));
      if (!actual || (fields || []).some(k => JSON.stringify(actual[k] === undefined ? null : actual[k]) !== JSON.stringify(expected && expected[k] === undefined ? null : expected && expected[k]))) {
        throw new Error('Máy chủ chưa chấp nhận thay đổi. Vui lòng kiểm tra quyền hoặc tải lại dữ liệu.');
      }
    }
  }
  async function ensureSessions(a) {
    await refreshFromServer();
    let list = sessionsFor(a.id);
    if (!list.length && canManage()) {
      const rec = localDefaultSession(a);
      if (rec) { arr('sessions').push(rec); await persistAndVerify(rec.id,'sessions'); list = sessionsFor(a.id); }
    }
    return list;
  }
  function dateText(v) {
    if (!v) return 'Chưa có ngày';
    const p = String(v).slice(0,10).split('-');
    return p.length === 3 ? p[2]+'/'+p[1]+'/'+p[0] : String(v);
  }
  function statusPill(s) {
    const status = String(s.status || 'Dự kiến');
    const cls = status === 'Đã hủy' ? 'red' : status === 'Đã kết thúc' || status === 'Đã khóa' ? 'gray' : 'green';
    return '<span class="pill '+cls+'">'+escv(status)+'</span>';
  }
  function activityHeading(a) {
    return '<div class="field full"><b>'+escv(a.name||'Hoạt động')+'</b><div class="muted small">'+escv(a.place||'')+' · '+dateText(a.date)+'</div></div>';
  }
  function sessionCard(s,a,isManager,m) {
    const my = m ? responseSource(s,a) : null;
    const response = my ? String((my.attendees||{})[m.id]||'Chưa phản hồi') : '';
    const canRespond = canRespondToSession(s,a,m) && !isSessionClosed(s,a) && !registrationClosedForSession(s,a);
    let actions = '';
    if (isManager) {
      actions += '<button type="button" class="actionbtn" data-action="qr" data-id="'+escv(s.id)+'">Hiện QR buổi này</button>';
      actions += '<button type="button" class="actionbtn" data-action="edit" data-id="'+escv(s.id)+'">Sửa buổi</button>';
      actions += s.status === 'Đã hủy'
        ? '<button type="button" class="actionbtn" data-action="reopen" data-id="'+escv(s.id)+'">Khôi phục buổi</button>'
        : '<button type="button" class="actionbtn danger" data-action="cancel" data-id="'+escv(s.id)+'">Hủy buổi</button>';
    }
    if (canRespond) {
      actions += '<button type="button" class="actionbtn" data-action="register" data-id="'+escv(s.id)+'" '+(response==='Đăng ký tham gia'?'disabled':'')+'>'+(response==='Đăng ký tham gia'?'✓ Đã đăng ký':'Đăng ký buổi này')+'</button>';
      actions += '<button type="button" class="actionbtn" data-action="busy" data-id="'+escv(s.id)+'">'+(response==='Bận không tham gia'?'Sửa báo bận':'Báo bận buổi này')+'</button>';
    }
    const source = my && m ? String((my.attendees||{})[m.id] || 'Chưa phản hồi') : (eligible(s,a,m && m.id) ? 'Thuộc diện tham gia' : 'Không thuộc diện tham gia');
    return '<section class="panel" style="margin:10px 0;padding:12px" data-session-card="'+escv(s.id)+'"><div style="display:flex;gap:8px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap"><div><b>'+escv(s.title||'Buổi hoạt động')+'</b><div class="muted small">'+dateText(s.date)+' · '+escv(s.start||'')+'–'+escv(s.end||'')+' · '+escv(s.place||a.place||'')+'</div></div>'+statusPill(s)+'</div><div class="muted small" style="margin:8px 0">Thành phần: '+escv(modeOf(s,a))+(m?' · Phản hồi: '+escv(source):'')+'</div><div class="actions">'+actions+'</div></section>';
  }
  function registrationClosedForSession(s,a) {
    const closeAt = s.registrationEndAt || (inheritsActivity(s,a) ? a.registrationEndAt : '');
    if (closeAt) { const t = Date.parse(closeAt); if (Number.isFinite(t) && Date.now() > t) return true; }
    return false;
  }
  function openSessionList(aid) {
    const a = activityById(aid); if (!a) return toast('Không tìm thấy hoạt động.');
    (async function () {
      try {
        const isManager = canManage(), m = member();
        let list = await ensureSessions(a);
        const body = activityHeading(a) + (isManager ? '<p class="muted small">Mỗi buổi có QR riêng. QR chỉ ghi nhận cho đúng buổi, không dùng chung giữa các buổi.</p>' : '<p class="muted small">Bạn theo dõi lịch từng buổi. Đăng ký hoặc báo bận được ghi nhận riêng theo cấu hình của buổi.</p>') +
          (list.length ? list.map(s=>sessionCard(s,a,isManager,m)).join('') : '<div class="notice">Hoạt động này chưa có buổi hợp lệ. Vui lòng liên hệ Bí thư để bổ sung ngày và giờ.</div>') +
          (isManager ? '<div class="actions" style="margin-top:12px"><button type="button" class="btn primary" data-action="add">＋ Thêm buổi</button><button type="button" class="btn" data-action="summary">Tổng hợp toàn hoạt động</button></div>' : '');
        window.modal('Hoạt động → Buổi → QR', body, function(){ window.closeModal(); }, 'Đóng');
        const form = $('#modalForm'); if (!form) return;
        form.addEventListener('click', async function(e) {
          const button = e.target.closest('button[data-action]'); if (!button) return;
          const action = button.getAttribute('data-action'), sid = button.getAttribute('data-id');
          if (action === 'add') { window.closeModal(); return openSessionForm(a.id,''); }
          if (action === 'summary') { window.closeModal(); return window.v1408 && window.v1408.showAttendanceSummary ? window.v1408.showAttendanceSummary(a.id) : toast('Tổng hợp điểm danh cần kết nối máy chủ.'); }
          const session = sessionsFor(a.id).find(x=>String(x.id)===String(sid)); if (!session) return toast('Không tìm thấy buổi.');
          if (action === 'qr') { window.closeModal(); return window.v1408 && window.v1408.showSessionQR ? window.v1408.showSessionQR(sid) : toast('QR điểm danh cần kết nối máy chủ Node.js.'); }
          if (action === 'edit') { window.closeModal(); return openSessionForm(a.id,sid); }
          if (action === 'cancel' || action === 'reopen') {
            if (!isManager) return;
            let reason = '';
            if (action === 'cancel') { reason = window.prompt('Lý do hủy buổi (bắt buộc):',''); if (!String(reason||'').trim()) return toast('Chưa nhập lý do hủy buổi.'); if (!window.confirm('Xác nhận hủy buổi này? Lịch sử điểm danh sẽ được giữ nguyên.')) return; session.status='Đã hủy'; session.cancelledAt=iso(); session.cancelReason=String(reason).trim(); }
            else { if (!window.confirm('Khôi phục buổi này? QR chỉ dùng lại trong khung giờ hợp lệ.')) return; session.status='Dự kiến'; delete session.cancelledAt; delete session.cancelReason; }
            await persistAndVerify(sid,'sessions',['status','cancelledAt','cancelReason']); window.closeModal(); return openSessionList(a.id);
          }
          if (action === 'register') return updateSessionResponse(a,session,'Đăng ký tham gia','');
          if (action === 'busy') return openBusyForm(a,session);
        });
      } catch (e) { toast('Không mở được danh sách buổi: '+e.message); }
    })();
  }
  function openSessionForm(aid,sid) {
    const a = activityById(aid); if (!a || !canManage()) return toast('Bạn không có quyền quản lý buổi hoạt động.');
    const old = sid ? arr('sessions').find(x=>String(x.id)===String(sid)) : null;
    const selected = new Set((old && old.requiredMembers || []).map(String));
    const members = arr('members').filter(memberCanAttend);
    const memberOpts = members.map(m=>'<option value="'+escv(m.id)+'" '+(selected.has(String(m.id))?'selected':'')+'>'+escv(m.name)+' · '+escv(m.id)+'</option>').join('');
    const mode = old && old.requiredMode || 'Theo hoạt động';
    const body = '<div class="field full"><label>Tên buổi</label><input name="title" required maxlength="160" value="'+escv(old?.title || ('Buổi '+(sessionsFor(aid).length+1)))+'"></div>'+
      '<div class="formgrid"><div class="field"><label>Ngày</label><input name="date" type="date" required value="'+escv(old?.date || a.date || '')+'"></div><div class="field"><label>Địa điểm</label><input name="place" value="'+escv(old?.place || a.place || '')+'"></div><div class="field"><label>Giờ bắt đầu</label><input name="start" type="time" required value="'+escv(old?.start || a.time || '08:00')+'"></div><div class="field"><label>Giờ kết thúc</label><input name="end" type="time" required value="'+escv(old?.end || a.endTime || '09:00')+'"></div></div>'+
      '<div class="field full"><label>Thành phần tham gia buổi này</label><select name="requiredMode"><option '+(mode==='Theo hoạt động'?'selected':'')+'>Theo hoạt động</option><option '+(mode==='Toàn thể đoàn viên, thanh niên'?'selected':'')+'>Toàn thể đoàn viên, thanh niên</option><option value="'+ASSIGNED+'" '+(mode===ASSIGNED?'selected':'')+'>'+ASSIGNED+'</option><option value="'+REG+'" '+(mode===REG?'selected':'')+'>'+REG+'</option></select><small class="muted">“Theo hoạt động” kế thừa danh sách/đăng ký của hoạt động. Muốn đăng ký riêng từng buổi, chọn “Đoàn viên, thanh niên đăng ký tham gia”.</small></div>'+
      '<div class="field full"><label>Chọn đoàn viên được phân công (chỉ áp dụng khi chọn chế độ phân công)</label><select name="requiredMembers" multiple size="6" style="width:100%;min-height:120px">'+memberOpts+'</select><small class="muted">Giữ Ctrl trên máy tính hoặc chạm để chọn nhiều người; danh sách rỗng sẽ không được tự hiểu là toàn Chi đoàn.</small></div>'+
      '<div class="formgrid"><div class="field"><label>Mở điểm danh trước (phút)</label><input name="openBefore" type="number" min="0" max="1440" value="'+escv(old?.openBefore ?? 30)+'"></div><div class="field"><label>Đóng điểm danh sau giờ kết thúc (phút)</label><input name="openAfter" type="number" min="0" max="1440" value="'+escv(old?.openAfter ?? 60)+'"></div></div>'+
      (old ? '<div class="notice">Sửa lịch buổi không xóa các bản ghi điểm danh đã có. QR của buổi vẫn là QR riêng theo mã buổi.</div>' : '');
    window.modal(old?'Sửa buổi hoạt động':'Thêm buổi hoạt động',body,async function(form){
      const title=String(form.get('title')||'').trim(), date=String(form.get('date')||''), start=String(form.get('start')||''), end=String(form.get('end')||''), requiredMode=String(form.get('requiredMode')||'Theo hoạt động');
      if(!title||!date||!start||!end||end<=start)return toast('Vui lòng kiểm tra tên, ngày và giờ. Giờ kết thúc phải sau giờ bắt đầu.');
      const requiredMembers=form.getAll('requiredMembers').map(String);
      if(requiredMode===ASSIGNED && !requiredMembers.length)return toast('Chế độ phân công phải chọn ít nhất một đoàn viên.');
      let rec=old || {id:'SES_'+idPart(),activityId:String(aid),attendees:{},responseNotes:{},status:'Dự kiến'};
      Object.assign(rec,{title,date,start,end,place:String(form.get('place')||'').trim(),requiredMode,requiredMembers:requiredMode===ASSIGNED?requiredMembers:[],openBefore:Math.max(0,Math.min(1440,Number(form.get('openBefore')||30))),openAfter:Math.max(0,Math.min(1440,Number(form.get('openAfter')||60))),syncActivitySchedule:false});
      if(!old)arr('sessions').push(rec);
      try { await persistAndVerify(rec.id,'sessions',['title','date','start','end','place','requiredMode','requiredMembers','openBefore','openAfter','syncActivitySchedule']); window.closeModal(); openSessionList(aid); }
      catch(e){ toast('Không lưu được buổi: '+e.message); }
    });
  }
  function openBusyForm(a,s) {
    const m=member(); if(!m)return toast('Tài khoản chưa liên kết hồ sơ đoàn viên.');
    const source=responseSource(s,a), oldReason=String((source.responseNotes||{})[m.id]||'');
    const body='<div class="field full"><b>'+escv(a.name)+' · '+escv(s.title)+'</b><div class="muted small">'+dateText(s.date)+' · '+escv(s.start||'')+'–'+escv(s.end||'')+'</div></div><div class="field full"><label>Lý do bận (bắt buộc)</label><textarea name="reason" rows="4" required>'+escv(oldReason)+'</textarea></div><div class="notice">Yêu cầu sẽ được gửi đến Bí thư trước. Bí thư tiếp nhận rồi phân công người xử lý.</div>';
    window.modal('Báo bận buổi hoạt động',body,async function(form){const reason=String(form.get('reason')||'').trim();if(!reason)return toast('Vui lòng ghi rõ lý do bận.');await updateSessionResponse(a,s,'Bận không tham gia',reason,true);},'Gửi báo bận');
  }
  async function updateSessionResponse(a,s,response,reason,closeAfter) {
    const m=member(); if(!m)return toast('Tài khoản chưa liên kết hồ sơ đoàn viên.');
    if(isSessionClosed(s,a)||registrationClosedForSession(s,a))return toast('Buổi đã khóa đăng ký/phản hồi.');
    if(!canRespondToSession(s,a,m))return toast('Bạn không thuộc thành phần được phản hồi buổi này.');
    const source=responseSource(s,a), mid=String(m.id), oldResponse=String((source.attendees||{})[mid]||'');
    const oldReason=String((source.responseNotes||{})[mid]||'');
    source.attendees=source.attendees||{}; source.responseNotes=source.responseNotes||{};
    source.attendees[mid]=response;
    if(response==='Bận không tham gia')source.responseNotes[mid]=reason;else delete source.responseNotes[mid];
    if(!Array.isArray(db.requests))db.requests=[];
    const scoped = inheritsActivity(s,a) && String(a.requiredMode||'')===REG;
    const match = r => String(r.memberId||'')===mid && String(r.type||'')==='Báo bận khi đăng ký hoạt động' && String(r.activityId||'')===String(a.id) && (scoped ? !r.sessionId : String(r.sessionId||'')===String(s.id));
    let pending=db.requests.find(r=>match(r)&&['Chờ duyệt','Chờ tiếp nhận','Chờ bổ sung'].includes(String(r.status||'')));
    if(response==='Bận không tham gia'){
      if(pending){pending.reason=reason;pending.createdAt=pending.createdAt||iso();}
      else db.requests.push({id:'RQ-SES-'+idPart(),memberId:mid,memberName:m.name,activityId:a.id,activityName:a.name,sessionId:scoped?'':s.id,sessionName:scoped?'':s.title,type:'Báo bận khi đăng ký hoạt động',reason,status:'Chờ duyệt',createdAt:iso(),requester:m.name});
    } else if(pending){pending.status='Đã rút lại';pending.withdrawnAt=iso();pending.withdrawnBy=m.name;}
    if(typeof window.save==='function')window.save();
    try {
      if(window.v1408&&window.v1408.flush){await window.v1408.flush();await window.v1408.loadSnapshot();}
      const verifiedSource=responseSource(sessionsFor(a.id).find(x=>String(x.id)===String(s.id))||s,activityById(a.id));
      if(String((verifiedSource.attendees||{})[mid]||'')!==response || (response==='Bận không tham gia' && String((verifiedSource.responseNotes||{})[mid]||'').trim()!==reason)) throw new Error('Máy chủ chưa chấp nhận phản hồi của buổi. Vui lòng kiểm tra quyền hoặc thời hạn đăng ký.');
      if(response==='Bận không tham gia' && !db.requests.some(r=>String(r.memberId||'')===mid && String(r.type||'')==='Báo bận khi đăng ký hoạt động' && String(r.activityId||'')===String(a.id) && (scoped ? !r.sessionId : String(r.sessionId||'')===String(s.id)) && ['Chờ duyệt','Chờ tiếp nhận','Chờ bổ sung'].includes(String(r.status||'')))) throw new Error('Phản hồi đã lưu nhưng yêu cầu báo bận chưa được ghi nhận. Hãy liên hệ Bí thư.');
      if(response==='Bận không tham gia')toast(oldResponse==='Bận không tham gia'?'Đã cập nhật lý do báo bận cho buổi.':'Đã gửi báo bận buổi này đến Bí thư.');
      else toast(oldResponse==='Bận không tham gia'?'Đã rút báo bận và đăng ký lại buổi.':'Đã đăng ký tham gia buổi.');
      if(closeAfter||$('#modalRoot .modal'))window.closeModal();
      openSessionList(a.id);
    } catch(e){toast('Không đồng bộ được phản hồi: '+e.message);}
  }

  window.openActivitySessions = openSessionList;
  window.manageActivitySessions = openSessionList;
  window.showActivityQR = function (activityId) { return openSessionList(activityId); };
  window.openQrAttendance = function (activityId) {
    if(activityId)return openSessionList(activityId);
    if(!canManage())return toast('Bạn chưa được cấp quyền quản lý điểm danh QR.');
    const activities=arr('activities'); if(!activities.length)return toast('Chưa có hoạt động nào.');
    const body='<div class="field full"><label>Chọn hoạt động</label><select name="activityId" required>'+activities.map(a=>'<option value="'+escv(a.id)+'">'+escv(a.name)+' · '+dateText(a.date)+'</option>').join('')+'</select></div><div class="notice">Sau khi chọn hoạt động, hệ thống sẽ mở danh sách buổi. Mỗi buổi có một mã QR riêng.</div>';
    window.modal('Chọn hoạt động để quản lý QR',body,function(f){window.closeModal();openSessionList(String(f.get('activityId')||''));},'Mở các buổi');
  };
  window.scanActivityQR = function () { window.modal('Quét QR điểm danh','<div class="notice">Mở Camera điện thoại và quét mã QR của <b>đúng buổi hoạt động</b>. Đăng nhập tài khoản đoàn viên trước hoặc đăng nhập khi hệ thống yêu cầu. Mỗi QR chỉ ghi nhận một lần cho một buổi.</div>',function(){window.closeModal();},'Đóng'); };

  // Add the explicit Hoạt động → Buổi entry to the activity list for both staff and members.
  const priorActivitiesPage = window.activitiesPage;
  if (typeof priorActivitiesPage === 'function') {
    window.activitiesPage = function () {
      let html = priorActivitiesPage.apply(this, arguments);
      return html.replace(/(<button\b[^>]*onclick="viewActivityInfo\('([^']+)'\)"[^>]*>Xem<\/button>)/g, function (all, button, id) {
        const label = canManage() ? 'Buổi & QR' : 'Các buổi & phản hồi';
        return button + ' <button type="button" class="actionbtn" data-open-sessions="' + id + '" onclick="openActivitySessions(this.dataset.openSessions)">' + label + '</button>';
      });
    };
  }

  // Session-aware attendance workflow for the Secretary's roster. Each record key includes sessionId.
  const priorAttendancePage = window.attendancePage;
  window.attendancePage = function () {
    let html = typeof priorAttendancePage === 'function' ? priorAttendancePage.apply(this, arguments) : '';
    if (canTakeAttendance()) {
      html = html.replace(/(<select id="attendanceActivity"[\s\S]*?<\/select>)/, function (m) {
        return m.replace('onchange="renderAttendanceRows()"','onchange="v1436RefreshAttendanceSession();renderAttendanceRows()"') + '<select id="attendanceSession" onchange="renderAttendanceRows()" aria-label="Chọn buổi điểm danh"></select>';
      });
      html = html.replace('Bí thư xem và quản lý danh sách điểm danh toàn Chi đoàn. Tìm nhanh hoạt động theo tên hoặc sổ ghi.','Chọn hoạt động, sau đó chọn buổi cụ thể để điểm danh. Mỗi buổi có bảng điểm danh độc lập.');
    } else if (['Đoàn viên','Ủy viên BCH','Phó Bí thư'].includes(role())) {
      html = html.replace('<th>Hoạt động</th><th>Ngày</th>','<th>Hoạt động</th><th>Buổi</th><th>Ngày</th>');
    }
    return html;
  };
  window.v1436RefreshAttendanceSession = function () {
    const aid=$('#attendanceActivity')?.value, sel=$('#attendanceSession'); if(!sel)return;
    const old=sel.value, list=sessionsFor(aid);
    sel.innerHTML=list.map(s=>'<option value="'+escv(s.id)+'">'+escv(s.title)+' · '+dateText(s.date)+' · '+escv(s.start||'')+'</option>').join('') || '<option value="">Hoạt động chưa có buổi</option>';
    if(list.some(s=>String(s.id)===String(old)))sel.value=old;
  };
  const priorRenderRows = window.renderAttendanceRows;
  window.renderAttendanceRows = function () {
    if (!canTakeAttendance()) return typeof priorRenderRows === 'function' ? priorRenderRows.apply(this,arguments) : undefined;
    const aid=$('#attendanceActivity')?.value, a=activityById(aid); if(!a)return;
    window.v1436RefreshAttendanceSession();
    const sid=$('#attendanceSession')?.value, s=arr('sessions').find(x=>String(x.id)===String(sid));
    const body=$('#attendanceRows'); if(!body)return;
    if(!s){body.innerHTML='<tr><td colspan="9" class="empty">Hoạt động chưa có buổi. Vui lòng mở “Buổi & QR” để thêm buổi.</td></tr>';return;}
    const scope=$('#attendanceScope')?.value||'all';
    const members=arr('members').filter(m=>{
      const ok=eligible(s,a,m.id);
      if(scope==='required')return ok;
      if(scope==='registered')return String((responseSource(s,a).attendees||{})[m.id]||'')==='Đăng ký tham gia';
      return true;
    });
    body.innerHTML=members.map(m=>{
      const mid=String(m.id), rec=arr('attendance').find(x=>String(x.sessionId||'')===String(s.id)&&String(x.memberId)===mid), ok=eligible(s,a,mid);
      const responseSourceRow=responseSource(s,a), response=String((responseSourceRow.attendees||{})[mid]||'Chưa phản hồi');
      if(!ok)return '<tr><td><b>'+escv(m.name)+'</b><div class="muted small">'+escv(mid)+'</div></td><td>—</td><td>'+escv(response)+'</td><td>'+escv(s.start||'')+'</td><td>—</td><td><span class="pill gray">Không thuộc diện điểm danh</span></td><td>—</td><td>—</td><td>—</td></tr>';
      const statuses=['Chưa xác nhận','Có mặt đúng giờ','Có mặt muộn','Vắng có phép','Vắng không phép','Được miễn tham gia'];
      return '<tr><td><b>'+escv(m.name)+'</b><div class="muted small">'+escv(mid)+'</div></td><td><span class="pill green">Trong diện</span></td><td>'+escv(response)+'</td><td>'+escv(s.start||'')+'</td><td><input type="datetime-local" id="v1436-time-'+escv(mid)+'" value="'+escv(String(rec?.checkedAt||'').slice(0,16))+'" style="min-width:165px;padding:6px"></td><td><select id="v1436-status-'+escv(mid)+'" style="padding:6px">'+statuses.map(st=>'<option '+(String(rec?.status||'Chưa xác nhận')===st?'selected':'')+'>'+st+'</option>').join('')+'</select></td><td>'+escv(rec?.lateMinutes??'—')+'</td><td><input id="v1436-reason-'+escv(mid)+'" placeholder="Lý do nếu vắng" value="'+escv(rec?.reason||'')+'" style="min-width:125px;padding:6px"></td><td><button type="button" class="actionbtn" onclick="saveAttendanceSession(\''+escv(aid)+'\',\''+escv(sid)+'\',\''+escv(mid)+'\')">Lưu</button></td></tr>';
    }).join('') || '<tr><td colspan="9" class="empty">Không có đoàn viên trong bộ lọc này.</td></tr>';
    const legacy = arr('attendance').filter(r=>String(r.activityId||'')===String(aid)&&!r.sessionId&&!!r.legacySessionNeedsReview);
    if (legacy.length) {
      const options = sessionsFor(aid).map(x=>'<option value="'+escv(x.id)+'" '+(String(x.id)===String(sid)?'selected':'')+'>'+escv(x.title)+' · '+dateText(x.date)+'</option>').join('');
      body.insertAdjacentHTML('beforeend','<tr><td colspan="9"><div class="notice"><b>Cần xác định buổi cho '+legacy.length+' bản ghi điểm danh cũ.</b> Dữ liệu V1435 chỉ lưu theo hoạt động nên hệ thống không tự đoán buổi để tránh gán sai lịch sử.</div></td></tr>'+legacy.map(r=>{
        const m=arr('members').find(x=>String(x.id)===String(r.memberId));
        return '<tr class="v1436-legacy-attendance"><td><b>'+escv(m?.name||r.memberName||r.memberId)+'</b><div class="muted small">'+escv(r.memberId||'')+' · Bản ghi cũ</div></td><td>Chưa xác định</td><td>—</td><td>—</td><td>'+escv(r.checkedAt||r.time||'')+'</td><td>'+escv(r.status||'')+'</td><td>'+escv(r.lateMinutes??'—')+'</td><td>'+escv(r.reason||'')+'</td><td><select id="v1436-legacy-session-'+escv(r.id)+'">'+options+'</select><button type="button" class="actionbtn" data-legacy-id="'+escv(r.id)+'" onclick="assignLegacyAttendance(this.dataset.legacyId,document.getElementById(\'v1436-legacy-session-'+escv(r.id)+'\').value)">Gắn buổi</button></td></tr>';
      }).join(''));
    }
  };
  window.assignLegacyAttendance = async function(attendanceId, sessionId) {
    const rec=arr('attendance').find(x=>String(x.id)===String(attendanceId)), session=arr('sessions').find(x=>String(x.id)===String(sessionId));
    if(!rec||!session||String(rec.activityId)!==String(session.activityId))return toast('Bản ghi hoặc buổi không hợp lệ.');
    const duplicate=arr('attendance').find(x=>String(x.id)!==String(rec.id)&&String(x.sessionId||'')===String(sessionId)&&String(x.memberId||'')===String(rec.memberId||''));
    if(duplicate)return toast('Đoàn viên đã có bản ghi ở buổi này. Cần đối chiếu hai bản ghi trước khi gắn để tránh trùng.');
    if(!window.confirm('Gắn bản ghi điểm danh cũ của '+(rec.memberName||rec.memberId)+' vào '+session.title+' ('+dateText(session.date)+')?'))return;
    rec.sessionId=String(sessionId); rec.sessionMigrationStatus='Đã được Bí thư xác định'; delete rec.legacySessionNeedsReview;
    if(typeof window.save==='function')window.save();
    try{if(window.v1408&&window.v1408.flush){await window.v1408.flush();await window.v1408.loadSnapshot();}const saved=arr('attendance').find(x=>String(x.id)===String(attendanceId));if(!saved||String(saved.sessionId||'')!==String(sessionId))throw new Error('Máy chủ chưa xác nhận buổi được gắn.');toast('Đã gắn bản ghi vào '+session.title+'.');window.renderAttendanceRows();}
    catch(e){toast('Không gắn được bản ghi: '+e.message);}
  };
  window.saveAttendanceSession = async function(aid,sid,mid){
    const a=activityById(aid), s=arr('sessions').find(x=>String(x.id)===String(sid)), m=arr('members').find(x=>String(x.id)===String(mid));
    if(!a||!s||!m)return toast('Không tìm thấy hoạt động, buổi hoặc đoàn viên.');
    if(!eligible(s,a,mid))return toast('Đoàn viên này không thuộc diện điểm danh buổi này.');
    const status=$('#v1436-status-'+mid)?.value||'Chưa xác nhận', checkedAt=$('#v1436-time-'+mid)?.value||'', reason=$('#v1436-reason-'+mid)?.value||'';
    if(status.startsWith('Có mặt')&&!checkedAt)return toast('Vui lòng nhập giờ điểm danh thực tế.');
    if(status.startsWith('Vắng')&&!String(reason).trim())return toast('Vui lòng nhập lý do vắng.');
    const checked=checkedAt?new Date(checkedAt):null, start=new Date(String(s.date)+'T'+String(s.start||'08:00')), late=checked?Math.max(0,Math.round((checked-start)/60000)):0;
    const finalStatus=checked&&status.startsWith('Có mặt')?(late>0?'Có mặt muộn':'Có mặt đúng giờ'):status;
    let rec=arr('attendance').find(x=>String(x.sessionId||'')===String(sid)&&String(x.memberId)===String(mid));
    const payload={id:rec?.id||('AT_'+sid+'_'+mid),activityId:aid,sessionId:sid,memberId:mid,memberName:m.name,status:finalStatus,checkedAt:checkedAt?new Date(checkedAt).toISOString():'',lateMinutes:late,reason:String(reason).trim(),confirmed:true,method:'manual',checkinMethod:'Điểm danh thủ công'};
    if(rec)Object.assign(rec,payload);else arr('attendance').push(payload);
    if(typeof window.logAction==='function')window.logAction('Lưu điểm danh theo buổi',m.name+' · '+a.name+' · '+s.title+' · '+finalStatus);
    if(typeof window.save==='function')window.save();
    try {
      if(window.v1408&&window.v1408.flush){await window.v1408.flush();await window.v1408.loadSnapshot();}
      const saved=arr('attendance').find(x=>String(x.sessionId||'')===String(sid)&&String(x.memberId)===String(mid));
      if(!saved || String(saved.status||'')!==String(finalStatus))throw new Error('Máy chủ chưa xác nhận bản ghi điểm danh.');
      window.renderAttendanceRows();
      if(typeof window.toast==='function')window.toast('Đã lưu điểm danh cho '+s.title+'.');
    } catch(e){ if(typeof window.toast==='function')window.toast('Không lưu được điểm danh: '+e.message); }

  };

  // Member attendance history becomes one row per session, not one row per whole activity.
  const priorPersonalFilter = window.v104PersonalFilter;
  window.v104PersonalFilter = function () {
    if (!['Đoàn viên','Ủy viên BCH','Phó Bí thư'].includes(role())) return typeof priorPersonalFilter==='function'?priorPersonalFilter.apply(this,arguments):undefined;
    const m=member(); if(!m)return;
    const q=String($('#v104PersonalSearch')?.value||'').toLocaleLowerCase('vi'), term=$('#v104PersonalPeriod')?.value||'', status=$('#v104PersonalStatus')?.value||'';
    let rows=[];
    arr('sessions').forEach(s=>{
      const a=activityById(s.activityId); if(!a)return;
      const r=arr('attendance').find(x=>String(x.sessionId||'')===String(s.id)&&String(x.memberId)===String(m.id));
      if(!r&&!eligible(s,a,m.id))return;
      const period=(db.periods||[]).find(p=>String(p.id)===String(a.periodId||a.logbookPeriodId)||String(p.name)===String(a.period||a.logbookPeriod));
      const periodId=String(a.periodId||a.logbookPeriodId||period?.id||''), state=r?.status||'Chưa điểm danh';
      if(term&&periodId!==term)return; if(status&&state!==status)return;
      const searchable=[a.name,s.title,s.date,period?.name||a.period||a.logbookPeriod,state].join(' ').toLocaleLowerCase('vi'); if(q&&!searchable.includes(q))return;
      rows.push({a,s,r,period:period?.name||a.period||a.logbookPeriod||'Chưa xếp sổ'});
    });
    rows.sort((x,y)=>String(y.s.date||'').localeCompare(String(x.s.date||''))||String(y.s.start||'').localeCompare(String(x.s.start||'')));
    const body=$('#v104PersonalRows'); if(body)body.innerHTML=rows.map(x=>'<tr><td>'+escv(x.a.name)+'</td><td>'+escv(x.s.title||'Buổi hoạt động')+'</td><td>'+escv(dateText(x.s.date))+'</td><td>'+escv(x.period)+'</td><td>'+escv(x.r?.status||'Chưa điểm danh')+'</td><td>'+escv(x.r?.checkedAt||'—')+'</td><td>'+escv(x.r?.lateMinutes??'—')+'</td><td>'+escv(x.r?.reason||'—')+'</td></tr>').join('')||'<tr><td colspan="8" class="empty">Không có buổi thuộc diện tham gia trong bộ lọc này.</td></tr>';
    const count=$('#v104PersonalCount'); if(count)count.textContent='Tìm thấy '+rows.length+' buổi hoạt động.';
  };

  // CSV export exposes both activity and session, so one programme can be audited by buổi.
  const priorExportAttendance = window.exportAttendance;
  window.exportAttendance = function () {
    if (typeof window.csvDownload !== 'function') return typeof priorExportAttendance === 'function' ? priorExportAttendance.apply(this,arguments) : undefined;
    const rows = [['Hoạt động','Mã hoạt động','Buổi','Mã buổi','Ngày buổi','Giờ bắt đầu','Giờ kết thúc','Mã đoàn viên','Họ tên','Trạng thái','Giờ điểm danh','Phút trễ','Lý do','Phương thức']];
    arr('attendance').forEach(r => {
      const a=activityById(r.activityId), s=arr('sessions').find(x=>String(x.id)===String(r.sessionId||'')), m=arr('members').find(x=>String(x.id)===String(r.memberId));
      rows.push([a?.name||'',r.activityId||'',s?.title||'Chưa xác định buổi',r.sessionId||'',s?.date||'',s?.start||'',s?.end||'',r.memberId||'',m?.name||r.memberName||'',r.status||'',r.checkedAt||'',r.lateMinutes??'',r.reason||'',r.checkinMethod||r.method||'']);
    });
    window.csvDownload('diem-danh-theo-buoi.csv',rows);
  };

  // Re-run the session select and renderer after the existing role/period filters finish.
  const priorRender = window.render;
  if (typeof priorRender === 'function') window.render = function () {
    const result=priorRender.apply(this,arguments);
    if (String(window.page||page||'')==='attendance') {
      if (canTakeAttendance()) { window.v1436RefreshAttendanceSession(); window.renderAttendanceRows(); }
      else if (['Đoàn viên','Ủy viên BCH','Phó Bí thư'].includes(role())) window.v104PersonalFilter();
    }
    const qr=$('#qrBtn'); if(qr){qr.style.display=canManage()?'':'none';qr.textContent='Buổi hoạt động & QR';}
    return result;
  };
  if (typeof window.applyRoleVisibility === 'function') window.applyRoleVisibility();
})();
