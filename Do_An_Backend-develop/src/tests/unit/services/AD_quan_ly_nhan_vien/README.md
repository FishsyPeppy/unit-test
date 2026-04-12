# Unit Testing - Quản lý Nhân viên

Thư mục này chứa các unit test cho module Quản lý Nhân viên (Admin & Bác sĩ).

## Cấu trúc thư mục

- `staff.service.test.ts`: Kiểm thử logic nghiệp vụ liên quan đến việc đăng ký, cập nhật và thống kê nhân viên.

## Phạm vi kiểm thử

### Staff Service
- Lấy danh sách nhân viên (Bác sĩ, Quản trị viên) với phân trang và bộ lọc.
- Thống kê nhân sự (Tổng số, số lượng theo vai trò).
- Quy trình đăng ký Bác sĩ / Quản trị viên:
  - Kiểm tra email duy nhất.
  - Kiểm tra khoa phòng phải tồn tại.
  - Kiểm tra số giấy phép hành nghề bác sĩ phải là duy nhất.
  - Xử lý nghiệp vụ đa bảng (Transaction: User, Address, Name, Staff, Doctor, Auth).
- Cập nhật thông tin nhân sự.

## Hướng dẫn chạy test

Chạy test trong thư mục này:
```bash
npm test src/tests/unit/services/AD_quan_ly_nhan_vien/
```
