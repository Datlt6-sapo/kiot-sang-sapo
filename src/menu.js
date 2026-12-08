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
        if (isHeader) { category = titleCase(name.replace(/:$/, "")); continue; }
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

  const api = { COLUMNS, DEFAULT_SIZE, parseMenu, parsePrices, splitLine, buildRows, toXlsx, toNumber };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SapoMenu = api;
})(typeof window !== "undefined" ? window : globalThis);
