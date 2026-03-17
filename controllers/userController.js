import User from "../models/userModel.js";
import generateToken from "../utils/generateToken.js";
import { fileURLToPath } from "url";
import path from "path";
import fs from 'fs'
import Blacklist from "../middleware/blackList.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function generateReferralCode() {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

console.log(generateReferralCode());


const authUser = async (req, res) => {
  try {
    const { email, password, referralCode } = req.body;
    const user = await User.findOne({
      $or: [{ email }, { referralCode }]
    });

    const referralLink = `https://unitywomen.az/register?referral=${user.referralCode}`;

    if (user && (await user.parolaKontrol(password))) {
      generateToken(res, user._id);
      res.status(201).json({
        _id: user._id,
        name: user.name,
        photo: user.photo,
        finCode: user.finCode,
        card: user.card,
        email: user.email,
        gender: user.gender,
        faze: user.faze,
        phone: user.phone,
        payment: user.payment,
        userType: user.userType,
        referralCode: user.referralCode,
        referredBy: user.referredBy,
        referralLink,
        referralChain: user.referralChain,
        referralLinkOwner: user.referralLinkOwner,
      });
    } else {
      res.status(400).json({ message: 'Email ya da parola hatalı' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const registerUser = async (req, res) => {
  try {
    const { name, email, faze, maze, phone, password, referralCode: referredBy, userType, adminKey, gender, card, finCode, referralLinkOwner, registrationKey } = req.body;

    if (process.env.REGISTRATION_KEY && registrationKey !== process.env.REGISTRATION_KEY) {
      return res.status(403).json({ message: "Geçersiz kayıt anahtarı." });
    }

    if (!gender || !['kişi', 'qadın'].includes(gender.toLowerCase())) {
      return res.status(400).json({ message: "Geçerli bir cinsiyet seçimi yapınız (kişi veya qadın)." });
    }

    let referralCode = generateReferralCode();

    // Referans kodunun benzersizliğini kontrol et
    let existingCode = await User.findOne({ referralCode });
    while (existingCode) {
      referralCode = generateReferralCode();
      existingCode = await User.findOne({ referralCode });
    }

    let referralChain = [];

    if (referredBy) {
      const referrer = await User.findOne({ referralCode: referredBy });
      if (!referrer) {
        return res.status(400).json({ message: "Geçersiz referral kodu" });
      }

      const referredUsersCount = await User.countDocuments({ referredBy });

      if (referredUsersCount >= 2) {
        return res.status(400).json({ message: "Bu referral koduyla maksimum 2 kullanıcı kayıt olabilir. Lütfen başka bir referral kodu giriniz." });
      }

      referralChain = [...referrer.referralChain, referredBy];
    }


    let photo = '';
    if (req.file && req.fileUrl) {
      photo = req.fileUrl;
    }

    const phoneExists = await User.findOne({ phone });
    if (phoneExists) {
      return res.status(400).json({ message: "Bu telefon nömrəsi artıq qeydiyyatdan keçib. Xahiş edirik, fərqli bir telefon nömrəsi istifadə edin." });
    }

    const referralCodeExists = await User.findOne({ referralCode });
    if (referralCodeExists) {
      return res.status(400).json({ message: "Bu referral kodu artıq istifadə olunub. Xahiş edirik, fərqli bir kod istifadə edin." });
    }

    const finCodeExists = await User.findOne({ finCode });
    if (finCodeExists) {
      return res.status(400).json({ message: "Bu finkod artıq qeydiyyatdan keçib. Xahiş edirik, fərqli bir finkod istifadə edin." });
    }

    const userExists = await User.findOne({ email });
    if (userExists) {
      return res.status(400).json({ message: "Bu email artıq qeydiyyatdan keçib. Xahiş edirik, fərqli bir email istifadə edin." });
    }

    if (userType === 'admin') {
      if (!adminKey || adminKey !== process.env.ADMIN_KEY) {
        return res.status(403).json({ message: "Admin kaydı için geçersiz anahtar" });
      }
    }

    const verificationToken = Math.floor(100000 + Math.random() * 900000).toString();

    const user = await User.create({
      name,
      email,
      photo,
      phone,
      faze,
      maze,
      card,
      finCode,
      referralCode,
      referralChain,
      referralLinkOwner,
      referredBy,
      gender: gender.toLowerCase(),
      password,
      userType,
      verificationToken,
      verificationTokenExpiresAt: Date.now() + 24 * 60 * 60 * 1000,
    });


    if (user) {
      generateToken(res, user._id);

      const referralLink = `https://unitywomen.az/register?referral=${referralCode}`;

      res.status(201).json({
        _id: user._id,
        email: user.email,
        photo: user.photo,
        phone: user.phone,
        payment: user.payment,
        faze: user.faze,
        finCode: user.finCode,
        card: user.card,
        maze: user.maze,
        referralCode: user.referralCode,
        name: user.name,
        userType: user.userType,
        gender: user.gender,
        verificationToken: user.verificationToken,
        referralLink,
        isVerified: user.isVerified,
        payment: user.payment,
        referralChain: user.referralChain,
        referralLinkOwner: user.referralLinkOwner,
      });
    } else {
      res.status(400).json({ message: "User not added" });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getReferralLinkOwner = async (req, res) => {
  try {
    const { referralCode } = req.params;

    // Bu referralCode'a sahip kullanıcıyı bul
    const user = await User.findOne({ referralCode });

    if (!user) {
      return res.status(404).json({ message: "Kullanıcı bulunamadı" });
    }

    // Eğer referralLinkOwner boşsa, doğrudan kayıt olmuş demektir
    if (!user.referralLinkOwner) {
      return res.status(200).json({ message: "Bu kullanıcı doğrudan kayıt olmuş, bir davetçi yok." });
    }

    // referralLinkOwner referralCode’una sahip kullanıcıyı bul
    const trueReferrer = await User.findOne({ referralCode: user.referralLinkOwner });

    if (!trueReferrer) {
      return res.status(404).json({ message: "Asıl davetçi bulunamadı" });
    }

    // Başarıyla bulunan asıl davetçiyi dön
    res.json({
      referrerName: trueReferrer.name,
      referrerEmail: trueReferrer.email,
      referrerPhoto: trueReferrer.photo,
      referrerReferralCode: trueReferrer.referralCode
    });

  } catch (error) {
    console.error("Asıl davetçi alınamadı:", error);
    res.status(500).json({ message: "Sunucu hatası" });
  }
};



const logoutUser = async (req, res) => {
  try {
    res.cookie('jwt', '', {
      httpOnly: true,
      expires: new Date(0),
    });
    res.status(200).json({ message: 'Çıkış Yapıldı' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const getUserProfile = async (req, res) => {
  try {
    if (req.user) {
      res.json({
        _id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        photo: req.user.photo,
        userType: req.user.userType
      });
    } else {
      res.status(404).json({ message: 'Kullanıcı Bulunamadı' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    if (user) {
      user.card = req.body.card || user.card;
      if (req.file) {

        // Delete old profile picture if exists
        if (user.photo) {
          const filename = user.photo.substring(user.photo.lastIndexOf('/') + 1);
          const oldImagePath = path.join(__dirname, '..', 'profiles', filename);
          fs.unlink(oldImagePath, (err) => {
            if (err) {
              console.error("Error deleting old profile picture:", err);
            }
          });
        }


        user.photo = req.fileUrl;

        if (!user.photo) {
          return res.status(500).json({ message: "Fotoğraf yüklenirken bir hata oluştu." });
        }
      }



      const updatedUser = await user.save();

      res.json({
        _id: updatedUser._id,
        name: updatedUser.name,
        photo: updatedUser.photo,
        finCode: updatedUser.finCode,
        card: updatedUser.card,
        email: updatedUser.email,
        gender: updatedUser.gender,
        faze: updatedUser.faze,
        phone: updatedUser.phone,
        payment: updatedUser.payment,
        userType: updatedUser.userType,
        referralCode: updatedUser.referralCode,
        referredBy: updatedUser.referredBy,
        referralLink: user.referralLink,
        referralChain: updatedUser.referralChain,
        referralLinkOwner: updatedUser.referralLinkOwner,
      });
    } else {
      res.status(404).json({ message: 'Kullanıcı Bulunamadı' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getUserById = async (req, res) => {
  try {
    const user = await User.findById(req.params.user_id);
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(user);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const getUser = async (req, res) => {
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 500;

  try {
    const skip = (page - 1) * limit;
    const total = await User.countDocuments();
    const allUsers = await User.find().skip(skip).limit(limit);

    res.json({
      allUsers,
      currentPage: page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// userController.js faylasının YUXARISINA əlavə edin (və ya User modelini import etdiyiniz yerə)
// import User from "../models/userModel.js"; 
// (Bu import sizdə artıq olmalıdır)

// === YENİ FUNKSİYA ===
// Bu funksiya YALNIZ maliyyə statistikalarını hesablayır
export const getUserFinancialStats = async (req, res) => {
  try {
    const stats = await User.aggregate([
      // Addım 1: Yalnız ödəniş etmiş istifadəçiləri filtrlə
      {
        $match: { payment: true }
      },
      // Addım 2: Bütün filtrlənmiş sənədləri bir qrupda cəmlə
      {
        $group: {
          _id: null, // Bütün nəticələri bir sənədə topla
          paidUsersCount: { $sum: 1 }, // Ödəniş edən istifadəçiləri say
          systemProfit: { $sum: { $ifNull: ["$dailyEarnings", 0] } } // Bütün dailyEarnings cəmlə
        }
      },
      // Addım 3: Yekun nəticəni formatla
      {
        $project: {
          _id: 0, // _id sahəsini gizlət
          paidUsersCount: 1,
          systemProfit: 1,
          // Asıl Gəliri (Brüt) birbaşa serverdə hesabla
          grossRevenue: { $multiply: ["$paidUsersCount", 12] }
        }
      }
    ]);

    // Əgər heç ödənişli istifadəçi tapılmasa (stats massivi boş olacaq)
    if (stats.length === 0) {
      return res.json({
        paidUsersCount: 0,
        systemProfit: 0,
        grossRevenue: 0
      });
    }

    // Nəticəni (massivin ilk elementini) qaytar
    res.json(stats[0]);

  } catch (error) {
    console.error("Maliyyə statistikası hesablanarkən xəta:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

// ... sizin köhnə getUser funksiyanız burada qalır ...
// const getUser = async (req, res) => { ... }

const selectedFieldss = '_id name referralCode referredBy creadeAt phone email payment faze';



const getUserByReferralCodee = async (req, res) => {
  try {
    const { referralCode } = req.params;

    // Kullanıcıyı ve onun referral zincirini al
    const users = await User.find({ referralChain: referralCode })
      .select(selectedFieldss) // Sadece gerekli alanları çek
      .lean();;  // referralChain'deki tüm kullanıcıları getir

    if (users.length === 0) {
      return res.status(404).json({ message: "Bu referans kodu ile kayıtlı kullanıcı bulunamadı" });
    }

    res.json({
      count: users.length,
      users
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const selectedFields = '_id name referralCode phone email creadeAt referredBy payment faze';

const getUserByReferralCode = async (req, res) => {
  try {
    const { referralCode } = req.params;

    const users = await User.find({ referredBy: referralCode })
      .select(selectedFields) // Sadece gerekli alanları çek
      .lean(); const owner = await User.findOne({ referralCode });

    res.json({
      count: users.length,
      owner: owner ? { name: owner.name, email: owner.email } : null,
      users
    });

  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};




const getReferredBy = async (req, res) => {
  try {
    const { referralCode } = req.params;

    // Bu referralCode'a sahip kullanıcıyı bul
    const user = await User.findOne({ referralCode });

    if (!user) {
      return res.status(404).json({ message: "Kullanıcı bulunamadı" });
    }

    // Eğer referralLinkOwner boşsa, doğrudan kayıt olmuş demektir
    if (!user.referredBy) {
      return res.status(200).json({ message: "Bu kullanıcı doğrudan kayıt olmuş, bir davetçi yok." });
    }

    // referralLinkOwner referralCode’una sahip kullanıcıyı bul
    const trueReferrer = await User.findOne({ referralCode: user.referredBy });

    if (!trueReferrer) {
      return res.status(404).json({ message: "Asıl davetçi bulunamadı" });
    }

    // Başarıyla bulunan asıl davetçiyi dön
    res.json({
      referrerName: trueReferrer.name,
      referrerEmail: trueReferrer.email,
      referrerPhoto: trueReferrer.photo,
      referrerReferralCode: trueReferrer.referralCode
    });

  } catch (error) {
    console.error("Asıl davetçi alınamadı:", error);
    res.status(500).json({ message: "Sunucu hatası" });
  }
};

function generatePeriods() {
  const now = new Date(); // bugünün tarihi

  const start = new Date(now.getFullYear(), now.getMonth(), 1); // ayın başı
  const end = new Date(); // bugün

  const startAz = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const endAz = new Date(end.getTime() + 4 * 60 * 60 * 1000);
  endAz.setHours(23, 59, 59, 999);

  return [{ start: startAz, end: endAz }];
}

function generatePeriodss() {
  const now = new Date(); // bugünün tarihi

  const start = new Date(now.getFullYear(), now.getMonth(), 1); // ayın başı
  const end = new Date(); // bugün

  const startAz = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const endAz = new Date(end.getTime() + 4 * 60 * 60 * 1000);
  endAz.setHours(23, 59, 59, 999);

  return [{ start: startAz, end: endAz }];
}



// User modelinizi və period funksiyanızı import etdiyinizi fərz edirəm
// const User = require('../models/User');
// const { generatePeriods } = require('./utils');

const getReferralStats = async (req, res) => {
  try {
    const { referralCode } = req.params;

    // --- OPTİMALLAŞDIRMA [1]: SƏHİFƏLƏMƏ (Pagination) ---
    // Bütün 100,000 istifadəçini göndərmək olmaz. 
    // Səhifə-səhifə göndərmək lazımdır.
    // Məsələn: /getReferralStats/ABCD?page=1&limit=20
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    const user = await User.findOne({ referralCode });
    if (!user) return res.status(404).json({ message: "Kullanıcı bulunamadı" });

    if (!user.payment) {
      return res.status(404).json({ message: "Ödəniş edilməyib. Mükafat hesablana bilməz." });
    }

    // --- OPTİMALLAŞDIRMA [2]: Sürətli Sayma (countDocuments) ---

    // Köhnə kodunuzdakı ilk sorğu ('invitedUser')
    const totalInvitedCount = await User.countDocuments({
      referralLinkOwner: referralCode
    });

    // Ödəniş etmiş istifadəçilər üçün standart axtarış kriteriyası
    const paidMatchCriteria = {
      referralLinkOwner: referralCode,
      payment: true,
      isVerified: { $ne: true }
    };

    // Köhnə kodunuzdakı ikinci sorğu ('invitedUsers.length')
    const paidInvitedCount = await User.countDocuments(paidMatchCriteria);
    const totalEarned = paidInvitedCount * 5;


    // --- OPTİMALLAŞDIRMA [3]: Aqreqasiya (Aggregation) ---
    // Serverdə .filter() etmək əvəzinə, hesablamanı birbaşa bazaya etdiririk.

    const periods = generatePeriods();
    let periodEarnings = [];

    if (periods.length > 0) {
      // $switch üçün period "branches" (budaqlarını) yaradırıq
      const periodBranches = periods.map(period => ({
        case: {
          $and: [
            { $gte: ["$dailyEarningsDate", period.start] },
            { $lte: ["$dailyEarningsDate", period.end] }
          ]
        },
        // Cavabı formatlayırıq
        then: `${period.start.toLocaleDateString('tr-TR')} - ${period.end.toLocaleDateString('tr-TR')}`
      }));

      const periodAggResult = await User.aggregate([
        // 1. Addım: Yalnız lazımi istifadəçiləri tap (İNDEKS BURADA İŞLƏYİR)
        { $match: paidMatchCriteria },
        // 2. Addım: Tarixə görə qruplaşdır
        {
          $group: {
            _id: {
              // Tarixin hansı perioda düşdüyünü yoxlayır
              $switch: {
                branches: periodBranches,
                default: "Other" // Periodlara düşməyənlər
              }
            },
            userCount: { $sum: 1 } // Hər qrupdakı istifadəçi sayını cəmlə
          }
        },
        // 3. Addım: Cavabı formatla
        {
          $project: {
            _id: 0,
            periodLabel: "$_id",
            userCount: "$userCount",
            earned: { $multiply: ["$userCount", 2] }
          }
        },
        // 4. Addım: "Other" qrupunu nəticədən çıxar
        { $match: { periodLabel: { $ne: "Other" } } }
      ]);

      // Aqreqasiya yalnız istifadəçi olan periodları qaytarır.
      // Biz isə, 0 olsa belə, bütün periodları istəyirik.
      const resultMap = new Map(periodAggResult.map(item => [item.periodLabel, item]));

      periodEarnings = periods.map(period => {
        const label = `${period.start.toLocaleDateString('tr-TR')} - ${period.end.toLocaleDateString('tr-TR')}`;
        return resultMap.get(label) || { periodLabel: label, userCount: 0, earned: 0 };
      });
    }

    // --- OPTİMALLAŞDIRMA [4]: Siyahının Səhifələnməsi ---
    // Bütün 100,000 nəfəri yox, yalnız "limit" qədərini (məsələn, 20 nəfər) çəkirik.
    const invitedUsersList = await User.find(paidMatchCriteria)
      .select('name email payment photo referralCode') // Yalnız lazımi sahələri seç
      .skip(skip)   // Əvvəlki səhifələri ötür
      .limit(limit) // Yalnız bu səhifə üçün olanları al
      .lean();      // Daha sürətli nəticə üçün

    res.json({
      referrerName: user.name,
      referrerEmail: user.email,
      count: totalInvitedCount,     // Ümumi dəvət sayı (Sürətli gəldi)
      totalInvited: paidInvitedCount, // Ödənişli dəvət sayı (Sürətli gəldi)
      totalEarned,
      periodEarnings,                 // Period qazancı (Sürətli gəldi)

      // Səhifələmə məlumatı (frontend üçün vacibdir)
      pagination: {
        page: page,
        limit: limit,
        totalResults: paidInvitedCount,
        totalPages: Math.ceil(paidInvitedCount / limit)
      },
      // Yalnız 1 səhifəlik (məs. 20) nəticə
      invitedUsers: invitedUsersList
    });

  } catch (err) {
    console.error("Hata:", err);
    res.status(500).json({ message: "Sunucu hatası" });
  }
};





import SystemSettings from "../models/systemSettingsModel.js";


export const createSystemSettings = async (req, res) => {
  try {
    const { referralSystemStartDate } = req.body;

    // Check if the referralSystemStartDate is provided
    if (!referralSystemStartDate) {
      return res.status(400).json({ message: "Başlangıç tarihi girilmelidir." });
    }

    // Create new system settings entry
    const newSettings = new SystemSettings({
      referralSystemStartDate: new Date(referralSystemStartDate)
    });

    // Save to the database
    await newSettings.save();

    res.status(201).json({ message: "Sistem ayarları başarıyla oluşturuldu." });
  } catch (err) {
    console.error("Hata:", err);
    res.status(500).json({ message: "Sunucu hatası" });
  }
};



// User modelinizi import etdiyinizi fərz edirəm
// const User = require('../models/User'); 
// const { generatePeriodss } = require('./utils'); // və ya haradadırsa

/**
 * Bu köməkçi funksiya birbaşa MongoDB-də aqreqasiya (aggregation) aparır.
 * 100,000 sənədi serverə çəkmək əvəzinə, bazadan yalnız 1 rəqəm (cəm) alır.
 */
const getChainTotalEarnings = async (refCode) => {
  // Əgər qol yoxdursa (refCode null-dırsa), 0 qaytar
  if (!refCode) return 0;

  const result = await User.aggregate([
    {
      // 1. Addım: Bütün lazımi sənədləri tap (İNDEKS BURADA İŞLƏYİR)
      $match: {
        referralChain: refCode,
        payment: true
      }
    },
    {
      // 2. Addım: Bütün tapılan sənədlərin 'dailyEarnings' sahəsini cəmlə
      $group: {
        _id: null, // Bütün sənədləri bir qrupa yığ
        totalEarnings: { $sum: { $ifNull: ["$dailyEarnings", 0] } }
      }
    }
  ]);

  // Nəticə bu formada gəlir: [{ _id: null, totalEarnings: 12345.67 }]
  // Əgər heç kim tapılmasa, nəticə boş array [] olur
  return result.length > 0 ? result[0].totalEarnings : 0;
};


// 
// SİZİN ƏSAS FUNKSİYANIZIN OPTİMALLAŞDIRILMIŞ VERSİYASI
// 
export const getUserSalary = async (req, res) => {
  try {
    const { referralCode } = req.params;

    // --- DEBUG BAŞLANGICI ---
    console.log("\n\n--- MAAŞ HESABLAMA DEBUG BAŞLADI ---");
    console.log(`[1] Sorğu edilən istifadəçinin kodu (referralCode): ${referralCode}`);

    const user = await User.findOne({ referralCode });
    if (!user) {
      console.log("[XƏTA] Bu koda malik istifadəçi tapılmadı.");
      console.log("--- DEBUG SONU ---\n");
      return res.status(404).json({ message: "Kullanıcı bulunamadı" });
    }
    console.log(`[2] İstifadəçi tapıldı: ${user.name} (ID: ${user._id})`);

    if (!user.payment) {
      console.log("[XƏTA] İstifadəçinin ödənişi yoxdur.");
      console.log("--- DEBUG SONU ---\n");
      return res.status(403).json({ message: "Ödəniş edilməyib. Maaş hesablana bilməz." });
    }

    // --- OPTİMALLAŞDIRMA [1] ---
    // Bütün bazanı sayan 'totalPayingUsers' sorğusu ləngiməyə səbəb olurdu
    // və yalnız log üçün istifadə edildiyi üçün silindi.
    console.log(`[3] (Optimallaşdırıldı) Bütün istifadəçilərin sayılması ləğv edildi.`);

    const periods = generatePeriodss(); // Sizin funksiyanız


    const currentPeriod = periods[0];

    const referral = user.referralCode;

    // Bu sorğu sürətlidir, çünki yalnız 2 nəfəri axtarır
    const children = await User.find({ referredBy: referral });
    const right = children[0];
    const left = children[1];

    console.log(`[4] Birbaşa bağlı ödənişli üzvlər (children):`);
    console.log(` -> Sağ Qol (right): ${right ? `${right.name} (${right.referralCode})` : 'Tapılmadı'}`);
    console.log(` -> Sol Qol (left): ${left ? `${left.name} (${left.referralCode})` : 'Tapılmadı'}`);

    // --- OPTİMALLAŞDIRMA [2] (ƏN VACİB) ---
    // Köhnə 'getChain' funksiyası (və 'rightChain.reduce') yerinə
    // birbaşa bazadan cəmi alan 'getChainTotalEarnings' istifadə edirik.

    console.log(`[5] Zəncir (Chain) sorğuları (Aggregation ilə) başladı...`);
    const rightChainTotal = await getChainTotalEarnings(right?.referralCode);
    const leftChainTotal = await getChainTotalEarnings(left?.referralCode);

    console.log(` -> Sağ Zəncir (rightChain) sorğusundan gələn CƏMİ QAZANC: ${rightChainTotal}`);
    console.log(` -> Sol Zəncir (leftChain) sorğusundan gələn CƏMİ QAZANC: ${leftChainTotal}`);
    // --- OPTİMALLAŞDIRMA [2] SONU ---


    // Qalan hesablamalar eynidir, amma artıq 'reduce' etməyə ehtiyac yoxdur
    const rightEarnings = (right && right.payment) ? (right.dailyEarnings || 0) : 0;
    const leftEarnings = (left && left.payment) ? (left.dailyEarnings || 0) : 0;
    const selfEarnings = user.dailyEarnings || 0;

    console.log(`[6] Qazanc (Earnings) hesablamaları:`);
    console.log(` -> İstifadəçinin öz qazancı (selfEarnings): ${selfEarnings}`);
    console.log(` -> Sağ Qolun birbaşa qazancı (rightEarnings): ${rightEarnings}`);
    console.log(` -> Sağ Zəncirin cəm qazancı (rightChainTotal): ${rightChainTotal}`); // Artıq birbaşa bazadan gəlir
    console.log(` -> Sol Qolun birbaşa qazancı (leftEarnings): ${leftEarnings}`);
    console.log(` -> Sol Zəncirin cəm qazancı (leftChainTotal): ${leftChainTotal}`); // Artıq birbaşa bazadan gəlir

    const rightTotal = rightEarnings + rightChainTotal;
    const leftTotal = leftEarnings + leftChainTotal;
    const total = rightTotal + leftTotal + selfEarnings;

    console.log(`[7] Qollar üzrə CƏMİ dövriyyələr:`);
    console.log(` -> SAĞ QOL CƏMİ (rightTotal): ${rightTotal}`);
    console.log(` -> SOL QOL CƏMİ (leftTotal): ${leftTotal}`);
    console.log(` -> ÜMUMİ TOTAL (total): ${total}`);
    console.log("--- HESABLAMA DEBUG SONU ---\n");


    // ... Sizin maaş hesablama məntiqiniz (BU HİSSƏDƏ DƏYİŞİKLİK YOXDUR) ...

    const hasRight = right && rightTotal > 0;
    const hasLeft = left && leftTotal > 0;
    const legsTotal = rightTotal + leftTotal;

    const isSeverelyImbalanced =
      hasRight &&
      hasLeft &&
      (legsTotal > 300) &&
      ((Math.max(rightTotal, leftTotal) / legsTotal) > 0.99);

    let mode = "";
    let salaryRate = 0;
    let salary = 0;
    let rank = "";
    let splitFactor = 1;
    let side = "";

    if (!hasRight || !hasLeft || isSeverelyImbalanced) {
      mode = "Single Side";
      const oneSideTotal = Math.max(rightTotal, leftTotal) + selfEarnings;
      side = rightTotal > leftTotal ? "Right" : "Left";

      if (oneSideTotal < 100) {
        return res.json({ message: "Maaş hesablamaq üçün kifayət qədər qazanc yoxdur." });
      }

      if (oneSideTotal >= 1000) salaryRate = 0.003;
      else if (oneSideTotal >= 500) salaryRate = 0.005;
      else if (oneSideTotal >= 250) salaryRate = 0.009;
      else if (oneSideTotal >= 150) salaryRate = 0.01;
      else if (oneSideTotal >= 100) salaryRate = 0.02;

      if (oneSideTotal >= 13000) rank = "Qizil Direktor";
      else if (oneSideTotal >= 10000) rank = "Bas Direktor";
      else if (oneSideTotal >= 6001) rank = "Direktor";
      else if (oneSideTotal >= 4000) rank = "Bas Lider";
      else if (oneSideTotal >= 2001) rank = "Iki Qat Lider";
      else if (oneSideTotal >= 1001) rank = "Lider";
      else if (oneSideTotal >= 501) rank = "Bas Menecer";
      else if (oneSideTotal >= 251) rank = "Menecer";
      else if (oneSideTotal >= 121) rank = "Bas Meslehetci";
      else if (oneSideTotal >= 60) rank = "Meslehetci";
      else rank = "Yeni üzv";

      salary = (oneSideTotal * salaryRate).toFixed(2);

    } else {
      mode = "Dual Side";
      side = "Right & Left";

      if (total < 60) {
        return res.json({ message: "Maaş hesablamaq üçün kifayət qədər qazanc yoxdur" });
      }

      const big = Math.max(rightTotal, leftTotal);
      const ratio = legsTotal > 0 ? big / legsTotal : 0;

      if (legsTotal < 300) {
        if (ratio >= 0.96) splitFactor = 3;
        else if (ratio >= 0.90) splitFactor = 2.5;
        else if (ratio >= 0.80) splitFactor = 2;
      } else {
        if (ratio >= 0.97) splitFactor = 20;
        else if (ratio >= 0.95) splitFactor = 11;
        else if (ratio >= 0.90) splitFactor = 8.5;
        else if (ratio >= 0.85) splitFactor = 4;
        else if (ratio >= 0.80) splitFactor = 3.5;
      }

      if (total >= 12000) salaryRate = 0.10;
      else if (total >= 8000) salaryRate = 0.094;
      else if (total >= 6000) salaryRate = 0.086;
      else if (total >= 4000) salaryRate = 0.083;
      else if (total >= 1000) salaryRate = 0.075;
      else if (total >= 500) salaryRate = 0.07;
      else if (total >= 250) salaryRate = 0.07;
      else if (total >= 60) salaryRate = 0.067;

      if (total >= 13000) rank = "Qizil Direktor";
      else if (total >= 10000) rank = "Bas Direktor";
      else if (total >= 6001) rank = "Direktor";
      else if (total >= 4000) rank = "Bas Lider";
      else if (total >= 2001) rank = "Iki Qat Lider";
      else if (total >= 1001) rank = "Lider";
      else if (total >= 501) rank = "Bas Menecer";
      else if (total >= 251) rank = "Menecer";
      else if (total >= 121) rank = "Bas Meslehetci";
      else if (total >= 60) rank = "Meslehetci";
      else rank = "Yeni üzv";

      salary = ((total * salaryRate) / splitFactor).toFixed(2);
    }

    // --- OPTİMALLAŞDIRMA [3] (ÇOX VACİB) ---
    //
    // Köhnə kodunuzdakı bu hissə GECİKMƏNİN ƏSAS SƏBƏBİ idi.
    // 'rightChain.forEach' və 'leftChain.forEach' on minlərlə istifadəçi
    // sənədini serverin yaddaşına yükləyirdi.
    // Əsas maaş hesablaması üçün bu hissəyə ehtiyac yoxdur.
    //
    /*
    const allUsersMap = new Map();
    if (user) allUsersMap.set(user._id.toString(), user);
    if (right) allUsersMap.set(right._id.toString(), right);
    if (left) allUsersMap.set(left._id.toString(), left);
    rightChain.forEach(u => allUsersMap.set(u._id.toString(), u)); // <-- BU LƏNG İDİ (100,000+ sənəd)
    leftChain.forEach(u => allUsersMap.set(u._id.toString(), u));  // <-- BU LƏNG İDİ (100,000+ sənəd)

    const uniqueUsers = Array.from(allUsersMap.values());

    const periodSalaries = periods.map(period => {
      //... bu hissə də 100,000+ sənədi emal edirdi ...
    });
    */

    // YUXARIDAKI BLOKU MÜVƏQQƏTİ OLARAQ DEAKTİV EDİRİK:
    const periodSalaries = []; // Cavabın formatı pozulmasın deyə boş array göndəririk

    // QEYD: Əgər 'periodSalaries' sizə mütləq lazımdırsa, o,
    // eynilə 'getChainTotalEarnings' kimi, başqa bir 'aggregate' sorğusu ilə
    // birbaşa bazadan hesablanmalıdır. 
    // --- OPTİMALLAŞDIRMA [3] SONU ---


    const responseTotal = mode === "Single Side" ? Math.max(rightTotal, leftTotal) + selfEarnings : total;

    return res.json({
      periodLabel: `${currentPeriod.start.toLocaleDateString('tr-TR')} - ${currentPeriod.end.toLocaleDateString('tr-TR')}`, userId: user._id,
      name: user.name,
      photo: user.photo,
      email: user.email,
      mode,
      side,
      total: responseTotal,
      salary: Number(salary),
      rank,
      rate: salaryRate * 100,
      splitFactor,
      periodSalaries,
      rightTotal,
      leftTotal
    });

  } catch (error) {
    console.error("Toplu maaş hesaplama hatası:", error);
    res.status(500).json({ error: "Sunucu hatası" });
  }
};




export const resetAllUserPayments = async (req, res) => {
  // 1. ADIM: Frontend'e ANINDA cevap ver. Bekletme yapma.
  res.status(200).json({
    success: true,
    message: "Sıfırlama işlemi arka planda başlatıldı. Lütfen sonucu sunucu loglarından takip edin veya birkaç dakika sonra kontrol edin."
  });

  // 2. ADIM: Ağır işlemi arka planda başlat (Await kullanma, response'u bloklama)
  processResetInBackground();
};

// Bu fonksiyon arka planda çalışır, kullanıcıyı bekletmez
const processResetInBackground = async () => {
  const startTime = Date.now();
  console.log('⏳ [Arka Plan] Ödeme sıfırlama işlemi başlatılıyor...');

  try {
    // Binlerce kullanıcıyı güncelle
    const result = await User.updateMany(
      { payment: true },
      {
        $set: {
          payment: false,
          dailyEarnings: 0,
          dailyEarningsDate: null,
        },
      }
    );

    const duration = (Date.now() - startTime) / 1000;
    console.log(`✅ [Arka Plan] İşlem TAMAMLANDI.`);
    console.log(`📊 Güncellenen Kullanıcı: ${result.modifiedCount}`);
    console.log(`⏱️ Geçen Süre: ${duration} saniye`);

    // İPUCU: Eğer çok gelişmiş bir sistem istiyorsan, burada Admin'e 
    // email atabilirsin veya veritabanına bir "Bildirim" kaydedebilirsin.

  } catch (error) {
    console.error('❌ [Arka Plan] Kritik Hata:', error);
    // Hata olursa loglara düşer, sistem çökmez.
  }
};


export const verifyPaidUsers = async (req, res) => {
  // 1. ADIM: Frontend'e (Admin'e) ANINDA cevap ver.
  res.status(200).json({ 
    success: true, 
    message: "Doğrulama (Verification) işlemi arka planda başlatıldı. Sonuç loglara düşecek." 
  });

  // 2. ADIM: Ağır işlemi arka planda başlat
  processVerifyInBackground();
};

// Arka plan fonksiyonu
const processVerifyInBackground = async () => {
  const startTime = Date.now();
  console.log('⏳ [Arka Plan] Ödeme yapan kullanıcıları doğrulama işlemi başladı...');

  try {
    // SADECE GEREKLİ OLANLARI SEÇ:
    // 1. payment: true olanlar
    // 2. isVerified: true OLMAYANLAR ($ne: true -> false veya null olanları kapsar)
    const result = await User.updateMany(
      { 
        payment: true, 
        isVerified: { $ne: true } 
      },
      {
        $set: { isVerified: true }
      }
    );

    const duration = (Date.now() - startTime) / 1000;
    
    if (result.modifiedCount === 0) {
        console.log(`ℹ️ [Arka Plan] Güncellenecek kullanıcı bulunamadı. Herkes zaten doğrulanmış.`);
    } else {
        console.log(`✅ [Arka Plan] İşlem TAMAMLANDI.`);
        console.log(`📊 Yeni Doğrulanan (Verified) Kullanıcı: ${result.modifiedCount}`);
        console.log(`⏱️ Geçen Süre: ${duration} saniye`);
    }

  } catch (error) {
    console.error('❌ [Arka Plan] Kritik Hata:', error);
  }
};



export {

  getUserByReferralCode,
  getUserByReferralCodee,
  authUser,
  getReferralStats,
  registerUser,
  logoutUser,
  getUser,
  getReferredBy,
  getUserProfile,
  updateUserProfile,
  getReferralLinkOwner,
};