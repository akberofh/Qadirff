import express from 'express';

import path from 'path';
import fs from 'fs';
import {
  getUser,
  authUser,
  registerUser,
  logoutUser,
  updateUserProfile,
  getUserProfile,
  getUserByReferralCode,
  getUserByReferralCodee,
  getReferralLinkOwner,
  getReferredBy,
  createSystemSettings,
  getReferralStats,
  getUserSalary,
  getUserById,
  resetAllUserPayments,
  getUserFinancialStats,
  verifyPaidUsers,
} from '../controllers/userController.js';
import { adminControlAuth, adminOrAdministratorAuth, userControlAuth } from '../middleware/authMiddleware.js';
import { profileUpload, uploadToLocal } from '../middleware/uploadMiddleware.js';
import User from '../models/userModel.js';
import bcrypt from 'bcryptjs';
import { uploadProfileImage } from '../controllers/profileImageController.js';
import { getManeSummary } from './qazancRouter.js';
import { getMineSummary } from './hesabatRouter.js';


const router = express.Router();


router.get('/byId/:user_id', getUserById);
// Eğer şifre güncellemesi varsa import etmeyi unutma
// User ve diğer middleware importların burada...

router.put(
  '/update/:id',
  userControlAuth,
  adminControlAuth,
  profileUpload.single('photo'), // Sadece Multer middleware'i kalsın, uploadProfileImage'i kaldır.
  async (req, res) => {
    try {
      const {
        name, email, payment, password, referralLinkOwner,
        isVerified, phone, faze, gender, card, referredBy
      } = req.body;

      const userRole = req.user.userType;
      const userIdToUpdate = req.params.id; // Güncellenecek kullanıcının ID'si

      // 1. Güncellenecek kullanıcıyı veritabanından bul (Eski resmi silmek için lazım)
      const userToUpdate = await User.findById(userIdToUpdate);
      if (!userToUpdate) {
        return res.status(404).json({ success: false, message: 'Kullanıcı bulunamadı' });
      }

      let updatedData = {};

      if (userRole === 'admin') {
        updatedData = {
          name, email, payment, referralLinkOwner, isVerified,
          phone, faze, gender, card, referredBy
        };

        // --- RESİM YÜKLEME MANTIĞI BURADA ---
        if (req.file) {
          const filename = req.file.filename;
          const imageUrl = `${req.protocol}://${req.get('host')}/profiles/${filename}`;

          // Eski fotoğrafı silme işlemi
          if (userToUpdate.photo) {
            const oldFilename = path.basename(userToUpdate.photo);
            // Eğer yeni yüklenen dosya ismi ile eski aynı değilse sil (çakışma kontrolü)
            if (oldFilename !== filename) {
              const oldPath = path.join(path.resolve(), 'profiles', oldFilename);
              if (fs.existsSync(oldPath)) {
                try {
                  fs.unlinkSync(oldPath);
                } catch (err) {
                  console.error("Eski dosya silinirken hata:", err);
                }
              }
            }
          }

          // Yeni fotoğraf URL'ini güncelleme verisine ekle
          updatedData.photo = imageUrl;
        }
        // -------------------------------------

        if (password && password.trim() !== '') {
          const hashedPassword = await bcrypt.hash(password, 10);
          updatedData.password = hashedPassword;
        }

      } else if (userRole === 'adminstrator') {
        updatedData = { payment, isVerified };
      }

      // Gereksiz boş alanları temizle
      Object.keys(updatedData).forEach(key => {
        if (updatedData[key] === undefined || updatedData[key] === '') {
          delete updatedData[key];
        }
      });

      // Veritabanını güncelle
      const updatedUser = await User.findByIdAndUpdate(
        userIdToUpdate,
        updatedData,
        { new: true }
      );

      res.json({ success: true, updatedUser });

    } catch (error) {
      console.error('Güncelleme hatası:', error);
      res.status(500).json({ success: false, message: 'Sunucu hatası' });
    }
  }
);


router.delete('/delete/:id', userControlAuth, adminControlAuth, async (req, res) => {
  const { id } = req.params;

  try {
    const deletedProduct = await User.findByIdAndDelete(id);

    if (!deletedProduct) {
      return res.status(404).json({ message: 'Məhsul tapılmadı.' });
    }

    res.status(200).json({ message: 'Məhsul uğurla silindi.' });
  } catch (error) {
    res.status(500).json({ message: 'Silinmə zamanı xəta baş verdi.', error });
  }
});

router.get("/get-link-owner/:referralCode", getReferralLinkOwner);

router.get('/salary/:referralCode', getUserSalary);




router.get('/referral-stats/:referralCode', getReferralStats);


router.get("/referredBykod/:referralCode", getReferredBy);


router.post('/register', profileUpload.single('photo'), uploadToLocal('profiles'), registerUser);


router.post('/auth', authUser);


router.get('/admin/:referralCode', getUserByReferralCode);


router.get('/user/:referralCode', getUserByReferralCodee);


router.post("/system-settings", userControlAuth, adminControlAuth, createSystemSettings);


router.post('/logout', logoutUser);


router.get('/financial-stats', getUserFinancialStats);
router.get('/mane/summary', getManeSummary);
router.get('/mine/summary', getMineSummary);




router.get('/refCode/:referralCode', async (req, res) => {
  try {
    const referralCode = req.params.referralCode;

    if (!referralCode) {
      return res.status(400).json({ message: 'Referral code is required' });
    }

    const referredUsers = await User.find({ referralLinkOwner: referralCode });

    res.json({ referredUsers });
  } catch (error) {
    res.status(500).json({ message: 'Server error', error });
  }
});

router.get('/getuser/:id', async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'İstifadəçi tapılmadı' });

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: 'Server xətası' });
  }
});

router
  .route('/admin/reset-all-payments')
  .put(userControlAuth, adminControlAuth, resetAllUserPayments);



router
  .route('/admin/reset-verifyPaidUsers')
  .put(userControlAuth, adminControlAuth, verifyPaidUsers);

router.get('/', getUser);

router.post('/profile/uploadImage', userControlAuth, profileUpload.single('profileImage'), uploadProfileImage)

router
  .route('/profile')
  .get(userControlAuth, getUserProfile)
  .put(userControlAuth, profileUpload.single('photo'), uploadToLocal('profiles'), updateUserProfile);

export default router;
