import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/helpers/queryBuilder', () => {
    const findManyWithPagination = jest.fn();

    return {
        __esModule: true,
        createQueryBuilder: jest.fn(() => ({
            findManyWithPagination,
        })),
        __contactQueryMock: {
            findManyWithPagination,
        },
    };
});

const prisma = require('@src/config/prisma').default;
const queryBuilderModule = require('@src/helpers/queryBuilder');
const {
    getContacts,
    getContactById,
    updateContact,
} = require('@src/daos/contact.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

const findManyWithPaginationMock =
    queryBuilderModule.__contactQueryMock.findManyWithPagination as jest.Mock;

describe('Kiểm thử DAO - Admin liên hệ hỗ trợ', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
        findManyWithPaginationMock.mockReset();
    });

    describe('getContacts (admin lấy danh sách + lọc tìm kiếm)', () => {
        it('nên truyền đúng điều kiện lọc isRead/userId/search và pagination', async () => {
            // TC_AMLHHT_DAO_001
            const fakeResult = {
                data: [{ id: 'contact-001' }],
                metadata: {
                    page: 2,
                    limit: 5,
                    totalItems: 1,
                    totalPages: 1,
                    hasPrev: true,
                    hasNext: false,
                },
            };
            findManyWithPaginationMock.mockResolvedValue(fakeResult);

            const result = await getContacts({
                pagination: {
                    page: '2',
                    limit: '5',
                    sortBy: 'createdAt',
                    sortOrder: 'desc',
                    search: 'nguyen',
                },
                isRead: true,
                userId: 'patient-001',
            });

            expect(result).toEqual(fakeResult);

            const calledOptions = findManyWithPaginationMock.mock.calls[0][0];
            const calledPagination = findManyWithPaginationMock.mock.calls[0][1];

            expect(calledOptions.where).toMatchObject({
                isRead: true,
                userId: 'patient-001',
            });
            expect(calledOptions.where.OR).toEqual([
                {
                    fullname: {
                        contains: 'nguyen',
                        mode: 'insensitive',
                    },
                },
                {
                    email: {
                        contains: 'nguyen',
                        mode: 'insensitive',
                    },
                },
            ]);
            expect(calledOptions.orderBy).toEqual({ createdAt: 'desc' });
            expect(calledOptions.include.user).toBeDefined();
            expect(calledOptions.include.userReply).toBeDefined();

            expect(calledPagination).toEqual({
                page: '2',
                limit: '5',
                sortBy: 'createdAt',
                sortOrder: 'desc',
            });
        });

        it('nên không thêm OR search khi không truyền search', async () => {
            // TC_AMLHHT_DAO_002
            findManyWithPaginationMock.mockResolvedValue({
                data: [],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 0,
                    totalPages: 0,
                    hasPrev: false,
                    hasNext: false,
                },
            });

            await getContacts({
                pagination: {
                    page: '1',
                    limit: '10',
                },
            });

            const calledOptions = findManyWithPaginationMock.mock.calls[0][0];
            expect(calledOptions.where).toEqual({});
        });

        it('nên giữ isRead = false đúng kiểu boolean khi lọc chưa đọc', async () => {
            // TC_AMLHHT_DAO_003
            findManyWithPaginationMock.mockResolvedValue({
                data: [],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 0,
                    totalPages: 0,
                    hasPrev: false,
                    hasNext: false,
                },
            });

            await getContacts({
                pagination: {
                    page: '1',
                    limit: '10',
                },
                isRead: false,
                userId: 'patient-002',
            });

            const calledOptions = findManyWithPaginationMock.mock.calls[0][0];
            expect(calledOptions.where.isRead).toBe(false);
            expect(calledOptions.where.userId).toBe('patient-002');
        });
    });

    describe('getContactById (admin xem chi tiết liên hệ)', () => {
        it('nên gọi prisma.contact.findFirst với include đầy đủ thông tin user và userReply', async () => {
            // TC_AMLHHT_DAO_004
            const fakeDetail = {
                id: 'contact-100',
                fullname: 'Nguyễn Văn A',
            };
            (prismaMock.contact.findFirst as unknown as jest.Mock).mockResolvedValue(
                fakeDetail
            );

            const result = await getContactById('contact-100');

            expect(prismaMock.contact.findFirst).toHaveBeenCalledWith({
                where: { id: 'contact-100' },
                include: {
                    user: {
                        select: {
                            id: true,
                            username: true,
                            email: true,
                        },
                    },
                    userReply: {
                        select: {
                            userId: true,
                            staffId: true,
                            position: true,
                            user: {
                                select: {
                                    id: true,
                                    username: true,
                                    email: true,
                                    avatar: true,
                                    name: {
                                        select: {
                                            firstName: true,
                                            lastName: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });
            expect(result).toEqual(fakeDetail);
        });

        it('nên trả về null khi không tìm thấy contact theo id', async () => {
            // TC_AMLHHT_DAO_005
            (prismaMock.contact.findFirst as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await getContactById('contact-not-found');

            expect(result).toBeNull();
        });
    });

    describe('updateContact (admin phản hồi liên hệ)', () => {
        it('nên cập nhật reply/isRead/replyAt/userIdReply và trả về dữ liệu đã include', async () => {
            // TC_AMLHHT_DAO_006
            const fakeUpdated = {
                id: 'contact-200',
                reply: 'Đã ghi nhận và phản hồi',
                isRead: true,
            };
            (prismaMock.contact.update as unknown as jest.Mock).mockResolvedValue(
                fakeUpdated
            );

            const replyAt = new Date('2026-04-12T08:00:00.000Z');
            const result = await updateContact('contact-200', {
                reply: 'Đã ghi nhận và phản hồi',
                isRead: true,
                replyAt,
                userIdReply: 'admin-001',
            });

            expect(prismaMock.contact.update).toHaveBeenCalledWith({
                where: { id: 'contact-200' },
                data: {
                    reply: 'Đã ghi nhận và phản hồi',
                    isRead: true,
                    replyAt,
                    userIdReply: 'admin-001',
                },
                include: {
                    user: {
                        select: {
                            id: true,
                            username: true,
                            email: true,
                        },
                    },
                    userReply: {
                        select: {
                            userId: true,
                            staffId: true,
                            position: true,
                            user: {
                                select: {
                                    id: true,
                                    username: true,
                                    email: true,
                                },
                            },
                        },
                    },
                },
            });
            expect(result).toEqual(fakeUpdated);
        });

        it('nên ném lỗi khi prisma.contact.update bị lỗi', async () => {
            // TC_AMLHHT_DAO_007
            (prismaMock.contact.update as unknown as jest.Mock).mockRejectedValue(
                new Error('update-failed')
            );

            await expect(
                updateContact('contact-201', {
                    reply: 'Nội dung phản hồi',
                })
            ).rejects.toThrow('update-failed');
        });
    });
});
