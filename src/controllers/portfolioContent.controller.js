import PortfolioContent from '../models/portfolioContent.model.js';
import { deletePortfolioDocument, uploadPortfolioDocument } from '../services/supabase-storage.service.js';
import { validatePortfolioContent } from '../validators/portfolioContent.validator.js';

const getDocumentStoragePaths = (content) => [
  content?.profile?.cv_storage_path,
  ...(Array.isArray(content?.education)
    ? content.education.map((item) => item?.certificate_storage_path)
    : [])
].filter(Boolean);

const cleanupRemovedDocuments = async (previousContent, updatedContent) => {
  const retainedPaths = new Set(getDocumentStoragePaths(updatedContent));
  const removedPaths = [...new Set(getDocumentStoragePaths(previousContent))]
    .filter((storagePath) => !retainedPaths.has(storagePath));
  const cleanupErrors = [];
  for (const storagePath of removedPaths) {
    try {
      await deletePortfolioDocument(storagePath);
    } catch (error) {
      console.error(`Portfolio document cleanup failed for ${storagePath}: ${error.message}`);
      cleanupErrors.push(storagePath);
    }
  }
  return cleanupErrors;
};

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

export const uploadPortfolioContentDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Choose a document to upload.' });
    }
    const document = await uploadPortfolioDocument(req.file, req.params.kind);
    res.status(201).json({ success: true, data: document });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};

export const updatePortfolioContent = async (req, res) => {
  try {
    const previousContent = await PortfolioContent.get();
    if (!previousContent) {
      return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });
    }
    const content = validatePortfolioContent({
      ...req.body,
      education: previousContent.education
    });
    const updated = await PortfolioContent.update(content);
    if (!updated) return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });

    const cleanupErrors = await cleanupRemovedDocuments(previousContent, updated.content);
    res.json({
      success: true,
      data: updated.content,
      updated_at: updated.updated_at,
      ...(cleanupErrors.length ? { warning: 'Content saved, but one or more replaced documents could not be removed from storage.' } : {})
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Portfolio content update failed:', error);
    res.status(500).json({ success: false, message: 'Portfolio content could not be saved.' });
  }
};

export const updatePortfolioEducation = async (req, res) => {
  try {
    if (!Array.isArray(req.body?.education)) {
      return res.status(400).json({ success: false, message: 'Education must be an array.' });
    }

    const previousContent = await PortfolioContent.get();
    if (!previousContent) {
      return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });
    }

    const content = validatePortfolioContent({
      ...previousContent,
      education: req.body.education
    });
    const updated = await PortfolioContent.updateEducation(content.education);
    if (!updated) return res.status(503).json({ success: false, message: 'Portfolio content has not been initialized.' });

    const cleanupErrors = await cleanupRemovedDocuments(previousContent, updated.content);
    res.json({
      success: true,
      data: updated.content.education,
      updated_at: updated.updated_at,
      ...(cleanupErrors.length ? { warning: 'Education saved, but one or more replaced documents could not be removed from storage.' } : {})
    });
  } catch (error) {
    if (error.statusCode === 400) {
      return res.status(400).json({ success: false, message: error.message });
    }
    console.error('Portfolio education update failed:', error);
    res.status(500).json({ success: false, message: 'Education could not be saved.' });
  }
};
