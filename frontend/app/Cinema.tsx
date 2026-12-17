"use client";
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
import {
  Show,
  RecordItem,
  Booking,
  historyItems,
  read,
  film,
  art,
  day,
  weekday,
  time,
  hallName,
  money,
  duration,
} from "./model";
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
      CinemaView
    </span>
  );
}
function Details({ show }: { show: Show }) {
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
  const dates = [...new Map(shows.map((s) => [day(s), s])).values()];
  const [chosen, choose] = useState(day(shows[0]));
  const current = dates.some((s) => chosen === day(s)) ? chosen : day(shows[0]);
  return (
    <>
      <div className="dates">
        {dates.map((s) => (
          <button
            key={day(s)}
            aria-pressed={day(s) === current}
            onClick={() => choose(day(s))}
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
      <h2>My tickets</h2>
      <p>
        {items.length
          ? "Orders made in this browser"
          : "Your holds and tickets will appear here."}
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
            <span>{info[i.id] || "…"}</span>
            <ChevronRight size={18} />
          </button>
        ))}
      </div>
    </>
  );
}
export default function Cinema({ initial }: { initial: Show[] | null }) {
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
      (!genre || [film(s).genre, film(s).extra].includes(genre)) &&
      film(s).title.toLowerCase().includes(query.trim().toLowerCase()),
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
      key={name}
      onClick={
        [
          () => window.scrollTo({ top: 0, behavior: "smooth" }),
          schedule,
          about,
        ][i]
      }
    >
      {name}
    </button>
  ));
  return (
    <>
      <header>
        <div className="wrap bar">
          <a href="/" aria-label="CinemaView">
            <Brand />
          </a>
          <nav>{navLinks}</nav>
          <div className="tools">
            <button onClick={about} className="city">
              <MapPin size={18} />
              Almaty
            </button>
            <button onClick={tickets} className="my" aria-label="My tickets">
              <Ticket size={20} /> <span>My tickets</span>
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
                  Spotlight
                </div>
                <h1>{film(show).title}</h1>
                <Details show={show} />
                <p>{film(show).description}</p>
                <div className="actions">
                  <button className="primary" onClick={() => feature(show)}>
                    <Ticket size={21} />
                    Get tickets
                  </button>
                  <button
                    className="glass"
                    onClick={() => push({ kind: "preview", show })}
                  >
                    <Box size={21} />
                    Explore in 3D
                  </button>
                </div>
              </div>
              <div className="controls">
                <div className="dots">
                  {movies.map((s, i) => (
                    <button
                      key={s.movieId}
                      onClick={() => setIndex(i)}
                      aria-label={"Show " + film(s).title}
                      aria-pressed={s === show}
                    />
                  ))}
                </div>
                <div className="arrows">
                  <button
                    className="round"
                    aria-label="Previous movie"
                    onClick={() => move(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    className="round"
                    aria-label="Next movie"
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
              <h2>Now showing</h2>
              <div className="filters">
                <button
                  className="icon"
                  aria-label={searching ? "Close search" : "Search movies"}
                  onClick={() => {
                    toggle(!searching);
                    search("");
                  }}
                >
                  {searching ? <X /> : <Search size={21} />}
                </button>
                <label className="select">
                  <select
                    aria-label="Genre"
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                  >
                    <option value="">All genres</option>
                    {Array.from(
                      new Set(
                        movies.flatMap((s) => [film(s).genre, film(s).extra]),
                      ),
                    )
                      .filter(Boolean)
                      .map((g) => (
                        <option key={g}>{g}</option>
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
                placeholder="Movie title"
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
                      <Ticket /> See showtimes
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
                No movies match these filters.{" "}
                <button
                  className="text"
                  onClick={() => {
                    setGenre("");
                    search("");
                  }}
                >
                  Clear filters
                </button>
              </p>
            )}
          </section>
        </main>
      ) : (
        <div className="wrap empty">
          <h2>
            {initial
              ? "No upcoming shows"
              : "Showtimes temporarily unavailable"}
          </h2>
          <button className="primary" onClick={() => location.reload()}>
            Refresh
          </button>
        </div>
      )}
      <footer className="wrap">
        <span>© CinemaView · Almaty</span>
        <span>Demo cinema · Simulated payment</span>
      </footer>
      <div className="mobileNav">
        {navLinks}
        <button onClick={tickets}>Tickets</button>
      </div>
      <dialog
        ref={dialog}
        aria-label="CinemaView"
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
                <ArrowLeft size={18} /> Back
              </button>
            ) : (
              <Brand />
            )}
            <button className="round" aria-label="Close" onClick={close}>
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
              <h3>Choose a showtime</h3>
            </>
          )}
          {(page?.kind === "schedule" || page?.kind === "film") && (
            <>
              {page.kind === "schedule" && <h2>Showtimes</h2>}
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
                <p>No more shows</p>
              )}
            </>
          )}
          {page?.kind === "about" && (
            <>
              <h2>CinemaView Almaty</h2>
              <p>
                Our demo hall has 96 seats in eight rows. The 3D model is
                approximate. All showtimes use Almaty time.
              </p>
              <p>
                Hold your seats for up to five minutes. Before you pay, check
                the view from your seat and switch seats if you like. Payment is
                simulated. You will not be charged.
              </p>
              <button className="primary" onClick={schedule}>
                <CalendarDays /> Showtimes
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
              <h2>Explore in 3D</h2>
              <Viewer show={page.show} />
              <button className="primary" onClick={() => feature(page.show)}>
                <TicketCheck />
                See showtimes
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
