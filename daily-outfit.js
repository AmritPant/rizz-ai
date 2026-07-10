#!/usr/bin/env node
/**
 * Rizz AI — daily outfit pipeline
 * [launchd 7:00 AM] -> Google Calendar API -> prompt -> `claude -p` -> WhatsApp
 *
 * First-time setup:   node daily-outfit.js --login   (Google OAuth + WhatsApp QR)
 * Normal run:         node daily-outfit.js
 */
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { google } = require('googleapis');
const { authenticate } = require('@google-cloud/local-auth');

const ROOT = __dirname;
require('dotenv').config({ path: path.join(ROOT, '.env') });
if (!process.env.WHATSAPP_NUMBER) {
  console.error('Missing WHATSAPP_NUMBER — copy .env.example to .env and fill it in.');
  process.exit(1);
}
const SCOPES = ['https://www.googleapis.com/auth/calendar.readonly'];
const TOKEN_PATH = path.join(ROOT, 'token.json');
const CREDENTIALS_PATH = path.join(ROOT, 'credentials.json');

/* ---------- 1. Google Calendar ---------- */
async function authorize() {
  try {
    const saved = JSON.parse(fs.readFileSync(TOKEN_PATH, 'utf8'));
    return google.auth.fromJSON(saved);
  } catch {
    // No saved token -> one-time browser consent flow
    const client = await authenticate({ scopes: SCOPES, keyfilePath: CREDENTIALS_PATH });
    const keys = JSON.parse(fs.readFileSync(CREDENTIALS_PATH, 'utf8'));
    const key = keys.installed || keys.web;
    fs.writeFileSync(TOKEN_PATH, JSON.stringify({
      type: 'authorized_user',
      client_id: key.client_id,
      client_secret: key.client_secret,
      refresh_token: client.credentials.refresh_token,
    }));
    return client;
  }
}

async function fetchTodayEvents(auth) {
  const calendar = google.calendar({ version: 'v3', auth });
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(); end.setHours(23, 59, 59, 999);
  const res = await calendar.events.list({
    calendarId: process.env.CALENDAR_ID || 'primary',
    timeMin: start.toISOString(),
    timeMax: end.toISOString(),
    singleEvents: true,
    orderBy: 'startTime',
  });
  return (res.data.items || []).map((e) => {
    const time = e.start.dateTime
      ? new Date(e.start.dateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : 'All day';
    const loc = e.location ? ` @ ${e.location}` : '';
    return `- ${time}  ${e.summary || '(no title)'}${loc}`;
  });
}

/* ---------- 2. Build the wardrobe prompt ---------- */
function formatWardrobeLog(data) {
  if (!data.items.length) return '(no wardrobe items logged yet)';
  const header = '| Name | Category | Purchase Date | Last Worn | Last Cleaned | Clean Method | Wears Since Clean | Status |\n' +
    '|------|----------|---------------|-----------|--------------|--------------|-------------------|--------|';
  const rows = data.items.map((i) =>
    `| ${i.name} | ${i.category} | ${i.purchaseDate || ''} | ${i.lastWorn || ''} | ${i.lastCleaned || ''} | ${i.cleanMethod || ''} | ${i.wearsSinceClean ?? 0} | ${i.status} |`
  );
  return [header, ...rows].join('\n');
}

function buildPrompt(events) {
  const role = fs.readFileSync(path.join(ROOT, 'wardrobe-prompt.txt'), 'utf8');
  const dataPath = path.join(ROOT, 'data', 'wardrobe.json');
  const data = fs.existsSync(dataPath)
    ? JSON.parse(fs.readFileSync(dataPath, 'utf8'))
    : { profile: { styles: [], moodboard: [] }, items: [] };
  const styles = data.profile.styles.length ? data.profile.styles.join(', ') : '(no style preference set)';
  const eventBlock = events.length ? events.join('\n') : '(no calendar events today)';
  return [
    role,
    `Today: ${new Date().toDateString()}`,
    `User's style preferences: ${styles}`,
    `Today's calendar events:\n${eventBlock}`,
    `Wardrobe Log:\n${formatWardrobeLog(data)}`,
    'Give today\'s outfit recommendation now.',
  ].join('\n\n');
}

/* ---------- 3. Claude Code CLI (echo "$DATA" | claude -p) ---------- */
function askClaude(prompt) {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'claude', ['-p'],
      { maxBuffer: 10 * 1024 * 1024, timeout: 300000 },
      (err, stdout, stderr) => {
        if (err) return reject(new Error(`claude CLI failed: ${err.message}\n${stderr}`));
        resolve(stdout.trim());
      }
    );
    child.stdin.write(prompt);
    child.stdin.end();
  });
}

/* ---------- 4. WhatsApp via whatsapp-web.js ---------- */
async function sendWhatsApp(text) {
  const { Client, LocalAuth } = require('whatsapp-web.js');
  const qrcode = require('qrcode-terminal');
  const client = new Client({
    authStrategy: new LocalAuth({ dataPath: path.join(ROOT, '.wwebjs_auth') }),
    puppeteer: { headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] },
  });
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WhatsApp client timed out (120s)')), 120000);
    client.on('qr', (qr) => {
      console.log('\nScan with WhatsApp -> Settings -> Linked devices:');
      qrcode.generate(qr, { small: true });
    });
    client.on('ready', () => { clearTimeout(timer); resolve(); });
    client.on('auth_failure', (m) => { clearTimeout(timer); reject(new Error(`WhatsApp auth failure: ${m}`)); });
    client.initialize();
  });
  const digits = process.env.WHATSAPP_NUMBER.replace(/\D/g, '');
  const numberId = await client.getNumberId(digits);
  if (!numberId) throw new Error(`WhatsApp: no account found for ${digits}`);
  await client.sendMessage(numberId._serialized, text);
  await new Promise((r) => setTimeout(r, 5000)); // let the send flush before closing
  await client.destroy();
}

/* ---------- Main ---------- */
(async () => {
  if (process.argv.includes('--login')) {
    await authorize();
    console.log('Google Calendar authorized (token.json saved).');
    await sendWhatsApp('Rizz AI is linked. You will get your outfit at 7:00 AM.');
    console.log('WhatsApp linked and test message sent.');
    return;
  }
  const auth = await authorize();
  const events = await fetchTodayEvents(auth);
  const reply = await askClaude(buildPrompt(events));
  if (!reply) throw new Error('Empty response from claude -p');
  await sendWhatsApp(reply);
  console.log(`[${new Date().toISOString()}] Outfit sent (${events.length} events).`);
})().catch((err) => {
  console.error(`[${new Date().toISOString()}]`, err.message);
  process.exit(1);
});
