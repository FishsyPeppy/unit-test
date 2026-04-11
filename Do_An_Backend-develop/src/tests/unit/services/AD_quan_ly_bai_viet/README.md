# Hướng dẫn chạy Test - Tính năng "Admin: Quản lý bài viết"

Thư mục này chứa các Unit Test cho các đặc quyền của Admin khi kiểm soát hệ thống tin tức/bài viết.

## Quy tắc thực hiện
- Mỗi hàm nghiệp vụ được test với **2 kịch bản** (Thành công và Ngoại lệ/Lỗi).
- Có **1 bài test FAILED (BUG_AD_02)** được mô phỏng để chứng minh khả năng phát hiện lỗi của hệ thống kiểm thử.

## Các hàm được bao phủ
1. `createNewArticle`: Admin tạo bài viết ở trạng thái `published` trực tiếp.
2. `approvalArticleReview`: Admin phê duyệt bài viết từ bác sĩ gửi lên.
3. `rejectArticleReview`: Admin từ chối bài viết (Kèm 1 bài test BUG).
4. `requestEditArticle`: Admin phân công bác sĩ sửa bài đã đăng.
5. `deleteExistingArticle`: Admin có quyền xóa bất kỳ bài viết nào.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/AD_quan_ly_bai_viet/
```

## Các kết quả mong đợi
- **9 bài PASS** (Màu xanh).
- **1 bài FAILED** (Màu đỏ - Case `[BUG_AD_02]`).
- Hệ thống không ghi bất kỳ dữ liệu thật nào vào Database (An toàn tuyệt đối).
