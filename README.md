# Testing Dashboard

A comprehensive testing platform covering AI model testing, cloud chaos engineering, and API testing.

## Quick Start

```bash
docker compose up --build
```

- Dashboard: http://localhost:3000
- Backend API docs: http://localhost:8000/docs
- Sample ML Model: http://localhost:8001/docs
- Sample REST API: http://localhost:8002/docs

## Sections

### 1. AI Model Testing
Tests a hosted ML model for accuracy, explainability (SHAP), adversarial robustness, fairness, and data drift.

### 2. Cloud Chaos Testing  
Discovers running Docker microservices and applies chaos experiments (kill, pause, CPU stress, memory stress, network latency, packet loss).

### 3. API Testing
Parses an OpenAPI 3.0 spec and auto-generates positive, negative, edge, and security test cases. Execute them individually or in bulk.
