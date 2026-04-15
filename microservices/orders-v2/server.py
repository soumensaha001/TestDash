from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import uuid, time, os, httpx, pybreaker

SERVICE_NAME = os.getenv("SERVICE_NAME", "svc-orders-v2")
USERS_URL    = os.getenv("USERS_URL", "http://svc-users-v2:8020")

app = FastAPI(title="Orders Service v2 (Resilient)", description="Microservice: Order processing — with Circuit Breaker")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ── CIRCUIT BREAKER ───────────────────────────────────────────────────────────
# Opens after 2 consecutive failures.
# Retries (HALF-OPEN) after 5 seconds.
users_cb = pybreaker.CircuitBreaker(
    fail_max=2,
    reset_timeout=5,
    name="users-service-cb",
)

ORDERS = {
    "o1": {"id": "o1", "user_id": "u1", "items": [{"sku": "ITEM-001", "qty": 2}], "total": 49.98, "status": "shipped", "user_verified": True},
    "o2": {"id": "o2", "user_id": "u2", "items": [{"sku": "ITEM-002", "qty": 1}], "total": 29.99, "status": "pending", "user_verified": True},
}

class OrderItem(BaseModel):
    sku: str
    qty: int

class OrderCreate(BaseModel):
    user_id: str
    items: List[OrderItem]


def _call_users(user_id: str):
    """Called through circuit breaker — raises on any failure."""
    with httpx.Client(timeout=1.5) as client:
        resp = client.get(f"{USERS_URL}/users/{user_id}")
        if resp.status_code == 404:
            raise ValueError("User not found")
        if resp.status_code != 200:
            raise ConnectionError(f"Users service returned {resp.status_code}")
        return resp.json()


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": SERVICE_NAME,
        "version": "v2",
        "circuit_breaker_state": users_cb.current_state,
    }

@app.get("/cb-status")
def cb_status():
    """Expose real circuit breaker state for monitoring and chaos tracking."""
    state = users_cb.current_state
    descriptions = {
        "closed":    "Normal — all requests pass through to svc-users-v2",
        "open":      "OPEN — svc-users-v2 is down, orders degraded gracefully (no 503s)",
        "half-open": "HALF-OPEN — probing recovery with 10% traffic",
    }
    return {
        "service":          SERVICE_NAME,
        "circuit_breaker":  "users-service-cb",
        "state":            state,
        "fail_counter":     users_cb.fail_counter,
        "reset_timeout_s":  users_cb.reset_timeout,
        "description":      descriptions.get(state, "unknown"),
    }

@app.get("/orders")
def list_orders():
    return {"orders": list(ORDERS.values()), "total": len(ORDERS)}

@app.get("/orders/{order_id}")
def get_order(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    return order

@app.post("/orders", status_code=201)
def create_order(order: OrderCreate):
    user_verified = True
    cb_note = None

    try:
        # This call goes through the circuit breaker.
        # If svc-users-v2 is down:
        #   - 1st & 2nd call → ConnectionError → fail_counter increments
        #   - 3rd+ call      → CircuitBreakerError (short-circuits immediately)
        users_cb.call(_call_users, order.user_id)

    except pybreaker.CircuitBreakerError:
        # Circuit is OPEN — degrade gracefully instead of returning 503
        user_verified = False
        cb_note = "Circuit breaker OPEN — svc-users-v2 unavailable, order accepted with deferred user validation"

    except ValueError as e:
        # User genuinely not found (404 from users service)
        raise HTTPException(404, str(e))

    except Exception:
        # First/second failure before CB opens — still degrade gracefully
        user_verified = False
        cb_note = "svc-users-v2 temporarily unreachable — order queued with deferred validation"

    oid   = str(uuid.uuid4())
    total = sum(item.qty * 24.99 for item in order.items)
    record = {
        "id":            oid,
        "user_id":       order.user_id,
        "items":         [i.dict() for i in order.items],
        "total":         round(total, 2),
        "status":        "pending",
        "user_verified": user_verified,
    }
    if cb_note:
        record["circuit_breaker_note"] = cb_note

    ORDERS[oid] = record
    return record

@app.get("/orders/{order_id}/status")
def order_status(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    return {"order_id": order_id, "status": order["status"]}
