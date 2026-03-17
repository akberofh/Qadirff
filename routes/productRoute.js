import express from "express";
import { fileURLToPath } from 'url';
import path from 'path';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
import { userControlAuth, adminControlAuth } from "../middleware/authMiddleware.js";
import {upload, uploadToLocal, uploadProductWithOriginalName, uploadToLocalProduct } from "../middleware/uploadMiddleware.js";
import multer from 'multer';

const uploadProduct = multer({
 storage:  multer.diskStorage({
  destination: path.join(__dirname, '../products'),
  filename: (req, file, cb) => {
    cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
  }
})
});
import { addUserProduct, deleteUserProduct, getUserProduct,updateStock,confirmCart, updatePaymentStatus, updateProduct, deleteProductPhoto } from "../controllers/productController.js";
import ConfirmedCart from '../models/confirmedCartModel.js';




const router = express.Router();

router.post('/', userControlAuth,uploadProduct.single('photo'), uploadToLocal('products'),addUserProduct);
router.get('/', userControlAuth, getUserProduct);
router.put('/update/:id', userControlAuth, adminControlAuth, uploadProductWithOriginalName.array('photo'), uploadToLocalProduct('products'), updateProduct);
router.put('/stock/:productId', userControlAuth,updateStock);
router.delete('/:id', userControlAuth, deleteUserProduct);
router.post('/confirm', userControlAuth, confirmCart);
router.post('/payment', userControlAuth, updatePaymentStatus);
router.delete('/:id/photo', userControlAuth, adminControlAuth, deleteProductPhoto);

router.get('/payment/:confirmedCartId', async (req, res) => {
  const { confirmedCartId } = req.params;
  const confirmedCart = await ConfirmedCart.findById(confirmedCartId);
  if (!confirmedCart) return res.status(404).json({ error: "Cart not found" });

  // confirmedCart.products sadece onaylanan ürünleri içermeli
  res.json({ products: confirmedCart.products });
});

// New route for product image upload with original name
router.post('/upload-image',   uploadProductWithOriginalName.array('photo'), uploadToLocalProduct('products'), (req, res) => {
  try {
    // Returns uploaded file URLs
    if (req.fileUrls) {
      res.status(200).json({ imageUrls: req.fileUrls });
    } else if (req.fileUrl) {
      res.status(200).json({ imageUrl: req.fileUrl });
    } else {
      res.status(400).json({ error: 'No file uploaded' });
    }
  } catch (error) {
    console.error('Image upload error:', error);
    res.status(500).json({ error: 'Image upload failed' });
  }
});

export default router;
