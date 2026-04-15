from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List
import uuid, time, random, os, httpx

SERVICE_NAME = os.getenv("SERVICE_NAME", "svc-orders")
USERS_URL = os.getenv("USERS_URL", "http://svc-users:8010")
INVENTORY_URL = os.getenv("INVENTORY_URL", "http://svc-inventory:8012")

app = FastAPI(title="Orders Service", description="Microservice: Order processing")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

ORDERS = {
    "o1": {"id": "o1", "user_id": "u1", "items": [{"sku": "ITEM-001", "qty": 2}], "total": 49.98, "status": "shipped"},
    "o2": {"id": "o2", "user_id": "u2", "items": [{"sku": "ITEM-002", "qty": 1}], "total": 29.99, "status": "pending"},
}

class OrderItem(BaseModel):
    sku: str
    qty: int

class OrderCreate(BaseModel):
    user_id: str
    items: List[OrderItem]

@app.get("/health")
def health():
    return {"status": "healthy", "service": SERVICE_NAME}

@app.get("/metrics")
def metrics():
    return {
        "service": SERVICE_NAME,
        "requests_total": random.randint(50, 1000),
        "errors_total": random.randint(0, 10),
        "latency_p99_ms": random.uniform(20, 300),
        "active_connections": random.randint(1, 30),
    }

@app.get("/orders")
def list_orders():
    time.sleep(random.uniform(0.01, 0.05))
    return {"orders": list(ORDERS.values()), "total": len(ORDERS)}

@app.get("/orders/{order_id}")
def get_order(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    return order

@app.post("/orders", status_code=201)
def create_order(order: OrderCreate):
    # Attempt to call user service (downstream dependency)
    try:
        with httpx.Client(timeout=2.0) as client:
            resp = client.get(f"{USERS_URL}/users/{order.user_id}")
            if resp.status_code == 404:
                raise HTTPException(404, "User not found")
    except httpx.RequestError:
        raise HTTPException(503, "Users service unavailable")

    oid = str(uuid.uuid4())
    total = sum(item.qty * 24.99 for item in order.items)
    record = {"id": oid, "user_id": order.user_id, "items": [i.dict() for i in order.items], "total": round(total, 2), "status": "pending"}
    ORDERS[oid] = record
    return record

@app.get("/orders/{order_id}/status")
def order_status(order_id: str):
    order = ORDERS.get(order_id)
    if not order:
        raise HTTPException(404, "Order not found")
    return {"order_id": order_id, "status": order["status"]}
