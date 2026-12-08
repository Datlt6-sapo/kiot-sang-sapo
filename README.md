# Kiot sang Sapo

Dùng online: https://datlt6-sapo.github.io/kiot-sang-sapo/ (hoặc mở `Kiot sang Sapo.html` trên máy). Thả file KiotViet hoặc file Excel từ phần mềm khác vào, file Sapo tự tải về. Dữ liệu không rời máy.

PDF và ảnh chụp bảng: PDF có chữ thì đọc thẳng; ảnh chụp hoặc PDF scan thì nhận dạng chữ tiếng Việt (Tesseract) ngay trong trình duyệt, cần mạng ở lần đầu để tải bộ nhận dạng. Luôn có bước soát, sửa bảng trước khi ghép cột. Ảnh HEIC của iPhone chỉ mở được trên Safari.

File lạ: ứng dụng tự tìm dòng tiêu đề và đoán cột. Cột nào chưa chắc thì hiện màn hình ghép cột để bạn chọn, và nhớ cách ghép cho các file cùng kiểu (lưu trong trình duyệt).

| File KiotViet | File Sapo tạo ra |
|---|---|
| Danh sách hàng hóa | `San_pham_don_le`, `San_pham_quy_doi` |
| Danh sách khách hàng | `Khach_hang_Sapo`, `Cong_no_khach_hang_Sapo` |

## FnB (nhà hàng, quán)

Thẻ **FnB** trên trang: thả ảnh menu, PDF hoặc dán chữ của menu. Ứng dụng tách tên món, giá theo size (S/M/L), danh mục, cho soát sửa rồi xuất `Sapo_FnB_Import_dd_mm_yyyy.xlsx` đúng 26 cột mẫu nhập mặt hàng Sapo FnB (món nhiều size: các size sau để trống tên món; `Thực đơn` = `Danh mục`). Mở thẳng thẻ FnB: thêm `#fnb` vào cuối link.

## Skill cho Claude

Thư mục `skills/`, tải trên trang ở cuối mỗi thẻ:

| Thẻ | Skill |
|---|---|
| Bán lẻ | `kiotviet-sapo-split.zip`, `kiotviet-khach-hang-cong-no.zip` |
| FnB | `sapo-fnb-import.zip` |

## Cấu trúc

- `src/convert.js`: toàn bộ quy tắc chuyển đổi. Danh sách cột Sapo và các tên gọi cột quen thuộc nằm trong `SCHEMAS`, thêm tên gọi mới vào `aliases`.
- `src/extract.js`: đọc bảng từ PDF (pdf.js) và ảnh (Tesseract): xoá đường kẻ, xoay thẳng ảnh, chia cột theo đường kẻ hoặc khoảng trống.
- `src/menu.js`: đọc menu FnB (tên món, giá, size, danh mục) và ghi file 26 cột Sapo FnB.
- `src/app.html`: giao diện, 2 thẻ Bán lẻ / FnB.
- `assets/`: file mẫu nhập của Sapo và danh mục hành chính `dmhc_63tinh.csv`.
- `vendor/`: SheetJS (đọc file) và ExcelJS (ghi vào mẫu, giữ định dạng).

Sửa xong thì chạy `node build.js` để tạo lại file HTML.

Cập nhật mẫu Sapo hoặc DMHC: thay file trong `assets/` (giữ nguyên tên) rồi build lại.
