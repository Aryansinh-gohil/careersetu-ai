import axios from 'axios';
import { fileURLToPath } from 'url';

export async function runSmokeTests({
  targetUrl = (process.env.SMOKE_TARGET_URL || 'http://localhost:5000').replace(/\/$/, ''),
  frontendUrl = process.env.SMOKE_FRONTEND_URL ? process.env.SMOKE_FRONTEND_URL.replace(/\/$/, '') : null,
} = {}) {
  const TARGET_URL = targetUrl;
  const FRONTEND_URL = frontendUrl;

  async function check(name, fn) {
    try {
      const detail = await fn();
      console.log(`PASS: ${name}${detail ? ` (${detail})` : ''}`);
      return true;
    } catch (err) {
      console.error(`FAIL: ${name} -> ${err.message}`);
      return false;
    }
  }

  const results = [];

  results.push(
    await check('Backend /health/live', async () => {
      const res = await axios.get(`${TARGET_URL}/health/live`, { timeout: 8000 });
      if (res.status !== 200 || res.data?.status !== 'ok') throw new Error(`Unexpected status ${res.status}`);
      return '200 ok';
    })
  );

  results.push(
    await check('Backend /health/ready', async () => {
      const res = await axios.get(`${TARGET_URL}/health/ready`, { timeout: 8000 });
      if (res.status !== 200 || res.data?.database !== 'connected') throw new Error('DB not ready');
      return '200 database connected';
    })
  );

  results.push(
    await check('OpenAPI /api/v1/openapi.json', async () => {
      const res = await axios.get(`${TARGET_URL}/api/v1/openapi.json`, { timeout: 8000 });
      if (res.status !== 200 || !res.data?.openapi) throw new Error('Invalid OpenAPI response');
      return res.data.openapi;
    })
  );

  results.push(
    await check('Protected route rejects unauthenticated access', async () => {
      const res = await axios.get(`${TARGET_URL}/api/v1/profile`, {
        validateStatus: () => true,
        timeout: 8000,
      });
      if (res.status !== 401) throw new Error(`Expected 401, got ${res.status}`);
      return '401 enforced';
    })
  );

  if (FRONTEND_URL) {
    results.push(
      await check('Frontend SPA root & deep link', async () => {
        const res = await axios.get(`${FRONTEND_URL}/app/jobs`, { timeout: 8000 });
        if (res.status !== 200) throw new Error(`Expected 200, got ${res.status}`);
        return '200 SPA served';
      })
    );
  }

  if (process.env.SMOKE_TEST_EMAIL && process.env.SMOKE_TEST_PASSWORD) {
    results.push(
      await check('Isolated test account login + IT/Govt read', async () => {
        const login = await axios.post(`${TARGET_URL}/api/v1/auth/login`, {
          email: process.env.SMOKE_TEST_EMAIL,
          password: process.env.SMOKE_TEST_PASSWORD,
        });
        const token = login.data?.data?.accessToken;
        if (!token) throw new Error('No accessToken returned');
        const [itRes, govRes] = await Promise.all([
          axios.get(`${TARGET_URL}/api/v1/jobs/it`, { headers: { Authorization: `Bearer ${token}` } }),
          axios.get(`${TARGET_URL}/api/v1/jobs/government`, { headers: { Authorization: `Bearer ${token}` } }),
        ]);
        return `IT=${itRes.data?.data?.length ?? 0}, Govt=${govRes.data?.data?.length ?? 0}`;
      })
    );
  }

  return results.every(Boolean);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSmokeTests().then((ok) => {
    if (!ok) process.exit(1);
  });
}
