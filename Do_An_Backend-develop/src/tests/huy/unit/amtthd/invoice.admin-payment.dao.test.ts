import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/helpers/queryBuilder', () => ({
    createQueryBuilder: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const { createQueryBuilder } = require('@src/helpers/queryBuilder');
const { invoiceDao } = require('@src/daos/invoice.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Admin thanh toán hóa đơn', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('findMany', () => {
        it('nên lọc + tìm kiếm + phân trang đúng theo điều kiện admin nhập', async () => {
            // TC_AMTTHD_INV_DAO_001
            const findManyWithPagination = jest.fn().mockResolvedValue({
                data: [],
                metadata: {
                    page: 2,
                    limit: 5,
                    totalItems: 0,
                    totalPages: 0,
                },
            });
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findManyWithPagination,
            });

            await invoiceDao.findMany({
                status: 'pending',
                createdAt: '2026-04-04',
                search: 'PAT007',
                page: 2,
                limit: 5,
                sortBy: 'updatedAt',
                order: 'asc',
            });

            expect(createQueryBuilder).toHaveBeenCalledWith('invoice');
            expect(findManyWithPagination).toHaveBeenCalledTimes(1);

            const [queryArg, paginationArg] = findManyWithPagination.mock.calls[0];
            expect(paginationArg).toEqual({
                page: '2',
                limit: '5',
                sortBy: 'updatedAt',
                sortOrder: 'asc',
            });

            expect(queryArg.include).toEqual({
                patient: {
                    include: {
                        user: {
                            include: {
                                name: true,
                            },
                        },
                    },
                },
                payment: true,
            });

            expect(queryArg.where.status).toBe('pending');
            expect(queryArg.where.createdAt.gte).toBeInstanceOf(Date);
            expect(queryArg.where.createdAt.lt).toBeInstanceOf(Date);
            expect(queryArg.where.OR).toHaveLength(2);
        });

        it('nên dùng giá trị mặc định khi admin không truyền filter', async () => {
            // TC_AMTTHD_INV_DAO_002
            const findManyWithPagination = jest.fn().mockResolvedValue({
                data: [],
                metadata: {},
            });
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findManyWithPagination,
            });

            await invoiceDao.findMany({} as any);

            const [queryArg, paginationArg] = findManyWithPagination.mock.calls[0];
            expect(queryArg.where).toEqual({});
            expect(paginationArg).toEqual({
                page: '1',
                limit: undefined,
                sortBy: 'createdAt',
                sortOrder: 'desc',
            });
        });

        it('kỳ vọng nghiệp vụ: không tìm kiếm khi từ khóa chỉ toàn khoảng trắng (theo AMQLTT_30)', async () => {
            // TC_AMTTHD_INV_DAO_FAIL_001
            const findManyWithPagination = jest.fn().mockResolvedValue({
                data: [],
                metadata: {},
            });
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findManyWithPagination,
            });

            await invoiceDao.findMany({
                search: '      ',
            } as any);

            const [queryArg] = findManyWithPagination.mock.calls[0];
            expect(queryArg.where.OR).toBeUndefined();
        });
    });

    describe('findById', () => {
        it('nên truy vấn chi tiết hóa đơn đầy đủ thông tin cho trang chi tiết', async () => {
            // TC_AMTTHD_INV_DAO_003
            (prismaMock.invoice.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'inv-001',
            });

            await invoiceDao.findById('inv-001');

            expect(prismaMock.invoice.findUnique).toHaveBeenCalledWith({
                where: { id: 'inv-001' },
                include: {
                    patient: {
                        include: {
                            user: {
                                include: {
                                    name: true,
                                },
                            },
                            healthInsurances: {
                                where: {
                                    endAt: {
                                        gte: expect.any(Date),
                                    },
                                },
                                orderBy: {
                                    createdAt: 'desc',
                                },
                                take: 1,
                            },
                        },
                    },
                    payment: true,
                    issuedBy: {
                        select: {
                            id: true,
                            name: true,
                        },
                    },
                    healthInsurance: true,
                },
            });
        });
    });

    describe('findByIdBasic', () => {
        it('nên chỉ lấy trường cơ bản của hóa đơn để validate thanh toán', async () => {
            // TC_AMTTHD_INV_DAO_004
            (prismaMock.invoice.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'inv-002',
                status: 'pending',
            });

            await invoiceDao.findByIdBasic('inv-002');

            expect(prismaMock.invoice.findUnique).toHaveBeenCalledWith({
                where: { id: 'inv-002' },
                select: {
                    id: true,
                    status: true,
                    patientId: true,
                    discountAmount: true,
                    taxAmount: true,
                    totalAmount: true,
                },
            });
        });
    });

    describe('deleteAllInvoiceItems', () => {
        it('nên xóa toàn bộ item của hóa đơn khi cập nhật lại hóa đơn', async () => {
            // TC_AMTTHD_INV_DAO_005
            (prismaMock.invoiceItem.deleteMany as unknown as jest.Mock).mockResolvedValue({
                count: 3,
            });

            await invoiceDao.deleteAllInvoiceItems('inv-003');

            expect(prismaMock.invoiceItem.deleteMany).toHaveBeenCalledWith({
                where: { invoiceId: 'inv-003' },
            });
        });
    });

    describe('updateInvoice', () => {
        it('nên cập nhật thông tin cơ bản hóa đơn đúng dữ liệu truyền vào', async () => {
            // TC_AMTTHD_INV_DAO_006
            const updateData = {
                notes: 'ghi chú cập nhật',
                issuedByUserId: 'admin-01',
                healthInsuranceId: 'hi-01',
                discountAmount: 12000,
                totalAmount: 3400000,
                totalTax: 0,
            };

            (prismaMock.invoice.update as unknown as jest.Mock).mockResolvedValue({
                id: 'inv-004',
                ...updateData,
            });

            await invoiceDao.updateInvoice('inv-004', updateData as any);

            expect(prismaMock.invoice.update).toHaveBeenCalledWith({
                where: { id: 'inv-004' },
                data: updateData,
            });
        });
    });

    describe('verifyItemBelongsToInvoice', () => {
        it('nên trả về true khi item thuộc hóa đơn', async () => {
            // TC_AMTTHD_INV_DAO_007
            (prismaMock.invoiceItem.count as unknown as jest.Mock).mockResolvedValue(1);

            const result = await invoiceDao.verifyItemBelongsToInvoice(
                'item-01',
                'inv-005'
            );

            expect(prismaMock.invoiceItem.count).toHaveBeenCalledWith({
                where: {
                    id: 'item-01',
                    invoiceId: 'inv-005',
                },
            });
            expect(result).toBe(true);
        });

        it('nên trả về false khi item không thuộc hóa đơn', async () => {
            // TC_AMTTHD_INV_DAO_008
            (prismaMock.invoiceItem.count as unknown as jest.Mock).mockResolvedValue(0);

            const result = await invoiceDao.verifyItemBelongsToInvoice(
                'item-404',
                'inv-005'
            );

            expect(result).toBe(false);
        });
    });
});
