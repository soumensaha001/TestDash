import React, { useState } from 'react'
import { Code2, Upload, Play, CheckCircle, XCircle, Clock, AlertTriangle, ChevronDown, ChevronRight, Filter } from 'lucide-react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { getDemoSpecUrl, parseSpec, generateTests, executeTests, executeAllTests } from '../utils/apiClient.js'

const TYPE_COLORS = {
  positive: { bg: 'bg-green-900/30', border: 'border-green-700/40', badge: 'badge-positive', label: 'Positive' },
  negative: { bg: 'bg-red-900/30',   border: 'border-red-700/40',   badge: 'badge-negative', label: 'Negative' },
  edge:     { bg: 'bg-yellow-900/30',border: 'border-yellow-700/40',badge: 'badge-edge',     label: 'Edge' },
  security: { bg: 'bg-purple-900/30',border: 'border-purple-700/40',badge: 'badge-security', label: 'Security' },
}

const METHOD_COLORS = {
  GET: 'bg-blue-900 text-blue-300',
  POST: 'bg-green-900 text-green-300',
  PUT: 'bg-yellow-900 text-yellow-300',
  DELETE: 'bg-red-900 text-red-300',
  PATCH: 'bg-orange-900 text-orange-300',
}

function MethodBadge({ method }) {
  return <span className={`text-xs px-2 py-0.5 rounded font-mono font-bold ${METHOD_COLORS[method] || 'bg-gray-700 text-gray-300'}`}>{method}</span>
}

function PassFailBadge({ passed }) {
  if (passed === null || passed === undefined) return <span className="text-xs text-gray-500">—</span>
  return passed
    ? <span className="flex items-center gap-1 text-xs text-green-400"><CheckCircle className="w-3.5 h-3.5" />PASS</span>
    : <span className="flex items-center gap-1 text-xs text-red-400"><XCircle className="w-3.5 h-3.5" />FAIL</span>
}

function TestCaseRow({ test, selected, onToggle, result }) {
  const [expanded, setExpanded] = useState(false)
  const tc = TYPE_COLORS[test.type] || {}
  const r = result || test

  return (
    <div className={`border rounded-lg overflow-hidden ${tc.border || 'border-gray-700'} ${selected ? 'ring-1 ring-blue-500' : ''}`}>
      <div className="flex items-center gap-3 px-3 py-2.5 bg-gray-900 cursor-pointer" onClick={() => setExpanded(!expanded)}>
        <input
          type="checkbox"
          checked={selected}
          onChange={onToggle}
          onClick={e => e.stopPropagation()}
          className="accent-blue-500"
        />
        <MethodBadge method={test.method} />
        <span className="text-xs text-gray-400 font-mono flex-1 truncate">{test.endpoint}</span>
        <span className={`text-xs ${tc.badge ? '' : 'text-gray-500'}`}>
          <span className={tc.badge}>{tc.label || test.type}</span>
        </span>
        {r.actual_status !== null && r.actual_status !== undefined && (
          <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${r.passed ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>
            {r.actual_status}
          </span>
        )}
        <PassFailBadge passed={r.passed} />
        {r.response_time_ms && <span className="text-xs text-gray-500 flex items-center gap-1"><Clock className="w-3 h-3" />{r.response_time_ms}ms</span>}
        {expanded ? <ChevronDown className="w-4 h-4 text-gray-500" /> : <ChevronRight className="w-4 h-4 text-gray-500" />}
      </div>

      {expanded && (
        <div className="px-4 py-3 bg-gray-950 border-t border-gray-800 text-xs space-y-2">
          <p className="text-gray-400">{test.description}</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-gray-600 mb-1">Expected Status</p>
              <p className="text-gray-300 font-mono">{test.expected_status}</p>
            </div>
            {r.actual_status !== null && r.actual_status !== undefined && (
              <div>
                <p className="text-gray-600 mb-1">Actual Status</p>
                <p className={`font-mono ${r.passed ? 'text-green-400' : 'text-red-400'}`}>{r.actual_status}</p>
              </div>
            )}
          </div>
          {test.request_body && (
            <div>
              <p className="text-gray-600 mb-1">Request Body</p>
              <pre className="bg-gray-900 rounded p-2 text-gray-300 overflow-x-auto">
                {JSON.stringify(test.request_body, null, 2)}
              </pre>
            </div>
          )}
          {r.root_cause && (
            <div className="bg-red-950/30 border border-red-700/40 rounded p-2">
              <p className="text-red-400 font-medium mb-1">Root Cause</p>
              <p className="text-red-300">{r.root_cause}</p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function APITestingPage() {
  const [specMode, setSpecMode] = useState('url')   // 'url' | 'paste'
  const [specUrl, setSpecUrl] = useState('')
  const [specContent, setSpecContent] = useState('')
  const [baseUrl, setBaseUrl] = useState('')

  const [parsedInfo, setParsedInfo] = useState(null)
  const [testCases, setTestCases] = useState([])
  const [selectedIds, setSelectedIds] = useState(new Set())
  const [resultMap, setResultMap] = useState({})
  const [filterType, setFilterType] = useState('all')

  const [loading, setLoading] = useState(false)
  const [executing, setExecuting] = useState(false)
  const [execProgress, setExecProgress] = useState(0)
  const [error, setError] = useState(null)
  const [execSummary, setExecSummary] = useState(null)

  const loadDemo = async () => {
    try {
      const { data } = await getDemoSpecUrl()
      setSpecUrl(data.spec_url)
      setBaseUrl(data.base_url)
      setSpecMode('url')
    } catch {
      setSpecUrl('http://localhost:8002/openapi.json')
      setBaseUrl('http://localhost:8002')
    }
  }

  React.useEffect(() => { loadDemo() }, [])

  const handleParseAndGenerate = async () => {
    setLoading(true)
    setError(null)
    setParsedInfo(null)
    setTestCases([])
    setResultMap({})
    setSelectedIds(new Set())
    setExecSummary(null)

    try {
      const sc = specMode === 'paste' ? specContent : null
      const su = specMode === 'url' ? specUrl : null

      const [parseResp, genResp] = await Promise.all([
        parseSpec(sc, su),
        generateTests(sc, su),
      ])
      setParsedInfo(parseResp.data)
      setTestCases(genResp.data.test_cases || [])
      setSelectedIds(new Set(genResp.data.test_cases.map(t => t.id)))
    } catch (e) {
      setError(e.response?.data?.detail || e.message)
    } finally {
      setLoading(false)
    }
  }

  const toggleSelect = (id) => {
    setSelectedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const selectAll = () => setSelectedIds(new Set(filteredTests.map(t => t.id)))
  const selectNone = () => setSelectedIds(new Set())

  const runTests = async (all = false) => {
    setExecuting(true)
    setExecProgress(0)
    setError(null)

    const sc = specMode === 'paste' ? specContent : null
    const su = specMode === 'url' ? specUrl : null

    try {
      let resp
      if (all) {
        resp = await executeAllTests(baseUrl, sc, su)
      } else {
        resp = await executeTests(Array.from(selectedIds), baseUrl, sc, su)
      }
      setExecProgress(100)
      const map = {}
      for (const r of resp.data.results) map[r.id] = r
      setResultMap(map)
      setExecSummary(resp.data)
    } catch (e) {
      setError(e.response?.data?.detail || e.message)
    } finally {
      setExecuting(false)
    }
  }

  const filteredTests = filterType === 'all' ? testCases : testCases.filter(t => t.type === filterType)

  const summaryData = execSummary ? [
    { name: 'Passed', value: execSummary.passed, fill: '#22c55e' },
    { name: 'Failed', value: execSummary.failed, fill: '#ef4444' },
  ] : []

  const typeCounts = {}
  for (const t of testCases) typeCounts[t.type] = (typeCounts[t.type] || 0) + 1

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-900/40 border border-emerald-700/40 flex items-center justify-center">
          <Code2 className="w-5 h-5 text-emerald-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">API Testing</h1>
          <p className="text-sm text-gray-500">Parse OpenAPI spec, auto-generate test cases, execute & analyze</p>
        </div>
      </div>

      {/* Config */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
        <div className="flex gap-2 mb-4">
          {['url', 'paste'].map(m => (
            <button key={m} onClick={() => setSpecMode(m)}
              className={`px-3 py-1.5 text-xs rounded-lg transition-colors ${specMode === m ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-white'}`}>
              {m === 'url' ? 'Spec URL' : 'Paste YAML/JSON'}
            </button>
          ))}
        </div>

        <div className="space-y-3">
          {specMode === 'url' ? (
            <div>
              <label className="block text-xs text-gray-500 mb-1">OpenAPI Spec URL</label>
              <input value={specUrl} onChange={e => setSpecUrl(e.target.value)}
                placeholder="http://api-server:8002/openapi.json"
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500" />
            </div>
          ) : (
            <div>
              <label className="block text-xs text-gray-500 mb-1">Paste OpenAPI Spec (YAML or JSON)</label>
              <textarea value={specContent} onChange={e => setSpecContent(e.target.value)}
                rows={8} placeholder={'openapi: 3.0.0\ninfo:\n  title: My API\n  version: "1.0"\npaths: ...'}
                className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-xs text-white font-mono placeholder-gray-600 focus:outline-none focus:border-emerald-500" />
            </div>
          )}

          <div>
            <label className="block text-xs text-gray-500 mb-1">API Base URL (for execution)</label>
            <input value={baseUrl} onChange={e => setBaseUrl(e.target.value)}
              placeholder="http://api-server:8002"
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-emerald-500" />
          </div>
        </div>

        <div className="flex items-center gap-3 mt-4">
          <button onClick={handleParseAndGenerate} disabled={loading}
            className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition-colors">
            <Upload className="w-4 h-4" />
            {loading ? 'Parsing...' : 'Parse & Generate Tests'}
          </button>
          <button onClick={loadDemo} className="text-sm text-gray-400 hover:text-white transition-colors">
            Use Demo API
          </button>
        </div>

        {error && (
          <div className="mt-4 bg-red-950/40 border border-red-700 rounded-lg p-3 text-sm text-red-300">
            <AlertTriangle className="inline w-4 h-4 mr-1" />{error}
          </div>
        )}
      </div>

      {/* Parsed Info */}
      {parsedInfo && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-base font-bold text-white">{parsedInfo.title} <span className="text-gray-500 text-sm font-normal">v{parsedInfo.version}</span></h2>
              {parsedInfo.description && <p className="text-sm text-gray-500 mt-1">{parsedInfo.description}</p>}
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-white">{parsedInfo.total_endpoints}</p>
              <p className="text-xs text-gray-500">endpoints</p>
            </div>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {parsedInfo.endpoints.map((ep, i) => (
              <div key={i} className="flex items-center gap-1.5 bg-gray-800 rounded-lg px-2.5 py-1.5">
                <MethodBadge method={ep.method} />
                <span className="text-xs text-gray-400 font-mono">{ep.path}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Test Generation Results */}
      {testCases.length > 0 && (
        <>
          {/* Summary + Controls */}
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-semibold text-gray-300">Generated Test Cases ({testCases.length})</h3>
                <div className="flex gap-2 mt-2">
                  {Object.entries(typeCounts).map(([type, count]) => (
                    <span key={type} className={TYPE_COLORS[type]?.badge || 'text-gray-500'}>
                      {count} {type}
                    </span>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={runTests.bind(null, true)} disabled={executing}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-medium rounded-lg">
                  <Play className="w-3.5 h-3.5" />
                  {executing ? 'Running...' : 'Run All'}
                </button>
                <button onClick={() => runTests(false)} disabled={executing || selectedIds.size === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-700 hover:bg-blue-600 disabled:opacity-50 text-white text-xs font-medium rounded-lg">
                  Run Selected ({selectedIds.size})
                </button>
              </div>
            </div>

            {executing && (
              <div className="mb-4">
                <div className="w-full bg-gray-800 rounded-full h-1.5">
                  <div className="bg-emerald-500 h-1.5 rounded-full animate-pulse" style={{ width: '60%' }} />
                </div>
                <p className="text-xs text-gray-500 mt-1">Executing tests...</p>
              </div>
            )}

            {execSummary && (
              <div className="flex items-center gap-6 mb-4 p-3 bg-gray-800 rounded-lg">
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  <span className="text-sm text-green-400 font-bold">{execSummary.passed} passed</span>
                </div>
                <div className="flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-red-400" />
                  <span className="text-sm text-red-400 font-bold">{execSummary.failed} failed</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-sm text-gray-400">Pass rate:</span>
                  <span className={`text-sm font-bold ${execSummary.pass_rate >= 70 ? 'text-green-400' : 'text-red-400'}`}>
                    {execSummary.pass_rate}%
                  </span>
                </div>
                <div className="flex-1" />
                <ResponsiveContainer width={160} height={50}>
                  <BarChart data={summaryData} margin={{ top: 0, bottom: 0 }}>
                    <Bar dataKey="value" radius={[4,4,0,0]}>
                      {summaryData.map((d, i) => <Cell key={i} fill={d.fill} />)}
                    </Bar>
                    <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 11 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}

            {/* Filter */}
            <div className="flex items-center gap-2">
              <Filter className="w-3.5 h-3.5 text-gray-500" />
              <span className="text-xs text-gray-500">Filter:</span>
              {['all', 'positive', 'negative', 'edge', 'security'].map(f => (
                <button key={f} onClick={() => setFilterType(f)}
                  className={`px-2.5 py-1 text-xs rounded-lg transition-colors ${filterType === f ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-white'}`}>
                  {f}
                </button>
              ))}
              <div className="flex-1" />
              <button onClick={selectAll} className="text-xs text-gray-500 hover:text-white">Select All</button>
              <button onClick={selectNone} className="text-xs text-gray-500 hover:text-white ml-2">None</button>
            </div>
          </div>

          {/* Test Cases List */}
          <div className="space-y-2">
            {filteredTests.map(test => (
              <TestCaseRow
                key={test.id}
                test={test}
                result={resultMap[test.id]}
                selected={selectedIds.has(test.id)}
                onToggle={() => toggleSelect(test.id)}
              />
            ))}
          </div>
        </>
      )}
    </div>
  )
}
