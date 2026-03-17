import express from "express";
import {upload, uploadToLocal } from "../middleware/uploadMiddleware.js";
import { catagoryAd, catagoryUpdate, deleteById, getCatagory } from "../controllers/catagoryController.js";
import {  adminControlAuth, userControlAuth } from "../middleware/authMiddleware.js";



const router = express.Router();

router.get('/', getCatagory)
router.post('/', userControlAuth, adminControlAuth , upload.single('photo'), uploadToLocal('categorie') , catagoryAd);
router.put('/:id', userControlAuth ,adminControlAuth , upload.single('photo'), uploadToLocal('categries'), catagoryUpdate);

router.delete('/:id', userControlAuth , adminControlAuth,  deleteById);

export default router;
