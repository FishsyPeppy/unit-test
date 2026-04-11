/**
 * Chức năng: Tìm hiểu chuyên khoa (Dành cho Bệnh nhân)
 * Các trường hợp test (SQA): CK_07, CK_08, CK_10, CK_11, CK_12, CK_13
 */
import departmentService from '@src/services/department.service';
import departmentDao from '@src/daos/department.dao';
import { createQueryBuilder } from '@src/helpers/queryBuilder';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { ValidationError, CustomError } from '@src/core/Error';

// BƯỚC 1: Mock các phụ thuộc
jest.mock('@src/daos/department.dao');
jest.mock('@src/helpers/queryBuilder');

describe('DepartmentService Unit Tests - Chức năng Tìm hiểu chuyên khoa', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('searchDepartments', () => {
        const mockDepartments = [
            { id: 1, name: 'Khoa Mắt', code: 'KM', type: 'clinical' },
            { id: 2, name: 'Tai Mũi Họng', code: 'TMH', type: 'clinical' }
        ];

        it('[CK_07] Nên tìm thấy đúng chuyên khoa khi nhập chính xác tên "Khoa Mắt"', async () => {
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [mockDepartments[0]],
                metadata: { totalItems: 1, page: 1, limit: 10, totalPages: 1 }
            });

            const result = await departmentService.searchDepartments('Khoa Mắt');

            expect(result.departments).toHaveLength(1);
            expect(result.departments[0]!.name).toBe('Khoa Mắt');
            expect(departmentDao.searchDepartments).toHaveBeenCalledWith('Khoa Mắt');
        });

        it('[CK_08] Nên tìm thấy chuyên khoa "Tai Mũi Họng" khi nhập một phần từ khóa "Tai"', async () => {
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [mockDepartments[1]],
                metadata: { totalItems: 1, page: 1, limit: 10, totalPages: 1 }
            });

            const result = await departmentService.searchDepartments('Tai');

            expect(result.departments).toHaveLength(1);
            expect(result.departments[0]!.name).toContain('Tai');
        });
        it('[CK_10] Nên trả về danh sách trống khi tìm kiếm từ khóa không liên quan "Cơ khí"', async () => {
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [],
                metadata: { totalItems: 0, page: 1, limit: 10, totalPages: 0 }
            });

            const result = await departmentService.searchDepartments('Cơ khí');

            expect(result.departments).toHaveLength(0);
        });

        it('[BUG_CK_20] Thanh tìm kiếm không hoạt động khi tìm từ khóa "MRI" (Lỗi mô phỏng)', async () => {
            // Mock DAO trả về rỗng dù thực tế có dữ liệu
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [],
                metadata: { totalItems: 0, page: 1, limit: 10, totalPages: 0 }
            });

            const result = await departmentService.searchDepartments('MRI');

            // KỲ VỌNG PHẢI CÓ KẾT QUẢ (PASS nếu > 0), nhưng THỰC TẾ TRẢ VỀ 0 => Sẽ FAILED bài test này
            expect(result.departments.length).toBeGreaterThan(0);
        });

        it('[CK_11] Nên tự động cắt bỏ khoảng trắng dư thừa trong từ khóa tìm kiếm', async () => {
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [mockDepartments[0]],
                metadata: { totalItems: 1, page: 1, limit: 10, totalPages: 1 }
            });

            const result = await departmentService.searchDepartments('   Khoa Mắt   ');

            // Kiểm tra xem hàm DAO có được gọi với từ khóa đã trim hay không
            expect(departmentDao.searchDepartments).toHaveBeenCalledWith('Khoa Mắt');
            expect(result.departments).toHaveLength(1);
        });

        it('[CK_12] Nên trả về không có kết quả khi nhập các ký tự đặc biệt', async () => {
            (departmentDao.searchDepartments as jest.Mock).mockResolvedValue({
                data: [],
                metadata: { totalItems: 0, page: 1, limit: 10, totalPages: 0 }
            });

            const result = await departmentService.searchDepartments('@#$%^&*');

            expect(result.departments).toHaveLength(0);
            expect(departmentDao.searchDepartments).toHaveBeenCalledWith('@#$%^&*');
        });

        it('Nên ném lỗi ValidationError khi từ khóa tìm kiếm để trống', async () => {
            await expect(departmentService.searchDepartments(''))
                .rejects.toThrow(ValidationError);
        });

        it('Nên ném lỗi ValidationError khi từ khóa quá dài (> 100 ký tự)', async () => {
            const longTerm = 'a'.repeat(101);
            await expect(departmentService.searchDepartments(longTerm))
                .rejects.toThrow(ValidationError);
        });
    });

    describe('getDepartments (Phân trang)', () => {
        it('[CK_11 - Giao diện] Nên cập nhật danh sách chuyên khoa khi chuyển sang trang 2', async () => {
            const page2Data = [{ id: 11, name: 'Khoa Ngoại' }];
            (departmentDao.getDepartments as jest.Mock).mockResolvedValue({
                data: page2Data,
                metadata: { totalItems: 20, page: 2, limit: 10, totalPages: 2, hasNext: false, hasPrev: true }
            });

            const result = await departmentService.getDepartments({ page: 2, limit: 10 });

            expect(result.pagination.page).toBe(2);
            expect(result.departments).toHaveLength(1);
            expect(result.departments[0]!.name).toBe('Khoa Ngoại');
        });

        it('[CK_12 - Giao diện] Nên trả về đúng metadata khi ở trang đầu hoặc trang cuối', async () => {
            (departmentDao.getDepartments as jest.Mock).mockResolvedValue({
                data: [],
                metadata: { totalItems: 5, page: 1, limit: 10, totalPages: 1, hasNext: false, hasPrev: false }
            });

            const result = await departmentService.getDepartments({ page: 1 });

            expect(result.pagination.hasNext).toBe(false);
            expect(result.pagination.hasPrev).toBe(false);
        });
    });

    describe('getDepartmentById', () => {
        it('[CK_10 - Giao diện] Nên trả về thông tin chi tiết khi ID chuyên khoa hợp lệ', async () => {
            const mockDept = { id: 1, name: 'Khoa Mắt', code: 'KM', type: 'clinical', head: { name: 'Dr. John' } };
            (departmentDao.getDepartmentById as jest.Mock).mockResolvedValue(mockDept);

            const result = await departmentService.getDepartmentById('1');

            expect(result.id).toBe(1);
            expect(result.name).toBe('Khoa Mắt');
        });

        it('Nên ném lỗi CustomError 404 khi ID không tồn tại', async () => {
            (departmentDao.getDepartmentById as jest.Mock).mockResolvedValue(null);

            await expect(departmentService.getDepartmentById('999'))
                .rejects.toThrow('Không tìm thấy khoa với ID "999"');
        });
    });
});
