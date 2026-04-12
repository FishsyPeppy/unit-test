import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const roleDao = require('@src/daos/role.dao').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Chức năng đăng kí', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('getRoleByName', () => {
        it('nên lấy role theo tên thành công', async () => {
            // TC_DK_DAO_001
            const fakeRole = {
                id: 1,
                name: 'patient',
                prefix: 'BN',
            };
            (prismaMock.role.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeRole
            );

            const result = await roleDao.getRoleByName('patient');

            expect(prismaMock.role.findUnique).toHaveBeenCalledWith({
                where: {
                    name: 'patient',
                },
            });
            expect(result).toEqual(fakeRole);
        });

        it('nên trả về null khi không tồn tại role theo tên', async () => {
            // TC_DK_DAO_002
            (prismaMock.role.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await roleDao.getRoleByName('khong-ton-tai');

            expect(result).toBeNull();
        });
    });

    describe('getRoleById', () => {
        it('nên lấy role theo id thành công', async () => {
            // TC_DK_DAO_003
            const fakeRole = {
                id: 2,
                name: 'doctor',
                prefix: 'BS',
            };
            (prismaMock.role.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeRole
            );

            const result = await roleDao.getRoleById(2);

            expect(prismaMock.role.findUnique).toHaveBeenCalledWith({
                where: {
                    id: 2,
                },
            });
            expect(result).toEqual(fakeRole);
        });
    });

    describe('addRole', () => {
        it('nên tạo role mới thành công', async () => {
            // TC_DK_DAO_004
            const payload = {
                name: 'staff',
                prefix: 'NV',
            };
            const fakeRole = {
                id: 3,
                ...payload,
            };
            (prismaMock.role.create as unknown as jest.Mock).mockResolvedValue(
                fakeRole
            );

            const result = await roleDao.addRole(payload);

            expect(prismaMock.role.create).toHaveBeenCalledWith({
                data: payload,
            });
            expect(result).toEqual(fakeRole);
        });

        it('nên ném lỗi khi tạo role thất bại', async () => {
            // TC_DK_DAO_005
            (prismaMock.role.create as unknown as jest.Mock).mockRejectedValue(
                new Error('create-role-failed')
            );

            await expect(
                roleDao.addRole({
                    name: 'staff',
                    prefix: 'NV',
                })
            ).rejects.toThrow('create-role-failed');
        });
    });
});
