
/* V138.2 — QR scanner final override: BarcodeDetector + jsQR fallback + camera cleanup. */
(function(){
  'use strict';
  let activeStop = null, jsQRPromise = null;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const getActivity = id => (window.db?.activities || []).find(a => String(a.id) === String(id));
  const getMember = () => { try { return typeof window.demoMember === 'function' ? window.demoMember() : null; } catch (_) { return null; } };
  const extractId = raw => {
    const value = String(raw || '').trim(); if (!value) return '';
    try {
      const url = new URL(value, window.location.href);
      let id = url.searchParams.get('checkin'); if (id) return id;
      id = new URLSearchParams(String(url.hash || '').replace(/^#/, '').replace(/^\?/, '')).get('checkin');
      if (id) return id;
    } catch (_) {}
    const match = value.match(/[?&#]checkin=([^&#]+)/i);
    if (!match) return '';
    try { return decodeURIComponent(match[1].replace(/\+/g, '%20')); } catch (_) { return match[1]; }
  };
  function loadJsQR(){
    if (typeof window.jsQR === 'function') return Promise.resolve(true);
    if (jsQRPromise) return jsQRPromise;
    jsQRPromise = new Promise(resolve => {
      const urls = ['https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js','https://unpkg.com/jsqr@1.4.0/dist/jsQR.js'];
      let index = 0, done = false;
      const finish = ok => { if (!done) { done = true; resolve(!!ok); } };
      const next = () => {
        if (typeof window.jsQR === 'function') return finish(true);
        if (index >= urls.length) return finish(false);
        const script = document.createElement('script'); script.src = urls[index++]; script.async = true;
        const timer = window.setTimeout(() => { script.onerror = null; next(); }, 9000);
        script.onload = () => { window.clearTimeout(timer); typeof window.jsQR === 'function' ? finish(true) : next(); };
        script.onerror = () => { window.clearTimeout(timer); next(); };
        document.head.appendChild(script);
      };
      next();
    });
    return jsQRPromise;
  }

  window.scanActivityQR = async function(activityId){
    const activity = getActivity(activityId);
    if (!activity) return window.toast?.('Không tìm thấy hoạt động cần điểm danh.');
    const ended = (typeof window.activityEnded === 'function' && window.activityEnded(activity)) || activity.qrClosed || activity.status === 'Đã kết thúc' || !!activity.endedAt;
    if (ended) return window.toast?.('Hoạt động đã kết thúc. Không thể quét QR.');
    const member = getMember();
    if (!member) return window.v1409NeedMember?window.v1409NeedMember():window.toast?.('Tài khoản chưa được gắn với hồ sơ đoàn viên.');
    if (!window.isSecureContext || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      return window.modal('Không thể mở camera','<div class="notice">Camera chỉ hoạt động trên HTTPS hoặc localhost. Hãy mở website bằng HTTPS và cấp quyền Camera cho trình duyệt.</div>',null,'Đóng');
    }
    if (typeof window.modal !== 'function') return window.toast?.('Không mở được cửa sổ quét QR. Vui lòng tải lại trang.');
    if (activeStop) activeStop();
    window.modal('Quét mã QR điểm danh',`<div class="field full"><p><b>${esc(activity.name || 'Hoạt động')}</b></p><video id="v1382QrVideo" autoplay muted playsinline webkit-playsinline style="display:block;width:100%;max-width:440px;aspect-ratio:4/3;object-fit:cover;background:#111;border-radius:12px;margin:auto"></video><canvas id="v1382QrCanvas" hidden></canvas><div id="v1382QrStatus" class="notice" role="status" aria-live="polite">Đang khởi động camera…</div><p class="small">Đưa toàn bộ mã QR vào khung hình, giữ điện thoại ổn định và đủ ánh sáng.</p></div>`,null,'Đóng');
    const video = document.getElementById('v1382QrVideo'), canvas = document.getElementById('v1382QrCanvas'), status = document.getElementById('v1382QrStatus');
    const ctx = canvas ? canvas.getContext('2d',{willReadFrequently:true}) : null;
    let stream = null, raf = 0, active = true, busy = false, detector = null, detectorErrors = 0, jsqrReady = false, frameNo = 0;
    const setStatus = text => { if (status?.isConnected) status.textContent = text; };
    const stop = () => {
      if (!active && !stream) return;
      active = false;
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      if (stream) { stream.getTracks().forEach(track => { try { track.stop(); } catch (_) {} }); stream = null; }
      if (video) { try { video.pause(); video.srcObject = null; } catch (_) {} }
      document.removeEventListener('keydown', onKey);
      if (activeStop === stop) activeStop = null;
    };
    activeStop = stop; window.__balangQrStop = stop;
    const onKey = event => { if (event.key === 'Escape') stop(); };
    document.addEventListener('keydown', onKey);
    const modalRoot = document.getElementById('modalRoot');
    modalRoot?.querySelectorAll('.close,.modalfoot button').forEach(button => button.addEventListener('click',stop,{once:true}));
    const backdrop = modalRoot?.querySelector('.modalback');
    backdrop?.addEventListener('click',event => { if (event.target === backdrop) stop(); },{once:true});
    document.getElementById('modalForm')?.addEventListener('submit',stop,{once:true});

    async function openCamera(){
      try { return await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}}}); }
      catch (firstError) { try { return await navigator.mediaDevices.getUserMedia({audio:false,video:true}); } catch (_) { throw firstError; } }
    }
    function decodeWithJsQR(){
      if (!window.jsQR || !ctx || !video?.videoWidth) return '';
      const scale = Math.min(1,900/video.videoWidth), width = Math.max(1,Math.round(video.videoWidth*scale)), height = Math.max(1,Math.round(video.videoHeight*scale));
      canvas.width = width; canvas.height = height; ctx.drawImage(video,0,0,width,height);
      const frame = ctx.getImageData(0,0,width,height);
      return window.jsQR(frame.data,width,height,{inversionAttempts:'attemptBoth'})?.data || '';
    }
    function accept(raw){
      if (!raw || busy || !active) return false;
      const scannedId = extractId(raw);
      if (String(scannedId) !== String(activity.id)) { setStatus(scannedId ? 'Mã QR thuộc hoạt động khác. Hãy quét đúng mã QR đang mở.' : 'Mã vừa quét không phải mã điểm danh của Chi đoàn.'); return false; }
      busy = true; stop();
      if (typeof window.closeModal === 'function') window.closeModal();
      if (typeof window.submitQRCheckin === 'function') window.submitQRCheckin(String(activity.id),String(member.id));
      else window.toast?.('Đã đọc được mã QR nhưng không tìm thấy chức năng lưu điểm danh.');
      return true;
    }
    async function tick(){
      if (!active || busy) return;
      frameNo++;
      try {
        if (video?.readyState >= 2 && video.videoWidth > 0) {
          let raw = '';
          if (detector) {
            try { const codes = await detector.detect(video); raw = codes?.[0]?.rawValue || ''; detectorErrors = 0; }
            catch (_) {
              if (++detectorErrors >= 3) {
                detector = null;
                setStatus('Bộ đọc QR tích hợp không hoạt động. Đang chuyển sang chế độ tương thích…');
                jsqrReady = await loadJsQR();
                if (!jsqrReady) setStatus('Không tải được bộ đọc QR dự phòng. Hãy kiểm tra Internet rồi thử lại.');
              }
            }
          }
          if (!raw && !detector && jsqrReady && frameNo % 2 === 0) raw = decodeWithJsQR();
          if (raw && accept(raw)) return;
        }
      } catch (_) { /* Bỏ qua lỗi khung hình tạm thời, tiếp tục quét. */ }
      if (active) raf = window.requestAnimationFrame(tick);
    }
    try {
      stream = await openCamera();
      if (!active || !video) { stop(); return; }
      video.srcObject = stream; video.setAttribute('playsinline',''); video.setAttribute('webkit-playsinline',''); await video.play();
      if ('BarcodeDetector' in window) { try { detector = new window.BarcodeDetector({formats:['qr_code']}); } catch (_) { detector = null; } }
      if (!detector) { setStatus('Đang tải bộ đọc QR tương thích…'); jsqrReady = await loadJsQR(); }
      if (!active) return;
      if (!detector && !jsqrReady) { setStatus('Không tải được bộ đọc QR dự phòng. Hãy kiểm tra Internet, đóng cửa sổ và thử lại.'); return; }
      setStatus(detector ? 'Camera đã sẵn sàng. Đưa mã QR vào giữa khung hình.' : 'Camera đã sẵn sàng. Đang đọc QR bằng chế độ tương thích.');
      raf = window.requestAnimationFrame(tick);
    } catch (error) {
      stop();
      const message = error?.name === 'NotAllowedError' || error?.name === 'PermissionDeniedError' ? 'Bạn chưa cấp quyền Camera. Hãy cho phép Camera trong cài đặt trình duyệt rồi thử lại.' : error?.name === 'NotFoundError' ? 'Thiết bị không tìm thấy camera.' : error?.name === 'NotReadableError' ? 'Camera đang được ứng dụng khác sử dụng. Hãy đóng ứng dụng đó rồi thử lại.' : 'Không mở được camera. Hãy kiểm tra HTTPS, quyền Camera và thử lại.';
      setStatus(message);
    }
  };

  // Also stop the camera when another part of the app closes the shared modal.
  const previousCloseModal = window.closeModal;
  if (typeof previousCloseModal === 'function') window.closeModal = function(){ if (activeStop) activeStop(); return previousCloseModal.apply(this,arguments); };
  window.__BALANG_QR_SCANNER_VERSION__ = '138.2';
})();
