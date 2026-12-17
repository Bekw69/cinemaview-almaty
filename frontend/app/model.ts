export type Show = {
  id: string;
  movieId: string;
  movieTitle: string;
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
const films = [
  {
    art: "horizon",
    title: "За горизонтом",
    genre: "Фантастика",
    extra: "Приключения",
    age: "12+",
    description:
      "В поисках нового дома для человечества экипаж отправляется к далёкой планете, откуда пришёл загадочный сигнал.",
  },
  {
    art: "pulse",
    title: "Красная линия",
    genre: "Боевик",
    extra: "Драма",
    age: "16+",
    description:
      "Ночные улицы Алматы становятся трассой для двух братьев. К утру только один из них сможет исполнить давнюю мечту.",
  },
  {
    art: "summer",
    title: "Наше лето",
    genre: "Мелодрама",
    extra: "Комедия",
    age: "12+",
    description:
      "Случайная встреча на берегу озера даёт двум давним друзьям шанс переписать финал их последнего школьного лета.",
  },
  {
    art: "island",
    title: "Тайный лес",
    genre: "Мультфильм",
    extra: "Приключения",
    age: "6+",
    description:
      "Маленькая панда с большим рюкзаком идёт за светлячками, чтобы вернуть исчезнувшие звёзды на небо.",
  },
  {
    art: "fog",
    title: "В тумане",
    genre: "Триллер",
    extra: "Детектив",
    age: "16+",
    description:
      "Спустя десять лет следователь возвращается в горный городок. Из леса снова доносится сигнал пропавшей экспедиции.",
  },
];
export const film = (show: Show) =>
  films.find(
    (_, i) => show.movieId === "40000000-0000-0000-0000-00000000000" + (i + 1),
  ) ?? {
    title: show.movieTitle,
    art: "horizon",
    genre: "Кино",
    extra: "",
    age: "",
    description: "",
  };
export const art = (show: Show) => "/films/" + film(show).art + ".webp";
export const money = (n: number) => n.toLocaleString("ru-RU") + " ₸";
export const duration = (s: Show) =>
  Math.floor(s.durationMinutes / 60) +
  " ч " +
  (s.durationMinutes % 60) +
  " мин";
const format = (
  date: string,
  opts: Intl.DateTimeFormatOptions,
  locale = "ru-RU",
) =>
  new Date(date).toLocaleString(locale, { timeZone: "Asia/Almaty", ...opts });
export const day = (s: Show) =>
  format(s.startsAt, { day: "numeric", month: "long" });
export const weekday = (s: Show) => format(s.startsAt, { weekday: "short" });
export const time = (s: Show) =>
  format(s.startsAt, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
export const label = (s: Seat) =>
  s.rowNumber + " ряд · " + s.seatNumber + " место";
export const hallName = (s: Show) => s.hallName.replace("Hall ", "Зал ");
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
  SEAT_TAKEN: "Место уже заняли. Выберите другое свободное кресло.",
  STALE_VERSION: "Заказ изменён в другой вкладке. Проверьте актуальные места.",
  BOOKING_EXPIRED: "Время брони истекло. Выберите места заново.",
  SHOWTIME_STARTED: "Сеанс уже начался. Выберите другое время.",
  UNKNOWN:
    "Ответ сервера не получен. Повторите запрос, чтобы узнать результат.",
  MISSING: "Заказ недоступен этому браузеру.",
  OFFLINE: "Не удалось связаться с кинотеатром. Проверьте подключение.",
};
