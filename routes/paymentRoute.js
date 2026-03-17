import express from 'express'
import{ upload,  uploadToLocal } from '../middleware/uploadMiddleware.js'
import { deleteById,  getByIdQolbaq, getQolbaq, qolbaqAdd } from '../controllers/paymentController.js'
import {  adminControlAuth, userControlAuth } from '../middleware/authMiddleware.js'

const router = express.Router()


router.get('/paymentId/:confirmedCartId', userControlAuth,  getQolbaq)

router.get('/id/:id', userControlAuth , adminControlAuth,  getByIdQolbaq)


router.post('/', upload.single('photo'), uploadToLocal('payments'), userControlAuth,   qolbaqAdd)


router.delete('/:id', userControlAuth, adminControlAuth,   deleteById)


export default router