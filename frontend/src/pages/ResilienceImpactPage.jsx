import React, { useState, useRef, useEffect } from 'react'
import { Activity, Zap, RefreshCw, AlertTriangle, CheckCircle, Play, Shield, Server, Users, Layers } from 'lucide-react'

// ─── PHASE SEQUENCES ───────────────────────────────────────────────────────────

const FRAGILE_PHASES = [
  { id: 'healthy',           t: 0,  label: 'Fragile v1 — all systems healthy' },
  { id: 'chaos_injected',    t: 3,  label: '💥 Chaos fired: kill svc-users' },
  { id: 'degrading',         t: 5,  label: 'svc-users degrading — error rate climbing' },
  { id: 'cascading',         t: 7,  label: 'Cascade: svc-orders now affected' },
  { id: 'down',              t: 10, label: 'ERROR RATE 73% — cascade failure' },
  { id: 'suggestions_appear',t: 15, label: 'TestDash found 6 issues — apply fixes?' },
  { id: 'partial',           t: 30, label: 'System still degraded — manual fix needed' },
  { id: 'recovered',         t: 45, label: 'Manual restart applied — recovering' },
  { id: 'complete',          t: 50, label: 'Recovery complete — MTTR: 45s' },
]

const RESILIENT_PHASES = [
  { id: 'healthy',        t: 0,   label: 'Resilient v2 — circuit breakers armed' },
  { id: 'chaos_injected', t: 3,   label: '💥 Chaos fired: kill svc-users' },
  { id: 'cb_open',        t: 3.5, label: '⚡ Circuit breaker OPEN — serving from cache' },
  { id: 'restarting',     t: 4.5, label: '🔄 Restart policy triggered — svc-users restarting' },
  { id: 'cb_half',        t: 5.5, label: '⚡ Circuit breaker HALF-OPEN — health probing' },
  { id: 'recovered',      t: 6,   label: 'svc-users healthy — circuit breaker CLOSED' },
  { id: 'complete',       t: 8,   label: 'Recovery complete — MTTR: 3.2s' },
]

const SUGGESTIONS = [
  { icon: Shield,        title: 'Circuit Breaker',    desc: 'Wrap all downstream calls in a circuit breaker (Resilience4j/custom). Open on failure threshold, serve fallback.',      priority: 'high',   border: 'border-red-500',    bg: 'bg-red-950/30' },
  { icon: RefreshCw,     title: 'Restart Policy',     desc: 'Set restart: unless-stopped in docker-compose. Docker restarts the container automatically after a kill/crash.',        priority: 'high',   border: 'border-red-500',    bg: 'bg-red-950/30' },
  { icon: AlertTriangle, title: 'Request Timeouts',   desc: 'Configure 2s HTTP connect/read timeouts on all clients. Fail fast — don\'t let requests queue up indefinitely.',        priority: 'high',   border: 'border-orange-500', bg: 'bg-orange-950/30' },
  { icon: Activity,      title: 'Health Checks',      desc: 'Add /health endpoint + Docker HEALTHCHECK so the orchestrator detects failure and triggers recovery immediately.',       priority: 'medium', border: 'border-yellow-500', bg: 'bg-yellow-950/30' },
  { icon: Zap,           title: 'Retry with Jitter',  desc: 'Add exponential backoff retry: 1s → 2s → 4s with random jitter. Prevents thundering-herd on recovery.',               priority: 'medium', border: 'border-yellow-500', bg: 'bg-yellow-950/30' },
  { icon: Server,        title: 'Bulkhead Isolation', desc: 'Separate thread pool per downstream service. A svc-users outage cannot saturate threads serving svc-orders calls.',    priority: 'low',    border: 'border-blue-500',   bg: 'bg-blue-950/30' },
]

// ─── INITIAL STATE FACTORY ──────────────────────────────────────────────────────

function makeState() {
  return {
    phase:           'idle',
    nodeStates:      { lb: 'healthy', users: 'healthy', orders: 'healthy', inventory: 'healthy' },
    pipeStates:      ['green', 'green', 'green', 'green'],
    metrics:         { errorRate: 0, mttr: 0, reqPerSec: 120, usersImpacted: 0 },
    userIcons:       Array(10).fill('happy'),
    timeline:        [],
    suggestionsCount: 0,
    showSuggestions: false,
    isRunning:       false,
    isDone:          false,
  }
}

// ─── NODE VISUAL CONFIG ─────────────────────────────────────────────────────────

const NODE_CONFIG = {
  healthy:    { bg: 'bg-green-950/30',   border: 'border-green-700/60', text: 'text-green-400',  dot: 'bg-green-400' },
  chaos:      { bg: 'bg-orange-950/50',  border: 'border-orange-500',   text: 'text-orange-300', dot: 'bg-orange-400 animate-pulse' },
  degrading:  { bg: 'bg-red-950/40',     border: 'border-red-500',      text: 'text-red-400',    dot: 'bg-red-400 animate-pulse' },
  down:       { bg: 'bg-red-950/60',     border: 'border-red-600',      text: 'text-red-300',    dot: 'bg-red-500 animate-pulse' },
  cb_open:    { bg: 'bg-yellow-950/50',  border: 'border-yellow-500',   text: 'text-yellow-300', dot: 'bg-yellow-400 animate-pulse' },
  restarting: { bg: 'bg-blue-950/40',    border: 'border-blue-500',     text: 'text-blue-400',   dot: 'bg-blue-400' },
  cb_half:    { bg: 'bg-yellow-950/30',  border: 'border-yellow-400/70',text: 'text-yellow-300', dot: 'bg-yellow-300' },
  recovering: { bg: 'bg-green-950/30',   border: 'border-green-500',    text: 'text-green-400',  dot: 'bg-green-400' },
}

// ─── PIPE PARTICLE CONFIG ───────────────────────────────────────────────────────

const PIPE_CONFIG = {
  green:   { anim: 'rd-flow',  color: '#22c55e', glow: '0 0 6px #22c55e' },
  yellow:  { anim: 'rd-flow',  color: '#eab308', glow: '0 0 6px #eab308' },
  red:     { anim: 'rd-flow',  color: '#ef4444', glow: '0 0 6px #ef4444' },
  blocked: { anim: 'rd-stall', color: '#ef4444', glow: '0 0 6px #ef4444' },
  none:    null,
}

// ─── SUB-COMPONENTS ─────────────────────────────────────────────────────────────

function Pipe({ mode, compact }) {
  const cfg = PIPE_CONFIG[mode]
  return (
    <div
      key={mode}
      className={`relative ${compact ? 'flex-1' : 'flex-1'} bg-gray-700 overflow-hidden mx-1`}
      style={{ height: 2, minWidth: compact ? 12 : 20 }}
    >
      {cfg && Array.from({ length: 5 }, (_, i) => (
        <div
          key={i}
          style={{
            position: 'absolute',
            top: '50%',
            marginTop: -4,
            width: 8,
            height: 8,
            borderRadius: '50%',
            backgroundColor: cfg.color,
            boxShadow: cfg.glow,
            animationName: cfg.anim,
            animationDuration: '2s',
            animationDelay: `${(i / 5) * 2}s`,
            animationTimingFunction: 'linear',
            animationIterationCount: 'infinite',
          }}
        />
      ))}
    </div>
  )
}

function ServiceNode({ label, state, badge, compact }) {
  const s = NODE_CONFIG[state] || NODE_CONFIG.healthy
  const nodeW = compact ? 'min-w-[68px]' : 'min-w-[90px]'
  return (
    <div
      className={`relative flex flex-col items-center gap-1 px-2 py-2 rounded-xl border transition-all duration-500 flex-shrink-0 ${nodeW} ${s.bg} ${s.border}`}
    >
      {badge && (
        <div className={`absolute -top-5 left-1/2 -translate-x-1/2 text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap z-10 ${badge.cls}`}>
          {badge.label}
        </div>
      )}
      <div className="flex items-center gap-1.5">
        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${s.dot}`} />
        {state === 'restarting' && <RefreshCw className={`w-3 h-3 ${s.text} animate-spin flex-shrink-0`} />}
      </div>
      <Server className={`w-4 h-4 ${s.text}`} />
      <span className={`text-[10px] font-mono font-semibold text-center leading-tight ${s.text}`}>{label}</span>
    </div>
  )
}

function TopologyDiagram({ nodeStates, pipeStates, label, labelColor, compact }) {
  const usersBadge =
    nodeStates.users === 'chaos'      ? { label: '💥 CHAOS',    cls: 'bg-red-900 text-red-300 animate-pulse' }
  : nodeStates.users === 'cb_open'    ? { label: '⚡ CB OPEN',   cls: 'bg-yellow-800 text-yellow-200' }
  : nodeStates.users === 'restarting' ? { label: '🔄 RESTART',   cls: 'bg-blue-900 text-blue-300' }
  : nodeStates.users === 'cb_half'    ? { label: '⚡ CB½ OPEN',  cls: 'bg-yellow-900/80 text-yellow-200' }
  : label?.includes('Resilient') && nodeStates.users === 'healthy' && nodeStates.lb === 'healthy'
    ? { label: '✓ CB CLOSED', cls: 'bg-green-900/70 text-green-300' }
  : null

  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      {label && (
        <div className={`inline-flex text-xs px-2.5 py-0.5 rounded-full font-semibold mb-6 ${labelColor}`}>
          {label}
        </div>
      )}
      <div className="flex items-center w-full pt-4">
        {/* Users */}
        <div className="flex flex-col items-center gap-1 flex-shrink-0 min-w-[40px]">
          <Users className="w-5 h-5 text-gray-400" />
          <span className="text-[9px] text-gray-500">Users</span>
        </div>
        <Pipe mode={pipeStates[0]} compact={compact} />
        <ServiceNode label="LB"           state={nodeStates.lb}        compact={compact} />
        <Pipe mode={pipeStates[1]} compact={compact} />
        <ServiceNode label="svc-users"    state={nodeStates.users}     compact={compact} badge={usersBadge} />
        <Pipe mode={pipeStates[2]} compact={compact} />
        <ServiceNode label="svc-orders"   state={nodeStates.orders}    compact={compact} />
        <Pipe mode={pipeStates[3]} compact={compact} />
        <ServiceNode label="svc-inv"      state={nodeStates.inventory} compact={compact} />
      </div>

      {/* Cache / fallback indicator (shown in resilient mode) */}
      {(pipeStates[1] === 'yellow' || pipeStates[2] === 'yellow') && (
        <div className="mt-4 flex items-center gap-2 text-xs text-yellow-400">
          <Zap className="w-3 h-3" />
          Cache serving fallback responses — users unaffected
        </div>
      )}
    </div>
  )
}

function MetricsPanel({ errorRate, mttr, reqPerSec, usersImpacted }) {
  const errClr = errorRate > 50 ? 'text-red-400' : errorRate > 5 ? 'text-orange-400' : 'text-green-400'
  const impClr = usersImpacted > 50 ? 'text-red-400' : usersImpacted > 5 ? 'text-orange-400' : 'text-green-400'
  return (
    <div className="grid grid-cols-2 gap-3">
      {[
        { label: 'Error Rate',       value: `${errorRate.toFixed(1)}%`,    color: errClr },
        { label: 'MTTR',             value: mttr > 0 ? `${mttr.toFixed(1)}s` : '—', color: 'text-white' },
        { label: 'Req / sec',        value: Math.round(reqPerSec),          color: 'text-white' },
        { label: 'Users Impacted',   value: `${usersImpacted.toFixed(0)}%`, color: impClr },
      ].map(({ label, value, color }) => (
        <div key={label} className="metric-card">
          <p className="text-xs text-gray-500 mb-1">{label}</p>
          <p className={`text-2xl font-bold transition-colors duration-300 ${color}`}>{value}</p>
        </div>
      ))}
    </div>
  )
}

const USER_STYLES = {
  happy: { emoji: '😊', cls: 'border-green-700 bg-green-900/30' },
  sad:   { emoji: '😟', cls: 'border-yellow-600 bg-yellow-900/30' },
  error: { emoji: '❌', cls: 'border-red-700 bg-red-900/40 animate-pulse' },
}

function UserImpactPanel({ userIcons, label }) {
  const errorCount = userIcons.filter(x => x === 'error').length
  const sadCount   = userIcons.filter(x => x === 'sad').length
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-semibold text-gray-400 flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5" />
          {label || 'Simulated Users'}
        </h3>
        {(errorCount + sadCount) > 0 ? (
          <span className="text-xs text-red-400 font-semibold">{(errorCount + sadCount) * 10}% affected</span>
        ) : (
          <span className="text-xs text-green-400 font-semibold">All users healthy</span>
        )}
      </div>
      <div className="flex gap-2 flex-wrap">
        {userIcons.map((s, i) => {
          const cfg = USER_STYLES[s] || USER_STYLES.happy
          return (
            <div
              key={i}
              className={`w-9 h-9 rounded-full border-2 flex items-center justify-center text-base transition-all duration-500 ${cfg.cls}`}
            >
              {cfg.emoji}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function EventTimeline({ entries }) {
  const endRef = useRef(null)
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [entries.length])

  const evtColors = {
    start:    'bg-gray-700 text-gray-300',
    chaos:    'bg-orange-900 text-orange-300',
    error:    'bg-red-900 text-red-300',
    action:   'bg-yellow-900 text-yellow-300',
    restored: 'bg-green-900 text-green-300',
    observation: 'bg-blue-900/60 text-blue-300',
  }
  return (
    <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
      <h3 className="text-xs font-semibold text-gray-400 mb-3 flex items-center gap-2">
        <Activity className="w-3.5 h-3.5" />
        Event Log
      </h3>
      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
        {entries.map((e, i) => (
          <div key={i} className="flex items-start gap-3 text-xs">
            <span className="text-gray-600 font-mono w-10 flex-shrink-0">T+{e.t}s</span>
            <span className={`px-2 py-0.5 rounded flex-shrink-0 text-[10px] ${evtColors[e.event] || evtColors.start}`}>{e.event}</span>
            <span className="text-gray-400">{e.text}</span>
          </div>
        ))}
        <div ref={endRef} />
      </div>
    </div>
  )
}

function SuggestionsPanel({ count, visible }) {
  if (!visible || count === 0) return null
  const priorityBadge = { high: 'bg-red-900 text-red-300', medium: 'bg-yellow-900 text-yellow-300', low: 'bg-blue-900 text-blue-300' }
  return (
    <div className="bg-gray-900 rounded-xl border border-orange-700/50 p-5">
      <h3 className="text-sm font-semibold text-orange-300 mb-4 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4" />
        TestDash Resilience Suggestions — {count} of 6 identified
      </h3>
      <div className="space-y-2.5">
        {SUGGESTIONS.slice(0, count).map((s, i) => (
          <div
            key={i}
            className={`flex items-start gap-3 p-3 border rounded-lg ${s.border} ${s.bg}`}
            style={{ animation: 'rd-slidein 0.35s ease-out' }}
          >
            <s.icon className="w-4 h-4 text-orange-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-gray-200">{s.title}</p>
              <p className="text-xs text-gray-500 mt-0.5">{s.desc}</p>
            </div>
            <span className={`text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 font-medium ${priorityBadge[s.priority]}`}>
              {s.priority}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── STATE MACHINE HELPERS ──────────────────────────────────────────────────────

function SingleDemoView({ state, demoType }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
        <div className="lg:col-span-2">
          <TopologyDiagram
            nodeStates={state.nodeStates}
            pipeStates={state.pipeStates}
            label={demoType === 'fragile'
              ? 'Fragile v1 — No Circuit Breakers, No Restart Policy'
              : 'Resilient v2 — Circuit Breakers + Auto-Restart Active'}
            labelColor={demoType === 'fragile'
              ? 'bg-red-900/40 border border-red-600 text-red-300'
              : 'bg-green-900/40 border border-green-600 text-green-300'}
          />
        </div>
        <MetricsPanel
          errorRate={state.metrics.errorRate}
          mttr={state.metrics.mttr}
          reqPerSec={state.metrics.reqPerSec}
          usersImpacted={state.metrics.usersImpacted}
        />
      </div>
      <UserImpactPanel userIcons={state.userIcons} label={demoType === 'fragile' ? 'Simulated Users (Fragile v1)' : 'Simulated Users (Resilient v2)'} />
      <EventTimeline entries={state.timeline} />
      {demoType === 'fragile' && <SuggestionsPanel count={state.suggestionsCount} visible={state.showSuggestions} />}
    </div>
  )
}

function CompareView({ fragileState, resilientState }) {
  return (
    <div className="space-y-4">
      {/* Side-by-side topologies */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-3">
          <TopologyDiagram
            nodeStates={fragileState.nodeStates}
            pipeStates={fragileState.pipeStates}
            label="Fragile v1"
            labelColor="bg-red-900/40 border border-red-600 text-red-300"
            compact
          />
          <MetricsPanel
            errorRate={fragileState.metrics.errorRate}
            mttr={fragileState.metrics.mttr}
            reqPerSec={fragileState.metrics.reqPerSec}
            usersImpacted={fragileState.metrics.usersImpacted}
          />
        </div>
        <div className="space-y-3">
          <TopologyDiagram
            nodeStates={resilientState.nodeStates}
            pipeStates={resilientState.pipeStates}
            label="Resilient v2"
            labelColor="bg-green-900/40 border border-green-600 text-green-300"
            compact
          />
          <MetricsPanel
            errorRate={resilientState.metrics.errorRate}
            mttr={resilientState.metrics.mttr}
            reqPerSec={resilientState.metrics.reqPerSec}
            usersImpacted={resilientState.metrics.usersImpacted}
          />
        </div>
      </div>

      {/* User impact side by side */}
      <div className="grid grid-cols-2 gap-4">
        <UserImpactPanel userIcons={fragileState.userIcons}   label="Fragile v1 — Users" />
        <UserImpactPanel userIcons={resilientState.userIcons} label="Resilient v2 — Users" />
      </div>

      {/* Comparison summary (shown when both complete) */}
      {fragileState.isDone && resilientState.isDone && (
        <div className="bg-gray-900 rounded-xl border border-violet-700/40 p-5">
          <h3 className="text-sm font-semibold text-violet-300 mb-4 flex items-center gap-2">
            <Layers className="w-4 h-4" />
            Impact Comparison — Same Chaos, Different Architecture
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-gray-800">
                  <th className="text-left text-gray-500 pb-2 pr-4">Metric</th>
                  <th className="text-center text-red-400 pb-2 px-4">Fragile v1</th>
                  <th className="text-center text-green-400 pb-2 px-4">Resilient v2</th>
                  <th className="text-center text-violet-400 pb-2 pl-4">Improvement</th>
                </tr>
              </thead>
              <tbody>
                {[
                  { label: 'Error Rate',       fragile: '73%',   res: '0.5%',  delta: '-72.5%',   good: true },
                  { label: 'MTTR',             fragile: '45s',   res: '3.2s',  delta: '-41.8s',   good: true },
                  { label: 'Users Impacted',   fragile: '62%',   res: '<1%',   delta: '-61%',     good: true },
                  { label: 'Manual Actions',   fragile: 'Required', res: 'None', delta: 'Automated',good: true },
                  { label: 'Fixes Required',   fragile: '6 critical', res: '0', delta: 'All applied', good: true },
                ].map(({ label, fragile, res, delta, good }) => (
                  <tr key={label} className="border-b border-gray-800/50">
                    <td className="py-2.5 pr-4 text-gray-300 font-medium">{label}</td>
                    <td className="py-2.5 px-4 text-center text-red-300 font-mono">{fragile}</td>
                    <td className="py-2.5 px-4 text-center text-green-300 font-mono">{res}</td>
                    <td className={`py-2.5 pl-4 text-center font-semibold ${good ? 'text-green-400' : 'text-red-400'}`}>{delta}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Combined event timeline */}
      <div className="grid grid-cols-2 gap-4">
        <EventTimeline entries={fragileState.timeline} />
        <EventTimeline entries={resilientState.timeline} />
      </div>

      {/* Suggestions from fragile analysis */}
      <SuggestionsPanel count={fragileState.suggestionsCount} visible={fragileState.showSuggestions} />
    </div>
  )
}

// ─── MAIN PAGE ──────────────────────────────────────────────────────────────────

export default function ResilienceImpactPage() {
  const [activeDemo,     setActiveDemo]     = useState(null)
  const [fragileState,   setFragileState]   = useState(makeState())
  const [resilientState, setResilientState] = useState(makeState())
  const timersRef = useRef([])

  // ── helpers ──────────────────────────────────────────────────────────────────

  function clearAllTimers() {
    timersRef.current.forEach(id => { clearTimeout(id); clearInterval(id) })
    timersRef.current = []
  }

  const sched = (fn, ms) => {
    const id = setTimeout(fn, ms)
    timersRef.current.push(id)
    return id
  }

  const animMetric = (setter, key, from, to, durationMs) => {
    const STEPS = 40
    const delta = (to - from) / STEPS
    let step = 0
    const id = setInterval(() => {
      step++
      const v = Math.round((from + delta * Math.min(step, STEPS)) * 10) / 10
      setter(st => ({ ...st, metrics: { ...st.metrics, [key]: v } }))
      if (step >= STEPS) clearInterval(id)
    }, durationMs / STEPS)
    timersRef.current.push(id)
  }

  const log = (setter, t, event, text) =>
    setter(st => ({ ...st, timeline: [...st.timeline, { t, event, text }] }))

  // ── Fragile scheduler ────────────────────────────────────────────────────────

  function schedFragile() {
    const set = setFragileState

    set({ ...makeState(), isRunning: true, timeline: [{ t: 0, event: 'start', text: 'Fragile v1 booting — all systems nominal' }] })

    sched(() => {
      set(st => ({ ...st, timeline: [...st.timeline, { t: 3, event: 'chaos', text: '💥 Chaos experiment: kill svc-users' }], nodeStates: { ...st.nodeStates, users: 'chaos' } }))
    }, 3000)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'degrading' }, pipeStates: ['green','blocked','green','green'], timeline: [...st.timeline, { t: 5, event: 'error', text: 'svc-users degrading — error rate climbing' }] }))
      animMetric(set, 'errorRate',     0,  30, 1800)
      animMetric(set, 'usersImpacted', 0,  20, 1800)
      for (let i = 0; i < 3; i++) sched(() => set(st => ({ ...st, userIcons: st.userIcons.map((x, idx) => idx <= i ? 'sad' : x) })), i * 400)
    }, 5000)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'down', orders: 'chaos' }, pipeStates: ['green','red','blocked','green'], timeline: [...st.timeline, { t: 7, event: 'error', text: 'Cascade failure — svc-orders affected (no bulkhead)' }] }))
    }, 7000)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, orders: 'down' }, pipeStates: ['green','red','red','red'], timeline: [...st.timeline, { t: 10, event: 'error', text: 'ERROR RATE 73%: cascade failure — users cannot complete requests' }] }))
      animMetric(set, 'errorRate',     30, 73,  2500)
      animMetric(set, 'usersImpacted', 20, 62,  2500)
      animMetric(set, 'reqPerSec',    120, 34,  2500)
      for (let i = 3; i < 10; i++) sched(() => set(st => ({ ...st, userIcons: st.userIcons.map((x, idx) => idx <= i ? 'error' : x) })), (i - 3) * 280)
    }, 10000)

    sched(() => {
      set(st => ({ ...st, showSuggestions: true, suggestionsCount: 0, timeline: [...st.timeline, { t: 15, event: 'action', text: 'TestDash analysis complete — generating suggestions' }] }))
    }, 15000)
    for (let i = 1; i <= 6; i++) sched(() => set(st => ({ ...st, suggestionsCount: i })), 15000 + i * 1200)

    sched(() => {
      set(st => ({ ...st, timeline: [...st.timeline, { t: 30, event: 'observation', text: 'System still degraded — manual restart required' }] }))
    }, 30000)

    sched(() => {
      set(st => ({ ...st, nodeStates: { lb: 'recovering', users: 'recovering', orders: 'recovering', inventory: 'healthy' }, pipeStates: ['green','green','green','green'], timeline: [...st.timeline, { t: 45, event: 'restored', text: 'Manual restart applied — service recovering' }] }))
      animMetric(set, 'errorRate',     73, 2,   3000)
      animMetric(set, 'usersImpacted', 62, 2,   3000)
      animMetric(set, 'reqPerSec',     34, 112, 3000)
      for (let i = 9; i >= 0; i--) sched(() => set(st => ({ ...st, userIcons: st.userIcons.map((x, idx) => idx >= i ? 'happy' : x) })), (9 - i) * 200)
    }, 45000)

    sched(() => {
      set(st => ({ ...st, phase: 'complete', isRunning: false, isDone: true, metrics: { errorRate: 1.5, mttr: 45, reqPerSec: 112, usersImpacted: 0 }, nodeStates: { lb: 'healthy', users: 'healthy', orders: 'healthy', inventory: 'healthy' }, pipeStates: ['green','green','green','green'], userIcons: Array(10).fill('happy'), timeline: [...st.timeline, { t: 50, event: 'restored', text: '✅ Recovery complete — MTTR: 45s — apply TestDash fixes to improve!' }] }))
    }, 50000)
  }

  // ── Resilient scheduler ──────────────────────────────────────────────────────

  function schedResilient() {
    const set = setResilientState

    set({ ...makeState(), isRunning: true, timeline: [{ t: 0, event: 'start', text: 'Resilient v2 — circuit breakers armed, restart policy active' }] })

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'chaos' }, timeline: [...st.timeline, { t: 3, event: 'chaos', text: '💥 Chaos experiment: kill svc-users' }] }))
    }, 3000)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'cb_open' }, pipeStates: ['green','yellow','yellow','yellow'], timeline: [...st.timeline, { t: 3.5, event: 'action', text: '⚡ Circuit breaker OPEN — rerouting to cache fallback' }] }))
      animMetric(set, 'errorRate',     0, 0.5, 300)
      animMetric(set, 'usersImpacted', 0, 0.5, 300)
      sched(() => set(st => ({ ...st, userIcons: st.userIcons.map((x, i) => i === 0 ? 'sad' : x) })), 100)
    }, 3500)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'restarting' }, timeline: [...st.timeline, { t: 4.5, event: 'action', text: '🔄 restart: unless-stopped policy triggered — container restarting' }] }))
    }, 4500)

    sched(() => {
      set(st => ({ ...st, nodeStates: { ...st.nodeStates, users: 'cb_half' }, pipeStates: ['green','yellow','green','green'], timeline: [...st.timeline, { t: 5.5, event: 'action', text: '⚡ Circuit breaker HALF-OPEN — sending 10% traffic to probe health' }] }))
    }, 5500)

    sched(() => {
      set(st => ({ ...st, nodeStates: { lb: 'healthy', users: 'healthy', orders: 'healthy', inventory: 'healthy' }, pipeStates: ['green','green','green','green'], userIcons: Array(10).fill('happy'), timeline: [...st.timeline, { t: 6, event: 'restored', text: '✅ svc-users healthy — circuit breaker CLOSED. Users never noticed!' }] }))
      animMetric(set, 'usersImpacted', 0.5, 0, 200)
    }, 6000)

    sched(() => {
      set(st => ({ ...st, isRunning: false, isDone: true, metrics: { errorRate: 0.5, mttr: 3.2, reqPerSec: 119, usersImpacted: 0 }, timeline: [...st.timeline, { t: 8, event: 'restored', text: '✅ Recovery complete — MTTR: 3.2s — 14× faster than fragile!' }] }))
    }, 8000)
  }

  // ── handlers ─────────────────────────────────────────────────────────────────

  function handleRunFragile() {
    clearAllTimers()
    setResilientState(makeState())
    setActiveDemo('fragile')
    schedFragile()
  }

  function handleRunResilient() {
    clearAllTimers()
    setFragileState(makeState())
    setActiveDemo('resilient')
    schedResilient()
  }

  function handleRunCompare() {
    clearAllTimers()
    setActiveDemo('compare')
    schedFragile()
    schedResilient()
  }

  function handleReset() {
    clearAllTimers()
    setFragileState(makeState())
    setResilientState(makeState())
    setActiveDemo(null)
  }

  useEffect(() => () => clearAllTimers(), [])

  const isRunning = fragileState.isRunning || resilientState.isRunning

  return (
    <div className="p-6 space-y-6">
      {/* Global keyframes injected once */}
      <style>{`
        @keyframes rd-flow {
          0%   { left: -10px; opacity: 0; }
          8%   { opacity: 1; }
          92%  { opacity: 1; }
          100% { left: calc(100% + 10px); opacity: 0; }
        }
        @keyframes rd-stall {
          0%  { left: -10px; opacity: 0; }
          8%  { opacity: 1; }
          50% { left: 42%; opacity: 1; }
          65% { left: 42%; opacity: 0.3; }
          100%{ left: 44%; opacity: 0; }
        }
        @keyframes rd-slidein {
          from { opacity: 0; transform: translateX(24px); }
          to   { opacity: 1; transform: translateX(0);    }
        }
      `}</style>

      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-orange-900/40 border border-orange-700/40 flex items-center justify-center">
          <Activity className="w-5 h-5 text-orange-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Live Resilience Impact Demo</h1>
          <p className="text-sm text-gray-500">Watch how chaos affects real users — and how resilience patterns prevent it</p>
        </div>
      </div>

      {/* Story summary card */}
      <div className="bg-gray-900 rounded-xl border border-gray-800 p-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-red-900/60 border border-red-600 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-red-300 text-[10px]">1</div>
            <div>
              <p className="font-semibold text-gray-300 mb-0.5">Fragile System (Before)</p>
              <p className="text-gray-500">No circuit breakers, no restart policy. One service failure cascades to 73% error rate. Users see errors for 45 seconds.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-orange-900/60 border border-orange-600 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-orange-300 text-[10px]">2</div>
            <div>
              <p className="font-semibold text-gray-300 mb-0.5">TestDash Reveals Issues</p>
              <p className="text-gray-500">6 resilience problems detected. Suggestions: circuit breaker, restart policy, timeouts, health checks, retry, bulkhead.</p>
            </div>
          </div>
          <div className="flex items-start gap-3">
            <div className="w-6 h-6 rounded-full bg-green-900/60 border border-green-600 flex items-center justify-center flex-shrink-0 mt-0.5 font-bold text-green-300 text-[10px]">3</div>
            <div>
              <p className="font-semibold text-gray-300 mb-0.5">Resilient System (After)</p>
              <p className="text-gray-500">Same chaos injected. Circuit breaker opens, service restarts automatically, MTTR 3.2s. Users barely notice.</p>
            </div>
          </div>
        </div>
      </div>

      {/* Control strip */}
      <div className="flex flex-wrap gap-3 items-center">
        <button
          onClick={handleRunFragile}
          disabled={isRunning}
          className="flex items-center gap-2 px-4 py-2 bg-red-700 hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Play className="w-4 h-4" />
          Run Fragile Demo (50s)
        </button>
        <button
          onClick={handleRunResilient}
          disabled={isRunning}
          className="flex items-center gap-2 px-4 py-2 bg-green-700 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Play className="w-4 h-4" />
          Run Resilient Demo (8s)
        </button>
        <button
          onClick={handleRunCompare}
          disabled={isRunning}
          className="flex items-center gap-2 px-4 py-2 bg-violet-700 hover:bg-violet-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition-colors"
        >
          <Layers className="w-4 h-4" />
          Compare Both Side-by-Side
        </button>
        {isRunning && (
          <div className="flex items-center gap-2 text-xs text-gray-400 ml-2">
            <span className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            Demo running...
          </div>
        )}
        <button
          onClick={handleReset}
          className="flex items-center gap-2 px-3 py-2 bg-gray-800 hover:bg-gray-700 text-gray-400 text-sm rounded-lg transition-colors ml-auto"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Reset
        </button>
      </div>

      {/* Demo content */}
      {activeDemo === null && (
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-12 text-center">
          <Activity className="w-12 h-12 text-gray-700 mx-auto mb-4" />
          <p className="text-gray-500 text-sm">Click a button above to start the demo</p>
          <p className="text-gray-600 text-xs mt-2">
            "Compare Both" is the most dramatic — watch two systems react to the same chaos in parallel
          </p>
        </div>
      )}

      {activeDemo === 'fragile'   && <SingleDemoView state={fragileState}   demoType="fragile" />}
      {activeDemo === 'resilient' && <SingleDemoView state={resilientState} demoType="resilient" />}
      {activeDemo === 'compare'   && <CompareView fragileState={fragileState} resilientState={resilientState} />}
    </div>
  )
}
