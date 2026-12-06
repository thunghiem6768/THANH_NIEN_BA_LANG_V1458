
(function(){
'use strict';
/* V140.7: cổng đăng nhập. Không còn vai trò Khách; chỉ trang xác minh giấy chứng nhận (#certificate=) mở công khai.
   Lưu ý: dữ liệu vẫn nằm trong trình duyệt (localStorage) nên đây là lớp chặn giao diện, chưa thay cho đăng nhập phía máy chủ. */
const SKEY='balang_session',FKEY='balang_login_fail',ITER=20000,MIN=8;
const ROLES=['Bí thư','Phó Bí thư','Ủy viên BCH','Đoàn viên'];
const q=s=>document.querySelector(s);
const accs=()=>Array.isArray(db.accounts)?db.accounts:(db.accounts=[]);
const norm=s=>String(s==null?'':s).trim().toLowerCase();
const isCert=()=>/^#certificate=/.test(location.hash);
try{delete rolePagePermissions['Khách']}catch(e){}
if(window.BALANG_API_URL)return; // chế độ máy chủ: BACKEND_CLIENT.js đảm nhận đăng nhập
/* ---- SHA-256 thuần JS (đồng bộ) ---- */
const K=[],H0=[];(function(){let n=2,c=0;while(c<64){let p=true;for(let i=2;i*i<=n;i++)if(n%i===0){p=false;break}if(p){if(c<8)H0[c]=(Math.pow(n,.5)%1)*4294967296|0;K[c]=(Math.pow(n,1/3)%1)*4294967296|0;c++}n++}})();
function sha256(m){const l=m.length,nw=(((l+8)>>6)+1)<<4,w=new Uint32Array(nw);
 for(let i=0;i<l;i++)w[i>>2]|=m[i]<<(24-(i&3)*8);w[l>>2]|=0x80<<(24-(l&3)*8);w[nw-1]=l*8;
 let h=H0.slice();const x=new Uint32Array(64);
 for(let o=0;o<nw;o+=16){for(let i=0;i<16;i++)x[i]=w[o+i];
  for(let i=16;i<64;i++){const a=x[i-15],b=x[i-2];x[i]=(x[i-16]+(((a>>>7)|(a<<25))^((a>>>18)|(a<<14))^(a>>>3))+x[i-7]+(((b>>>17)|(b<<15))^((b>>>19)|(b<<13))^(b>>>10)))|0}
  let a=h[0],b=h[1],c=h[2],d=h[3],e=h[4],f=h[5],g=h[6],k=h[7];
  for(let i=0;i<64;i++){const t1=(k+(((e>>>6)|(e<<26))^((e>>>11)|(e<<21))^((e>>>25)|(e<<7)))+((e&f)^(~e&g))+K[i]+x[i])|0;
   const t2=((((a>>>2)|(a<<30))^((a>>>13)|(a<<19))^((a>>>22)|(a<<10)))+((a&b)^(a&c)^(b&c)))|0;
   k=g;g=f;f=e;e=(d+t1)|0;d=c;c=b;b=a;a=(t1+t2)|0}
  h=[(h[0]+a)|0,(h[1]+b)|0,(h[2]+c)|0,(h[3]+d)|0,(h[4]+e)|0,(h[5]+f)|0,(h[6]+g)|0,(h[7]+k)|0]}
 const out=new Uint8Array(32);for(let i=0;i<8;i++){out[i*4]=h[i]>>>24;out[i*4+1]=h[i]>>>16;out[i*4+2]=h[i]>>>8;out[i*4+3]=h[i]}return out}
const utf8=s=>{const e=unescape(encodeURIComponent(String(s))),o=new Uint8Array(e.length);for(let i=0;i<e.length;i++)o[i]=e.charCodeAt(i);return o};
const hex=b=>Array.from(b).map(v=>('0'+v.toString(16)).slice(-2)).join('');
window.v1407Sha256Hex=s=>hex(sha256(utf8(s)));
function hashPw(pw,salt){const s=utf8(salt);let h=sha256(utf8(salt+':'+pw));for(let i=0;i<ITER;i++){const b=new Uint8Array(h.length+s.length);b.set(h);b.set(s,h.length);h=sha256(b)}return hex(h)}
function randSalt(){const a=new Uint8Array(16);if(window.crypto&&crypto.getRandomValues)crypto.getRandomValues(a);else for(let i=0;i<16;i++)a[i]=Math.floor(Math.random()*256);return hex(a)}
const same=(a,b)=>{a=String(a);b=String(b);if(a.length!==b.length)return false;let r=0;for(let i=0;i<a.length;i++)r|=a.charCodeAt(i)^b.charCodeAt(i);return r===0};
function setPw(a,pw){a.passwordSalt=randSalt();a.passwordHash=hashPw(pw,a.passwordSalt);a.passwordSet=true;a.passwordUpdatedAt=new Date().toISOString();a.passwordHint='Mật khẩu đăng nhập đã được băm, không lưu bản rõ'}
const pwOk=(a,pw)=>!!(a&&a.passwordHash&&a.passwordSalt&&same(hashPw(pw,a.passwordSalt),a.passwordHash));
/* ---- Phiên đăng nhập (đóng trình duyệt là hết) ---- */
const sess=()=>{try{return JSON.parse(sessionStorage.getItem(SKEY)||'null')}catch(e){return null}};
const sessAccount=()=>{const s=sess();if(!s)return null;const a=accs().find(x=>String(x.id)===String(s.accountId));return a&&a.status==='Đang hoạt động'&&ROLES.includes(a.role)?a:null};
function applySession(a){currentRole=a.role;localStorage.setItem('balang_role',a.role);localStorage.setItem('balang_current_account_id',String(a.id));
 const m=(db.members||[]).find(x=>String(x.id)===String(a.memberId));activeDemoName=m?m.name:'';localStorage.setItem('balang_demo_name',activeDemoName)}
/* ---- Giao diện cổng ---- */
const IN='width:100%;box-sizing:border-box;padding:10px;margin:4px 0 10px;border:1px solid #c9d6ce;border-radius:8px;font-size:15px';
const needSetup=()=>!accs().some(a=>a.passwordHash);
function gateHtml(setup){const brandLogo=(db&&db.settings&&db.settings.logoData)||window.BALANG_DEFAULT_LOGO||'assets/logo-doan.png',brandName=(db&&db.settings&&db.settings.brandName)||'CHI ĐOÀN THÔN BA LĂNG';return `<form id="loginForm" style="background:#fff;border-radius:16px;box-shadow:0 8px 30px rgba(0,0,0,.12);padding:24px 22px;max-width:400px;width:100%"><div style="display:flex;align-items:center;gap:13px;margin:0 0 16px"><img src="${String(brandLogo).replace(/&/g,'&amp;').replace(/\"/g,'&quot;')}" alt="Logo Chi đoàn" style="width:58px;height:58px;flex:0 0 58px;object-fit:contain;border-radius:50%;background:#fff;border:1px solid #e2e8f0;padding:3px"><div style="min-width:0"><h1 style="margin:0 0 3px;font-size:17px;line-height:1.25;color:#004aad">${String(brandName).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}</h1><small style="color:#64748b">Cổng thông tin &amp; điều hành</small></div></div><p style="margin:0 0 16px;color:#5b6b63;font-size:14px">${setup?'Thiết lập lần đầu: tạo tài khoản Bí thư.':'Đăng nhập để vào hệ thống.'}</p><label style="font-size:13px;font-weight:600" for="lgUser">Tên đăng nhập</label><input id="lgUser" autocomplete="username" required style="${IN}"><label style="font-size:13px;font-weight:600" for="lgPw">Mật khẩu${setup?' (từ '+MIN+' ký tự)':''}</label><input id="lgPw" type="password" autocomplete="${setup?'new-password':'current-password'}" required style="${IN}">${setup?`<label style="font-size:13px;font-weight:600" for="lgPw2">Nhập lại mật khẩu</label><input id="lgPw2" type="password" autocomplete="new-password" required style="${IN}">`:''}<p id="lgErr" role="alert" style="color:#b42318;min-height:18px;font-size:13px;margin:4px 0 8px"></p><button type="submit" style="width:100%;padding:11px;border:0;border-radius:8px;background:#004aad;color:#fff;font-size:15px;font-weight:700;cursor:pointer">${setup?'Tạo tài khoản và vào':'Đăng nhập'}</button><p style="font-size:12px;color:#5b6b63;margin:12px 0 0">${setup?'Chỉ dùng khi hệ thống chưa có tài khoản nào.':'Quên mật khẩu hoặc chưa có tài khoản? Liên hệ Bí thư chi đoàn.'}</p><button type="button" id="lgServer" style="width:100%;margin-top:10px;padding:9px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#334e73;font-size:13px;cursor:pointer">⚙ Kết nối máy chủ dùng chung</button>${setup?'':'<button type="button" id="lgReset" style="background:none;border:0;color:#b42318;cursor:pointer;font-size:12px;padding:0;margin-top:8px;text-align:left">Quên mật khẩu (bản demo)? Xóa dữ liệu demo trên máy này</button>'}</form>`}
/* Bản demo: cho phép xóa dữ liệu trên chính trình duyệt này để tạo lại tài khoản (bản máy chủ dùng mã khôi phục). */
function wipeLocal(){const v=prompt('Thao tác này XÓA TOÀN BỘ dữ liệu demo lưu trên trình duyệt này (đoàn viên, hoạt động, tài khoản…). Gõ XOA để xác nhận.');if(!v||v.trim().toUpperCase()!=='XOA')return;try{Storage.prototype.setItem=function(){}}catch(e){}Object.keys(localStorage).filter(k=>k.indexOf('balang_')===0).forEach(k=>localStorage.removeItem(k));try{sessionStorage.removeItem(SKEY)}catch(e){}try{location.reload()}catch(e){}}
function showGate(){const setup=needSetup();let g=q('#loginGate');if(!g){g=document.createElement('div');g.id='loginGate';document.body.appendChild(g)}
 g.setAttribute('style','position:fixed;inset:0;z-index:99999;background:#eef4ff;display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto');
 g.innerHTML=gateHtml(setup);g.querySelector('form').addEventListener('submit',e=>{e.preventDefault();setup?doSetup():doLogin()});const rb=g.querySelector('#lgReset');if(rb)rb.addEventListener('click',wipeLocal);const sv=g.querySelector('#lgServer');if(sv)sv.addEventListener('click',()=>{const u=prompt('Nhập địa chỉ máy chủ dùng chung (ví dụ https://chidoan.example.com).\n\nDữ liệu hiện có trên máy này được giữ lại dưới dạng bản dự phòng và có thể nhập lên máy chủ sau khi đăng nhập Bí thư.');if(!u)return;if(!/^https?:\/\//i.test(u.trim())){alert('Địa chỉ phải bắt đầu bằng http:// hoặc https://');return}try{localStorage.setItem('balang_api_url',u.trim())}catch(e){}location.reload()})}
const err=m=>{const e=q('#lgErr');if(e)e.textContent=m;return false};
function enter(a){localStorage.removeItem(FKEY);sessionStorage.setItem(SKEY,JSON.stringify({accountId:a.id,at:Date.now()}));applySession(a);a.lastLoginAt=new Date().toISOString();try{logAction('Đăng nhập',a.name)}catch(e){}try{save()}catch(e){}unlock();window.render()}
function doLogin(){const f=(()=>{try{return JSON.parse(localStorage.getItem(FKEY)||'{}')}catch(e){return{}}})();
 const wait=Math.ceil(((f.until||0)-Date.now())/1000);if(wait>0)return err('Bạn nhập sai quá nhiều lần. Thử lại sau '+wait+' giây.');
 const u=norm(q('#lgUser').value),pw=q('#lgPw').value;
 const a=accs().filter(x=>norm(x.username||x.name)===u&&x.status==='Đang hoạt động'&&ROLES.includes(x.role)).find(x=>pwOk(x,pw));
 if(a)return enter(a);
 let n=(f.n||0)+1,until=0;if(n>=5){n=0;until=Date.now()+60000}localStorage.setItem(FKEY,JSON.stringify({n,until}));return err('Sai tên đăng nhập hoặc mật khẩu.')}
function doSetup(){if(!needSetup())return showGate();const name=String(q('#lgUser').value).trim(),pw=q('#lgPw').value,pw2=q('#lgPw2').value;
 if(!name)return err('Vui lòng nhập tên đăng nhập.');if(pw.length<MIN)return err('Mật khẩu cần từ '+MIN+' ký tự.');if(norm(pw)===norm(name))return err('Mật khẩu không được trùng tên đăng nhập.');if(pw!==pw2)return err('Hai mật khẩu chưa trùng khớp.');
 let a=accs().find(x=>x.role==='Bí thư'&&norm(x.username||x.name)===norm(name));if(!a){a={id:'TK'+Date.now(),name,username:name,role:'Bí thư',status:'Đang hoạt động'};accs().push(a)}
 setPw(a,pw);enter(a)}
function dropPickers(){const rp=q('#rolePicker');if(rp&&rp.parentElement)rp.parentElement.remove()}
function lock(){dropPickers();const lay=q('.layout');if(lay){lay.style.visibility='hidden';lay.setAttribute('inert','')}const c=q('#content');if(c)c.innerHTML='';
 document.body.classList.remove('cert-public');currentRole='Đoàn viên';activeDemoName='';localStorage.setItem('balang_role','Đoàn viên');localStorage.removeItem('balang_current_account_id');showGate()}
function unlock(){const g=q('#loginGate');if(g)g.remove();const lay=q('.layout');if(lay){lay.style.visibility='';lay.removeAttribute('inert')}}
function logout(){try{logAction('Đăng xuất','')}catch(e){}sessionStorage.removeItem(SKEY);localStorage.removeItem('balang_current_account_id');window.render()}
/* ---- Mật khẩu: Bí thư đặt cho người khác; mỗi người tự đổi của mình ---- */
const pwFields=(cur)=>(cur?`<div class="field"><label>Mật khẩu hiện tại</label><input name="cur" type="password" autocomplete="current-password" required></div>`:'')+`<div class="field"><label>Mật khẩu mới (từ ${MIN} ký tự)</label><input name="pw" type="password" autocomplete="new-password" required minlength="${MIN}"></div><div class="field"><label>Nhập lại mật khẩu mới</label><input name="pw2" type="password" autocomplete="new-password" required minlength="${MIN}"></div>`;
const pwCheck=(f,name)=>{const pw=String(f.get('pw')||'');if(pw.length<MIN)return 'Mật khẩu cần từ '+MIN+' ký tự.';if(pw!==f.get('pw2'))return 'Hai mật khẩu chưa trùng khớp.';if(norm(pw)===norm(name))return 'Mật khẩu không được trùng tên đăng nhập.';return ''};
window.openLoginPassword=function(id){if(currentRole!=='Bí thư')return toast('Chỉ Bí thư được đặt mật khẩu đăng nhập cho tài khoản khác.');
 const a=accs().find(x=>String(x.id)===String(id));if(!a)return toast('Không tìm thấy tài khoản.');
 modal('Đặt mật khẩu đăng nhập — '+a.name,pwFields(false),f=>{const m=pwCheck(f,a.name);if(m)return toast(m);setPw(a,String(f.get('pw')));logAction('Đặt mật khẩu đăng nhập',a.name);save();closeModal();render();toast('Đã đặt mật khẩu đăng nhập.')})};
window.openMyPassword=function(){const a=sessAccount();if(!a)return;
 modal('Đổi mật khẩu của tôi',pwFields(!!a.passwordHash),f=>{if(a.passwordHash&&!pwOk(a,String(f.get('cur')||'')))return toast('Mật khẩu hiện tại chưa đúng.');const m=pwCheck(f,a.name);if(m)return toast(m);setPw(a,String(f.get('pw')));logAction('Đổi mật khẩu',a.name);save();closeModal();toast('Đã đổi mật khẩu.')})};
const _ap=window.accountsPage;
if(typeof _ap==='function')window.accountsPage=function(){const h=_ap.apply(this,arguments);if(currentRole!=='Bí thư')return h;
 return String(h).replace(/<button class="actionbtn" onclick="openAccount\('([^']+)'\)">/g,(m,id)=>{const a=accs().find(x=>String(x.id)===id);return `<button class="actionbtn" onclick="openLoginPassword('${id}')">${a&&a.passwordHash?'Đổi mật khẩu đăng nhập':'⚠ Đặt mật khẩu đăng nhập'}</button> `+m})};
/* ---- Giấy chứng nhận: mã QR mang sẵn thông tin chữ để người ngoài xem được ngay ---- */
const b64u=s=>btoa(unescape(encodeURIComponent(s))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64u=t=>{t=t.replace(/-/g,'+').replace(/_/g,'/');while(t.length%4)t+='=';return decodeURIComponent(escape(atob(t)))};
window.v1407CertToken=function(c){return 'v1.'+b64u(JSON.stringify({c:String(c.code||''),t:String(c.title||''),n:String(c.memberName||''),y:String(c.year||'')}))};
const _rpc=window.renderPublicCertificate;
window.renderPublicCertificate=function(code){code=String(code||'');if(!Array.isArray(db.certificates))db.certificates=[];
 if(code.slice(0,3)==='v1.'){let p=null;try{p=JSON.parse(unb64u(code.slice(3)))}catch(e){}
  if(p&&typeof p.c==='string'&&p.c){const local=db.certificates.find(x=>x.code===p.c),c=local||{code:p.c,title:p.t,memberName:p.n,year:p.y,certificateFile:''},saved=db.certificates;db.certificates=[c];
   try{_rpc(c.code)}finally{db.certificates=saved}
   const ct=q('#content');if(ct&&!local){ct.innerHTML=ct.innerHTML.replace('<p>Chưa có ảnh bản giấy chứng nhận được tải lên.</p>','<p class="muted small">Thông tin lấy từ mã QR in trên giấy chứng nhận. Cần xác minh chính thức, vui lòng liên hệ Chi đoàn.</p>')}
   return}
  return _rpc('')}
 return _rpc(code)};
/* ---- render có cổng ---- */
const _render=window.render;
window.render=function(){
 if(isCert()){unlock();dropPickers();document.body.classList.add('cert-public');return _render.apply(this,arguments)}
 document.body.classList.remove('cert-public');
 /* V1418 PREVIEW: không dùng cổng đăng nhập mô phỏng. Bộ chọn vai trò chỉ để xem giao diện. */
 if(window.BALANG_PREVIEW_MODE===true){
   unlock();
   const r=_render.apply(this,arguments);
   const lbl=q('#activeUserLabel');if(lbl)lbl.textContent=((typeof activeDemoName!=='undefined'&&activeDemoName)||currentRole);
   const rp=q('#rolePicker');if(rp){rp.style.display='';rp.value=currentRole;}
   const mp=q('#demoMemberPicker');if(mp)mp.style.display='';
   return r;
 }
 const a=sessAccount();if(!a){lock();return}
 unlock();const r=_render.apply(this,arguments);
 const lbl=q('#activeUserLabel');if(lbl)lbl.textContent=(window.v1409DispName?window.v1409DispName(a):a.name)+' · '+a.role;
 dropPickers();return r};
window.addEventListener('hashchange',()=>window.render());
/* ---- khởi động ---- */
if(!q('#v1407-style')){const st=document.createElement('style');st.id='v1407-style';st.textContent='.cert-public .sidebar,.cert-public .topbar,.cert-public .footer{display:none!important}.cert-public .layout{display:block}';document.head.appendChild(st)}
window.v1409Account={password:()=>window.openMyPassword(),logout:logout}; // nút hiện ở thanh tab dưới (UI_V1409.js)
if(!isCert()&&window.BALANG_PREVIEW_MODE!==true){const a=sessAccount();if(a)applySession(a);else{currentRole='Đoàn viên';activeDemoName=''}}
if(window.BALANG_PREVIEW_MODE===true){try{currentRole=localStorage.getItem('balang_role')||'Bí thư';activeDemoName=localStorage.getItem('balang_demo_name')||'';}catch(e){currentRole='Bí thư';activeDemoName=''}}
window.render();
})();
