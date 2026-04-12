export {};

jest.mock('@src/daos/invoice.dao', () => ({
    invoiceDao: {
        findMany: jest.fn(),
        findById: jest.fn(),
        findByIdBasic: jest.fn(),
        deleteAllInvoiceItems: jest.fn(),
        updateInvoice: jest.fn(),
        verifyItemBelongsToInvoice: jest.fn(),
        removeItemFromInvoice: jest.fn(),
        addItemToInvoice: jest.fn(),
    },
}));

jest.mock('@prisma/client', () => ({
    InvoiceItemType: {
        service: 'service',
        medicine: 'medicine',
    },
}));

jest.mock('@src/daos/patient.dao', () => ({
    __esModule: true,
    default: {
        getPatientById: jest.fn(),
    },
}));

jest.mock('@src/helpers/calculateInvoiceTotal', () => ({
    calculateInvoiceTotal: jest.fn(),
}));

jest.mock('@src/helpers/healthInsurance', () => ({
    mapBenefitLevelToCoverage: jest.fn(),
}));

jest.mock('@src/services/mail.service', () => ({
    __esModule: true,
    default: {
        getTransporter: jest.fn(),
    },
}));

jest.mock('@src/helpers/generateInvoiceEmailHTML', () => ({
    generateInvoiceEmailHTML: jest.fn(),
}));

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: {
        $transaction: jest.fn(),
        invoiceItem: {
            findMany: jest.fn(),
            createMany: jest.fn(),
        },
        visitService: {
            findMany: jest.fn(),
        },
        prescription: {
            findMany: jest.fn(),
        },
        invoice: {
            update: jest.fn(),
        },
        patient: {
            findFirst: jest.fn(),
        },
    },
}));

const { invoiceService } = require('@src/services/invoice.service');
const { invoiceDao } = require('@src/daos/invoice.dao');
const patientDao = require('@src/daos/patient.dao').default;
const { calculateInvoiceTotal } = require('@src/helpers/calculateInvoiceTotal');
const { mapBenefitLevelToCoverage } = require('@src/helpers/healthInsurance');
const prisma = require('@src/config/prisma').default;
const { ErrorType } = require('@src/core/Error');

describe('Kiểm thử Service - Admin thanh toán hóa đơn', () => {
    const consoleSpy = jest
        .spyOn(console, 'log')
        .mockImplementation(() => undefined);

    afterAll(() => {
        consoleSpy.mockRestore();
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    describe('getInvoices', () => {
        it('nên trả danh sách hóa đơn và tính tổng đúng theo từng trạng thái', async () => {
            // TC_AMTTHD_INV_SRV_001
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findMany as jest.Mock).mockResolvedValue({
                data: [
                    {
                        id: 'inv-pending',
                        patientId: 'user-01',
                        status: 'pending',
                        totalAmount: 0,
                        createdAt: now,
                        updatedAt: now,
                        patient: {
                            patientId: 'PAT007',
                            userId: 'user-01',
                            user: {
                                birthday: new Date('2000-01-01T00:00:00.000Z'),
                                name: {
                                    firstName: 'Huy',
                                    lastName: 'Dang',
                                },
                            },
                        },
                        payment: null,
                    },
                    {
                        id: 'inv-paid',
                        patientId: 'user-02',
                        status: 'paid',
                        totalAmount: 222000,
                        createdAt: now,
                        updatedAt: now,
                        patient: {
                            patientId: 'PAT008',
                            userId: 'user-02',
                            user: {
                                birthday: null,
                                name: {
                                    firstName: 'Ha',
                                    lastName: 'Tran',
                                },
                            },
                        },
                        payment: {
                            id: 'pay-001',
                            status: 'completed',
                            amount: 222000,
                            createdAt: now,
                        },
                    },
                ],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 2,
                    totalPages: 1,
                },
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                totalAmount: 333000,
            });

            const result = await invoiceService.getInvoices({
                page: 1,
                limit: 10,
                status: 'pending',
            });

            expect(calculateInvoiceTotal).toHaveBeenCalledTimes(1);
            expect(calculateInvoiceTotal).toHaveBeenCalledWith('inv-pending');

            expect(result.data).toHaveLength(2);
            expect(result.data[0]).toMatchObject({
                id: 'inv-pending',
                computedTotal: { total: 333000 },
                patient: {
                    patientId: 'PAT007',
                    fullName: 'Huy Dang',
                },
            });
            expect(result.data[1]).toMatchObject({
                id: 'inv-paid',
                computedTotal: { total: 222000 },
                patient: {
                    patientId: 'PAT008',
                    fullName: 'Ha Tran',
                },
            });
            expect(result.pagination.totalItems).toBe(2);
        });

        it('nên fallback fullName thành N/A khi thiếu thông tin tên bệnh nhân', async () => {
            // TC_AMTTHD_INV_SRV_002
            (invoiceDao.findMany as jest.Mock).mockResolvedValue({
                data: [
                    {
                        id: 'inv-no-name',
                        patientId: 'user-03',
                        status: 'pending',
                        totalAmount: 0,
                        createdAt: new Date('2026-04-12T08:00:00.000Z'),
                        updatedAt: new Date('2026-04-12T08:00:00.000Z'),
                        patient: {
                            patientId: 'PAT009',
                            userId: 'user-03',
                            user: {
                                birthday: null,
                                name: null,
                            },
                        },
                        payment: null,
                    },
                ],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 1,
                    totalPages: 1,
                },
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                totalAmount: 1000,
            });

            const result = await invoiceService.getInvoices({});

            expect(result.data[0].patient.fullName).toBe('N/A');
        });
    });

    describe('getInvoiceById', () => {
        it('nên báo lỗi NOT_FOUND khi hóa đơn không tồn tại', async () => {
            // TC_AMTTHD_INV_SRV_003
            (invoiceDao.findById as jest.Mock).mockResolvedValue(null);

            await expect(invoiceService.getInvoiceById('inv-khong-ton-tai')).rejects.toMatchObject(
                {
                    type: ErrorType.NOT_FOUND,
                    message: 'Invoice not found',
                }
            );
        });

        it('nên trả chi tiết hóa đơn đầy đủ cho màn hình admin xem hóa đơn', async () => {
            // TC_AMTTHD_INV_SRV_004
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findById as jest.Mock).mockResolvedValue({
                id: 'inv-010',
                patientId: 'user-10',
                healthInsuranceId: 'hi-01',
                status: 'pending',
                createdAt: now,
                updatedAt: now,
                notes: 'ghi chú admin',
                discountReason: 'Giảm theo chương trình',
                patient: {
                    patientId: 'PAT010',
                    userId: 'user-10',
                    user: {
                        email: 'huy@example.com',
                        phone: '0900000000',
                        birthday: new Date('2001-01-01T00:00:00.000Z'),
                        name: {
                            firstName: 'Dang',
                            lastName: 'Huy',
                        },
                    },
                },
                issuedBy: {
                    id: 'admin-01',
                    name: 'Admin A',
                },
                healthInsurance: {
                    id: 'hi-01',
                    type: 'BHYT',
                    insuranceId: 'BHYT-001',
                    level_of_benefit: 3,
                },
                payment: {
                    id: 'pay-010',
                    userName: 'Thu ngân 1',
                    paymentMethod: 'cash_on_delivery',
                    amount: 120000,
                    status: 'completed',
                    createdAt: now,
                },
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 150000,
                discountAmount: 12000,
                insuranceCoveragePercent: 95,
                insuranceAmount: 20000,
                totalAmount: 118000,
                breakdown: {
                    servicesTotal: 100000,
                    medicinesTotal: 50000,
                    serviceCount: 1,
                    medicineCount: 1,
                },
            });

            (prisma.invoiceItem.findMany as jest.Mock).mockResolvedValue([
                { item_type: 'service', refId: 'vs-01' },
                { item_type: 'medicine', refId: 'pre-01' },
            ]);

            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'vs-01',
                    medicalServiceId: 'ms-01',
                    quantity: 2,
                    price: 50000,
                    status: 'ordered',
                    note: 'test',
                    medicalService: {
                        id: 'ms-01',
                        name: 'Khám tổng quát',
                        percentApplyHealthInsurance: 80,
                    },
                },
            ]);

            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'pre-01',
                    paid: false,
                    medicineUsages: [
                        {
                            id: 'mu-01',
                            medicineId: 'med-01',
                            quantity: 2,
                            price: 25000,
                            isPurchased: true,
                            medicine: {
                                id: 'med-01',
                                name: 'Paracetamol',
                                unit: 'vien',
                            },
                        },
                    ],
                },
            ]);

            (mapBenefitLevelToCoverage as jest.Mock).mockReturnValue(95);

            const result = await invoiceService.getInvoiceById('inv-010');

            expect(result.patient.fullName).toBe('Dang Huy');
            expect(result.healthInsurance.coverage).toBe(95);
            expect(result.visitServices).toHaveLength(1);
            expect(result.prescriptions).toHaveLength(1);
            expect(result.payment).toMatchObject({
                id: 'pay-010',
                status: 'completed',
            });
            expect(result.computedTotal.totalAmount).toBe(118000);
        });

        it('nên trả mảng rỗng khi hóa đơn không có dịch vụ/thuốc', async () => {
            // TC_AMTTHD_INV_SRV_005
            (invoiceDao.findById as jest.Mock).mockResolvedValue({
                id: 'inv-empty',
                patientId: 'user-empty',
                status: 'pending',
                createdAt: new Date('2026-04-12T08:00:00.000Z'),
                updatedAt: new Date('2026-04-12T08:00:00.000Z'),
                patient: {
                    patientId: 'PAT011',
                    userId: 'user-empty',
                    user: {
                        email: 'empty@example.com',
                        phone: '0900000011',
                        birthday: null,
                        name: {
                            firstName: 'Khong',
                            lastName: 'DichVu',
                        },
                    },
                },
                payment: null,
                healthInsurance: null,
                issuedBy: null,
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 0,
                discountAmount: 0,
                insuranceCoveragePercent: 0,
                insuranceAmount: 0,
                totalAmount: 0,
                breakdown: {
                    servicesTotal: 0,
                    medicinesTotal: 0,
                    serviceCount: 0,
                    medicineCount: 0,
                },
            });

            (prisma.invoiceItem.findMany as jest.Mock).mockResolvedValue([]);

            const result = await invoiceService.getInvoiceById('inv-empty');

            expect(result.visitServices).toEqual([]);
            expect(result.prescriptions).toEqual([]);
        });
    });

    describe('createInvoice', () => {
        it('nên báo lỗi NOT_FOUND khi bệnh nhân không tồn tại', async () => {
            // TC_AMTTHD_INV_SRV_006
            (patientDao.getPatientById as jest.Mock).mockResolvedValue(null);

            await expect(
                invoiceService.createInvoice({
                    patientId: 'user-khong-ton-tai',
                    discountAmount: 0,
                })
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Patient not found',
            });
        });

        it('nên tạo hóa đơn thành công với cả dịch vụ và đơn thuốc', async () => {
            // TC_AMTTHD_INV_SRV_007
            const now = new Date('2026-04-12T08:00:00.000Z');

            (patientDao.getPatientById as jest.Mock).mockResolvedValue({
                userId: 'user-20',
            });

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback({
                    invoice: {
                        create: jest.fn().mockResolvedValue({
                            id: 'inv-new-01',
                        }),
                    },
                });
            });

            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'vs-20',
                    quantity: 12,
                    price: 200000,
                    medicalService: {
                        name: 'Khám cao huyết áp',
                        description: 'Dịch vụ khám',
                    },
                },
            ]);

            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'pre-20',
                    medicineUsages: [
                        { price: 12000, quantity: 1 },
                        { price: 8000, quantity: 2 },
                    ],
                },
            ]);

            (prisma.invoiceItem.createMany as jest.Mock).mockResolvedValue({
                count: 2,
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 2428000,
                discountAmount: 12000,
                discountReason: 'Discount',
                insuranceCoveragePercent: 0,
                insuranceAmount: 0,
                totalAmount: 2416000,
            });

            (prisma.invoice.update as jest.Mock).mockResolvedValue({
                id: 'inv-new-01',
                patientId: 'user-20',
                healthInsuranceId: 'hi-20',
                status: 'pending',
                discountAmount: 12000,
                discountReason: 'Discount',
                issuedByUserId: 'admin-20',
                notes: 'ghi chú tạo hóa đơn',
                createdAt: now,
                updatedAt: now,
            });

            const result = await invoiceService.createInvoice({
                patientId: 'user-20',
                serviceUsageIds: ['vs-20'],
                prescriptionIds: ['pre-20'],
                discountAmount: 12000,
                discountReason: 'Discount',
                healthInsuranceId: 'hi-20',
                issuedBy: 'admin-20',
                notes: 'ghi chú tạo hóa đơn',
            } as any);

            expect(prisma.invoiceItem.createMany).toHaveBeenCalledTimes(2);
            expect(result).toMatchObject({
                id: 'inv-new-01',
                patientId: 'user-20',
                subtotal: 2428000,
                discountAmount: 12000,
                totalAmount: 2416000,
                healthInsuranceId: 'hi-20',
                discountReason: 'Discount',
                issuedBy: 'admin-20',
            });
        });

        it('nên vẫn tạo hóa đơn khi không có dịch vụ và đơn thuốc được chọn', async () => {
            // TC_AMTTHD_INV_SRV_008
            const now = new Date('2026-04-12T08:00:00.000Z');

            (patientDao.getPatientById as jest.Mock).mockResolvedValue({
                userId: 'user-30',
            });

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback({
                    invoice: {
                        create: jest.fn().mockResolvedValue({
                            id: 'inv-new-02',
                        }),
                    },
                });
            });

            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([]);
            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([]);

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 0,
                discountAmount: 0,
                insuranceCoveragePercent: 0,
                insuranceAmount: 0,
                totalAmount: 0,
            });

            (prisma.invoice.update as jest.Mock).mockResolvedValue({
                id: 'inv-new-02',
                patientId: 'user-30',
                status: 'pending',
                discountAmount: 0,
                discountReason: null,
                issuedByUserId: null,
                notes: null,
                healthInsuranceId: null,
                createdAt: now,
                updatedAt: now,
            });

            const result = await invoiceService.createInvoice({
                patientId: 'user-30',
                discountAmount: 0,
                serviceUsageIds: [],
                prescriptionIds: [],
            });

            expect(prisma.invoiceItem.createMany).not.toHaveBeenCalled();
            expect(result.id).toBe('inv-new-02');
            expect(result.totalAmount).toBe(0);
        });

        it('kỳ vọng nghiệp vụ: nên báo lỗi khi không chọn dịch vụ và thuốc (theo AMQLTT_58)', async () => {
            // TC_AMTTHD_INV_SRV_FAIL_001
            (patientDao.getPatientById as jest.Mock).mockResolvedValue({
                userId: 'user-fail-01',
            });

            (prisma.$transaction as jest.Mock).mockImplementation(async (callback: any) => {
                return callback({
                    invoice: {
                        create: jest.fn().mockResolvedValue({
                            id: 'inv-fail-01',
                        }),
                    },
                });
            });

            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([]);
            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([]);
            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 0,
                discountAmount: 0,
                insuranceCoveragePercent: 0,
                insuranceAmount: 0,
                totalAmount: 0,
            });
            (prisma.invoice.update as jest.Mock).mockResolvedValue({
                id: 'inv-fail-01',
                patientId: 'user-fail-01',
                status: 'pending',
                discountAmount: 0,
                discountReason: null,
                issuedByUserId: null,
                notes: null,
                healthInsuranceId: null,
                createdAt: new Date('2026-04-12T08:00:00.000Z'),
                updatedAt: new Date('2026-04-12T08:00:00.000Z'),
            });

            await expect(
                invoiceService.createInvoice({
                    patientId: 'user-fail-01',
                    serviceUsageIds: [],
                    prescriptionIds: [],
                    discountAmount: 0,
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Vui lòng chọn ít nhất một dịch vụ hoặc đơn thuốc',
            });
        });
    });

    describe('updateInvoice', () => {
        it('nên báo lỗi khi hóa đơn không tồn tại', async () => {
            // TC_AMTTHD_INV_SRV_009
            (invoiceDao.findById as jest.Mock).mockResolvedValue(null);

            await expect(
                invoiceService.updateInvoice('inv-khong-ton-tai', {
                    serviceUsageIds: [],
                    prescriptionIds: [],
                })
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Invoice not found',
            });
        });

        it('nên báo lỗi khi hóa đơn đã thanh toán hoặc đã hủy', async () => {
            // TC_AMTTHD_INV_SRV_010
            (invoiceDao.findById as jest.Mock).mockResolvedValue({
                id: 'inv-paid',
                status: 'paid',
            });

            await expect(
                invoiceService.updateInvoice('inv-paid', {
                    serviceUsageIds: ['vs-01'],
                    prescriptionIds: ['pre-01'],
                })
            ).rejects.toMatchObject({
                type: ErrorType.BAD_REQUEST,
                message: 'Cannot update paid or cancelled invoice',
            });
        });

        it('nên cập nhật hóa đơn thành công với dữ liệu mới', async () => {
            // TC_AMTTHD_INV_SRV_011
            const now = new Date('2026-04-12T08:00:00.000Z');

            (invoiceDao.findById as jest.Mock).mockResolvedValue({
                id: 'inv-update',
                status: 'pending',
            });

            (invoiceDao.deleteAllInvoiceItems as jest.Mock).mockResolvedValue({
                count: 2,
            });

            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'vs-11',
                    quantity: 1,
                    price: 500000,
                    medicalService: {
                        name: 'Chụp X-quang',
                        description: 'XQ',
                    },
                },
            ]);

            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([
                {
                    id: 'pre-11',
                    medicineUsages: [{ price: 12000, quantity: 1 }],
                },
            ]);

            (prisma.invoiceItem.createMany as jest.Mock).mockResolvedValue({
                count: 2,
            });

            (calculateInvoiceTotal as jest.Mock).mockResolvedValue({
                subtotal: 512000,
                discountAmount: 12000,
                discountReason: 'Discount update',
                insuranceCoveragePercent: 0,
                insuranceAmount: 0,
                totalAmount: 500000,
            });

            (invoiceDao.updateInvoice as jest.Mock).mockResolvedValue({
                id: 'inv-update',
                patientId: 'user-11',
                status: 'pending',
                discountAmount: 12000,
                discountReason: 'Discount update',
                issuedByUserId: 'admin-11',
                notes: 'cap nhat',
                healthInsuranceId: 'hi-11',
                createdAt: now,
                updatedAt: now,
            });

            const result = await invoiceService.updateInvoice('inv-update', {
                serviceUsageIds: ['vs-11'],
                prescriptionIds: ['pre-11'],
                discountAmount: 12000,
                discountReason: 'Discount update',
                healthInsuranceId: 'hi-11',
                issuedBy: 'admin-11',
                notes: 'cap nhat',
            } as any);

            expect(invoiceDao.deleteAllInvoiceItems).toHaveBeenCalledWith(
                'inv-update'
            );
            expect(prisma.invoiceItem.createMany).toHaveBeenCalledTimes(2);
            expect(invoiceDao.updateInvoice).toHaveBeenCalledTimes(1);
            expect(result).toMatchObject({
                id: 'inv-update',
                totalAmount: 500000,
                discountReason: 'Discount update',
            });
        });
    });

    describe('getUnpaidServices', () => {
        it('nên trả dữ liệu rỗng khi không tìm thấy bệnh nhân', async () => {
            // TC_AMTTHD_INV_SRV_012
            (prisma.patient.findFirst as jest.Mock).mockResolvedValue(null);

            const result = await invoiceService.getUnpaidServices('PAT404');

            expect(result).toEqual({
                patient: null,
                unpaidPrescriptions: [],
                unpaidVisitServices: [],
            });
            expect(prisma.prescription.findMany).not.toHaveBeenCalled();
            expect(prisma.visitService.findMany).not.toHaveBeenCalled();
        });

        it('nên trả đúng thông tin bệnh nhân và danh sách dịch vụ/thuốc chưa thanh toán', async () => {
            // TC_AMTTHD_INV_SRV_013
            (prisma.patient.findFirst as jest.Mock).mockResolvedValue({
                userId: 'user-77',
                patientId: 'PAT077',
                user: {
                    id: 'user-77',
                    email: 'pat77@example.com',
                    phone: '0907777777',
                    birthday: new Date('1999-09-09T00:00:00.000Z'),
                    name: {
                        firstName: 'Pham',
                        lastName: 'Bay',
                    },
                },
            });

            (prisma.prescription.findMany as jest.Mock).mockResolvedValue([
                { id: 'pre-77' },
            ]);
            (prisma.visitService.findMany as jest.Mock).mockResolvedValue([
                { id: 'vs-77' },
            ]);

            const result = await invoiceService.getUnpaidServices('PAT077');

            expect(prisma.prescription.findMany).toHaveBeenCalledWith({
                where: {
                    visit: {
                        patientUserId: 'user-77',
                    },
                    NOT: {
                        paid: true,
                    },
                },
                include: {
                    medicineUsages: {
                        include: {
                            medicine: true,
                        },
                    },
                },
            });

            expect(prisma.visitService.findMany).toHaveBeenCalledWith({
                where: {
                    visit: {
                        patientUserId: 'user-77',
                    },
                    NOT: {
                        paid: true,
                    },
                },
                include: {
                    medicalService: true,
                },
            });

            expect(result.patient).toMatchObject({
                id: 'user-77',
                patientId: 'PAT077',
                fullName: 'Pham Bay',
            });
            expect(result.unpaidPrescriptions).toHaveLength(1);
            expect(result.unpaidVisitServices).toHaveLength(1);
        });

        it('kỳ vọng nghiệp vụ: nên hỗ trợ tìm bệnh nhân theo tên (theo AMQLTT_17)', async () => {
            // TC_AMTTHD_INV_SRV_FAIL_002
            (prisma.patient.findFirst as jest.Mock).mockResolvedValue(null);

            await invoiceService.getUnpaidServices('Huy');

            expect(prisma.patient.findFirst).toHaveBeenCalledWith({
                where: {
                    OR: [
                        { userId: 'Huy' },
                        { patientId: 'Huy' },
                        {
                            user: {
                                name: {
                                    OR: [
                                        {
                                            firstName: {
                                                contains: 'Huy',
                                                mode: 'insensitive',
                                            },
                                        },
                                        {
                                            lastName: {
                                                contains: 'Huy',
                                                mode: 'insensitive',
                                            },
                                        },
                                    ],
                                },
                            },
                        },
                    ],
                },
                include: {
                    user: {
                        select: {
                            id: true,
                            name: {
                                select: {
                                    firstName: true,
                                    lastName: true,
                                },
                            },
                            email: true,
                            phone: true,
                            birthday: true,
                        },
                    },
                },
            });
        });
    });
});
