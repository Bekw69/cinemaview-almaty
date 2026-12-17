import Cinema from "./Cinema";
import type { Show } from "./model";
export const dynamic = "force-dynamic";
export default async function Home() {
  const api = process.env.CINEMA_API || "http://127.0.0.1:8080/api";
  const options = () => ({
    cache: "no-store" as const,
    signal: AbortSignal.timeout(5000),
  });
  let shows: Show[] | null = null;
  try {
    const [cinema] = await (await fetch(api + "/cinemas", options())).json();
    if (cinema) {
      const res = await fetch(
        api + "/showtimes?cinemaId=" + encodeURIComponent(cinema.id),
        options(),
      );
      if (res.ok) shows = await res.json();
    } else shows = [];
  } catch {}
  return <Cinema initial={shows} />;
}
