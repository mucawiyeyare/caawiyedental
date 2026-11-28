import DentalInventory from '../models/DentalInventory.js';
import DentalCategory from '../models/DentalCategory.js';
import { generateInventoryCode } from '../utils/generateId.js';
import { logAudit } from '../middleware/audit.js';

export const getInventory = async (req, res, next) => {
  try {
    const { category, status, search } = req.query;
    let filter = { tenant_id: req.tenantId };

    if (category) filter.category = category;
    if (status === 'In Stock') {
      filter.quantity_available = { $gt: 0 };
    } else if (status === 'Out of Stock') {
      filter.quantity_available = 0;
    } else if (status) {
      filter.status = status;
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { item_code: { $regex: search, $options: 'i' } },
        { supplier: { $regex: search, $options: 'i' } },
        { batch_lot_number: { $regex: search, $options: 'i' } }
      ];
    }

    const items = await DentalInventory.find(filter).sort({ createdAt: -1 });

    // Calculate aggregated inventory statistics
    const totalItems = items.length;
    const totalValue = items.reduce((acc, item) => acc + (item.total_purchase_cost || 0), 0);
    const totalUnitsAvailable = items.reduce((acc, item) => acc + (item.quantity_available || 0), 0);
    const inStockCount = items.filter(i => (i.quantity_available || 0) > 0).length;
    const outOfStockCount = items.filter(i => (i.quantity_available || 0) <= 0).length;

    res.json({
      success: true,
      count: totalItems,
      metrics: {
        totalItems,
        totalValue,
        totalUnitsAvailable,
        inStockCount,
        outOfStockCount
      },
      data: items
    });
  } catch (error) {
    next(error);
  }
};

export const getInventoryById = async (req, res, next) => {
  try {
    const item = await DentalInventory.findOne({ _id: req.params.id, tenant_id: req.tenantId });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }
    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const createInventoryItem = async (req, res, next) => {
  try {
    // Support BOTH batch multi-item payloads ({ items: [...], supplier, purchase_date })
    // and legacy single-item payloads ({ name, category, quantity_purchased, unit_price, supplier, purchase_date })
    const isBatch = Array.isArray(req.body.items) && req.body.items.length > 0;
    const rawEntries = isBatch ? req.body.items : [req.body];

    const sharedSupplier = typeof req.body.supplier === 'string' ? req.body.supplier.trim() : '';
    const sharedPurchaseDate = req.body.purchase_date || new Date();

    const validatedEntries = [];
    for (let i = 0; i < rawEntries.length; i++) {
      const entry = rawEntries[i] || {};
      const rowLabel = isBatch ? `Material #${i + 1}` : 'Material';

      const name = typeof entry.name === 'string' ? entry.name.trim() : '';
      if (!name) {
        return res.status(400).json({ success: false, message: `${rowLabel}: Device/Material name is required` });
      }

      const supplier = (typeof entry.supplier === 'string' && entry.supplier.trim()) || sharedSupplier;
      if (!supplier) {
        return res.status(400).json({ success: false, message: `${rowLabel}: Supplier name is required` });
      }

      const quantityPurchased = Number(entry.quantity_purchased);
      if (Number.isNaN(quantityPurchased) || quantityPurchased < 1) {
        return res.status(400).json({ success: false, message: `${rowLabel}: Quantity must be at least 1` });
      }

      const unitPrice = entry.unit_price === '' || entry.unit_price === undefined ? 0 : Number(entry.unit_price);
      if (Number.isNaN(unitPrice) || unitPrice < 0) {
        return res.status(400).json({ success: false, message: `${rowLabel}: Unit price must be a valid non-negative number` });
      }

      const category = typeof entry.category === 'string' ? entry.category.trim() : '';
      const purchaseDate = entry.purchase_date || sharedPurchaseDate;

      validatedEntries.push({
        item_code: entry.item_code || null,
        name,
        category,
        quantity_purchased: quantityPurchased,
        unit_price: unitPrice,
        supplier,
        purchase_date: purchaseDate
      });
    }

    const createdItems = [];
    for (const entry of validatedEntries) {
      const itemCode = entry.item_code || await generateInventoryCode(req.tenantId);

      const item = new DentalInventory({
        tenant_id: req.tenantId,
        item_code: itemCode,
        name: entry.name,
        category: entry.category,
        quantity_purchased: entry.quantity_purchased,
        unit_price: entry.unit_price,
        supplier: entry.supplier,
        purchase_date: entry.purchase_date
      });

      await item.save();
      createdItems.push(item);

      await logAudit({
        user: req.user,
        tenant_id: req.tenantId,
        action: 'CREATE_INVENTORY_ITEM',
        entity: 'DentalInventory',
        entity_id: item._id,
        details: {
          name: item.name,
          quantity: item.quantity_purchased,
          unit_price: item.unit_price,
          supplier: item.supplier
        }
      });
    }

    res.status(201).json({
      success: true,
      count: createdItems.length,
      message: isBatch
        ? `${createdItems.length} material(s) added to inventory`
        : 'Inventory item added successfully',
      data: isBatch ? createdItems : createdItems[0]
    });
  } catch (error) {
    next(error);
  }
};

export const updateInventoryItem = async (req, res, next) => {
  try {
    let item = await DentalInventory.findOne({ _id: req.params.id, tenant_id: req.tenantId });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    Object.assign(item, req.body);
    await item.save();

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_INVENTORY_ITEM',
      entity: 'DentalInventory',
      entity_id: item._id,
      details: { name: item.name, quantity_available: item.quantity_available }
    });

    res.json({ success: true, data: item });
  } catch (error) {
    next(error);
  }
};

export const recordItemUsage = async (req, res, next) => {
  try {
    const { quantity_used, notes } = req.body;
    const item = await DentalInventory.findOne({ _id: req.params.id, tenant_id: req.tenantId });

    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    const additionalUsed = Number(quantity_used) || 0;
    if (additionalUsed <= 0) {
      return res.status(400).json({ success: false, message: 'Please enter a valid quantity used (greater than 0).' });
    }

    const currentAvailable = Math.max(0, (item.quantity_purchased || 0) - (item.quantity_used || 0));
    if (additionalUsed > currentAvailable) {
      return res.status(400).json({
        success: false,
        message: `Cannot deduct ${additionalUsed} units. Only ${currentAvailable} units available in stock.`
      });
    }

    const newQuantityUsed = (item.quantity_used || 0) + additionalUsed;
    const newQuantityAvailable = Math.max(0, (item.quantity_purchased || 0) - newQuantityUsed);

    // Determine status (In Stock vs Out of Stock)
    const newStatus = newQuantityAvailable > 0 ? 'In Stock' : 'Out of Stock';

    const updatedNotes = notes && notes.trim()
      ? (item.notes ? `${item.notes}\n[Used ${additionalUsed} units on ${new Date().toLocaleDateString()}]: ${notes.trim()}` : `[Used ${additionalUsed} units on ${new Date().toLocaleDateString()}]: ${notes.trim()}`)
      : item.notes;

    const updatedItem = await DentalInventory.findOneAndUpdate(
      { _id: item._id, tenant_id: req.tenantId },
      {
        quantity_used: newQuantityUsed,
        quantity_available: newQuantityAvailable,
        status: newStatus,
        notes: updatedNotes
      },
      { new: true }
    );

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'RECORD_INVENTORY_USAGE',
      entity: 'DentalInventory',
      entity_id: item._id,
      details: { name: item.name, used: additionalUsed, remaining: updatedItem.quantity_available }
    });

    res.json({ success: true, message: 'Item usage recorded successfully', data: updatedItem });
  } catch (error) {
    console.error('Error in recordItemUsage:', error);
    res.status(500).json({ success: false, message: error.message || 'Error recording item usage' });
  }
};

export const deleteInventoryItem = async (req, res, next) => {
  try {
    const item = await DentalInventory.findOneAndDelete({ _id: req.params.id, tenant_id: req.tenantId });
    if (!item) {
      return res.status(404).json({ success: false, message: 'Inventory item not found' });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'DELETE_INVENTORY_ITEM',
      entity: 'DentalInventory',
      entity_id: req.params.id,
      details: { name: item.name }
    });

    res.json({ success: true, message: 'Inventory item deleted successfully' });
  } catch (error) {
    next(error);
  }
};

// ─────────────────────────────────────────────────────────────
// DENTAL CATEGORY CRUD CONTROLLERS (Doctor & Admin)
// ─────────────────────────────────────────────────────────────

export const getCategories = async (req, res, next) => {
  try {
    let categories = await DentalCategory.find({ tenant_id: req.tenantId }).sort({ name: 1 });
    if (categories.length === 0) {
      const defaultCategories = [
        'Dental Materials & Composites',
        'Orthodontic Supplies',
        'Surgical Instruments & Burs',
        'Anesthetics & Pharmaceuticals',
        'Diagnostic & X-Ray Supplies',
        'PPE & Sterilization',
        'Prosthodontic & Impression',
        'Equipment & Handpieces',
        'General Consumables'
      ];
      await DentalCategory.insertMany(defaultCategories.map(name => ({ tenant_id: req.tenantId, name })));
      categories = await DentalCategory.find({ tenant_id: req.tenantId }).sort({ name: 1 });
    }
    res.json({ success: true, count: categories.length, data: categories });
  } catch (error) {
    next(error);
  }
};

export const createCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Category name is required' });
    }

    const existing = await DentalCategory.findOne({
      tenant_id: req.tenantId,
      name: { $regex: new RegExp(`^${name.trim()}$`, 'i') }
    });
    if (existing) {
      return res.status(400).json({ success: false, message: 'A category with this name already exists' });
    }

    const category = await DentalCategory.create({
      tenant_id: req.tenantId,
      name: name.trim(),
      description: description?.trim() || '',
      created_by: req.user?._id
    });

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'CREATE_INVENTORY_CATEGORY',
      entity: 'DentalCategory',
      entity_id: category._id,
      details: { name: category.name }
    });

    res.status(201).json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

export const updateCategory = async (req, res, next) => {
  try {
    const { name, description } = req.body;
    const category = await DentalCategory.findOne({ _id: req.params.id, tenant_id: req.tenantId });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    const oldName = category.name;
    if (name && name.trim()) {
      category.name = name.trim();
    }
    if (description !== undefined) {
      category.description = description.trim();
    }

    await category.save();

    // If name changed, update items in inventory with oldName
    if (oldName !== category.name) {
      await DentalInventory.updateMany(
        { tenant_id: req.tenantId, category: oldName },
        { category: category.name }
      );
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'UPDATE_INVENTORY_CATEGORY',
      entity: 'DentalCategory',
      entity_id: category._id,
      details: { oldName, newName: category.name }
    });

    res.json({ success: true, data: category });
  } catch (error) {
    next(error);
  }
};

export const deleteCategory = async (req, res, next) => {
  try {
    const category = await DentalCategory.findOneAndDelete({ _id: req.params.id, tenant_id: req.tenantId });
    if (!category) {
      return res.status(404).json({ success: false, message: 'Category not found' });
    }

    await logAudit({
      user: req.user,
      tenant_id: req.tenantId,
      action: 'DELETE_INVENTORY_CATEGORY',
      entity: 'DentalCategory',
      entity_id: req.params.id,
      details: { name: category.name }
    });

    res.json({ success: true, message: 'Category deleted successfully' });
  } catch (error) {
    next(error);
  }
};
