


/**
 * chat.js  –  All chat REST endpoints
 *
 * Access rules (enforced server-side):
 *   employee   → all other employees + hr_heads
 *   hr_head    → all employees + all admins
 *   admin      → hr_heads only (NOT regular employees)
 */

const express  = require('express');
const router   = express.Router();
const mongoose = require('mongoose');
const { Conversation, Message } = require('../models/Chat');
const Admin    = require('../models/Admin');
const Employee = require('../models/Employee');
const { protect } = require('../middleware/auth');

// ─── helpers ──────────────────────────────────────────────────────────────────
const me    = req => ({ userId: req.user._id, userType: req.userType });
const strId = id  => String(id?._id || id || '');

function isParticipant(conv, req) {
  const { userId, userType } = me(req);
  return conv.participants.some(
    p => p.userType === userType && strId(p.userId) === strId(userId)
  );
}

async function populateUser(p) {
  try {
    const Model = p.userType === 'admin' ? Admin : Employee;
    const doc   = await Model.findById(p.userId)
      .select('name email profilePicture role department employeeId position');
    return { ...p.toObject(), user: doc || null };
  } catch { return { ...p.toObject(), user: null }; }
}

async function populateParticipants(participants) {
  return Promise.all(participants.map(populateUser));
}

async function populateSender(msg) {
  try {
    const Model  = msg.senderModel === 'Admin' ? Admin : Employee;
    const sender = await Model.findById(msg.senderId)
      .select('name profilePicture role department');
    return { ...msg.toObject(), sender: sender || null };
  } catch { return { ...msg.toObject(), sender: null }; }
}

async function populateReply(msg) {
  if (!msg.replyTo) return msg;
  try {
    const parent = await Message.findById(msg.replyTo)
      .select('text type senderId senderModel attachment');
    if (!parent) return msg;
    const Model  = parent.senderModel === 'Admin' ? Admin : Employee;
    const sender = await Model.findById(parent.senderId).select('name');
    return { ...msg, replyTo: { ...parent.toObject(), sender: sender || null } };
  } catch { return msg; }
}

// ─── permission guard ──────────────────────────────────────────────────────────
// Returns true if senderType/senderId is allowed to contact targetType/targetId
async function canContact(senderType, senderId, targetType, targetId) {
  if (strId(senderId) === strId(targetId) && senderType === targetType) return false; // no self

  if (senderType === 'employee') {
    if (targetType === 'employee') return true;                        // employee → employee ✓
    if (targetType === 'admin') {
      const t = await Admin.findById(targetId).select('role');
      return t?.role === 'hr_head';                                    // employee → hr_head ✓
    }
    return false;
  }

  if (senderType === 'admin') {
    const sender = await Admin.findById(senderId).select('role');
    if (sender?.role === 'hr_head') {
      return true;                                                     // hr_head → anyone ✓
    }
    // regular admin → hr_heads only
    if (targetType === 'admin') {
      const t = await Admin.findById(targetId).select('role');
      return t?.role === 'hr_head';                                    // admin → hr_head ✓
    }
    return false;                                                      // admin → employee ✗
  }
  return false;
}



// ─── GET /api/chat/contacts ───────────────────────────────────────────────────
router.get('/contacts', protect, async (req, res) => {
  try {
    const { userType, user } = req;

    // Employee
    if (userType === 'employee') {
      const [employees, hrHeads] = await Promise.all([
        Employee.find({
          _id: { $ne: user._id }
        }).select(
          'name email department employeeId profilePicture position isActive employmentStatus'
        ),

        Admin.find({
          role: 'hr_head'
        }).select(
          'name email role profilePicture'
        ),
      ]);

      return res.json({
        success: true,
        data: {
          employees: employees.map(e => ({
            ...e.toObject(),
            userType: 'employee'
          })),
          admins: hrHeads.map(a => ({
            ...a.toObject(),
            userType: 'admin',
            label: 'HR Head'
          })),
        },
      });
    }

    // Admin / HR
    if (userType === 'admin') {
      const sender = await Admin.findById(user._id).select('role');

      // HR Head
      if (sender?.role === 'hr_head') {
        const [employees, admins] = await Promise.all([
          Employee.find({})
            .select(
              'name email department employeeId profilePicture position isActive employmentStatus'
            ),

          Admin.find({
            _id: { $ne: user._id }
          }).select(
            'name email role profilePicture'
          ),
        ]);

        return res.json({
          success: true,
          data: {
            employees: employees.map(e => ({
              ...e.toObject(),
              userType: 'employee'
            })),
            admins: admins.map(a => ({
              ...a.toObject(),
              userType: 'admin'
            })),
          },
        });
      }

      // Regular Admin -> only HR Heads
      const hrHeads = await Admin.find({
        _id: { $ne: user._id },
        role: 'hr_head'
      }).select(
        'name email role profilePicture'
      );

      return res.json({
        success: true,
        data: {
          admins: hrHeads.map(a => ({
            ...a.toObject(),
            userType: 'admin',
            label: 'HR Head'
          })),
        },
      });
    }

    res.json({
      success: true,
      data: {}
    });

  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message
    });
  }
});

// ─── GET /api/chat/conversations ─────────────────────────────────────────────
router.get('/conversations', protect, async (req, res) => {
  try {
    const { userId, userType } = me(req);
    const convs = await Conversation.find({
      participants: { $elemMatch: { userId: new mongoose.Types.ObjectId(userId), userType } },
      isArchived:   false,
    }).sort({ lastActivity: -1 });

    const enriched = await Promise.all(convs.map(async c => {
      const mySlot   = c.participants.find(
        p => p.userType === userType && strId(p.userId) === strId(userId)
      );
      const lastRead = mySlot?.lastRead || new Date(0);
      const unread   = await Message.countDocuments({
        conversation: c._id, deleted: false,
        senderId:     { $ne: userId },
        createdAt:    { $gt: lastRead },
      });
      const parts = await populateParticipants(c.participants);
      return { ...c.toObject(), participants: parts, unreadCount: unread };
    }));

    res.json({ success: true, data: enriched });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── POST /api/chat/conversations ────────────────────────────────────────────
router.post('/conversations', protect, async (req, res) => {
  try {
    const { type = 'direct', targetId, targetType, name, description, memberIds } = req.body;
    const { userId, userType } = me(req);

    if (type === 'group') {
      if (!name?.trim()) return res.status(400).json({ success: false, message: 'Group name required.' });
      const rawMembers = Array.isArray(memberIds) ? memberIds : [];
      for (const m of rawMembers) {
        if (!await canContact(userType, userId, m.userType, m.userId))
          return res.status(403).json({ success: false, message: 'You cannot add this person to a group.' });
      }
      const seen = new Set();
      const unique = [{ userId, userType }, ...rawMembers.map(m => ({ userId: m.userId, userType: m.userType }))]
        .filter(p => { const k = `${p.userType}:${strId(p.userId)}`; if (seen.has(k)) return false; seen.add(k); return true; });

      const conv = await Conversation.create({
        type: 'group', name: name.trim(), description,
        participants: unique, createdBy: userId, createdByType: userType, lastActivity: new Date(),
      });
      const parts = await populateParticipants(conv.participants);
      return res.json({ success: true, data: { ...conv.toObject(), participants: parts, unreadCount: 0 } });
    }

    // direct
    if (!targetId || !targetType)
      return res.status(400).json({ success: false, message: 'targetId and targetType required.' });
    if (!await canContact(userType, userId, targetType, targetId))
      return res.status(403).json({ success: false, message: 'You are not allowed to contact this person.' });

    // Find existing
    const existing = await Conversation.findOne({
      type: 'direct', isArchived: false,
      $and: [
        { participants: { $elemMatch: { userId: new mongoose.Types.ObjectId(userId), userType } } },
        { participants: { $elemMatch: { userId: new mongoose.Types.ObjectId(targetId), userType: targetType } } },
      ],
      $expr: { $eq: [{ $size: '$participants' }, 2] },
    });

    if (existing) {
      await Conversation.updateOne(
        { _id: existing._id, 'participants.userId': new mongoose.Types.ObjectId(userId) },
        { $set: { 'participants.$.hidden': false } }
      );
      const parts = await populateParticipants(existing.participants);
      return res.json({ success: true, data: { ...existing.toObject(), participants: parts, unreadCount: 0 } });
    }

    const conv = await Conversation.create({
      type: 'direct',
      participants: [{ userId, userType }, { userId: targetId, userType: targetType }],
      createdBy: userId, createdByType: userType, lastActivity: new Date(),
    });
    const parts = await populateParticipants(conv.participants);
    res.json({ success: true, data: { ...conv.toObject(), participants: parts, unreadCount: 0 } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── GET /api/chat/conversations/:id/messages ─────────────────────────────────
router.get('/conversations/:id/messages', protect, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv)                     return res.status(404).json({ success: false, message: 'Not found.' });
    if (!isParticipant(conv, req)) return res.status(403).json({ success: false, message: 'Not a participant.' });

    const { userId } = me(req);
    const page  = Math.max(1, parseInt(req.query.page)  || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const msgs  = await Message.find({
      conversation: req.params.id, deleted: false, deletedFor: { $ne: userId },
    }).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean();

    const enriched = await Promise.all(
      msgs.reverse().map(async m => {
        const ws = await populateSender({ toObject: () => m, ...m });
        return populateReply(ws);
      })
    );
    const total = await Message.countDocuments({ conversation: req.params.id, deleted: false });
    res.json({ success: true, data: enriched, page, limit, total });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── POST /api/chat/conversations/:id/messages ────────────────────────────────
router.post('/conversations/:id/messages', protect, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv)                     return res.status(404).json({ success: false, message: 'Not found.' });
    if (!isParticipant(conv, req)) return res.status(403).json({ success: false, message: 'Not a participant.' });

    const { userId, userType } = me(req);
    const { text, type = 'text', attachment, replyTo } = req.body;
    if (type === 'text' && !text?.trim())             return res.status(400).json({ success: false, message: 'Text required.' });
    if ((type === 'image' || type === 'file') && !attachment?.data) return res.status(400).json({ success: false, message: 'Attachment required.' });
    if (attachment?.data && attachment.data.length > 8_000_000)     return res.status(400).json({ success: false, message: 'File too large (max 6 MB).' });

    const msg = await Message.create({
      conversation: conv._id,
      senderType: userType, senderId: userId,
      senderModel: userType === 'admin' ? 'Admin' : 'Employee',
      text: text?.trim() || '', type, attachment: attachment || {},
      replyTo: replyTo || null,
      readBy: [{ userId, userType, readAt: new Date() }],
    });

    const preview = type === 'text' ? (text || '').slice(0, 80)
      : type === 'image' ? '📷 Image' : `📎 ${attachment?.originalName || 'File'}`;

    await Conversation.findByIdAndUpdate(conv._id, {
      lastMessage:  { text: preview, senderId: userId, senderName: req.user.name, sentAt: new Date(), type },
      lastActivity: new Date(),
    });

    const ws    = await populateSender({ toObject: () => msg.toObject(), ...msg.toObject() });
    const final = await populateReply(ws);
    res.status(201).json({ success: true, data: final });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/chat/messages/:id  (edit) ──────────────────────────────────────
router.put('/messages/:id', protect, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text?.trim()) return res.status(400).json({ success: false, message: 'Text required.' });
    const msg = await Message.findById(req.params.id);
    if (!msg)    return res.status(404).json({ success: false, message: 'Not found.' });
    if (strId(msg.senderId) !== strId(req.user._id)) return res.status(403).json({ success: false, message: 'Cannot edit others\' messages.' });
    if (msg.deleted || msg.type !== 'text')          return res.status(400).json({ success: false, message: 'Cannot edit this message.' });

    msg.editHistory.push({ text: msg.text, editedAt: new Date() });
    msg.text = text.trim(); msg.edited = true; msg.editedAt = new Date();
    await msg.save();
    const ws = await populateSender({ toObject: () => msg.toObject(), ...msg.toObject() });
    res.json({ success: true, data: ws });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── DELETE /api/chat/messages/:id ───────────────────────────────────────────
router.delete('/messages/:id', protect, async (req, res) => {
  try {
    const msg    = await Message.findById(req.params.id);
    if (!msg)    return res.status(404).json({ success: false, message: 'Not found.' });
    const { userId } = me(req);
    const scope  = req.query.scope || 'me';
    if (scope === 'everyone') {
      if (strId(msg.senderId) !== strId(userId)) return res.status(403).json({ success: false, message: 'Can only delete your own messages for everyone.' });
      msg.deleted = true; msg.deletedAt = new Date(); msg.text = ''; msg.attachment = {};
    } else {
      if (!msg.deletedFor.map(strId).includes(strId(userId))) msg.deletedFor.push(userId);
    }
    await msg.save();
    res.json({ success: true, data: { _id: msg._id, deleted: msg.deleted, deletedFor: msg.deletedFor } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── PUT /api/chat/conversations/:id/read ────────────────────────────────────
router.put('/conversations/:id/read', protect, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || !isParticipant(conv, req)) return res.status(403).json({ success: false, message: 'Not a participant.' });
    const { userId, userType } = me(req);
    const now = new Date();
    await Message.updateMany(
      { conversation: req.params.id, deleted: false, senderId: { $ne: userId }, 'readBy.userId': { $ne: userId } },
      { $addToSet: { readBy: { userId, userType, readAt: now } } }
    );
    await Conversation.updateOne(
      { _id: req.params.id, 'participants.userId': new mongoose.Types.ObjectId(userId) },
      { $set: { 'participants.$.lastRead': now } }
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── GET /api/chat/unread-count ──────────────────────────────────────────────
router.get('/unread-count', protect, async (req, res) => {
  try {
    const { userId, userType } = me(req);
    const convs = await Conversation.find({
      participants: { $elemMatch: { userId: new mongoose.Types.ObjectId(userId), userType } },
      isArchived: false,
    }).select('_id participants');
    let total = 0;
    await Promise.all(convs.map(async c => {
      const slot     = c.participants.find(p => p.userType === userType && strId(p.userId) === strId(userId));
      const lastRead = slot?.lastRead || new Date(0);
      total += await Message.countDocuments({
        conversation: c._id, deleted: false, senderId: { $ne: userId }, createdAt: { $gt: lastRead },
      });
    }));
    res.json({ success: true, data: { count: total } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── DELETE /api/chat/conversations/:id (hide) ───────────────────────────────
router.delete('/conversations/:id', protect, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || !isParticipant(conv, req)) return res.status(403).json({ success: false, message: 'Not a participant.' });
    const { userId } = me(req);
    await Conversation.updateOne(
      { _id: req.params.id, 'participants.userId': new mongoose.Types.ObjectId(userId) },
      { $set: { 'participants.$.hidden': true } }
    );
    res.json({ success: true });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── POST /api/chat/conversations/:id/members ────────────────────────────────
router.post('/conversations/:id/members', protect, async (req, res) => {
  try {
    const conv = await Conversation.findById(req.params.id);
    if (!conv || conv.type !== 'group') return res.status(400).json({ success: false, message: 'Groups only.' });
    if (strId(conv.createdBy) !== strId(req.user._id)) return res.status(403).json({ success: false, message: 'Only creator can add members.' });
    const { userId: myId, userType } = me(req);
    const { userId, memberUserType }  = req.body;
    if (!await canContact(userType, myId, memberUserType, userId)) return res.status(403).json({ success: false, message: 'Cannot add this person.' });
    const already = conv.participants.some(p => p.userType === memberUserType && strId(p.userId) === strId(userId));
    if (already) return res.status(400).json({ success: false, message: 'Already a member.' });
    conv.participants.push({ userId, userType: memberUserType });
    await conv.save();
    const parts = await populateParticipants(conv.participants);
    res.json({ success: true, data: parts });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
