import express from 'express';
import {
  getPortfolioContent,
  updatePortfolioContent,
  updatePortfolioEducation,
  uploadPortfolioContentDocument
} from '../controllers/portfolioContent.controller.js';
import { authorize, protect } from '../middlewares/auth.middleware.js';
import { parsePortfolioDocument } from '../middlewares/upload.middleware.js';

const router = express.Router();

router.get('/', getPortfolioContent);
router.post('/upload/:kind', protect, authorize('admin'), parsePortfolioDocument, uploadPortfolioContentDocument);
router.put('/education', protect, authorize('admin'), updatePortfolioEducation);
router.put('/', protect, authorize('admin'), updatePortfolioContent);

export default router;
