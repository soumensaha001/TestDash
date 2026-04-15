import React, { useState } from 'react'
import { Brain, Play, AlertTriangle, CheckCircle, TrendingUp, Shield, Eye, Zap, ArrowUp, ArrowDown, Minus } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Legend, Cell } from 'recharts'
import { getAIDefaults, evaluateModel } from '../utils/apiClient.js'

const COLORS = ['#6366f1', '#22d3ee', '#22c55e', '#f59e0b', '#ef4444', '#a855f7', '#ec4899']

function getVersionedUrl(base, version, modelType) {
  const stripped = base
    .replace(/\/models\/(document-bad|document|bad|good)\/?$/, '')
    .replace(/\/$/, '')
  if (modelType === 'document') {
    if (version === 'v1') return `${stripped}/models/document-bad`
    if (version === 'v2') return `${stripped}/models/document`
    return `${stripped}/models/document`   // original → good doc model
  }
  // titanic (default)
  if (version === 'v1') return `${stripped}/models/bad`
  if (version === 'v2') return `${stripped}/models/good`
  return stripped
}

function MetricCard({ label, value, color = 'text-white', icon: Icon, desc }) {
  return (
    <div className="metric-card flex flex-col gap-1">
      <div className="flex items-center gap-2 text-gray-400 text-xs">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        {label}
      </div>
      <p className={`text-2xl font-bold ${color}`}>{value}</p>
      {desc && <p className="text-xs text-gray-500">{desc}</p>}
    </div>
  )
}

function SuggestionCard({ s }) {
  const colors = { high: 'border-red-500 bg-red-950/30', medium: 'border-yellow-500 bg-yellow-950/30', low: 'border-blue-500 bg-blue-950/30' }
  const badges = { high: 'bg-red-900 text-red-300', medium: 'bg-yellow-900 text-yellow-300', low: 'bg-blue-900 text-blue-300' }
  return (
    <div className={`border rounded-lg p-3 ${colors[s.priority] || 'border-gray-600'}`}>
      <div className="flex items-start gap-2">
        <span className={`text-xs px-2 py-0.5 rounded-full font-medium mt-0.5 ${badges[s.priority]}`}>{s.priority}</span>
        <div>
          <p className="text-xs font-medium text-gray-300">{s.category}</p>
          <p className="text-xs text-gray-400 mt-0.5">{s.suggestion}</p>
        </div>
      </div>
    </div>
  )
}

function ConfusionMatrix({ matrix, classNames }) {
  if (!matrix || !matrix.length) return null
  const max = Math.max(...matrix.flat())
  return (
    <div>
      <p className="text-xs text-gray-500 mb-3">Predicted &#8594;</p>
      <table className="text-xs border-collapse mx-auto">
        <thead>
          <tr>
            <th className="p-2"></th>
            {classNames.map(c => <th key={c} className="p-2 text-gray-400 font-normal">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => (
            <tr key={i}>
              <td className="p-2 text-gray-400 text-right pr-3">{classNames[i]}</td>
              {row.map((val, j) => {
                const intensity = max > 0 ? val / max : 0
                const bg = i === j
                  ? `rgba(99,102,241,${0.2 + intensity * 0.7})`
                  : `rgba(239,68,68,${intensity * 0.5})`
                return (
                  <td key={j} className="p-3 text-center font-bold rounded" style={{ background: bg, color: intensity > 0.5 ? '#fff' : '#9ca3af', minWidth: 60 }}>
                    {val}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Delta({ v1, v2, higherBetter = true, pct = true }) {
  const diff = v2 - v1
  const improved = higherBetter ? diff > 0.005 : diff < -0.005
  const degraded = higherBetter ? diff < -0.005 : diff > 0.005
  const fmt = pct ? `${diff >= 0 ? '+' : ''}${(diff * 100).toFixed(1)}%` : `${diff >= 0 ? '+' : ''}${diff.toFixed(2)}`
  if (improved) return <span className="flex items-center gap-1 text-green-400 font-semibold text-xs">{fmt}<ArrowUp className="w-3 h-3" /></span>
  if (degraded) return <span className="flex items-center gap-1 text-red-400 font-semibold text-xs">{fmt}<ArrowDown className="w-3 h-3" /></span>
  return <span className="flex items-center gap-1 text-gray-400 text-xs">{fmt}<Minus className="w-3 h-3" /></span>
}

function ComparisonPanel({ resultV1, resultV2 }) {
  if (!resultV1 || !resultV2) return null
  const s1 = resultV1.summary
  const s2 = resultV2.summary
  const rows = [
    { label: 'Accuracy',       v1: s1.accuracy,        v2: s2.accuracy,        higherBetter: true },
    { label: 'F1 Score',       v1: s1.f1_score,        v2: s2.f1_score,        higherBetter: true },
    { label: 'AUC-ROC',        v1: s1.auc_roc,         v2: s2.auc_roc,         higherBetter: true },
    { label: 'Precision',      v1: s1.precision,       v2: s2.precision,       higherBetter: true },
    { label: 'Recall',         v1: s1.recall,          v2: s2.recall,          higherBetter: true },
    { label: 'Robustness',     v1: s1.robustness_score,v2: s2.robustness_score,higherBetter: true },
    { label: 'Fairness Gap',   v1: resultV1.fairness.demographic_parity, v2: resultV2.fairness.demographic_parity, higherBetter: false },
    { label: 'Suggestions',    v1: resultV1.suggestions.length,  v2: resultV2.suggestions.length,  higherBetter: false, pct: false },
  ]

  return (
    <div className="bg-gray-900 rounded-xl border border-violet-700/40 p-5">
      <h3 className="text-sm font-semibold text-violet-300 mb-4 flex items-center gap-2">
        <TrendingUp className="w-4 h-4" />
        Before vs After — Model Improvement Summary
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-gray-500 pb-2 pr-4">Metric</th>
              <th className="text-center text-red-400 pb-2 px-4">v1 Unoptimized</th>
              <th className="text-center text-green-400 pb-2 px-4">v2 Optimized</th>
              <th className="text-center text-gray-400 pb-2 pl-4">Delta</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, v1, v2, higherBetter, pct = true }) => (
              <tr key={label} className="border-b border-gray-800/50">
                <td className="py-2.5 pr-4 text-gray-300 font-medium">{label}</td>
                <td className="py-2.5 px-4 text-center text-red-300">
                  {pct ? `${(v1 * 100).toFixed(1)}%` : v1}
                </td>
                <td className="py-2.5 px-4 text-center text-green-300">
                  {pct ? `${(v2 * 100).toFixed(1)}%` : v2}
                </td>
                <td className="py-2.5 pl-4 text-center">
                  <Delta v1={v1} v2={v2} higherBetter={higherBetter} pct={pct} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-600 mt-3">
        Delta = v2 Optimized minus v1 Unoptimized. Green = improvement. Red = degradation.
      </p>
    </div>
  )
}

function ResultTabs({ result, label, labelColor }) {
  const [activeTab, setActiveTab] = useState('overview')
  const tabs = [
    { id: 'overview',     label: 'Overview',        icon: TrendingUp },
    { id: 'confusion',    label: 'Confusion Matrix', icon: Eye },
    { id: 'shap',         label: 'SHAP',             icon: Brain },
    { id: 'roc',          label: 'ROC Curve',        icon: TrendingUp },
    { id: 'adversarial',  label: 'Adversarial',      icon: Zap },
    { id: 'fairness',     label: 'Fairness',         icon: Shield },
    { id: 'drift',        label: 'Data Drift',       icon: AlertTriangle },
    { id: 'suggestions',  label: 'Improvements',     icon: CheckCircle },
  ]
  const scoreColor = (v) => v >= 0.9 ? 'text-green-400' : v >= 0.75 ? 'text-yellow-400' : 'text-red-400'

  return (
    <div>
      {label && (
        <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold mb-3 ${labelColor}`}>
          {label}
        </div>
      )}
      <div className="flex gap-1 overflow-x-auto pb-1">
        {tabs.map(({ id, label: tabLabel, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === id ? 'bg-violet-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-800'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            {tabLabel}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-4 md:grid-cols-6">
            {[
              { label: 'Accuracy', key: 'accuracy', icon: CheckCircle },
              { label: 'F1 Score', key: 'f1_score', icon: TrendingUp },
              { label: 'AUC-ROC', key: 'auc_roc', icon: TrendingUp },
              { label: 'Precision', key: 'precision', icon: Eye },
              { label: 'Recall', key: 'recall', icon: Eye },
              { label: 'Robustness', key: 'robustness_score', icon: Shield },
            ].map(({ label: metricLabel, key, icon }) => (
              <MetricCard
                key={key}
                label={metricLabel}
                value={`${(result.summary[key] * 100).toFixed(1)}%`}
                color={scoreColor(result.summary[key])}
                icon={icon}
                desc={`n=${result.summary.n_samples}`}
              />
            ))}
          </div>
          {result.per_class_metrics?.length > 0 && (
            <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
              <h3 className="section-title">Per-Class Performance</h3>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={result.per_class_metrics}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
                  <XAxis dataKey="class" tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <YAxis domain={[0, 1]} tick={{ fill: '#9ca3af', fontSize: 12 }} />
                  <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} />
                  <Legend />
                  <Bar dataKey="precision" fill="#6366f1" name="Precision" radius={[4,4,0,0]} />
                  <Bar dataKey="recall" fill="#22d3ee" name="Recall" radius={[4,4,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {activeTab === 'confusion' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Confusion Matrix</h3>
          <p className="text-sm text-gray-500 mb-6">Diagonal = correct predictions. Off-diagonal = misclassifications.</p>
          <ConfusionMatrix matrix={result.confusion_matrix} classNames={result.class_names} />
        </div>
      )}

      {activeTab === 'shap' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Feature Importance (SHAP)</h3>
          <p className="text-sm text-gray-500 mb-4">Higher value = more influence on predictions.</p>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={result.shap_importance} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <YAxis dataKey="feature" type="category" tick={{ fill: '#9ca3af', fontSize: 12 }} width={90} />
              <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} />
              <Bar dataKey="importance" radius={[0,4,4,0]}>
                {result.shap_importance.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {activeTab === 'roc' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">ROC Curve &#8212; AUC: {(result.summary.auc_roc * 100).toFixed(1)}%</h3>
          <ResponsiveContainer width="100%" height={320}>
            <LineChart data={result.roc_curve}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="fpr" tickFormatter={v => v.toFixed(1)} label={{ value: 'FPR', fill: '#9ca3af', position: 'insideBottom', offset: -5 }} tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <YAxis tickFormatter={v => v.toFixed(1)} label={{ value: 'TPR', fill: '#9ca3af', angle: -90, position: 'insideLeft' }} tick={{ fill: '#9ca3af', fontSize: 11 }} />
              <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }} />
              <Line type="monotone" dataKey="tpr" stroke="#6366f1" strokeWidth={2} dot={false} name="ROC" />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {activeTab === 'adversarial' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Adversarial Robustness</h3>
          <p className="text-sm text-gray-500 mb-4">Accuracy under increasing Gaussian noise perturbation levels.</p>
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={result.adversarial}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="level" tick={{ fill: '#9ca3af', fontSize: 12 }} />
              <YAxis domain={[0, 1]} tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} />
              <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }}
                formatter={(v, n) => [`${(v*100).toFixed(1)}%`, n]} />
              <Legend />
              <Bar dataKey="accuracy" fill="#6366f1" name="Accuracy" radius={[4,4,0,0]} />
              <Bar dataKey="drop" fill="#ef4444" name="Accuracy Drop" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
          <p className="text-xs text-gray-500 mt-3">
            Overall Robustness Score: <span className={`font-bold ${scoreColor(result.summary.robustness_score)}`}>{(result.summary.robustness_score*100).toFixed(1)}%</span>
          </p>
        </div>
      )}

      {activeTab === 'fairness' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Fairness Analysis &#8212; Protected Attribute: {result.fairness.protected_attribute}</h3>
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="metric-card">
              <p className="text-xs text-gray-500">Demographic Parity Gap</p>
              <p className={`text-2xl font-bold ${result.fairness.demographic_parity > 0.1 ? 'text-red-400' : 'text-green-400'}`}>
                {(result.fairness.demographic_parity*100).toFixed(1)}%
              </p>
              <p className="text-xs text-gray-600">Difference in positive prediction rates between groups</p>
            </div>
            <div className="metric-card">
              <p className="text-xs text-gray-500">Equalized Odds Gap</p>
              <p className={`text-2xl font-bold ${result.fairness.equalized_odds_gap > 0.1 ? 'text-red-400' : 'text-green-400'}`}>
                {(result.fairness.equalized_odds_gap*100).toFixed(1)}%
              </p>
              <p className="text-xs text-gray-600">Accuracy difference across protected groups</p>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={result.fairness.groups}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="group" tick={{ fill: '#9ca3af', fontSize: 12 }} />
              <YAxis domain={[0, 1]} tick={{ fill: '#9ca3af', fontSize: 12 }} tickFormatter={v => `${(v*100).toFixed(0)}%`} />
              <Tooltip contentStyle={{ background: '#1f2937', border: '1px solid #374151', borderRadius: 8 }}
                formatter={(v, n) => [`${(v*100).toFixed(1)}%`, n]} />
              <Legend />
              <Bar dataKey="accuracy" fill="#6366f1" name="Accuracy" radius={[4,4,0,0]} />
              <Bar dataKey="positive_rate" fill="#22c55e" name="Positive Rate" radius={[4,4,0,0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {activeTab === 'drift' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Data Drift Detection (KS-Test)</h3>
          <p className="text-sm text-gray-500 mb-4">Comparing first half vs second half of dataset. p-value &lt; 0.05 = significant drift.</p>
          <div className="space-y-2">
            {result.data_drift.map(d => (
              <div key={d.feature} className="flex items-center gap-3 bg-gray-800 rounded-lg px-4 py-3">
                <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${d.drifted ? 'bg-red-400' : 'bg-green-400'}`} />
                <span className="text-sm text-gray-300 flex-1">{d.feature}</span>
                <span className="text-xs text-gray-500">KS: {d.ks_statistic}</span>
                <span className="text-xs text-gray-500">p: {d.p_value}</span>
                <span className={`text-xs px-2 py-0.5 rounded-full ${d.drifted ? 'bg-red-900 text-red-300' : 'bg-green-900 text-green-300'}`}>
                  {d.drifted ? 'DRIFT' : 'OK'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'suggestions' && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-6">
          <h3 className="section-title">Improvement Recommendations</h3>
          <div className="space-y-3">
            {result.suggestions.map((s, i) => <SuggestionCard key={i} s={s} />)}
          </div>
        </div>
      )}
    </div>
  )
}

export default function AITestingPage() {
  const [modelUrl, setModelUrl] = useState('')
  const [modelType, setModelType] = useState('titanic')  // 'titanic' | 'document'
  const [modelVersion, setModelVersion] = useState('original')
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [resultV1, setResultV1] = useState(null)
  const [resultV2, setResultV2] = useState(null)
  const [compareView, setCompareView] = useState('v1')
  const [error, setError] = useState(null)

  const loadDefaults = async () => {
    try {
      const { data } = await getAIDefaults()
      setModelUrl(data.model_url)
    } catch {
      setModelUrl('http://localhost:8001')
    }
  }

  React.useEffect(() => { loadDefaults() }, [])

  const runEvaluation = async () => {
    setLoading(true)
    setError(null)
    setResult(null)
    setResultV1(null)
    setResultV2(null)
    setProgress(0)

    const steps = [10, 25, 40, 55, 70, 85, 95]
    let i = 0
    const interval = setInterval(() => {
      if (i < steps.length) setProgress(steps[i++])
    }, 1200)

    try {
      if (modelVersion === 'compare') {
        const v1url = getVersionedUrl(modelUrl, 'v1', modelType)
        const v2url = getVersionedUrl(modelUrl, 'v2', modelType)
        const [r1, r2] = await Promise.all([
          evaluateModel(v1url, `${v1url}/dataset`),
          evaluateModel(v2url, `${v2url}/dataset`),
        ])
        clearInterval(interval)
        setProgress(100)
        setResultV1(r1.data)
        setResultV2(r2.data)
        setCompareView('v1')
      } else {
        const evalUrl = modelVersion === 'v1'
          ? getVersionedUrl(modelUrl, 'v1', modelType)
          : modelVersion === 'v2'
          ? getVersionedUrl(modelUrl, 'v2', modelType)
          : getVersionedUrl(modelUrl, 'original', modelType)
        const { data } = await evaluateModel(evalUrl, `${evalUrl}/dataset`)
        clearInterval(interval)
        setProgress(100)
        setResult(data)
      }
    } catch (e) {
      clearInterval(interval)
      setError(e.response?.data?.detail || e.message)
    } finally {
      setLoading(false)
    }
  }

  const VERSION_OPTIONS = modelType === 'document'
    ? [
        { id: 'original', label: 'Original',       desc: 'v2 Optimized (default)', color: 'border-gray-600 text-gray-300' },
        { id: 'v1',       label: 'v1 Unoptimized', desc: '4 estimators, 28% noisy labels', color: 'border-red-600 text-red-300' },
        { id: 'v2',       label: 'v2 Optimized',   desc: '150 estimators, clean labels', color: 'border-green-600 text-green-300' },
        { id: 'compare',  label: 'Compare Both',   desc: 'v1 vs v2 side-by-side', color: 'border-violet-600 text-violet-300' },
      ]
    : [
        { id: 'original', label: 'Original',       desc: 'Default trained model', color: 'border-gray-600 text-gray-300' },
        { id: 'v1',       label: 'v1 Unoptimized', desc: '3 estimators, 30% noisy labels', color: 'border-red-600 text-red-300' },
        { id: 'v2',       label: 'v2 Optimized',   desc: '100 estimators, clean labels', color: 'border-green-600 text-green-300' },
        { id: 'compare',  label: 'Compare Both',   desc: 'v1 vs v2 side-by-side', color: 'border-violet-600 text-violet-300' },
      ]

  const isCompareMode = modelVersion === 'compare'
  const compareResult = compareView === 'v1' ? resultV1 : resultV2

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-violet-900/40 border border-violet-700/40 flex items-center justify-center">
          <Brain className="w-5 h-5 text-violet-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">AI Model Testing</h1>
          <p className="text-sm text-gray-500">Evaluate trust, accuracy, explainability, robustness &amp; fairness</p>
        </div>
      </div>

      {/* Config Card */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <h2 className="text-sm font-semibold text-gray-300 mb-4">Model Configuration</h2>

        {/* Model base URL */}
        <div className="mb-4">
          <label className="block text-xs text-gray-500 mb-1">Model Base URL</label>
          <input
            value={modelUrl}
            onChange={e => setModelUrl(e.target.value)}
            placeholder="http://sample-model:8001"
            className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500"
          />
        </div>

        {/* Model type selector */}
        <div className="mb-4">
          <label className="block text-xs text-gray-500 mb-2">Model Type</label>
          <div className="flex gap-2">
            {[
              { id: 'titanic',  label: 'Titanic Survival',          sub: 'RandomForest — 7 features' },
              { id: 'document', label: 'OnBase Document Processing', sub: 'GradientBoosting — 10 features' },
            ].map(opt => (
              <button
                key={opt.id}
                onClick={() => { setModelType(opt.id); setModelVersion('original'); setResult(null); setResultV1(null); setResultV2(null) }}
                className={`flex-1 text-left p-3 border rounded-lg transition-all ${
                  modelType === opt.id
                    ? 'border-cyan-600 bg-gray-800 text-cyan-300'
                    : 'border-gray-700 text-gray-500 hover:border-gray-500'
                }`}
              >
                <p className="text-xs font-semibold">{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.sub}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Version selector */}
        <div className="mb-5">
          <label className="block text-xs text-gray-500 mb-2">Model Version</label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {VERSION_OPTIONS.map(opt => (
              <button
                key={opt.id}
                onClick={() => setModelVersion(opt.id)}
                className={`text-left p-3 border rounded-lg transition-all ${
                  modelVersion === opt.id
                    ? opt.color + ' bg-gray-800'
                    : 'border-gray-700 text-gray-500 hover:border-gray-500'
                }`}
              >
                <p className="text-xs font-semibold">{opt.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{opt.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {isCompareMode && (
          <div className="mb-4 p-3 bg-violet-950/30 border border-violet-700/40 rounded-lg text-xs text-violet-300">
            Compare mode will evaluate both v1 Unoptimized and v2 Optimized models in parallel, then show a side-by-side delta summary.
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            onClick={runEvaluation}
            disabled={loading || !modelUrl}
            className="flex items-center gap-2 px-5 py-2 bg-violet-600 hover:bg-violet-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
          >
            <Play className="w-4 h-4" />
            {loading ? 'Evaluating...' : isCompareMode ? 'Run Comparison' : 'Run Evaluation'}
          </button>
          <button onClick={loadDefaults} className="text-sm text-gray-400 hover:text-white transition-colors">
            Use Demo Model
          </button>
        </div>

        {loading && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-gray-500 mb-1">
              <span>{isCompareMode ? 'Running both models in parallel...' : 'Running tests...'}</span>
              <span>{progress}%</span>
            </div>
            <div className="w-full bg-gray-800 rounded-full h-1.5">
              <div className="bg-violet-500 h-1.5 rounded-full transition-all duration-500" style={{ width: `${progress}%` }} />
            </div>
          </div>
        )}

        {error && (
          <div className="mt-4 bg-red-950/40 border border-red-700 rounded-lg p-3 text-sm text-red-300">
            <AlertTriangle className="inline w-4 h-4 mr-1" />{error}
          </div>
        )}
      </div>

      {/* Compare mode results */}
      {resultV1 && resultV2 && (
        <>
          <ComparisonPanel resultV1={resultV1} resultV2={resultV2} />

          {/* Toggle which model's detail tabs to display */}
          <div className="flex gap-2">
            <button
              onClick={() => setCompareView('v1')}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors border ${
                compareView === 'v1' ? 'bg-red-900/40 border-red-600 text-red-300' : 'border-gray-700 text-gray-500 hover:border-gray-500'
              }`}
            >
              View v1 Unoptimized Details
            </button>
            <button
              onClick={() => setCompareView('v2')}
              className={`px-4 py-2 rounded-lg text-xs font-medium transition-colors border ${
                compareView === 'v2' ? 'bg-green-900/40 border-green-600 text-green-300' : 'border-gray-700 text-gray-500 hover:border-gray-500'
              }`}
            >
              View v2 Optimized Details
            </button>
          </div>

          {compareResult && (
            <ResultTabs
              result={compareResult}
              label={compareView === 'v1' ? 'v1 Unoptimized — Before' : 'v2 Optimized — After'}
              labelColor={compareView === 'v1' ? 'bg-red-900/40 border border-red-600 text-red-300' : 'bg-green-900/40 border border-green-600 text-green-300'}
            />
          )}
        </>
      )}

      {/* Single result */}
      {result && !isCompareMode && (
        <ResultTabs
          result={result}
          label={modelVersion === 'v1' ? 'v1 Unoptimized' : modelVersion === 'v2' ? 'v2 Optimized' : null}
          labelColor={modelVersion === 'v1' ? 'bg-red-900/40 border border-red-600 text-red-300' : 'bg-green-900/40 border border-green-600 text-green-300'}
        />
      )}
    </div>
  )
}
