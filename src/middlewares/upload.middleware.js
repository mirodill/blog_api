import multer from 'multer';

const storage = multer.memoryStorage();
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const allowedPortfolioDocumentTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);

const fileFilter = (req, file, cb) => {
  if (allowedTypes.has(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Choose a JPG, PNG, WebP, or GIF image.'));
  }
};

const upload = multer({ 
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 }
});

export const parseProjectImage = (req, res, next) => {
  upload.single('image')(req, res, (error) => {
    if (error) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ success: false, message: error.message });
    }
    next();
  });
};

const portfolioDocumentUpload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (allowedPortfolioDocumentTypes.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Choose a PDF, JPG, or PNG document.'));
    }
  },
  limits: { fileSize: 10 * 1024 * 1024, files: 1 }
});

export const parsePortfolioDocument = (req, res, next) => {
  portfolioDocumentUpload.single('file')(req, res, (error) => {
    if (error) {
      const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
      return res.status(status).json({ success: false, message: error.message });
    }
    next();
  });
};