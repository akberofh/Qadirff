// qazanc.js faylı

// MongoDB modellərinizi və ya Mongoose əlaqə konfiqurasiyanızı idxal edin.
// (Bu faylların düzgün yolda və Node.js layihənizin daxilində olması vacibdir)
import mongoose from 'mongoose';
import User from '../models/userModel.js';
import ReferralStats from '../models/referralStats.js';
// Əgər Mongoose bağlantısı bu faylda yoxdursa, onu da buraya idxal etməlisiniz.
// import connectDB from '../config/db.js';

const MONGO_URI = "mongodb+srv://srvtkbrov646_db_user:AToOBYzjkbWxqSWP@cluster0.9bhtonk.mongodb.net";

function generatePeriods() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date();

  // GMT+4 (Azerbaycan/Bakü) saat dilimine göre ayarla
  const startAz = new Date(start.getTime() + 4 * 60 * 60 * 1000);
  const endAz = new Date(end.getTime() + 4 * 60 * 60 * 1000);
  endAz.setHours(23, 59, 59, 999);

  return [{ start: startAz, end: endAz }];
}

// run funksiyası (artıq export etməyə ehtiyac yoxdur)
export const run = async () => {
    
    try {
        // Əgər Mongoose bağlantısı burdan idarə olunursa, əvvəlcə əlaqəni yaradın:
        // await connectDB(); 
        await mongoose.connect(MONGO_URI, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
    });
     
            console.log('✅ MongoDB Bağlantısı Başarılı.');

        await ReferralStats.deleteMany({});
        console.log("Köhnə statistika silindi.");

        const periods = generatePeriods();
        const currentPeriod = periods[0];
        
        // --- Optimizasiya edilmiş Aggregation Pipeline ---
        const referralStatsPipeline = [
            // 1. Dəvət edənləri (Referrer-ləri) tapmaq üçün ilkin filtr
            { $match: { payment: true, referralCode: { $exists: true, $ne: null } } },
            // 2. Dəvət olunan istifadəçiləri (Invited Users) qoşmaq
            { $lookup: { from: "users", localField: "referralCode", foreignField: "referralLinkOwner", as: "invitedUsers" } },
            // 3. Əvvəlki $project mərhələsi
             {
                 $project: {
                     _id: 0, 
                     userId: "$_id",
                     referrerName: "$name",
                     referrerEmail: "$email",
                     referralChain: "$referralChain",
                     referrerPhoto: "$photo",
                     referrerReferralCode: "$referralCode",
                     count: { $size: "$invitedUsers" }, 
                     // Yalnız ödəniş edən VƏ Verified olmayan dəvət edilənləri filter etmək
                     invitedPaid: {
                         $filter: {
                             input: "$invitedUsers",
                             as: "u",
                             cond: { $and: [{ $eq: ["$$u.payment", true] }, { $ne: ["$$u.isVerified", true] }] }
                         }
                     }
                 }
             },
             // 4. Əsas qazanc hesablamaları
             {
                 $project: {
                     userId: 1, referrerName: 1, referrerEmail: 1, referralChain: 1, referrerPhoto: 1, referrerReferralCode: 1, count: 1,
                     totalInvited: { $size: "$invitedPaid" }, // Qazanc gətirən (ödəniş edən) dəvət olunanların ümumi sayı
                     totalEarned: { $multiply: [{ $size: "$invitedPaid" }, 5] }, // Ümumi qazanc (hər istifadəçiyə görə $2)
                     periodEarnings: [{
                         periodLabel: `${currentPeriod.start.toLocaleDateString('tr-TR')} - ${currentPeriod.end.toLocaleDateString('tr-TR')}`,
                         usersInPeriod: {
                             $filter: {
                                 input: "$invitedPaid", as: "u",
                                 cond: { $and: [{ $gte: ["$$u.dailyEarningsDate", currentPeriod.start] }, { $lte: ["$$u.dailyEarningsDate", currentPeriod.end] }] }
                             }
                         },
                     }]
                 }
             },
             // 5. Period ərzindəki qazancların detallı hesablanması
             {
                 $project: {
                     userId: 1, referrerName: 1, referrerEmail: 1, referralChain: 1, referrerPhoto: 1, referrerReferralCode: 1, count: 1, totalInvited: 1, totalEarned: 1,
                     periodEarnings: {
                         $map: {
                             input: "$periodEarnings", as: "p",
                             in: {
                                 periodLabel: "$$p.periodLabel",
                                 userCount: { $size: "$$p.usersInPeriod" },
                                 earned: { $multiply: [{ $size: "$$p.usersInPeriod" }, 5] },
                                 users: {
                                     $map: {
                                         input: "$$p.usersInPeriod", as: "u",
                                         in: {
                                             name: "$$u.name", referralCode: "$$u.referralCode", email: "$$u.email", referralChain: "$$u.referralChain", photo: "$$u.photo"
                                         }
                                     }
                                 }
                             }
                         }
                     }
                 }
             },
             // ---------------------------------------------------
             // 🎯 ƏLAVƏ EDİLƏN MƏRHƏLƏ (Qazancı olmayanları filter etmək)
             // Yalnız 'totalInvited' sayı 0-dan böyük olan (yəni qazanc gətirən) sənədləri seçir.
             {
                 $match: {
                     totalInvited: { $gt: 0 }
                 }
             }
             // ---------------------------------------------------
        ];

        const statsResults = await User.aggregate(referralStatsPipeline);
        
        const docsToInsert = statsResults.map(stat => ({ ...stat, _id: undefined }));
        
        const insertedDocs = await ReferralStats.insertMany(docsToInsert);

        console.log(`\n\n✅ İşlem uğurla tamamlandı. Daxil edilən sənədlərin sayı: ${insertedDocs.length}`);

    } catch (error) {
        console.error("\n\n❌ Statistika hesablama zamanı xəta baş verdi:", error.message);
        // İsteğe bağlı: Xəta zamanı Node prosesini çıxın
        process.exit(1); 
    } finally {
        // İşlem bitdikdən sonra bağlantını bağlamaq yaxşı praktikadır
        await mongoose.disconnect();
        console.log('🔗 MongoDB Bağlantısı Bağlandı.');
    }
};

run();

// -----------------------------------------------------------
// 🎯 RUN HİSSƏSİ: Terminalda işləməsi üçün funksiyanı çağırırıq
// -----------------------------------------------------------

