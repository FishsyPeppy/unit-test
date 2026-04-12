import type { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType } from '@src/core/Error';
import { mockDeep, mockReset } from 'jest-mock-extended';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/schedule.dao');

jest.mock('@src/helpers/queryBuilder', () => ({
    __esModule: true,
    createQueryBuilder: jest.fn(),
}));

const prisma = require('@src/config/prisma').default;
const scheduleDao = require('@src/daos/schedule.dao');
const scheduleService = require('@src/services/schedule.service').default;

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

const { getListSchedulesAdmin, getScheduleById, setScheduleStatus } =
    scheduleDao as {
        getListSchedulesAdmin: jest.Mock;
        getScheduleById: jest.Mock;
        setScheduleStatus: jest.Mock;
    };

describe('Kiểm thử service - Admin quản lý lịch làm việc', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('getSchedulesAdmin', () => {
        it('nên trả về danh sách lịch làm khi DAO trả dữ liệu hợp lệ', async () => {
            // TC_AMQLL_SV_001
            const query = {
                doctorId: 'doctor-01',
                page: '1',
                limit: '10',
                date: '2026-04-02',
            };
            const mockResult = {
                data: [{ id: 'schedule-01' }],
                metadata: {
                    page: 1,
                    limit: 10,
                    totalItems: 1,
                    totalPages: 1,
                    hasPrev: false,
                    hasNext: false,
                },
            };

            getListSchedulesAdmin.mockResolvedValue(mockResult);

            const result = await scheduleService.getSchedulesAdmin(query);

            expect(getListSchedulesAdmin).toHaveBeenCalledWith(query);
            expect(result).toEqual(mockResult);
        });

        it('nên ném NOT_FOUND khi DAO trả null', async () => {
            // TC_AMQLL_SV_002
            getListSchedulesAdmin.mockResolvedValue(null);

            await expect(scheduleService.getSchedulesAdmin({})).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Lịch làm việc không tồn tại',
            });
        });

        it('nên ném NOT_FOUND khi DAO trả object có data = null', async () => {
            // TC_AMQLL_SV_003
            getListSchedulesAdmin.mockResolvedValue({ data: null, metadata: {} });

            await expect(scheduleService.getSchedulesAdmin({})).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Lịch làm việc không tồn tại',
            });
        });

        it('nên giữ nguyên CustomError khi DAO ném lỗi nghiệp vụ', async () => {
            // TC_AMQLL_SV_004
            const knownError = new CustomError(
                ErrorType.BAD_REQUEST,
                'Lỗi nghiệp vụ đã biết'
            );
            getListSchedulesAdmin.mockRejectedValue(knownError);

            await expect(scheduleService.getSchedulesAdmin({})).rejects.toBe(
                knownError
            );
        });

        it('nên bọc lỗi lạ thành INTERNAL_ERROR', async () => {
            // TC_AMQLL_SV_005
            getListSchedulesAdmin.mockRejectedValue(new Error('DB bị ngắt kết nối'));

            await expect(scheduleService.getSchedulesAdmin({})).rejects.toMatchObject({
                type: ErrorType.INTERNAL_ERROR,
                message: 'Lấy danh sách lịch làm việc thất bại',
            });
        });
    });

    describe('approveScheduleAdmin', () => {
        it('nên duyệt lịch thành công với trạng thái confirmed', async () => {
            // TC_AMQLL_SV_006
            getScheduleById.mockResolvedValue({ id: 'schedule-01' });
            setScheduleStatus.mockResolvedValue({
                id: 'schedule-01',
                status: 'confirmed',
            });

            const result = await scheduleService.approveScheduleAdmin(
                'schedule-01',
                'confirmed'
            );

            expect(getScheduleById).toHaveBeenCalledWith('schedule-01');
            expect(setScheduleStatus).toHaveBeenCalledWith(
                'schedule-01',
                'confirmed'
            );
            expect(result).toEqual({ id: 'schedule-01', status: 'confirmed' });
        });

        it('nên không duyệt lịch thành công với trạng thái cancelled', async () => {
            // TC_AMQLL_SV_007
            getScheduleById.mockResolvedValue({ id: 'schedule-02' });
            setScheduleStatus.mockResolvedValue({
                id: 'schedule-02',
                status: 'cancelled',
            });

            const result = await scheduleService.approveScheduleAdmin(
                'schedule-02',
                'cancelled'
            );

            expect(getScheduleById).toHaveBeenCalledWith('schedule-02');
            expect(setScheduleStatus).toHaveBeenCalledWith(
                'schedule-02',
                'cancelled'
            );
            expect(result).toEqual({ id: 'schedule-02', status: 'cancelled' });
        });

        it('nên ném NOT_FOUND khi không tìm thấy lịch cần duyệt', async () => {
            // TC_AMQLL_SV_008
            getScheduleById.mockResolvedValue(null);

            await expect(
                scheduleService.approveScheduleAdmin('schedule-404', 'confirmed')
            ).rejects.toMatchObject({
                type: ErrorType.NOT_FOUND,
                message: 'Lịch làm việc không tồn tại',
            });
            expect(setScheduleStatus).not.toHaveBeenCalled();
        });

        it('nên giữ nguyên CustomError khi lớp DAO ném lỗi nghiệp vụ', async () => {
            // TC_AMQLL_SV_009
            const knownError = new CustomError(
                ErrorType.BAD_REQUEST,
                'Không thể cập nhật trạng thái lịch'
            );

            getScheduleById.mockResolvedValue({ id: 'schedule-03' });
            setScheduleStatus.mockRejectedValue(knownError);

            await expect(
                scheduleService.approveScheduleAdmin('schedule-03', 'confirmed')
            ).rejects.toBe(knownError);
        });

        it('nên bọc lỗi lạ thành INTERNAL_ERROR khi duyệt lịch thất bại', async () => {
            // TC_AMQLL_SV_010
            getScheduleById.mockResolvedValue({ id: 'schedule-04' });
            setScheduleStatus.mockRejectedValue(new Error('Lỗi SQL không xác định'));

            await expect(
                scheduleService.approveScheduleAdmin('schedule-04', 'confirmed')
            ).rejects.toMatchObject({
                type: ErrorType.INTERNAL_ERROR,
                message: 'Duyệt lịch thất bại',
            });
        });
    });
});
