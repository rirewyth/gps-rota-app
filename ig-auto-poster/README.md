# ROTA+ Instagram Otomatik Gönderi Sistemi

Resmi **Meta Instagram Graph API** kullanarak `queue.json` içindeki gönderileri otomatik yayınlar.

## 1. Gereksinimler
1. Instagram hesabınız **İşletme (Business)** veya **İçerik Üreticisi (Creator)** hesabına çevrilmiş ve bir **Facebook Sayfasına** bağlı olmalı.
2. [Meta for Developers](https://developers.facebook.com/) üzerinden bir uygulama oluşturup `instagram_basic` ve `instagram_content_publish` izinleriyle uzun ömürlü **Access Token** alın.
3. `.env.example` dosyasını `.env` olarak kopyalayıp doldurun:
   ```env
   IG_USER_ID=17841400000000000
   IG_ACCESS_TOKEN=EAAG...
   GRAPH_API_VERSION=v21.0
   ```

## 2. Bağlantıyı Test Etme
```bash
cd ig-auto-poster
npm run check-token
```

## 3. Kuyruğa Gönderi Ekleme (`queue.json`)
Hazır olan gönderilerin `"status"` değerini `"pending"` yapın (görsel/video URL'leri internette açık `https://...` adresleri olmalıdır):
- **Tek Görsel:** `"mediaType": "IMAGE"`, `"imageUrl": "https://..."`
- **Carousel:** `"mediaType": "CAROUSEL"`, `"mediaUrls": ["https://...", "https://..."]`
- **Reels:** `"mediaType": "REELS"`, `"videoUrl": "https://..."`
- İsteğe bağlı zamanlama: `"scheduledAt": "2026-12-04T18:00:00+03:00"`

## 4. Çalıştırma
```bash
npm run status     # Kuyruktaki gönderi sayılarını gösterir
npm run dry-run    # Sıradaki gönderiyi yayınlamadan önizler
npm run post-next  # Sıradaki uygun "pending" gönderiyi Instagram'da paylaşır
```

Otomatik zamanlama için Windows Görev Zamanlayıcı veya sohbet içinde `/schedule` komutunu kullanabilirsiniz.
