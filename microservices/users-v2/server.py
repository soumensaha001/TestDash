from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional
import uuid, time, random, os

SERVICE_NAME = os.getenv("SERVICE_NAME", "svc-users-v2")
app = FastAPI(title="Users Service v2 (Resilient)", description="Microservice: User management — v2 resilient stack")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

USERS = {
    "u1": {"id": "u1", "name": "Alice Smith", "email": "alice@example.com", "role": "admin", "active": True},
    "u2": {"id": "u2", "name": "Bob Jones",   "email": "bob@example.com",   "role": "user",  "active": True},
    "u3": {"id": "u3", "name": "Carol White", "email": "carol@example.com", "role": "user",  "active": False},
}

class UserCreate(BaseModel):
    name: str
    email: str
    role: str = "user"

@app.get("/health")
def health():
    return {"status": "healthy", "service": SERVICE_NAME, "version": "v2", "uptime_s": time.time()}

@app.get("/metrics")
def metrics():
    return {
        "service": SERVICE_NAME,
        "requests_total": random.randint(100, 2000),
        "errors_total": random.randint(0, 5),
        "latency_p99_ms": random.uniform(8, 120),
        "active_connections": random.randint(1, 50),
    }

@app.get("/users")
def list_users():
    time.sleep(random.uniform(0.01, 0.04))
    return {"users": list(USERS.values()), "total": len(USERS)}

@app.get("/users/{user_id}")
def get_user(user_id: str):
    user = USERS.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return user

@app.post("/users", status_code=201)
def create_user(user: UserCreate):
    uid = str(uuid.uuid4())
    record = {"id": uid, "active": True, **user.dict()}
    USERS[uid] = record
    return record

@app.delete("/users/{user_id}", status_code=204)
def delete_user(user_id: str):
    if user_id not in USERS:
        raise HTTPException(404, "User not found")
    del USERS[user_id]

@app.get("/users/{user_id}/profile")
def user_profile(user_id: str):
    user = USERS.get(user_id)
    if not user:
        raise HTTPException(404, "User not found")
    return {**user, "created_at": "2024-01-15T10:30:00Z", "last_login": "2025-04-10T08:00:00Z"}
