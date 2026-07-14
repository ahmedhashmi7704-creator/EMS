const express = require('express');
const router  = express.Router();
const Organization = require('../models/Organization');
const { protect, adminOnly } = require('../middleware/auth');

// Get organization profile (everyone can view basic info)
router.get('/', protect, async (req, res) => {
  try {
    let org = await Organization.findOne();
    if (!org) org = await Organization.create({});
    res.json({ success: true, data: org });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Update organization profile (admin only)
router.put('/', protect, adminOnly, async (req, res) => {
  try {
    const { name, logo, address, phone, email, website, taxId, registrationNumber } = req.body;
    let org = await Organization.findOne();
    if (!org) org = new Organization({});
    if (name !== undefined)               org.name = name;
    if (logo !== undefined) {
      if (logo && !/^data:image\/(png|jpe?g|webp|gif|svg\+xml);base64,/.test(logo))
        return res.status(400).json({ success: false, message: 'Invalid logo image format.' });
      org.logo = logo;
    }
    if (address !== undefined)            org.address = address;
    if (phone !== undefined)              org.phone = phone;
    if (email !== undefined)              org.email = email;
    if (website !== undefined)            org.website = website;
    if (taxId !== undefined)              org.taxId = taxId;
    if (registrationNumber !== undefined) org.registrationNumber = registrationNumber;
    org.updatedBy = req.user._id;
    await org.save();
    res.json({ success: true, data: org, message: 'Organization profile updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
