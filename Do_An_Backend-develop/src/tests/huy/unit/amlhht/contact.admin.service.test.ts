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
const { getContactById, getContacts, updateContact } = require('@src/daos/contact.dao');
const notificationService = require('@src/services/notification.service').default;
const contactService = require('@src/services/contact.service').default;

const prismaMock = prisma as unknown as ReturnType<
    typeof mockDeep<PrismaClient>
>;

describe('Kiểm thử Service - Admin liên hệ hỗ trợ', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('getAllContacts (admin xem danh sách liên hệ hỗ trợ)', () => {
        it('nên trả về đúng danh sách theo pagination + lọc isRead + search', async () => {
            // TC_AMLHHT_SV_001
            const fakeResult = {
                data: [
                    {
                        id: 'contact-001',
                        fullname: 'Nguyễn Văn A',
                        isRead: false,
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
                    search: 'nguyen',
                },
                isRead: false,
            });

            expect(getContacts).toHaveBeenCalledWith({
                pagination: {
                    page: '1',
                    limit: '10',
                    search: 'nguyen',
                },
                isRead: false,
            });
            expect(result).toEqual(fakeResult);
        });

        it('nên hoạt động khi chỉ truyền pagination mặc định', async () => {
            // TC_AMLHHT_SV_002
            const fakeResult = {
                data: [],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 0,
                    totalPages: 0,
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
            });

            expect(result).toEqual(fakeResult);
        });

        it('nên throw lỗi gốc từ DAO khi truy vấn danh sách thất bại', async () => {
            // TC_AMLHHT_SV_003
            (getContacts as jest.Mock).mockRejectedValue(new Error('query-failed'));

            await expect(
                contactService.getAllContacts({
                    pagination: {
                        page: '1',
                        limit: '10',
                    },
                    isRead: true,
                })
            ).rejects.toThrow('query-failed');
        });
    });

    describe('getContactDetails (admin xem chi tiết liên hệ)', () => {
        it('nên trả về chi tiết liên hệ khi tìm thấy contact', async () => {
            // TC_AMLHHT_SV_004
            const fakeContact = {
                id: 'contact-010',
                fullname: 'Nguyễn Văn B',
                email: 'b@example.com',
                content: 'Nội dung liên hệ',
            };
            (getContactById as jest.Mock).mockResolvedValue(fakeContact);

            const result = await contactService.getContactDetails('contact-010');

            expect(getContactById).toHaveBeenCalledWith('contact-010');
            expect(result).toEqual(fakeContact);
        });

        it('nên báo lỗi NOT_FOUND khi contact không tồn tại', async () => {
            // TC_AMLHHT_SV_005
            (getContactById as jest.Mock).mockResolvedValue(null);

            await expect(
                contactService.getContactDetails('contact-not-found')
            ).rejects.toEqual(
                expect.objectContaining<Partial<CustomError>>({
                    type: ErrorType.NOT_FOUND,
                    message: 'Contact message not found.',
                })
            );
        });
    });

    describe('replyToContact (admin phản hồi liên hệ)', () => {
        it('nên phản hồi thành công, tự động đánh dấu đã đọc và gửi notification cho user', async () => {
            // TC_AMLHHT_SV_006
            const replyMessage =
                'Cảm ơn bạn đã liên hệ. Chúng tôi đã tiếp nhận và sẽ xử lý trong thời gian sớm nhất.';

            (getContactById as jest.Mock).mockResolvedValue({
                id: 'contact-020',
                userId: 'patient-001',
            });
            (updateContact as jest.Mock).mockResolvedValue({
                id: 'contact-020',
                reply: replyMessage,
                isRead: true,
            });

            const result = await contactService.replyToContact(
                'admin-001',
                'contact-020',
                replyMessage
            );

            expect(getContactById).toHaveBeenCalledWith('contact-020');
            expect(updateContact).toHaveBeenCalledWith(
                'contact-020',
                expect.objectContaining({
                    reply: replyMessage,
                    isRead: true,
                    userIdReply: 'admin-001',
                })
            );

            const updateData = (updateContact as jest.Mock).mock.calls[0][1];
            expect(updateData.replyAt).toBeInstanceOf(Date);

            expect(notificationService.createAndEmit).toHaveBeenCalledWith(
                {
                    userId: 'patient-001',
                    title: 'Phản hồi từ hỗ trợ',
                    content: `Tin nhắn của bạn đã được phản hồi: "${replyMessage.substring(0, 50)}..."`,
                    type: 'contact_reply',
                },
                'contact:reply'
            );

            expect(result).toEqual({
                id: 'contact-020',
                reply: replyMessage,
                isRead: true,
            });
        });

        it('nên phản hồi thành công nhưng không gửi notification nếu contact không gắn user', async () => {
            // TC_AMLHHT_SV_007
            (getContactById as jest.Mock).mockResolvedValue({
                id: 'contact-021',
                userId: null,
            });
            (updateContact as jest.Mock).mockResolvedValue({
                id: 'contact-021',
                reply: 'Đã phản hồi',
                isRead: true,
            });

            const result = await contactService.replyToContact(
                'admin-002',
                'contact-021',
                'Đã phản hồi'
            );

            expect(updateContact).toHaveBeenCalledWith(
                'contact-021',
                expect.objectContaining({
                    reply: 'Đã phản hồi',
                    isRead: true,
                    userIdReply: 'admin-002',
                })
            );
            expect(notificationService.createAndEmit).not.toHaveBeenCalled();
            expect(result.id).toBe('contact-021');
        });

        it('nên báo lỗi NOT_FOUND khi contact cần phản hồi không tồn tại', async () => {
            // TC_AMLHHT_SV_008
            (getContactById as jest.Mock).mockResolvedValue(null);

            await expect(
                contactService.replyToContact(
                    'admin-003',
                    'contact-not-found',
                    'Nội dung phản hồi'
                )
            ).rejects.toEqual(
                expect.objectContaining<Partial<CustomError>>({
                    type: ErrorType.NOT_FOUND,
                    message: 'Contact not found.',
                })
            );

            expect(updateContact).not.toHaveBeenCalled();
            expect(notificationService.createAndEmit).not.toHaveBeenCalled();
        });

        it('nên throw lỗi từ DAO khi cập nhật phản hồi thất bại', async () => {
            // TC_AMLHHT_SV_009
            (getContactById as jest.Mock).mockResolvedValue({
                id: 'contact-022',
                userId: 'patient-009',
            });
            (updateContact as jest.Mock).mockRejectedValue(
                new Error('update-failed')
            );

            await expect(
                contactService.replyToContact(
                    'admin-004',
                    'contact-022',
                    'Nội dung phản hồi lỗi'
                )
            ).rejects.toThrow('update-failed');

            expect(notificationService.createAndEmit).not.toHaveBeenCalled();
        });
    });
});
