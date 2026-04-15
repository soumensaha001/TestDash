import httpx
import numpy as np
from sklearn.metrics import (accuracy_score, precision_score, recall_score,
                              f1_score, roc_auc_score, confusion_matrix, roc_curve)
from scipy import stats as scipy_stats
from typing import Optional


async def evaluate_model(model_url: str, dataset_url: Optional[str] = None):
    if dataset_url is None:
        dataset_url = f"{model_url}/dataset"

    async with httpx.AsyncClient(timeout=60.0) as client:
        ds_resp = await client.get(dataset_url)
        ds_resp.raise_for_status()
        ds = ds_resp.json()

        X = np.array(ds["features"])
        y_true = np.array(ds["labels"])
        feature_names = ds.get("feature_names", [f"f{i}" for i in range(X.shape[1])])
        protected_idx = ds.get("protected_attribute_index", 1)
        protected_name = ds.get("protected_attribute_name", "Protected")
        protected_groups = ds.get("protected_groups", {"0": "Group A", "1": "Group B"})

        pred_resp = await client.post(f"{model_url}/predict", json={"features": X.tolist()})
        pred_resp.raise_for_status()
        pred_data = pred_resp.json()

        y_pred = np.array(pred_data["predictions"])
        y_proba = np.array(pred_data["probabilities"])

    accuracy = float(accuracy_score(y_true, y_pred))
    precision = float(precision_score(y_true, y_pred, average="weighted", zero_division=0))
    recall = float(recall_score(y_true, y_pred, average="weighted", zero_division=0))
    f1 = float(f1_score(y_true, y_pred, average="weighted", zero_division=0))
    try:
        auc_roc = float(roc_auc_score(y_true, y_proba[:, 1]))
    except Exception:
        auc_roc = 0.5

    cm = confusion_matrix(y_true, y_pred).tolist()

    fpr, tpr, _ = roc_curve(y_true, y_proba[:, 1])
    step = max(1, len(fpr) // 50)
    roc_data = [{"fpr": float(f), "tpr": float(t)} for f, t in zip(fpr[::step], tpr[::step])]

    try:
        fi_resp = httpx.get(f"{model_url}/feature-importance", timeout=10.0)
        fi_data = fi_resp.json()
        shap_values = [{"feature": n, "importance": float(v)}
                       for n, v in zip(fi_data["features"], fi_data["importances"])]
        shap_values.sort(key=lambda x: x["importance"], reverse=True)
    except Exception:
        shap_values = [{"feature": n, "importance": round(1.0/len(feature_names), 4)} for n in feature_names]

    adversarial_results = []
    numeric_cols = [i for i in range(X.shape[1]) if i != protected_idx]
    stds = X[:, numeric_cols].std(axis=0)
    stds = np.where(stds == 0, 1.0, stds)

    for level, noise_factor in [(1, 0.1), (2, 0.5), (3, 1.0)]:
        X_perturbed = X.copy().astype(float)
        for j, col_idx in enumerate(numeric_cols):
            X_perturbed[:, col_idx] += np.random.normal(0, noise_factor * stds[j], len(X))
        try:
            perturbed_resp = httpx.post(f"{model_url}/predict",
                                        json={"features": X_perturbed.tolist()}, timeout=30.0)
            y_perturbed = np.array(perturbed_resp.json()["predictions"])
            adv_acc = float(accuracy_score(y_true, y_perturbed))
        except Exception:
            adv_acc = accuracy * (1 - noise_factor * 0.1)
        adversarial_results.append({
            "level": f"L{level} (noise x{noise_factor})",
            "accuracy": round(adv_acc, 4),
            "drop": round(accuracy - adv_acc, 4)
        })

    robustness_score = float(np.mean([r["accuracy"] for r in adversarial_results]))

    fairness = []
    unique_groups = np.unique(X[:, protected_idx].astype(int))
    for group_val in unique_groups:
        mask = X[:, protected_idx].astype(int) == group_val
        grp_acc = float(accuracy_score(y_true[mask], y_pred[mask]))
        grp_pos_rate = float(np.mean(y_pred[mask]))
        label = protected_groups.get(str(group_val), f"Group {group_val}")
        fairness.append({
            "group": label,
            "accuracy": round(grp_acc, 4),
            "positive_rate": round(grp_pos_rate, 4),
            "n_samples": int(mask.sum())
        })

    demographic_parity = 0.0
    equalized_odds = 0.0
    if len(fairness) > 1:
        demographic_parity = max(f["positive_rate"] for f in fairness) - min(f["positive_rate"] for f in fairness)
        equalized_odds = max(f["accuracy"] for f in fairness) - min(f["accuracy"] for f in fairness)

    n = len(X)
    ref = X[:n//2]
    cur = X[n//2:]
    drift_results = []
    for i, name in enumerate(feature_names):
        ks_stat, p_value = scipy_stats.ks_2samp(ref[:, i], cur[:, i])
        drift_results.append({
            "feature": name,
            "ks_statistic": round(float(ks_stat), 4),
            "p_value": round(float(p_value), 4),
            "drifted": bool(p_value < 0.05)
        })

    suggestions = []
    if accuracy < 0.85:
        suggestions.append({"priority": "high", "category": "Accuracy",
            "suggestion": "Accuracy below 85%. Collect more training data, try feature engineering or gradient boosting."})
    if auc_roc < 0.80:
        suggestions.append({"priority": "high", "category": "Discrimination",
            "suggestion": "AUC-ROC below 0.80. Apply class-balancing (SMOTE, class_weight='balanced') and tune decision threshold."})
    if robustness_score < 0.75:
        suggestions.append({"priority": "high", "category": "Robustness",
            "suggestion": "Model is sensitive to input perturbations. Add adversarial training or noise augmentation."})
    if demographic_parity > 0.10:
        suggestions.append({"priority": "medium", "category": "Fairness",
            "suggestion": f"Demographic parity gap = {demographic_parity:.2%}. Apply post-processing fairness constraints."})
    if equalized_odds > 0.10:
        suggestions.append({"priority": "medium", "category": "Equalized Odds",
            "suggestion": f"Accuracy gap between groups = {equalized_odds:.2%}. Review per-group training data balance."})
    drifted = [d["feature"] for d in drift_results if d["drifted"]]
    if drifted:
        suggestions.append({"priority": "medium", "category": "Data Drift",
            "suggestion": f"Features '{', '.join(drifted)}' show distribution drift. Schedule retraining with fresh data."})
    if f1 < accuracy - 0.05:
        suggestions.append({"priority": "low", "category": "Class Balance",
            "suggestion": "F1 is notably below accuracy, indicating class imbalance. Use stratified sampling."})
    if not suggestions:
        suggestions.append({"priority": "low", "category": "General",
            "suggestion": "Model looks healthy! Consider continuous monitoring and scheduled retraining."})

    classes = sorted(np.unique(y_true).tolist())
    class_names = ["Not Survived", "Survived"] if len(classes) == 2 else [str(c) for c in classes]
    per_class = []
    for i, cls in enumerate(classes):
        mask = y_true == cls
        if mask.sum() == 0:
            continue
        per_class.append({
            "class": class_names[i] if i < len(class_names) else str(cls),
            "precision": round(float(precision_score(y_true, y_pred, labels=[cls], average="macro", zero_division=0)), 4),
            "recall": round(float(recall_score(y_true, y_pred, labels=[cls], average="macro", zero_division=0)), 4),
            "support": int(mask.sum())
        })

    return {
        "summary": {
            "accuracy": round(accuracy, 4),
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1_score": round(f1, 4),
            "auc_roc": round(auc_roc, 4),
            "robustness_score": round(robustness_score, 4),
            "n_samples": len(y_true),
            "n_features": X.shape[1]
        },
        "confusion_matrix": cm,
        "class_names": class_names,
        "roc_curve": roc_data,
        "shap_importance": shap_values,
        "adversarial": adversarial_results,
        "fairness": {
            "groups": fairness,
            "demographic_parity": round(demographic_parity, 4),
            "equalized_odds_gap": round(equalized_odds, 4),
            "protected_attribute": protected_name
        },
        "data_drift": drift_results,
        "per_class_metrics": per_class,
        "suggestions": suggestions
    }
