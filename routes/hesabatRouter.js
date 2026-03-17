import express from 'express';
import Salary from '../models/salaryModel.js';
import { getMyTeamSalaries } from '../controllers/salaryController.js';
import { adminControlAuth, userControlAuth } from '../middleware/authMiddleware.js';


const router = express.Router();


router.get('/maas', userControlAuth, adminControlAuth, async (req, res) => {
    try {
        const salaries = await Salary.find().sort({});
        res.json(salaries);
    } catch (err) {
        res.status(500).json({ message: 'Sunucu hatası', error: err });
    }
});

export const getMineSummary = async (req, res) => {
    try {
        const result = await Salary.aggregate([ // "MineModel" yerinə düzgün modeli yazın
            {
                $group: {
                    _id: null,
                    totalSalary: { $sum: { $ifNull: ["$salary", 0] } }
                }
            },
            { $project: { _id: 0, totalSalary: 1 } }
        ]);
        res.json(result[0] || { totalSalary: 0 });
    } catch (error) {
        res.status(500).json({ error: "Internal Server Error" });
    }
};


router.get('/mine', userControlAuth, getMyTeamSalaries);


export default router;


