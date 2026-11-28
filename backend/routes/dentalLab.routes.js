import express from 'express';
import { protect } from '../middleware/auth.js';
import { featureGuard } from '../middleware/featureGuard.js';
import {
  getDentalLabData,
  createDentalLabOrder,
  updateDentalLabOrder,
  deleteDentalLabOrder,
  createDentalLabPayment,
  deleteDentalLabPayment,
  updateDentalLabProfile
} from '../controllers/dentalLab.controller.js';

const router = express.Router();

router.use(protect, featureGuard('dental_lab'));

router.get('/', getDentalLabData);
router.put('/profile', updateDentalLabProfile);

router.post('/orders', createDentalLabOrder);
router.put('/orders/:id', updateDentalLabOrder);
router.delete('/orders/:id', deleteDentalLabOrder);

router.post('/payments', createDentalLabPayment);
router.delete('/payments/:id', deleteDentalLabPayment);

export default router;
