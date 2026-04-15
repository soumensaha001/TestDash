import React, { useState, useEffect, useRef } from 'react'
import { Cloud, Zap, RefreshCw, AlertTriangle, CheckCircle, Activity, Server, Cpu, ArrowUp, ArrowDown } from 'lucide-react'
import { getServices, fireChaos, getChaosStatus, getChaosResults, restoreService } from '../utils/apiClient.js'

const EXPERIMENTS = [
  { id: 'kill',            label: 'Kill Container',     desc: 'Send SIGKILL — tests restart recovery',        color: 'text-red-400',    bg: 'bg-red-950/40 border-red-700/40' },
  { id: 'pause',           label: 'Pause Container',    desc: 'Freeze all processes — tests timeout handling', color: 'text-orange-400', bg: 'bg-orange-950/40 border-orange-700/40' },
  { id: 'cpu_stress',      label: 'CPU Stress',         desc: 'Max CPU load — tests performance degradation',  color: 'text-yellow-400', bg: 'bg-yellow-950/40 border-yellow-700/40' },
  { id: 'memory_stress',   label: 'Memory Stress',      desc: '150MB allocation — tests OOM handling',         color: 'text-purple-400', bg: 'bg-purple-950/40 border-purple-700/40' },
  { id: 'network_latency', label: 'Network Latency',    desc: '2000ms latency — tests timeout & retry',        color: 'text-blue-400',   bg: 'bg-blue-950/40 border-blue-700/40' },
  { id: 'packet_loss',     label: 'Packet Loss (50%)',  desc: '50% packet drop — tests circuit breakers',      color: 'text-cyan-400',   bg: 'bg-cyan-950/40 border-cyan-700/40' },
]

const PROFILES = [
  { id: 'default',   label: 'Real Chaos',       desc: 'Actual Docker operations',        color: 'border-gray-600 text-gray-300' },
  { id: 'fragile',   label: 'Fragile v1',        desc: 'Simulate unprotected system',     color: 'border-red-600 text-red-300' },
  { id: 'resilient', label: 'Resilient v2',      desc: 'Simulate hardened system',        color: 'border-green-600 text-green-300' },
  { id: 'compare',   label: 'Compare Both',      desc: 'Fragile vs Resilient side-by-side', color: 'border-violet-600 text-violet-300' },
]

function StatusBadge({ status }) {
  const s = status?.toLowerCase()
  if (s === 'running') return <span className="px-2 py-0.5 text-xs rounded-full bg-green-900 text-green-300">running</span>
  if (s === 'paused')  return <span className="px-2 py-0.5 text-xs rounded-full bg-yellow-900 text-yellow-300">paused</span>
  if (s === 'exited' || s === 'dead') return <span className="px-2 py-0.5 text-xs rounded-full bg-red-900 text-red-300">{status}</span>
  return <span className="px-2 py-0.5 text-xs rounded-full bg-gray-700 text-gray-300">{status}</span>
}

function ServiceCard({ svc, selected, onClick }) {
  return (
    <div
      onClick={onClick}
      className={`bg-gray-900 rounded-xl border p-4 cursor-pointer transition-all hover:border-blue-600 ${selected ? 'border-blue-500' : 'border-gray-800'}`}
    >
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-blue-400 flex-shrink-0" />
          <p className="text-sm font-medium text-white truncate">{svc.service || svc.name}</p>
        </div>
        <StatusBadge status={svc.status} />
      </div>
      <p className="text-xs text-gray-500 mb-3 truncate">{svc.name}</p>
      <div className="space-y-1.5">
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-0.5">
            <span><Cpu className="inline w-3 h-3 mr-1" />CPU</span>
            <span>{svc.cpu_percent?.toFixed(1) || 0}%</span>
          </div>
          <div className="h-1 bg-gray-700 rounded">
            <div className="h-1 rounded bg-blue-500" style={{ width: `${Math.min(svc.cpu_percent || 0, 100)}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-0.5">
            <span>MEM</span>
            <span>{svc.memory_mb || 0} MB</span>
          </div>
          <div className="h-1 bg-gray-700 rounded">
            <div className="h-1 rounded bg-violet-500" style={{ width: `${Math.min(svc.memory_percent || 0, 100)}%` }} />
          </div>
        </div>
      </div>
    </div>
  )
}

function TimelinePanel({ timeline, firing, label, labelColor }) {
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-5">
      <h3 className="text-sm font-semibold text-gray-300 mb-3 flex items-center gap-2">
        <Activity className="w-4 h-4 text-blue-400" />
        {label || 'Experiment Timeline'}
        {firing && <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse ml-1" />}
      </h3>
      {labelColor && <div className={`inline-flex text-xs px-2 py-0.5 rounded-full mb-3 ${labelColor}`}>{label}</div>}
      <div className="space-y-2 max-h-48 overflow-y-auto">
        {timeline.map((entry, i) => (
          <div key={i} className="flex items-start gap-3 text-xs">
            <span className="text-gray-600 font-mono w-12 flex-shrink-0">{entry.time}s</span>
            <span className={`px-2 py-0.5 rounded text-xs flex-shrink-0 ${
              entry.event === 'error' ? 'bg-red-900 text-red-300' :
              entry.event === 'restored' ? 'bg-green-900 text-green-300' :
              entry.event === 'action' ? 'bg-yellow-900 text-yellow-300' :
              'bg-gray-700 text-gray-300'
            }`}>{entry.event}</span>
            <span className="text-gray-400">{entry.detail}</span>
          </div>
        ))}
        {firing && <div className="flex items-center gap-2 text-xs text-gray-500"><span className="animate-pulse">...</span> experiment in progress</div>}
      </div>
    </div>
  )
}

function CloudComparisonPanel({ fragileResults, resilientResults }) {
  if (!fragileResults || !resilientResults) return null
  const fr = fragileResults
  const rr = resilientResults

  const DeltaCell = ({ vBad, vGood, unit = '', higherBetter = false }) => {
    const diff = vGood - vBad
    const improved = higherBetter ? diff > 0 : diff < 0
    const fmt = `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}${unit}`
    return improved
      ? <span className="flex items-center justify-center gap-1 text-green-400 text-xs font-semibold">{fmt}<ArrowUp className="w-3 h-3" /></span>
      : <span className="flex items-center justify-center gap-1 text-red-400 text-xs font-semibold">{fmt}<ArrowDown className="w-3 h-3" /></span>
  }

  return (
    <div className="bg-gray-900 rounded-xl border border-violet-700/40 p-5">
      <h3 className="text-sm font-semibold text-violet-300 mb-4 flex items-center gap-2">
        <Zap className="w-4 h-4" />
        Before vs After — Resilience Improvement Summary
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-800">
              <th className="text-left text-gray-500 pb-2 pr-4">Metric</th>
              <th className="text-center text-red-400 pb-2 px-4">Fragile v1</th>
              <th className="text-center text-green-400 pb-2 px-4">Resilient v2</th>
              <th className="text-center text-gray-400 pb-2 pl-4">Improvement</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-800/50">
              <td className="py-2.5 pr-4 text-gray-300 font-medium">Availability</td>
              <td className="py-2.5 px-4 text-center text-red-300">{fr.availability_pct}%</td>
              <td className="py-2.5 px-4 text-center text-green-300">{rr.availability_pct}%</td>
              <td className="py-2.5 pl-4 text-center">
                <DeltaCell vBad={fr.availability_pct} vGood={rr.availability_pct} unit="%" higherBetter={true} />
              </td>
            </tr>
            <tr className="border-b border-gray-800/50">
              <td className="py-2.5 pr-4 text-gray-300 font-medium">MTTR (recovery time)</td>
              <td className="py-2.5 px-4 text-center text-red-300">{fr.mttr_s}s</td>
              <td className="py-2.5 px-4 text-center text-green-300">{rr.mttr_s}s</td>
              <td className="py-2.5 pl-4 text-center">
                <DeltaCell vBad={fr.mttr_s} vGood={rr.mttr_s} unit="s" higherBetter={false} />
              </td>
            </tr>
            <tr className="border-b border-gray-800/50">
              <td className="py-2.5 pr-4 text-gray-300 font-medium">Recovery suggestions</td>
              <td className="py-2.5 px-4 text-center text-red-300">{fr.suggestions.length} actions needed</td>
              <td className="py-2.5 px-4 text-center text-green-300">{rr.suggestions.length} actions needed</td>
              <td className="py-2.5 pl-4 text-center">
                <DeltaCell vBad={fr.suggestions.length} vGood={rr.suggestions.length} unit="" higherBetter={false} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-5">
        <div>
          <h4 className="text-xs font-semibold text-red-400 mb-2">Fragile v1 — Suggested Fixes</h4>
          <ul className="space-y-1.5">
            {fr.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-400">
                <AlertTriangle className="w-3.5 h-3.5 text-red-400 flex-shrink-0 mt-0.5" />{s}
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="text-xs font-semibold text-green-400 mb-2">Resilient v2 — Status</h4>
          <ul className="space-y-1.5">
            {rr.suggestions.map((s, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-gray-400">
                <CheckCircle className="w-3.5 h-3.5 text-green-400 flex-shrink-0 mt-0.5" />{s}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

export default function CloudTestingPage() {
  const [services, setServices] = useState([])
  const [loadingSvcs, setLoadingSvcs] = useState(false)
  const [selectedSvc, setSelectedSvc] = useState(null)
  const [selectedExp, setSelectedExp] = useState(null)
  const [chaosProfile, setChaosProfile] = useState('default')
  const [duration, setDuration] = useState(30)
  const [firing, setFiring] = useState(false)
  const [jobId, setJobId] = useState(null)
  const [jobStatus, setJobStatus] = useState(null)
  const [jobResults, setJobResults] = useState(null)
  const [timeline, setTimeline] = useState([])
  // Compare mode
  const [compareFragileTimeline, setCompareFragileTimeline] = useState([])
  const [compareResilientTimeline, setCompareResilientTimeline] = useState([])
  const [compareFragileResults, setCompareFragileResults] = useState(null)
  const [compareResilientResults, setCompareResilientResults] = useState(null)
  const [error, setError] = useState(null)
  const pollRef = useRef(null)
  const pollFragileRef = useRef(null)
  const pollResilientRef = useRef(null)

  const fetchServices = async () => {
    setLoadingSvcs(true)
    try {
      const { data } = await getServices()
      setServices(data.services || [])
    } catch {
      setError('Could not reach backend. Is it running?')
    } finally {
      setLoadingSvcs(false)
    }
  }

  useEffect(() => {
    fetchServices()
    const interval = setInterval(fetchServices, 15000)
    return () => clearInterval(interval)
  }, [])

  const pollJob = (jid, onTimeline, onStatus, onResults) => {
    return setInterval(async () => {
      try {
        const statusResp = await getChaosStatus(jid)
        onTimeline(statusResp.data.timeline || [])
        onStatus(statusResp.data.status)
        if (statusResp.data.status === 'completed') {
          const resultsResp = await getChaosResults(jid)
          onResults(resultsResp.data.results)
          return true
        } else if (statusResp.data.status === 'failed') {
          setError(statusResp.data.error || 'Experiment failed')
          return true
        }
      } catch {
        return true
      }
      return false
    }, 1000)
  }

  const fireChaosExperiment = async () => {
    if (!selectedSvc || !selectedExp) return
    setFiring(true)
    setJobResults(null)
    setTimeline([])
    setCompareFragileTimeline([])
    setCompareResilientTimeline([])
    setCompareFragileResults(null)
    setCompareResilientResults(null)
    setError(null)

    if (chaosProfile === 'compare') {
      // Fire both profiles simultaneously
      try {
        const [respF, respR] = await Promise.all([
          fireChaos(selectedSvc.name, selectedExp, duration, 'fragile'),
          fireChaos(selectedSvc.name, selectedExp, duration, 'resilient'),
        ])
        const jidF = respF.data.job_id
        const jidR = respR.data.job_id
        let doneF = false
        let doneR = false

        const checkDone = () => {
          if (doneF && doneR) {
            setFiring(false)
            clearInterval(pollFragileRef.current)
            clearInterval(pollResilientRef.current)
          }
        }

        pollFragileRef.current = setInterval(async () => {
          try {
            const sr = await getChaosStatus(jidF)
            setCompareFragileTimeline(sr.data.timeline || [])
            if (sr.data.status === 'completed') {
              const rr = await getChaosResults(jidF)
              setCompareFragileResults(rr.data.results)
              doneF = true
              clearInterval(pollFragileRef.current)
              checkDone()
            } else if (sr.data.status === 'failed') {
              doneF = true
              clearInterval(pollFragileRef.current)
              checkDone()
            }
          } catch {
            doneF = true
            clearInterval(pollFragileRef.current)
            checkDone()
          }
        }, 800)

        pollResilientRef.current = setInterval(async () => {
          try {
            const sr = await getChaosStatus(jidR)
            setCompareResilientTimeline(sr.data.timeline || [])
            if (sr.data.status === 'completed') {
              const rr = await getChaosResults(jidR)
              setCompareResilientResults(rr.data.results)
              doneR = true
              clearInterval(pollResilientRef.current)
              checkDone()
            } else if (sr.data.status === 'failed') {
              doneR = true
              clearInterval(pollResilientRef.current)
              checkDone()
            }
          } catch {
            doneR = true
            clearInterval(pollResilientRef.current)
            checkDone()
          }
        }, 800)
      } catch (e) {
        setError(e.response?.data?.detail || e.message)
        setFiring(false)
      }
    } else {
      // Single profile run
      try {
        const { data } = await fireChaos(selectedSvc.name, selectedExp, duration, chaosProfile)
        setJobId(data.job_id)
        setJobStatus('running')

        pollRef.current = setInterval(async () => {
          try {
            const statusResp = await getChaosStatus(data.job_id)
            setTimeline(statusResp.data.timeline || [])
            setJobStatus(statusResp.data.status)
            if (statusResp.data.status === 'completed') {
              clearInterval(pollRef.current)
              const resultsResp = await getChaosResults(data.job_id)
              setJobResults(resultsResp.data.results)
              setFiring(false)
              fetchServices()
            } else if (statusResp.data.status === 'failed') {
              clearInterval(pollRef.current)
              setError(statusResp.data.error || 'Experiment failed')
              setFiring(false)
            }
          } catch {
            clearInterval(pollRef.current)
            setFiring(false)
          }
        }, 2000)
      } catch (e) {
        setError(e.response?.data?.detail || e.message)
        setFiring(false)
      }
    }
  }

  const handleRestore = async (svcName) => {
    await restoreService(svcName)
    setTimeout(fetchServices, 2000)
  }

  const isCompareMode = chaosProfile === 'compare'

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-900/40 border border-blue-700/40 flex items-center justify-center">
            <Cloud className="w-5 h-5 text-blue-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white">Cloud Chaos Testing</h1>
            <p className="text-sm text-gray-500">Discover services, inject failures, measure resilience</p>
          </div>
        </div>
        <button
          onClick={fetchServices}
          disabled={loadingSvcs}
          className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs rounded-lg transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loadingSvcs ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-950/40 border border-red-700 rounded-lg p-3 text-sm text-red-300">
          <AlertTriangle className="inline w-4 h-4 mr-1" />{error}
        </div>
      )}

      {/* Service Grid */}
      <div>
        <h2 className="text-sm font-semibold text-gray-400 mb-3">
          Discovered Services ({services.length}) — click a service to target it
        </h2>
        {services.length === 0 ? (
          <div className="bg-gray-900 rounded-xl border border-gray-800 p-8 text-center text-gray-500 text-sm">
            {loadingSvcs ? 'Discovering containers...' : 'No services found. Is Docker socket mounted?'}
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {services.map(svc => (
              <ServiceCard
                key={svc.id}
                svc={svc}
                selected={selectedSvc?.id === svc.id}
                onClick={() => setSelectedSvc(svc)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Chaos Control Panel */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 space-y-5">
        <h2 className="text-sm font-semibold text-gray-300 flex items-center gap-2">
          <Zap className="w-4 h-4 text-yellow-400" />
          Chaos Control Panel
        </h2>

        {/* Target */}
        <div className="p-3 bg-gray-800 rounded-lg flex items-center gap-3">
          <Server className="w-4 h-4 text-gray-500" />
          <span className="text-sm text-gray-400">Target:</span>
          <span className="text-sm font-medium text-white">
            {selectedSvc ? selectedSvc.name : 'None selected — click a service above'}
          </span>
        </div>

        {/* Resilience Profile Selector */}
        <div>
          <label className="block text-xs text-gray-500 mb-2">Resilience Profile</label>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {PROFILES.map(p => (
              <button
                key={p.id}
                onClick={() => setChaosProfile(p.id)}
                className={`text-left p-3 border rounded-lg transition-all ${
                  chaosProfile === p.id
                    ? p.color + ' bg-gray-800'
                    : 'border-gray-700 text-gray-500 hover:border-gray-500'
                }`}
              >
                <p className="text-xs font-semibold">{p.label}</p>
                <p className="text-xs text-gray-500 mt-0.5">{p.desc}</p>
              </button>
            ))}
          </div>
        </div>

        {isCompareMode && (
          <div className="p-3 bg-violet-950/30 border border-violet-700/40 rounded-lg text-xs text-violet-300">
            Compare mode fires the experiment simultaneously on both a Fragile v1 and Resilient v2 simulated profile, then shows a side-by-side resilience comparison.
          </div>
        )}

        {/* Experiment selector */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
          {EXPERIMENTS.map(exp => (
            <button
              key={exp.id}
              onClick={() => setSelectedExp(exp.id)}
              className={`text-left p-3 border rounded-lg transition-all ${
                selectedExp === exp.id ? exp.bg + ' ' + exp.color.replace('text-', 'border-') : 'border-gray-700 hover:border-gray-500'
              }`}
            >
              <p className={`text-xs font-semibold ${selectedExp === exp.id ? exp.color : 'text-gray-300'}`}>{exp.label}</p>
              <p className="text-xs text-gray-500 mt-0.5">{exp.desc}</p>
            </button>
          ))}
        </div>

        {/* Duration + Fire button */}
        <div className="flex items-center gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1">Duration (seconds)</label>
            <input
              type="number"
              value={duration}
              onChange={e => setDuration(Number(e.target.value))}
              min={5} max={120}
              className="w-24 bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
            />
          </div>
          <button
            onClick={fireChaosExperiment}
            disabled={!selectedSvc || !selectedExp || firing}
            className="flex items-center gap-2 px-6 py-2 bg-red-700 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors mt-4"
          >
            <Zap className="w-4 h-4" />
            {firing ? 'Experiment Running...' : isCompareMode ? 'Fire Comparison!' : 'Fire Chaos!'}
          </button>
          {selectedSvc && chaosProfile === 'default' && (
            <button
              onClick={() => handleRestore(selectedSvc.name)}
              className="flex items-center gap-2 px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-300 text-sm rounded-lg transition-colors mt-4"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Restore
            </button>
          )}
        </div>
      </div>

      {/* Compare mode timelines */}
      {isCompareMode && (compareFragileTimeline.length > 0 || compareResilientTimeline.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <TimelinePanel
            timeline={compareFragileTimeline}
            firing={firing && compareFragileResults == null}
            label="Fragile v1 Timeline"
          />
          <TimelinePanel
            timeline={compareResilientTimeline}
            firing={firing && compareResilientResults == null}
            label="Resilient v2 Timeline"
          />
        </div>
      )}

      {/* Compare mode results */}
      {compareFragileResults && compareResilientResults && (
        <CloudComparisonPanel
          fragileResults={compareFragileResults}
          resilientResults={compareResilientResults}
        />
      )}

      {/* Single mode timeline */}
      {!isCompareMode && (timeline.length > 0 || (firing && chaosProfile !== 'compare')) && (
        <TimelinePanel timeline={timeline} firing={firing} label="Live Experiment Timeline" />
      )}

      {/* Single mode results */}
      {!isCompareMode && jobResults && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-5 space-y-5">
          <h3 className="text-sm font-semibold text-gray-300">Experiment Results</h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="metric-card">
              <p className="text-xs text-gray-500">Availability</p>
              <p className={`text-2xl font-bold ${jobResults.availability_pct >= 99 ? 'text-green-400' : jobResults.availability_pct >= 95 ? 'text-yellow-400' : 'text-red-400'}`}>
                {jobResults.availability_pct}%
              </p>
            </div>
            <div className="metric-card">
              <p className="text-xs text-gray-500">Estimated MTTR</p>
              <p className="text-2xl font-bold text-white">{jobResults.mttr_s}s</p>
            </div>
            <div className="metric-card">
              <p className="text-xs text-gray-500">Duration</p>
              <p className="text-2xl font-bold text-white">{jobResults.duration_s}s</p>
            </div>
          </div>
          {jobResults.suggestions?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-gray-400 mb-2">Resilience Improvement Suggestions</h4>
              <ul className="space-y-1.5">
                {jobResults.suggestions.map((s, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-gray-400">
                    <CheckCircle className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 mt-0.5" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
