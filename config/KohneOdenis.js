import mongoose from "mongoose";
import User from "../models/userModel.js";

// MongoDB bağlantısı
// Lütfen bağlantı dizenizin doğru ve erişilebilir olduğundan emin olun.
mongoose.connect('mongodb+srv://srvtkbrov646_db_user:AToOBYzjkbWxqSWP@cluster0.9bhtonk.mongodb.net', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
  .then(async () => {
    console.log('✅ MongoDB’ye uğurla qoşuldu!');

    try {
      // 🎯 DƏYİŞİKLİK 1: Yalnız 'payment: true' olan istifadəçiləri seçən filtr.
      const filter = {
        payment: true
      };

      // 🎯 DƏYİŞİKLİK 2: Yalnız 'dailyEarnings' sahəsini 9 olaraq təyin edən yeniləmə obyekti.
      // Başqa sahələr (payment və dailyEarningsDate) toxunulmaz qalır.
      const update = {
        $set: {
          dailyEarnings: 9
        }
      };

      console.log('\n--- TOPLU GÜNCELLEME BAŞLADI ---');
      console.log(`ℹ️ Axtarış meyarı: { payment: true }`);
      console.log(`ℹ️ Tətbiq olunan yeniləmə: { dailyEarnings: 9 }`);

      // Seçilmiş User belgələrini (payment: true) güncelləyirik
      const result = await User.updateMany(filter, update);

      console.log(`\n--- TOPLU GÜNCELLEME ƏMƏLİYYATI TAMAMLANDI ---`);

      if (result.modifiedCount > 0) {
        console.log(`✅ ${result.modifiedCount} sənədin 'dailyEarnings' sahəsi uğurla '9' olaraq güncelləndi.`);
      } else if (result.matchedCount > 0) {
        console.log(`ℹ️ ${result.matchedCount} ödənişli sənəd tapıldı, lakin heç bir dəyişiklik edilmədi (dailyEarnings zatən 9 idi).`);
      }
      else {
        console.log(`ℹ️ 'payment: true' meyarına uyğun gələn heç bir sənəd tapılmadı.`);
      }
      console.log(`-----------------------------------------------\n`);

    } catch (err) {
      console.error('❌ Güncelleme zamanı xəta baş verdi:', err);
    } finally {
      await mongoose.disconnect();
      console.log("🔌 MongoDB bağlantısı kəsildi.");
    }
  })
  .catch(err => {
    console.error('❌ MongoDB bağlantı xətası:', err);
  });