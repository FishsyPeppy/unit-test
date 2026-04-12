import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const { getUserWithPassword } = require('@src/daos/user.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Chức năng đổi mật khẩu', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('getUserWithPassword', () => {
        it('nên lấy được thông tin người dùng kèm mật khẩu để đối chiếu', async () => {
            // TC_DM_DAO_001
            const fakeUser = {
                id: 'user-001',
                password: 'hashed-password',
                email: 'huy.ha@example.com',
                username: 'huyha',
            };
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeUser
            );

            const result = await getUserWithPassword('user-001');

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: { id: 'user-001' },
                select: {
                    id: true,
                    password: true,
                    email: true,
                    username: true,
                },
            });
            expect(result).toEqual(fakeUser);
        });

        it('nên trả về null khi không tồn tại user', async () => {
            // TC_DM_DAO_002
            (prismaMock.user.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await getUserWithPassword('user-khong-ton-tai');

            expect(result).toBeNull();
        });

        it('nên ném lỗi khi truy vấn dữ liệu thất bại', async () => {
            // TC_DM_DAO_003
            (prismaMock.user.findUnique as unknown as jest.Mock).mockRejectedValue(
                new Error('get-user-with-password-failed')
            );

            await expect(
                getUserWithPassword('user-001')
            ).rejects.toThrow('get-user-with-password-failed');
        });
    });
});
