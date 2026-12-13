import slugify from 'slugify';
import Project from '../models/project.model.js';
import { deleteProjectImage, uploadProjectImage } from '../services/supabase-storage.service.js';

const parseBoolean = (value) => value === true || value === 'true';
const parseList = (value) => Array.isArray(value) ? value.filter(Boolean) : typeof value === 'string' ? value.split(',').map((item) => item.trim()).filter(Boolean) : [];
const PROJECT_STATUSES = ['planning', 'in_progress', 'completed', 'archived'];
const parseBuiltWith = (value) => {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === 'string') return value.split(',').map((item) => item.trim()).filter(Boolean);
  return [];
};

const cleanupProjectImage = async (storagePath) => {
  if (!storagePath) return null;
  try {
    await deleteProjectImage(storagePath);
    return null;
  } catch (error) {
    console.error(`Project image cleanup failed for ${storagePath}: ${error.message}`);
    return 'Project saved, but its previous image could not be deleted from storage.';
  }
};

export const createProject = async (req, res) => {
  let uploadedImage;
  try {
    const body = req.body || {};
    const { title, short_description, description, category, made_at, built_with, features, status, github_url, live_url, documentation_url, figma_url, youtube_url, start_date, end_date, order_index } = body;
    if (!title?.trim() || !short_description?.trim() || !category?.trim()) {
      return res.status(400).json({ success: false, message: 'Title, short description va category majburiy' });
    }
    if (status && !PROJECT_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Status planning, in_progress, completed yoki archived bo‘lishi kerak' });
    }

    if (req.file) uploadedImage = await uploadProjectImage(req.file);
    const project = await Project.create({
      title,
      slug: `${slugify(title, { lower: true, strict: true })}-${Date.now()}`,
      short_description: short_description || null,
      description,
      category: category || null,
      made_at: made_at || null,
      built_with: parseBuiltWith(built_with),
      status: status || 'draft',
      featured: parseBoolean(body.featured),
      published: parseBoolean(body.published),
      features: parseList(features),
      documentation_url: documentation_url || null,
      figma_url: figma_url || null,
      youtube_url: youtube_url || null,
      start_date: start_date || null,
      end_date: end_date || null,
      order_index: Number(order_index) || 0,
      github_url: github_url || null,
      live_url: live_url || null,
      image: uploadedImage?.url || null,
      image_storage_path: uploadedImage?.storagePath || null
    });

    res.status(201).json({ success: true, data: project });
  } catch (error) {
    const cleanupWarning = await cleanupProjectImage(uploadedImage?.storagePath);
    res.status(error.statusCode || 500).json({
      success: false,
      message: cleanupWarning ? `${error.message} ${cleanupWarning}` : error.message
    });
  }
};

export const getProjects = async (req, res) => {
  try {
    const projects = await Project.getAll(req.query);
    res.json({ success: true, count: projects.length, data: projects });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getProjectById = async (req, res) => {
  try {
    const project = await Project.getById(req.params.id);
    if (!project) return res.status(404).json({ success: false, message: 'Project topilmadi' });
    res.json({ success: true, data: project });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const getProjectBySlug = async (req, res) => {
  try {
    const project = await Project.getBySlug(req.params.slug);
    if (!project) return res.status(404).json({ success: false, message: 'Project topilmadi' });
    res.json({ success: true, data: project });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const updateProject = async (req, res) => {
  let uploadedImage;
  let projectSaved = false;
  try {
    const body = req.body || {};
    const current = await Project.getById(req.params.id);
    if (!current) return res.status(404).json({ success: false, message: 'Project topilmadi' });

    const title = body.title || current.title;
    if (body.status && !PROJECT_STATUSES.includes(body.status)) {
      return res.status(400).json({ success: false, message: 'Status noto‘g‘ri' });
    }
    if (req.file) uploadedImage = await uploadProjectImage(req.file);
    const removeImage = parseBoolean(body.remove_image) && !uploadedImage;
    const image = uploadedImage?.url || (removeImage ? null : current.image);
    const imageStoragePath = uploadedImage?.storagePath || (removeImage ? null : current.image_storage_path);

    const project = await Project.update(req.params.id, {
      title,
      slug: body.title ? `${slugify(title, { lower: true, strict: true })}-${Date.now()}` : current.slug,
      short_description: body.short_description ?? current.short_description,
      description: body.description ?? current.description,
      category: body.category ?? current.category,
      made_at: body.made_at ?? current.made_at,
      built_with: body.built_with === undefined ? current.built_with ?? [] : parseBuiltWith(body.built_with),
      status: body.status ?? current.status,
      featured: body.featured === undefined ? current.featured : parseBoolean(body.featured),
      published: body.published === undefined ? current.published : parseBoolean(body.published),
      features: body.features === undefined ? current.features : parseList(body.features),
      documentation_url: body.documentation_url ?? current.documentation_url,
      figma_url: body.figma_url ?? current.figma_url,
      youtube_url: body.youtube_url ?? current.youtube_url,
      start_date: body.start_date ?? current.start_date,
      end_date: body.end_date ?? current.end_date,
      order_index: body.order_index === undefined ? current.order_index : Number(body.order_index) || 0,
      github_url: body.github_url ?? current.github_url,
      live_url: body.live_url ?? current.live_url,
      image,
      image_storage_path: imageStoragePath
    });
    projectSaved = true;

    const warning = current.image_storage_path && current.image_storage_path !== imageStoragePath
      ? await cleanupProjectImage(current.image_storage_path)
      : null;
    res.json({ success: true, data: project, ...(warning ? { warning } : {}) });
  } catch (error) {
    const cleanupWarning = projectSaved ? null : await cleanupProjectImage(uploadedImage?.storagePath);
    res.status(error.statusCode || 500).json({
      success: false,
      message: cleanupWarning ? `${error.message} ${cleanupWarning}` : error.message
    });
  }
};

export const deleteProject = async (req, res) => {
  try {
    const current = await Project.getById(req.params.id);
    if (!current) return res.status(404).json({ success: false, message: 'Project topilmadi' });
    const deleted = await Project.delete(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, message: 'Project topilmadi' });
    const warning = await cleanupProjectImage(current.image_storage_path);
    res.json({
      success: true,
      message: "Project o'chirildi",
      ...(warning ? { warning } : {})
    });
  } catch (error) {
    res.status(error.statusCode || 500).json({ success: false, message: error.message });
  }
};
