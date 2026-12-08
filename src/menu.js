/*
 * Menu FnB -> file nhập Sapo FnB (26 cột).
 *  parseMenu(lines)  : chữ của menu (dán, đọc từ ảnh/PDF) -> [{name, price, unit, category}]
 *  parsePrices(text) : "S 25k M 30k" / "25k/30k" / "35.000đ" -> [{size, price}]
 *  buildRows(items)  : danh sách món -> các dòng 26 cột (món nhiều size thành nhiều dòng)
 * Chạy được cả trong trình duyệt (window.SapoMenu) lẫn Node (để kiểm thử).
 */
(function (root) {
  "use strict";

  const COLUMNS = [
    "Tên mặt hàng (*)", "Hình đại diện", "Màu đại diện", "Loại mặt hàng",
    "Mã mặt hàng theo giá", "Tên giá", "Loại giá", "Giá bán tại nhà hàng",
    "Giá bán GrabFood", "Giá bán ShopeeFood", "Giá bán Xanh SM Ngon",
    "Giá bán online", "Giá vốn", "Thuế mặt hàng (%)", "Đơn vị",
    "Quản lý mã", "Mã Barcode", "In tem", "Danh mục", "Thực đơn",
    "Thời gian áp dụng", "Đơn vị tính giờ", "Khoảng thời gian đầu tiên",
    "Đơn vị tính giờ của thời gian đầu tiên", "Giá bán cho thời gian đầu tiên",
    "Mô tả",
  ];
  const DEFAULT_SIZE = "Giá mặc định";
  const SIZES = ["S", "M", "L", "XL"];

  // 1 "mẩu giá": tuỳ chọn tên size đứng trước, rồi số tiền
  const TOKEN = /(?:(?<![\p{L}\p{N}])(XL|S|M|L|Nhỏ|Vừa|Lớn|Size\s*[SMLX]+)\s*[:\-=]?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?\s*[kK](?![\p{L}])|\d+)(?:\s*(?:vnđ|vnd|đồng|đ|₫|d)(?![\p{L}]))?/giu;
  // Phần còn lại sau khi bỏ các mẩu giá chỉ được là dấu phân cách
  const SEP_ONLY = /^[\s\/|,;:\-–—().*~]*$/;

  function toNumber(raw) {
    let s = String(raw).trim().replace(/\s+/g, "");
    let k = false;
    if (/[kK]$/.test(s)) { k = true; s = s.slice(0, -1); }
    let n;
    if (/^\d{1,3}([.,]\d{3})+$/.test(s)) n = Number(s.replace(/[.,]/g, ""));
    else n = Number(s.replace(",", "."));
    if (!isFinite(n)) return null;
    if (k) n *= 1000;
    else if (n > 0 && n < 1000) n *= 1000; // menu hay ghi "35" nghĩa là 35.000
    return Math.round(n);
  }

  function normSize(s) {
    if (!s) return null;
    const t = s.replace(/^size\s*/i, "").trim().toUpperCase();
    if (t === "NHỎ") return "S";
    if (t === "VỪA") return "M";
    if (t === "LỚN") return "L";
    return t;
  }

  // Phần giá của 1 dòng -> [{size, price}], hoặc null nếu đoạn này không chỉ toàn giá
  function parsePrices(text) {
    text = String(text == null ? "" : text).trim();
    if (!text) return [];
    const found = [];
    const rest = text.replace(TOKEN, (m, size, num) => { found.push({ size: normSize(size), price: toNumber(num) }); return " "; });
    if (!found.length || !SEP_ONLY.test(rest)) return null;
    if (found.length === 1) return [{ size: found[0].size || DEFAULT_SIZE, price: found[0].price }];
    return found.map((f, i) => ({ size: f.size || SIZES[i] || `Size ${i + 1}`, price: f.price }));
  }

  // Tách "Tên món ..... 25k / 30k" thành tên + giá. Không thấy giá thì cả dòng là tên.
  function splitLine(line) {
    const starts = [];
    TOKEN.lastIndex = 0;
    let m;
    while ((m = TOKEN.exec(line))) { starts.push(m.index); if (m[0] === "") TOKEN.lastIndex++; }
    TOKEN.lastIndex = 0;
    for (const at of starts) {
      if (at === 0) continue; // dòng bắt đầu bằng số: là tên ("7 Up", "3 vị")
      const prices = parsePrices(line.slice(at));
      const name = cleanName(line.slice(0, at));
      if (prices && /\p{L}/u.test(name)) return { name, prices };
    }
    return { name: cleanName(line), prices: [] };
  }

  function cleanName(s) {
    return String(s)
      .replace(/^[\s•·*+–—>●○▪■◦✓✔☆★♥❤→»-]+/u, "")
      .replace(/[\s.…:_\-–—|]+$/u, "")
      .replace(/\s{2,}/g, " ")
      .trim();
  }

  const isUpper = (s) => /\p{Lu}/u.test(s) && s === s.toLocaleUpperCase("vi") && s !== s.toLocaleLowerCase("vi");
  const titleCase = (s) => s.toLocaleLowerCase("vi").replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toLocaleUpperCase("vi"));

  // Chữ cả menu -> danh sách món
  function parseMenu(lines, opts) {
    opts = opts || {};
    let category = opts.category || "";
    const items = [];
    const raw = Array.isArray(lines) ? lines : String(lines || "").split(/\r?\n/);
    for (const line0 of raw) {
      // 1 dòng có thể chứa nhiều món: menu 2 cột, hoặc "Đen • Muối"
      const parts = [];
      for (const p of String(line0).split(/\s{3,}|\t+|\s[•·●|]\s/).map((x) => x.trim()).filter(Boolean)) {
        // Mẩu chỉ toàn giá ("M 30k") là giá của món đứng trước nó trên cùng dòng
        if (parts.length && parsePrices(p)) parts[parts.length - 1] += " " + p;
        else parts.push(p);
      }
      for (const part of parts) {
        const letters = (part.match(/\p{L}/gu) || []).length;
        if (letters < 2) continue; // vết bẩn, ký tự rác của máy đọc
        const bullet = /^[•·*+–—>●○▪■◦✓✔-]/u.test(part);
        const headerMark = /^#+\s*/.test(part) || /:\s*$/.test(part) || /^\[.*\]$/.test(part);
        const { name, prices } = splitLine(part.replace(/^#+\s*/, "").replace(/^\[|\]$/g, ""));
        if (!name) continue;
        const isHeader = !prices.length && !bullet && (headerMark || (isUpper(name) && name.length <= 40));
        if (isHeader) { category = titleCase(name.replace(/:$/, "")); if (category === "Chưa Rõ Danh Mục") category = ""; continue; }
        items.push({ name, price: prices.map((p) => (p.size === DEFAULT_SIZE ? String(p.price) : `${p.size} ${p.price}`)).join(" / "), unit: opts.unit || "", category });
      }
    }
    return items;
  }

  // Danh sách món -> dòng 26 cột theo đúng logic đa mức giá của Sapo FnB
  function buildRows(items) {
    const rows = [];
    const issues = [];
    for (const it of items) {
      const name = cleanName(it.name || "");
      if (!name) continue;
      let prices = parsePrices(it.price);
      if (prices === null) { issues.push(`Giá của “${name}” không đọc được: “${it.price}”, để trống.`); prices = []; }
      if (!prices.length) prices = [{ size: DEFAULT_SIZE, price: null }];
      prices.forEach((p, i) => {
        const r = new Array(COLUMNS.length).fill(null);
        r[5] = p.size;
        r[7] = p.price;
        if (i === 0) {
          r[0] = name;
          r[14] = (it.unit || "").trim() || null;
          r[18] = (it.category || "").trim() || null;
          r[19] = r[18]; // Thực đơn = Danh mục
        }
        rows.push(r);
      });
    }
    return { rows, issues };
  }


  // =====================================================================
  // Chữ đọc từ ảnh (có toạ độ, độ tin cậy) -> danh sách món
  // words: [{text, x0, x1, y0, y1, conf}]
  // =====================================================================
  const VI = "a-zA-ZàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ";
  const OK_CHARS = new RegExp(`[^${VI}0-9()+\\-–/.,:%&']`, "g");
  const BULLET_TOK = /^[s*°+•·«».|:\-–—_¬~=>,;'"`^]+$/;

  function fromOcrWords(words, opts) {
    opts = opts || {};
    const ws = [];
    for (const w of words) {
      const raw = String(w.text || "").trim();
      if (!raw) continue;
      const bullet = BULLET_TOK.test(raw);
      const text = bullet ? "" : raw.replace(OK_CHARS, "");
      const letters = (text.match(/\p{L}/gu) || []).length;
      if (!bullet) {
        if (!/[\p{L}\p{N}]/u.test(text)) continue;
        if (w.conf < 40 && letters <= 3) continue; // mẩu ngắn máy không chắc: thường là rác từ hình vẽ
        if (w.conf < 20) continue;
      }
      ws.push({ ...w, text, text0: raw, bullet, letters });
    }
    const hs = ws.filter((w) => !w.bullet).map((w) => w.y1 - w.y0).sort((a, b) => a - b);
    const h = hs.length ? hs[Math.floor(hs.length / 2)] : 20;

    // Gom thành dòng theo toạ độ y
    const lines = [];
    for (const w of [...ws].sort((a, b) => (a.y0 + a.y1) - (b.y0 + b.y1))) {
      const cy = (w.y0 + w.y1) / 2;
      const ln = lines.find((l) => Math.abs(l.cy - cy) < h * 0.55);
      if (ln) { ln.items.push(w); ln.cy = (ln.cy * (ln.items.length - 1) + cy) / ln.items.length; }
      else lines.push({ cy, items: [w] });
    }
    lines.sort((a, b) => a.cy - b.cy);

    // Trong 1 dòng: tách món ở chỗ có ký hiệu đầu dòng hoặc khoảng trống rộng (menu nhiều cột)
    const segs = [];
    for (const ln of lines) {
      const its = ln.items.sort((a, b) => a.x0 - b.x0);
      let cur = null;
      its.forEach((w, i) => {
        const gap = i ? w.x0 - its[i - 1].x1 : Infinity;
        const next = its[i + 1];
        // "+" "-" nằm sát chữ hai bên là một phần tên ("Khoai môn + sốt", "Cà Rốt - Dứa"), không phải đầu dòng
        if (w.bullet && /^[+\-–]$/.test(w.text0) && cur && cur.words.length && gap < h * 0.9 && next && !next.bullet && next.x0 - w.x1 < h * 0.9) {
          cur.words.push({ ...w, text: w.text0, bullet: false, letters: 0 });
          return;
        }
        if (w.bullet || gap > h * 1.6 || !cur) { if (cur && cur.words.length) segs.push(cur); cur = { words: [] , y: ln.cy }; }
        if (!w.bullet) cur.words.push(w);
      });
      if (cur && cur.words.length) segs.push(cur);
    }

    const items = [], headers = [];
    const W = Math.max(1, ...ws.map((w) => w.x1));
    for (const sg of segs) {
      let text = sg.words.map((w) => w.text).join(" ");
      text = text.replace(/^[-s.,:+]+\s*(?=\p{Lu})/u, "").replace(/\s*[+\-–]\s*$/, "").replace(/(^|\s)s(?=\p{Lu})/gu, "$1").replace(/[.,:\-–]+$/, "").replace(/\s{2,}/g, " ").trim();
      const letters = (text.match(/\p{L}/gu) || []).length;
      const lw = sg.words.filter((w) => w.letters);
      const conf = lw.length ? lw.reduce((s, w) => s + w.conf * w.letters, 0) / lw.reduce((s, w) => s + w.letters, 0) : 0;
      if (letters < 3 || conf < 45) continue; // rác: quá ngắn hoặc máy không chắc
      if (lw.length === 1 && letters <= 3 && conf < 80) continue;
      const { name, prices } = splitLine(text);
      if (!name) continue;
      const x0 = sg.words[0].x0;
      const ups = (name.match(/\p{Lu}/gu) || []).length;
      if (prices.length === 0 && !isUpper(name) && letters > 8 && ups / letters > 0.6) continue; // khẩu hiệu in hoa đọc lỗi
      if (!prices.length && isUpper(name)) {
        // Chữ in hoa không có giá: tên danh mục nếu đọc chắc, còn lại là khẩu hiệu/tiêu đề đọc lỗi -> bỏ
        if (letters >= 4 && name.length <= 30 && conf >= 60) headers.push({ name: titleCase(name), x0, y: sg.y });
        continue;
      }
      items.push({
        name,
        price: prices.map((p) => (p.size === DEFAULT_SIZE ? String(p.price) : `${p.size} ${p.price}`)).join(" / "),
        unit: opts.unit || "",
        category: opts.category || "",
        low: conf < 75 || /\p{Ll}\p{Lu}/u.test(name),
        x0, y: sg.y,
      });
    }
    // Menu chia ô nhiều cột: món thuộc danh mục gần nhất phía trên, cùng cột
    for (const it of items) {
      const hd = headers.filter((hh) => hh.y < it.y && it.y - hh.y < h * 9 && Math.abs(hh.x0 - it.x0) < W * 0.25).sort((a, b) => b.y - a.y)[0];
      if (hd) it.category = hd.name;
      delete it.x0; delete it.y;
    }
    return items;
  }

  async function toXlsx(ExcelJS, items) {
    const { rows, issues } = buildRows(items);
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet("Sheet1");
    ws.addRow(COLUMNS);
    rows.forEach((r) => ws.addRow(r));
    const head = ws.getRow(1);
    head.height = 30;
    head.eachCell((c) => {
      c.font = { bold: true, name: "Arial" };
      c.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD9E1F2" } };
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
    });
    ws.columns.forEach((col, i) => { col.width = i === 0 ? 34 : [5, 7, 14, 18, 19].includes(i) ? 18 : 14; });
    return { buffer: await wb.xlsx.writeBuffer(), rows: rows.length, issues };
  }

  const api = { COLUMNS, DEFAULT_SIZE, parseMenu, fromOcrWords, parsePrices, splitLine, buildRows, toXlsx, toNumber };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SapoMenu = api;
})(typeof window !== "undefined" ? window : globalThis);
