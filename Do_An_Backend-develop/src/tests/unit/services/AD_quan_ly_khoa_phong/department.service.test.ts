import departmentService from '@src/services/department.service';
import departmentDao from '@src/daos/department.dao';
import prisma from '@config/prisma';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType, ValidationError } from '@src/core/Error';
import { createQueryBuilder } from '@src/helpers/queryBuilder';

/**
 * UNIT TEST STRATEGY: MOCKING (Kiểm thử đơn vị cho Quản lý Khoa)
 */

jest.mock('@config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/department.dao');
jest.mock('@src/helpers/queryBuilder');

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('DepartmentService Unit Tests (Quản lý Khoa)', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('getDepartments', () => {
        /**
         * Test Case ID: TC-DEPT-01
         * Objective: Kiểm tra lấy danh sách khoa (có phân trang).
         */
        it('TC-DEPT-01: nên trả về danh sách khoa với phân trang khi query hợp lệ', async () => {
            const mockData = { data: [{ id: 1, name: 'Khoa Nội' }], metadata: { page: 1, limit: 10, totalItems: 1, totalPages: 1 } };
            (departmentDao.getDepartments as jest.Mock).mockResolvedValue(mockData);

            const result = await departmentService.getDepartments({ page: '1', limit: '10' });

            expect(result.departments).toHaveLength(1);
            expect(result.pagination.totalItems).toBe(1);
        });
    });

    describe('createDepartment', () => {
        const createData = {
            name: 'Khoa Ngoại',
            code: 'NGOAI',
            type: 'clinical' as const,
            headId: 'staff-head',
            roomId: 'room-1',
            deputies: [{ userId: 'staff-deputy-1' }]
        };

        /**
         * Test Case ID: TC-DEPT-02
         * Objective: Tạo khoa thành công khi đầy đủ điều kiện.
         */
        it('TC-DEPT-02: nên tạo khoa thành công khi dữ liệu hợp lệ và phòng còn trống', async () => {
            (createQueryBuilder as jest.Mock).mockImplementation((model) => {
                if (model === 'staff') return { findUnique: jest.fn().mockResolvedValue({ id: 's1' }) };
                if (model === 'room') return { findUnique: jest.fn().mockResolvedValue({ id: 'r1' }) };
                if (model === 'department') return { findUnique: jest.fn().mockResolvedValue(null) }; // Room available
                return {};
            });
            (departmentDao.getDepartmentByCode as jest.Mock).mockResolvedValue(null);
            (departmentDao.createDepartment as jest.Mock).mockResolvedValue({ id: 1, ...createData });

            const result = await departmentService.createDepartment(createData as any);

            expect(result.id).toBe(1);
            expect(departmentDao.createDepartment).toHaveBeenCalled();
        });

        /**
         * Test Case ID: TC-DEPT-03
         * Objective: Kiểm tra lỗi trùng mã khoa.
         */
        it('TC-DEPT-03: nên báo lỗi nếu mã khoa đã tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({ findUnique: jest.fn().mockResolvedValue({ id: 's1' }) });
            (departmentDao.getDepartmentByCode as jest.Mock).mockResolvedValue({ id: 10, code: 'NGOAI' });

            await expect(departmentService.createDepartment(createData as any))
                .rejects.toThrow('Mã khoa "NGOAI" đã tồn tại');
        });

        /**
         * Test Case ID: TC-DEPT-04
         * Objective: Kiểm tra lỗi gán phòng đã thuộc khoa khác.
         */
        it('TC-DEPT-04: nên báo lỗi nếu phòng đã được gán cho một khoa khác', async () => {
            (createQueryBuilder as jest.Mock).mockImplementation((model) => {
                if (model === 'staff') return { findUnique: jest.fn().mockResolvedValue({ id: 's1' }) };
                if (model === 'room') return { findUnique: jest.fn().mockResolvedValue({ id: 'r1' }) };
                if (model === 'department') return { findUnique: jest.fn().mockResolvedValue({ id: 99, name: 'Khoa khác' }) };
                return {};
            });
            (departmentDao.getDepartmentByCode as jest.Mock).mockResolvedValue(null);

            await expect(departmentService.createDepartment(createData as any))
                .rejects.toThrow('Phòng đã được gán cho khoa khác');
        });

        /**
         * Test Case ID: TC-DEPT-05
         * Objective: Kiểm tra lỗi Trưởng khoa và Phó khoa là cùng một người.
         */
        it('TC-DEPT-05: nên báo lỗi nếu Trưởng khoa và Phó khoa trùng nhau', async () => {
            const conflictData = { ...createData, deputies: [{ userId: 'staff-head' }] };
            
            (createQueryBuilder as jest.Mock).mockImplementation((model) => {
                if (model === 'staff') return { findUnique: jest.fn().mockResolvedValue({ id: 's1' }) };
                if (model === 'room') return { findUnique: jest.fn().mockResolvedValue({ id: 'r1' }) };
                if (model === 'department') return { findUnique: jest.fn().mockResolvedValue(null) }; // Phòng chưa gán
                return {};
            });
            (departmentDao.getDepartmentByCode as jest.Mock).mockResolvedValue(null);

            await expect(departmentService.createDepartment(conflictData as any))
                .rejects.toThrow('Trưởng khoa và phó khoa không được trùng nhau');
        });
    });

    describe('deleteDepartment', () => {
        /**
         * Test Case ID: TC-DEPT-06
         * Objective: Xóa khoa thành công nếu không còn ràng buộc.
         */
        it('TC-DEPT-06: nên xóa khoa thành công nếu không còn nhân viên hoặc dịch vụ', async () => {
            (departmentDao.getDepartmentById as jest.Mock).mockResolvedValue({ id: 1 });
            (departmentDao.deleteDepartment as jest.Mock).mockResolvedValue({ success: true });

            const result = await departmentService.deleteDepartment(1);

            expect(result.success).toBe(true);
            expect(departmentDao.deleteDepartment).toHaveBeenCalled();
        });

        /**
         * Test Case ID: TC-DEPT-07
         * Objective: Kiểm tra lỗi khi khoa không tồn tại.
         */
        it('TC-DEPT-07: nên báo lỗi khi xóa khoa không tồn tại', async () => {
            (departmentDao.getDepartmentById as jest.Mock).mockResolvedValue(null);

            await expect(departmentService.deleteDepartment(999))
                .rejects.toThrow('Khoa không tồn tại');
        });
    });

    describe('getDepartmentStats', () => {
        /**
         * Test Case ID: TC-DEPT-08
         * Objective: Lấy thống kê khoa cho Dashboard.
         */
        it('TC-DEPT-08: nên trả về dữ liệu thống kê tổng hợp các khoa', async () => {
            (departmentDao.getDepartmentStatsByType as jest.Mock).mockResolvedValue([{ type: 'clinical', count: 5 }]);
            (departmentDao.getStaffStatsByDepartment as jest.Mock).mockResolvedValue([{ departmentName: 'Khoa Nội', staffCount: 10, doctorCount: 4 }]);
            (departmentDao.getServiceStatsByDepartment as jest.Mock).mockResolvedValue([]);

            const result = await departmentService.getDepartmentStats({ includeStaffStats: true });

            expect(result.totalDepartments).toBe(5);
            expect(result.staffStats.totalStaff).toBe(10);
        });
    });
});
