# Hướng dẫn chạy Test - Tính năng "Admin quản lý lịch hẹn" (Rút gọn)

Thư mục này chứa các Unit Test cho logic của Admin khi quản lý toàn bộ lịch hẹn trong hệ thống.

## Quy tắc thực hiện
Mỗi hàm nghiệp vụ của Admin được test với **2 kịch bản** tiêu biểu (Thành công và Ngoại lệ).

## Các hàm được bao phủ
1. `getAppointments`: Admin xem toàn bộ danh sách, lọc theo ngày và phân trang.
2. `createAppointment`: Admin đặt lịch hộ cho bệnh nhân.
3. `updateAppointment`: Admin cập nhật lịch hẹn (có quyền ghi đè quy tắc 24h).
4. `approveAppointment` / `rejectAppointment`: Admin phê duyệt hoặc từ chối lịch hẹn bất kỳ.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/AD_quan_ly_lich_hen/
```

## Các kết quả mong đợi
- Tất cả 8 test case phải Pass.
- Admin phải có quyền chỉnh sửa cả các lịch hẹn sắp diễn ra (vượt qua logic chặn 24h của bệnh nhân).
