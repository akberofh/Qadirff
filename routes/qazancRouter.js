import express from 'express';
import referralStats from '../models/referralStats.js';
import referralStates from '../models/yeniQazancModel.js';
import { adminControlAuth, userControlAuth } from '../middleware/authMiddleware.js';
import { getMyTeamReferralstats } from '../controllers/referralStatsController.js';
import { getMyTeamSalar } from '../controllers/salaryController.js';

const router = express.Router();


router.get('/qazanc', userControlAuth, adminControlAuth, async (req, res) => {
    try {
        const salaries = await referralStats.find().sort({});
        res.json(salaries);
    } catch (err) {
        res.status(500).json({ message: 'Sunucu hatası', error: err });
    }
});


router.get('/Historyqazanc', async (req, res) => {
    try {
        const salaries = await referralStates.find().sort({});
        res.json(salaries);
    } catch (err) {
        res.status(500).json({ message: 'Sunucu hatası', error: err });
    }
});


router.get('/mane', userControlAuth, getMyTeamReferralstats);

export const getManeSummary = async (req, res) => {
    try {
        const result = await referralStats.aggregate([ // User modelini istifadə edir
            {
                $group: {
                    _id: null,
                    totalUserEarned: { $sum: { $ifNull: ["$totalEarned", 0] } }
                }
            },
            { $project: { _id: 0, totalUserEarned: 1 } }
        ]);
        res.json(result[0] || { totalUserEarned: 0 });
    } catch (error) {
        res.status(500).json({ error: "Internal Server Error" });
    }
};


router.get('/historyQOne', userControlAuth, getMyTeamSalar);


export default router;
