import { featureGuard } from '../middleware/featureGuard.js';
import express from 'express';
import {
  getInventory,
  getInventoryById,
  createInventoryItem,
  updateInventoryItem,
  recordItemUsage,
  recordSupplierPayment,
  paySupplier,
  deleteSupplierPayment,
  deleteInventoryItem,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory
} from '../controllers/inventory.controller.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

router.use(protect, featureGuard('inventory'));

// ── Category Management (Admin & Doctor) ──
router.route('/categories')
  .get(getCategories)
  .post(authorize('Admin', 'Doctor'), createCategory);

router.route('/categories/:id')
  .put(authorize('Admin', 'Doctor'), updateCategory)
  .delete(authorize('Admin', 'Doctor'), deleteCategory);

// ── Pay a supplier a lump sum (subtracted from previous outstanding purchase cost) ──
router.post('/supplier-payments', authorize('Admin', 'Doctor'), paySupplier);

// ── Item Inventory CRUD & Usage ──
router.route('/')
  .get(getInventory)
  .post(authorize('Admin', 'Doctor'), createInventoryItem);

router.route('/:id')
  .get(getInventoryById)
  .put(authorize('Admin', 'Doctor'), updateInventoryItem)
  .delete(authorize('Admin', 'Doctor'), deleteInventoryItem);

router.post('/:id/usage', authorize('Admin', 'Doctor'), recordItemUsage);

// ── Supplier Payments (pay supplier for purchased materials) ──
router.post('/:id/payments', authorize('Admin', 'Doctor'), recordSupplierPayment);
router.delete('/:id/payments/:paymentId', authorize('Admin'), deleteSupplierPayment);

export default router;
