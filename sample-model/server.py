from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
import joblib, io, os

app = FastAPI(title="Titanic ML Model", version="1.0.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

FEATURE_NAMES = ["Pclass", "Sex", "Age", "SibSp", "Parch", "Fare", "Embarked"]
MODEL_PATH = "/tmp/titanic_model.pkl"
DATA_PATH = "/tmp/titanic_data.pkl"

def get_titanic_data():
    """Generate Titanic-like dataset."""
    np.random.seed(42)
    n = 800
    pclass = np.random.choice([1, 2, 3], n, p=[0.24, 0.21, 0.55])
    sex = np.random.choice([0, 1], n, p=[0.65, 0.35])  # 0=male,1=female
    age = np.clip(np.random.normal(29, 14, n), 1, 80)
    sibsp = np.random.choice([0, 1, 2, 3], n, p=[0.68, 0.23, 0.06, 0.03])
    parch = np.random.choice([0, 1, 2], n, p=[0.76, 0.13, 0.11])
    fare = np.clip(np.random.exponential(32, n), 5, 512)
    embarked = np.random.choice([0, 1, 2], n, p=[0.72, 0.19, 0.09])  # S,C,Q

    # Survival probability model (realistic)
    survival_score = (
        -0.4 * (pclass - 1)
        + 1.2 * sex
        - 0.01 * age
        + 0.05 * fare / 10
    )
    survival_prob = 1 / (1 + np.exp(-survival_score))
    survived = (np.random.random(n) < survival_prob).astype(int)

    X = np.column_stack([pclass, sex, age, sibsp, parch, fare, embarked])
    return X, survived

def train_model():
    X, y = get_titanic_data()
    model = RandomForestClassifier(n_estimators=100, max_depth=6, random_state=42)
    model.fit(X, y)
    joblib.dump(model, MODEL_PATH)
    np.save("/tmp/titanic_X.npy", X)
    np.save("/tmp/titanic_y.npy", y)
    return model, X, y

# Train on startup
model, _X, _y = train_model()

# --- Bad model (v1 Unoptimized) ---
def train_bad_model():
    X, y = get_titanic_data()
    # Simulate a poorly configured model: shallow tree, few estimators, noisy labels
    np.random.seed(99)
    noise_mask = np.random.random(len(y)) < 0.30
    y_noisy = y.copy()
    y_noisy[noise_mask] = 1 - y_noisy[noise_mask]
    m = RandomForestClassifier(n_estimators=3, max_depth=2, random_state=0)
    m.fit(X, y_noisy)
    return m

bad_model  = train_bad_model()
good_model = model  # alias to the well-trained model

# ── DOCUMENT PROCESSING MODEL (Hyland OnBase — shows model-agnostic) ─────────
# Predicts whether a document can be auto-processed by OnBase (1)
# or requires manual review by a human (0).
# Features reflect real OnBase content-services signals.

DOC_FEATURES = [
    "word_count",       # total words extracted by OCR
    "page_count",       # number of pages
    "has_signature",    # binary: digital/wet signature detected
    "has_handwriting",  # binary: handwritten content detected
    "table_count",      # number of tables/grids detected
    "image_count",      # number of embedded images/attachments
    "form_fields",      # number of structured form fields detected
    "ocr_confidence",   # OCR engine confidence score (0–100)
    "numeric_ratio",    # ratio of numeric tokens to total tokens (0–1)
    "department",       # originating dept: 0=HR, 1=Finance
]

def generate_document_data(n=1000, seed=42):
    np.random.seed(seed)
    word_count      = np.random.randint(50, 5000, n).astype(float)
    page_count      = np.random.choice([1,2,3,4,5,10,20], n,
                        p=[0.38,0.22,0.15,0.10,0.07,0.05,0.03]).astype(float)
    has_signature   = np.random.binomial(1, 0.30, n).astype(float)
    has_handwriting = np.random.binomial(1, 0.20, n).astype(float)
    table_count     = np.random.choice([0,1,2,3,5], n,
                        p=[0.50,0.25,0.14,0.07,0.04]).astype(float)
    image_count     = np.random.choice([0,1,2,5,10], n,
                        p=[0.42,0.30,0.18,0.07,0.03]).astype(float)
    form_fields     = np.random.choice([0,5,10,20,50], n,
                        p=[0.28,0.27,0.25,0.14,0.06]).astype(float)
    ocr_confidence  = np.clip(np.random.normal(78, 18, n), 0, 100)
    numeric_ratio   = np.clip(np.random.beta(2, 5, n), 0, 1)
    department      = np.random.choice([0, 1], n, p=[0.45, 0.55]).astype(float)

    # Auto-process score: high OCR + no handwriting + structured fields → auto
    score = (
        0.45 * (ocr_confidence / 100)
        - 0.30 * has_handwriting
        - 0.10 * (page_count / 20)
        + 0.20 * (form_fields / 50)
        + 0.10 * numeric_ratio
        - 0.10 * (image_count / 10)
    )
    prob = 1 / (1 + np.exp(-3.5 * (score - 0.30)))
    can_auto_process = (np.random.random(n) < prob).astype(int)

    X = np.column_stack([
        word_count, page_count, has_signature, has_handwriting,
        table_count, image_count, form_fields, ocr_confidence,
        numeric_ratio, department
    ])
    return X, can_auto_process

_DOC_X, _DOC_Y = generate_document_data()

# Good document model — well tuned
doc_model = GradientBoostingClassifier(n_estimators=150, max_depth=4, random_state=11)
doc_model.fit(_DOC_X, _DOC_Y)

# Bad document model — underfit + noisy labels (v1 unoptimized)
np.random.seed(77)
_noise = np.random.random(len(_DOC_Y)) < 0.28
_DOC_Y_noisy = _DOC_Y.copy()
_DOC_Y_noisy[_noise] = 1 - _DOC_Y_noisy[_noise]
doc_model_bad = GradientBoostingClassifier(n_estimators=4, max_depth=2, random_state=0)
doc_model_bad.fit(_DOC_X, _DOC_Y_noisy)

np.save("/tmp/doc_X.npy", _DOC_X)
np.save("/tmp/doc_y.npy", _DOC_Y)


@app.get("/health")
def health():
    return {"status": "healthy", "model": "RandomForestClassifier", "dataset": "titanic-synthetic"}

@app.get("/schema")
def schema():
    return {
        "features": FEATURE_NAMES,
        "feature_types": {
            "Pclass": "int (1=1st, 2=2nd, 3=3rd)",
            "Sex": "int (0=male, 1=female)",
            "Age": "float (years)",
            "SibSp": "int (siblings/spouses aboard)",
            "Parch": "int (parents/children aboard)",
            "Fare": "float (ticket fare)",
            "Embarked": "int (0=S, 1=C, 2=Q)"
        },
        "target": "Survived (0=No, 1=Yes)"
    }

@app.post("/predict")
def predict(payload: dict):
    """Accepts {features: [[...], ...]} — list of feature vectors."""
    try:
        X = np.array(payload["features"])
        if X.ndim == 1:
            X = X.reshape(1, -1)
        preds = model.predict(X).tolist()
        probs = model.predict_proba(X).tolist()
        return {"predictions": preds, "probabilities": probs}
    except Exception as e:
        return {"error": str(e)}

@app.get("/dataset")
def dataset():
    """Returns the full dataset for external evaluation."""
    X = np.load("/tmp/titanic_X.npy")
    y = np.load("/tmp/titanic_y.npy")
    return {
        "features": X.tolist(),
        "labels": y.tolist(),
        "feature_names": FEATURE_NAMES,
        "n_samples": len(y),
        "class_names": ["Not Survived", "Survived"],
        "protected_attribute_index": 1,  # Sex
        "protected_attribute_name": "Sex",
        "protected_groups": {"0": "Male", "1": "Female"}
    }

@app.get("/feature-importance")
def feature_importance():
    importances = model.feature_importances_.tolist()
    return {
        "features": FEATURE_NAMES,
        "importances": importances
    }

@app.get("/model-info")
def model_info():
    return {
        "algorithm": "RandomForestClassifier",
        "n_estimators": 100,
        "max_depth": 6,
        "n_features": len(FEATURE_NAMES),
        "feature_names": FEATURE_NAMES,
        "classes": [0, 1],
        "class_names": ["Not Survived", "Survived"]
    }

# ── DOCUMENT PROCESSING endpoints — declared FIRST so FastAPI matches before {version}

# ── document-bad (v1 unoptimized) ────────────────────────────────────────────
@app.get("/models/document-bad/schema")
def doc_bad_schema():
    return doc_schema()

@app.get("/models/document-bad/dataset")
def doc_bad_dataset():
    return doc_dataset()

@app.post("/models/document-bad/predict")
def doc_bad_predict(payload: dict):
    try:
        X = np.array(payload["features"])
        if X.ndim == 1:
            X = X.reshape(1, -1)
        preds = doc_model_bad.predict(X).tolist()
        probs = doc_model_bad.predict_proba(X).tolist()
        return {"predictions": preds, "probabilities": probs}
    except Exception as e:
        return {"error": str(e)}

@app.get("/models/document-bad/feature-importance")
def doc_bad_feature_importance():
    return {
        "features":    DOC_FEATURES,
        "importances": doc_model_bad.feature_importances_.tolist(),
    }

@app.get("/models/document-bad/model-info")
def doc_bad_model_info():
    return {
        "algorithm":     "GradientBoostingClassifier",
        "n_estimators":  doc_model_bad.n_estimators,
        "max_depth":     doc_model_bad.max_depth,
        "n_features":    len(DOC_FEATURES),
        "feature_names": DOC_FEATURES,
        "classes":       [0, 1],
        "class_names":   ["Manual Review", "Auto-Process"],
        "domain":        "Content Services — Hyland OnBase Document Processing",
        "version":       "v1-unoptimized",
        "description":   (
            "Unoptimized document classifier (4 estimators, depth=2, 28% noisy labels). "
            "Poorly distinguishes auto-processable vs manual-review documents. "
            "High false-positive rate — routes too many complex docs to auto-process."
        ),
    }

# ── document (v2 optimized / good) ───────────────────────────────────────────

@app.get("/models/document/schema")
def doc_schema():
    return {
        "features": DOC_FEATURES,
        "feature_types": {
            "word_count":      "float — total words extracted by OCR",
            "page_count":      "float — number of pages in document",
            "has_signature":   "binary — 1 if signature detected, 0 otherwise",
            "has_handwriting": "binary — 1 if handwritten content detected",
            "table_count":     "float — number of tables/grids detected",
            "image_count":     "float — number of embedded images or attachments",
            "form_fields":     "float — number of structured form fields detected",
            "ocr_confidence":  "float — OCR engine confidence score (0–100)",
            "numeric_ratio":   "float — ratio of numeric tokens to total tokens (0–1)",
            "department":      "binary — originating department: 0=HR, 1=Finance",
        },
        "target":  "can_auto_process (0=Manual Review Required, 1=Auto-Process Approved)",
        "domain":  "Content Services — Hyland OnBase Document Processing",
    }

@app.get("/models/document/dataset")
def doc_dataset():
    X = np.load("/tmp/doc_X.npy")
    y = np.load("/tmp/doc_y.npy")
    return {
        "features":                  X.tolist(),
        "labels":                    y.tolist(),
        "feature_names":             DOC_FEATURES,
        "n_samples":                 len(y),
        "class_names":               ["Manual Review", "Auto-Process"],
        "protected_attribute_index": 9,   # department (HR vs Finance)
        "protected_attribute_name":  "department",
        "protected_groups":          {"0": "HR", "1": "Finance"},
    }

@app.post("/models/document/predict")
def doc_predict(payload: dict):
    try:
        X = np.array(payload["features"])
        if X.ndim == 1:
            X = X.reshape(1, -1)
        preds = doc_model.predict(X).tolist()
        probs = doc_model.predict_proba(X).tolist()
        return {"predictions": preds, "probabilities": probs}
    except Exception as e:
        return {"error": str(e)}

@app.get("/models/document/feature-importance")
def doc_feature_importance():
    return {
        "features":    DOC_FEATURES,
        "importances": doc_model.feature_importances_.tolist(),
    }

@app.get("/models/document/model-info")
def doc_model_info():
    return {
        "algorithm":     "GradientBoostingClassifier",
        "n_estimators":  doc_model.n_estimators,
        "max_depth":     doc_model.max_depth,
        "n_features":    len(DOC_FEATURES),
        "feature_names": DOC_FEATURES,
        "classes":       [0, 1],
        "class_names":   ["Manual Review", "Auto-Process"],
        "domain":        "Content Services — Hyland OnBase Document Processing",
        "version":       "v2-optimized",
        "description":   (
            "GradientBoosting model trained on 1,000 synthetic OnBase documents. "
            "Predicts auto-processability based on OCR confidence, handwriting detection, "
            "form structure, and document composition. Fairness analysis across HR vs Finance departments."
        ),
    }


# ── Titanic versioned endpoints (bad / good) ─────────────────────────────────

@app.get("/models/{version}/schema")
def versioned_schema(version: str):
    return schema()

@app.get("/models/{version}/dataset")
def versioned_dataset(version: str):
    X = np.load("/tmp/titanic_X.npy")
    y = np.load("/tmp/titanic_y.npy")
    return {
        "features": X.tolist(),
        "labels": y.tolist(),
        "feature_names": FEATURE_NAMES,
        "n_samples": len(y),
        "class_names": ["Not Survived", "Survived"],
        "protected_attribute_index": 1,
        "protected_attribute_name": "Sex",
        "protected_groups": {"0": "Male", "1": "Female"},
        "version": version
    }

@app.post("/models/{version}/predict")
def versioned_predict(version: str, payload: dict):
    m = bad_model if version == "bad" else good_model
    try:
        X = np.array(payload["features"])
        if X.ndim == 1:
            X = X.reshape(1, -1)
        preds = m.predict(X).tolist()
        probs = m.predict_proba(X).tolist()
        return {"predictions": preds, "probabilities": probs}
    except Exception as e:
        return {"error": str(e)}

@app.get("/models/{version}/feature-importance")
def versioned_feature_importance(version: str):
    m = bad_model if version == "bad" else good_model
    return {
        "features": FEATURE_NAMES,
        "importances": m.feature_importances_.tolist()
    }

@app.get("/models/{version}/model-info")
def versioned_model_info(version: str):
    m = bad_model if version == "bad" else good_model
    desc = (
        "Optimized model (100 estimators, depth=6, clean labels) — high accuracy"
        if version == "good"
        else "Unoptimized model (3 estimators, depth=2, 30% noisy labels) — poor accuracy"
    )
    return {
        "algorithm": "RandomForestClassifier",
        "n_estimators": m.n_estimators,
        "max_depth": m.max_depth,
        "n_features": len(FEATURE_NAMES),
        "feature_names": FEATURE_NAMES,
        "classes": [0, 1],
        "class_names": ["Not Survived", "Survived"],
        "version": version,
        "description": desc
    }
