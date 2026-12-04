import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

const DIR = path.resolve('.');
const envPath = path.join(DIR, '.env');
const recipientsPath = path.join(DIR, 'recipients.txt');
const templatePath = path.join(DIR, 'template.html');
const logPath = path.join(DIR, 'sent-log.txt');

function loadEnv(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const out = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim();
    out[key] = val;
  }
  return out;
}

function loadRecipients(filePath) {
  if (!fs.existsSync(filePath)) return [];
  const raw = fs.readFileSync(filePath, 'utf8');
  const set = new Set();
  for (const line of raw.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    for (const part of clean.split(/[;,]/)) {
      const email = part.trim();
      if (email && email.includes('@')) set.add(email);
    }
  }
  return [...set];
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isDryRun = process.argv.includes('--dry-run');
const env = { ...loadEnv(envPath), ...process.env };
const recipients = loadRecipients(recipientsPath);

if (recipients.length === 0) {
  console.error('❌ recipients.txt içinde geçerli e-posta bulunamadı.');
  process.exit(1);
}

if (!fs.existsSync(templatePath)) {
  console.error('❌ template.html bulunamadı.');
  process.exit(1);
}

const htmlBody = fs.readFileSync(templatePath, 'utf8');
const subject = env.EMAIL_SUBJECT || 'ROTA+ Emniyetteyim & ROTA+ NEXUS Tanıtımı';
const fromName = env.FROM_NAME || 'ROTA+ Ekibi';
const delayMs = Number(env.DELAY_MS || 1500);

console.log(`📧 Alıcı sayısı: ${recipients.length}`);
console.log(`📝 Konu: ${subject}`);

if (isDryRun) {
  console.log('🧪 DRY-RUN modu (gerçek mail gönderilmedi). Alıcılar:');
  recipients.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
  process.exit(0);
}

if (!env.SMTP_USER || !env.SMTP_PASS || env.SMTP_PASS.includes('buraya_')) {
  console.error('❌ Lütfen .env dosyasındaki SMTP_USER ve SMTP_PASS bilgilerini doldurun.');
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST || 'smtp.gmail.com',
  port: Number(env.SMTP_PORT || 465),
  secure: (env.SMTP_SECURE ?? 'true') === 'true',
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

await transporter.verify();
console.log('✓ SMTP bağlantısı doğrulandı. Gönderim başlıyor...\n');

let okCount = 0;
let failCount = 0;

for (let i = 0; i < recipients.length; i++) {
  const to = recipients[i];
  try {
    await transporter.sendMail({
      from: `"${fromName}" <${env.SMTP_USER}>`,
      to,
      subject,
      html: htmlBody,
    });
    okCount++;
    const line = `[${new Date().toISOString()}] OK -> ${to}`;
    console.log(`✓ (${i + 1}/${recipients.length}) Gönderildi: ${to}`);
    fs.appendFileSync(logPath, `${line}\n`);
  } catch (err) {
    failCount++;
    const line = `[${new Date().toISOString()}] FAIL -> ${to} | ${err.message}`;
    console.error(`✗ (${i + 1}/${recipients.length}) Hata (${to}): ${err.message}`);
    fs.appendFileSync(logPath, `${line}\n`);
  }
  if (i < recipients.length - 1 && delayMs > 0) {
    await sleep(delayMs);
  }
}

console.log(`\nTamamlandı! Başarılı: ${okCount}, Hatalı: ${failCount}`);
