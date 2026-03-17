import express from 'express';
import dotenv from 'dotenv';
import userRoutes from './routes/userRoutes.js';
import todoRoutes from './routes/todoRoute.js';
import catagoryRoutes from './routes/catagoryRouter.js'
import qolbaqRoutes from './routes/qolbaqRoute.js';
import productRoutes from './routes/productRoute.js';
import connectDB from './config/db.js';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import ConfirmedCart from "./routes/confimerdCartRoute.js"
import mongoose from 'mongoose';
import paymentRoutes from './routes/paymentRoute.js'
import HesablamaRouter from './routes/hesabatRouter.js'
import QazancRouter from './routes/qazancRouter.js'
import HistoryRouter from './routes/historyRoute.js'
import KartRouter from './routes/kartRouter.js'
import KargoRouter from './routes/kargoRouter.js'
import ManyRouter from './routes/manyRouter.js'
import PaginationRouter from './routes/paginationRouter.js'
import path from 'path';
// import './cornJob/maasHesaplaJob.js';
// import './cornJob/qazancJob.js';
// import './cornJob/historyJob.js';
// import './cornJob/historyQazancJob.js';






dotenv.config();



// Database connection (Ensure you connect to your DB before the app starts)
connectDB();


const app = express();
app.use(express.json());

app.use(cors({
  origin: ["http://localhost:3000" , "http://localhost:3001"],
  credentials: true,
}));

app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());



// Define the Review schema and model before using it in the routes
const reviewSchema = new mongoose.Schema({
  rating: Number,
  review: String,
  name: String,
  email: String,
  catagory: String,
  // Corrected spelling: "catagory"
}, { timestamps: true });

const Review = mongoose.model('Review', reviewSchema); // Create the Review model

const PORT = process.env.PORT || 5000;



app.use('/backendtest_9/api/users', userRoutes);
app.use('/backendtest_9/api/payment', paymentRoutes);
app.use('/backendtest_9/api/todos', todoRoutes);
app.use('/backendtest_9/api/pagination', PaginationRouter);
app.use('/backendtest_9/api/catagory', catagoryRoutes);
app.use('/backendtest_9/api', ConfirmedCart);
app.use('/backendtest_9/api/qolbaq', qolbaqRoutes);
app.use('/backendtest_9/api/product', productRoutes);
app.use('/backendtest_9/api', HesablamaRouter);
app.use('/backendtest_9/api', QazancRouter);
app.use('/backendtest_9/api', HistoryRouter);
app.use('/backendtest_9/api', KartRouter);
app.use('/backendtest_9/api', KargoRouter);
app.use('/backendtest_9/api', ManyRouter);
app.use('/backendtest_9/profiles', express.static(path.join(path.resolve(), 'profiles')));
app.use('/backendtest_9/products', express.static(path.join(path.resolve(), 'products')));
app.use('/backendtest_9/categories', express.static(path.join(path.resolve(), 'categories')));




app.get("/backendtest_9", (req, res) => {
  res.json({
    message: "Welcome",
  });
});

// API route for posting reviews
app.post('/backendtest_9/api/reviews', async (req, res) => {
  console.log('Request Body:', req.body);

  const { rating, review, name, email, catagory } = req.body;

  try {
    const newReview = new Review({ rating, review, name, email, catagory });
    await newReview.save();
    res.status(201).json(newReview);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API route for getting reviews
app.get('/backendtest_9/api/reviews', async (req, res) => {
  try {
    const reviews = await Review.find();
    res.json(reviews);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// API route for deleting a review by ID
app.delete('/backendtest_9/api/reviews/:id', async (req, res) => {
  const { id } = req.params;
  try {
    await Review.findByIdAndDelete(id);
    res.status(200).json({ message: `Review with ID ${id} deleted successfully.` });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

app.get('/backendtest_9/api/reviews/:catagory', async (req, res) => {
  const { catagory } = req.params;
  try {
    // RegExp kullanarak büyük/küçük harf duyarsız arama
    const filteredReviews = await Review.find({
      catagory: { $regex: new RegExp(`^${catagory}$`, 'i') } // 'i' harfi case-insensitive yapar
    });

    if (!filteredReviews.length) {
      return res.status(404).json({ error: "Ürün bulunamadı" });
    }

    res.json({ reviews: filteredReviews });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});




// Start the server
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
