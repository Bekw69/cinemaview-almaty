"use client";
import { useLanguage, LanguagePicker } from "./language";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Box,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Search,
  Ticket,
  TicketCheck,
  X,
} from "lucide-react";
import { Show, RecordItem, Booking, historyItems, read, art } from "./model";
import Checkout from "./Checkout";
import { Viewer } from "./Viewer";

type Screen =
  | { kind: "schedule" }
  | { kind: "tickets" }
  | { kind: "about" }
  | { kind: "film" | "preview"; show: Show }
  | { kind: "order"; show: Show; record?: RecordItem };
const nav = ["Movies", "Showtimes", "Cinema"];
function Brand() {
  return (
    <span className="brand">
      <svg
        viewBox="0 0 40 40"
        width="37"
        height="37"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M25 7a15 15 0 1 0 0 26"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
        />
        <path
          d="M17 12q0-2 2-1l16 8q2 1 0 2l-16 8q-2 1-2-1z"
          fill="currentColor"
        />
      </svg>
      CineSight
    </span>
  );
}
function Details({ show }: { show: Show }) {
  const { film, duration } = useLanguage();
  const f = film(show);
  return (
    <div className="meta">
      <span className="age">{f.age}</span>
      <span>
        {[f.genre, f.extra]
          .filter(Boolean)
          .join(", ")
          .toLowerCase()
          .replace(/^./, (x) => x.toUpperCase())}
      </span>
      <i />
      <span>
        <Clock3 size={16} />
        {duration(show)}
      </span>
    </div>
  );
}
function Schedule({ shows, open }: { shows: Show[]; open: (s: Show) => void }) {
  const { film, day, weekday, time, hallName, duration, money } = useLanguage();
  const dates = [...new Map(shows.map((s) => [day(s), s])).values()];
  const [chosen, choose] = useState(shows[0].id);
  const current = day(dates.find((s) => chosen === s.id) ?? shows[0]);
  return (
    <>
      <div className="dates">
        {dates.map((s) => (
          <button
            key={s.id}
            aria-pressed={day(s) === current}
            onClick={() => choose(s.id)}
          >
            {weekday(s)}
            <strong>{day(s)}</strong>
          </button>
        ))}
      </div>
      <div className="times">
        {shows
          .filter((s) => day(s) === current)
          .map((s) => (
            <button key={s.id} onClick={() => open(s)}>
              <strong>{time(s)}</strong>
              <div>
                <b>{film(s).title}</b>
                <small>
                  {hallName(s)} · 2D · {duration(s)}
                </small>
              </div>
              <b>{money(s.priceKzt)}</b>
              <ChevronRight size={19} />
            </button>
          ))}
      </div>
    </>
  );
}
function Orders({ open }: { open: (item: RecordItem) => void }) {
  const { film, t, day, time } = useLanguage();
  const [items] = useState(historyItems);
  const [info, set] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    const status = {
      HELD: "On hold",
      CONFIRMED: "Purchased",
      EXPIRED: "Expired",
      CANCELLED: "Cancelled",
    };
    for (const item of items)
      read<Booking>("bookings/" + item.id)
        .then((b) => {
          if (alive) set((old) => ({ ...old, [item.id]: status[b.status] }));
        })
        .catch(() => {
          if (alive) set((old) => ({ ...old, [item.id]: "Offline" }));
        });
    return () => {
      alive = false;
    };
  }, [items]);
  return (
    <>
      <h2>{t("My tickets")}</h2>
      <p>
        {items.length
          ? t("Orders made in this browser")
          : t("Your holds and tickets will appear here.")}
      </p>
      <div className="times">
        {items.map((i) => (
          <button key={i.id} onClick={() => open(i)}>
            <img src={art(i.show)} alt="" />
            <div>
              <b>{film(i.show).title}</b>
              <small>
                {day(i.show)} · {time(i.show)}
              </small>
            </div>
            <span>{t(info[i.id] || "…")}</span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
    </>
  );
}
export default function Cinema({ initial }: { initial: Show[] | null }) {
  const { t, film, duration } = useLanguage();
  const [index, setIndex] = useState(0),
    [genre, setGenre] = useState(""),
    [query, search] = useState(""),
    [searching, toggle] = useState(false);
  const [stack, setStack] = useState<Screen[]>([]),
    [now, setNow] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const page = stack.at(-1);
  const push = (s: Screen) => setStack((prev) => [...prev, s]);
  const back = () => setStack((prev) => prev.slice(0, -1));
  const close = () => setStack([]);
  const open = (show: Show) => push({ kind: "order", show });
  const shows = (initial || []).filter((s) => Date.parse(s.startsAt) > now);
  const movies = Array.from(
    new Map([...shows].reverse().map((s) => [s.movieId, s])).values(),
  ).sort((a, b) => a.movieId.localeCompare(b.movieId));
  const show = movies[index % movies.length];
  const visible = movies.filter(
    (s) =>
      (!genre || [s.genre, s.secondaryGenre].includes(genre)) &&
      [film(s).title, s.movieTitle].some((title) =>
        title.toLowerCase().includes(query.trim().toLowerCase()),
      ),
  );
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (page) {
      dialog.current?.showModal();
      dialog.current?.scrollTo(0, 0);
    } else dialog.current?.close();
  }, [page]);
  const about = () => push({ kind: "about" });
  const schedule = () => push({ kind: "schedule" });
  const tickets = () => push({ kind: "tickets" });
  const feature = (s: Show) => push({ kind: "film", show: s });
  const move = (by: number) =>
    setIndex((index + movies.length + by) % movies.length);
  const navLinks = nav.map((name, i) => (
    <button
      key={t(name)}
      onClick={
        [
          () => window.scrollTo({ top: 0, behavior: "smooth" }),
          schedule,
          about,
        ][i]
      }
    >
      {t(name)}
    </button>
  ));
  return (
    <>
      <header>
        <div className="wrap bar">
          <a href="/" aria-label="CineSight">
            <Brand />
          </a>
          <nav>{navLinks}</nav>
          <div className="tools">
            <button onClick={about} className="city">
              <MapPin size={18} />
              {t("Almaty")}
            </button>
            <LanguagePicker />
            <button
              onClick={tickets}
              className="my"
              aria-label={t("My tickets")}
            >
              <Ticket size={20} /> <span>{t("My tickets")}</span>
            </button>
          </div>
        </div>
      </header>
      {show ? (
        <main>
          <section className="hero">
            <img
              key={show.movieId}
              className="heroArt"
              src={art(show)}
              alt=""
              fetchPriority="high"
            />
            <div className="wrap feature">
              <div className="copy" key={index}>
                <div className="overline">
                  <span />
                  {t("Spotlight")}
                </div>
                <h1>{film(show).title}</h1>
                <Details show={show} />
                <p>{film(show).description}</p>
                <div className="actions">
                  <button className="primary" onClick={() => feature(show)}>
                    <Ticket size={21} />
                    {t("Get tickets")}
                  </button>
                  <button
                    className="glass"
                    onClick={() => push({ kind: "preview", show })}
                  >
                    <Box size={21} />
                    {t("Explore in 3D")}
                  </button>
                </div>
              </div>
              <div className="controls">
                <div className="dots">
                  {movies.map((s, i) => (
                    <button
                      key={s.movieId}
                      onClick={() => setIndex(i)}
                      aria-label={t("Show") + " " + film(s).title}
                      aria-pressed={s === show}
                    />
                  ))}
                </div>
                <div className="arrows">
                  <button
                    className="round"
                    aria-label={t("Previous movie")}
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    className="round"
                    aria-label={t("Next movie")}
                    onClick={() => move(1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
            </div>
          </section>
          <section className="wrap listing">
            <div className="sectionHead">
              <h2>{t("Now showing")}</h2>
              <div className="filters">
                <button
                  className="icon"
                  aria-label={
                    searching ? t("Close search") : t("Search movies")
                  }
                  onClick={() => {
                    toggle(!searching);
                    search("");
                  }}
                >
                  {searching ? <X /> : <Search size={21} />}
                </button>
                <label className="select">
                  <select
                    aria-label={t("Genre")}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                  >
                    <option value="">{t("All genres")}</option>
                    {Array.from(
                      new Set(
                        movies.flatMap((s) => [s.genre, s.secondaryGenre]),
                      ),
                    )
                      .filter(Boolean)
                      .map((g) => (
                        <option key={g} value={g}>
                          {t(g)}
                        </option>
                      ))}
                  </select>
                  <ChevronDown size={16} />
                </label>
              </div>
            </div>
            {searching && (
              <input
                className="search"
                autoFocus
                type="search"
                placeholder={t("Movie title")}
                value={query}
                onChange={(e) => search(e.target.value)}
              />
            )}
            <div className="grid">
              {visible.map((s) => (
                <button
                  className="film"
                  key={s.movieId}
                  onClick={() => feature(s)}
                >
                  <div className="poster">
                    <img src={art(s)} alt="" />
                    <span className="age">{film(s).age}</span>
                    <span className="hover">
                      <Ticket /> {t("See showtimes")}
                    </span>
                  </div>
                  <strong>{film(s).title}</strong>
                  <small>
                    {film(s).genre} · {duration(s)}
                  </small>
                </button>
              ))}
            </div>
            {!visible.length && (
              <p>
                {t("No movies match these filters.")}{" "}
                <button
                  className="text"
                  onClick={() => {
                    setGenre("");
                    search("");
                  }}
                >
                  {t("Clear filters")}
                </button>
              </p>
            )}
          </section>
        </main>
      ) : (
        <div className="wrap empty">
          <h2>
            {initial
              ? t("No upcoming shows")
              : t("Showtimes temporarily unavailable")}
          </h2>
          <button className="primary" onClick={() => location.reload()}>
            {t("Refresh")}
          </button>
        </div>
      )}
      <footer className="wrap">
        <span>© CineSight · {t("Almaty")}</span>
        <span>{t("Demo cinema · Simulated payment")}</span>
      </footer>
      <div className="mobileNav">
        {navLinks}
        <button onClick={tickets}>{t("Tickets")}</button>
      </div>
      <dialog
        ref={dialog}
        aria-label="CineSight"
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
        className={
          page?.kind === "order" || page?.kind === "preview" ? "wide" : ""
        }
      >
        <article>
          <div className="modalTop">
            {stack.length > 1 ? (
              <button onClick={back}>
                <ArrowLeft size={18} /> {t("Back")}
              </button>
            ) : (
              <Brand />
            )}
            <LanguagePicker />
            <button className="round" aria-label={t("Close")} onClick={close}>
              <X size={20} />
            </button>
          </div>
          {page?.kind === "film" && (
            <>
              <div
                className="intro"
                style={{
                  backgroundImage:
                    "linear-gradient(90deg,#131419 0%,transparent 110%),url(" +
                    art(page.show) +
                    ")",
                }}
              >
                <h2>{film(page.show).title}</h2>
                <Details show={page.show} />
                <p>{film(page.show).description}</p>
              </div>
              <h3>{t("Choose a showtime")}</h3>
            </>
          )}
          {(page?.kind === "schedule" || page?.kind === "film") && (
            <>
              {page.kind === "schedule" && <h2>{t("Showtimes")}</h2>}
              {shows.some(
                (s) =>
                  page.kind === "schedule" || s.movieId === page.show.movieId,
              ) ? (
                <Schedule
                  key={page.kind}
                  shows={shows.filter(
                    (s) =>
                      page.kind === "schedule" ||
                      s.movieId === page.show.movieId,
                  )}
                  open={open}
                />
              ) : (
                <p>{t("No more shows")}</p>
              )}
            </>
          )}
          {page?.kind === "about" && (
            <>
              <h2>CineSight {t("Almaty")}</h2>
              <p>
                {t(
                  "Our demo hall has 96 seats in eight rows. The 3D model is approximate. All showtimes use Almaty time.",
                )}
              </p>
              <p>
                {t(
                  "Hold your seats for up to five minutes. Before you pay, check the view from your seat and switch seats if you like. Payment is simulated. You will not be charged.",
                )}
              </p>
              <button className="primary" onClick={schedule}>
                <CalendarDays /> {t("Showtimes")}
              </button>
            </>
          )}
          {page?.kind === "tickets" && (
            <Orders
              open={(record) =>
                push({ kind: "order", show: record.show, record })
              }
            />
          )}
          {page?.kind === "preview" && (
            <>
              <h2>{t("Explore in 3D")}</h2>
              <Viewer show={page.show} />
              <button className="primary" onClick={() => feature(page.show)}>
                <TicketCheck />
                {t("See showtimes")}
              </button>
            </>
          )}
          {page?.kind === "order" && (
            <Checkout
              key={page.record?.id || page.show.id}
              show={page.show}
              record={page.record}
              close={close}
            />
          )}
        </article>
      </dialog>
    </>
  );
}
