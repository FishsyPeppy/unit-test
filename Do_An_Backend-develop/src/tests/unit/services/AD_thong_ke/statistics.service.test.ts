import statisticsService from '@src/services/statistics.service';
import prisma from '@config/prisma';
import * as statisticsDao from '@src/daos/statistics.dao';
import visitDao from '@src/daos/visit.dao';
import { mockDeep, mockReset } from 'jest-mock-extended';
import { PrismaClient } from '@prisma/client';
import { CustomError, ErrorType } from '@src/core/Error';

/**
 * UNIT TEST SUITE: ADMIN DASHBOARD (BỆNH VIỆN BẮC HƯNG)
 * 
 * Thiết kế Unit Test căn cứ theo giao diện trang chủ Admin Dashboard bao gồm:
 * 1. Các thẻ tóm tắt (Summary Cards): Bệnh nhân, Tài khoản mới, Phòng khám, Bác sĩ.
 * 2. Biểu đồ nhân sự (Staff Distribution Chart): Theo phòng ban.
 * 3. Biểu đồ xu hướng tuần (Weekly Trend Charts): Doanh thu và Lịch hẹn.
 */

jest.mock('@config/prisma', () => ({
    __esModule: true,
    default: require('jest-mock-extended').mockDeep(),
}));

jest.mock('@src/daos/statistics.dao');
jest.mock('@src/daos/visit.dao');

const prismaMock = prisma as unknown as ReturnType<typeof mockDeep<PrismaClient>>;

describe('StatisticsService - Admin Dashboard UI Alignment', () => {
    beforeEach(() => {
        mockReset(prismaMock);
        jest.clearAllMocks();
    });

    // --- PHẦN 1: CÁC THẺ TÓM TẮT (TOP SUMMARY CARDS) ---
    describe('Dashboard Summary Cards', () => {
        /**
         * Test Case ID: TC-STAT-UI-01 -> TC-STAT-UI-04
         * Objective: Xác minh 4 thẻ chỉ số trên cùng Dashboard trả về đúng giá trị, thay đổi và xu hướng.
         */
        it('nên trả về đúng 4 thẻ chỉ số tóm tắt (Bệnh nhân, Tài khoản, Phòng khám, Bác sĩ)', async () => {
            // 1. Setup Mock data khớp với cấu trúc UI
            const mockSummaryData = [
                { id: 1, title: 'Số bệnh nhân tới khám trong ngày', value: 15, change: '+2', trend: 'up' },
                { id: 2, title: 'Số tài khoản mới được tạo', value: 5, change: '+1', trend: 'up' },
                { id: 3, title: 'Tổng số phòng khám, khoa', value: 13, change: '0', trend: 'neutral' },
                { id: 4, title: 'Tổng số bác sĩ trong bệnh viện', value: 16, change: '+1', trend: 'up' }
            ];
            (statisticsDao.getDashboardSummaryStats as jest.Mock).mockResolvedValue(mockSummaryData);

            // 2. Execute
            const result = await statisticsService.getDashboardSummary('Asia/Ho_Chi_Minh');

            // 3. Verify
            expect(result).toHaveLength(4);
            
            // TC-STAT-UI-01: Bệnh nhân trong ngày
            expect(result[0]).toEqual(expect.objectContaining({ title: 'Số bệnh nhân tới khám trong ngày', value: 15 }));
            
            // TC-STAT-UI-02: Tài khoản mới
            expect(result[1]).toEqual(expect.objectContaining({ title: 'Số tài khoản mới được tạo', value: 5 }));
            
            // TC-STAT-UI-03: Tổng số phòng khám/khoa
            expect(result[2]).toEqual(expect.objectContaining({ title: 'Tổng số phòng khám, khoa', value: 13 }));
            
            // TC-STAT-UI-04: Tổng số bác sĩ
            expect(result[3]).toEqual(expect.objectContaining({ title: 'Tổng số bác sĩ trong bệnh viện', value: 16 }));
        });
    });

    // --- PHẦN 2: BIỂU ĐỒ NHÂN SỰ (MIDDLE SECTION - STAFF CHART) ---
    describe('Staff Distribution Section', () => {
        /**
         * Test Case ID: TC-STAT-UI-05
         * Objective: Xác minh dữ liệu cho biểu đồ cột "Thống kê số lượng nhân sự theo từng phòng ban".
         */
        it('TC-STAT-UI-05: nên trả về danh sách nhân sự phân bổ theo tên phòng ban', async () => {
            // 1. Setup Mock: Dữ liệu mẫu cho các khoa (Khoa Mắt, Sản, Tim Mạch...)
            const mockStaffStats = [
                { department: 'Khoa Mắt', count: 2 },
                { department: 'Khoa Sản', count: 2 },
                { department: 'Khoa Tim Mạch', count: 2 }
            ];
            (statisticsDao.getStaffCountByDepartment as jest.Mock).mockResolvedValue(mockStaffStats);

            // 2. Execute
            const result = await statisticsService.getStaffByDepartment();

            // 3. Verify
            expect(result).toHaveLength(3);
            expect(result[0]).toEqual({ department: 'Khoa Mắt', count: 2 });
            expect(statisticsDao.getStaffCountByDepartment).toHaveBeenCalled();
        });
    });

    // --- PHẦN 3: BIỂU ĐỒ XU HƯỚNG TUẦN (BOTTOM SECTION - TREND CHARTS) ---
    describe('Weekly Trends Section', () => {
        /**
         * Test Case ID: TC-STAT-UI-06
         * Objective: Xác minh dữ liệu biểu đồ "Thống kê doanh thu hàng ngày".
         */
        it('TC-STAT-UI-06: nên trả về doanh thu theo từng thứ trong tuần (Thứ 2 - CN)', async () => {
            // 1. Setup Mock
            const mockRevenue = [
                { day: 'Thứ 2', value: 1000000 },
                { day: 'Thứ 3', value: 1500000 }
            ];
            (statisticsDao.getRevenueByDayOfWeek as jest.Mock).mockResolvedValue(mockRevenue);
            (statisticsDao.getMondayOfWeek as jest.Mock).mockReturnValue(new Date());

            // 2. Execute
            const result = await statisticsService.getRevenueByDayOfWeek('Asia/Ho_Chi_Minh');

            // 3. Verify
            expect(result).toEqual(mockRevenue);
            expect(statisticsDao.getRevenueByDayOfWeek).toHaveBeenCalled();
        });

        /**
         * Test Case ID: TC-STAT-UI-07
         * Objective: Xác minh dữ liệu biểu đồ "Thống kê số lịch hẹn hàng ngày".
         */
        it('TC-STAT-UI-07: nên trả về số lượng lịch hẹn theo từng thứ trong tuần', async () => {
            // 1. Setup Mock
            const mockAppointments = [
                { day: 'Thứ 2', value: 5 },
                { day: 'Thứ 3', value: 8 }
            ];
            (statisticsDao.getAppointmentsByDayOfWeek as jest.Mock).mockResolvedValue(mockAppointments);
            (statisticsDao.getMondayOfWeek as jest.Mock).mockReturnValue(new Date());

            // 2. Execute
            const result = await statisticsService.getAppointmentsByDayOfWeek('Asia/Ho_Chi_Minh');

            // 3. Verify
            expect(result).toEqual(mockAppointments);
            expect(statisticsDao.getAppointmentsByDayOfWeek).toHaveBeenCalled();
        });
    });

    // --- PHẦN 4: CÁC DỮ LIỆU BÁO CÁO CHI TIẾT (REPORTING & ANALYTICS) ---
    describe('Detailed Analytics & Reporting', () => {
        /**
         * Test Case ID: TC-STAT-UI-08
         * Objective: Kiểm tra thống kê tổng hợp bệnh nhân mới và lượt khám (Admin Statistics Report).
         */
        it('TC-STAT-UI-08: nên trả về thống kê tổng hợp bệnh nhân mới và phân tích định kỳ', async () => {
            (statisticsDao.countNewPatients as jest.Mock).mockResolvedValue(10);
            (statisticsDao.countPatientsByMonth as jest.Mock).mockResolvedValue([{ period: '2023-10', count: 5 }]);

            const result = await statisticsService.getAdminStatistics();

            expect(result.newPatientsCount).toBe(10);
            expect(result.patientVisits.total).toBe(5);
        });

        /**
         * Test Case ID: TC-STAT-UI-09
         * Objective: Kiểm tra thống kê lượt khám theo khoa (Unique patient count).
         */
        it('TC-STAT-UI-09: nên thống kê đúng số bệnh nhân unique theo chuyên khoa', async () => {
            const mockStats = [
                { departmentId: 1, departmentName: 'Nội tiết', patientCount: 2, patientIds: new Set(['p1', 'p2']) }
            ];
            (statisticsDao.countPatientsByDepartment as jest.Mock).mockResolvedValue(mockStats);

            const result = await statisticsService.getPatientsByDepartment();

            expect(result.total).toBe(2);
            expect(result.data[0].departmentName).toBe('Nội tiết');
        });

        /**
         * Test Case ID: TC-STAT-UI-10
         * Objective: Kiểm tra thống kê lượt khám chi tiết theo Bác sĩ.
         */
        it('TC-STAT-UI-10: nên trả về lượt khám chi tiết phân bổ cho từng Bác sĩ', async () => {
            const mockStats = [{ doctorId: 'd1', count: 10, doctor: {} }];
            (statisticsDao.countAppointmentsByDoctor as jest.Mock).mockResolvedValue(mockStats);

            const result = await statisticsService.getAppointmentsByDoctor();

            expect(result.total).toBe(10);
            expect(result.data[0].doctorId).toBe('d1');
        });

        /**
         * Test Case ID: TC-STAT-UI-11
         * Objective: Kiểm tra thống kê lượt khám theo trạng thái (Status distribution).
         */
        it('TC-STAT-UI-11: nên trả về lượt khám theo các trạng thái (Chờ, Đang khám, Xong, Hủy)', async () => {
            const mockResult = { total: 10, byStatus: { 'completed': 8, 'cancelled': 2 } };
            (visitDao.getVisitCountsByStatus as jest.Mock).mockResolvedValue(mockResult);

            const result = await statisticsService.getVisitCountsByStatus('2023-01-01', '2023-12-31');

            expect(result.total).toBe(10);
            expect(result.byStatus['completed']).toBe(8);
        });

        /**
         * Test Case ID: TC-STAT-UI-12
         * Objective: Kiểm tra biểu đồ lượt khám 12 tháng theo năm.
         */
        it('TC-STAT-UI-12: nên trả về dữ liệu 12 tháng cho biểu đồ xu hướng năm', async () => {
            const mockRows = [{ month: '2023-10', count: 100 }];
            (visitDao.getMonthlyVisitCountsByYear as jest.Mock).mockResolvedValue(mockRows);

            const result = await statisticsService.getVisitCountsByYear(2023);

            expect(result.months).toHaveLength(12);
            expect(result.months.find(m => m.month === '2023-10')?.count).toBe(100);
        });
    });

    // --- PHẦN 5: DASHBOARD DÀNH RIÊNG CHO BÁC SĨ (DOCTOR DASHBOARD) ---
    describe('Doctor-Specific Dashboard Section', () => {
        /**
         * Test Case ID: TC-STAT-UI-13
         * Objective: Xác minh các chỉ số Dashboard Bác sĩ (Lịch hôm nay, Lịch tuần...).
         */
        it('TC-STAT-UI-13: nên trả về tóm tắt chỉ số riêng cho Bác sĩ', async () => {
            (statisticsDao.getDoctorDashboardSummary as jest.Mock).mockResolvedValue({ completedAppointments: 5 });
            
            const result = await statisticsService.getDoctorDashboardSummary('doc-1', 'UTC');
            
            expect(result.completedAppointments).toBe(5);
        });
    });
});
