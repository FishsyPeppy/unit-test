import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prisma = require('@src/config/prisma').default;
const { paymentDao } = require('@src/daos/payment.dao');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử DAO - Admin thanh toán hóa đơn', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('create', () => {
        it('nên tạo payment với giá trị mặc định status=completed khi không truyền status', async () => {
            // TC_AMTTHD_PAY_DAO_001
            (prismaMock.payment.create as unknown as jest.Mock).mockResolvedValue({
                id: 'pay-001',
                status: 'completed',
            });

            await paymentDao.create({
                invoiceId: 'inv-001',
                paymentMethod: 'cash_on_delivery',
                amount: 3400000,
            } as any);

            expect(prismaMock.payment.create).toHaveBeenCalledWith({
                data: {
                    invoiceId: 'inv-001',
                    userName: null,
                    paymentMethod: 'cash_on_delivery',
                    amount: 3400000,
                    status: 'completed',
                    message: null,
                    metadata: null,
                },
            });
        });
    });

    describe('findById', () => {
        it('nên lấy chi tiết payment kèm thông tin invoice và patient', async () => {
            // TC_AMTTHD_PAY_DAO_002
            (prismaMock.payment.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'pay-002',
            });

            await paymentDao.findById('pay-002');

            expect(prismaMock.payment.findUnique).toHaveBeenCalledWith({
                where: { id: 'pay-002' },
                include: {
                    invoice: {
                        include: {
                            patient: {
                                include: {
                                    user: {
                                        select: {
                                            id: true,
                                            email: true,
                                            phone: true,
                                            name: true,
                                        },
                                    },
                                },
                            },
                        },
                    },
                },
            });
        });
    });

    describe('findByInvoiceId', () => {
        it('nên lấy payment theo invoiceId', async () => {
            // TC_AMTTHD_PAY_DAO_003
            const fakePayment = {
                id: 'pay-003',
                invoiceId: 'inv-003',
            };
            (prismaMock.payment.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakePayment
            );

            const result = await paymentDao.findByInvoiceId('inv-003');

            expect(prismaMock.payment.findUnique).toHaveBeenCalledWith({
                where: { invoiceId: 'inv-003' },
            });
            expect(result).toEqual(fakePayment);
        });
    });

    describe('updateStatusAndMessage', () => {
        it('nên cập nhật status và gán message null khi không truyền message', async () => {
            // TC_AMTTHD_PAY_DAO_004
            (prismaMock.payment.update as unknown as jest.Mock).mockResolvedValue({
                id: 'pay-004',
                status: 'failed',
                message: null,
            });

            await paymentDao.updateStatusAndMessage('pay-004', 'failed' as any);

            expect(prismaMock.payment.update).toHaveBeenCalledWith({
                where: { id: 'pay-004' },
                data: {
                    status: 'failed',
                    message: null,
                },
            });
        });
    });

    describe('existsForInvoice', () => {
        it('nên trả về true khi hóa đơn đã có payment', async () => {
            // TC_AMTTHD_PAY_DAO_005
            (prismaMock.payment.findUnique as unknown as jest.Mock).mockResolvedValue({
                id: 'pay-005',
            });

            const result = await paymentDao.existsForInvoice('inv-005');

            expect(prismaMock.payment.findUnique).toHaveBeenCalledWith({
                where: { invoiceId: 'inv-005' },
                select: { id: true },
            });
            expect(result).toBe(true);
        });

        it('nên trả về false khi hóa đơn chưa có payment', async () => {
            // TC_AMTTHD_PAY_DAO_006
            (prismaMock.payment.findUnique as unknown as jest.Mock).mockResolvedValue(
                null
            );

            const result = await paymentDao.existsForInvoice('inv-006');

            expect(result).toBe(false);
        });
    });
});
