/* GitHub Pages -> Apps Script HtmlService iframe bridge. */
(function(){'use strict';
 var url=String(window.BALANG_GAS_BRIDGE_URL||'').trim(),frame=null,port=null,ready=false,connecting=null,seq=0,pending=new Map();
 function ensure(){
  if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec(?:\?.*)?$/.test(url))return Promise.reject(new Error('Chưa cấu hình URL Google Apps Script Web App /exec trong CAU_HINH.js.'));
  if(ready&&port)return Promise.resolve(); if(connecting)return connecting;
  connecting=new Promise(function(resolve,reject){
   frame=document.getElementById('balangGasBridgeFrame'); if(!frame){frame=document.createElement('iframe');frame.id='balangGasBridgeFrame';frame.title='Kết nối Google Apps Script';frame.setAttribute('aria-hidden','true');frame.style.cssText='position:fixed;width:1px;height:1px;left:-30px;top:-30px;opacity:0;pointer-events:none;border:0';document.body.appendChild(frame);}
   var settled=false,t=setTimeout(function(){if(!settled){settled=true;connecting=null;reject(new Error('Hết thời gian kết nối Google Apps Script. Kiểm tra URL và quyền triển khai Web App.'));}},20000);
   frame.onload=function(){try{var ch=new MessageChannel();port=ch.port1;port.onmessage=function(ev){var m=ev.data||{};if(m.type==='BALANG_READY'){ready=true;if(!settled){settled=true;clearTimeout(t);connecting=null;resolve();}return;}var p=pending.get(m.id);if(!p)return;pending.delete(m.id);if(m.ok)p.resolve({ok:true,data:m.data});else{var e=new Error(m.error||'Lỗi Apps Script');e.code=m.code||'GAS_ERROR';e.data=m.data||null;p.reject(e);}};port.start();frame.contentWindow.postMessage({type:'BALANG_BRIDGE_INIT',clientOrigin:location.origin},'*',[ch.port2]);}catch(e){if(!settled){settled=true;clearTimeout(t);connecting=null;reject(e);}}};
   frame.onerror=function(){if(!settled){settled=true;clearTimeout(t);connecting=null;reject(new Error('Không tải được cầu nối Apps Script.'));}};
   frame.src=url+(url.indexOf('?')>=0?'&':'?')+'bridge=1';
  });return connecting;
 }
 window.BalangGasApi=async function(action,body){await ensure();var id='r'+(++seq)+'-'+Date.now();return new Promise(function(resolve,reject){var t=setTimeout(function(){pending.delete(id);reject(new Error('Máy chủ không phản hồi trong 45 giây.'));},45000);pending.set(id,{resolve:function(v){clearTimeout(t);resolve(v);},reject:function(e){clearTimeout(t);reject(e);}});port.postMessage({id:id,request:Object.assign({action:action,clientOrigin:location.origin},body||{})});});};
 window.addEventListener('pagehide',function(){try{if(port)port.close();}catch(_){}});
})();
