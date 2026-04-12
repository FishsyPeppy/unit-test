# Unit Testing - Quản lý Khoa & Phòng

Thư mục này chứa các unit test cho module Quản lý Khoa và Quản lý Phòng (Tòa nhà, Phòng bệnh).

## Cấu trúc thư mục

- `room.service.test.ts`: Kiểm thử logic nghiệp vụ liên quan đến Tòa nhà và Phòng.
- `department.service.test.ts`: Kiểm thử logic nghiệp vụ liên quan đến Khoa (CRUD, gán phòng, ràng buộc nhân sự).

## Phạm vi kiểm thử

### Room Service
- Lấy danh sách tòa nhà và phòng.
- Tạo phòng mới với ràng buộc:
  - Tòa nhà phải tồn tại.
  - Số phòng phải khớp với số tầng (ví dụ: Phòng 3xx phải ở tầng 3).
  - Số phòng không được trùng trong cùng một tòa nhà.
- Cập nhật thông tin phòng.
- Xóa phòng (kiểm tra tồn tại).

### Department Service
- Lấy danh sách khoa và thống kê khoa.
- Tạo khoa mới với ràng buộc:
  - Mã khoa là duy nhất.
  - Phòng gán cho khoa phải tồn tại và chưa được gán cho khoa khác.
  - Trưởng khoa và Phó khoa không được là cùng một người.
- Xóa khoa (kiểm tra tồn tại).

## Hướng dẫn chạy test

Chạy tất cả các test trong thư mục này:
```bash
npm test src/tests/unit/services/AD_quan_ly_khoa_phong/
```
