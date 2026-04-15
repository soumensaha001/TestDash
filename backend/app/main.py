from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import ai_testing, cloud_testing, api_testing

app = FastAPI(
    title="Testing Dashboard Backend",
    description="Backend API for the comprehensive testing dashboard",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(ai_testing.router, prefix="/ai", tags=["AI Testing"])
app.include_router(cloud_testing.router, prefix="/cloud", tags=["Cloud Testing"])
app.include_router(api_testing.router, prefix="/apitesting", tags=["API Testing"])

@app.get("/health")
def health():
    return {"status": "healthy", "service": "testing-dashboard-backend"}
