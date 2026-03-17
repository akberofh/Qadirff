import path from 'path';
import fs from 'fs';
import User from '../models/userModel.js';

export const uploadProfileImage = async (req, res) => {
  try {
    console.log('req.file:', req.file);
    if (!req.file) {
      return res.status(400).json({ error: 'Resim yüklenmedi!' });
    }

    const filename = req.file.filename;
    const imageUrl = `${req.protocol}://${req.get('host')}/backendtest_9/profiles/${filename}`;
    console.log('Image will be saved as:', filename, 'URL:', imageUrl);

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ error: 'Kullanıcı bulunamadı!' });
    }

    if (user.photo) {
      const oldFilename = path.basename(user.photo);
      const newFilename = req.file.filename;
      if (oldFilename !== newFilename) {
        const oldPath = path.join(path.resolve(), 'profiles', oldFilename);
        if (fs.existsSync(oldPath)) {
          fs.unlinkSync(oldPath);
        }
      }
    }

    user.photo = imageUrl;
    await user.save();

    res.status(200).json({
      message: 'Profil fotoğrafı başarıyla yüklendi!',
      file: {
        filename: req.file.filename,
        path: req.file.path,
        size: req.file.size,
        mimetype: req.file.mimetype
      },
      imageUrl,
      user
    });
  } catch (error) {
    console.error("File upload error:", error);
    res.status(500).json({ error: 'Dosya yüklenirken bir hata oluştu!' });
  }
};