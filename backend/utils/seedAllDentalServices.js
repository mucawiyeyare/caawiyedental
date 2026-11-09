import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import Tenant from '../models/Tenant.js';
import DentalService from '../models/DentalService.js';
import { DEFAULT_DENTAL_SERVICES } from '../constants/dentalServices.js';

const MONGO_URI = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/caawiyedental';

async function run() {
  try {
    console.log(`Connecting to MongoDB at ${MONGO_URI}...`);
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB.');

    // 1. Fix indexes on dentalservices collection
    const collection = mongoose.connection.collection('dentalservices');
    try {
      const indexes = await collection.indexes();
      const hasGlobalServiceCodeIndex = indexes.some(idx => idx.name === 'service_code_1');

      if (hasGlobalServiceCodeIndex) {
        console.log('Dropping obsolete global index "service_code_1"...');
        try {
          await collection.dropIndex('service_code_1');
          console.log('Obsolete global index dropped successfully.');
        } catch (err) {
          console.warn('Index drop warning:', err.message);
        }
      }
    } catch (idxErr) {
      console.log('Indexes check notice:', idxErr.message);
    }

    console.log('Ensuring compound index { tenant_id: 1, service_code: 1 }...');
    try {
      await collection.createIndex({ tenant_id: 1, service_code: 1 }, { unique: true });
      console.log('Compound unique index ensured.');
    } catch (err) {
      console.warn('Compound index creation warning:', err.message);
    }

    // 2. Fetch all tenants
    const tenants = await Tenant.find({});
    console.log(`Found ${tenants.length} tenant(s) in system.`);

    for (const tenant of tenants) {
      console.log(`\n--- Seeding Dental Services for clinic: "${tenant.name}" (${tenant._id}) ---`);
      let added = 0;
      let updated = 0;

      for (const srv of DEFAULT_DENTAL_SERVICES) {
        // Match either by service_code for this tenant, or by exact service_name
        const existing = await DentalService.findOne({
          tenant_id: tenant._id,
          $or: [
            { service_code: srv.service_code },
            { service_name: srv.service_name }
          ]
        });

        if (existing) {
          existing.service_code = srv.service_code;
          existing.service_name = srv.service_name;
          existing.category = srv.category;
          if (existing.price === undefined || existing.price === null || existing.price === 0) {
            existing.price = srv.price;
          }
          existing.description = srv.description;
          existing.status = 'Active';
          await existing.save();
          updated++;
        } else {
          await DentalService.create({
            tenant_id: tenant._id,
            service_code: srv.service_code,
            service_name: srv.service_name,
            category: srv.category,
            price: srv.price,
            description: srv.description,
            status: 'Active'
          });
          added++;
        }
      }

      console.log(`Clinic "${tenant.name}": ${added} new services added, ${updated} existing updated. Total active: ${added + updated}`);
    }

    console.log('\nAll 25 Dental Services successfully seeded for all clinics!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

run();
