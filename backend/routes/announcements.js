const express = require('express');
const router  = express.Router();
const { Announcement } = require('../models/Models');
const { protect, adminOnly } = require('../middleware/auth');

router.get('/',    protect, async (req,res)=>{ try{ const d=await Announcement.find().populate('createdBy','name role').sort({createdAt:-1}); res.json({success:true,data:d}); }catch(e){res.status(500).json({success:false,message:e.message});}});
router.post('/',   protect, adminOnly, async (req,res)=>{ try{ const{title,message,category,priority,target}=req.body; if(!title||!message)return res.status(400).json({success:false,message:'Title and message required.'}); const d=await Announcement.create({title,message,category,priority,target,createdBy:req.user._id}); res.status(201).json({success:true,data:d,message:'Posted!'}); }catch(e){res.status(500).json({success:false,message:e.message});}});
router.delete('/:id', protect, adminOnly, async (req,res)=>{ try{ await Announcement.findByIdAndDelete(req.params.id); res.json({success:true,message:'Deleted.'}); }catch(e){res.status(500).json({success:false,message:e.message});}});
module.exports = router;
