/**
 * Renumbers existing patients to 01, 02, 03 ... inside each clinic, oldest first.
 *   node utils/renumberPatients.js           preview only, changes nothing
 *   node utils/renumberPatients.js --apply   saves the new numbers and a backup of the old ones
 */
import dotenv from 'dotenv';
dotenv.config();

import fs from 'fs';
import mongoose from 'mongoose';
import Patient from '../models/Patient.js';
import Tenant from '../models/Tenant.js';

const apply = process.argv.includes('--apply');
const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/caawiyedental';

await mongoose.connect(uri, { autoIndex: false });
console.log(`Database: ${mongoose.connection.name} on ${mongoose.connection.host}`);

const indexes = await Patient.collection.indexes();
const globalIndex = indexes.find((i) => i.unique && Object.keys(i.key).join() === 'patient_number');
if (globalIndex) console.log(`Old all-clinics unique index found: ${globalIndex.name} (removed on --apply)`);

const changes = [];
for (const tenantId of await Patient.distinct('tenant_id')) {
  const tenant = await Tenant.findById(tenantId).lean();
  const patients = await Patient.find({ tenant_id: tenantId })
    .sort({ createdAt: 1, _id: 1 })
    .select('patient_number')
    .lean();
  patients.forEach((p, i) => {
    changes.push({ _id: p._id, from: p.patient_number, to: String(i + 1).padStart(2, '0') });
  });
  const first = patients[0]?.patient_number;
  console.log(`${tenant?.name || tenantId}: ${patients.length} patients (first: ${first} -> 01)`);
}

if (apply && changes.length) {
  const backup = `patient-numbers-backup-${Date.now()}.json`;
  fs.writeFileSync(backup, JSON.stringify(changes, null, 2));
  if (globalIndex) await Patient.collection.dropIndex(globalIndex.name);
  // Two passes so that no two patients hold the same number while renumbering
  await Patient.bulkWrite(changes.map((c) => ({
    updateOne: { filter: { _id: c._id }, update: { $set: { patient_number: `tmp-${c._id}` } } }
  })));
  await Patient.bulkWrite(changes.map((c) => ({
    updateOne: { filter: { _id: c._id }, update: { $set: { patient_number: c.to } } }
  })));
  console.log(`Renumbered ${changes.length} patients. Old numbers saved in ${backup}`);
} else if (!apply) {
  console.log('Preview only. Run again with --apply to save.');
}

await mongoose.disconnect();
