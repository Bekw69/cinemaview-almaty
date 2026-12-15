"""Exercise the local fictional cinema. One demo order remains after the run."""
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import json
import time

API = "http://127.0.0.1:8080/api"


def call(path, method="GET", body=None, token=None, key=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    if key:
        headers["Idempotency-Key"] = str(key)
    data = json.dumps(body).encode() if body is not None else None
    try:
        response = urlopen(Request(API + path, data, headers, method=method), timeout=15)
    except HTTPError as error:
        response = error
    with response:
        result = json.load(response)
        if response.status != expected:
            raise RuntimeError((method, path, response.status, result))
        return result


def demo():
    cinema = next(c for c in call("/cinemas") if c["demo"])
    show = call("/showtimes?cinemaId=" + cinema["id"])[-1]["id"]
    seats = call("/showtimes/" + show + "/seats")["seats"]
    first, second, third = [s["id"] for s in seats if s["status"] == "FREE"][:3]
    a, b = [call("/guest-sessions", "POST", expected=201)["token"] for _ in range(2)]

    def reserve(user, seat):
        return call("/bookings", "POST", {"showtimeId": show, "seatIds": [seat]},
                    user, uuid4(), 201)

    with ThreadPoolExecutor(2) as pool:
        mine, theirs = pool.map(lambda args: reserve(*args), [(a, first), (b, second)])
    path = "/bookings/" + mine["id"]
    conflict = call(path + "/seats", "PUT", {"version": 1, "seatIds": [second]}, a, uuid4(), 409)
    assert conflict["detail"] == "SEAT_TAKEN"
    assert call(path, token=a)["seatIds"] == [first]
    print("Conflict 409, original seat retained")
    call("/bookings/" + theirs["id"] + "/cancel", "POST", {"version": 1}, b, uuid4())
    moved = call(path + "/seats", "PUT", {"version": 1, "seatIds": [third]}, a, uuid4())
    assert moved["expiresAt"] == mine["expiresAt"] and moved["seatIds"] == [third]
    print("Seat changed without extending expiry")
    key = uuid4()
    for _ in range(2):
        paid = call(path + "/confirm", "POST", {"version": moved["version"]}, a, key)
        assert paid["status"] == "CONFIRMED"
    for _ in range(60):
        result = call(path, token=a)
        if result["tickets"]:
            assert len(result["tickets"]) == 1 and result["tickets"][0]["seatId"] == third
            print("Order", result["id"], "confirmed twice with the same key, one demo ticket")
            return
        time.sleep(0.5)
    raise TimeoutError("Ticket pending. Check Kafka and outbox")


if __name__ == "__main__":
    demo()
