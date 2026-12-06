# Website Thanh niên Ba Lăng — V1458 frontend source

Đây là gói **mã nguồn giao diện/PWA để lưu phiên bản trong GitHub**, không phải gói triển khai hoàn chỉnh.

## Thành phần
- `index.html`, các tệp JavaScript ở thư mục gốc và `modules/`: giao diện và các mô-đun được trang nạp trực tiếp.
- `assets/`, `icons/`, `manifest.webmanifest`, `sw.js`: hình ảnh, biểu tượng và cấu hình PWA.
- `CAU_HINH.js`: cấu hình URL Apps Script hiện đang là giá trị chờ điền.

## Ranh giới lưu trữ
- Repository phải để **Private**.
- Không bật GitHub Pages hoặc xuất bản công khai từ repository này.
- Backend (`Code.gs`, `Bridge.html`, `appsscript.json`) tiếp tục được quản lý trong dự án Google Apps Script riêng; không đưa dữ liệu Google Sheets, tệp Drive, mã thiết lập, token, mật khẩu hoặc bản sao lưu vào GitHub.

## Trạng thái rà soát
Đây là ảnh chụp mã nguồn frontend từ gói hợp nhất V1458 ngày 05/12/2026, được đóng gói lại theo đúng đường dẫn mà `index.html` và `sw.js` tham chiếu. Việc kiểm tra cấu trúc tĩnh không đồng nghĩa đã kiểm thử đăng nhập/phân quyền trên hệ thống Google thật.

**Chưa triển khai bản này cho người dùng.** Cần rà soát thêm yêu cầu hiện hành rằng mọi nội dung/chức năng đều phải yêu cầu đăng nhập và không có lối truy cập công khai; mã nguồn nền hiện vẫn còn dấu vết luồng khách/QR chứng nhận công khai trong các mô-đun cũ. Đồng thời cần cấu hình URL Web App thật trong `CAU_HINH.js` tại bước triển khai có kiểm soát.
