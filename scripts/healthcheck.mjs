import assert from 'node:assert/strict';
import fs from 'node:fs';
import { io as Client } from 'socket.io-client';

const LIVE_URL = process.env.BUNKER_URL || 'https://bunker-ua-game.onrender.com';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchWithColdStartRetry(url, { attempts = 3, timeoutMs = 65000 } = {}) {
  let lastErr = null;
  const totalStart = Date.now();

  for (let i = 1; i <= attempts; i += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      // Render free tier may briefly return 502/503 while container wakes up
      if ((res.status === 502 || res.status === 503) && i < attempts) {
        await sleep(8000);
        continue;
      }
      return { res, elapsedMs: Date.now() - totalStart, attempt: i };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      if (i < attempts) {
        await sleep(8000);
      }
    }
  }
  throw lastErr || new Error(`Failed to fetch ${url} after ${attempts} attempts`);
}

function connectSocket(playerId) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('WebSocket connect timeout (25s)')), 25000);
    const sock = Client(LIVE_URL, {
      transports: ['websocket'],
      auth: { playerId }
    });
    sock.once('connect', () => {
      clearTimeout(timer);
      resolve(sock);
    });
    sock.once('connect_error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
  });
}

function writeGithubSummary(markdown) {
  const summaryPath = process.env.GITHUB_STEP_SUMMARY;
  if (summaryPath) {
    try {
      fs.appendFileSync(summaryPath, `${markdown}\n`, 'utf-8');
    } catch {
      // ignore summary write errors
    }
  }
}

try {
  // 1. Healthcheck endpoint (handles Render free-tier cold start)
  const {
    res: healthRes,
    elapsedMs: healthMs,
    attempt: healthAttempt
  } = await fetchWithColdStartRetry(`${LIVE_URL}/api/health`, { attempts: 3, timeoutMs: 65000 });
  assert.equal(healthRes.status, 200, `/api/health повернув статус ${healthRes.status}`);
  const healthData = await healthRes.json();
  assert.equal(healthData.status, 'ok', `Неочікувана відповідь healthcheck: ${JSON.stringify(healthData)}`);

  // 2. Main frontend page
  const { res: pageRes, elapsedMs: pageMs } = await fetchWithColdStartRetry(`${LIVE_URL}/`, {
    attempts: 2,
    timeoutMs: 25000
  });
  assert.equal(pageRes.status, 200, `Головна сторінка повернула статус ${pageRes.status}`);
  const html = await pageRes.text();
  assert(
    html.includes('БУНКЕР // Термінал Виживання'),
    'Головна сторінка не містить очікуваного заголовка гри'
  );

  // 3. Real-time Socket.io room lifecycle check
  const wsStart = Date.now();
  const s1 = await connectSocket('hc_probe_host');
  const s2 = await connectSocket('hc_probe_guest');

  const createAck = await new Promise((r) =>
    s1.emit('room:create', { playerId: 'hc_probe_host', nickname: 'АвтоПеревірка' }, r)
  );
  assert(createAck?.ok && createAck?.code, `Не вдалося створити тестову кімнату: ${JSON.stringify(createAck)}`);

  const joinAck = await new Promise((r) =>
    s2.emit('room:join', { code: createAck.code, playerId: 'hc_probe_guest', nickname: 'Зонд2' }, r)
  );
  assert(joinAck?.ok, `Не вдалося приєднатися до тестової кімнати: ${JSON.stringify(joinAck)}`);

  await new Promise((r) => s2.emit('room:leave', { playerId: 'hc_probe_guest' }, r));
  await new Promise((r) => s1.emit('room:leave', { playerId: 'hc_probe_host' }, r));
  s1.disconnect();
  s2.disconnect();
  const wsMs = Date.now() - wsStart;

  const result = {
    ok: true,
    url: LIVE_URL,
    healthLatencyMs: healthMs,
    wakeUpAttempts: healthAttempt,
    pageLatencyMs: pageMs,
    websocketRoundtripMs: wsMs,
    activeRooms: healthData.activeRooms,
    serverUptimeSec: healthData.uptimeSec,
    checkedAt: new Date().toISOString()
  };

  console.log(JSON.stringify(result, null, 2));

  writeGithubSummary(`## ✅ Сервер «Бункер» працює справно
| Параметр | Значення |
| :--- | :--- |
| **Публічний URL** | ${LIVE_URL} |
| **HTTP \`/api/health\`** | \`200 OK\` (${healthMs} мс, спроба #${healthAttempt}) |
| **Головна сторінка** | \`200 OK\` (${pageMs} мс) |
| **WebSocket (Socket.io кімната)** | Успішно створено, підключено й очищено (${wsMs} мс) |
| **Активних кімнат** | ${healthData.activeRooms} |
| **Аптайм контейнера** | ${healthData.uptimeSec} с |
| **Час перевірки (UTC)** | ${result.checkedAt} |
`);

  process.exit(0);
} catch (err) {
  const errMsg = err?.message || String(err);
  console.error(
    JSON.stringify(
      {
        ok: false,
        url: LIVE_URL,
        error: errMsg,
        checkedAt: new Date().toISOString()
      },
      null,
      2
    )
  );

  writeGithubSummary(`## 🚨 Помилка перевірки сервера «Бункер»
- **URL:** ${LIVE_URL}
- **Помилка:** \`${errMsg}\`
- **Час (UTC):** ${new Date().toISOString()}
`);

  process.exit(1);
}
