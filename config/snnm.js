import mongoose from "mongoose"; // 🛑 HATA ÇÖZÜMÜ 1: Mongoose objesini tanımlıyoruz.
import User from '../models/userModel.js'; 
import Salary from '../models/yenisalaryModel.js'; 

// 🚨 LÜTFEN KENDİ BAĞLANTI DİZİNİZİ BURAYA EKLEYİN.
// (Şu an boş bırakıldı, lütfen önceki yanıttan veya kendi bağlantınızı ekleyin)
const MONGO_URI = 'mongodb+srv://sebiss972_db_user:6igq6wjgElBnRB8S@cluster0.kljszra.mongodb.net'; 


// --- Yardımcı Fonksiyonlar ---

/**
 * Mevcut ayın başlangıcından şu ana kadarki zaman periyodunu döndürür.
 * @returns {Array<{start: Date, end: Date}>} Hesaplama periyodu dizisi
 */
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

/**
 * Verilen referans zincirine ait tüm kullanıcıları çeker.
 * @param {string | undefined} refCode - Referans kodu
 * @returns {Promise<Array<Object>>} Kullanıcılar dizisi
 */
const getChain = async (refCode) => {
    if (!refCode) return [];
    // Performans için sadece gerekli alanları çek ve lean kullan
    return await User.find({ referralChain: refCode })
        .select('dailyEarnings _id')
        .lean();
};

/**
 * Tek bir kullanıcı için maaş hesaplama ve kaydetme işlemini yapar. (Paralel çalışır)
 * @param {Object} user - Kullanıcı belgesi
 * @param {Array<Object>} periods - Hesaplama periyotları
 * @returns {Promise<Object | null>} Hesaplama sonucu veya hata durumunda null
 */
const calculateAndSaveSalary = async (user, periods) => {
    try {
        const referralCode = user.referralCode;

        // 1. Çocukları ve Zincirleri Paralel Çekme
        const children = await User.find({ referredBy: referralCode })
            .select('referralCode dailyEarnings _id')
            .lean();

        const right = children[0];
        const left = children[1];

        const [rightChainParallel, leftChainParallel] = await Promise.all([
            getChain(right?.referralCode),
            getChain(left?.referralCode)
        ]);


        // 2. Kazanç Hesaplamaları
        const rightEarnings = right ? (right.dailyEarnings || 0) : 0;
        const leftEarnings = left ? (left.dailyEarnings || 0) : 0;
        const selfEarnings = user.dailyEarnings || 0;

        const rightChainTotal = rightChainParallel.reduce((sum, u) => sum + (u.dailyEarnings || 0), 0);
        const leftChainTotal = leftChainParallel.reduce((sum, u) => sum + (u.dailyEarnings || 0), 0);

        const rightTotal = rightEarnings + rightChainTotal;
        const leftTotal = leftEarnings + leftChainTotal;
        const total = rightTotal + leftTotal + selfEarnings;

        const hasRight = right && rightTotal > 0;
        const hasLeft = left && leftTotal > 0;
        const legsTotal = rightTotal + leftTotal;

        // Başlangıç değerleri
        let mode = "";
        let salaryRate = 0;
        let salary = 0;
        let rank = "";
        let splitFactor = 1;
        let side = "";

        const isSeverelyImbalanced =
            hasRight &&
            hasLeft &&
            (legsTotal > 300) &&
            ((Math.max(rightTotal, leftTotal) / legsTotal) > 0.99);

        if (!hasRight || !hasLeft || isSeverelyImbalanced) {
            // --- Tek Taraf (Single Side) Hesaplaması ---
            mode = "Single Side";
            const oneSideTotal = Math.max(rightTotal, leftTotal) + selfEarnings;
            side = rightTotal > leftTotal ? "Right" : "Left";

            if (oneSideTotal < 100) return null;

            // Oran ve Rütbe Hesaplaması (Single Side)
            if (oneSideTotal >= 1000) salaryRate = 0.003;
            else if (oneSideTotal >= 500) salaryRate = 0.005;
            else if (oneSideTotal >= 250) salaryRate = 0.009;
            else if (oneSideTotal >= 150) salaryRate = 0.01;
            else if (oneSideTotal >= 100) salaryRate = 0.02;

            if (oneSideTotal >= 50000) rank = "Fortuna";
            else if (oneSideTotal >= 28800) rank = "UnityWomen Sapfir";
            else if (oneSideTotal >= 13000) rank = "Qizil Direktor";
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
            // --- Çift Taraf (Dual Side) Hesaplaması ---
            mode = "Dual Side";
            side = "Right & Left";

            if (total < 60) return null;

            const big = Math.max(rightTotal, leftTotal);
            const ratio = legsTotal > 0 ? big / legsTotal : 0;

            // Split Factor Hesaplaması
            if (legsTotal < 300) {
                if (ratio >= 0.96) splitFactor = 3;
                else if (ratio >= 0.90) splitFactor = 2.5;
                else if (ratio >= 0.80) splitFactor = 2;
            }
            else {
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

            // Oran Hesaplaması (Dual Side)
            if (total >= 12000) salaryRate = 0.10;
            else if (total >= 8000) salaryRate = 0.094;
            else if (total >= 6000) salaryRate = 0.086;
            else if (total >= 4000) salaryRate = 0.083;
            else if (total >= 1000) salaryRate = 0.075;
            else if (total >= 500) salaryRate = 0.07;
            else if (total >= 250) salaryRate = 0.07;
            else if (total >= 60) salaryRate = 0.067;

            // Rank Hesaplaması (Dual Side)
            if (total >= 50000) rank = "Fortuna";
            else if (total >= 28800) rank = "UnityWomen Sapfir";
            else if (total >= 13000) rank = "Qizil Direktor";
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

        // 3. Periyot Bazlı Hesaplama
        const usersInPeriod = [...rightChainParallel, ...leftChainParallel];
        if (right) usersInPeriod.push(right);
        if (left) usersInPeriod.push(left);
        usersInPeriod.push(user);

        const periodSalaries = periods.map(period => {
            const periodTotal = usersInPeriod.reduce((sum, u) => sum + (u.dailyEarnings || 0), 0);

            // Period Right/Left Total hesaplamasında id karşılaştırması kullanılıyor
            const periodRightTotal = usersInPeriod.filter(u => rightChainParallel.some(rc => rc._id.equals(u._id)) || (right && u._id.equals(right._id))).reduce((sum, u) => sum + (u.dailyEarnings || 0), 0);
            const periodLeftTotal = usersInPeriod.filter(u => leftChainParallel.some(lc => lc._id.equals(u._id)) || (left && u._id.equals(left._id))).reduce((sum, u) => sum + (u.dailyEarnings || 0), 0);
            const periodSelfEarnings = user.dailyEarnings || 0;

            let periodSalary = 0;
            if (mode === "Single Side") {
                const periodOneSideTotal = Math.max(periodRightTotal, periodLeftTotal) + periodSelfEarnings;
                periodSalary = (periodOneSideTotal * salaryRate).toFixed(2);
            } else {
                periodSalary = ((periodTotal * salaryRate) / splitFactor).toFixed(2);
            }

            return {
                periodLabel: `${period.start.toLocaleDateString('tr-TR')} - ${period.end.toLocaleDateString('tr-TR')}`,
                salary: Number(periodSalary),
                rank,
                total: periodTotal,
                rightTotal: periodRightTotal,
                leftTotal: periodLeftTotal,
                rate: salaryRate * 100,
                name: user.name,
                referralCode: user.referralCode,
                email: user.email,
                referralChain: user.referralChain,
                photo: user.photo,
                periodStart: period.start,
                periodEnd: period.end
            };
        });

        // 4. Veritabanına Kayıt
        const responseTotal = mode === "Single Side" ? Math.max(rightTotal, leftTotal) + selfEarnings : total;

        await Salary.create({
            userId: user._id,
            totalEarnings: responseTotal,
            salary: Number(salary),
            rank,
            salaryRate: salaryRate * 100,
            rightTotal,
            leftTotal,
            // periodSalaries'in tüm detayları kaydediliyor
            periodSalaries: periodSalaries.map(p => ({
                periodLabel: p.periodLabel,
                salary: p.salary,
                rank: p.rank,
                total: p.total,
                rightTotal: p.rightTotal,
                leftTotal: p.leftTotal,
                rate: p.rate,
                name: p.name,
                referralChain: p.referralChain,
                referralCode: p.referralCode,
                email: p.email,
                photo: p.photo,
                periodStart: p.periodStart,
                periodEnd: p.periodEnd
            }))
        });

        // 5. Ana Sonucu Döndür
        return {
            userId: user._id,
            name: user.name,
            referralCode: user.referralCode,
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
        };

    } catch (err) {
        // Hata yakalandığında kullanıcı bilgisini de logla
        const userName = user?.name || 'Bilinmeyen Kullanıcı';
        const userCode = user?.referralCode || 'N/A';
        console.error(`❌ Hata: ${userName} (${userCode}) için hesaplama yapılamadı.`, err.message);
        return null;
    }
};

// --- Ana Script Çalıştırma Fonksiyonu ---

export const history = async () => {
    
    // 🛑 HATA ÇÖZÜMÜ 2: Bağlantı history fonksiyonunun başında kuruluyor.
    try {
        await mongoose.connect(MONGO_URI, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('✅ MongoDB Bağlantısı Başarılı.');
    } catch (error) {
        console.error('❌ KRİTİK HATA: MongoDB bağlantısı kurulamadı. URI ve Ağ Ayarlarını kontrol edin.');
        // Bağlantı hatası durumunda işlemi sonlandır
        return; 
    }


    try {
        // Eski kayıtları silme işlemi (Eğer isterseniz)
        const deleteResult = await Salary.deleteMany({});
        console.log(`🧹 Köhnə maaş qeydləri təmizləndi. Silinən sənəd sayi: ${deleteResult.deletedCount}`);
        
        // 2. Kullanıcıları Çekme (Hız için .select() ve .lean() kullanıldı)
        const users = await User.find({ payment: true })
            .select('_id name referralCode email referralChain photo dailyEarnings dailyEarningsDate')
            .lean();

        const periods = generatePeriods();

        console.log(`👥 Toplam ${users.length} kullanıcı için maaş hesaplaması başlatılıyor (PARALEL İŞLEM)...`);

        // 3. Hesaplamaları Paralel Olarak Başlatma
        const startTime = Date.now();
        const calculationPromises = users.map(user => calculateAndSaveSalary(user, periods));

        // 4. Tüm Paralel İşlemlerin Bitmesini Bekleme
        const results = (await Promise.all(calculationPromises))
            .filter(result => result !== null);

        const endTime = Date.now();
        const duration = (endTime - startTime) / 1000;

        console.log('--- Rapor ---');
        console.log(`✅ İşlem tamamlandı. Başarıyla hesaplanan ve kaydedilen sənəd sayı: ${results.length}`);
        console.log(`⏱️ Toplam Süre: ${duration.toFixed(2)} saniye`);

    } catch (error) {
        console.error('❌ Kritik Hata: Maaş hesaplama scripti çalıştırılamadı.', error);
    } finally {
        // Bağlantıyı Kapat
        await mongoose.disconnect();
        console.log('🚪 MongoDB Bağlantısı Kesildi.');
    }
};

// --- Ana Script Çalıştırma Kısmı ---
// history fonksiyonunu çalıştır
history()
    .then(() => {
        // İşlem bittiğinde başarılı mesajı log'lanır.
    })
    .catch((err) => {
        // Hata durumunda log'lanır.
        console.error("❌ Maaş Hesaplama İşlemi Dış İşlem Hatası:", err);
    });