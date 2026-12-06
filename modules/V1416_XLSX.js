
/*
 * V1416 - XLSX writer thuần JavaScript, không phụ thuộc CDN/thư viện ngoài.
 * Tạo workbook Office Open XML hợp lệ bằng ZIP Store (không nén).
 * Mọi nội dung nhập vào được ghi dạng inline string, không thực thi công thức.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.BalangXlsx = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var UTF8 = typeof TextEncoder !== 'undefined' ? new TextEncoder() : null;
  function bytesOf(value) {
    if (value instanceof Uint8Array) return value;
    if (typeof Buffer !== 'undefined' && Buffer.isBuffer(value)) return new Uint8Array(value);
    if (!UTF8) throw new Error('Trình duyệt không hỗ trợ TextEncoder.');
    return UTF8.encode(String(value));
  }
  function concat(parts) {
    var total = parts.reduce(function (n, p) { return n + p.length; }, 0);
    var out = new Uint8Array(total), offset = 0;
    parts.forEach(function (p) { out.set(p, offset); offset += p.length; });
    return out;
  }
  function u16(n) { return [n & 255, (n >>> 8) & 255]; }
  function u32(n) { return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]; }
  var CRC_TABLE = (function () {
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[n] = c >>> 0;
    }
    return table;
  })();
  function crc32(data) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zipStore(files) {
    var localParts = [], centralParts = [], offset = 0;
    var now = new Date();
    var dosTime = ((now.getHours() & 31) << 11) | ((now.getMinutes() & 63) << 5) | (Math.floor(now.getSeconds() / 2) & 31);
    var dosDate = (((Math.max(1980, now.getFullYear()) - 1980) & 127) << 9) | (((now.getMonth() + 1) & 15) << 5) | (now.getDate() & 31);
    files.forEach(function (file) {
      var name = bytesOf(file.name), data = bytesOf(file.data), crc = crc32(data);
      var local = new Uint8Array(30 + name.length), ld = new DataView(local.buffer);
      ld.setUint32(0, 0x04034B50, true); ld.setUint16(4, 20, true); ld.setUint16(6, 0x0800, true);
      ld.setUint16(8, 0, true); ld.setUint16(10, dosTime, true); ld.setUint16(12, dosDate, true);
      ld.setUint32(14, crc, true); ld.setUint32(18, data.length, true); ld.setUint32(22, data.length, true);
      ld.setUint16(26, name.length, true); ld.setUint16(28, 0, true); local.set(name, 30);
      localParts.push(local, data);

      var central = new Uint8Array(46 + name.length), cd = new DataView(central.buffer);
      cd.setUint32(0, 0x02014B50, true); cd.setUint16(4, 20, true); cd.setUint16(6, 20, true);
      cd.setUint16(8, 0x0800, true); cd.setUint16(10, 0, true); cd.setUint16(12, dosTime, true); cd.setUint16(14, dosDate, true);
      cd.setUint32(16, crc, true); cd.setUint32(20, data.length, true); cd.setUint32(24, data.length, true);
      cd.setUint16(28, name.length, true); cd.setUint16(30, 0, true); cd.setUint16(32, 0, true);
      cd.setUint16(34, 0, true); cd.setUint16(36, 0, true); cd.setUint32(38, 0, true); cd.setUint32(42, offset, true);
      central.set(name, 46); centralParts.push(central);
      offset += local.length + data.length;
    });
    var centralBytes = concat(centralParts), localBytes = concat(localParts);
    var end = new Uint8Array(22), ed = new DataView(end.buffer);
    ed.setUint32(0, 0x06054B50, true); ed.setUint16(4, 0, true); ed.setUint16(6, 0, true);
    ed.setUint16(8, files.length, true); ed.setUint16(10, files.length, true);
    ed.setUint32(12, centralBytes.length, true); ed.setUint32(16, localBytes.length, true); ed.setUint16(20, 0, true);
    return concat([localBytes, centralBytes, end]);
  }
  function xml(value) {
    return String(value == null ? '' : value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }
  function columnName(n) {
    var s = '';
    while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  function safeSheetName(name, used) {
    var s = String(name || 'Du_lieu').replace(/[\\/?*:[\]]/g, ' ').trim().slice(0, 31) || 'Du_lieu';
    var base = s, i = 2;
    while (used[s.toLowerCase()]) { var suffix = '_' + i++; s = base.slice(0, 31 - suffix.length) + suffix; }
    used[s.toLowerCase()] = true; return s;
  }
  function normalizeSheets(input) {
    var sheets = Array.isArray(input) ? input : [input];
    if (!sheets.length) throw new Error('Workbook cần ít nhất một trang tính.');
    var used = {};
    return sheets.map(function (sheet, idx) {
      var rows = Array.isArray(sheet.rows) ? sheet.rows : [];
      if (!rows.length) rows = [['Không có dữ liệu']];
      var maxCols = rows.reduce(function (m, row) { return Math.max(m, Array.isArray(row) ? row.length : 1); }, 1);
      var normalized = rows.map(function (row) {
        row = Array.isArray(row) ? row : [row];
        var out = [];
        for (var c = 0; c < maxCols; c++) out.push(row[c] == null ? '' : row[c]);
        return out;
      });
      return { name: safeSheetName(sheet.name || ('Du_lieu_' + (idx + 1)), used), rows: normalized, cols: maxCols };
    });
  }
  function worksheetXml(sheet) {
    var widths = [];
    for (var c = 0; c < sheet.cols; c++) {
      var max = 10;
      sheet.rows.forEach(function (r) { max = Math.max(max, String(r[c] == null ? '' : r[c]).length); });
      widths.push('<col min="' + (c + 1) + '" max="' + (c + 1) + '" width="' + Math.min(48, Math.max(12, max + 2)) + '" customWidth="1"/>');
    }
    var rows = sheet.rows.map(function (row, ri) {
      var cells = row.map(function (value, ci) {
        var ref = columnName(ci + 1) + (ri + 1), style = ri === 0 ? 1 : 2;
        if (typeof value === 'number' && isFinite(value)) return '<c r="' + ref + '" s="' + style + '"><v>' + value + '</v></c>';
        if (typeof value === 'boolean') value = value ? 'Có' : 'Không';
        if (value instanceof Date) value = value.toISOString();
        var text = xml(value);
        return '<c r="' + ref + '" s="' + style + '" t="inlineStr"><is><t xml:space="preserve">' + text + '</t></is></c>';
      }).join('');
      return '<row r="' + (ri + 1) + '" ht="' + (ri === 0 ? 26 : 22) + '" customHeight="1">' + cells + '</row>';
    }).join('');
    var endCell = columnName(sheet.cols) + Math.max(1, sheet.rows.length);
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="22"/><cols>' + widths.join('') + '</cols><sheetData>' + rows + '</sheetData>' +
      '<autoFilter ref="A1:' + endCell + '"/><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/>' +
      '</worksheet>';
  }
  function stylesXml() {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<fonts count="2"><font><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="FF172033"/></font><font><b/><sz val="10"/><name val="Arial"/><family val="2"/><color rgb="FFFFFFFF"/></font></fonts>' +
      '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF004AAD"/><bgColor indexed="64"/></patternFill></fill></fills>' +
      '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE4EAF2"/></left><right style="thin"><color rgb="FFE4EAF2"/></right><top style="thin"><color rgb="FFE4EAF2"/></top><bottom style="thin"><color rgb="FFE4EAF2"/></bottom><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
      '</styleSheet>';
  }
  function buildWorkbook(input) {
    var sheets = normalizeSheets(input);
    var types = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets.map(function (_, i) { return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'; }).join('') + '</Types>';
    var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>';
    var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="18000" windowHeight="9000"/></bookViews><sheets>' +
      sheets.map(function (s, i) { return '<sheet name="' + xml(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>'; }).join('') + '</sheets></workbook>';
    var rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (_, i) { return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>'; }).join('') +
      '<Relationship Id="rId' + (sheets.length + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>';
    var files = [
      { name: '[Content_Types].xml', data: types },
      { name: '_rels/.rels', data: rootRels },
      { name: 'xl/workbook.xml', data: workbook },
      { name: 'xl/_rels/workbook.xml.rels', data: rels },
      { name: 'xl/styles.xml', data: stylesXml() }
    ];
    sheets.forEach(function (s, i) { files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: worksheetXml(s) }); });
    return zipStore(files);
  }
  function download(input, filename) {
    if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') throw new Error('Chức năng tải tệp chỉ dùng trong trình duyệt.');
    var bytes = buildWorkbook(input), blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = String(filename || 'bao-cao-chi-doan.xlsx').replace(/\.xlsx$/i, '') + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
    return bytes.length;
  }
  return { buildWorkbook: buildWorkbook, download: download, crc32: crc32, zipStore: zipStore };
});

