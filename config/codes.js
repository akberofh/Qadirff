import mongoose from 'mongoose';

// Hedef veritabanı bağlantı adresi
const TARGET_URI = "mongodb+srv://srvtkbrov646_db_user:AToOBYzjkbWxqSWP@cluster0.9bhtonk.mongodb.net/test";

// Şema tanımı (Esnek yapı)
const userSchema = new mongoose.Schema({}, { strict: false });

async function setAdminRole() {
    let conn;

    try {
        console.log("🔗 Hedef veritabanına bağlanılıyor...");
        conn = await mongoose.createConnection(TARGET_URI).asPromise();
        
        const User = conn.model('User', userSchema, 'users');

        // Güncelleme işlemi
        console.log("🛠️ Kullanıcı güncelleniyor: referralCode -> 333591");
        
        const result = await User.updateOne(
            { referralCode: "333591" }, // Filtre (Eğer veritabanında sayı olarak tutuluyorsa tırnakları kaldırabilirsin)
            { $set: { userType: "admin" } }
        );

        if (result.matchedCount > 0) {
            console.log(`✅ İşlem başarılı. ${result.modifiedCount} kullanıcı admin yapıldı.`);
        } else {
            console.log("⚠️ Belirtilen referralCode'a sahip kullanıcı bulunamadı.");
            
            // Alternatif kontrol: Sayı/String farkı için sayı tipinde de aramayı deneyelim
            const retryResult = await User.updateOne(
                { referralCode: 333591 },
                { $set: { userType: "admin" } }
            );
            
            if (retryResult.matchedCount > 0) {
                console.log("✅ İşlem başarılı (Sayı tipi eşleşmesi ile).");
            }
        }

    } catch (error) {
        console.error("❌ Hata:", error.message);
    } finally {
        if (conn) {
            await conn.close();
            console.log("🔌 Bağlantı kapatıldı.");
        }
    }
}

setAdminRole();