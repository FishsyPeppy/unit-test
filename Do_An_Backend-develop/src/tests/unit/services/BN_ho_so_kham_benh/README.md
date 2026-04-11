# Hướng dẫn chạy Test - Tính năng "Hồ sơ khám bệnh" (EHR & Medical Records)

Thư mục này chứa các Unit Test cho hệ thống Hồ sơ bệnh án điện tử (EHR) và các Kết quả khám bệnh chi tiết của bệnh nhân.

## Quy tắc thực hiện
Vì hệ thống này bao gồm nhiều hàm liên quan mật thiết, chúng tôi áp dụng định mức **2 test case mỗi hàm** tiêu biểu.

## Các hàm được bao phủ
1. `getEHRByPatientId`: Lấy thông tin hồ sơ bệnh án tổng quát và lịch sử các lần khám.
2. `getHealthInfoByPatientId`: Truy xuất các thông số sinh tồn (Chiều cao, cân nặng, BMI).
3. `updateHealthInfo`: Cập nhật thông số sức khỏe và kiểm tra logic tính toán BMI.
4. `getMedicalRecordsList`: Lấy danh sách kết quả khám bệnh (phân trang).
5. `getMedicalRecordById`: Xem chi tiết kết luận khám, dặn dò của bác sĩ và file kết quả.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/BN_ho_so_kham_benh/
```

## Các kết quả mong đợi
- Tất cả 10 test case phải Pass.
- Chỉ số BMI phải được tính toán chính xác sau khi cập nhật chiều cao/cân nặng.
- Logic phân quyền phải đảm bảo bệnh nhân không thể xem hồ sơ của người khác (Role check).
