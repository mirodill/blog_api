import cors from 'cors';
import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';
import path from 'path';
import { fileURLToPath } from 'url';

// Route-lar
import authRoutes from './routes/auth.routes.js'; 
import projectRoutes from './routes/project.routes.js';
import tagRoutes from './routes/tag.routes.js';
import categoryRoutes from './routes/category.routes.js';
import adminRoutes from './routes/admin.routes.js';
import interactionRoutes from './routes/interaction.routes.js';
import experienceRoutes from './routes/experience.routes.js';
import contactRoutes from './routes/contact.routes.js';
import userRoutes from './routes/user.routes.js';
import reactionRoutes from './routes/reaction.routes.js';
import viewRoutes from './routes/view.routes.js';
import analyticsRoutes from './routes/analytics.routes.js';
import portfolioContentRoutes from './routes/portfolioContent.routes.js';
import './bot/telegramBot.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

// 1. Ruxsat berilgan manzillar ro'yxati (CORS uchun)
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://mavlonov.uz',
  'https://www.mavlonov.uz'
];

// 2. CORS sozlamasi — eng BIRINCHI middleware
app.use(cors({
  origin: function (origin, callback) {
    if (!origin || allowedOrigins.indexOf(origin) !== -1) {
      callback(null, true);
    } else {
      callback(new Error('CORS xatosi: Ushbu manzilga ruxsat berilmagan!'));
    }
  },
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  credentials: true 
}));

app.use(express.json({ limit: '10mb' })); 
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// 3. Static papka (Rasmlar uchun)
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// 4. HTTP server va Socket.io ni sozlash
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// io obyektini app-ga biriktiramiz (botda ishlatish uchun)
app.set('socketio', io); 

io.on('connection', (socket) => {
  console.log('Dashboard ulandi:', socket.id);
});

// 5. Health check endpointlar
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Blog API ishlayapti' });
});

app.get('/api/v1/health', (req, res) => {
  res.json({ success: true, message: 'OK' });
});

// 6. API yo'nalishlari
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/tags', tagRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/interactions', interactionRoutes);
app.use('/api/v1/experiences', experienceRoutes);
app.use('/api/v1/contact', contactRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/reactions', reactionRoutes);
app.use('/api/v1/views', viewRoutes);
app.use('/api/v1/analytics', analyticsRoutes);
app.use('/api/v1/content', portfolioContentRoutes);

// httpServer va io ni eksport qilamiz
export { app, httpServer, io };