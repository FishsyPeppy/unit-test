import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const { findUserByEmail } = require('@src/daos/auth.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Chức năng đăng nhập', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('findUserByEmail', () => {
        it('nên truy vấn người dùng theo email với đầy đủ thông tin role/name/address', async () => {
            // TC_DN_DAO_001
            const fakeUser = {
                id: 'user-001',
                email: 'haihuy9a@gmail.com',
                username: 'haihuy9a',
                password: 'hashed-password',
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
            // TC_DN_DAO_002
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await findUserByEmail('khongtontai@example.com');

            expect(result).toBeNull();
        });

        it('nên ném lỗi khi truy vấn database thất bại', async () => {
            // TC_DN_DAO_003
            (prismaMock.user.findUnique as unknown as jest.Mock).mockRejectedValue(
                new Error('query-user-failed')
            );

            await expect(
                findUserByEmail('haihuy9a@gmail.com')
            ).rejects.toThrow('query-user-failed');
        });
    });
});
