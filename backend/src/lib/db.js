const fs = require('fs');
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '../../data');

const TABLES = ['tickets', 'ticket_context', 'ai_output', 'resolved_tickets'];

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  for (const table of TABLES) {
    const filePath = path.join(DATA_DIR, `${table}.json`);
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, '[]', 'utf8');
    }
  }
}

function getFilePath(table) {
  return path.join(DATA_DIR, `${table}.json`);
}

function readTable(table) {
  ensureDataDir();
  const filePath = getFilePath(table);
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw);
}

function writeTable(table, data) {
  ensureDataDir();
  const filePath = getFilePath(table);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
}

function generateId() {
  return uuidv4();
}

function now() {
  return new Date().toISOString();
}

module.exports = {
  readTable,
  writeTable,
  generateId,
  now,
  ensureDataDir,
  DATA_DIR,
};
