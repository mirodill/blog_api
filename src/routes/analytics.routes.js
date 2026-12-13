import { Router } from 'express';
import { getAnalytics, trackVisit } from '../controllers/analytics.controller.js';

const router = Router();

router.post('/track', trackVisit);
router.get('/stats', getAnalytics);

export default router;
