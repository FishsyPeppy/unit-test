# Hướng dẫn Kiểm thử Dự án (Unit Test Guide)

Tài liệu này hướng dẫn cách thiết lập môi trường và thực thi bộ Unit Test tự động cho phần Backend của dự án.

## 1. Chuẩn bị (Prerequisites)
- **Node.js**: Phiên bản 16.x trở lên.
- **Git**: Để clone mã nguồn.
- **IDE**: Khuyến khích sử dụng [VS Code](https://code.visualstudio.com/).

## 2. Cài đặt (Installation)

### Bước 1: Clone mã nguồn
Nếu bạn đã có mã nguồn trong máy, hãy bỏ qua bước này.
```bash
git clone <url_repository>
cd Auto-test-mobile-using-appium
```

### Bước 2: Cài đặt Dependencies cho Backend
Bạn cần vào thư mục backend để cài đặt các thư viện cần thiết (Jest, ts-jest, v.v.)
```bash
cd Do_An_Backend-develop
npm install
```

## 3. Chạy Kiểm thử (Running Tests)

### Chạy toàn bộ Test Suite
Lệnh này sẽ quét toàn bộ các file test trong dự án và xuất báo cáo.
```bash
# Đảm bảo đang đứng ở thư mục Do_An_Backend-develop
npx jest src/tests/unit/services/
```

### Chạy theo từng cụm tính năng cụ thể
Nếu bạn muốn kiểm tra riêng từng module, hãy trỏ đường dẫn tới thư mục đó:(hoặc đọc file readme trong từng mục ở folder test)

- **Bệnh nhân - Tìm hiểu chuyên khoa**: 
  `npx jest src/tests/unit/services/BN_tim_hieu_chuyen_khoa/`
- **Bác sĩ - Quản lý lịch khám**: 
  `npx jest src/tests/unit/services/BS_quan_ly_lich_kham/`
- **Admin - Quản lý bài viết**: 
  `npx jest src/tests/unit/services/AD_quan_ly_bai_viet/`
- *(Xem thêm các thư mục khác trong `src/tests/unit/services/`)*
**test trong helper**
- ** chỉ cần vào helper và chạy lệnh như trong các tệp readme con là được"

## 4. Cấu trúc và Hướng dẫn chi tiết
Trong mỗi thư mục con của `src/tests/unit/services/`, tôi đã chuẩn bị sẵn một file **`README.md` riêng biệt**. Bạn nên xem các file này để biết:
- Kịch bản test chi tiết (Input/Output).
- Mô tả về các bài test **FAILED (BUG)** để phục vụ báo cáo SQA.
- Cách chạy riêng lẻ từng bài test nhỏ.

## 5. Lưu ý quan trọng
- **An toàn dữ liệu**: Bộ test sử dụng kỹ thuật **Mocking**, do đó nó **KHÔNG** làm thay đổi dữ liệu trong database thật của bạn. Bạn không cần lo lắng về việc Rollback.
- **Báo cáo Lỗi (Bug)**: Hiện tại bộ suite có **7 bài test FAILED (màu đỏ)**. Đây là các lỗi được **mô phỏng cố ý** dựa trên lỗi thực tế để phục vụ việc kiểm soát chất lượng SQA.

---
*Người thực hiện: Antigravity - AI Coding Assistant*

## 6. Công cụ hỗ trợ (Support Tools)

Để thuận tiện cho việc đối chiếu nội dung kịch bản test trong file **`test case sqa.xlsx`** mà không cần mở Excel, tôi đã tạo một công cụ đọc nhanh tại thư mục gốc:

- **File**: `read_excel_tools.ps1`
- **Cách dùng**: Chuột phải vào file chọn "Run with PowerShell" hoặc dùng lệnh:

```powershell
# Đọc Sheet số 1 (Mặc định)
.\read_excel_tools.ps1

# Đọc Sheet số 10 (Quản lý bài viết)
.\read_excel_tools.ps1 -SheetIndex 10

# Đọc Sheet số 7, hiển thị tối đa 50 dòng
.\read_excel_tools.ps1 -SheetIndex 7 -MaxRows 50
```

Công cụ này giúp bạn nhanh chóng xem cột "Expected Output" và "Actual Status" để so sánh với kết quả chạy Unit Test.
