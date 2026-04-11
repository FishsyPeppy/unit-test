import { OTPService } from '@src/services/otp.service';
import { mock, MockProxy } from 'jest-mock-extended';

// Mock the prisma module to prevent it from trying to connect to a real DB
jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

describe('OTPService', () => {
    let generatorMock: any;
    let hasherMock: any;
    let senderMock: any;
    let storageMock: any;
    let service: OTPService;

    const config = {
        otpLength: 6,
        expiresInSeconds: 300,
        resendCooldownSeconds: 60,
    };

    beforeEach(() => {
        generatorMock = { generate: jest.fn() };
        hasherMock = { hash: jest.fn(), verify: jest.fn() };
        senderMock = { send: jest.fn() };
        storageMock = { 
            save: jest.fn(), 
            get: jest.fn(), 
            verify: jest.fn(), 
            delete: jest.fn(), 
            canResend: jest.fn() 
        };

        service = new OTPService(
            generatorMock,
            hasherMock,
            senderMock,
            storageMock,
            config
        );
    });

    describe('createAndSend', () => {
        it('should return failure if resend cooldown is active', async () => {
            storageMock.canResend.mockResolvedValue(false);

            const result = await service.createAndSend('test@example.com', 'REGISTER', 'user-1', 'Title');

            expect(result.success).toBe(false);
            expect(result.message).toContain('trước khi yêu cầu OTP mới');
            expect(storageMock.canResend).toHaveBeenCalledWith('test@example.com', 'REGISTER', config.resendCooldownSeconds);
        });

        it('should generate, save and send OTP correctly', async () => {
            storageMock.canResend.mockResolvedValue(true);
            generatorMock.generate.mockReturnValue('123456');
            hasherMock.hash.mockResolvedValue('hashed-otp');
            storageMock.save.mockResolvedValue(undefined);
            senderMock.send.mockResolvedValue(true);

            const result = await service.createAndSend('test@example.com', 'REGISTER', 'user-1', 'Title');

            expect(result.success).toBe(true);
            expect(result.message).toBe('Đã gửi OTP thành công');
            expect(generatorMock.generate).toHaveBeenCalledWith(6);
            expect(hasherMock.hash).toHaveBeenCalledWith('123456');
            expect(storageMock.save).toHaveBeenCalledWith('user-1', 'test@example.com', 'hashed-otp', 'REGISTER', config.expiresInSeconds);
            expect(senderMock.send).toHaveBeenCalledWith('test@example.com', '123456', config.expiresInSeconds, 'Title');
        });

        it('should return failure if any step fails', async () => {
            storageMock.canResend.mockResolvedValue(true);
            generatorMock.generate.mockImplementation(() => { throw new Error('Failed'); });

            const result = await service.createAndSend('test@example.com', 'REGISTER', 'user-1', 'Title');

            expect(result.success).toBe(false);
            expect(result.message).toBe('Gửi OTP thất bại. Vui lòng thử lại sau');
        });
    });

    describe('verify', () => {
        it('should return success if storage verify returns true', async () => {
            storageMock.verify.mockResolvedValue(true);

            const result = await service.verify('test@example.com', '123456', 'REGISTER');

            expect(result.success).toBe(true);
            expect(result.message).toBe('OTP xác thực thành công');
        });

        it('should return failure if storage verify returns false', async () => {
            storageMock.verify.mockResolvedValue(false);

            const result = await service.verify('test@example.com', '123456', 'REGISTER');

            expect(result.success).toBe(false);
            expect(result.message).toBe('Mã OTP không chính xác hoặc đã hết hạn');
        });
    });
});
