import { useEffect, useState } from "react";
import { Box, Check, Clock3, Grid2x2, Ticket } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  Booking,
  Show,
  Hall,
  RecordItem,
  Seat,
  Command,
  film,
  art,
  read,
  label,
  saveOrder,
  send,
  time,
  day,
  hallName,
  money,
  messages,
} from "./model";
import { Viewer } from "./Viewer";

function SeatMap({
  hall,
  chosen,
  held,
  pick,
  disabled,
}: {
  hall: Hall;
  chosen: string[];
  held: string[];
  pick: (seat: Seat) => void;
  disabled: boolean;
}) {
  const rows = Array.from(new Set(hall.seats.map((s) => s.rowNumber)));
  return (
    <div className="seatMap">
      <svg viewBox="0 0 500 30" className="arc">
        <path
          d="M5 27 Q250 -16 495 27"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        />
      </svg>
      <span className="screenLabel">Экран</span>
      {rows.map((row) => (
        <div className="row" key={row}>
          <span>{row}</span>
          {hall.seats
            .filter((s) => s.rowNumber === row)
            .map((s) => {
              const mine = held.includes(s.id),
                selected = chosen.includes(s.id),
                taken = s.status !== "FREE" && !mine;
              return (
                <button
                  key={s.id}
                  className={"seat " + (mine ? "mine" : "")}
                  aria-label={label(s)}
                  aria-pressed={selected}
                  title={label(s)}
                  disabled={disabled || taken}
                  onClick={() => pick(s)}
                >
                  {taken ? "" : s.seatNumber}
                </button>
              );
            })}
          <span>{row}</span>
        </div>
      ))}
      <div className="legend">
        <span>Свободно</span>
        <span>Выбрано</span>
        <span>Занято</span>
        {held.length > 0 && <span>Ваша бронь</span>}
      </div>
    </div>
  );
}
function Tickets({
  order,
  labels,
}: {
  order: Booking;
  labels: Record<string, string>;
}) {
  return (
    <div className="passes">
      <h2>
        <Check /> Покупка подтверждена
      </h2>
      <p>Демооплата · {money(order.totalKzt)} · Деньги не списаны</p>
      {order.tickets.length < order.seatIds.length && (
        <p role="status">
          Готовим билеты… Они появятся здесь и в разделе «Мои билеты».
        </p>
      )}
      {order.tickets.map((t) => (
        <div className="pass" key={t.id}>
          <QRCodeSVG value={t.id} size={110} marginSize={3} />
          <div>
            <strong>{labels[t.seatId]}</strong>
            <small>Электронный билет</small>
            <code>{t.id}</code>
          </div>
        </div>
      ))}
    </div>
  );
}
export default function Checkout({
  show,
  record,
  close,
}: {
  show: Show;
  record?: RecordItem;
  close: () => void;
}) {
  const [hall, setHall] = useState<Hall>(),
    [order, setOrder] = useState<Booking>(),
    [loading, setLoading] = useState(!!record);
  const [chosen, choose] = useState<string[]>([]),
    [busy, setBusy] = useState(false),
    [error, fail] = useState(""),
    [retry, setRetry] = useState<Command>();
  const [eye, look] = useState(""),
    [editing, edit] = useState(false),
    [now, tick] = useState(Date.now),
    [offline, setOffline] = useState(false);
  const [refresh, reload] = useState(0);
  const held = order?.status === "HELD",
    confirmed = order?.status === "CONFIRMED";
  const labels = hall
    ? Object.fromEntries(hall.seats.map((s) => [s.id, label(s)]))
    : record?.labels || {};
  const left = order
    ? Math.max(0, Math.ceil((Date.parse(order.expiresAt) - now) / 1000))
    : 0;
  const locked = busy || !!retry;
  const slot = "showtimes/" + show.id;
  const selectedSeats = chosen.filter((id) =>
    hall?.seats.some(
      (s) =>
        s.id === id && (s.status === "FREE" || order?.seatIds.includes(id)),
    ),
  );
  const updating = held || !order;
  useEffect(() => {
    if (!record) return;
    let active = true;
    read<Booking>("bookings/" + record.id)
      .then((b) => {
        if (active) {
          setOrder(b);
          choose(b.seatIds);
          setLoading(false);
        }
      })
      .catch((e) => {
        if (active) fail(messages[e.message] || messages.OFFLINE);
      });
    return () => {
      active = false;
    };
  }, [record, refresh]);
  useEffect(() => {
    if (!updating || loading) return;
    let active = true,
      stream: EventSource | undefined;
    function update(h: Hall) {
      if (!active) return;
      setHall(h);
      if (!held && !locked)
        choose((old) =>
          old.filter((id) =>
            h.seats.some((s) => s.id === id && s.status === "FREE"),
          ),
        );
    }
    read<Hall>(slot + "/seats")
      .then((h) => {
        if (!active) return;
        update(h);
        stream = new EventSource("/api/" + slot + "/events");
        stream.addEventListener("seats", (e) => {
          update(JSON.parse(e.data));
          setOffline(false);
        });
        stream.onerror = () => setOffline(true);
      })
      .catch(() => {
        if (active) fail(messages.OFFLINE);
      });
    const poll = setInterval(() => {
      if (stream?.readyState !== EventSource.OPEN)
        read<Hall>(slot + "/seats")
          .then(update)
          .catch(() => setOffline(true));
    }, 5000);
    return () => {
      active = false;
      stream?.close();
      clearInterval(poll);
    };
  }, [slot, loading, updating, held, locked, refresh]);
  useEffect(() => {
    if (!held) return;
    const timer = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [held]);
  useEffect(() => {
    if (
      !order ||
      locked ||
      !(held || (confirmed && order.tickets.length < order.seatIds.length))
    )
      return;
    let active = true;
    const sync = async () => {
      try {
        const b = await read<Booking>("bookings/" + order.id);
        if (!active) return;
        if (
          b.version !== order.version ||
          b.status !== order.status ||
          b.tickets.length !== order.tickets.length
        ) {
          setOrder(b);
          choose(b.seatIds);
          look("");
          edit(false);
        }
      } catch {
        if (active) fail(messages.OFFLINE);
      }
    };
    const task = setInterval(sync, confirmed || !left ? 1500 : 8000);
    return () => {
      active = false;
      clearInterval(task);
    };
  }, [order, locked, held, confirmed, left === 0]);
  async function execute(cmd: Command) {
    setBusy(true);
    fail("");
    try {
      if (!order) {
        const response = await fetch("/api/guest-sessions", { method: "POST" });
        if (!response.ok) throw new Error("OFFLINE");
      }
      const b = await send(cmd);
      setOrder(b);
      choose(b.seatIds);
      edit(false);
      tick(Date.now());
      setRetry(undefined);
      look(b.status === "HELD" ? b.seatIds[0] : "");
      try {
        saveOrder({
          show,
          id: b.id,
          labels: Object.fromEntries(b.seatIds.map((id) => [id, labels[id]])),
        });
      } catch {
        fail(
          "Браузер запретил сохранение истории. Оставьте эту страницу открытой.",
        );
      }
    } catch (e) {
      const code = (e as Error).message;
      setRetry(code === "UNKNOWN" ? cmd : undefined);
      fail(messages[code] || "Не удалось выполнить операцию. Проверьте заказ.");
      if (order && code !== "UNKNOWN") {
        const latest = await read<Booking>("bookings/" + order.id).catch(
          () => null,
        );
        if (latest) {
          setOrder(latest);
          choose(latest.seatIds);
          look("");
          edit(false);
        }
      }
    } finally {
      setBusy(false);
    }
  }
  function submit(action?: "seats" | "confirm" | "cancel") {
    const path = order ? "bookings/" + order.id + "/" + action : "bookings";
    const body = order
      ? {
          version: order.version,
          ...(action === "seats" ? { seatIds: chosen } : {}),
        }
      : { showtimeId: show.id, seatIds: chosen };
    execute({
      path,
      method: action === "seats" ? "PUT" : "POST",
      body,
      key: crypto.randomUUID(),
    });
  }
  function pick(s: Seat) {
    fail("");
    if (chosen.includes(s.id)) choose(chosen.filter((id) => id !== s.id));
    else if (chosen.length < (order?.seatIds.length || 10))
      choose([...chosen, s.id]);
    else if (order?.seatIds.length === 1) choose([s.id]);
    else
      fail(
        held
          ? "Сначала снимите выделение с места, которое хотите заменить."
          : "Можно выбрать до 10 мест.",
      );
  }
  const swap = () => {
    edit(!editing);
    choose(order!.seatIds);
    look("");
    fail("");
  };
  const canSwap =
    order &&
    selectedSeats.length === chosen.length &&
    chosen.length === order.seatIds.length &&
    chosen.some((id) => !order.seatIds.includes(id));
  return (
    <>
      <div className="summary">
        <img src={art(show)} alt="" />
        <div>
          <h2>{film(show).title}</h2>
          <small>
            {day(show)}, {time(show)} · {hallName(show)} · Алматы
          </small>
        </div>
        {held && (
          <span className="timer">
            <Clock3 size={18} />
            {String(Math.floor(left / 60)).padStart(2, "0")}:
            {String(left % 60).padStart(2, "0")}
          </span>
        )}
      </div>
      {error && (
        <div role="alert" className="warning">
          {error}{" "}
          {retry ? (
            <button
              className="text"
              disabled={busy}
              onClick={() => execute(retry)}
            >
              Повторить запрос
            </button>
          ) : (
            (loading || !hall) && (
              <button
                className="text"
                onClick={() => {
                  fail("");
                  reload(refresh + 1);
                }}
              >
                Обновить
              </button>
            )
          )}
        </div>
      )}
      {loading || (!hall && updating) ? (
        !error && <p>Загружаем данные…</p>
      ) : confirmed && order ? (
        <Tickets order={order} labels={labels} />
      ) : order && !held ? (
        <h3>
          {order.status === "CANCELLED" ? "Бронь отменена" : "Срок брони истёк"}
        </h3>
      ) : (
        hall && (
          <div className="checkout">
            <div>
              <div className="between">
                <h3>
                  {eye
                    ? "Вид из кресла"
                    : editing
                      ? "Замена мест"
                      : "Выбор мест"}
                </h3>
                {held && (
                  <button
                    className="text"
                    disabled={locked || !chosen.length}
                    onClick={() => look(eye ? "" : chosen[0])}
                  >
                    {eye ? (
                      <>
                        <Grid2x2 size={17} /> Схема
                      </>
                    ) : (
                      <>
                        <Box size={17} /> Вид в 3D
                      </>
                    )}
                  </button>
                )}
              </div>
              {eye ? (
                <Viewer show={show} hall={hall} seatId={eye} />
              ) : (
                <SeatMap
                  hall={hall}
                  held={order?.seatIds || []}
                  chosen={chosen}
                  disabled={locked || (held && !editing)}
                  pick={pick}
                />
              )}
              {editing && selectedSeats.length < chosen.length && (
                <div className="warning">
                  Новое место уже занято. Выберите другое кресло.{" "}
                  <button
                    className="text"
                    onClick={() => {
                      choose(selectedSeats);
                      look("");
                    }}
                  >
                    Снять недоступные места
                  </button>
                </div>
              )}
              {offline && <small>Восстанавливаем связь с залом…</small>}
            </div>
            <aside>
              <h3>
                {editing ? "Новые места" : held ? "Ваша бронь" : "Ваш выбор"}
              </h3>
              {!chosen.length && <p>Выберите свободные места на схеме.</p>}
              {chosen.map((id) => (
                <button
                  key={id}
                  disabled={locked}
                  className={"line " + (id === eye ? "active" : "")}
                  onClick={() => {
                    if (held) look(id);
                    else choose(chosen.filter((x) => x !== id));
                  }}
                >
                  {labels[id]} {held ? <Box size={17} /> : <span>×</span>}
                </button>
              ))}
              <div className="total">
                Итого{" "}
                <b>{money(order?.totalKzt ?? chosen.length * show.priceKzt)}</b>
              </div>
              {!held ? (
                <>
                  <button
                    className="primary"
                    disabled={locked || !chosen.length}
                    onClick={() => submit()}
                  >
                    <Ticket size={19} />
                    Забронировать
                  </button>
                  <small>
                    Одно место · {money(show.priceKzt)}. После бронирования у
                    вас будет до 5 минут на 3D-обзор и оплату.
                  </small>
                </>
              ) : editing ? (
                <>
                  <button
                    className="primary"
                    disabled={locked || !canSwap || !left}
                    onClick={() => submit("seats")}
                  >
                    Сохранить замену
                  </button>
                  <button
                    disabled={locked}
                    className="secondary"
                    onClick={swap}
                  >
                    Оставить прежние
                  </button>
                  <small>
                    Выберите столько же мест. Прежняя бронь действует до замены.
                  </small>
                </>
              ) : (
                <>
                  <button
                    className="primary"
                    disabled={locked || !left}
                    onClick={() => submit("confirm")}
                  >
                    Оплатить · Демо
                  </button>
                  <button
                    className="secondary"
                    disabled={locked || !left}
                    onClick={swap}
                  >
                    Изменить места
                  </button>
                  <button
                    className="cancel"
                    disabled={locked || !left}
                    onClick={() => submit("cancel")}
                  >
                    Отменить бронь
                  </button>
                  <small>
                    Деньги не списываются. После оплаты сменить места нельзя.
                    Активная бронь доступна в разделе «Мои билеты».
                  </small>
                </>
              )}
            </aside>
          </div>
        )
      )}
      {busy && <p role="status">Обрабатываем запрос…</p>}
      {!updating && (
        <button className="secondary" onClick={close}>
          Вернуться к афише
        </button>
      )}
    </>
  );
}
