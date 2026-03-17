import express from 'express'
import {upload, uploadProductWithOriginalName, uploadToLocal, uploadToLocalProduct } from '../middleware/uploadMiddleware.js'
import { deleteById, deletePaginationPhoto, getByIdPagination, getPagination, getUserPagination, paginationAdd, updatePagination } from '../controllers/pagination.js'
import {  adminControlAuth, adminOrAdministratorAuth, userControlAuth } from '../middleware/authMiddleware.js'

const router = express.Router()



router.post('/',  userControlAuth ,  upload.array('photo'), uploadToLocal('products'), paginationAdd)

router.post('/json', userControlAuth,  paginationAdd);

router.get('/id/:id',  getByIdPagination)


router.put('/update/id/:id', userControlAuth, adminControlAuth, uploadProductWithOriginalName.array('photo'), uploadToLocalProduct('products'),  updatePagination)


router.get('/id/user/:userId?', userControlAuth, getUserPagination)

router.delete('/:id', userControlAuth,  deleteById)


router.patch('/:id', (req, res) => {
    res.json({msg: 'update metod'})
})

router.delete('/:id/photo', userControlAuth,  deletePaginationPhoto);

// Dynamic route must be last
router.get('/getpagenations', getPagination)

export default router