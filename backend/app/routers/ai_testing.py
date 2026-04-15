from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from app.services.ai_evaluator import evaluate_model
import os

router = APIRouter()

class EvaluationRequest(BaseModel):
    model_url: str
    dataset_url: Optional[str] = None

@router.post("/evaluate")
async def evaluate(req: EvaluationRequest):
    try:
        result = await evaluate_model(req.model_url, req.dataset_url)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/defaults")
def defaults():
    model_url = os.getenv("SAMPLE_MODEL_URL", "http://sample-model:8001")
    return {
        "model_url": model_url,
        "dataset_url": f"{model_url}/dataset",
        "predict_url": f"{model_url}/predict"
    }
