import adminUserService from '@src/services/adminuser.service';
import adminUserDao from '@src/daos/adminuser.dao';
import roleService from '@src/daos/role.dao';
import prisma from '@src/config/prisma';
import otpService from '@src/services/otp.service';
import { createQueryBuilder } from '@src/helpers/queryBuilder';
import { generateIdForModel } from '@src/helpers/generateId';
import { hashCode } from '@src/helpers/generateCode';
import { ValidationError, CustomError } from '@src/core/Error';
import { UserRole } from '@prisma/client';

/**
 * UNIT TEST - Quản lý Nhân viên (Admin & Bác sĩ)
 * Tập trung vào các luồng nghiệp vụ tạo mới, cập nhật và thống kê nhân sự.
 */

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: {
        $transaction: jest.fn(),
        department: { findUnique: jest.fn() },
        doctor: { findUnique: jest.fn() },
        user: { findUnique: jest.fn() },
    },
}));
jest.mock('@src/daos/adminuser.dao');
jest.mock('@src/daos/role.dao');
jest.mock('@src/services/otp.service');
jest.mock('@src/helpers/queryBuilder');
jest.mock('@src/helpers/generateId');
jest.mock('@src/helpers/generateCode');

describe('AdminUserService Unit Tests (Quản lý Nhân viên)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('Read Operations', () => {
        /**
         * Test Case ID: TC-STF-01
         * Objective: Kiểm tra lấy danh sách nhân viên với phân trang.
         */
        it('TC-STF-01: nên lấy danh sách nhân viên thành công', async () => {
            const mockParams = { page: '1', limit: '10' };
            const mockResult = { data: [], metadata: { totalItems: 0 } };
            (adminUserDao.getAllStaffDao as jest.Mock).mockResolvedValue(mockResult);

            const result = await adminUserService.getAllStaff(mockParams as any);

            expect(result).toEqual(mockResult);
            expect(adminUserDao.getAllStaffDao).toHaveBeenCalledWith(mockParams);
        });

        /**
         * Test Case ID: TC-STF-02
         * Objective: Kiểm tra lấy thống kê nhân viên (thẻ tổng quan UI).
         */
        it('TC-STF-02: nên trả về thống kê nhân viên theo vai trò', async () => {
            const mockStats = { total: 17, byRole: { doctor: 16, admin: 1 } };
            (adminUserDao.getStaffStatsDao as jest.Mock).mockResolvedValue(mockStats);

            const result = await adminUserService.getStaffStats();

            expect(result).toEqual(mockStats);
            expect(result.total).toBe(17);
        });
    });

    describe('Write Operations - Doctor', () => {
        const registerData = {
            name: { firstName: 'Minh', lastName: 'Trang' },
            address: { province: 'Hanoi' },
            staffData: { departmentId: 1 },
            doctorData: { licenseNumber: 'BS123', specialization: 'Nội' },
            email: 'doctor@test.com',
            password: 'password123',
            birthday: '1990-01-01'
        };

        /**
         * Test Case ID: TC-STF-03
         * Objective: Đăng ký bác sĩ mới thành công (Transaction flow).
         */
        it('TC-STF-03: nên đăng ký bác sĩ mới thành công', async () => {
            // Mocks
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null) // Email not exists
            });
            (hashCode as jest.Mock).mockResolvedValue('hashed_pwd');
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({ id: 1, name: 'doctor', prefix: 'DOC' });
            (prisma.department.findUnique as jest.Mock).mockResolvedValue({ id: 1 });
            (prisma.doctor.findUnique as jest.Mock).mockResolvedValue(null); // License unique

            // Transaction Mock
            (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
                const tx = {
                    address: { create: jest.fn().mockResolvedValue({ id: 1 }) },
                    user: { create: jest.fn().mockResolvedValue({ id: 'u1', email: registerData.email }) },
                    authentication: { create: jest.fn() },
                    name: { create: jest.fn() },
                    staff: { create: jest.fn().mockResolvedValue({ id: 's1' }) },
                    doctor: { create: jest.fn().mockResolvedValue({ id: 'd1' }) },
                    counter: {}
                };
                return await callback(tx);
            });

            (generateIdForModel as jest.Mock).mockResolvedValue('DOC001');
            (otpService.createAndSend as jest.Mock).mockResolvedValue({ success: true });

            const result = await adminUserService.registerDoctor(registerData as any);

            expect(result.data.user.id).toBe('u1');
            expect(otpService.createAndSend).toHaveBeenCalled();
        });

        /**
         * Test Case ID: TC-STF-04
         * Objective: Lỗi nếu email đã tồn tại.
         */
        it('TC-STF-04: nên báo lỗi nếu email đã tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'old_user' })
            });

            await expect(adminUserService.registerDoctor(registerData as any))
                .rejects.toThrow(ValidationError);
        });

        /**
         * Test Case ID: TC-STF-05
         * Objective: Lỗi nếu khoa không tồn tại.
         */
        it('TC-STF-05: nên báo lỗi nếu khoa không tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null)
            });
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({ id: 1 });
            (prisma.department.findUnique as jest.Mock).mockResolvedValue(null); // Dept not found

            await expect(adminUserService.registerDoctor(registerData as any))
                .rejects.toThrow(ValidationError);
        });

         /**
         * Test Case ID: TC-STF-06
         * Objective: Lỗi nếu số giấy phép hành nghề trùng.
         */
        it('TC-STF-06: nên báo lỗi nếu số giấy phép hành nghề đã tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null)
            });
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({ id: 1 });
            (prisma.department.findUnique as jest.Mock).mockResolvedValue({ id: 1 });
            (prisma.doctor.findUnique as jest.Mock).mockResolvedValue({ id: 'existing_doc' });

            await expect(adminUserService.registerDoctor(registerData as any))
                .rejects.toThrow('Số giấy phép hành nghề đã tồn tại.');
        });
    });

    describe('Write Operations - Admin', () => {
        const adminData = {
            name: { firstName: 'Admin', lastName: 'Root' },
            address: { province: 'Hanoi' },
            staffData: { departmentId: null },
            email: 'admin@test.com',
            password: 'password123'
        };

        /**
         * Test Case ID: TC-STF-07
         * Objective: Đăng ký Admin mới thành công.
         */
        it('TC-STF-07: nên đăng ký quản trị viên mới thành công', async () => {
             (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null)
            });
            (roleService.getRoleByName as jest.Mock).mockResolvedValue({ id: 2, name: 'admin', prefix: 'ADM' });
            
            (prisma.$transaction as jest.Mock).mockImplementation(async (callback) => {
                const tx = {
                    address: { create: jest.fn().mockResolvedValue({ id: 2 }) },
                    user: { create: jest.fn().mockResolvedValue({ id: 'u2', email: adminData.email }) },
                    authentication: { create: jest.fn() },
                    name: { create: jest.fn() },
                    staff: { create: jest.fn() },
                    counter: {}
                };
                return await callback(tx);
            });

            const result = await adminUserService.registerAdmin(adminData as any);
            expect(result.data.user.id).toBe('u2');
        });
    });
});
