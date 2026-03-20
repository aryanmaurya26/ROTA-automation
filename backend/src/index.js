require('dotenv').config();
const express = require('express');
const cors = require('cors');
const ticketsRouter = require('./routes/tickets');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/tickets', ticketsRouter);

const ticketsController = require('./controllers/ticketsController');
app.get('/api/resolved-tickets', ticketsController.listResolved);

app.get('/health', (_, res) => res.json({ ok: true }));

app.listen(PORT, () => {
  console.log(`ROTA QA Backend running on http://localhost:${PORT}`);
});
