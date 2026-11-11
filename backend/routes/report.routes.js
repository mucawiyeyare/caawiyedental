import { featureGuard } from '../middleware/featureGuard.js';
import express from 'express';
import {
  getDashboardStats,
  getDoctorPerformanceReport,
  getServiceAnalytics,
  globalSearch,
  getDailyIncomeReport,
  getFinancialSummaryReport,
  getDentalTreatmentAnalytics,
  getMedicationReport
} from '../controllers/report.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, featureGuard('reports'));

router.get('/search', globalSearch);
router.get('/dashboard-stats', getDashboardStats);
router.get('/daily-income', authorize('Admin'), getDailyIncomeReport);
router.get('/financial-summary', authorize('Admin'), getFinancialSummaryReport);
router.get('/treatment-analytics', authorize('Admin', 'Doctor'), getDentalTreatmentAnalytics);
router.get('/medication-summary', authorize('Admin', 'Doctor'), getMedicationReport);
router.get('/doctor-performance', authorize('Admin'), getDoctorPerformanceReport);
router.get('/service-analytics', authorize('Admin'), getServiceAnalytics);

export default router;
