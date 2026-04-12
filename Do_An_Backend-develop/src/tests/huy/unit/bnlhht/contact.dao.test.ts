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
const { createContact, getContacts } = require('@src/daos/contact.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

const findManyWithPaginationMock =
    queryBuilderModule.__contactQueryMock.findManyWithPagination as jest.Mock;

describe('Kiểm thử DAO - Liên hệ hỗ trợ và xem phản hồi của bệnh nhân', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
        findManyWithPaginationMock.mockReset();
    });

    describe('createContact', () => {
        it('nên tạo liên hệ và connect user khi có userId', async () => {
            // TC_BNLHHT_DAO_001
            const fakeCreated = { id: 'contact-001' };
            (prismaMock.contact.create as unknown as jest.Mock).mockResolvedValue(
                fakeCreated
            );

            const result = await createContact({
                fullname: 'Nguyễn Văn A',
                email: 'a@example.com',
                phone: '0987654321',
                subject: 'Cần hỗ trợ',
                content: 'Tôi cần tư vấn',
                userId: 'user-001',
            });

            expect(prismaMock.contact.create).toHaveBeenCalledWith({
                data: {
                    fullname: 'Nguyễn Văn A',
                    email: 'a@example.com',
                    phone: '0987654321',
                    subject: 'Cần hỗ trợ',
                    content: 'Tôi cần tư vấn',
                    user: {
                        connect: {
                            id: 'user-001',
                        },
                    },
                },
            });
            expect(result).toEqual(fakeCreated);
        });

        it('nên map phone/subject về null và không connect user khi không có userId', async () => {
            // TC_BNLHHT_DAO_002
            (prismaMock.contact.create as unknown as jest.Mock).mockResolvedValue({
                id: 'contact-002',
            });

            await createContact({
                fullname: 'Nguyễn Văn B',
                email: 'b@example.com',
                phone: undefined as any,
                subject: undefined,
                content: 'Nội dung liên hệ',
            });

            expect(prismaMock.contact.create).toHaveBeenCalledWith({
                data: {
                    fullname: 'Nguyễn Văn B',
                    email: 'b@example.com',
                    phone: null,
                    subject: null,
                    content: 'Nội dung liên hệ',
                },
            });
        });
    });

    describe('getContacts', () => {
        it('nên truyền đúng điều kiện lọc userId/isRead/search và pagination', async () => {
            // TC_BNLHHT_DAO_003
            const fakeResult = {
                data: [{ id: 'contact-01' }],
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
            // TC_BNLHHT_DAO_004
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
                userId: 'patient-002',
            });

            const calledOptions = findManyWithPaginationMock.mock.calls[0][0];
            expect(calledOptions.where).toEqual({
                userId: 'patient-002',
            });
        });

        it('nên giữ isRead = false đúng kiểu boolean khi lọc phản hồi chưa đọc', async () => {
            // TC_BNLHHT_DAO_005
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
                userId: 'patient-003',
            });

            const calledOptions = findManyWithPaginationMock.mock.calls[0][0];
            expect(calledOptions.where.isRead).toBe(false);
            expect(calledOptions.where.userId).toBe('patient-003');
        });
    });
});
