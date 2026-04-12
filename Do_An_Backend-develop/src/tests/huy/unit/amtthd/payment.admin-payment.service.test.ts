export {};

jest.mock('@src/daos/invoice.dao', () => ({
    invoiceDao: {
        findByIdBasic: jest.fn(),
    },
}));

jest.mock('@src/daos/payment.dao', () => ({
    paymentDao: {
        findByInvoiceId: jest.fn(),
        findById: jest.fn(),
    },
}));

jest.mock('@src/helpers/calculateInvoiceTotal', () => ({
    calculateInvoiceTotal: jest.fn(),
}));

jest.mock('@src/services/vnpay.service', () => ({
    vnpayService: {
        createPaymentUrl: jest.fn(),
    },
}));

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: {
        $transaction: jest.fn(),
    },
}));

const { paymentService } = require('@src/services/payment.service');
const { invoiceDao } = require('@src/daos/invoice.dao');
const { paymentDao } = require('@src/daos/payment.dao');
const { calculateInvoiceTotal } = require('@src/helpers/calculateInvoiceTotal');
const { vnpayService } = require('@src/services/vnpay.service');
const prisma = require('@src/config/prisma').default;
const { ErrorType } = require('@src/core/Error');

describe('Kiểm thử Service - Admin thanh toán hóa đơn', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('createPayment', () => {
        it('nên báo lỗi NOT_FOUND khi hóa đơn không tồn tại', async () => {
            // TC_AMTTHD_PAY_SRV_001
            (invoiceDao.findByIdBasic as jest.Mock).mockResolvedValue(null);

            await expect(
                paymentService.createPayment({
                    invoiceId: 'inv-khong-ton-tai',
                    paymentMethod: 'cash_on_delivery',
                })
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Invoice not found',
            });
        });

        it('nên báo lỗi khi hóa đơn đã thanh toán', async () => {
            // TC_AMTTHD_PAY_SRV_002
            (invoiceDao.findByIdBasic as jest.Mock).mockResolvedValue({
                id: 'inv-paid',
                status: 'paid',
            });

            await expect(
                paymentService.createPayment({
                    invoiceId: 'inv-paid',
                    paymentMethod: 'cash_on_delivery',
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Invoice has already been paid',
            });
        });

        it('nên báo lỗi khi hóa đơn đã bị hủy', async () => {
            // TC_AMTTHD_PAY_SRV_003
            (invoiceDao.findByIdBasic as jest.Mock).mockResolvedValue({
                id: 'inv-cancelled',
                status: 'cancelled',
            });

            await expect(
                paymentService.createPayment({
                    invoiceId: 'inv-cancelled',
                    paymentMethod: 'cash_on_delivery',
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Cannot pay for a cancelled invoice',
            });
        });

        it('nên báo lỗi khi hóa đơn đã có payment completed', async () => {
            // TC_AMTTHD_PAY_SRV_004
            (invoiceDao.findByIdBasic as jest.Mock).mockResolvedValue({
                id: 'inv-01',
                status: 'pending',
            });
            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue({
                id: 'pay-completed',
                status: 'completed',
            });

            await expect(
                paymentService.createPayment({
                    invoiceId: 'inv-01',
                    paymentMethod: 'cash_on_delivery',
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Invoice already has a completed payment',
            });
        });

        it('nên báo lỗi khi tổng tiền hóa đơn <= 0', async () => {
            // TC_AMTTHD_PAY_SRV_005
            (invoiceDao.findByIdBasic as jest.Mock).mockResolvedValue({
                id: 'inv-zero',
                status: 'pending',
            });
            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue(null);
            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 0,
                discountAmount: 0,
                insuranceAmount: 0,
                totalAmount: 0,
            });

            await expect(
                paymentService.createPayment({
                    invoiceId: 'inv-zero',
                    paymentMethod: 'cash_on_delivery',
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Invoice total amount must be greater than 0',
            });
        });

        it('nên thanh toán thành công theo luồng tạo payment mới', async () => {
            // TC_AMTTHD_PAY_SRV_006
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findByIdBasic as jest.Mock)
                .mockResolvedValueOnce({
                    id: 'inv-new-pay',
                    status: 'pending',
                    discountAmount: 12000,
                    taxAmount: 0,
                    totalAmount: 3400000,
                })
                .mockResolvedValueOnce({
                    id: 'inv-new-pay',
                    status: 'paid',
                    discountAmount: 12000,
                    taxAmount: 0,
                    totalAmount: 3400000,
                });

            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue(null);
            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 3412000,
                discountAmount: 12000,
                insuranceAmount: 0,
                totalAmount: 3400000,
            });

            const txMock = {
                invoice: {
                    findUnique: jest.fn().mockResolvedValue({
                        id: 'inv-new-pay',
                        invoiceItems: [
                            { item_type: 'service', refId: 'vs-01' },
                            { item_type: 'medicine', refId: 'pre-01' },
                        ],
                    }),
                    update: jest.fn().mockResolvedValue({ id: 'inv-new-pay' }),
                },
                payment: {
                    create: jest.fn().mockResolvedValue({
                        id: 'pay-new',
                        invoiceId: 'inv-new-pay',
                        amount: 3400000,
                        paymentMethod: 'cash_on_delivery',
                        status: 'completed',
                        message: null,
                        metadata: null,
                        createdAt: now,
                    }),
                    update: jest.fn(),
                },
                visitService: {
                    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                },
                prescription: {
                    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
                },
            };

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback(txMock);
            });

            const result = await paymentService.createPayment({
                invoiceId: 'inv-new-pay',
                paymentMethod: 'cash_on_delivery',
                userName: 'Thu ngan A',
            });

            expect(txMock.payment.create).toHaveBeenCalledTimes(1);
            expect(txMock.payment.update).not.toHaveBeenCalled();
            expect(txMock.invoice.update).toHaveBeenCalledWith({
                where: { id: 'inv-new-pay' },
                data: { status: 'paid' },
            });
            expect(txMock.visitService.updateMany).toHaveBeenCalledTimes(1);
            expect(txMock.prescription.updateMany).toHaveBeenCalledTimes(1);

            expect(result).toMatchObject({
                success: true,
                message: 'Payment processed successfully',
                data: {
                    paymentId: 'pay-new',
                    invoiceId: 'inv-new-pay',
                    amount: 3400000,
                    status: 'completed',
                    invoiceBreakdown: {
                        subtotal: 3412000,
                        discountAmount: 12000,
                        insuranceAmount: 0,
                        totalAmount: 3400000,
                    },
                },
            });
        });

        it('nên thanh toán lại bằng cách update payment cũ khi payment trước đó failed', async () => {
            // TC_AMTTHD_PAY_SRV_007
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findByIdBasic as jest.Mock)
                .mockResolvedValueOnce({
                    id: 'inv-retry',
                    status: 'pending',
                    discountAmount: 0,
                    taxAmount: 0,
                    totalAmount: 500000,
                })
                .mockResolvedValueOnce({
                    id: 'inv-retry',
                    status: 'paid',
                    discountAmount: 0,
                    taxAmount: 0,
                    totalAmount: 500000,
                });

            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue({
                id: 'pay-failed',
                status: 'failed',
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 500000,
                discountAmount: 0,
                insuranceAmount: 0,
                totalAmount: 500000,
            });

            const txMock = {
                invoice: {
                    findUnique: jest.fn().mockResolvedValue({
                        id: 'inv-retry',
                        invoiceItems: [],
                    }),
                    update: jest.fn().mockResolvedValue({ id: 'inv-retry' }),
                },
                payment: {
                    create: jest.fn(),
                    update: jest.fn().mockResolvedValue({
                        id: 'pay-failed',
                        invoiceId: 'inv-retry',
                        amount: 500000,
                        paymentMethod: 'cash_on_delivery',
                        status: 'completed',
                        message: null,
                        metadata: null,
                        createdAt: now,
                    }),
                },
                visitService: {
                    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
                },
                prescription: {
                    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
                },
            };

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback(txMock);
            });

            const result = await paymentService.createPayment({
                invoiceId: 'inv-retry',
                paymentMethod: 'cash_on_delivery',
                userName: 'Thu ngan B',
            });

            expect(txMock.payment.update).toHaveBeenCalledWith({
                where: { id: 'pay-failed' },
                data: {
                    userName: 'Thu ngan B',
                    paymentMethod: 'cash_on_delivery',
                    amount: 500000,
                    status: 'completed',
                    message: null,
                    metadata: null,
                },
            });
            expect(txMock.payment.create).not.toHaveBeenCalled();
            expect(result.data.paymentId).toBe('pay-failed');
        });

        it('nên không trả invoiceBreakdown khi không lấy được updatedInvoice', async () => {
            // TC_AMTTHD_PAY_SRV_008
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findByIdBasic as jest.Mock)
                .mockResolvedValueOnce({
                    id: 'inv-no-breakdown',
                    status: 'pending',
                })
                .mockResolvedValueOnce(null);

            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue(null);
            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 100000,
                discountAmount: 0,
                insuranceAmount: 0,
                totalAmount: 100000,
            });

            const txMock = {
                invoice: {
                    findUnique: jest.fn().mockResolvedValue({
                        id: 'inv-no-breakdown',
                        invoiceItems: [],
                    }),
                    update: jest.fn().mockResolvedValue({ id: 'inv-no-breakdown' }),
                },
                payment: {
                    create: jest.fn().mockResolvedValue({
                        id: 'pay-no-breakdown',
                        invoiceId: 'inv-no-breakdown',
                        amount: 100000,
                        paymentMethod: 'cash_on_delivery',
                        status: 'completed',
                        message: null,
                        metadata: null,
                        createdAt: now,
                    }),
                    update: jest.fn(),
                },
                visitService: {
                    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
                },
                prescription: {
                    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
                },
            };

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback(txMock);
            });

            const result = await paymentService.createPayment({
                invoiceId: 'inv-no-breakdown',
                paymentMethod: 'cash_on_delivery',
            });

            expect(result.data.invoiceBreakdown).toBeUndefined();
        });
    });

    describe('getLinkPaymentUrlVnpay', () => {
        it('nên gọi VNPay service đúng tham số từ màn hình checkout', async () => {
            // TC_AMTTHD_PAY_SRV_009
            const req: any = { headers: { host: 'localhost:3000' } };
            (vnpayService.createPaymentUrl as jest.Mock).mockResolvedValue({
                paymentUrl: 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html?abc=123',
            });

            const result = await paymentService.getLinkPaymentUrlVnpay(
                {
                    invoiceId: 'inv-vnpay',
                    returnUrl: 'http://localhost:5173/payments/callback/status',
                },
                req
            );

            expect(vnpayService.createPaymentUrl).toHaveBeenCalledWith(
                {
                    invoiceId: 'inv-vnpay',
                    language: 'vn',
                    returnUrl: 'http://localhost:5173/payments/callback/status',
                },
                req
            );
            expect(result.paymentUrl).toContain('vnpayment.vn');
        });
    });

    describe('getPaymentById', () => {
        it('nên báo lỗi NOT_FOUND khi payment không tồn tại', async () => {
            // TC_AMTTHD_PAY_SRV_010
            (paymentDao.findById as jest.Mock).mockResolvedValue(null);

            await expect(paymentService.getPaymentById('pay-404')).rejects.toMatchObject(
                {
                    type: ErrorType.NOT_FOUND,
                    message: 'Payment not found',
                }
            );
        });

        it('nên báo lỗi NOT_FOUND khi payment không có invoice liên kết', async () => {
            // TC_AMTTHD_PAY_SRV_011
            (paymentDao.findById as jest.Mock).mockResolvedValue({
                id: 'pay-no-invoice',
                invoice: null,
            });

            await expect(
                paymentService.getPaymentById('pay-no-invoice')
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Payment not found',
            });
        });

        it('nên trả chi tiết payment đầy đủ cho trang admin xem lịch sử thanh toán', async () => {
            // TC_AMTTHD_PAY_SRV_012
            const now = new Date('2026-04-12T08:00:00.000Z');
            (paymentDao.findById as jest.Mock).mockResolvedValue({
                id: 'pay-12',
                invoiceId: 'inv-12',
                userName: 'Thu ngan C',
                paymentMethod: 'cash_on_delivery',
                amount: 120000,
                status: 'completed',
                message: null,
                metadata: null,
                createdAt: now,
                updatedAt: now,
                invoice: {
                    id: 'inv-12',
                    patientId: 'patient-12',
                    status: 'paid',
                    createdAt: now,
                    patient: {
                        userId: 'user-12',
                        user: {
                            email: 'user12@example.com',
                            name: {
                                firstName: 'Tran',
                                lastName: 'An',
                            },
                        },
                    },
                },
            });

            const result = await paymentService.getPaymentById('pay-12');

            expect(result).toMatchObject({
                id: 'pay-12',
                invoiceId: 'inv-12',
                amount: 120000,
                status: 'completed',
                invoice: {
                    id: 'inv-12',
                    patientId: 'patient-12',
                    patient: {
                        userId: 'user-12',
                        fullName: 'Tran An',
                        email: 'user12@example.com',
                    },
                },
            });
        });

        it('nên fallback fullName thành N/A khi thiếu firstName và lastName', async () => {
            // TC_AMTTHD_PAY_SRV_013
            const now = new Date('2026-04-12T08:00:00.000Z');
            (paymentDao.findById as jest.Mock).mockResolvedValue({
                id: 'pay-13',
                invoiceId: 'inv-13',
                userName: null,
                paymentMethod: 'credit_card',
                amount: 90000,
                status: 'completed',
                message: null,
                metadata: null,
                createdAt: now,
                updatedAt: now,
                invoice: {
                    id: 'inv-13',
                    patientId: 'patient-13',
                    status: 'paid',
                    createdAt: now,
                    patient: {
                        userId: 'user-13',
                        user: {
                            email: 'user13@example.com',
                            name: {},
                        },
                    },
                },
            });

            const result = await paymentService.getPaymentById('pay-13');

            expect(result.invoice.patient.fullName).toBe('N/A');
        });
    });

    describe('getPaymentByInvoiceId', () => {
        it('nên báo lỗi NOT_FOUND khi chưa có payment theo invoice', async () => {
            // TC_AMTTHD_PAY_SRV_014
            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue(null);

            await expect(
                paymentService.getPaymentByInvoiceId('inv-404')
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Payment not found for this invoice',
            });
        });

        it('nên trả payment theo invoiceId thành công', async () => {
            // TC_AMTTHD_PAY_SRV_015
            const now = new Date('2026-04-12T08:00:00.000Z');
            (paymentDao.findByInvoiceId as jest.Mock).mockResolvedValue({
                id: 'pay-15',
                invoiceId: 'inv-15',
                userName: 'Thu ngan D',
                paymentMethod: 'bank_transfer',
                amount: 450000,
                status: 'completed',
                message: 'OK',
                metadata: { channel: 'vnpay' },
                createdAt: now,
                updatedAt: now,
            });

            const result = await paymentService.getPaymentByInvoiceId('inv-15');

            expect(result).toMatchObject({
                id: 'pay-15',
                invoiceId: 'inv-15',
                paymentMethod: 'bank_transfer',
                amount: 450000,
                status: 'completed',
            });
        });
    });
});
