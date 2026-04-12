import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const { findUserByEmail, findUserById } = require('@src/daos/auth.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Chức năng quên mật khẩu', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('findUserByEmail', () => {
        it('nên lấy đúng user theo email để phục vụ gửi OTP', async () => {
            // TC_QMK_DAO_001
            const fakeUser = {
                id: 'user-001',
                email: 'haihuy9a@gmail.com',
            };
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeUser
            );

            const result = await findUserByEmail('haihuy9a@gmail.com');

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: { email: 'haihuy9a@gmail.com' },
                include: {
                    role: true,
                    name: true,
                    address: true,
                },
            });
            expect(result).toEqual(fakeUser);
        });

        it('nên trả về null khi email không tồn tại', async () => {
            // TC_QMK_DAO_002
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await findUserByEmail('khong-ton-tai@example.com');

            expect(result).toBeNull();
        });
    });

    describe('findUserById', () => {
        it('nên lấy đúng user theo id để phục vụ kiểm tra thông tin tài khoản', async () => {
            // TC_QMK_DAO_003
            const fakeUser = {
                id: 'user-002',
                email: 'huy.ha@example.com',
            };
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeUser
            );

            const result = await findUserById('user-002');

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: { id: 'user-002' },
                include: {
                    role: true,
                    name: true,
                    address: true,
                },
            });
            expect(result).toEqual(fakeUser);
        });

        it('nên trả về null khi id không tồn tại', async () => {
            // TC_QMK_DAO_004
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await findUserById('user-khong-ton-tai');

            expect(result).toBeNull();
        });

        it('nên ném lỗi khi truy vấn gặp lỗi hệ thống', async () => {
            // TC_QMK_DAO_005
            (prismaMock.user.findUnique as unknown as jest.Mock).mockRejectedValue(
                new Error('find-user-failed')
            );

            await expect(findUserById('user-002')).rejects.toThrow(
                'find-user-failed'
            );
        });
    });
});
