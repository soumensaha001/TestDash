import httpx
import yaml
import json
import hashlib
from typing import Optional, List, Any


async def _load_spec(spec_content: Optional[str], spec_url: Optional[str]) -> dict:
    if spec_content:
        try:
            return json.loads(spec_content)
        except Exception:
            return yaml.safe_load(spec_content)
    elif spec_url:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(spec_url)
            resp.raise_for_status()
            ct = resp.headers.get("content-type", "")
            if "yaml" in ct:
                return yaml.safe_load(resp.text)
            try:
                return resp.json()
            except Exception:
                return yaml.safe_load(resp.text)
    raise ValueError("Provide spec_content or spec_url")


def _get_example(schema: dict, name: str = "") -> Any:
    if not schema:
        return "test"
    if "example" in schema:
        return schema["example"]
    if "default" in schema:
        return schema["default"]
    if "enum" in schema:
        return schema["enum"][0]
    t = schema.get("type", "string")
    if t == "integer":
        return 1
    if t == "number":
        return 9.99
    if t == "boolean":
        return True
    if t == "array":
        return [_get_example(schema.get("items", {}), name)]
    if t == "object":
        return {k: _get_example(v, k) for k, v in list(schema.get("properties", {}).items())[:3]}
    n = name.lower()
    if "email" in n:
        return "user@example.com"
    if "name" in n:
        return "Test User"
    if "title" in n:
        return "Test Title"
    if "author_id" in n or "author-id" in n:
        return "author-orwell"   # matches seed ID in sample-api
    if "book_id" in n or "book-id" in n:
        return "book-1984"       # matches seed ID in sample-api
    if "user_id" in n:
        return "user-1"
    if "price" in n or "fare" in n:
        return 9.99
    if "stock" in n or "qty" in n or "quantity" in n:
        return 5
    if "genre" in n:
        return "fiction"
    if "status" in n:
        return "active"
    if "bio" in n:
        return "A brief biography"
    if "year" in n:
        return 1990
    if "isbn" in n:
        return "978-0000000000"
    return f"test_{name}" if name else "test_value"


def _resolve(spec: dict, schema: dict) -> dict:
    if "$ref" in schema:
        parts = schema["$ref"].lstrip("#/").split("/")
        node = spec
        for p in parts:
            node = node.get(p, {})
        return _resolve(spec, node)
    return schema


def _build_body(spec: dict, schema: dict) -> dict:
    s = _resolve(spec, schema)
    if "properties" in s or s.get("type") == "object":
        return {k: _get_example(_resolve(spec, v), k) for k, v in s.get("properties", {}).items()}
    return {}


SQL_INJECTIONS = ["' OR '1'='1", "'; DROP TABLE books;--"]
XSS_PAYLOADS = ["<script>alert(1)</script>"]
PATH_TRAVERSAL = ["../../etc/passwd"]


def _tc(type_, endpoint, raw_path, method, desc, body, qparams, path_params, expected):
    # Deterministic ID: same spec always yields the same IDs, so "Run Selected" works correctly
    id_source = f"{type_}|{method.upper()}|{raw_path}|{desc}"
    tc_id = hashlib.md5(id_source.encode()).hexdigest()[:8]
    return {
        "id": tc_id,
        "type": type_,
        "endpoint": endpoint,
        "raw_path": raw_path,
        "method": method.upper(),
        "description": desc,
        "request_body": body,
        "query_params": qparams or {},
        "path_params": path_params or {},
        "expected_status": expected,
        "passed": None,
        "actual_status": None,
        "response_time_ms": None,
        "root_cause": None
    }


def _gen_for_operation(spec: dict, path: str, method: str, operation: dict) -> list:
    tests = []
    parameters = operation.get("parameters", [])
    request_body = operation.get("requestBody", {})
    responses = operation.get("responses", {})

    success_status = 200
    for code in ["200", "201", "202"]:
        if code in responses:
            success_status = int(code)
            break

    body_schema = {}
    if request_body:
        json_content = request_body.get("content", {}).get("application/json", {})
        body_schema = _resolve(spec, json_content.get("schema", {}))

    path_params = {}
    for p in parameters:
        if p.get("in") == "path":
            path_params[p["name"]] = _get_example(_resolve(spec, p.get("schema", {})), p["name"])
    query_params = {}
    for p in parameters:
        if p.get("in") == "query" and p.get("required", False):
            query_params[p["name"]] = _get_example(_resolve(spec, p.get("schema", {})), p["name"])

    filled = path
    for n, v in path_params.items():
        filled = filled.replace(f"{{{n}}}", str(v))

    positive_body = _build_body(spec, body_schema) if body_schema else None

    # POSITIVE
    tests.append(_tc("positive", filled, path, method, f"Happy path: {method.upper()} {path}",
                     positive_body, query_params, path_params, success_status))

    # NEGATIVE — missing required fields
    if body_schema and "required" in body_schema and positive_body:
        for req_field in body_schema["required"]:
            neg = {k: v for k, v in positive_body.items() if k != req_field}
            tests.append(_tc("negative", filled, path, method, f"Missing required '{req_field}'",
                             neg, query_params, path_params, 422))

    # NEGATIVE — wrong types
    if body_schema and "properties" in body_schema and positive_body:
        for fname, fschema in list(body_schema.get("properties", {}).items())[:3]:
            ft = _resolve(spec, fschema).get("type", "string")
            wrong = "not-a-number" if ft in ("integer", "number") else 99999
            tests.append(_tc("negative", filled, path, method, f"Wrong type for '{fname}' (expected {ft})",
                             {**positive_body, fname: wrong}, query_params, path_params, 422))

    # NEGATIVE — non-existent ID
    for p in parameters:
        if p.get("in") == "path":
            bad_path = path
            for n, v in path_params.items():
                repl = "00000000-0000-0000-0000-000000000000" if n == p["name"] else str(v)
                bad_path = bad_path.replace(f"{{{n}}}", repl)
            tests.append(_tc("negative", bad_path, path, method, f"Non-existent ID for '{p['name']}'",
                             positive_body, {}, {}, 404))

    # EDGE tests
    if positive_body and "properties" in body_schema:
        props = body_schema.get("properties", {})
        str_fields = [f for f, s in props.items() if _resolve(spec, s).get("type", "string") == "string"]
        num_fields = [f for f, s in props.items() if _resolve(spec, s).get("type") in ("integer", "number")]

        if str_fields:
            f0 = str_fields[0]
            tests.append(_tc("edge", filled, path, method, f"Long string 1000 chars in '{f0}'",
                             {**positive_body, f0: "A" * 1000}, query_params, path_params, 422))
            tests.append(_tc("edge", filled, path, method, f"Empty string in '{f0}'",
                             {**positive_body, f0: ""}, query_params, path_params, 422))
            tests.append(_tc("edge", filled, path, method, f"Unicode + emoji in '{f0}'",
                             {**positive_body, f0: "Ünïcödé 日本語 🎉"}, query_params, path_params, success_status))

        if num_fields:
            f0 = num_fields[0]
            tests.append(_tc("edge", filled, path, method, f"Negative value (-1) for '{f0}'",
                             {**positive_body, f0: -1}, query_params, path_params, 422))
            tests.append(_tc("edge", filled, path, method, f"Zero value for '{f0}'",
                             {**positive_body, f0: 0}, query_params, path_params, 422))
            tests.append(_tc("edge", filled, path, method, f"Max int (2^63) for '{f0}'",
                             {**positive_body, f0: 9223372036854775807}, query_params, path_params, 422))

    # SECURITY tests
    if positive_body and "properties" in body_schema:
        str_fields = [f for f, s in body_schema.get("properties", {}).items()
                      if _resolve(spec, s).get("type", "string") == "string"]
        for sql in SQL_INJECTIONS:
            if str_fields:
                tests.append(_tc("security", filled, path, method, f"SQL injection in '{str_fields[0]}'",
                                 {**positive_body, str_fields[0]: sql}, query_params, path_params, 422))
        for xss in XSS_PAYLOADS:
            if str_fields:
                tests.append(_tc("security", filled, path, method, f"XSS in '{str_fields[0]}'",
                                 {**positive_body, str_fields[0]: xss}, query_params, path_params, 422))

    for p in parameters:
        if p.get("in") == "path":
            pt = path.replace(f"{{{p['name']}}}", PATH_TRAVERSAL[0])
            tests.append(_tc("security", pt, path, method, f"Path traversal in '{p['name']}'",
                             None, {}, {}, 404))

    return tests


async def parse_spec(spec_content: Optional[str], spec_url: Optional[str]) -> dict:
    spec = await _load_spec(spec_content, spec_url)
    paths = spec.get("paths", {})
    endpoints = []
    for path, methods in paths.items():
        for method in ["get", "post", "put", "delete", "patch"]:
            if method in methods:
                op = methods[method]
                endpoints.append({
                    "path": path, "method": method.upper(),
                    "summary": op.get("summary", ""),
                    "tags": op.get("tags", []),
                    "has_body": "requestBody" in op,
                    "parameters": len(op.get("parameters", []))
                })
    return {
        "title": spec.get("info", {}).get("title", "API"),
        "version": spec.get("info", {}).get("version", ""),
        "description": spec.get("info", {}).get("description", ""),
        "endpoints": endpoints,
        "total_endpoints": len(endpoints),
        "servers": spec.get("servers", [])
    }


async def generate_tests(spec_content: Optional[str], spec_url: Optional[str]) -> dict:
    spec = await _load_spec(spec_content, spec_url)
    all_tests = []
    for path, methods in spec.get("paths", {}).items():
        for method in ["get", "post", "put", "delete", "patch"]:
            if method in methods:
                all_tests.extend(_gen_for_operation(spec, path, method, methods[method]))
    summary = {}
    for t in all_tests:
        summary[t["type"]] = summary.get(t["type"], 0) + 1
    return {"test_cases": all_tests, "total": len(all_tests), "summary": summary}


async def execute_tests(test_cases: list, base_url: str) -> dict:
    import time
    results = []
    async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
        for test in test_cases:
            start = time.time()
            url = base_url.rstrip("/") + test["endpoint"]
            try:
                resp = await client.request(
                    method=test["method"], url=url,
                    json=test.get("request_body") if test.get("request_body") is not None else None,
                    params=test.get("query_params") or {}
                )
                elapsed = round((time.time() - start) * 1000, 1)
                actual = resp.status_code
                passed = actual == test["expected_status"]
                root_cause = None
                if not passed:
                    is_security = test.get("type") == "security"
                    if actual == 500:
                        root_cause = "Internal server error — check server logs"
                    elif actual == 422 and test["expected_status"] != 422:
                        try:
                            root_cause = f"Validation error: {resp.json().get('detail', 'unknown')}"
                        except Exception:
                            root_cause = "Validation error (422)"
                    elif actual in (200, 201) and test["expected_status"] == 422 and is_security:
                        root_cause = "SECURITY FINDING: dangerous payload accepted without rejection — verify input sanitization and output encoding"
                    elif actual in (200, 201) and test["expected_status"] == 422:
                        root_cause = "Validation not enforced — server accepted invalid input"
                    elif actual == 404 and test["expected_status"] != 404:
                        root_cause = f"Resource not found at {test['endpoint']}"
                    else:
                        root_cause = f"Expected {test['expected_status']}, got {actual}"
                results.append({**test, "actual_status": actual, "response_time_ms": elapsed,
                                 "passed": passed, "root_cause": root_cause})
            except httpx.ConnectError:
                results.append({**test, "actual_status": None, "response_time_ms": None,
                                 "passed": False, "root_cause": f"Connection refused — is {base_url} reachable?"})
            except httpx.TimeoutException:
                results.append({**test, "actual_status": None, "response_time_ms": None,
                                 "passed": False, "root_cause": "Request timed out (>10s)"})
            except Exception as e:
                results.append({**test, "actual_status": None, "response_time_ms": None,
                                 "passed": False, "root_cause": str(e)})

    passed_count = sum(1 for r in results if r["passed"])
    return {
        "results": results,
        "total": len(results),
        "passed": passed_count,
        "failed": len(results) - passed_count,
        "pass_rate": round(passed_count / len(results) * 100, 1) if results else 0
    }
