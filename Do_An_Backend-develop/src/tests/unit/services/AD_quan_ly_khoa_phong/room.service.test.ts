import roomService from '@src/services/room.service';
import * as roomDao from '@src/daos/room.dao';
import prisma from '@config/prisma';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType } from '@src/core/Error';
import { createQueryBuilder } from '@src/helpers/queryBuilder';

/**
 * UNIT TEST STRATEGY: MOCKING (Kiểm thử đơn vị cho Quản lý Tòa nhà & Phòng)
 */

jest.mock('@config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/room.dao');
jest.mock('@src/helpers/queryBuilder');

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('RoomService Unit Tests (Quản lý Tòa nhà & Phòng)', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    describe('listBuildings', () => {
        /**
         * Test Case ID: TC-ROOM-01
         * Objective: Kiểm tra lấy danh sách tòa nhà thành công.
         */
        it('TC-ROOM-01: nên trả về danh sách tòa nhà khi có dữ liệu', async () => {
            const mockBuildings = { data: [{ id: 'b1', name: 'Tòa A' }], metadata: {} };
            (roomDao.getBuildings as jest.Mock).mockResolvedValue(mockBuildings);

            const result = await roomService.listBuildings({});

            expect(result.data).toHaveLength(1);
            expect(result.data[0].name).toBe('Tòa A');
        });

        /**
         * Test Case ID: TC-ROOM-02
         * Objective: Kiểm tra lỗi khi không tìm thấy tòa nhà nào.
         */
        it('TC-ROOM-02: nên ném lỗi NOT_FOUND nếu DAO trả về null', async () => {
            (roomDao.getBuildings as jest.Mock).mockResolvedValue(null);

            await expect(roomService.listBuildings({}))
                .rejects.toThrow(CustomError);
        });
    });

    describe('createRoom', () => {
        const createData = {
            buildingId: 'b1',
            numberRoom: 302,
            floor: 3,
            name: 'Phòng khám 11',
            type: 'clinic',
            status: 'active'
        };

        /**
         * Test Case ID: TC-ROOM-03
         * Objective: Kiểm tra tạo phòng thành công (đúng logic tầng/số phòng).
         */
        it('TC-ROOM-03: nên tạo phòng thành công khi dữ liệu hợp lệ và nhất quán', async () => {
            // Setup Mocks
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'b1' }),
                findFirst: jest.fn().mockResolvedValue(null)
            });
            (roomDao.createRoomDao as jest.Mock).mockResolvedValue({ id: 'r1', ...createData });

            const result = await roomService.createRoom(createData as any);

            expect(result.numberRoom).toBe(302);
            expect(roomDao.createRoomDao).toHaveBeenCalledWith(createData);
        });

        /**
         * Test Case ID: TC-ROOM-04
         * Objective: Kiểm tra lỗi khi tòa nhà không tồn tại.
         */
        it('TC-ROOM-04: nên ném lỗi nếu tòa nhà gán cho phòng không tồn tại', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue(null)
            });

            await expect(roomService.createRoom(createData as any))
                .rejects.toThrow('Tòa nhà không tồn tại');
        });

        /**
         * Test Case ID: TC-ROOM-05
         * Objective: Kiểm tra lỗi logic khi Số phòng (302) không khớp với Tầng (1).
         */
        it('TC-ROOM-05: nên báo lỗi nếu số phòng không tương ứng với tầng chỉ định', async () => {
            const invalidData = { ...createData, floor: 1 }; // 302 should be floor 3
            
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'b1' })
            });

            await expect(roomService.createRoom(invalidData as any))
                .rejects.toThrow(/không phù hợp với tầng 1/);
        });

        /**
         * Test Case ID: TC-ROOM-06
         * Objective: Kiểm tra lỗi khi số phòng đã tồn tại trong tòa nhà đó.
         */
        it('TC-ROOM-06: nên báo lỗi nếu số phòng đã tồn tại trong cùng một tòa nhà', async () => {
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findUnique: jest.fn().mockResolvedValue({ id: 'b1' }),
                findFirst: jest.fn().mockResolvedValue({ id: 'existing' })
            });

            await expect(roomService.createRoom(createData as any))
                .rejects.toThrow(/đã tồn tại trong tòa nhà/);
        });
    });

    describe('updateRoom', () => {
        const roomId = 'r1';
        const updateData = { numberRoom: 105, floor: 1 };

        /**
         * Test Case ID: TC-ROOM-07
         * Objective: Cập nhật phòng thành công và kiểm tra xung đột số phòng.
         */
        it('TC-ROOM-07: nên cập nhật thành công và xác minh không trùng lặp số phòng mới', async () => {
            // Mock room tồn tại
            (roomDao.getRoomById as jest.Mock).mockResolvedValue({ id: roomId, buildingId: 'b1' });
            
            (createQueryBuilder as jest.Mock).mockReturnValue({
                findFirst: jest.fn().mockResolvedValue(null) // Không có conflict
            });
            (roomDao.updateRoomDao as jest.Mock).mockResolvedValue({ id: roomId, ...updateData });

            const result = await roomService.updateRoom(roomId, updateData as any);

            expect(result.id).toBe(roomId);
            expect(roomDao.updateRoomDao).toHaveBeenCalledWith(roomId, updateData);
        });
    });

    describe('deleteRoom', () => {
        /**
         * Test Case ID: TC-ROOM-08
         * Objective: Kiểm tra xóa phòng thành công.
         */
        it('TC-ROOM-08: nên xóa phòng thành công nếu phòng tồn tại', async () => {
            (roomDao.getRoomById as jest.Mock).mockResolvedValue({ id: 'r1' });
            (roomDao.deleteRoomDao as jest.Mock).mockResolvedValue({ success: true });

            const result = await roomService.deleteRoom('r1');

            expect(result.success).toBe(true);
            expect(roomDao.deleteRoomDao).toHaveBeenCalledWith('r1');
        });

        /**
         * Test Case ID: TC-ROOM-09
         * Objective: Kiểm tra lỗi khi xóa phòng không tồn tại.
         */
        it('TC-ROOM-09: nên báo lỗi khi cố gắng xóa một phòng không tồn tại', async () => {
            (roomDao.getRoomById as jest.Mock).mockResolvedValue(null);

            await expect(roomService.deleteRoom('unknown'))
                .rejects.toThrow('Phòng không tồn tại');
        });
    });
});
