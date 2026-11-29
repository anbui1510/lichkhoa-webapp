import { isFullAccessRole, ROLE_USER } from '../services/adminBootstrap.js';
import { getScheduleConfig } from '../services/scheduleConfigService.js';
import { mayWriteSchedule } from '../../../src/logic/mayWriteSchedule.js';

export { mayWriteSchedule };

/**
 * F-210 + F-214 + F-215: Admin/Mod luôn ghi SoT; User khi leave hoặc month window mở.
 */
export async function requireScheduleWrite(req, res, next) {
  if (isFullAccessRole(req.user?.role)) {
    return next();
  }

  if (String(req.user?.role || '') === ROLE_USER) {
    try {
      const config = await getScheduleConfig();
      if (mayWriteSchedule(req.user.role, config)) {
        return next();
      }
      return res.status(403).json({
        error: 'Đã khóa lịch nghỉ/tháng. Liên hệ Mod để chỉnh giúp.'
      });
    } catch (error) {
      return res.status(error.status || 500).json({
        error: error.message || 'Không kiểm tra được cửa sổ khóa.'
      });
    }
  }

  return res.status(403).json({
    error: 'Chỉ Admin hoặc Mod được ghi lịch lên Google Sheet.'
  });
}
