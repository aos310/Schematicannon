/* LITE 在线版 · 资源缓存 Service Worker
 * 策略：清单驱动 + cache-first + SHA-256 校验
 * 材质本体不在本仓库，按需从 assets-cdn 分支（jsDelivr）拉取并缓存到本机 Cache Storage。
 */
const CACHE_NAME = 'lite-assets-v94';
const MANIFEST_URL = 'manifest.json';

let manifestPromise = null;
function getManifest() {
  if (!manifestPromise) {
    manifestPromise = fetch(MANIFEST_URL, { cache: 'no-cache' })
      .then(r => r.json())
      .catch(e => { manifestPromise = null; throw e; });
  }
  return manifestPromise;
}

// 用 Web Crypto 计算 SHA-256（SW 与页面均为安全上下文时可用）
async function sha256Hex(buf) {
  const digest = await crypto.subtle.digest('SHA-256', buf);
  return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// 把请求 URL 归一化为清单里的 path（兼容 /repo/ 子路径部署）
function toAssetPath(url) {
  const u = new URL(url);
  const needle = '/assets/';
  const i = u.pathname.indexOf(needle);
  if (i >= 0) return u.pathname.slice(i + 1);           // assets/...
  const j = u.pathname.indexOf('/litematic/');
  if (j >= 0) return u.pathname.slice(j + 1);           // litematic/...
  return null;
}

self.addEventListener('install', event => {
  self.skipWaiting();
  // 预缓存清单本身
  event.waitUntil(
    caches.open(CACHE_NAME).then(c => c.add(MANIFEST_URL)).catch(() => {})
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const path = toAssetPath(req.url);
  if (!path) return; // 非材质请求不拦截

  event.respondWith(handleAsset(req, path));
});

async function handleAsset(req, path) {
  const cache = await caches.open(CACHE_NAME);
  // 1) 命中缓存直接返回
  const hit = await cache.match(req);
  if (hit) return hit;

  // 2) 读清单拿到 CDN 地址与校验值
  let entry;
  try {
    const manifest = await getManifest();
    entry = manifest.files.find(f => f.path === path);
  } catch (e) { /* 清单读取失败，走原请求 */ }

  // 3) 拉 CDN 并校验
  if (entry) {
    try {
      const resp = await fetch(entry.url, { mode: 'cors' });
      if (!resp.ok) throw new Error('CDN ' + resp.status);
      const buf = await resp.arrayBuffer();
      const hash = await sha256Hex(buf);
      if (hash !== entry.sha256) {
        console.error('[LITE SW] 校验失败，拒绝缓存:', path, hash, entry.sha256);
        // 校验失败仍返回内容以保证可用，但不缓存
        return new Response(buf, { headers: { 'Content-Type': resp.headers.get('Content-Type') || 'application/octet-stream' } });
      }
      const out = new Response(buf, {
        headers: {
          'Content-Type': resp.headers.get('Content-Type') || 'application/octet-stream',
          'X-LITE-Cached': '1'
        }
      });
      cache.put(req, out.clone()); // 写入本机缓存
      return out;
    } catch (e) {
      console.warn('[LITE SW] CDN 拉取失败:', path, e.message);
    }
  }

  // 4) 兜底：原始网络请求（本地 assets/ 存在的场景）
  return fetch(req);
}

// 页面可通过 postMessage 触发预加载全部材质
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'PRELOAD') {
    event.waitUntil((async () => {
      const manifest = await getManifest();
      const cache = await caches.open(CACHE_NAME);
      let done = 0;
      await Promise.all(manifest.files.map(async f => {
        try {
          const key = new Request(f.path, { mode: 'cors' });
          if (await cache.match(key)) { done++; return; }
          const resp = await fetch(f.url, { mode: 'cors' });
          const buf = await resp.arrayBuffer();
          if (await sha256Hex(buf) === f.sha256) {
            await cache.put(key, new Response(buf, { headers: { 'Content-Type': resp.headers.get('Content-Type') || 'application/octet-stream' } }));
          }
        } catch (e) { /* 单个失败不影响其他 */ }
        done++;
        event.source.postMessage({ type: 'PROGRESS', done, total: manifest.files.length });
      }));
      event.source.postMessage({ type: 'DONE' });
    })());
  }
});
