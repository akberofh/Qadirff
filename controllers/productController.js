import ConfirmedCart from "../models/confirmedCartModel.js";
import Product from "../models/productModel.js";
import QolbaqModel from "../models/qolbaqModel.js";
import PaginationModel from "../models/pagination.js";
import mongoose from "mongoose";
import User from "../models/userModel.js";
import fs from 'fs';
import path from 'path';


const addUserProduct = async (req, res) => {
  try {
    const { productId } = req.body;

    if (!req.user) {
      return res.status(404).json({ message: 'İstifadəçi tapılmadı' });
    }

    // 1. Önce QolbaqModel içerisinde ara
    let product = await QolbaqModel.findById(productId);

    // 2. Eğer bulunamazsa PaginationModel (veya Diğer Modeliniz) içerisinde ara
    if (!product) {
      product = await PaginationModel.findById(productId);
    }

    // Eğer her iki modelde de bulunamazsa hata döndür
    if (!product) {
      return res.status(404).json({ error: 'Məhsul tapılmadı' });
    }

    // Stok kontrolü
    if (product.stock <= 0) {
      return res.status(400).json({ error: 'Stokda məhsul qalmayıb' });
    }

    // Kullanıcının ödeme durumuna göre indirim kontrolü
    const user = await User.findById(req.user._id).select('payment');
    const isPaidUser = user?.payment === true;

    // İndirimli fiyatı hesapla (%10 indirim)
    const discountedPrice = isPaidUser
      ? parseFloat((product.price * 0.9).toFixed(2))
      : product.price;

    // Sepette (Product modelinizde) bu ürün daha önce var mı?
    let existingProduct = await Product.findOne({
      productId: product._id,
      user_id: req.user._id,
    });

    if (existingProduct) {
      // Varsa miktar artır ve toplam fiyatı güncelle
      existingProduct.quantity += 1;
      existingProduct.totalPrice = parseFloat((discountedPrice * existingProduct.quantity).toFixed(2));
      existingProduct.photo = product.photo;
      await existingProduct.save();
    } else {
      // Yoksa yeni ürün olarak ekle
      const cartItem = new Product({
        user_id: req.user._id,
        productId: product._id,
        title: product.title,
        quantity: 1,
        catagory: product.catagory,
        stock: product.stock,
        thumbnail: product.thumbnail,
        photo: product.photo,
        price: discountedPrice,
        totalPrice: discountedPrice,
        orginalPrice: product.price,
      });
      await cartItem.save();
    }

    return res.json({ message: 'Məhsul səbətə əlavə olundu' });
  } catch (error) {
    res.status(500).json({ error: 'Server xətası', details: error.message });
  }
};

const getUserProduct = async (req, res) => {
  try {
    if (req.user) {
      const userProduct = await Product.find({ user_id: req.user._id });
      res.status(200).json(userProduct);
    } else {
      res.status(404).json({ message: 'İstifadəçi tapılmadı' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const updateStock = async (req, res) => {
  try {
    // URL'den productId'yi al
    const { productId } = req.params;
    const { quantity } = req.body;

    // `productId` ve `user_id` ile ürünü bulma
    const cartItem = await Product.findOne({
      productId: productId,
      user_id: req.user._id,
    });

    if (!cartItem) {
      return res.status(404).json({ message: 'Sepette bu məhsul tapılmadı' });
    }

    // Miktar ve toplam fiyat güncellemesi
    cartItem.quantity = quantity;
    cartItem.totalPrice = Math.round(cartItem.price * cartItem.quantity * 100) / 100;
    await cartItem.save();

    res.json({ message: 'Məhsul uğurla yeniləndi', product: cartItem });
  } catch (error) {
    res.status(500).json({ error: 'Server xətası', details: error.message });
  }
};

const deleteUserProduct = async (req, res) => {
  try {
    if (req.user) {
      const deleteProduct = await Product.findById(req.params.id);

      if (deleteProduct && deleteProduct.user_id.toString() === req.user._id.toString()) {
        await Product.deleteOne({ _id: req.params.id });
        res.json({ message: `${req.params.id} id-li məhsul silindi` });
      } else {
        res.status(404).json({ message: 'Məhsul tapılmadı və ya icazəsiz' });
      }
    } else {
      res.status(404).json({ message: 'İstifadəçi tapılmadı' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

const generateOrderCode = () => {
  return Math.floor(100000 + Math.random() * 900000).toString(); // 6 rəqəmli sayı
};

const confirmCart = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(404).json({ message: 'İstifadəçi tapılmadı' });
    }

    const { products } = req.body;

    if (!products || products.length === 0) {
      return res.status(400).json({ message: 'Səbət boş və ya məhsul seçilməyib' });
    }

    const confirmedProducts = [];

    for (const item of products) {
      const product = await QolbaqModel.findById(item.productId);

      if (!product) {
        return res.status(404).json({ error: `Məhsul tapılmadı: ${item.title}` });
      }

      if (product.stock < item.quantity) {
        return res.status(400).json({ error: `${item.title} məhsulü üçün yetərli stok yoxdur` });
      }

      product.stock -= item.quantity;
      await product.save();

      confirmedProducts.push({
        productId: item._id,
        quantity: item.quantity,
        photo: item.photo,
        gathered: item.gathered,
        price: item.price,
        title: item.title,
        paymentStatus: 'pending',
        previousStock: product.stock + item.quantity
      });

      const cartItem = await Product.findById(item._id);
      if (cartItem) {
        cartItem.stock -= item.quantity;
        await cartItem.save();
      }
    }

    const orderCode = generateOrderCode(); // ✅ Sipariş kodu oluşturuluyor

    const newConfirmedCart = new ConfirmedCart({
      user_id: req.user._id,
      products: confirmedProducts,
      paymentStatus: 'pending',
      orderCode: orderCode, // ✅ Order kodu eklendi
    });

    await newConfirmedCart.save();

    res.json({
      message: 'Səbət uğurla onaylandı və stoklar yeniləndi',
      confirmedCartId: newConfirmedCart._id,
      orderCode: orderCode // ✅ Cevap olarak da gönderiliyor
    });
  } catch (error) {
    res.status(500).json({ error: 'Server xətası', details: error.message });
  }
};




const updatePaymentStatus = async (req, res) => {
  try {
    // Kullanıcı kimliğini alın
    const user_id = req.user.id;

    if (!user_id) {
      return res.status(400).json({ message: 'İstifadəçi ID-si tələb olunur' });
    }

    // Kullanıcıya ait aktif (henüz ödenmemiş) sepeti bulun
    const cart = await ConfirmedCart.findOne({ user_id, paymentStatus: 'pending' });

    if (!cart) {
      return res.status(404).json({ message: 'Bu istifadəçiyə aid gözləyən səbət tapılmadı' });
    }

    // Ödeme durumunu güncelleyin
    cart.paymentStatus = 'paid';
    await cart.save();

    console.log(`Payment status updated for cart: ${cart._id}`);

    // Başarı yanıtını dönün
    res.status(200).json({ message: `Ödəniş statusu uğurla yeniləndi: ${cart._id}` });

  } catch (error) {
    // Hataları işleyin
    console.error('Payment status update failed:', error.message);
    res.status(500).json({ message: 'Payment status update failed' });
  }
};

const updateProduct = async (req, res) => {
  const { id } = req.params;
  try {
    const product = await QolbaqModel.findById(id);
    if (!product) {
      return res.status(404).json({ message: 'Məhsul tapılmadı' });
    }

    // Alanları güncelle
    product.title = req.body.title !== undefined ? req.body.title : product.title;
    product.catagory = req.body.catagory !== undefined ? req.body.catagory : product.catagory;
    product.price = req.body.price !== undefined ? req.body.price : product.price;
    product.stock = req.body.stock !== undefined ? req.body.stock : product.stock;
    product.description = req.body.description !== undefined ? req.body.description : product.description;
    product.distance = req.body.distance !== undefined ? req.body.distance : product.distance;

    // Çoklu resim desteği
    if (req.fileUrls && Array.isArray(req.fileUrls) && req.fileUrls.length > 0 && req.fileUrls[0]) {
      // Eski resimleri silme!
      product.photo = [...(product.photo || []), ...req.fileUrls];
    } else {
      // Yeni resim yoksa eski resimler korunur
    }

    const updated = await product.save();
    res.status(200).json({ message: 'Məhsul uğurla yeniləndi', product: updated });
  } catch (error) {
    console.error('Güncelleme hatası:', error);
    res.status(500).json({ message: 'Məhsul yenilənmədi', error: error.message });
  }
};

// Tekil ürün resmi silme
const deleteProductPhoto = async (req, res) => {
  const { id } = req.params; // ürün id
  const { url } = req.query; // silinecek resmin tam url'si
  if (!url) return res.status(400).json({ message: 'Şəkil url tələb olunur' });
  try {
    const product = await QolbaqModel.findById(id);
    if (!product) return res.status(404).json({ message: 'Məhsul tapılmadı' });
    if (!Array.isArray(product.photo) || !product.photo.includes(url)) {
      return res.status(404).json({ message: 'Şəkil tapılmadı' });
    }
    // DB'den çıkar
    product.photo = product.photo.filter(photoUrl => photoUrl !== url);
    await product.save();
    // Dosyadan sil
    const filename = url.split('/backendtest_9/products/')[1];
    if (filename) {
      const filePath = path.join(path.resolve(), 'products', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    res.json({ message: 'Şəkil silindi', photo: product.photo });
  } catch (error) {
    res.status(500).json({ message: 'Şəkil silinmədi', error: error.message });
  }
};

export { addUserProduct, confirmCart, getUserProduct, updatePaymentStatus, deleteUserProduct, updateStock, updateProduct, deleteProductPhoto };
