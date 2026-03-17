import express from 'express'
import {upload, uploadToLocal } from '../middleware/uploadMiddleware.js'
import { deleteById, getByCategoryQolbaq, getByIdQolbaq, getQolbaq, qolbaqAdd, qolbaqUpdate, deleteQolbaqPhoto } from '../controllers/qolbaqController.js'
import {  adminControlAuth, userControlAuth } from '../middleware/authMiddleware.js'

const router = express.Router()


router.get('/catagory/:catagory/:userId?', getByCategoryQolbaq)

router.post('/',  userControlAuth , adminControlAuth , upload.array('photo'), uploadToLocal('qolbaq'), qolbaqAdd)

router.post('/json', userControlAuth, adminControlAuth, qolbaqAdd);

router.get('/id/:id/:userId?', getByIdQolbaq)

router.delete('/:id', userControlAuth, adminControlAuth, deleteById)

router.put('/:id', userControlAuth, adminControlAuth, upload.array('photo'), uploadToLocal('qolbaq'),  qolbaqUpdate);

router.patch('/:id', (req, res) => {
    res.json({msg: 'update metod'})
})

router.delete('/:id/photo', userControlAuth, adminControlAuth, deleteQolbaqPhoto);

// Dynamic route must be last
router.get('/:userId?', getQolbaq)

export default router