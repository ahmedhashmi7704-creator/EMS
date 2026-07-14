const express = require('express');
const router  = express.Router();
const { Team, Project, Task } = require('../models/Projects');
const { protect, adminOnly } = require('../middleware/auth');

/* ── Teams ──────────────────────────────────────────── */
router.get('/teams', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await Team.find(q).populate('teamLead','name employeeId department').populate('members','name employeeId department').sort({ createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/teams', protect, adminOnly, async (req, res) => {
  try {
    const { name, department, teamLead, members, description } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Team name required.' });
    const t = await Team.create({ name, department, teamLead: teamLead || null, members: members || [], description, createdBy: req.user._id });
    await t.populate([{ path: 'teamLead', select: 'name employeeId' }, { path: 'members', select: 'name employeeId' }]);
    res.status(201).json({ success: true, data: t, message: 'Team created.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/teams/:id', protect, adminOnly, async (req, res) => {
  try {
    const { name, department, teamLead, members, description } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (department !== undefined) update.department = department;
    if (teamLead !== undefined) update.teamLead = teamLead || null;
    if (members !== undefined) update.members = members;
    if (description !== undefined) update.description = description;
    const t = await Team.findByIdAndUpdate(req.params.id, update, { new: true }).populate('teamLead','name employeeId').populate('members','name employeeId');
    if (!t) return res.status(404).json({ success: false, message: 'Team not found.' });
    res.json({ success: true, data: t, message: 'Team updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Exit a team (mark as exited)
router.put('/teams/:id/exit', protect, adminOnly, async (req, res) => {
  try {
    const t = await Team.findByIdAndUpdate(req.params.id, { status: 'exited', exitedAt: new Date() }, { new: true });
    if (!t) return res.status(404).json({ success: false, message: 'Team not found.' });
    res.json({ success: true, data: t, message: `Team ${t.name} marked as exited.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/teams/:id/reactivate', protect, adminOnly, async (req, res) => {
  try {
    const t = await Team.findByIdAndUpdate(req.params.id, { status: 'active', exitedAt: null }, { new: true });
    if (!t) return res.status(404).json({ success: false, message: 'Team not found.' });
    res.json({ success: true, data: t, message: `Team ${t.name} reactivated.` });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/teams/:id', protect, adminOnly, async (req, res) => {
  try {
    const inUse = await Project.findOne({ team: req.params.id });
    if (inUse) return res.status(400).json({ success: false, message: 'Cannot delete a team assigned to a project.' });
    await Team.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Team deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* Employee: view projects they are assigned to (as a member, manager, or via
   their team) — this is what powers the "Projects" nav item for employees.
   Must be declared before '/projects/:id'-style routes are reached by Express,
   but since this is a literal '/projects/my' segment it never collides with
   '/projects/:id' patterns (more specific path wins in Express routing). */
router.get('/projects/my', protect, async (req, res) => {
  try {
    if (req.userType !== 'employee') return res.status(403).json({ success: false, message: 'Employees only.' });

    // Find any team the employee belongs to (as lead or member) so projects
    // assigned to that team also surface for them.
    const myTeams = await Team.find({ $or: [{ teamLead: req.user._id }, { members: req.user._id }] }).select('_id');
    const teamIds = myTeams.map(t => t._id);

    const data = await Project.find({
      $or: [{ members: req.user._id }, { manager: req.user._id }, { team: { $in: teamIds } }]
    })
      .populate('manager', 'name employeeId department')
      .populate('team', 'name department')
      .populate({ path: 'team', populate: { path: 'members', select: 'name employeeId department' } })
      .populate('members', 'name employeeId department')
      .sort({ createdAt: -1 });

    const ids = data.map(p => p._id);
    const counts = await Task.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } }
    ]);
    const taskMap = {};
    counts.forEach(c => {
      const pid = c._id.project.toString();
      if (!taskMap[pid]) taskMap[pid] = { total: 0, done: 0 };
      taskMap[pid].total += c.count;
      if (c._id.status === 'done') taskMap[pid].done += c.count;
    });
    const out = data.map(p => ({ ...p.toObject(), taskStats: taskMap[p._id.toString()] || { total: 0, done: 0 } }));
    res.json({ success: true, data: out });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Projects ───────────────────────────────────────── */
router.get('/projects', protect, adminOnly, async (req, res) => {
  try {
    const q = {};
    if (req.query.status) q.status = req.query.status;
    const data = await Project.find(q)
      .populate('manager','name employeeId department')
      .populate('team','name')
      .populate('members','name employeeId')
      .sort({ createdAt: -1 });
    // attach task counts
    const ids = data.map(p => p._id);
    const counts = await Task.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } }
    ]);
    const taskMap = {};
    counts.forEach(c => {
      const pid = c._id.project.toString();
      if (!taskMap[pid]) taskMap[pid] = { total: 0, done: 0 };
      taskMap[pid].total += c.count;
      if (c._id.status === 'done') taskMap[pid].done += c.count;
    });
    const out = data.map(p => ({ ...p.toObject(), taskStats: taskMap[p._id.toString()] || { total: 0, done: 0 } }));
    res.json({ success: true, data: out });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/projects', protect, adminOnly, async (req, res) => {
  try {
    const { name, client, description, startDate, endDate, budget, manager, team, members, status } = req.body;
    if (!name) return res.status(400).json({ success: false, message: 'Project name required.' });
    const p = await Project.create({
      name, client, description,
      startDate: startDate ? new Date(startDate) : null,
      endDate: endDate ? new Date(endDate) : null,
      budget: Number(budget) || 0,
      manager: manager || null, team: team || null, members: members || [],
      status: status || 'planning', createdBy: req.user._id
    });
    await p.populate([{ path: 'manager', select: 'name employeeId' }, { path: 'team', select: 'name' }, { path: 'members', select: 'name employeeId' }]);
    res.status(201).json({ success: true, data: p, message: 'Project created.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.put('/projects/:id', protect, adminOnly, async (req, res) => {
  try {
    const { name, client, description, startDate, endDate, budget, manager, team, members, status } = req.body;
    const update = {};
    if (name !== undefined) update.name = name;
    if (client !== undefined) update.client = client;
    if (description !== undefined) update.description = description;
    if (startDate !== undefined) update.startDate = startDate ? new Date(startDate) : null;
    if (endDate !== undefined) update.endDate = endDate ? new Date(endDate) : null;
    if (budget !== undefined) update.budget = Number(budget) || 0;
    if (manager !== undefined) update.manager = manager || null;
    if (team !== undefined) update.team = team || null;
    if (members !== undefined) update.members = members;
    if (status !== undefined) update.status = status;
    const p = await Project.findByIdAndUpdate(req.params.id, update, { new: true })
      .populate('manager','name employeeId').populate('team','name').populate('members','name employeeId');
    if (!p) return res.status(404).json({ success: false, message: 'Project not found.' });
    res.json({ success: true, data: p, message: 'Project updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/projects/:id', protect, adminOnly, async (req, res) => {
  try {
    await Task.deleteMany({ project: req.params.id });
    await Project.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Project and its tasks deleted.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

/* ── Tasks ──────────────────────────────────────────── */
router.get('/tasks', protect, async (req, res) => {
  try {
    const q = {};
    if (req.query.project) q.project = req.query.project;
    if (req.query.status)  q.status  = req.query.status;
    // employees only see their own tasks
    if (req.userType === 'employee') q.assignedTo = req.user._id;
    if (req.query.assignedTo && req.userType === 'admin') q.assignedTo = req.query.assignedTo;
    const data = await Task.find(q).populate('project','name status').populate('assignedTo','name employeeId').populate('assignedBy','name').sort({ dueDate: 1, createdAt: -1 });
    res.json({ success: true, data });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.post('/tasks', protect, adminOnly, async (req, res) => {
  try {
    const { project, title, description, assignedTo, priority, dueDate, status } = req.body;
    if (!project || !title) return res.status(400).json({ success: false, message: 'Project and title required.' });
    const t = await Task.create({
      project, title, description, assignedTo: assignedTo || null,
      priority: priority || 'medium', dueDate: dueDate ? new Date(dueDate) : null,
      status: status || 'todo', assignedBy: req.user._id
    });
    await t.populate([{ path: 'project', select: 'name' }, { path: 'assignedTo', select: 'name employeeId' }]);
    res.status(201).json({ success: true, data: t, message: 'Task assigned.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Update task (admin can edit everything, employee can only update status of own task)
router.put('/tasks/:id', protect, async (req, res) => {
  try {
    const t = await Task.findById(req.params.id);
    if (!t) return res.status(404).json({ success: false, message: 'Task not found.' });

    if (req.userType === 'employee') {
      if (t.assignedTo?.toString() !== req.user._id.toString())
        return res.status(403).json({ success: false, message: 'Not your task.' });
      if (req.body.status) t.status = req.body.status;
    } else {
      const { title, description, assignedTo, priority, dueDate, status } = req.body;
      if (title !== undefined) t.title = title;
      if (description !== undefined) t.description = description;
      if (assignedTo !== undefined) t.assignedTo = assignedTo || null;
      if (priority !== undefined) t.priority = priority;
      if (dueDate !== undefined) t.dueDate = dueDate ? new Date(dueDate) : null;
      if (status !== undefined) t.status = status;
    }
    await t.save();
    await t.populate([{ path: 'project', select: 'name' }, { path: 'assignedTo', select: 'name employeeId' }]);
    res.json({ success: true, data: t, message: 'Task updated.' });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

router.delete('/tasks/:id', protect, adminOnly, async (req, res) => {
  try { await Task.findByIdAndDelete(req.params.id); res.json({ success: true, message: 'Task deleted.' }); }
  catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

module.exports = router;
