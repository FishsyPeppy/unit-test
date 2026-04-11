# Hướng dẫn chạy Test - Tính năng "Bệnh nhân đặt lịch khám" (Rút gọn)

Thư mục này chứa các Unit Test cho logic Backend của quy trình Đặt lịch khám, bao gồm kiểm tra slot trống và tạo lịch hẹn.

## Quy tắc rút gọn
Mỗi hàm chính trong `AppointmentService` chỉ được test **2 test case** tiêu biểu (thành công và ngoại lệ) để đảm bảo tính tối ưu.

## Các file test
1. `appointment.service.test.ts`: Kiểm tra logic cốt lõi về đặt lịch khảm, bao gồm:
    - Tìm kiếm slot trống (`getAvailableSlots`)
    - Tạo lịch hẹn mới (`createAppointment`)
    - Danh sách lịch hẹn (`getAppointments`)
    - Chi tiết lịch hẹn (`getAppointmentById`)

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/BN_dat_lich_kham/
```

## Các trường hợp bao phủ (SQA Mapping)
- **DLK_01 - DLK_05**: Logic chọn bác sĩ & kiểm tra slot khả dụng.
- **DLK_06 - DLK_10**: Logic tạo lịch hẹn & validate xung đột thời gian.
- **DLK_11 - DLK_15**: Logic xác nhận và xem lại lịch hẹn đã đặt.
