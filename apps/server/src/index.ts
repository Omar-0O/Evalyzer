import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { assertValidProductionSecret } from './middleware/auth.js';

if (process.env.NODE_ENV === 'production') {
  if (!process.env.DATABASE_URL?.trim()) {
    throw new Error('DATABASE_URL environment variable must be set in production');
  }
  assertValidProductionSecret();
}

const HOST = process.env.HOST || '0.0.0.0';
const PORT = Number(process.env.PORT) || 4000;
const app = createApp();

const server = app.listen(PORT, HOST, () => {
  console.log(`✨ Evalyzer Backend API running on http://${HOST}:${PORT}`);
});

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down Evalyzer API gracefully...`);

  const forceExitTimer = setTimeout(() => {
    console.error('Forced shutdown after 10s timeout');
    process.exit(1);
  }, 10_000);
  forceExitTimer.unref();

  server.close(async () => {
    try {
      await prisma.$disconnect();
    } catch (err) {
      console.error('Error disconnecting Prisma:', err);
    }
    process.exit(0);
  });
}

process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});
process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err);
  void shutdown('uncaughtException');
});
