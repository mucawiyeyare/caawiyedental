/**
 * Multi-Tenant Clinic Letterhead & Branding Helper
 * Resolves clinic details dynamically based on the superuser-configured tenant record.
 */

export const getClinicDetails = (tenant, user) => {
  const t = tenant || user?.tenant || {};
  const clinic = user?.clinic || {};

  const name = (t.display_name || t.name || clinic.name || 'Dental Clinic').trim();
  const tagline = (t.tagline || clinic.tagline || 'Dental Management System').trim();
  const address = (t.address || clinic.address || '').trim();
  const phone = (t.phone || clinic.phone || '').trim();
  const email = (t.email || clinic.email || '').trim();
  const website = (t.website || clinic.website || '').trim();
  const logo = t.logo || clinic.logo || '/logo.png';
  const primaryColor = t.primary_color || clinic.primary_color || '#1a56db';

  // Format Address & Phone line (Road and Number)
  const contactParts = [];
  if (address) contactParts.push(address);
  if (phone) contactParts.push(`Tel: ${phone}`);
  const contactLine = contactParts.length > 0 ? contactParts.join(' • ') : '';

  // Format Email & Website line
  const webParts = [];
  if (email) webParts.push(email);
  if (website) webParts.push(website);
  const webLine = webParts.length > 0 ? webParts.join(' • ') : '';

  return {
    name,
    tagline,
    address,
    phone,
    email,
    website,
    logo,
    primaryColor,
    contactLine,
    webLine
  };
};
