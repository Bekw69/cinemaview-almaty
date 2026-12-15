import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 20,
  duration: '20s',
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
    http_req_duration: ['p(95)<500'],
  },
};

const base = __ENV.API || 'http://host.docker.internal:8080/api';

export function setup() {
  const cinema = http.get(base + '/cinemas').json().find(c => c.demo);
  return http.get(base + '/showtimes?cinemaId=' + cinema.id).json()[0].id;
}

export default function (id) {
  const r = http.get(base + '/showtimes/' + id + '/seats');
  check(r, { 'demo seat map': res => res.status === 200 && res.json().seats.length === 96 });
  sleep(0.2);
}
