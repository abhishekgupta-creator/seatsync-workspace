
import dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });

import express from 'express';
import chatHandler from './api/chat.js';

const app = express();
const PORT = 3001;

app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'OK',
    message: 'SeatSync backend is running',
  });
});

app.post('/api/chat', chatHandler);

app.listen(PORT, () => {
  console.log(`SeatSync backend running at http://localhost:${PORT}`);
});
