#!/usr/bin/env node
/**
 * Rizz AI website: onboarding, wardrobe management, and the
 * "Hunt" feature (asks `claude -p` to search the web for shopping
 * suggestions matching your style).
 *
 * Run: npm run web   ->   http://localhost:3838
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFile } = require('child_process');
const express = require('express');

const ROOT = __dirname;
require('dotenv').config({ path: path.join(ROOT, '.env') });
const DATA_PATH = path.join(ROOT, 'data', 'wardrobe.json');
const PORT = process.env.PORT || 3838;

const DEFAULT_DATA = {
  onboardingComplete: false,
  profile: { styles: [], moodboard: [] },
  items: [],
};

const CATEGORIES = [
  'Normal College/Office Days',
  'Home Casual',
  'Sports & Gym',
  'Formals',
  'Special Travel & Occasions',
];

function readData() {
  if (!fs.existsSync(DATA_PATH)) {
    fs.mkdirSync(path.dirname(DATA_PATH), { recursive: true });
    fs.writeFileSync(DATA_PATH, JSON.stringify(DEFAULT_DATA, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
}

function writeData(data) {
  fs.writeFileSync(DATA_PATH, JSON.stringify(data, null, 2));
}

const app = express();
app.use(express.json());
app.use(express.static(path.join(ROOT, 'public')));

app.get('/api/wardrobe', (req, res) => {
  res.json(readData());
});

app.get('/api/categories', (req, res) => {
  res.json(CATEGORIES);
});

app.post('/api/onboarding', (req, res) => {
  const { styles, moodboard, items } = req.body || {};
  const data = readData();
  data.profile.styles = Array.isArray(styles) ? styles : [];
  data.profile.moodboard = Array.isArray(moodboard) ? moodboard : [];
  data.items = (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    id: crypto.randomUUID(),
  }));
  data.onboardingComplete = true;
  writeData(data);
  res.json(data);
});

app.post('/api/items', (req, res) => {
  const data = readData();
  const item = { ...req.body, id: crypto.randomUUID() };
  data.items.push(item);
  writeData(data);
  res.status(201).json(item);
});

app.put('/api/items/:id', (req, res) => {
  const data = readData();
  const idx = data.items.findIndex((i) => i.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Item not found' });
  data.items[idx] = { ...data.items[idx], ...req.body, id: data.items[idx].id };
  writeData(data);
  res.json(data.items[idx]);
});

app.delete('/api/items/:id', (req, res) => {
  const data = readData();
  const before = data.items.length;
  data.items = data.items.filter((i) => i.id !== req.params.id);
  if (data.items.length === before) return res.status(404).json({ error: 'Item not found' });
  writeData(data);
  res.status(204).end();
});

app.post('/api/moodboard', (req, res) => {
  const { url } = req.body || {};
  if (!url) return res.status(400).json({ error: 'url is required' });
  const data = readData();
  data.profile.moodboard.push(url);
  writeData(data);
  res.json(data.profile.moodboard);
});

app.delete('/api/moodboard/:index', (req, res) => {
  const data = readData();
  const idx = Number(req.params.index);
  if (Number.isNaN(idx) || idx < 0 || idx >= data.profile.moodboard.length) {
    return res.status(404).json({ error: 'Index out of range' });
  }
  data.profile.moodboard.splice(idx, 1);
  writeData(data);
  res.json(data.profile.moodboard);
});

/* ---------- Hunt: ask claude -p to search the web for shopping ideas ---------- */
const HUNT_SCHEMA = {
  type: 'object',
  properties: {
    suggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          description: { type: 'string' },
          whyItFits: { type: 'string' },
          estimatedPrice: { type: 'string' },
          link: { type: 'string' },
        },
        required: ['name', 'description', 'link'],
      },
    },
  },
  required: ['suggestions'],
};

app.post('/api/hunt', (req, res) => {
  const { category, notes } = req.body || {};
  if (!category) return res.status(400).json({ error: 'category is required' });

  const data = readData();
  const styles = data.profile.styles.join(', ') || '(no style preference set)';
  const existing = data.items
    .filter((i) => i.category === category)
    .map((i) => `- ${i.name} (${i.status})`)
    .join('\n') || '(none)';

  const prompt = [
    `You are a personal shopping scout. The user's style preferences: ${styles}.`,
    `They want more options for the "${category}" wardrobe category.`,
    `Items they already own in this category:\n${existing}`,
    notes ? `Extra notes from the user: ${notes}` : '',
    'Search the web for 4-6 real, currently purchasable clothing items that fit their style ' +
      'and fill gaps in this category. For each, give a short description, why it fits their ' +
      'style, an estimated price, and a direct product link.',
  ].filter(Boolean).join('\n\n');

  execFile(
    'claude',
    ['-p', prompt, '--allowedTools', 'WebSearch', '--output-format', 'json', '--json-schema', JSON.stringify(HUNT_SCHEMA)],
    { maxBuffer: 10 * 1024 * 1024, timeout: 120000 },
    (err, stdout, stderr) => {
      if (err) {
        console.error('[hunt] claude CLI failed:', err.message, stderr);
        return res.status(502).json({ error: 'Hunt failed: claude CLI error', detail: err.message });
      }
      try {
        const envelope = JSON.parse(stdout);
        const payload = JSON.parse(envelope.result);
        return res.json(payload);
      } catch (parseErr) {
        console.error('[hunt] failed to parse claude output:', parseErr.message, stdout);
        return res.status(502).json({ error: 'Hunt failed: could not parse suggestions', detail: parseErr.message });
      }
    }
  );
});

// Bind to loopback only: the API has no auth and /api/hunt runs the claude CLI,
// so it must not be reachable from the local network.
app.listen(PORT, '127.0.0.1', () => {
  console.log(`Rizz AI running at http://localhost:${PORT}`);
});
