from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from app.services.chaos_engine import (
    list_services, apply_chaos, get_chaos_status, restore_service, get_chaos_results
)

router = APIRouter()

class ChaosRequest(BaseModel):
    service: str
    experiment: str
    duration: int = 30
    profile: str = "default"

@router.get("/services")
def services():
    return list_services()

@router.post("/chaos")
def chaos(req: ChaosRequest):
    try:
        result = apply_chaos(req.service, req.experiment, req.duration, req.profile)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/status/{job_id}")
def status(job_id: str):
    return get_chaos_status(job_id)

@router.post("/restore/{service}")
def restore(service: str):
    return restore_service(service)

@router.get("/results/{job_id}")
def results(job_id: str):
    return get_chaos_results(job_id)
