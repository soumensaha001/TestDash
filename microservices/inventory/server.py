from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import time, random, os

SERVICE_NAME = os.getenv("SERVICE_NAME", "svc-inventory")
app = FastAPI(title="Inventory Service", description="Microservice: Inventory management")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

INVENTORY = {
    "ITEM-001": {"sku": "ITEM-001", "name": "Widget Pro", "stock": 150, "reserved": 10, "warehouse": "WH-A"},
    "ITEM-002": {"sku": "ITEM-002", "name": "Gadget Plus", "stock": 75,  "reserved": 5,  "warehouse": "WH-B"},
    "ITEM-003": {"sku": "ITEM-003", "name": "Doohickey",   "stock": 200, "reserved": 0,  "warehouse": "WH-A"},
    "ITEM-004": {"sku": "ITEM-004", "name": "Thingamajig", "stock": 30,  "reserved": 20, "warehouse": "WH-C"},
}

@app.get("/health")
def health():
    return {"status": "healthy", "service": SERVICE_NAME}

@app.get("/metrics")
def metrics():
    return {
        "service": SERVICE_NAME,
        "requests_total": random.randint(200, 3000),
        "errors_total": random.randint(0, 5),
        "latency_p99_ms": random.uniform(5, 100),
        "active_connections": random.randint(1, 20),
    }

@app.get("/inventory")
def list_inventory():
    time.sleep(random.uniform(0.01, 0.03))
    return {"items": list(INVENTORY.values()), "total": len(INVENTORY)}

@app.get("/inventory/{sku}")
def get_item(sku: str):
    item = INVENTORY.get(sku)
    if not item:
        raise HTTPException(404, "SKU not found")
    return item

@app.get("/inventory/{sku}/availability")
def check_availability(sku: str, qty: int = 1):
    item = INVENTORY.get(sku)
    if not item:
        raise HTTPException(404, "SKU not found")
    available = item["stock"] - item["reserved"]
    return {"sku": sku, "available": available, "requested": qty, "can_fulfill": available >= qty}

@app.put("/inventory/{sku}/reserve")
def reserve_stock(sku: str, qty: int):
    item = INVENTORY.get(sku)
    if not item:
        raise HTTPException(404, "SKU not found")
    available = item["stock"] - item["reserved"]
    if available < qty:
        raise HTTPException(422, "Insufficient stock")
    item["reserved"] += qty
    return {"sku": sku, "reserved": item["reserved"], "available": item["stock"] - item["reserved"]}
