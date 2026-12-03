import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ENV_PATH = path.join(__dirname, '.env');
const QUEUE_PATH = path.join(__dirname, 'queue.json');

function loadEnv() {
  if (!fs.existsSync(ENV_PATH)) return;
  const lines = fs.readFileSync(ENV_PATH, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!(key in process.env)) process.env[key] = val;
  }
}

loadEnv();

const IG_USER_ID = process.env.IG_USER_ID?.trim() || '';
const IG_ACCESS_TOKEN = process.env.IG_ACCESS_TOKEN?.trim() || '';
const API_VERSION = process.env.GRAPH_API_VERSION?.trim() || 'v21.0';
const BASE_URL = `https://graph.facebook.com/${API_VERSION}`;

function readQueue() {
  if (!fs.existsSync(QUEUE_PATH)) return [];
  return JSON.parse(fs.readFileSync(QUEUE_PATH, 'utf8'));
}

function writeQueue(items) {
  fs.writeFileSync(QUEUE_PATH, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
}

async function graphRequest(endpoint, { method = 'GET', params = {} } = {}) {
  const url = new URL(`${BASE_URL}${endpoint}`);
  const form = new URLSearchParams();
  form.set('access_token', IG_ACCESS_TOKEN);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      form.set(k, String(v));
    }
  }

  let res;
  if (method === 'GET') {
    for (const [k, v] of form.entries()) url.searchParams.set(k, v);
    res = await fetch(url);
  } else {
    res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
    });
  }

  const data = await res.json();
  if (!res.ok || data.error) {
    const msg = data.error?.message || `HTTP ${res.status}`;
    throw new Error(`Meta Graph API hatası: ${msg}`);
  }
  return data;
}

async function waitForContainer(creationId, maxAttempts = 20) {
  for (let i = 0; i < maxAttempts; i++) {
    const info = await graphRequest(`/${creationId}`, {
      params: { fields: 'status_code,status' },
    });
    if (info.status_code === 'FINISHED') return;
    if (info.status_code === 'ERROR' || info.status_code === 'EXPIRED') {
      throw new Error(`Medya işleme başarısız (${info.status_code}): ${info.status || ''}`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  throw new Error('Medya işleme zaman aşımına uğradı.');
}

async function publishPost(item) {
  const type = (item.mediaType || 'IMAGE').toUpperCase();
  let creationId;

  if (type === 'CAROUSEL') {
    const urls = Array.isArray(item.mediaUrls) ? item.mediaUrls : [];
    if (urls.length < 2 || urls.length > 10) {
      throw new Error('CAROUSEL için mediaUrls içinde 2-10 arası görsel URL gerekir.');
    }
    const childIds = [];
    for (const mediaUrl of urls) {
      const child = await graphRequest(`/${IG_USER_ID}/media`, {
        method: 'POST',
        params: { image_url: mediaUrl, is_carousel_item: 'true' },
      });
      await waitForContainer(child.id);
      childIds.push(child.id);
    }
    const parent = await graphRequest(`/${IG_USER_ID}/media`, {
      method: 'POST',
      params: {
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption: item.caption || '',
      },
    });
    creationId = parent.id;
  } else if (type === 'REELS') {
    if (!item.videoUrl) throw new Error('REELS için videoUrl zorunludur.');
    const container = await graphRequest(`/${IG_USER_ID}/media`, {
      method: 'POST',
      params: {
        media_type: 'REELS',
        video_url: item.videoUrl,
        caption: item.caption || '',
      },
    });
    creationId = container.id;
  } else {
    if (!item.imageUrl) throw new Error('IMAGE için imageUrl zorunludur.');
    const container = await graphRequest(`/${IG_USER_ID}/media`, {
      method: 'POST',
      params: {
        image_url: item.imageUrl,
        caption: item.caption || '',
      },
    });
    creationId = container.id;
  }

  await waitForContainer(creationId);
  const published = await graphRequest(`/${IG_USER_ID}/media_publish`, {
    method: 'POST',
    params: { creation_id: creationId },
  });
  return published.id;
}

function requireCredentials() {
  if (!IG_USER_ID || !IG_ACCESS_TOKEN) {
    console.error('Hata: ig-auto-poster/.env dosyasında IG_USER_ID ve IG_ACCESS_TOKEN tanımlı olmalı.');
    console.error('Örnek için ig-auto-poster/.env.example dosyasını kopyalayın.');
    process.exit(1);
  }
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const queue = readQueue();

  if (args.has('--status')) {
    const counts = queue.reduce((acc, item) => {
      const s = item.status || 'unknown';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});
    console.log('Kuyruk durumu:', counts);
    return;
  }

  if (args.has('--find-account')) {
    if (!IG_ACCESS_TOKEN) {
      console.error('Hata: ig-auto-poster/.env dosyasında IG_ACCESS_TOKEN tanımlı olmalı.');
      process.exit(1);
    }
    try {
      const mePage = await graphRequest('/me', {
        params: { fields: 'id,name,instagram_business_account{id,username}' },
      });
      if (mePage.instagram_business_account) {
        const ig = mePage.instagram_business_account;
        console.log(`Sayfa: ${mePage.name} (${mePage.id}) -> IG_USER_ID: ${ig.id} (@${ig.username || ''})`);
        return;
      }
    } catch (_) {}

    const pages = await graphRequest('/me/accounts', {
      params: { fields: 'id,name,instagram_business_account{id,username}' },
    });
    const list = Array.isArray(pages.data) ? pages.data : [];
    if (list.length === 0) {
      console.log('Bağlı Facebook Sayfası bulunamadı.');
      return;
    }
    for (const p of list) {
      const ig = p.instagram_business_account;
      console.log(`Sayfa: ${p.name} (${p.id}) -> IG_USER_ID: ${ig ? `${ig.id} (@${ig.username || ''})` : 'Bağlı IG hesabı yok'}`);
    }
    return;
  }

  if (args.has('--check')) {
    requireCredentials();
    const me = await graphRequest(`/${IG_USER_ID}`, {
      params: { fields: 'id,username,media_count' },
    });
    console.log('Bağlantı başarılı:', me);
    return;
  }

  const now = Date.now();
  const nextIdx = queue.findIndex((item) => {
    if (item.status !== 'pending') return false;
    if (!item.scheduledAt) return true;
    const ts = Date.parse(item.scheduledAt);
    return Number.isNaN(ts) || ts <= now;
  });

  if (nextIdx === -1) {
    console.log('Yayınlanacak "pending" durumunda gönderi yok.');
    return;
  }

  const target = queue[nextIdx];
  if (args.has('--dry-run')) {
    console.log('Dry-run — sıradaki gönderi:', target);
    return;
  }

  requireCredentials();
  console.log(`Yayınlanıyor: ${target.id} (${target.mediaType || 'IMAGE'})...`);
  try {
    const igMediaId = await publishPost(target);
    queue[nextIdx] = {
      ...target,
      status: 'posted',
      postedAt: new Date().toISOString(),
      igMediaId,
      error: null,
    };
    writeQueue(queue);
    console.log(`Başarıyla paylaşıldı! IG Media ID: ${igMediaId}`);
  } catch (err) {
    queue[nextIdx] = {
      ...target,
      status: 'failed',
      failedAt: new Date().toISOString(),
      error: err.message,
    };
    writeQueue(queue);
    console.error('Paylaşım hatası:', err.message);
    process.exit(1);
  }
}

main();
