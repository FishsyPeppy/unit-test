# Unit Testing - Quản lý Dịch vụ y tế

Thư mục này chứa các unit test cho module Quản lý Dịch vụ y tế (Admin).

## Cấu trúc thư mục

- `medical-service.service.test.ts`: Kiểm thử quản lý dịch vụ y tế, gán bác sĩ và validation giá tiền.

## Phạm vi kiểm thử

### Medical Service
- Lấy danh sách dịch vụ, format giá tiền theo định dạng VNĐ.
- Phân loại dịch vụ phổ biến (dựa trên số lượng sử dụng).
- Tạo dịch vụ mới gắn với Khoa và Phòng.
- Ràng buộc bác sĩ khi đăng ký phụ trách dịch vụ:
  - Bác sĩ phải tồn tại.
  - Bác sĩ phải thuộc cùng khoa với dịch vụ đó (Ràng buộc nghiệp vụ quan trọng).
- Xóa dịch vụ và kiểm tra sự tồn tại.

## Hướng dẫn chạy test

Chạy tất cả các test trong thư mục này:
```bash
npm test src/tests/unit/services/AD_quan_ly_dich_vu_y_te/
```
