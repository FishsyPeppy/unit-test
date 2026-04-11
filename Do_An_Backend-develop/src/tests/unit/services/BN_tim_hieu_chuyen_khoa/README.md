# Hướng dẫn chạy Test - Tính năng "Tìm hiểu chuyên khoa" (Services)

Thư mục này chứa các Unit Test cho logic Backend của tính năng Tìm hiểu chuyên khoa, bao gồm xử lý về Khoa/Phòng và Bác sĩ.

## Các file test
1. `department.service.test.ts`: Kiểm tra logic tìm kiếm, phân trang và xem chi tiết khoa.
2. `doctor.service.test.ts`: Kiểm tra logic lọc bác sĩ theo chuyên môn.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/BN_tim_hieu_chuyen_khoa/
```

Hoặc nếu muốn chạy từng file cụ thể:

```powershell
npx jest src/tests/unit/services/BN_tim_hieu_chuyen_khoa/department.service.test.ts
npx jest src/tests/unit/services/BN_tim_hieu_chuyen_khoa/doctor.service.test.ts
```

## Các trường hợp bao phủ (SQA Mapping)
- **CK_07 - CK_13**: Logic tìm kiếm (Exact match, Partial match, Trim, Special characters).
- **CK_11 - CK_12 (Giao diện)**: Logic phân trang (Metadata `hasNext`, `hasPrev`).
- **CK_21 - CK_27**: Logic lọc bác sĩ theo học vị, giới tính và chuyên môn.
