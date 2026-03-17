import multer from 'multer';
import { fileURLToPath } from 'url';
import path from 'path';
import fs from 'fs';
import os from 'os';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const profilePhotoDir = path.join(__dirname, '..', 'profiles');
const categoryPhotoDir = path.join(__dirname, '..', 'categories');
const allowedExtensions = ['.png', '.jpg', '.jpeg', '.gif'];

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  if (!allowedExtensions.includes(ext)) {
    return cb(new Error('Geçersiz dosya formatı! Sadece PNG, JPG, JPEG ve GIF kabul edilir.'), false);
  }
  cb(null, true);
};

const profileStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(profilePhotoDir)) {
      fs.mkdirSync(profilePhotoDir, { recursive: true });
    }
    cb(null, profilePhotoDir);
  },
  filename: (req, file, cb) => {
    let username = req.user?.name || req.body.name || 'profile';
    username = username.replace(/[^a-zA-Z0-9_-]/g, '');
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${username}${ext}`);
  }
});

// Define storage for product images
const productStorage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'products'),
  filename: (req, file, cb) => {
    cb(null, file.fieldname + '-' + Date.now() + path.extname(file.originalname));
  }
});

const storage = multer.memoryStorage();

// Use memoryStorage for generic upload (not for images to disk)
const upload = multer({
    storage: storage,
    fileFilter: fileFilter,
    limits: { fileSize: 60 * 1024 * 1024 },  
});
// Use diskStorage for profile images
export const profileUpload = multer({ storage: profileStorage, fileFilter, limits: { fileSize: 2 * 1024 * 1024 } });

// Use diskStorage for category images
const categoryStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(categoryPhotoDir)) {
      fs.mkdirSync(categoryPhotoDir, { recursive: true });
    }
    cb(null, categoryPhotoDir);
  },
  filename: (req, file, cb) => {
    let categoryName = req.body.title || 'category';
    categoryName = categoryName.replace(/[^a-zA-Z0-9_-]/g, '');
    const ext = path.extname(file.originalname).toLowerCase();
    const randomStr = crypto.randomBytes(6).toString('hex');
    cb(null, `${categoryName}-${randomStr}${ext}`);
  }
});

export const categoryUpload = multer({
  storage: categoryStorage,
  fileFilter: fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit for category images
});

// Use diskStorage for product images
const uploadProduct = multer({
    storage: productStorage,
    fileFilter: fileFilter,
    limits: { fileSize: 60 * 1024 * 1024 },
});

// New: diskStorage for product images with original name
const productPhotoDir = path.join(__dirname, '..', 'products');
const productStorageWithOriginalName = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!fs.existsSync(productPhotoDir)) {
      fs.mkdirSync(productPhotoDir, { recursive: true });
    }
    cb(null, productPhotoDir);
  },
  filename: (req, file, cb) => {
    console.log('file.originalname:', file.originalname); // DEBUG LOG
    let originalName = file.originalname ? file.originalname.split('.')[0] : 'product';
    originalName = originalName.replace(/[^a-zA-Z0-9_-]/g, '');
    const ext = path.extname(file.originalname).toLowerCase();
    const randomStr = crypto.randomBytes(6).toString('hex');
    cb(null, `${originalName}-${randomStr}${ext}`);
  }
});

const uploadProductWithOriginalName = multer({
  storage: productStorageWithOriginalName,
  fileFilter: fileFilter,
  limits: { fileSize: 60 * 1024 * 1024 },
});

const uploadToLocal = (folderName) => async (req, res, next) => {
  try {
    const files = req.files || (req.file ? [req.file] : []);
    if (files.length === 0) return next();

    // For profile images, delete old image if exists
    if (folderName === 'profiles' && req.user && req.user.photo) {
      const oldPhotoUrl = req.user.photo;
      const filename = oldPhotoUrl.substring(oldPhotoUrl.lastIndexOf('/') + 1);
      const oldImagePath = path.join(__dirname, '..', 'profiles', filename);
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }

    // For category images, delete old image if exists
    if (folderName === 'categories' && req.body.oldPhoto) {
      const oldPhotoUrl = req.body.oldPhoto;
      const filename = oldPhotoUrl.substring(oldPhotoUrl.lastIndexOf('/') + 1);
      const oldImagePath = path.join(__dirname, '..', 'categories', filename);
      if (fs.existsSync(oldImagePath)) {
        fs.unlinkSync(oldImagePath);
      }
    }

    const interfaces = os.networkInterfaces();
    let localIpAddress = '';
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIpAddress = iface.address;
          break;
        }
      }
      if (localIpAddress) {
        break;
      }
    }
    let baseUrl = `http://${localIpAddress}:8000`;
    if (req.headers.host && !req.headers.host.includes("localhost")) {
        baseUrl = `http://${req.headers.host}`;
    }
    const uploadedUrls = files.map((file) => {
        if (folderName === 'profiles'){
          let username = req.body.name || (req.user && req.user.name) || 'profile';
          username = username.replace(/[^a-zA-Z0-9_-]/g, '');
          return `${baseUrl}/backendtest_9/profiles/${username + path.extname(file.originalname)}`;
        } else if (folderName === 'categories') {
          return `${baseUrl}/backendtest_9/categories/${file.filename}`;
        } else {
          return `${baseUrl}/backendtest_9/products/${file.filename}`;
        }
    });
    if (req.file) {
      req.fileUrl = uploadedUrls[0];
    } else {
      req.fileUrls = uploadedUrls;
    }
    next();
  } catch (error) {
    console.error('File Upload Error:', error);
    res.status(500).send("File upload error: " + error.message);
  }
};

const uploadToLocalProduct = (folderName) => async (req, res, next) => {
  try {
    const files = req.files || (req.file ? [req.file] : []);
    if (files.length === 0) return next();

    const interfaces = os.networkInterfaces();
    let localIpAddress = '';
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name]) {
        if (iface.family === 'IPv4' && !iface.internal) {
          localIpAddress = iface.address;
          break;
        }
      }
      if (localIpAddress) {
        break;
      }
    }
    let baseUrl = `http://${localIpAddress}:8000`;
    if (req.headers.host && !req.headers.host.includes("localhost")) {
        baseUrl = `http://${req.headers.host}`;
    }
    const uploadedUrls = files.map((file) => {
      return `${baseUrl}/backendtest_9/products/${file.filename}`;
    });
    if (req.file) {
      req.fileUrl = uploadedUrls[0];
    } else {
      req.fileUrls = uploadedUrls;
    }
    next();
  } catch (error) {
    console.error('File Upload Error:', error);
    res.status(500).send("File upload error: " + error.message);
  }
};

export {
  upload,
  uploadProduct,
  uploadToLocal,
  uploadProductWithOriginalName,
  uploadToLocalProduct
};


