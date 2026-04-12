import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/helpers/healthInsurance', () => ({
    mapBenefitLevelToCoverage: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const { mapBenefitLevelToCoverage } = require('@src/helpers/healthInsurance');
const { calculateInvoiceTotal } = require('@src/helpers/calculateInvoiceTotal');
const { ErrorType } = require('@src/core/Error');

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử Helper - Admin thanh toán hóa đơn', () => {
    const consoleSpy = jest
        .spyOn(console, 'log')
        .mockImplementation(() => undefined);

    afterAll(() => {
        consoleSpy.mockRestore();
    });

    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    it('nên báo lỗi NOT_FOUND khi hóa đơn không tồn tại', async () => {
        // TC_AMTTHD_HELPER_001
        prismaMock.invoice.findUnique.mockResolvedValue(null);

        await expect(calculateInvoiceTotal('inv-khong-ton-tai')).rejects.toMatchObject(
            {
                type: ErrorType.NOT_FOUND,
                message: 'Hóa đơn không tồn tại',
            }
        );
    });

    it('nên tính đúng tổng tiền thuốc theo số lượng (case AMQLTT_23/64)', async () => {
        // TC_AMTTHD_HELPER_002
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'inv-medicine',
            healthInsuranceId: null,
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            {
                id: 'item-1',
                item_type: 'medicine',
                refId: 'pre-001',
                invoiceId: 'inv-medicine',
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([
            {
                id: 'pre-001',
                medicineUsages: [
                    { price: 12000, quantity: 1, isPurchased: true },
                    { price: 8000, quantity: 2, isPurchased: true },
                ],
            },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([] as any);

        const result = await calculateInvoiceTotal('inv-medicine');

        expect(result.breakdown.medicinesTotal).toBe(28000);
        expect(result.subtotal).toBe(28000);
        expect(result.totalAmount).toBe(28000);
    });

    it('nên chỉ tính dịch vụ chưa hủy và nhân đúng theo số lượng sử dụng (case AMQLTT_24/83)', async () => {
        // TC_AMTTHD_HELPER_003
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'inv-service',
            healthInsuranceId: null,
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            {
                id: 'item-s1',
                item_type: 'service',
                refId: 'vs-001',
                invoiceId: 'inv-service',
            },
            {
                id: 'item-s2',
                item_type: 'service',
                refId: 'vs-002',
                invoiceId: 'inv-service',
            },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([
            {
                id: 'vs-001',
                price: 200000,
                quantity: 12,
                status: 'ordered',
                medicalService: {
                    percentApplyHealthInsurance: 0,
                },
            },
            {
                id: 'vs-002',
                price: 500000,
                quantity: 1,
                status: 'cancelled',
                medicalService: {
                    percentApplyHealthInsurance: 0,
                },
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([] as any);

        const result = await calculateInvoiceTotal('inv-service');

        expect(result.breakdown.servicesTotal).toBe(2400000);
        expect(result.breakdown.serviceCount).toBe(1);
        expect(result.subtotal).toBe(2400000);
        expect(result.totalAmount).toBe(2400000);
    });

    it('nên áp dụng BHYT và giảm giá đúng công thức khi tính tổng thanh toán', async () => {
        // TC_AMTTHD_HELPER_004
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'inv-insurance',
            healthInsuranceId: 'hi-001',
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            {
                id: 'item-1',
                item_type: 'service',
                refId: 'vs-111',
                invoiceId: 'inv-insurance',
            },
            {
                id: 'item-2',
                item_type: 'medicine',
                refId: 'pre-111',
                invoiceId: 'inv-insurance',
            },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([
            {
                id: 'vs-111',
                price: 500000,
                quantity: 1,
                status: 'ordered',
                medicalService: {
                    percentApplyHealthInsurance: 80,
                },
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([
            {
                id: 'pre-111',
                medicineUsages: [
                    {
                        price: 100000,
                        quantity: 1,
                        isPurchased: true,
                    },
                ],
            },
        ] as any);

        prismaMock.healthInsurance.findUnique.mockResolvedValue({
            id: 'hi-001',
            level_of_benefit: 3,
        } as any);

        (mapBenefitLevelToCoverage as jest.Mock).mockReturnValue(95);

        const result = await calculateInvoiceTotal(
            'inv-insurance',
            12000,
            'hi-001',
            'Discount test'
        );

        // subtotal = 500000 + 100000 = 600000
        // insurance service = 500000 * min(80,95)% = 400000
        // insurance medicine = 100000 * 95% = 95000
        // total = 600000 - 12000 - 495000 = 93000
        expect(result.subtotal).toBe(600000);
        expect(result.insuranceCoveragePercent).toBe(95);
        expect(result.insuranceAmount).toBe(495000);
        expect(result.discountAmount).toBe(12000);
        expect(result.totalAmount).toBe(93000);
        expect(result.discountReason).toBe('Discount test');
        expect(result.healthInsuranceId).toBe('hi-001');
    });

    it('nên chặn tổng tiền âm, trả về 0 khi giảm giá lớn hơn tổng tiền', async () => {
        // TC_AMTTHD_HELPER_005
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'inv-floor-zero',
            healthInsuranceId: null,
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            {
                id: 'item-1',
                item_type: 'service',
                refId: 'vs-222',
                invoiceId: 'inv-floor-zero',
            },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([
            {
                id: 'vs-222',
                price: 50000,
                quantity: 1,
                status: 'ordered',
                medicalService: {
                    percentApplyHealthInsurance: 0,
                },
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([] as any);

        const result = await calculateInvoiceTotal('inv-floor-zero', 999999);

        expect(result.subtotal).toBe(50000);
        expect(result.totalAmount).toBe(0);
    });

    it('nên bỏ qua thuốc chưa mua khi tính tiền thuốc', async () => {
        // TC_AMTTHD_HELPER_006
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'inv-unpurchased',
            healthInsuranceId: null,
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            {
                id: 'item-1',
                item_type: 'medicine',
                refId: 'pre-333',
                invoiceId: 'inv-unpurchased',
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([
            {
                id: 'pre-333',
                medicineUsages: [
                    { price: 10000, quantity: 2, isPurchased: true },
                    { price: 10000, quantity: 3, isPurchased: false },
                ],
            },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([] as any);

        const result = await calculateInvoiceTotal('inv-unpurchased');

        expect(result.breakdown.medicineCount).toBe(1);
        expect(result.breakdown.medicinesTotal).toBe(20000);
        expect(result.totalAmount).toBe(20000);
    });
});
