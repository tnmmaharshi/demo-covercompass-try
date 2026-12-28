import http from 'k6/http'
import { check, sleep } from 'k6'

const BASE_URL = __ENV.PREVIEW_URL || 'http://127.0.0.1:4173'

export const options = {
  vus: 5,
  duration: '30s',
  thresholds: {
    http_req_failed: ['rate<0.01'], // Error rate under 1%
    http_req_duration: ['p(95)<500'], // p95 latency within SLO
    checks: ['rate>0.99'], // Business metric: the dashboard page is really served
  },
}

export default function () {
  const res = http.get(BASE_URL)
  check(res, {
    'status is 200': (r) => r.status === 200,
    'contains Control Tower title': (r) => r.body && r.body.includes('Agentic SDLC Control Tower'),
  })
  sleep(1)
}
