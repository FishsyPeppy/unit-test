import type { PrismaClient } from '@prisma/client';
import { mockDeep, mockReset } from 'jest-mock-extended';
import prisma from '@src/config/prisma';
import {
    getListSchedulesAdmin,
    getScheduleById,
    setScheduleStatus,
} from '@src/daos/schedule.dao';

jest.mock('@src/config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('Kiểm thử DAO - Admin quản lý lịch làm việc', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();

        (prismaMock.$transaction as unknown as jest.Mock).mockImplementation(
            async (callback: any) => callback(prismaMock)
        );
    });

    describe('getListSchedulesAdmin', () => {
        it('nên lấy danh sách lịch theo doctorId và phân trang chính xác', async () => {
            // TC_AMQLL_DAO_001
            const fakeItems = [{ id: 's-1' }, { id: 's-2' }];
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(11);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue(
                fakeItems
            );

            const result = await getListSchedulesAdmin({
                doctorId: 'doctor-01',
                page: '2',
                limit: '5',
                date: '2026-04-02',
            });

            expect(result.data).toEqual(fakeItems);
            expect(result.metadata).toEqual({
                page: 2,
                limit: 5,
                totalItems: 11,
                totalPages: 3,
                hasPrev: true,
                hasNext: true,
            });

            const countArg = (prismaMock.schedule.count as unknown as jest.Mock).mock
                .calls[0][0];
            const findArg = (prismaMock.schedule.findMany as unknown as jest.Mock).mock
                .calls[0][0];

            expect(countArg.where.staffId).toBe('doctor-01');
            expect(countArg.where.date.gte).toBeInstanceOf(Date);
            expect(countArg.where.date.lt).toBeInstanceOf(Date);
            expect(findArg.skip).toBe(5);
            expect(findArg.take).toBe(5);
            expect(findArg.orderBy).toEqual([{ date: 'asc' }, { startTime: 'asc' }]);
            expect(findArg.include).toEqual({ room: true, department: true, staff: true });
        });

        it('nên không áp dụng skip/take khi không truyền limit', async () => {
            // TC_AMQLL_DAO_002
            const fakeItems = [{ id: 's-10' }, { id: 's-11' }];
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(2);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue(
                fakeItems
            );

            const result = await getListSchedulesAdmin({
                date: '2099-04-15',
            });

            expect(result.metadata).toEqual({
                page: 1,
                limit: 2,
                totalItems: 2,
                totalPages: 1,
                hasPrev: false,
                hasNext: false,
            });

            const findArg = (prismaMock.schedule.findMany as unknown as jest.Mock).mock
                .calls[0][0];
            expect(findArg.skip).toBeUndefined();
            expect(findArg.take).toBeUndefined();

            const countArg = (prismaMock.schedule.count as unknown as jest.Mock).mock
                .calls[0][0];
            expect(countArg.where.staffId).toBeUndefined();
            expect(countArg.where.date.gte.getUTCFullYear()).toBe(2099);
        });

        it('nên fallback limit về 10 khi limit không hợp lệ', async () => {
            // TC_AMQLL_DAO_003
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(35);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue([]);

            const result = await getListSchedulesAdmin({
                date: '2099-05-20',
                page: '3',
                limit: 'abc',
            });

            expect(result.metadata).toEqual({
                page: 3,
                limit: 10,
                totalItems: 35,
                totalPages: 4,
                hasPrev: true,
                hasNext: true,
            });

            const findArg = (prismaMock.schedule.findMany as unknown as jest.Mock).mock
                .calls[0][0];
            expect(findArg.skip).toBe(20);
            expect(findArg.take).toBe(10);
        });

        it('nên parse đúng ngày định dạng dd-MM-yyyy', async () => {
            // TC_AMQLL_DAO_004
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(0);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue([]);

            await getListSchedulesAdmin({ date: '15-06-2099' });

            const countArg = (prismaMock.schedule.count as unknown as jest.Mock).mock
                .calls[0][0];
            expect(countArg.where.date.gte).toBeInstanceOf(Date);
            expect(countArg.where.date.gte.getUTCFullYear()).toBe(2099);
        });

        it('nên parse đúng ngày định dạng ISO datetime', async () => {
            // TC_AMQLL_DAO_005
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(0);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue([]);

            await getListSchedulesAdmin({ date: '2099-07-20T10:30:00.000Z' });

            const countArg = (prismaMock.schedule.count as unknown as jest.Mock).mock
                .calls[0][0];
            expect(countArg.where.date.gte).toBeInstanceOf(Date);
            expect(countArg.where.date.lt).toBeInstanceOf(Date);
        });

        it('nên fallback về tháng hiện tại khi date không hợp lệ', async () => {
            // TC_AMQLL_DAO_006
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(0);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue([]);

            const now = new Date();
            await getListSchedulesAdmin({ date: 'ngay-khong-hop-le' });

            const countArg = (prismaMock.schedule.count as unknown as jest.Mock).mock
                .calls[0][0];
            expect(countArg.where.date.gte).toBeInstanceOf(Date);
            expect(countArg.where.date.gte.getUTCFullYear()).toBe(now.getUTCFullYear());
        });

        it('nên trả metadata totalPages = 0 khi không có dữ liệu và không phân trang', async () => {
            // TC_AMQLL_DAO_007
            (prismaMock.schedule.count as unknown as jest.Mock).mockResolvedValue(0);
            (prismaMock.schedule.findMany as unknown as jest.Mock).mockResolvedValue([]);

            const result = await getListSchedulesAdmin({ date: '2099-01-02' });

            expect(result).toEqual({
                data: [],
                metadata: {
                    page: 1,
                    limit: 0,
                    totalItems: 0,
                    totalPages: 0,
                    hasPrev: false,
                    hasNext: false,
                },
            });
        });
    });

    describe('getScheduleById', () => {
        it('nên lấy lịch theo id và include đầy đủ quan hệ', async () => {
            // TC_AMQLL_DAO_008
            const fakeSchedule = {
                id: 'schedule-100',
                room: { id: 'room-1' },
                department: { id: 1 },
                staff: { id: 'staff-1' },
            };
            (prismaMock.schedule.findUnique as unknown as jest.Mock).mockResolvedValue(
                fakeSchedule
            );

            const result = await getScheduleById('schedule-100');

            expect(prismaMock.schedule.findUnique).toHaveBeenCalledWith({
                where: { id: 'schedule-100' },
                include: {
                    room: true,
                    department: true,
                    staff: true,
                },
            });
            expect(result).toEqual(fakeSchedule);
        });
    });

    describe('setScheduleStatus', () => {
        it('nên cập nhật trạng thái lịch đúng theo yêu cầu admin', async () => {
            // TC_AMQLL_DAO_009
            const updatedSchedule = { id: 'schedule-200', status: 'cancelled' };
            (prismaMock.schedule.update as unknown as jest.Mock).mockResolvedValue(
                updatedSchedule
            );

            const result = await setScheduleStatus('schedule-200', 'cancelled');

            expect(prismaMock.schedule.update).toHaveBeenCalledWith({
                where: { id: 'schedule-200' },
                data: { status: 'cancelled' },
            });
            expect(result).toEqual(updatedSchedule);
        });
    });
});
