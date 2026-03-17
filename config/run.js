import mongoose from "mongoose";
import User from '../models/userModel.js'; 

const MONGO_URI = 'mongodb+srv://srvtkbrov646_db_user:AToOBYzjkbWxqSWP@cluster0.9bhtonk.mongodb.net/test'; 

async function updateUsers() {
    try {
        await mongoose.connect(MONGO_URI);
        console.log('✅ MongoDB-yə qoşuldu!');

        // Yalnız tələb olunan sahələri yeniləyən tək funksiya
        const result = await User.updateMany(
            {}, // Bütün istifadəçilər üçün (və ya bura filtr qoya bilərsən)
            { 
                $set: { 
                    payment: true,
                    dailyEarnings: 10,
                    dailyEarningsDate: new Date("2026-03-02T19:22:16.696+00:00")
                } 
            }
        );

        console.log(`✅ Güncəlləndi: ${result.modifiedCount} istifadəçi.`);

    } catch (err) {
        console.error('❌ Xəta:', err.message);
    } finally {
        await mongoose.disconnect();
        console.log("🔌 Bağlantı kəsildi.");
    }
}

updateUsers();