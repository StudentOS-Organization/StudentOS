import { HealthService } from '../services/health.service.js';

export async function getHealth(req, res, next) {
  try {
    const healthData = await HealthService.getHealthStatus();
    res.status(200).json(healthData);
  } catch (error) {
    next(error);
  }
}

export default {
  getHealth,
};
