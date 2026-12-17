import http from "k6/http";
import { check, sleep } from "k6";
import { Counter, Rate } from "k6/metrics";

const api = __ENV.API || "http://127.0.0.1:8080/api";
const users = Number(__ENV.VUS || "50");
const contention = __ENV.MODE === "race";
const holds = new Counter("successful_holds");
const conflicts = new Counter("seat_conflicts");
const errors = new Rate("unexpected_outcomes");
const expected = http.expectedStatuses(201, 409);
let token;

export const options = {
  scenarios: {
    buyers: contention
      ? { executor: "per-vu-iterations", vus: users, iterations: 1, maxDuration: "45s" }
      : {
          executor: "ramping-vus",
          startVUs: 1,
          stages: [
            { duration: "15s", target: users },
            { duration: "20s", target: users },
            { duration: "5s", target: 0 },
          ],
          gracefulRampDown: "15s",
        },
  },
  summaryTrendStats: ["avg", "med", "p(95)", "p(99)", "max"],
  thresholds: {
    unexpected_outcomes: ["rate==0"],
    http_req_failed: ["rate==0"],
    http_req_duration: ["p(95)<1000"],
    successful_holds: [contention ? "count==1" : "count>0"],
    seat_conflicts: [contention ? "count==" + (users - 1) : "count>=0"],
  },
};

function request(path, body, name) {
  const headers = {
    Authorization: "Bearer " + token,
    "Content-Type": "application/json",
    "Idempotency-Key": crypto.randomUUID(),
  };
  return http.post(api + path, JSON.stringify(body), {
    headers, tags: { name }, timeout: "12s",
    responseCallback: name === "hold" ? expected : http.expectedStatuses(200),
  });
}

export function setup() {
  const cinema = http.get(api + "/cinemas").json().find(c => c.demo);
  if (!cinema) throw new Error("A demo cinema is required");
  const shows = http.get(api + "/showtimes?cinemaId=" + cinema.id)
    .json().filter(s => Date.parse(s.startsAt) > Date.now() + 600000);
  if (!shows.length) throw new Error("No future shows");
  // The seeded shows share one immutable layout.
  const seats = http.get(api + "/showtimes/" + shows[0].id + "/seats")
    .json().seats.filter(s => s.status === "FREE").map(s => s.id);
  if (!seats.length) throw new Error("No free seats");
  return { shows: shows.map(s => s.id), seats };
}

export default function ({ shows, seats }) {
  if (!token) {
    const session = http.post(api + "/guest-sessions", null, { tags: { name: "guest" } });
    if (session.status !== 201) {
      errors.add(true);
      sleep(2);
      return;
    }
    token = session.json("token");
  }
  const pick = items => items[contention ? 0 : Math.floor(Math.random() * items.length)];
  const held = request("/bookings", { showtimeId: pick(shows), seatIds: [pick(seats)] }, "hold");
  const conflict = held.status === 409 && held.json("detail") === "SEAT_TAKEN";
  const ok = held.status === 201 && held.json("status") === "HELD";
  holds.add(ok ? 1 : 0);
  conflicts.add(conflict ? 1 : 0);
  errors.add(!check(held, { "hold or seat conflict": () => ok || conflict }));
  if (ok && !contention) {
    const order = held.json();
    const cancelled = request("/bookings/" + order.id + "/cancel", { version: order.version }, "cancel");
    errors.add(!check(cancelled, {
      "hold released": r => r.status === 200 && r.json("status") === "CANCELLED",
    }));
  }
  // In race mode leave the winner on hold until expiry, preventing a second winner.
  if (!contention) sleep(1 + Math.random());
}
