# Hướng dẫn chạy Test - Tính năng "Admin xem thống kê"

Thư mục này chứa các Unit Test cho logic của Admin khi xem và phân tích các số liệu thống kê (Dashboard) trong hệ thống.

## Quy tắc thực hiện
Các hàm nghiệp vụ được test với nhiều kịch bản để đảm bảo tính chính xác của các phép toán tổng hợp (reduce, unique count) và khả năng lọc theo thời gian/múi giờ.

## Các hàm được bao phủ
1. `getAdminStatistics`: Thống kê số bệnh nhân mới và lượt khám theo tuần/tháng.
2. `getPatientsByDepartment`: Thống kê số lượng bệnh nhân unique theo từng chuyên khoa.
3. `getAppointmentsByDoctor`: Lượt khám hoàn thành phân bổ theo từng bác sĩ.
4. `getDashboardSummary`: Tổng hợp 4 chỉ số chính trên Dashboard Admin.
5. `getRevenueByDayOfWeek` / `getAppointmentsByDayOfWeek`: Biểu đồ xu hướng trong tuần.
6. `getVisitCountsByStatus`: Thống kê lượt khám theo các trạng thái (chờ khám, đang khám, hoàn thành, hủy).
7. `getVisitCountsByYear`: Biểu đồ cột thể hiện lượt khám qua 12 tháng.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/AD_thong_ke/
```

## Các kết quả mong đợi
- Tất cả các test case (tổng cộng 16 case) phải Pass.
- Các hàm phải xử lý đúng logic cộng dồn (`total`) và lọc `unique` bệnh nhân khi được yêu cầu.
- Đảm bảo các kết quả trả về đúng định dạng để Frontend có thể vẽ biểu đồ ngay lập tức.
