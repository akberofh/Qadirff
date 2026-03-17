import PaginationModel from "../models/pagination.js";
import fs from 'fs';
import path from 'path';


const paginationAdd = async (req, res) => {
  const { title, description,  price, userId, distance, catagory, stock, phone,  photo: photoFromBody } = req.body;
  let photo = [];
  

  if (req.fileUrls && req.fileUrls.length > 0) {
    photo = req.fileUrls;
  } 


  else if (photoFromBody && Array.isArray(photoFromBody) && photoFromBody.length > 0) {
    photo = photoFromBody;
  }

  else if (req.fileUrl) {
    photo = [req.fileUrl];
  }
  

  try {
    
    const productData = {
      title,
      userId,
      description,
      price,
      phone,
      distance,
      catagory,
      stock,
      photo,
    };
    
    const pagination = await PaginationModel.create(productData);
    
    res.status(201).json({ pagination });
  } catch (error) {
    console.error('Error creating product:', error);
    
    // Delete uploaded images if product creation fails
    if (photo && Array.isArray(photo) && photo.length > 0) {
      for (const url of photo) {
        try {
          const filename = url.split('/backendtest_9/products/')[1];
          if (filename) {
            const filePath = path.join(path.resolve(), 'products', filename);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
          }
        } catch (err) {
          console.error('Failed to delete orphan image:', err);
        }
      }
    }
    console.error(error);
    res.status(500).json({ error: "Internal Server Error", details: error.message });
  }
};






const getPagination = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 100;
    const skip = (page - 1) * limit;

    const [allPagination, totalCount] = await Promise.all([
      PaginationModel.find().sort({ createdAt: -1 }).skip(skip).limit(limit), // köhnədən yeniyə (-1)
      PaginationModel.countDocuments()
    ]);

    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      allPagination,
      currentPage: page,
      totalPages,
      totalCount,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};


const getByIdPagination = async (req, res) => {
  const { id } = req.params;

  try {
  

    const getById = await PaginationModel.findById(id);
    if (!getById) {
      return res.status(404).json({ error: "Note not found" });
    }




    res.json({ getById });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};

const getUserPagination = async (req, res) => {
  const { userId } = req.params;

  try {
    // Bu istifadəçiyə aid olan bütün məhsulları tapırıq
    const products = await PaginationModel.find({ userId: userId });

    if (!products || products.length === 0) {
      return res.status(404).json({ message: "Bu istifadəçinin heç bir məhsulu yoxdur." });
    }

    res.json({ products });
  } catch (error) {
    res.status(500).json({ error: "Server xətası" });
  }
};


const deleteById = async (req, res) => {
  const { id } = req.params;

  try {
    const deletedData = await PaginationModel.findOneAndDelete({ _id: id });
    if (!deletedData) {
      return res.status(404).json({ error: "Note not found" });
    }
    // Delete associated images from disk
    if (deletedData.photo && Array.isArray(deletedData.photo)) {
      for (const url of deletedData.photo) {
        try {
          const filename = url.split('/backendtest_9/products/')[1];
          if (filename) {
            const filePath = path.join(path.resolve(), 'products', filename);
            if (fs.existsSync(filePath)) {
              fs.unlinkSync(filePath);
            }
          }
        } catch (err) {
          console.error('Failed to delete product image:', err);
        }
      }
    }
    res.json({ deletedData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal Server Error" });
  }
};



// Tekil pagination resmi silme
const deletePaginationPhoto = async (req, res) => {
  const { id } = req.params; // pagination id
  const { url } = req.query; // silinecek resmin tam url'si
  if (!url) return res.status(400).json({ message: 'Resim url gerekli' });
  try {
    const pagination = await PaginationModel.findById(id);
    if (!pagination) return res.status(404).json({ message: 'pagination bulunamadı' });
    if (!Array.isArray(pagination.photo) || !pagination.photo.includes(url)) {
      return res.status(404).json({ message: 'Resim bulunamadı' });
    }
    // DB'den çıkar
    pagination.photo = pagination.photo.filter(photoUrl => photoUrl !== url);
    await pagination.save();
    // Dosyadan sil
    const filename = url.split('/backendtest_9/products/')[1];
    if (filename) {
      const filePath = path.join(path.resolve(), 'products', filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    res.json({ message: 'Resim silindi', photo: pagination.photo });
  } catch (error) {
    res.status(500).json({ message: 'Resim silinemedi', error: error.message });
  }
};

export const updatePagination = async (req, res) => {
  const { id } = req.params;
  const { title, description, price, userId, distance, phone } = req.body;

  try {
    const pagination = await PaginationModel.findById(id);
    if (!pagination) return res.status(404).json({ message: "İlan bulunamadı" });

    // Güvenlik: Sadece ilan sahibi güncelleyebilir
    if (pagination.userId.toString() !== userId) {
      return res.status(403).json({ message: "Bu ilanı güncelleme yetkiniz yok" });
    }

    // Bilgileri güncelle
    pagination.title = title || pagination.title;
    pagination.description = description || pagination.description;
    pagination.price = price || pagination.price;
    pagination.distance = distance || pagination.distance;
    pagination.phone = phone || pagination.phone;

    // Yeni fotoğraf varsa listeye ekle (Senin middleware req.fileUrls dolduruyor varsayıyorum)
    if (req.fileUrls && req.fileUrls.length > 0) {
      pagination.photo = [...pagination.photo, ...req.fileUrls];
    }

    await pagination.save();
    res.json({ message: "İlan başarıyla güncellendi", pagination });
  } catch (error) {
    res.status(500).json({ message: "Güncelleme başarısız", error: error.message });
  }
};


export { paginationAdd, getUserPagination, getPagination, getByIdPagination, deleteById,   deletePaginationPhoto };
