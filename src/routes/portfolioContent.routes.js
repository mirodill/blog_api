import express from 'express';
import { getPortfolioContent, updatePortfolioContent } from '../controllers/portfolioContent.controller.js';
import { authorize, protect } from '../middlewares/auth.middleware.js';

const router = express.Router();

router.get('/', getPortfolioContent);
router.put('/', protect, authorize('admin'), updatePortfolioContent);

export default router;
