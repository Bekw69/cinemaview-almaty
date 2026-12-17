export type Show = {
  id: string;
  movieId: string;
  movieTitle: string;
  artKey: string;
  genre: string;
  secondaryGenre: string;
  ageRating: string;
  description: string;
  durationMinutes: number;
  startsAt: string;
  hallName: string;
  priceKzt: number;
};
export type Seat = {
  id: string;
  rowNumber: number;
  seatNumber: number;
  xM: number;
  yM: number;
  zM: number;
  eyeHeightM: number;
  status: "FREE" | "HELD" | "SOLD";
};
export type Hall = {
  showtimeId: string;
  geometryVerified: boolean;
  screen: { widthM: number; heightM: number; centerYM: number };
  seats: Seat[];
};
export type Booking = {
  id: string;
  showtimeId: string;
  status: "HELD" | "CONFIRMED" | "CANCELLED" | "EXPIRED";
  version: number;
  expiresAt: string;
  seatIds: string[];
  totalKzt: number;
  tickets: { id: string; seatId: string }[];
};
export type RecordItem = {
  show: Show;
  id: string;
  labels: Record<string, string>;
};
export const film = (show: Show) => ({
  title: show.movieTitle,
  art: show.artKey ?? "horizon",
  genre: show.genre ?? "Film",
  extra: show.secondaryGenre ?? "",
  age: show.ageRating ?? "",
  description: show.description ?? "",
});
export const art = (show: Show) => "/films/" + film(show).art + ".webp";
export const money = (n: number) => n.toLocaleString("en-GB") + " ₸";
export const duration = (s: Show) =>
  Math.floor(s.durationMinutes / 60) + "h " + (s.durationMinutes % 60) + "m";
const format = (
  date: string,
  opts: Intl.DateTimeFormatOptions,
  locale = "en-GB",
) =>
  new Date(date).toLocaleString(locale, { timeZone: "Asia/Almaty", ...opts });
export const day = (s: Show) =>
  format(s.startsAt, { day: "numeric", month: "long" });
export const weekday = (s: Show) => format(s.startsAt, { weekday: "short" });
export const time = (s: Show) =>
  format(s.startsAt, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const label = (s: Seat) =>
  "Row " + s.rowNumber + " · Seat " + s.seatNumber;
export const hallName = (s: Show) => s.hallName;
export function historyItems(): RecordItem[] {
  try {
    return JSON.parse(localStorage.getItem("cv-orders") || "[]");
  } catch {
    return [];
  }
}
export function saveOrder(item: RecordItem) {
  localStorage.setItem(
    "cv-orders",
    JSON.stringify([item, ...historyItems().filter((i) => i.id !== item.id)]),
  );
}
export async function read<T>(path: string): Promise<T> {
  const r = await fetch("/api/" + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(r.status === 404 ? "MISSING" : "OFFLINE");
  return r.json();
}
export type Command = {
  path: string;
  body: object;
  key: string;
  method: "POST" | "PUT";
};
export async function send(cmd: Command): Promise<Booking> {
  for (let attempt = 0; attempt < 3; attempt++) {
    let response: Response | undefined;
    try {
      response = await fetch("/api/" + cmd.path, {
        method: cmd.method,
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": cmd.key,
        },
        body: JSON.stringify(cmd.body),
        signal: AbortSignal.timeout(16000),
      });
      if (response.ok) return await response.json();
    } catch {
      response = undefined;
    }
    if (response && response.status < 500)
      throw new Error(
        (await response.json().catch(() => ({}))).detail || "REJECTED",
      );
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  throw new Error("UNKNOWN");
}
export const messages: Record<string, string> = {
  HOLD_LIMIT: "You can hold up to 10 seats across all shows. Check My tickets.",
  SEAT_TAKEN: "Someone took that seat. Please choose another.",
  STALE_VERSION: "Your booking changed in another tab. Check your seats.",
  BOOKING_EXPIRED: "Your hold expired. Choose your seats again.",
  SHOWTIME_STARTED: "This show has started. Choose another time.",
  UNKNOWN: "No response from the server. Retry to check the result.",
  MISSING: "This booking is unavailable in this browser.",
  OFFLINE: "Cannot reach the cinema. Check your connection.",
};
