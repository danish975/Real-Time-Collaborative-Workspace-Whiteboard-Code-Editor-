import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { connectRedis, disconnectRedis } from './config/redis';
import { initializeSocket } from './socket';
import { initializeYjsServer } from './yjs/yjsServer';
import { apiLimiter } from './middleware/rateLimiter';
import authRoutes from './routes/auth';
import workspaceRoutes from './routes/workspace';
import codeRoutes from './routes/code';

async function main() {
  // ============================================
  // Express App Setup
  // ============================================
  const app = express();
  const server = http.createServer(app);

  // ============================================
  // Middleware
  // ============================================
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(compression());
  app.use(cors({
    origin: env.CLIENT_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  }));
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());
  app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  // Rate limiting
  app.use('/api/', apiLimiter);

  // ============================================
  // Health Check
  // ============================================
  app.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    });
  });

  // ============================================
  // API Routes
  // ============================================
  app.use('/api/auth', authRoutes);
  app.use('/api/workspaces', workspaceRoutes);
  app.use('/api/code', codeRoutes);

  // ============================================
  // Error Handler
  // ============================================
  app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled error:', err);
    res.status(err.status || 500).json({
      error: env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
    });
  });

  // ============================================
  // Connect to Services
  // ============================================
  await connectDatabase();
  await connectRedis();

  // ============================================
  // Initialize Socket.io
  // ============================================
  initializeSocket(server);

  // ============================================
  // Initialize Y.js WebSocket Server
  // ============================================
  initializeYjsServer(server);

  // ============================================
  // Start Server
  // ============================================
  server.listen(env.PORT, () => {
    console.log(`
╔══════════════════════════════════════════════╗
║   🚀 Collaborative Workspace Server         ║
║   ----------------------------------------   ║
║   HTTP:      http://localhost:${env.PORT}          ║
║   WebSocket: ws://localhost:${env.PORT}            ║
║   Y.js WS:   ws://localhost:${env.PORT}/yjs/*      ║
║   Mode:      ${env.NODE_ENV.padEnd(30)}  ║
╚══════════════════════════════════════════════╝
    `);
  });

  // ============================================
  // Graceful Shutdown
  // ============================================
  const shutdown = async (signal: string) => {
    console.log(`\n${signal} received. Shutting down gracefully...`);
    server.close(() => {
      console.log('HTTP server closed');
    });
    await disconnectRedis();
    await disconnectDatabase();
    process.exit(0);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((error) => {
  console.error('Fatal error starting server:', error);
  process.exit(1);
});
