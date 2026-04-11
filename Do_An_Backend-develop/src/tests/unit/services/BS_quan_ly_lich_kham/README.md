# Hướng dẫn chạy Test - Tính năng "Bác sĩ quản lý lịch khám" (Đầy đủ)

Thư mục này chứa các Unit Test cho tất cả 6 hàm nghiệp vụ mà bác sĩ sử dụng để quản lý lịch hẹn của bệnh nhân.

## Quy tắc thực hiện
Mỗi hàm nghiệp vụ được test với **2 kịch bản** tiêu biểu (Thành công và Thất bại) để đảm bảo tính bao phủ.

## Các hàm được bao phủ
1. `getAppointments`: Bác sĩ xem danh sách lịch khám.
2. `getAppointmentById`: Xem chi tiết lịch khám của bệnh nhân.
3. `approveAppointment`: Xác nhận/Phê duyệt lịch khám.
4. `rejectAppointment`: Từ chối lịch khám (kèm lý do).
5. `cancelAppointment`: Hủy lịch khám từ phía bác sĩ.
6. `updateAppointment`: Cập nhật ghi chú hoặc đổi thời gian khám.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/BS_quan_ly_lich_kham/
```

## Các kết quả mong đợi
- Tất cả 12 test case phải Pass.
- Các thông báo (Notification) phải được trigger đúng sau mỗi hành động (Approve/Reject/Cancel).
