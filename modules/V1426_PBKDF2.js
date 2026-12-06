/* V1426 – PBKDF2-HMAC-SHA256 thuần JavaScript, dùng khi trình duyệt không có crypto.subtle
   (trang mở từ content:// của trình quản lý tệp Android, hoặc máy chủ chạy http thường trong mạng nội bộ).
   Cho kết quả GIỐNG HỆT WebCrypto (đã kiểm thử với Node crypto.pbkdf2). Chạy theo từng đợt để không đơ giao diện. */
(function () {
  'use strict';
  var K = new Int32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
  var H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  var W = new Int32Array(64);
  /* nén một khối: w = 16 từ; st = 8 từ trạng thái (đọc/ghi tại chỗ) */
  function compress(st, w) {
    var i, a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], h = st[7], t1, t2, x, y;
    for (i = 0; i < 16; i++) W[i] = w[i];
    for (i = 16; i < 64; i++) {
      x = W[i - 15]; y = W[i - 2];
      W[i] = (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) + W[i - 7] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + W[i - 16] | 0;
    }
    for (i = 0; i < 64; i++) {
      t1 = h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + W[i] | 0;
      t2 = (((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & b) ^ (a & c) ^ (b & c)) | 0;
      h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
    }
    st[0] = st[0] + a | 0; st[1] = st[1] + b | 0; st[2] = st[2] + c | 0; st[3] = st[3] + d | 0; st[4] = st[4] + e | 0; st[5] = st[5] + f | 0; st[6] = st[6] + g | 0; st[7] = st[7] + h | 0;
  }
  function utf8(s) { var e = unescape(encodeURIComponent(String(s))), o = new Uint8Array(e.length), i; for (i = 0; i < e.length; i++) o[i] = e.charCodeAt(i); return o; }
  function words(bytes, off) { var w = new Int32Array(16), i; for (i = 0; i < 16; i++) w[i] = (bytes[off + 4 * i] << 24) | (bytes[off + 4 * i + 1] << 16) | (bytes[off + 4 * i + 2] << 8) | bytes[off + 4 * i + 3]; return w; }
  /* tiếp tục băm từ trạng thái st (đã xử lý prefix byte) trên dữ liệu bytes, rồi đệm và kết thúc */
  function finish(st, bytes, prefix) {
    var len = bytes.length, total = prefix + len, need = ((len + 9 + 63) >> 6) << 6, buf = new Uint8Array(need), o;
    buf.set(bytes); buf[len] = 0x80;
    var hi = Math.floor(total * 8 / 4294967296), lo = (total * 8) >>> 0;
    buf[need - 8] = hi >>> 24; buf[need - 7] = hi >>> 16; buf[need - 6] = hi >>> 8; buf[need - 5] = hi;
    buf[need - 4] = lo >>> 24; buf[need - 3] = lo >>> 16; buf[need - 2] = lo >>> 8; buf[need - 1] = lo;
    for (o = 0; o < need; o += 64) compress(st, words(buf, o));
    return st;
  }
  function wordsToBytes(st) { var o = new Uint8Array(32), i; for (i = 0; i < 8; i++) { o[4 * i] = st[i] >>> 24; o[4 * i + 1] = st[i] >>> 16; o[4 * i + 2] = st[i] >>> 8; o[4 * i + 3] = st[i]; } return o; }
  function sha256Bytes(bytes) { return wordsToBytes(finish(new Int32Array(H0), bytes, 0)); }
  function hex(b) { var s = '', i; for (i = 0; i < b.length; i++) s += ('0' + b[i].toString(16)).slice(-2); return s; }
  window.BalangPbkdf2Hex = async function (password, salt, iterations) {
    var key = utf8(password); if (key.length > 64) key = sha256Bytes(key);
    var ip = new Uint8Array(64), op = new Uint8Array(64), i;
    for (i = 0; i < 64; i++) { var kb = i < key.length ? key[i] : 0; ip[i] = kb ^ 0x36; op[i] = kb ^ 0x5c; }
    var sI = new Int32Array(H0), sO = new Int32Array(H0); compress(sI, words(ip, 0)); compress(sO, words(op, 0));
    /* U1 = HMAC(P, S || INT(1)) */
    var s0 = utf8(salt), msg = new Uint8Array(s0.length + 4); msg.set(s0); msg[msg.length - 1] = 1;
    var inner = finish(new Int32Array(sI), msg, 64), U = finish(new Int32Array(sO), wordsToBytes(inner), 64);
    var T = new Int32Array(U), w = new Int32Array(16), a = new Int32Array(8), b = new Int32Array(8), n, j, left = Math.max(1, iterations | 0) - 1;
    w[8] = 0x80000000; w[15] = (64 + 32) * 8;
    while (left > 0) {
      var chunk = Math.min(left, 4000);
      for (n = 0; n < chunk; n++) {
        for (j = 0; j < 8; j++) w[j] = U[j];
        a.set(sI); compress(a, w);
        for (j = 0; j < 8; j++) w[j] = a[j];
        b.set(sO); compress(b, w);
        for (j = 0; j < 8; j++) { U[j] = b[j]; T[j] ^= b[j]; }
      }
      left -= chunk;
      if (left > 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    return hex(wordsToBytes(T));
  };
})();
