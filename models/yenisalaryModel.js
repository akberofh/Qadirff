import mongoose from "mongoose";

const yenisalarySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  totalEarnings: { 
    type: Number,
    default: 0
  },
  salary: { 
    type: Number,
    default: 0
  },
  rank: { 
    type: String 
  },
  salaryRate: { 
    type: Number,
    default: 0
  },
  // --- YENİ ƏLAVƏ EDİLMİŞ SAHƏLƏR ---
  rightTotal: {
    type: Number,
    default: 0
  },
  leftTotal: {
    type: Number,
    default: 0
  },
  mode: {
    type: String,
    enum: ['Single Side', 'Dual Side']
  },
  side: {
    type: String
  },
  splitFactor: {
    type: Number,
    default: 1
  },
  // --- YENİ SAHƏLƏRİN SONU ---
  periodSalaries: [{
    periodLabel: String,
    salary: Number,
    rank: String,
    total: Number,
    rate: Number,
    name: String,
    email: String,
    referralChain: {
      type: [String],
      default: [],
    },
    referralCode: String,
    photo: String,
    periodStart: Date,
    periodEnd: Date,
    // --- PeriodSalaries içində də bu sahələr olmalıdır ---
    rightTotal: Number,
    leftTotal: Number
  }],
  // calculatedAt əvəzinə timestamps istifadə etmək daha yaxşı praktikadır
  // createdAt və updatedAt sahələrini avtomatik əlavə edir.
}, {
  timestamps: true 
});

export default mongoose.model("YeniSalary", yenisalarySchema);

