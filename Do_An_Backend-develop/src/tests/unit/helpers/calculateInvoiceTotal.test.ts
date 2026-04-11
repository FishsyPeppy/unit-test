import { calculateInvoiceTotal } from '@src/helpers/calculateInvoiceTotal';
import prisma from '@src/config/prisma';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';

// Mock the prisma module
jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('calculateInvoiceTotal helper', () => {
    beforeEach(() => {
        mockReset(prismaMock);
    });

    it('should throw error if invoice does not exist', async () => {
        prismaMock.invoice.findUnique.mockResolvedValue(null);

        await expect(calculateInvoiceTotal('invalid-id')).rejects.toThrow('Hóa đơn không tồn tại');
    });

    it('should calculate total correctly without insurance or discount', async () => {
        // Mock invoice
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'invoice-1',
            healthInsuranceId: null,
        } as any);

        // Mock invoice items
        prismaMock.invoiceItem.findMany.mockResolvedValue([
            { id: 'item-1', item_type: 'service', refId: 'vs-1', invoiceId: 'invoice-1' },
            { id: 'item-2', item_type: 'medicine', refId: 'pr-1', invoiceId: 'invoice-1' },
        ] as any);

        // Mock visit services
        prismaMock.visitService.findMany.mockResolvedValue([
            {
                id: 'vs-1',
                price: 100000,
                quantity: 1,
                status: 'active',
                medicalService: { percentApplyHealthInsurance: 80 },
            },
        ] as any);

        // Mock prescriptions
        prismaMock.prescription.findMany.mockResolvedValue([
            {
                id: 'pr-1',
                medicineUsages: [
                    { price: 50000, quantity: 2, isPurchased: true },
                ],
            },
        ] as any);

        const result = await calculateInvoiceTotal('invoice-1');

        expect(result.subtotal).toBe(200000); // 100k (service) + 100k (medicine)
        expect(result.insuranceAmount).toBe(0);
        expect(result.discountAmount).toBe(0);
        expect(result.totalAmount).toBe(200000);
        expect(result.breakdown.servicesTotal).toBe(100000);
        expect(result.breakdown.medicinesTotal).toBe(100000);
    });

    it('should apply health insurance coverage correctly', async () => {
        // Mock invoice with insurance
        prismaMock.invoice.findUnique.mockResolvedValue({
            id: 'invoice-1',
            healthInsuranceId: 'hi-1',
        } as any);

        // Mock health insurance
        prismaMock.healthInsurance.findUnique.mockResolvedValue({
            id: 'hi-1',
            level_of_benefit: 3, // 95% coverage
        } as any);

        prismaMock.invoiceItem.findMany.mockResolvedValue([
            { id: 'item-1', item_type: 'service', refId: 'vs-1', invoiceId: 'invoice-1' },
        ] as any);

        prismaMock.visitService.findMany.mockResolvedValue([
            {
                id: 'vs-1',
                price: 100000,
                quantity: 1,
                status: 'active',
                medicalService: { percentApplyHealthInsurance: 80 }, // Only 80% of service is insurable
            },
        ] as any);

        prismaMock.prescription.findMany.mockResolvedValue([]);

        const result = await calculateInvoiceTotal('invoice-1');

        // subtotal = 100,000
        // insurance coverage = min(80%, 95%) = 80%
        // insurance amount = 100,000 * 0.8 = 80,000
        // total = 100,000 - 80,000 = 20,000
        expect(result.subtotal).toBe(100000);
        expect(result.insuranceAmount).toBe(80000);
        expect(result.totalAmount).toBe(20000);
    });
});
