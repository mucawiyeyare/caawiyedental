import { featureGuard } from '../middleware/featureGuard.js';
import express from 'express';
import {
  getVisits,
  getVisitById,
  createVisit,
  updateVisitStatus,
  deleteVisit
} from '../controllers/visit.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, featureGuard('visits'));

router.route('/')
  .get(getVisits)
  .post(createVisit);

router.route('/:id')
  .get(getVisitById)
  .delete(authorize('Admin', 'Doctor', 'Receptionist/Cashier'), deleteVisit);

router.patch('/:id/status', updateVisitStatus);

export default router;
