from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional, List
from app.services.test_generator import parse_spec, generate_tests, execute_tests
import os

router = APIRouter()

class ParseRequest(BaseModel):
    spec_content: Optional[str] = None
    spec_url: Optional[str] = None

class GenerateRequest(BaseModel):
    spec_content: Optional[str] = None
    spec_url: Optional[str] = None

class ExecuteRequest(BaseModel):
    test_ids: List[str]
    base_url: str
    spec_content: Optional[str] = None
    spec_url: Optional[str] = None

class ExecuteAllRequest(BaseModel):
    base_url: str
    spec_content: Optional[str] = None
    spec_url: Optional[str] = None

@router.post("/parse")
async def parse(req: ParseRequest):
    try:
        return await parse_spec(req.spec_content, req.spec_url)
    except Exception as e:
        raise HTTPException(400, str(e))

@router.post("/generate")
async def generate(req: GenerateRequest):
    try:
        return await generate_tests(req.spec_content, req.spec_url)
    except Exception as e:
        raise HTTPException(400, str(e))

@router.post("/execute")
async def execute(req: ExecuteRequest):
    try:
        all_tests_resp = await generate_tests(req.spec_content, req.spec_url)
        all_tests = all_tests_resp["test_cases"]
        selected = [t for t in all_tests if t["id"] in req.test_ids]
        return await execute_tests(selected, req.base_url)
    except Exception as e:
        raise HTTPException(500, str(e))

@router.post("/execute-all")
async def execute_all(req: ExecuteAllRequest):
    try:
        all_tests_resp = await generate_tests(req.spec_content, req.spec_url)
        return await execute_tests(all_tests_resp["test_cases"], req.base_url)
    except Exception as e:
        raise HTTPException(500, str(e))

@router.get("/demo-spec-url")
def demo_spec_url():
    sample_api_url = os.getenv("SAMPLE_API_URL", "http://sample-api:8002")
    return {"spec_url": f"{sample_api_url}/openapi.json", "base_url": sample_api_url}
