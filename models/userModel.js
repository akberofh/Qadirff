import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    email: {
      type: String,
      unique: true, // Bu, onsuz da avtomatik indeks yaradır
    },
    password: {
      type: String,
      required: true,
    },
    referralLinkOwner: 
    { type: String,
      },
    phone: {
      type: String,
      unique: true, // Bu da avtomatik indeks yaradır
    },
    faze: {
      type: String,
    },
    photo: {
      type: String,
    },
    finCode: {
      type: String,
      unique: true, // Bu da avtomatik indeks yaradır
    },
    payment: {
      type: Boolean,
      default: false, 
    },
    card: {
      type: Number,
      default : 0,
    },
    referralLink: {
      type: String,
    },
    gender: {
      type: String,
      required: true,
      enum: ['kişi', 'qadın'], 
    },
    referralCode: {
      type: String,
      unique: true, // Bu da avtomatik indeks yaradır
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    referredBy: {
      type: String,
    },
    referralChain: {
      type: [String],
      default: [],
    },
    earnings: {
      type: Number,
      default: 0
    },
    userType: {
      type: String,
      default: "user",
    },

    // --- DİQQƏT: BU SAHƏLƏR TƏKRARLANIR ---
    // verficationToken: {  // <--- Yuxarıda da var
    //   type: String,
    // },
    // resetPasswordToken: String, // <--- Aşağıda da var
    // resetPasswordExpires: Date,
    // --- DİQQƏT SONU ---

    referralCount: {
      type: Number,
      default: 0, 
    },
    dailyEarnings: {
      type: Number,
      default: 0,
    },
    dailyEarningsDate: {
      type: Date
    },
  },
  { timestamps: true } 
); 


// ==================================================================
// === 🚀 OPTİMALLAŞDIRMA ÜÇÜN İNDEKSLƏRİ BURA ƏLAVƏ EDİN ===
// ==================================================================



// 1. Birbaşa övladları (right/left) sürətli tapmaq üçün:
// Sorğu: User.find({ referredBy: "...", payment: true })
userSchema.index({ referredBy: 1, payment: 1 });
userSchema.index({ referralChain: 1, payment: 1 });

// 2. ƏN VACİB: Zənciri cəmləmək (aggregate) üçün:
// Sorğu: User.aggregate([ { $match: { referralChain: "...", payment: true } } ])

// Qeyd: 'referralCode', 'email', 'phone' və 'finCode' üçün
// 'unique: true' yazdığınız üçün MongoDB onsuz da avtomatik olaraq
// onlar üçün indekslər yaradıb. Əlavə bir şeyə ehtiyac yoxdur.

// ==================================================================
// === İNDEKSLƏRİN SONU ===
// ==================================================================


// İndi modeli export edə bilərsiniz


userSchema.post('findOneAndUpdate', async function (doc) {
  if (doc && typeof doc.payment !== 'undefined') {
    // Eğer zaten payment true ve değerler ayarlanmışsa hiç dokunma
    if (
      doc.payment === true &&
      doc.dailyEarnings === 10 &&
      doc.dailyEarningsDate
    ) {
      return; // Hiçbir değişiklik yapma
    }

    // Yeni ayarlama yap
    const dailyEarnings = doc.payment === true ? 10 : 0;
    doc.dailyEarnings = dailyEarnings;

    if (dailyEarnings === 10) {
      doc.dailyEarningsDate = new Date();
    } else {
      doc.dailyEarningsDate = null;
    }

    await doc.save();
  }
});


userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(10); 
    this.password = await bcrypt.hash(this.password, salt); 
    next(); // İşlem başarıyla tamamlandı
  } catch (error) {
    next(error); // Eğer bir hata oluşursa, hatayı geçiyoruz
  }
});

// Şifre kontrol fonksiyonu
userSchema.methods.parolaKontrol = async function (girilenParola) {
  try {
    return await bcrypt.compare(girilenParola, this.password); // Girilen şifreyi veritabanındaki hash ile karşılaştırıyoruz
  } catch (error) {
    throw new Error("Şifre kontrolü sırasında bir hata oluştu");
  }
};

userSchema.pre("save", function (next) {
  if (!this.photo) {
    this.photo =
      this.gender === "qadın"
        ? "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcShCI89MLwUuQB5nBrOGNBn-Oiqz_tSIyKzsA&s"
        : "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS9jZ2FzVxFkw-yBn7FM0dOJRzLD26gS5Ro1w&s"
  }
  next();
});

userSchema.pre('save', function (next) {
  // Telefon numarasını + ile başlayacak şekilde formatlayalım
  if (this.phone && !this.phone.startsWith('+')) {
    this.phone = `+${this.phone.replace(/\D/g, '')}`; // Sadece rakamları al ve başına '+' ekle
  }
  next();
});


const User = mongoose.model('User', userSchema); // Modeli oluşturuyoruz

export default User;
