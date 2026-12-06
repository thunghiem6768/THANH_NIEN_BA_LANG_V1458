
(function(){
  'use strict';
  if (window.__BALANG_V138_EVAL__) return;
  window.__BALANG_V138_EVAL__ = true;

  const arr = v => Array.isArray(v) ? v : [];
  const txt = v => String(v == null ? '' : v);
  const now = () => new Date().toISOString();
  const escv = v => typeof esc === 'function' ? esc(txt(v)) : txt(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const all = () => arr(db.selfEvaluations);
  const assignments = () => (db.evaluationAssignments = arr(db.evaluationAssignments));
  const logs = () => (db.evaluationWorkflowLogs = arr(db.evaluationWorkflowLogs));
  const reviews = () => (db.evaluationReviewHistory = arr(db.evaluationReviewHistory));
  const actorAccount = () => {
    const id = (sessionStorage.getItem('balang_current_account_id')) || '';
    if (id) {
      const a = arr(db.accounts).find(x => txt(x.id) === id && x.role === currentRole && x.status === 'Đang hoạt động');
      if (a) return a;
    }
    const name = txt(activeDemoName || '');
    return arr(db.accounts).find(a => a.role === currentRole && a.status === 'Đang hoạt động' &&
      (txt(a.name) === name || txt(a.personName) === name ||
       (a.memberId && txt(arr(db.members).find(m=>m.id===a.memberId)?.name) === name))) || null;
  };
  const actorId = () => {
    const a = actorAccount();
    if (a && a.id) return txt(a.id);
    // Chỉ dùng định danh dự phòng cho dữ liệu demo cũ; không phải xác thực.
    return 'DEMO:' + txt(currentRole) + ':' + txt(activeDemoName || currentRole);
  };
  const actorName = () => txt(actorAccount()?.name || activeDemoName || currentRole);
  const isSecretary = () => currentRole === 'Bí thư';
  const isDeputy = () => currentRole === 'Phó Bí thư';
  const isCommittee = () => currentRole === 'Ủy viên BCH';
  const isMember = () => currentRole === 'Đoàn viên';
  const accountForMember = memberId => arr(db.accounts).find(a =>
    txt(a.memberId) === txt(memberId) && ['Ủy viên BCH','Phó Bí thư'].includes(txt(a.role))
  ) || null;
  // Nhận diện phiếu tự đánh giá của cán bộ theo nguồn mới hoặc dữ liệu cũ đã có.
  const isStaffSelfEvaluation = e => {
    if (!e) return false;
    if (e.sourceType === 'staff_self') return true;
    // V140.6: phiếu đã có sourceType khác 'staff_self' giữ đúng nguồn đã ghi.
    if (e.sourceType) return false;
    // Phiếu cũ đã được phân công/đang xử lý theo quy trình V138 thì giữ nguyên luồng, không khóa người đang được giao.
    if (e.assignedCommitteeId || arr(e.assignmentHistory).length) return false;
    // Chỉ nhận diện khi khớp đúng tài khoản người tạo; không suy đoán theo vai trò.
    const linked = accountForMember(e.memberId);
    return !!(linked && e.createdByAccountId && txt(e.createdByAccountId) === txt(linked.id));
  };
  const evaluationSourceLabel = e => isStaffSelfEvaluation(e)
    ? 'Tự đánh giá cán bộ BCH'
    : (e.sourceType === 'committee_created' || (e.createdByRole && ['Ủy viên BCH','Phó Bí thư'].includes(txt(e.createdByRole)) && !isStaffSelfEvaluation(e)))
      ? 'Cán bộ BCH tạo phiếu đoàn viên'
      : 'Đoàn viên tự đánh giá';
  const findEval = id => all().find(e => txt(e.id) === txt(id));
  const isComplete = e => e.workflowStatus === 'Đã hoàn thành' || e.finalDecision === 'Thông qua' || e.finalDecision === 'Không thông qua';
  const canRead = e => {
    if (!e) return false;
    if (isSecretary() || isDeputy()) return true;
    if (isCommittee()) {
      const ownStaffProfile = isStaffSelfEvaluation(e) && txt(actorAccount()?.memberId) === txt(e.memberId);
      return (!!e.assignedCommitteeId && e.assignedCommitteeId === actorId()) ||
        (!!e.createdByAccountId && txt(e.createdByAccountId) === actorId()) || ownStaffProfile;
    }
    if (isMember()) {
      const m = typeof resolveCurrentProfileMember === 'function' ? resolveCurrentProfileMember() : (typeof demoMember === 'function' ? demoMember() : null);
      return !!m && txt(e.memberId) === txt(m.id);
    }
    return false;
  };
  const canCommitteeProcess = e => isCommittee() && !isStaffSelfEvaluation(e) && !!e.assignedCommitteeId &&
    e.assignedCommitteeId === actorId() &&
    ['Đã phân công','Ủy viên đang xử lý','Chờ Ủy viên bổ sung'].includes(e.workflowStatus);
  const addLog = (e, action, oldStatus, newStatus, reason, extra) => {
    const item = {
      id:'EVL'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
      evaluationId:txt(e.id), actorId:actorId(), actorRole:txt(currentRole),
      actorName:actorName(), action, oldStatus:oldStatus||'',
      newStatus:newStatus||e.workflowStatus||e.status||'',
      reason:reason||'', details:extra||null, createdAt:now()
    };
    logs().push(item);
    if (typeof logAction === 'function') logAction('Phiếu đánh giá: '+action, txt(e.memberName)+' · '+txt(e.period));
  };
  const saveAll = () => { if (typeof save === 'function') save(); };
  const criteriaFor = e => {
    const raw = arr(e && e.criteria).length ? e.criteria : (arr(db.evaluationCriteria).length ? db.evaluationCriteria : []);
    return raw.map(x => typeof x === 'string' ? {name:x,max:10} : {name:txt(x.name||x.criterion),max:Number(x.max||x.points||10)})
      .filter(x => x.name && Number.isFinite(x.max) && x.max > 0);
  };
  const sum = a => arr(a).reduce((n,x)=>n+Number(typeof x==='object'?(x.score||0):x||0),0);
  const status = e => e.workflowStatus || (
    isComplete(e) ? 'Đã hoàn thành' :
    e.sentToSecretary ? 'Chờ Bí thư' :
    e.sentToDeputy ? 'Chờ Phó Bí thư' :
    e.committee ? 'Ủy viên đang xử lý' : 'Chờ phân công'
  );
  const activeCommitteeAccounts = () => arr(db.accounts).filter(a =>
    a.role === 'Ủy viên BCH' && a.status === 'Đang hoạt động' && a.id
  );
  const assignmentLabel = e => {
    const a = arr(db.accounts).find(x => txt(x.id) === txt(e.assignedCommitteeId));
    return a ? (a.name || a.personName || a.username || a.id) : (e.assignedCommitteeId ? 'Tài khoản không còn hoạt động' : 'Chưa phân công');
  };
  const archiveReview = (e, stage, reason) => {
    if (!e[stage]) return;
    reviews().push({
      id:'EVR'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
      evaluationId:txt(e.id), stage, review:JSON.parse(JSON.stringify(e[stage])),
      archivedBy:actorId(), archivedAt:now(), reason:reason||''
    });
  };
  const ensureLegacy = () => {
    let changed = false;
    all().forEach(e => {
      if (!e.workflowStatus) {
        if (isComplete(e)) e.workflowStatus = 'Đã hoàn thành';
        else if (e.sentToSecretary) e.workflowStatus = 'Chờ Bí thư';
        else if (e.sentToDeputy) e.workflowStatus = 'Chờ Phó Bí thư';
        else if (e.committee) e.workflowStatus = 'Chờ phân công';
        else e.workflowStatus = e.submittedAt ? 'Chờ phân công' : 'Chờ phân công';
      }
      if (!Array.isArray(e.assignmentHistory)) e.assignmentHistory = [];
      // V140.6: phiếu cán bộ chưa hoàn thành mà đang ở trạng thái của luồng đoàn viên thì đưa về Chờ Bí thư.
      if (isSecretary() && isStaffSelfEvaluation(e) && !isComplete(e) && !['Chờ Bí thư','Bí thư đang đánh giá','Chờ cán bộ bổ sung'].includes(e.workflowStatus)) {
        const from = e.workflowStatus;
        e.workflowStatus = 'Chờ Bí thư'; e.status = 'Chờ Bí thư';
        e.sentToDeputy = false; e.sentToSecretary = false;
        logs().push({id:'EVL'+Date.now()+'_'+Math.random().toString(36).slice(2,7), evaluationId:txt(e.id),
          actorId:'SYSTEM', actorRole:'Hệ thống', actorName:'Hệ thống', action:'Chuẩn hóa trạng thái phiếu cán bộ',
          oldStatus:from||'', newStatus:'Chờ Bí thư', reason:'Phiếu tự đánh giá cán bộ chỉ do Bí thư xử lý trực tiếp.', details:null, createdAt:now()});
        changed = true;
      }
    });
    if (changed) saveAll();
    assignments(); logs(); reviews();
  };

  window.assignEvaluation = function(id){
    if (!isSecretary()) return toast('Chỉ Bí thư được phân công Ủy viên BCH.');
    const e = findEval(id); if (!e) return toast('Không tìm thấy phiếu đánh giá.');
    if (isComplete(e)) return toast('Phiếu đã hoàn thành; không thể phân công lại nếu chưa mở lại theo quy trình.');
    if (isStaffSelfEvaluation(e)) return toast('Phiếu tự đánh giá của Ủy viên/Phó Bí thư do Bí thư trực tiếp chấm, không phân công Ủy viên.');
    const choices = activeCommitteeAccounts().filter(a => txt(a.id) !== txt(e.createdByAccountId));
    if (!choices.length) return toast('Chưa có tài khoản Ủy viên BCH đang hoạt động. Hãy kiểm tra mục Tài khoản & phân quyền.');
    const current = e.assignedCommitteeId || '';
    const options = choices.map(a => `<option value="${escv(a.id)}" ${txt(a.id)===txt(current)?'selected':''}>${escv(a.name||a.personName||a.username||a.id)}${a.username?' — '+escv(a.username):''}</option>`).join('');
    const body = `<p><b>Đoàn viên:</b> ${escv(e.memberName||'')}</p><p><b>Kỳ đánh giá:</b> ${escv(e.period||'')}</p><p><b>Người phụ trách hiện tại:</b> ${escv(assignmentLabel(e))}</p>
      <div class="field full"><label>Chọn một Ủy viên BCH phụ trách chính</label><select name="assignee" required><option value="">-- Chọn Ủy viên --</option>${options}</select></div>
      <div class="field full"><label>Lý do phân công / thay đổi</label><textarea name="reason" rows="3" required placeholder="Nêu lý do phân công hoặc điều chỉnh người phụ trách"></textarea></div>
      <p class="muted small">Chỉ tài khoản được chọn mới có quyền xử lý bước Ủy viên BCH. Người phụ trách cũ sẽ mất quyền ngay sau khi lưu.</p>`;
    modal('Phân công Ủy viên BCH', body, f => {
      const newId = txt(f.get('assignee')), reason = txt(f.get('reason')).trim();
      const target = choices.find(a => txt(a.id) === newId);
      if (!target || !reason) return toast('Vui lòng chọn đúng tài khoản và nhập lý do.');
      const oldStatus = status(e), oldId = e.assignedCommitteeId || '';
      if (oldId === newId) return toast('Phiếu hiện đã được giao cho tài khoản này.');
      if (e.committee) archiveReview(e,'committee','Lưu phiên bản trước khi phân công lại: '+reason);
      const record = {
        id:'EVA'+Date.now()+'_'+Math.random().toString(36).slice(2,7),
        evaluationId:txt(e.id), previousAssigneeId:oldId,
        newAssigneeId:newId, assignedBy:actorId(),
        assignedByName:actorName(), reason, createdAt:now()
      };
      assignments().push(record);
      e.assignmentHistory.push(record);
      e.assignedCommitteeId = newId;
      e.assignedBy = actorId();
      e.assignedAt = record.createdAt;
      e.assignmentReason = reason;
      e.committee = null;
      e.deputy = null;
      e.secretary = null;
      e.sentToDeputy = false;
      e.sentToSecretary = false;
      e.finalDecision = null;
      e.finalScore = null;
      e.finalComment = '';
      e.returned = false;
      e.workflowStatus = 'Đã phân công';
      e.status = 'Đã phân công';
      addLog(e, oldId ? 'Thay đổi người phụ trách' : 'Phân công Ủy viên BCH', oldStatus, e.workflowStatus, reason, {previousAssigneeId:oldId,newAssigneeId:newId});
      saveAll(); closeModal(); if(typeof render==='function')render(); toast('Đã phân công đúng một Ủy viên BCH.');
    }, 'Xác nhận phân công');
  };

  window.reopenEvaluation = function(id){
    if (!isSecretary()) return toast('Chỉ Bí thư được mở lại phiếu.');
    const e=findEval(id); if(!e || !isComplete(e)) return toast('Chỉ phiếu đã hoàn thành mới được mở lại.');
    modal('Mở lại phiếu đánh giá', `<p><b>${escv(e.memberName)} · ${escv(e.period)}</b></p><div class="field full"><label>Lý do mở lại</label><textarea name="reason" required rows="3"></textarea></div>`, f=>{
      const reason=txt(f.get('reason')).trim(); if(!reason)return toast('Phải nhập lý do mở lại.');
      const old=status(e);
      archiveReview(e,'secretary','Lưu phiên bản trước khi mở lại: '+reason);
      e.finalDecision=null;e.finalScore=null;e.finalComment='';
      e.workflowStatus=isStaffSelfEvaluation(e)?'Chờ Bí thư':(e.assignedCommitteeId?'Đã phân công':'Chờ phân công');
      e.status=e.workflowStatus;e.returned=false;e.sentToDeputy=false;e.sentToSecretary=false;
      addLog(e,'Mở lại phiếu',old,e.workflowStatus,reason);
      saveAll();closeModal();if(typeof render==='function')render();toast('Đã mở lại phiếu và lưu lịch sử.');
    },'Xác nhận mở lại');
  };

  window.reviewEvaluation = function(id){
    const e=findEval(id); if(!e)return toast('Không tìm thấy phiếu đánh giá.');
    if(!canRead(e))return toast('Bạn không có quyền xem phiếu đánh giá này.');
    if(isMember())return toast('Đoàn viên chỉ được xem phiếu của mình; không được mở nhận xét nội bộ.');
    // Ở bước Chờ phân công, thao tác của Bí thư phải mở luồng phân công,
    // không đi vào màn hình chấm điểm cuối cùng.
    if(isSecretary() && !isStaffSelfEvaluation(e) && status(e) === 'Chờ phân công') {
      return window.assignEvaluation(id);
    }
    if(isComplete(e))return toast('Phiếu đã hoàn thành và đang khóa chỉnh sửa. Bí thư phải mở lại theo quy trình nếu cần.');
    if(isStaffSelfEvaluation(e)&&status(e)==='Chờ cán bộ bổ sung')return toast('Phiếu đang chờ cán bộ bổ sung và gửi lại; chưa xử lý được ở bước này.');
    if(isStaffSelfEvaluation(e) && !isSecretary()){
      return toast(txt(actorAccount()?.memberId)===txt(e.memberId)
        ? 'Đây là phiếu tự đánh giá của chính bạn; Bí thư trực tiếp chấm, bạn không được tự chấm.'
        : 'Phiếu tự đánh giá của cán bộ do Bí thư trực tiếp chấm; bạn không có quyền xử lý phiếu này.');
    }
    if(isCommittee()&&!canCommitteeProcess(e))return toast('Bạn không phải Ủy viên được Bí thư giao phiếu này, hoặc phiếu đang ở bước khác.');
    if(isDeputy() && !['Chờ Phó Bí thư','Phó Bí thư đang kiểm tra'].includes(status(e)))return toast('Phiếu chưa được Ủy viên BCH chuyển đến Phó Bí thư.');
    if(isSecretary() && !isStaffSelfEvaluation(e) && !['Chờ Bí thư','Bí thư đang đánh giá','Đã hoàn thành'].includes(status(e)))return toast('Phiếu chưa đến bước đánh giá cuối cùng của Bí thư.');
    const stage=isStaffSelfEvaluation(e)?'secretary':isCommittee()?'committee':isDeputy()?'deputy':'secretary';
    const old=e[stage]||{}, cs=criteriaFor(e);
    const scoreTable=`<div class="tablewrap"><table><thead><tr><th>Nội dung đánh giá</th><th>Điểm tự chấm</th><th>Điểm ${stage==='committee'?'Ủy viên BCH':stage==='deputy'?'Phó Bí thư':'Bí thư'}</th></tr></thead><tbody>${cs.map((c,i)=>{
      const self=e.selfScores?.find(x=>x.criterion===c.name)||e.selfScores?.[i];
      return `<tr><td>${escv(c.name)}</td><td>${escv(self?.score??'—')}</td><td><input name="score${i}" type="number" min="0" max="${escv(c.max)}" step="0.5" value="${escv(old.scores?.[i]??self?.score??0)}" required><span class="muted small"> / ${escv(c.max)}</span></td></tr>`;
    }).join('')}</tbody></table></div>`;
    const previous = [['Ủy viên BCH',e.committee],['Phó Bí thư',e.deputy],['Bí thư',e.secretary]].map(([label,x])=>`<div class="eval-internal-review"><b>${label}</b><div class="muted small">${escv(x?.reviewer||'Chưa xử lý')} · ${escv(x?.at||'')}</div><div class="eval-review-text">${escv(x?.comment||'Chưa có nhận xét')}</div>${x?.scores?`<div class="small">Tổng điểm: ${escv(x.score??sum(x.scores))}</div>`:''}</div>`).join('');
    let actionOptions = stage==='committee'
      ? ['Lưu đang xử lý','Chuyển Phó Bí thư']
      : stage==='deputy'
        ? ['Lưu đang kiểm tra','Chuyển Bí thư','Trả lại Ủy viên BCH']
        : (isStaffSelfEvaluation(e)
          ? ['Hoàn thành - Thông qua','Hoàn thành - Không thông qua','Trả lại cán bộ bổ sung','Lưu đang đánh giá']
          : ['Hoàn thành - Thông qua','Hoàn thành - Không thông qua','Trả lại Phó Bí thư','Trả lại Ủy viên BCH','Lưu đang đánh giá']);
    let body=`<p><b>Đoàn viên:</b> ${escv(e.memberName||'')}</p><p><b>Kỳ đánh giá:</b> ${escv(e.period||'')}</p><p><b>Trạng thái:</b> ${escv(status(e))}</p><p><b>Ủy viên phụ trách:</b> ${escv(assignmentLabel(e))}</p>
      <h3>Điểm đánh giá</h3>${scoreTable}<div class="eval-internal-section"><h3>Lịch sử nhận xét các cấp (nội bộ)</h3>${previous||'Chưa có nhận xét.'}</div>
      <div class="field full"><label>Nhận xét nội bộ của ${stage==='committee'?'Ủy viên BCH':stage==='deputy'?'Phó Bí thư':'Bí thư'}</label><textarea name="comment" rows="4">${escv(old.comment||'')}</textarea></div>
      <div class="field full"><label>Thao tác tiếp theo</label><select name="action" required>${actionOptions.map(x=>`<option>${escv(x)}</option>`).join('')}</select></div>
      ${stage==='secretary'?'<div class="field full"><label>Nhận xét kết quả gửi đoàn viên</label><textarea name="publicComment" rows="3">'+escv(e.finalComment||'')+'</textarea></div>':''}
      <p class="muted small">Nhận xét nội bộ chỉ hiển thị với Bí thư, Phó Bí thư và Ủy viên được giao phiếu. Đoàn viên không được xem phần này.</p>`;
    modal('Xử lý phiếu đánh giá — '+(stage==='committee'?'Ủy viên BCH':stage==='deputy'?'Phó Bí thư':'Bí thư'),body,f=>{
      const action=txt(f.get('action')),comment=txt(f.get('comment')).trim();
      if((action.includes('Chuyển')||action.includes('Trả lại'))&&!comment)return toast('Vui lòng nhập nhận xét nội bộ trước khi chuyển hoặc trả phiếu.');
      const scores=cs.map((c,i)=>Number(f.get('score'+i)));
      if(scores.some((n,i)=>!Number.isFinite(n)||n<0||n>cs[i].max))return toast('Điểm nhập không hợp lệ hoặc vượt điểm tối đa.');
      if(action==='Trả lại cán bộ bổ sung'&&!isStaffSelfEvaluation(e))return toast('Chỉ phiếu tự đánh giá của cán bộ mới trả về cho cán bộ bổ sung.');
      if(isStaffSelfEvaluation(e)&&action.includes('Trả lại')&&action!=='Trả lại cán bộ bổ sung')return toast('Phiếu tự đánh giá của cán bộ chỉ được trả về cho chính cán bộ bổ sung.');
      if(action==='Trả lại cán bộ bổ sung')archiveReview(e,'secretary','Lưu bản chấm trước khi trả cán bộ bổ sung');
      const oldStatus=status(e), review={decision:action,comment,scores,score:sum(scores),reviewer:actorName(),reviewerId:actorId(),at:now()};
      e[stage]=review;
      if(stage==='committee'){
        if(action==='Lưu đang xử lý'){e.workflowStatus='Ủy viên đang xử lý';}
        else {e.workflowStatus='Chờ Phó Bí thư';e.sentToDeputy=true;}
      } else if(stage==='deputy'){
        if(action==='Lưu đang kiểm tra'){e.workflowStatus='Phó Bí thư đang kiểm tra';}
        else if(action==='Chuyển Bí thư'){e.workflowStatus='Chờ Bí thư';e.sentToSecretary=true;}
        else {e.workflowStatus='Chờ Ủy viên bổ sung';e.sentToDeputy=false;e.sentToSecretary=false;}
      } else {
        if(action==='Trả lại Phó Bí thư'){e.workflowStatus='Phó Bí thư đang kiểm tra';e.sentToSecretary=false;}
        else if(action==='Trả lại Ủy viên BCH'){e.workflowStatus='Chờ Ủy viên bổ sung';e.sentToDeputy=false;e.sentToSecretary=false;}
        else if(action==='Trả lại cán bộ bổ sung'){e.workflowStatus='Chờ cán bộ bổ sung';e.sentToSecretary=false;e.returnReason=comment;e.returnedAt=now();e.returnedBy=actorId();}
        else if(action==='Lưu đang đánh giá'){e.workflowStatus='Bí thư đang đánh giá';}
        else {
          e.workflowStatus='Đã hoàn thành';
          e.finalDecision=action==='Hoàn thành - Thông qua'?'Thông qua':'Không thông qua';
          e.finalScore=sum(scores);e.finalComment=txt(f.get('publicComment')).trim();
          e.completedAt=now();e.completedBy=actorId();
        }
      }
      e.status=e.workflowStatus;
      addLog(e,action,oldStatus,e.workflowStatus,'',{stage,decision:action});
      saveAll();closeModal();if(typeof render==='function')render();toast('Đã lưu xử lý và lịch sử phiếu.');
    },'Lưu xử lý');
  };

  const isOwnerOfStaffSheet = e => (isCommittee() || isDeputy()) && isStaffSelfEvaluation(e) &&
    !!actorAccount()?.memberId && txt(actorAccount().memberId) === txt(e.memberId);
  // V140.6: cán bộ sửa và gửi lại phiếu tự đánh giá khi Bí thư trả; bản cũ được lưu vào evaluationReviewHistory.
  window.resubmitEvaluation = function(id){
    const e = findEval(id); if (!e) return toast('Không tìm thấy phiếu đánh giá.');
    if (!isOwnerOfStaffSheet(e)) return toast('Chỉ chủ phiếu mới được sửa và gửi lại phiếu tự đánh giá của mình.');
    if (status(e) !== 'Chờ cán bộ bổ sung') return toast('Phiếu hiện không ở bước chờ bổ sung.');
    const cs = criteriaFor(e);
    const rows = cs.map((c,i) => { const s = e.selfScores?.find(x => x.criterion === c.name) || e.selfScores?.[i];
      return `<tr><td>${escv(c.name)}</td><td>${escv(c.max)}</td><td><input name="s${i}" type="number" min="0" max="${escv(c.max)}" step="0.5" value="${escv(s?.score ?? '')}" required></td></tr>`; }).join('');
    const body = `<div class="notice"><b>Lý do Bí thư trả phiếu:</b><p>${escv(e.returnReason || '—')}</p></div><div class="tablewrap"><table class="eval-create-score-table"><thead><tr><th>Nội dung đánh giá</th><th>Điểm tối đa</th><th>Điểm tự chấm</th></tr></thead><tbody>${rows}</tbody></table></div><div class="field full"><label>Tự nhận xét</label><textarea name="selfComment" rows="3" required>${escv(e.selfComment || '')}</textarea></div>`;
    modal('Sửa và gửi lại phiếu tự đánh giá', body, f => {
      const scores = cs.map((c,i) => ({criterion:c.name, score:Number(f.get('s'+i))}));
      if (scores.some((x,i) => !Number.isFinite(x.score) || x.score < 0 || x.score > cs[i].max)) return toast('Vui lòng nhập điểm hợp lệ trong giới hạn điểm tối đa.');
      const comment = txt(f.get('selfComment')).trim(); if (!comment) return toast('Vui lòng nhập tự nhận xét.');
      const old = status(e);
      reviews().push({id:'EVR'+Date.now()+'_'+Math.random().toString(36).slice(2,7), evaluationId:txt(e.id), stage:'selfSubmission',
        review:{selfScores:JSON.parse(JSON.stringify(arr(e.selfScores))), selfComment:txt(e.selfComment)}, archivedBy:actorId(), archivedAt:now(), reason:'Bản trước khi cán bộ sửa và gửi lại'});
      e.selfScores = scores; e.selfComment = comment; e.resubmittedAt = now();
      e.workflowStatus = 'Chờ Bí thư'; e.status = 'Chờ Bí thư'; e.sentToSecretary = false;
      addLog(e, 'Cán bộ sửa và gửi lại phiếu', old, e.workflowStatus, '');
      saveAll(); closeModal(); if (typeof render === 'function') render(); toast('Đã gửi lại phiếu cho Bí thư.');
    }, 'Gửi lại');
  };

  window.kpiPage = function(){
    ensureLegacy();
    const rows=all().filter(e=>canRead(e)).slice().sort((a,b)=>txt(b.submittedAt).localeCompare(txt(a.submittedAt)));
    const headerActions=(isSecretary()?btn('⚙ Sửa nội dung đánh giá','configureEvaluationCriteria()')+' '+btn('⚙ Cấu hình KPI','configureKpi()'):'')+
      (isMember()?btn('＋ Tạo phiếu tự đánh giá','openSelfEvaluation(\'self\')','primary'):'')+
      ((isCommittee()||isDeputy())?btn('＋ Tự đánh giá cá nhân','openSelfEvaluation(\'self\')','primary')+' '+btn('＋ Tạo phiếu cho đoàn viên','openSelfEvaluation(\'member\')'):'');
    const cards=rows.map(e=>{
      const s=status(e), assigned=assignmentLabel(e);
      const staffSelf=isStaffSelfEvaluation(e);
      const canAssign=isSecretary()&&!isComplete(e)&&!staffSelf;
      const canProcess=(isCommittee()&&canCommitteeProcess(e))||
        (isDeputy()&&!staffSelf&&['Chờ Phó Bí thư','Phó Bí thư đang kiểm tra'].includes(s))||
        (isSecretary()&&((staffSelf&&!isComplete(e)&&s!=='Chờ cán bộ bổ sung')||['Chờ Bí thư','Bí thư đang đánh giá'].includes(s)));
      const controls=`<div class="eval-person-actions">${canAssign?`<button class="actionbtn" data-id="${escv(e.id)}" onclick="assignEvaluation(this.dataset.id)">${e.assignedCommitteeId?'Điều chỉnh người phụ trách':'Phân công Ủy viên BCH'}</button>`:''}${canProcess?`<button class="btn primary" data-id="${escv(e.id)}" onclick="reviewEvaluation(this.dataset.id)">Mở và xử lý phiếu</button>`:''}${staffSelf&&s==='Chờ cán bộ bổ sung'&&isOwnerOfStaffSheet(e)?`<button class="btn primary" data-id="${escv(e.id)}" onclick="resubmitEvaluation(this.dataset.id)">Sửa và gửi lại</button>`:''}${isSecretary()&&isComplete(e)?`<button class="actionbtn" data-id="${escv(e.id)}" onclick="reopenEvaluation(this.dataset.id)">Mở lại phiếu</button>`:''}</div>`;
      const internal=isSecretary()||isDeputy()||isCommittee();
      const reviewHtml=internal?`<div class="eval-internal-section"><h3>Nhận xét nội bộ</h3>${[['Ủy viên BCH',e.committee],['Phó Bí thư',e.deputy],['Bí thư',e.secretary]].map(([label,x])=>`<div class="eval-internal-review"><div class="eval-review-head"><b>${label}</b><span>${escv(x?.reviewer||'Chưa xử lý')} · ${escv(x?.at||'')}</span></div><div class="eval-review-text">${escv(x?.comment||'Chưa có nhận xét')}</div>${x?.scores?`<div class="small">Tổng điểm: ${escv(x.score??sum(x.scores))}</div>`:''}</div>`).join('')}</div>`:'';
      const cs=criteriaFor(e);
      return `<article class="panel eval-person-card"><div class="eval-person-title"><h2>${escv(e.memberName||'Đoàn viên')}</h2><span class="pill">${escv(s)}</span></div>
        <p><b>Kỳ đánh giá:</b> ${escv(e.period||'')} · <b>Gửi lúc:</b> ${escv(typeof fmtDT==='function'?fmtDT(e.submittedAt):e.submittedAt||'')}</p>
        ${internal?`<p><b>Nguồn phiếu:</b> ${escv(evaluationSourceLabel(e))}</p>`:''}
        ${staffSelf&&s==='Chờ cán bộ bổ sung'&&e.returnReason&&(isSecretary()||isOwnerOfStaffSheet(e))?`<p><b>Lý do trả phiếu:</b> ${escv(e.returnReason)}</p>`:''}
        ${!isMember()&&e.assignedCommitteeId?`<p><b>Ủy viên phụ trách:</b> ${escv(assigned)}</p>`:''}
        <p><b>Tự nhận xét:</b> ${escv(e.selfComment||'—')}</p>
        <div class="tablewrap"><table class="eval-person-table"><thead><tr><th>Nội dung</th><th>Điểm tối đa</th><th>Điểm tự chấm</th></tr></thead><tbody>${cs.map((c,i)=>{const x=e.selfScores?.find(v=>v.criterion===c.name)||e.selfScores?.[i];return `<tr><td>${escv(c.name)}</td><td>${escv(c.max)}</td><td>${escv(x?.score??'—')}</td></tr>`}).join('')}<tr class="eval-score-summary"><th colspan="2">Tổng điểm tự chấm</th><th>${sum(e.selfScores)}</th></tr></tbody></table></div>
        ${isSecretary()&&arr(e.assignmentHistory).length?`<div class="eval-internal-section"><h3>Lịch sử phân công</h3>${e.assignmentHistory.map(h=>{const oldA=arr(db.accounts).find(a=>txt(a.id)===txt(h.previousAssigneeId)),newA=arr(db.accounts).find(a=>txt(a.id)===txt(h.newAssigneeId));return `<div class="eval-internal-review"><b>${escv(oldA?.name||h.previousAssigneeId||'Chưa có')} → ${escv(newA?.name||h.newAssigneeId||'')}</b><div class="eval-review-text">${escv(h.reason||'')}</div><div class="eval-review-time">${escv(h.createdAt||'')} · ${escv(h.assignedByName||'')}</div></div>`}).join('')}</div>`:''}
        ${reviewHtml}${isMember()&&e.finalDecision?`<div class="notice"><b>Kết quả cuối cùng: ${escv(e.finalDecision)}</b><p class="eval-final-score">Điểm tổng kết: ${escv(e.finalScore??'—')}</p><p>${escv(e.finalComment||'')}</p></div>`:''}${controls}</article>`;
    }).join('');
    const pending=all().filter(e=>!canRead(e)).length;
    const note=isCommittee()?'<div class="notice">Danh sách này chỉ hiển thị những phiếu được Bí thư giao trực tiếp cho tài khoản đang đăng nhập.</div>':
      isDeputy()?'<div class="notice">Phó Bí thư được theo dõi toàn bộ phiếu; chỉ xử lý khi phiếu đã được Ủy viên chuyển đến.</div>':
      isSecretary()?'<div class="notice">Bí thư tiếp nhận toàn bộ nguồn phiếu; trực tiếp chấm phiếu tự đánh giá của Ủy viên/Phó Bí thư và phân công Ủy viên xử lý phiếu đánh giá đoàn viên.</div>':
      '<div class="notice">Đoàn viên chỉ xem phiếu của chính mình; nhận xét nội bộ của BCH không hiển thị.</div>';
    return head(isMember()?'Phiếu đánh giá rèn luyện cá nhân':'Đánh giá & KPI','Quy trình phân công thủ công và xử lý tuần tự: Ủy viên BCH → Phó Bí thư → Bí thư.',headerActions)+note+
      (isSecretary()?`<div class="panel"><p><b>Chờ phân công:</b> ${all().filter(e=>e.submittedAt&&!e.assignedCommitteeId&&!isComplete(e)&&!isStaffSelfEvaluation(e)).length} · <b>Chờ Bí thư chấm trực tiếp (phiếu cán bộ):</b> ${all().filter(e=>e.submittedAt&&!isComplete(e)&&isStaffSelfEvaluation(e)).length} · <b>Tổng số phiếu:</b> ${all().length}</p></div>`:'')+
      `<div class="eval-person-list">${cards||'<div class="panel empty">Không có phiếu đánh giá được phép hiển thị.</div>'}</div>`;
  };

  // Replace the former broad-access role visibility with the evaluation page's actual authorization.
  const oldApply = window.applyRoleVisibility;
  window.applyRoleVisibility = function(){
    if(typeof oldApply==='function')oldApply();
    const b=document.querySelector('#nav button[data-page="kpi"]');
    if(b)b.style.display=['Bí thư','Phó Bí thư','Ủy viên BCH','Đoàn viên'].includes(currentRole)?'':'none';
  };
  const oldShow=window.showPage;
  window.showPage=function(p){
    if(p==='kpi'){
      if(!['Bí thư','Phó Bí thư','Ủy viên BCH','Đoàn viên'].includes(currentRole))return toast('Vai trò không được phép truy cập.');
      page='kpi'; if(typeof setActive==='function')setActive(); render(); return;
    }
    return oldShow.apply(this,arguments);
  };

  // Submission is deliberately one-way after sending; editing cannot erase assignment/review history.
  window.openSelfEvaluation = function(mode){
    const memberMode=isMember(), staffMode=isCommittee()||isDeputy();
    const staffSelfMode=staffMode && mode==='self';
    if(!memberMode&&!staffMode)return toast('Vai trò hiện tại không được tạo phiếu đánh giá.');
    let m=null;
    if(memberMode){
      m=typeof resolveCurrentProfileMember==='function'?resolveCurrentProfileMember():(typeof demoMember==='function'?demoMember():null);
      if(!m)return toast('Tài khoản chưa được gắn đúng hồ sơ đoàn viên.');
    } else if(staffSelfMode) {
      const account=actorAccount();
      m=account&&account.memberId?arr(db.members).find(x=>txt(x.id)===txt(account.memberId)):null;
      if(!m && typeof resolveCurrentProfileMember==='function')m=resolveCurrentProfileMember();
      if(!m)return toast('Tài khoản cán bộ chưa được liên kết với hồ sơ cá nhân để tự đánh giá.');
    }
    const members=arr(db.members).filter(x=>x&&x.id&&txt(x.name).trim());
    if(staffMode&&!members.length)return toast('Chưa có hồ sơ đoàn viên để lập phiếu.');
    const raw=arr(db.evaluationCriteria);
    const cs=(raw.length?raw:[{name:'Tham gia hoạt động',max:10},{name:'Thực hiện nhiệm vụ được giao',max:10},{name:'Tinh thần chủ động',max:10},{name:'Trách nhiệm với tập thể',max:10},{name:'Phối hợp và hỗ trợ thành viên',max:10},{name:'Đóng góp nổi bật',max:10},{name:'Vi phạm hoặc trường hợp cần xem xét (nếu có căn cứ)',max:10}])
      .map(x=>typeof x==='string'?{name:x,max:10}:{name:txt(x.name||x.criterion),max:Number(x.max||x.points||10)}).filter(x=>x.name&&x.max>0);
    const period=String(new Date().getFullYear());
    const memberSelect=staffMode&&!staffSelfMode?`<div class="field full"><label>Chọn đoàn viên được đánh giá</label><select name="memberId" required><option value="">-- Chọn đoàn viên --</option>${members.map(x=>`<option value="${escv(x.id)}">${escv(x.name)}${x.group?' · '+escv(x.group):''}</option>`).join('')}</select></div>`:'';
    const body=memberSelect+field('Kỳ đánh giá','period',period,'text',true)+
      `<div class="tablewrap"><table class="eval-create-score-table"><thead><tr><th>Nội dung đánh giá</th><th>Điểm tối đa</th><th>Điểm tự chấm</th></tr></thead><tbody>${cs.map((c,i)=>`<tr><td>${escv(c.name)}</td><td>${escv(c.max)}</td><td><input name="s${i}" type="number" min="0" max="${escv(c.max)}" step="0.5" required></td></tr>`).join('')}</tbody></table></div>`+
      field('Tự nhận xét','selfComment','','textarea',true,true);
    modal('Phiếu đánh giá rèn luyện cá nhân',body,f=>{
      if(staffMode&&!staffSelfMode){m=members.find(x=>txt(x.id)===txt(f.get('memberId')))||null;if(!m)return toast('Vui lòng chọn đúng đoàn viên cần đánh giá.');
        if(txt(actorAccount()?.memberId)===txt(m.id))return toast('Đây là hồ sơ của chính bạn. Hãy dùng nút “＋ Tự đánh giá cá nhân”.');}
      const active=all().find(e=>txt(e.memberId)===txt(m.id)&&!isComplete(e)&&e.submittedAt);
      if(active)return toast('Đoàn viên này đã có phiếu đang xử lý; không thể tạo trùng.');
      const selfScores=cs.map((c,i)=>({criterion:c.name,score:Number(f.get('s'+i))}));
      if(selfScores.some((x,i)=>!Number.isFinite(x.score)||x.score<0||x.score>cs[i].max))return toast('Vui lòng nhập điểm hợp lệ trong giới hạn điểm tối đa.');
      const e={id:'DG'+Date.now(),memberId:txt(m.id),memberName:txt(m.name),period:txt(f.get('period')).trim(),criteria:cs,selfScores,selfComment:txt(f.get('selfComment')).trim(),status:staffSelfMode?'Chờ Bí thư':'Chờ phân công',workflowStatus:staffSelfMode?'Chờ Bí thư':'Chờ phân công',sourceType:staffSelfMode?'staff_self':memberMode?'member_self':'committee_created',submittedAt:now(),createdByAccountId:actorId(),createdByRole:txt(currentRole),createdByName:actorName(),assignedCommitteeId:'',assignedBy:'',assignedAt:'',assignmentHistory:[],committee:null,deputy:null,secretary:null,sentToDeputy:false,sentToSecretary:false};
      if(!e.period)return toast('Vui lòng nhập kỳ đánh giá.');
      db.selfEvaluations=db.selfEvaluations||[];db.selfEvaluations.push(e);
      addLog(e,memberMode?'Đoàn viên gửi phiếu':staffSelfMode?'Cán bộ BCH gửi phiếu tự đánh giá':'Cán bộ tạo phiếu cho đoàn viên','',e.workflowStatus,'');
      saveAll();closeModal();if(typeof render==='function')render();toast(staffSelfMode?'Đã gửi phiếu tự đánh giá. Phiếu chuyển trực tiếp đến Bí thư.':'Đã tạo phiếu. Phiếu đang chờ Bí thư phân công.');
    },'Gửi phiếu');
  };

  // Submission path uses the current function's form, then stamps the workflow state after save.
  const priorSelfPage=window.selfEvaluationPage;
  window.selfEvaluationPage=function(){
    if(!isMember())return window.kpiPage();
    const m=typeof resolveCurrentProfileMember==='function'?resolveCurrentProfileMember():(typeof demoMember==='function'?demoMember():null);
    if(!m)return head('Phiếu đánh giá rèn luyện cá nhân','Tài khoản chưa được gắn hồ sơ đoàn viên.','')+'<div class="notice">Liên hệ Bí thư để kiểm tra liên kết tài khoản với hồ sơ đoàn viên.</div>';
    const mine=all().filter(e=>txt(e.memberId)===txt(m.id)).sort((a,b)=>txt(b.submittedAt).localeCompare(txt(a.submittedAt)));
    return head('Phiếu đánh giá rèn luyện cá nhân','Tạo phiếu và theo dõi tiến độ xử lý của cá nhân.',btn('＋ Tạo phiếu đánh giá','openSelfEvaluation()','primary'))+
      `<div class="panel"><h2>Phiếu của bạn</h2>${mine.map(e=>`<article class="notificationitem"><b>${escv(e.period||'')}</b> <span class="pill">${escv(status(e))}</span><p><b>Điểm tự chấm:</b> ${sum(e.selfScores)}</p><p><b>Tự nhận xét:</b> ${escv(e.selfComment||'—')}</p>${isComplete(e)?`<div class="notice"><b>Kết quả: ${escv(e.finalDecision||'')}</b><p>Điểm tổng kết: ${escv(e.finalScore??'—')}</p><p>${escv(e.finalComment||'')}</p></div>`:''}<p class="muted small">Nhận xét nội bộ của BCH không hiển thị tại tài khoản đoàn viên.</p></article>`).join('')||'<div class="empty">Bạn chưa gửi phiếu đánh giá.</div>'}</div>`;
  };

  // Add the secretary's explicit assignment queue before first render.
  ensureLegacy();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{if(typeof render==='function')render();});
  else if(typeof render==='function')render();
})();
