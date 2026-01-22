// src/server.js
require('dotenv').config();
const http = require('http');
const app = require('./app');
const { checkConnection } = require('./config/database');

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  // Check database connection
  const dbConnected = await checkConnection();
  if (!dbConnected) {
    console.error('❌ Failed to connect to database. Exiting...');
    process.exit(1);
  }

  const server = http.createServer(app);

  server.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   🚀 Enterprise CRM API Server                            ║
║                                                           ║
║   Environment: ${(process.env.NODE_ENV || 'development').padEnd(40)}║
║   Port: ${PORT.toString().padEnd(49)}║
║   API Version: ${(process.env.API_VERSION || 'v1').padEnd(41)}║
║                                                           ║
║   📚 API Endpoints: http://localhost:${PORT}/api/${process.env.API_VERSION || 'v1'}           ║
║   🏥 Health Check:  http://localhost:${PORT}/api/health          ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
  });

  // Handle unhandled promise rejections
  process.on('unhandledRejection', (err) => {
    console.error('❌ Unhandled Rejection:', err.message);
    server.close(() => process.exit(1));
  });

  // Handle uncaught exceptions
  process.on('uncaughtException', (err) => {
    console.error('❌ Uncaught Exception:', err.message);
    server.close(() => process.exit(1));
  });

  // Graceful shutdown
  process.on('SIGTERM', () => {
    console.log('📴 SIGTERM received. Shutting down gracefully...');
    server.close(() => {
      console.log('👋 Process terminated');
      process.exit(0);
    });
  });
};

startServer();