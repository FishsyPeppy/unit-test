# Hướng dẫn chạy Test - Tính năng "Chuyên mục sức khỏe" (Rút gọn)

Thư mục này chứa các Unit Test cho logic Backend của tính năng Chuyên mục sức khỏe, bao gồm xử lý về bài viết và chuyên mục.

## Quy tắc rút gọn
Theo yêu cầu mới, mỗi hàm chính trong service chỉ được test tối thiểu **2 test case** tiêu biểu (1 thành công và 1 ngoại lệ).

## Các file test
1. `article.service.test.ts`: Kiểm tra logic lấy bài viết, lọc theo chuyên mục, bài viết nổi bật và bài viết mới nhất.

## Cách chạy test
Để chạy riêng các test trong thư mục này, bạn có thể sử dụng lệnh sau từ thư mục gốc của Backend:

```powershell
npx jest src/tests/unit/services/BN_chuyen_muc_suc_khoe/
```

## Các trường hợp bao phủ (SQA Mapping)
- **CMSK_06 - CMSK_07**: Logic lấy nội dung chi tiết bài viết qua slug.
- **Lọc bài viết**: Logic lấy bài viết theo chuyên mục.
- **Phân trang & Sắp xếp**: Logic lấy bài viết mới nhất/nổi bật nhất.
