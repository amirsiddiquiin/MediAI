const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const medicalRoutes = require('./routes/medical');
const authRoutes = require('./routes/auth');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '10kb' }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP, please try again later.'
});

app.use('/api/', limiter);

app.use('/api/medical', medicalRoutes);
app.use('/api/auth', authRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'Medical Assistant API is running' });
});

app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ 
    error: 'Something went wrong!',
    message: err.message 
  });
});

// Start the server when this file is run directly, regardless of NODE_ENV.
// Vercel imports the app as a serverless handler, so it must not call listen().
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🏥 Medical Assistant Server running on port ${PORT}`);
  });
}

// Export for Vercel serverless
module.exports = app;
