import type { PrismaClient } from '@prisma/client';
import { ErrorType } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const {
    getUserProfile,
    updateUserProfile,
    getAccountInfo,
} = require('@src/daos/user.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Chức năng thông tin cá nhân', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
        (prismaMock.$transaction as unknown as jest.Mock).mockImplementation(
            async (callback: any) => callback(prismaMock)
        );
    });

    describe('getUserProfile', () => {
        it('nên báo lỗi NOT_FOUND khi user không tồn tại', async () => {
            // TC_TTCN_DAO_001
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            await expect(getUserProfile('user-khong-ton-tai')).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Người dùng không tồn tại',
            });
        });

        it('nên trả về thông tin bệnh nhân khi roleId = 1', async () => {
            // TC_TTCN_DAO_002
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-1',
                roleId: 1,
            });
            (prismaMock.patient.findFirst as unknown as jest.Mock).mockResolvedValue({
                patientId: 'BN000001',
            });

            const result = await getUserProfile('user-1');

            expect(prismaMock.patient.findFirst).toHaveBeenCalledWith({
                where: {
                    userId: 'user-1',
                },
                include: {
                    healthInsurances: true,
                    healthInfo: true,
                    emergencyContacts: true,
                    ehr: true,
                },
            });
            expect(result.patient.patientId).toBe('BN000001');
        });

        it('nên báo lỗi khi roleId = 1 nhưng không có hồ sơ bệnh nhân', async () => {
            // TC_TTCN_DAO_003
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-1',
                roleId: 1,
            });
            (prismaMock.patient.findFirst as unknown as jest.Mock).mockResolvedValue(
                null
            );

            await expect(getUserProfile('user-1')).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Không tìm thấy thông tin bệnh nhân',
            });
        });

        it('nên trả về thông tin bác sĩ khi roleId = 2', async () => {
            // TC_TTCN_DAO_004
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-2',
                roleId: 2,
            });
            (prismaMock.staff.findFirst as unknown as jest.Mock).mockResolvedValue({
                staffId: 'BS000001',
                doctor: { description: 'Bác sĩ chuyên khoa' },
            });

            const result = await getUserProfile('user-2');

            expect(prismaMock.staff.findFirst).toHaveBeenCalledWith({
                where: {
                    userId: 'user-2',
                },
                include: {
                    doctor: true,
                    department: true,
                },
            });
            expect(result.staff.staffId).toBe('BS000001');
        });

        it('nên báo lỗi khi roleId = 2 nhưng không có hồ sơ bác sĩ', async () => {
            // TC_TTCN_DAO_005
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-2',
                roleId: 2,
            });
            (prismaMock.staff.findFirst as unknown as jest.Mock).mockResolvedValue(
                null
            );

            await expect(getUserProfile('user-2')).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Không tìm thấy thông tin bác sĩ',
            });
        });

        it('nên trả về thông tin nhân viên khi roleId khác 1 và 2', async () => {
            // TC_TTCN_DAO_006
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-3',
                roleId: 3,
            });
            (prismaMock.staff.findFirst as unknown as jest.Mock).mockResolvedValue({
                staffId: 'NV000001',
            });

            const result = await getUserProfile('user-3');

            expect(prismaMock.staff.findFirst).toHaveBeenCalledWith({
                where: {
                    userId: 'user-3',
                },
                include: {
                    department: true,
                },
            });
            expect(result.staff.staffId).toBe('NV000001');
        });

        it('nên báo lỗi khi roleId khác 1 và 2 nhưng không có hồ sơ nhân viên', async () => {
            // TC_TTCN_DAO_007
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'user-3',
                roleId: 4,
            });
            (prismaMock.staff.findFirst as unknown as jest.Mock).mockResolvedValue(
                null
            );

            await expect(getUserProfile('user-3')).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Không tìm thấy thông tin nhân viên',
            });
        });
    });

    describe('updateUserProfile', () => {
        it('nên cập nhật thông tin user khi chỉ truyền field cơ bản', async () => {
            // TC_TTCN_DAO_008
            const updatedUser = {
                id: 'user-10',
                email: 'huy.ha@example.com',
            };
            (prismaMock.user.update as unknown as jest.Mock).mockResolvedValueOnce(
                updatedUser
            );

            const result = await updateUserProfile('user-10', {
                email: 'huy.ha@example.com',
                phone: '09123456789',
            });

            expect(prismaMock.user.update).toHaveBeenCalledTimes(1);
            expect(prismaMock.user.update).toHaveBeenCalledWith({
                where: { id: 'user-10' },
                data: {
                    email: { set: 'huy.ha@example.com' },
                    phone: { set: '09123456789' },
                },
            });
            expect(result).toEqual(updatedUser);
        });

        it('nên cập nhật địa chỉ cũ và bỏ district khi district rỗng/undefined', async () => {
            // TC_TTCN_DAO_009
            (prismaMock.user.update as unknown as jest.Mock).mockResolvedValueOnce({
                id: 'user-11',
            });
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                addressId: 'address-11',
            });

            await updateUserProfile('user-11', {
                address: {
                    detail: 'so 8',
                    ward: 'Giang Vo',
                    city: 'Vinh',
                    country: 'Viet Nam',
                },
            } as any);

            expect(prismaMock.address.update).toHaveBeenCalledWith({
                where: { id: 'address-11' },
                data: {
                    detail: 'so 8',
                    ward: 'Giang Vo',
                    city: 'Vinh',
                    country: 'Viet Nam',
                },
            });
        });

        it('nên cập nhật địa chỉ cũ và giữ district khi có district', async () => {
            // TC_TTCN_DAO_010
            (prismaMock.user.update as unknown as jest.Mock).mockResolvedValueOnce({
                id: 'user-12',
            });
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                addressId: 'address-12',
            });

            await updateUserProfile('user-12', {
                address: {
                    detail: 'so 9',
                    ward: 'Lang Thuong',
                    district: 'Dong Da',
                    city: 'Ha Noi',
                    country: 'Viet Nam',
                },
            } as any);

            expect(prismaMock.address.update).toHaveBeenCalledWith({
                where: { id: 'address-12' },
                data: {
                    detail: 'so 9',
                    ward: 'Lang Thuong',
                    district: 'Dong Da',
                    city: 'Ha Noi',
                    country: 'Viet Nam',
                },
            });
        });

        it('nên tạo địa chỉ mới và gắn addressId khi user chưa có địa chỉ', async () => {
            // TC_TTCN_DAO_011
            (prismaMock.user.update as unknown as jest.Mock)
                .mockResolvedValueOnce({ id: 'user-13', phone: '0911111111' })
                .mockResolvedValueOnce({ id: 'user-13', addressId: 'address-new' });
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue({
                addressId: null,
            });
            (prismaMock.address.create as unknown as jest.Mock).mockResolvedValue({
                id: 'address-new',
            });

            const result = await updateUserProfile('user-13', {
                phone: '0911111111',
                address: {
                    detail: 'so 10',
                    ward: 'Thanh Cong',
                    district: 'Ba Dinh',
                    city: 'Ha Noi',
                    country: 'Viet Nam',
                },
            } as any);

            expect(prismaMock.address.create).toHaveBeenCalledWith({
                data: {
                    detail: 'so 10',
                    ward: 'Thanh Cong',
                    district: 'Ba Dinh',
                    city: 'Ha Noi',
                    country: 'Viet Nam',
                },
            });
            expect(prismaMock.user.update).toHaveBeenNthCalledWith(2, {
                where: { id: 'user-13' },
                data: { addressId: 'address-new' },
            });
            expect(result).toEqual({ id: 'user-13', phone: '0911111111' });
        });

        it('nên upsert name khi có truyền thông tin họ tên', async () => {
            // TC_TTCN_DAO_012
            (prismaMock.user.update as unknown as jest.Mock).mockResolvedValueOnce({
                id: 'user-14',
            });

            await updateUserProfile('user-14', {
                name: {
                    firstname: 'Huy',
                    lastname: 'Ha',
                },
            } as any);

            expect(prismaMock.name.upsert).toHaveBeenCalledWith({
                where: { userId: 'user-14' },
                update: {
                    firstName: 'Huy',
                    lastName: 'Ha',
                },
                create: {
                    firstName: 'Huy',
                    lastName: 'Ha',
                    userId: 'user-14',
                },
            });
        });
    });

    describe('getAccountInfo', () => {
        it('nên lấy thông tin tài khoản cơ bản thành công', async () => {
            // TC_TTCN_DAO_013
            const fakeAccount = {
                id: 'user-20',
                email: 'huy.ha@example.com',
                username: 'huyha',
            };
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeAccount
            );

            const result = await getAccountInfo('user-20');

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: { id: 'user-20' },
                select: {
                    id: true,
                    username: true,
                    email: true,
                    createdAt: true,
                    updatedAt: true,
                    authentication: {
                        select: {
                            isVerified: true,
                            lastLogin: true,
                        },
                    },
                    role: {
                        select: {
                            name: true,
                            prefix: true,
                        },
                    },
                },
            });
            expect(result).toEqual(fakeAccount);
        });

        it('nên trả về null khi user không tồn tại', async () => {
            // TC_TTCN_DAO_014
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await getAccountInfo('user-khong-ton-tai');

            expect(result).toBeNull();
        });
    });
});
