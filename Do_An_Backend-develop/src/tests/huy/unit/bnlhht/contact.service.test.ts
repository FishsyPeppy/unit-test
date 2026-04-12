import type { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/contact.dao', () => ({
    __esModule: true,
    createContact: jest.fn(),
    getContactById: jest.fn(),
    getContacts: jest.fn(),
    deleteContact: jest.fn(),
    countContacts: jest.fn(),
    updateContact: jest.fn(),
}));

jest.mock('@src/services/notification.service', () => ({
    __esModule: true,
    default: {
        createAndEmit: jest.fn(),
    },
}));

const prisma = require('@src/config/prisma').default;
const {
    createContact,
    getContacts,
} = require('@src/daos/contact.dao');
const notificationService = require('@src/services/notification.service').default;
const contactService = require('@src/services/contact.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử Service - Liên hệ hỗ trợ và xem phản hồi của bệnh nhân', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('submitContact (bệnh nhân gửi liên hệ hỗ trợ)', () => {
        it('nên gửi liên hệ thành công, tạo notification cho tất cả admin và ẩn id/isRead khi trả về', async () => {
            // TC_BNLHHT_SV_001
            (createContact as jest.Mock).mockResolvedValue({
                id: 'contact-001',
                fullname: 'Nguyễn Văn A',
                email: 'a@example.com',
                phone: '0987654321',
                subject: 'Xin tư vấn',
                content: 'Tôi muốn được hỗ trợ đặt lịch',
                isRead: false,
                createdAt: new Date('2026-01-01T00:00:00.000Z'),
                updatedAt: new Date('2026-01-01T00:00:00.000Z'),
                userId: 'patient-001',
            });

            (prismaMock.user.findMany as unknown as jest.Mock).mockResolvedValue([
                { id: 'admin-001' },
                { id: 'admin-002' },
            ]);

            (notificationService.createAndEmit as jest.Mock).mockResolvedValue({
                id: 'noti-001',
            });

            const payload = {
                fullname: 'Nguyễn Văn A',
                email: 'a@example.com',
                phone: '0987654321',
                subject: 'Xin tư vấn',
                content: 'Tôi muốn được hỗ trợ đặt lịch',
            };

            const result = await contactService.submitContact(payload, 'patient-001');

            expect(createContact).toHaveBeenCalledWith({
                ...payload,
                userId: 'patient-001',
            });
            expect(prismaMock.user.findMany).toHaveBeenCalledWith({
                where: {
                    role: {
                        name: 'admin',
                    },
                },
                select: {
                    id: true,
                },
            });
            expect(notificationService.createAndEmit).toHaveBeenCalledTimes(2);
            expect(notificationService.createAndEmit).toHaveBeenNthCalledWith(
                1,
                {
                    userId: 'admin-001',
                    title: 'Liên hệ mới',
                    content: 'Nguyễn Văn A đã gửi tin nhắn: "Xin tư vấn..."',
                    type: 'contact',
                },
                'contact:new'
            );

            // Service đang loại bỏ id và isRead trước khi trả dữ liệu về controller.
            expect(result.id).toBeUndefined();
            expect(result.isRead).toBeUndefined();
            expect(result.fullname).toBe('Nguyễn Văn A');
            expect(result.userId).toBe('patient-001');
        });

        it('nên gửi liên hệ thành công cho khách và không tạo notification khi chưa có admin', async () => {
            // TC_BNLHHT_SV_002
            (createContact as jest.Mock).mockResolvedValue({
                id: 'contact-guest-001',
                fullname: 'Khách',
                email: 'guest@example.com',
                phone: '0911222333',
                subject: null,
                content: 'Tôi cần hỗ trợ',
                isRead: false,
                createdAt: new Date('2026-02-01T00:00:00.000Z'),
                updatedAt: new Date('2026-02-01T00:00:00.000Z'),
                userId: null,
            });

            (prismaMock.user.findMany as unknown as jest.Mock).mockResolvedValue([]);

            const result = await contactService.submitContact({
                fullname: 'Khách',
                email: 'guest@example.com',
                phone: '0911222333',
                subject: undefined,
                content: 'Tôi cần hỗ trợ',
            });

            expect(createContact).toHaveBeenCalledWith({
                fullname: 'Khách',
                email: 'guest@example.com',
                phone: '0911222333',
                subject: undefined,
                content: 'Tôi cần hỗ trợ',
            });
            expect(notificationService.createAndEmit).not.toHaveBeenCalled();
            expect(result.userId).toBeNull();
        });

        it('nên ném CustomError INTERNAL_ERROR khi có lỗi hệ thống trong quá trình gửi liên hệ', async () => {
            // TC_BNLHHT_SV_003
            (createContact as jest.Mock).mockRejectedValue(new Error('db-error'));

            await expect(
                contactService.submitContact({
                    fullname: 'Nguyễn Văn C',
                    email: 'c@example.com',
                    phone: '0988888888',
                    subject: 'Hỏi thông tin',
                    content: 'Nội dung',
                })
            ).rejects.toEqual(
                expect.objectContaining<Partial<CustomError>>({
                    type: ErrorType.INTERNAL_ERROR,
                    message: 'Unable to send the contact message. Please try again later.',
                })
            );
        });
    });

    describe('getAllContacts (bệnh nhân xem phản hồi của mình)', () => {
        it('nên lấy đúng danh sách phản hồi theo userId + phân trang', async () => {
            // TC_BNLHHT_SV_004
            const fakeResult = {
                data: [
                    {
                        id: 'contact-100',
                        userId: 'patient-100',
                        content: 'Phản ánh dịch vụ',
                        reply: 'Bệnh viện đã tiếp nhận và xử lý',
                    },
                ],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 1,
                    totalPages: 1,
                    hasPrev: false,
                    hasNext: false,
                },
            };

            (getContacts as jest.Mock).mockResolvedValue(fakeResult);

            const result = await contactService.getAllContacts({
                pagination: {
                    page: '1',
                    limit: '10',
                },
                userId: 'patient-100',
                isRead: true,
            });

            expect(getContacts).toHaveBeenCalledWith({
                pagination: {
                    page: '1',
                    limit: '10',
                },
                userId: 'patient-100',
                isRead: true,
            });
            expect(result).toEqual(fakeResult);
        });

        it('nên throw lỗi gốc từ DAO khi truy vấn danh sách phản hồi thất bại', async () => {
            // TC_BNLHHT_SV_005
            (getContacts as jest.Mock).mockRejectedValue(new Error('query-failed'));

            await expect(
                contactService.getAllContacts({
                    pagination: {
                        page: '1',
                        limit: '10',
                    },
                    userId: 'patient-101',
                })
            ).rejects.toThrow('query-failed');
        });
    });
});
