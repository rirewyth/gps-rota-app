import fs from 'node:fs';
import path from 'node:path';
import nodemailer from 'nodemailer';

const DIR = path.resolve('.');
const envPath = path.join(DIR, '.env');
const recipientsPath = path.join(DIR, 'recipients.txt');
const unsubscribedPath = path.join(DIR, 'unsubscribed.txt');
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

function loadEmailSet(filePath) {
  if (!fs.existsSync(filePath)) return new Set();
  const raw = fs.readFileSync(filePath, 'utf8');
  const set = new Set();
  for (const line of raw.split(/\r?\n/)) {
    const clean = line.trim();
    if (!clean || clean.startsWith('#')) continue;
    for (const part of clean.split(/[;,]/)) {
      const email = part.trim().toLowerCase();
      if (email && email.includes('@')) set.add(email);
    }
  }
  return set;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isDryRun = process.argv.includes('--dry-run');
const env = { ...loadEnv(envPath), ...process.env };
const unsubscribedSet = loadEmailSet(unsubscribedPath);
const allRecipients = [...loadEmailSet(recipientsPath)];
const recipients = allRecipients.filter((email) => !unsubscribedSet.has(email));
const skippedOptOutCount = allRecipients.length - recipients.length;

if (recipients.length === 0) {
  console.error('❌ Gönderilecek izinli (ret listesinde olmayan) geçerli e-posta bulunamadı.');
  process.exit(1);
}

if (!fs.existsSync(templatePath)) {
  console.error('❌ template.html bulunamadı.');
  process.exit(1);
}

// 6563 sayılı ETK m.6, m.7, m.8 zorunlu alan kontrolleri
const requiredLegalVars = [
  'SENDER_TITLE',
  'SENDER_MERSIS_OR_VKN',
  'SENDER_ADDRESS',
  'SENDER_PHONE',
  'UNSUBSCRIBE_EMAIL',
  'UNSUBSCRIBE_URL',
];

const missingLegalVars = requiredLegalVars.filter(
  (k) => !env[k] || env[k].includes('DOLDURULACAK') || env[k].includes('buraya_'),
);

const rawTemplate = fs.readFileSync(templatePath, 'utf8');
const subject = env.EMAIL_SUBJECT || 'ROTA+ Emniyetteyim & ROTA+ NEXUS Tanıtımı';
const fromName = env.FROM_NAME || env.SENDER_TITLE || 'ROTA+';
const delayMs = Number(env.DELAY_MS || 1500);

console.log(`📧 Toplam liste: ${allRecipients.length} | Ret listesi nedeniyle atlanan: ${skippedOptOutCount} | Gönderilecek: ${recipients.length}`);
console.log(`📝 Konu: ${subject}`);

if (missingLegalVars.length > 0) {
  console.warn(`⚠️ 6563 ETK zorunlu gönderen/ret alanları eksik: ${missingLegalVars.join(', ')}`);
}

if (isDryRun) {
  console.log('🧪 DRY-RUN modu (gerçek mail gönderilmedi). Gönderilecek alıcılar:');
  recipients.forEach((r, i) => console.log(`  ${i + 1}. ${r}`));
  process.exit(0);
}

// Canlı gönderimde 6563 ETK emniyet kilitleri
if (env.IYS_CONSENT_CONFIRMED !== 'true') {
  console.error(
    '❌ 6563 ETK ENGELİ: Tüm alıcıların İYS / önceden alınmış ticari elektronik ileti onayı doğrulanmadan gönderim yapılamaz.\n' +
    '   İYS onaylarını doğruladıktan sonra .env dosyasına IYS_CONSENT_CONFIRMED=true ekleyin.',
  );
  process.exit(1);
}

if (missingLegalVars.length > 0) {
  console.error(
    `❌ 6563 ETK ENGELİ: Gönderen kimliği, adres veya ret (çıkış) bilgileri eksik: ${missingLegalVars.join(', ')}\n` +
    '   Lütfen .env dosyasında bu alanları doldurmadan toplu gönderim yapmayın.',
  );
  process.exit(1);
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
console.log('✓ SMTP bağlantısı doğrulandı. 6563 ETK uyumlu gönderim başlıyor...\n');

let okCount = 0;
let failCount = 0;

for (let i = 0; i < recipients.length; i++) {
  const to = recipients[i];
  const sep = env.UNSUBSCRIBE_URL.includes('?') ? '&' : '?';
  const unsubLink = `${env.UNSUBSCRIBE_URL}${sep}email=${encodeURIComponent(to)}&action=unsubscribe`;
  const unsubMailto = `mailto:${env.UNSUBSCRIBE_EMAIL}?subject=${encodeURIComponent('Ticari İleti Ret / Abonelikten Çık')}&body=${encodeURIComponent(`Lütfen ${to} adresini ticari ileti listenizden çıkarın.`)}`;

  const htmlBody = rawTemplate
    .replaceAll('{{SENDER_TITLE}}', escapeHtml(env.SENDER_TITLE))
    .replaceAll('{{SENDER_MERSIS_OR_VKN}}', escapeHtml(env.SENDER_MERSIS_OR_VKN))
    .replaceAll('{{SENDER_ADDRESS}}', escapeHtml(env.SENDER_ADDRESS))
    .replaceAll('{{SENDER_PHONE}}', escapeHtml(env.SENDER_PHONE))
    .replaceAll('{{UNSUBSCRIBE_EMAIL}}', escapeHtml(env.UNSUBSCRIBE_EMAIL))
    .replaceAll('{{UNSUBSCRIBE_LINK}}', unsubLink)
    .replaceAll('{{UNSUBSCRIBE_MAILTO}}', unsubMailto)
    .replaceAll('{{RECIPIENT_EMAIL}}', escapeHtml(to));

  try {
    await transporter.sendMail({
      from: `"${fromName}" <${env.SMTP_USER}>`,
      replyTo: env.UNSUBSCRIBE_EMAIL,
      to,
      subject,
      html: htmlBody,
      headers: {
        'List-Unsubscribe': `<${unsubLink}>, <mailto:${env.UNSUBSCRIBE_EMAIL}?subject=unsubscribe>`,
        'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
      },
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

console.log(`\nTamamlandı! Başarılı: ${okCount}, Hatalı: ${failCount}, Ret nedeniyle atlanan: ${skippedOptOutCount}`);
