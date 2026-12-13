import PortfolioContent from '../models/portfolioContent.model.js';
import { validatePortfolioContent } from '../validators/portfolioContent.validator.js';

export const getPortfolioContent = async (req, res) => {
  try {
    const content = await PortfolioContent.get();
    if (!content) return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });
    res.json({ success: true, data: content });
  } catch (error) {
    console.error('Portfolio content read failed:', error);
    res.status(500).json({ success: false, message: 'Portfolio content could not be loaded.' });
  }
};

export const updatePortfolioContent = async (req, res) => {
  try {
    const content = validatePortfolioContent(req.body);
    const updated = await PortfolioContent.update(content);
    if (!updated) return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });
    res.json({ success: true, data: updated.content, updated_at: updated.updated_at });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Portfolio content update failed:', error);
    res.status(500).json({ success: false, message: 'Portfolio content could not be saved.' });
  }
};
