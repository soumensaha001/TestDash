import React, { useState, useEffect, useCallback } from 'react'
import { Layers, Brain, BookOpen, Network, RefreshCw, Plus, Trash2, ChevronRight, Zap, Users, ShoppingCart, Package, Activity, ExternalLink, FileText } from 'lucide-react'
import { RadialBarChart, RadialBar, ResponsiveContainer, Tooltip, BarChart, Bar, XAxis, YAxis, Cell } from 'recharts'

// ─── service base URLs (browser-accessible) ─────────────────────────────────────────
const MODEL_URL  = 'http://localhost:8001'
const API_URL    = 'http://localhost:8002'
const USERS_URL  = 'http://localhost:8010'
const ORDERS_URL = 'http://localhost:8011'
const INV_URL    = 'http://localhost:8012'

// ─── tiny fetch helper ─────────────────────────────────────────────────────────────
async function jfetch(url, opts = {}) {
  const r = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...opts })
  if (!r.ok) throw new Error(`${r.status} ${r.statusText}`)
  return r.json()
}

// ─── Genre colour mapping ───────────────────────────────────────────────────────
const GENRE_COLORS = {
  dystopia: 'bg-red-900 text-red-300',
  satire: 'bg-yellow-900 text-yellow-300',
  fantasy: 'bg-purple-900 text-purple-300',
  fiction: 'bg-blue-900 text-blue-300',
  default: 'bg-gray-700 text-gray-300',
}

function GenreBadge({ genre }) {
  const cls = GENRE_COLORS[genre] || GENRE_COLORS.default
  return <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${cls}`}>{genre}</span>
}

// ══════════════════════════════════════════════════════════════════════════
// TAB 1 — AI Model live predictor
// ══════════════════════════════════════════════════════════════════════════
function AIModelTab() {
  const [info, setInfo] = useState(null)
  const [form, setForm] = useState({ pclass: 2, sex: 0, age: 30, sibsp: 0, parch: 0, fare: 35, embarked: 0 })
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    jfetch(`${MODEL_URL}/model-info`).then(setInfo).catch(() => {})
  }, [])

  const predict = async () => {
    setLoading(true); setError(null)
    try {
      const features = [[form.pclass, form.sex, form.age, form.sibsp, form.parch, form.fare, form.embarked]]
      const data = await jfetch(`${MODEL_URL}/predict`, { method: 'POST', body: JSON.stringify({ features }) })
      const survived = data.predictions[0] === 1
      const prob = Math.round(data.probabilities[0][1] * 100)
      const entry = { ...form, survived, prob, ts: new Date().toLocaleTimeString() }
      setResult(entry)
      setHistory(h => [entry, ...h.slice(0, 7)])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  const Field = ({ label, min, max, step = 1, field, display }) => (
    <div>
      <div className="flex justify-between text-xs text-gray-400 mb-1">
        <span>{label}</span>
        <span className="text-white font-mono">{display || form[field]}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={form[field]}
        onChange={e => setForm(f => ({ ...f, [field]: parseFloat(e.target.value) }))}
        className="w-full h-1.5 rounded-full accent-violet-500 bg-gray-700 appearance-none cursor-pointer" />
    </div>
  )

  const survivalProb = result ? result.prob : 50
  const radialData = [{ name: 'Survival', value: survivalProb, fill: result?.survived ? '#22c55e' : '#ef4444' }]

  return (
    <div className="space-y-6">
      {/* Model Info */}
      {info && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'Algorithm', value: info.algorithm },
            { label: 'Estimators', value: info.n_estimators },
            { label: 'Max Depth', value: info.max_depth },
            { label: 'Features', value: info.n_features },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-lg font-bold text-white mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-4">Passenger Details</h3>
          <div className="space-y-4">
            {/* Pclass */}
            <div>
              <p className="text-xs text-gray-500 mb-1.5">Passenger Class</p>
              <div className="flex gap-2">
                {[['1st Class', 1], ['2nd Class', 2], ['3rd Class', 3]].map(([l, v]) => (
                  <button key={v} onClick={() => setForm(f => ({ ...f, pclass: v }))}
                    className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors ${form.pclass === v ? 'bg-violet-900 border-violet-600 text-violet-200' : 'border-gray-700 text-gray-500 hover:text-white'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {/* Sex */}
            <div>
              <p className="text-xs text-gray-500 mb-1.5">Sex</p>
              <div className="flex gap-2">
                {[['Male', 0], ['Female', 1]].map(([l, v]) => (
                  <button key={v} onClick={() => setForm(f => ({ ...f, sex: v }))}
                    className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors ${form.sex === v ? 'bg-violet-900 border-violet-600 text-violet-200' : 'border-gray-700 text-gray-500 hover:text-white'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            {/* Embarked */}
            <div>
              <p className="text-xs text-gray-500 mb-1.5">Port of Embarkation</p>
              <div className="flex gap-2">
                {[['Southampton', 0], ['Cherbourg', 1], ['Queenstown', 2]].map(([l, v]) => (
                  <button key={v} onClick={() => setForm(f => ({ ...f, embarked: v }))}
                    className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors ${form.embarked === v ? 'bg-violet-900 border-violet-600 text-violet-200' : 'border-gray-700 text-gray-500 hover:text-white'}`}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <Field label="Age" min={1} max={80} field="age" />
            <Field label="Siblings/Spouses aboard" min={0} max={5} field="sibsp" />
            <Field label="Parents/Children aboard" min={0} max={5} field="parch" />
            <Field label="Fare (£)" min={5} max={512} step={5} field="fare" display={`£${form.fare}`} />
          </div>

          <button onClick={predict} disabled={loading}
            className="mt-5 w-full py-2.5 bg-violet-700 hover:bg-violet-600 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2">
            <Zap className="w-4 h-4" />
            {loading ? 'Predicting...' : 'Predict Survival'}
          </button>
          {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
        </div>

        {/* Result */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex flex-col items-center justify-center">
          {!result ? (
            <div className="text-center text-gray-600">
              <Brain className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm">Fill in the passenger details and click Predict</p>
            </div>
          ) : (
            <div className="text-center w-full">
              <div className={`text-3xl font-black mb-1 ${result.survived ? 'text-green-400' : 'text-red-400'}`}>
                {result.survived ? '✓ SURVIVED' : '✗ NOT SURVIVED'}
              </div>
              <p className="text-gray-500 text-sm mb-4">
                {result.sex === 0 ? 'Male' : 'Female'}, Age {result.age}, Class {result.pclass}
              </p>
              <ResponsiveContainer width="100%" height={180}>
                <RadialBarChart cx="50%" cy="50%" innerRadius="55%" outerRadius="85%" startAngle={180} endAngle={0} data={radialData}>
                  <RadialBar dataKey="value" cornerRadius={8} background={{ fill: '#1f2937' }} />
                  <Tooltip contentStyle={{ background: '#111', border: 'none', borderRadius: 8, fontSize: 11 }} />
                </RadialBarChart>
              </ResponsiveContainer>
              <p className="text-4xl font-black" style={{ color: result.survived ? '#22c55e' : '#ef4444' }}>
                {result.prob}%
              </p>
              <p className="text-xs text-gray-500 mt-1">survival probability</p>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-3">Recent Predictions</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b border-gray-800">
                  {['Time', 'Class', 'Sex', 'Age', 'Fare', 'Prob', 'Result'].map(h => (
                    <th key={h} className="text-left pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} className="border-b border-gray-800/50">
                    <td className="py-2 pr-4 text-gray-500 font-mono">{h.ts}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.pclass}st</td>
                    <td className="py-2 pr-4 text-gray-300">{h.sex === 0 ? 'M' : 'F'}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.age}</td>
                    <td className="py-2 pr-4 text-gray-300">£{h.fare}</td>
                    <td className="py-2 pr-4 font-bold" style={{ color: h.survived ? '#22c55e' : '#ef4444' }}>{h.prob}%</td>
                    <td className={`py-2 font-bold ${h.survived ? 'text-green-400' : 'text-red-400'}`}>
                      {h.survived ? 'Survived' : 'Perished'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// TAB 2 — Bookstore API live browser
// ══════════════════════════════════════════════════════════════════════════
function BookstoreTab() {
  const [subtab, setSubtab] = useState('books')
  const [books, setBooks] = useState([])
  const [authors, setAuthors] = useState([])
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [showAddBook, setShowAddBook] = useState(false)
  const [newBook, setNewBook] = useState({ title: '', genre: 'fiction', price: 9.99, stock: 10, isbn: '' })
  const [searchQ, setSearchQ] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [bd, ad, od] = await Promise.all([
        jfetch(`${API_URL}/books`),
        jfetch(`${API_URL}/authors`),
        jfetch(`${API_URL}/orders`),
      ])
      setBooks(bd.books || [])
      setAuthors(ad.authors || [])
      setOrders(od.orders || [])
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  const deleteBook = async (id) => {
    await fetch(`${API_URL}/books/${id}`, { method: 'DELETE' })
    load()
  }

  const addBook = async () => {
    if (!authors.length) return
    const payload = { ...newBook, price: parseFloat(newBook.price), stock: parseInt(newBook.stock), author_id: authors[0].id }
    await jfetch(`${API_URL}/books`, { method: 'POST', body: JSON.stringify(payload) })
    setShowAddBook(false)
    setNewBook({ title: '', genre: 'fiction', price: 9.99, stock: 10, isbn: '' })
    load()
  }

  const authorMap = Object.fromEntries(authors.map(a => [a.id, a.name]))
  const filtered = books.filter(b => !searchQ || b.title.toLowerCase().includes(searchQ.toLowerCase()))

  return (
    <div className="space-y-4">
      {/* Sub-tab bar */}
      <div className="flex items-center justify-between">
        <div className="flex gap-1 bg-gray-900 p-1 rounded-lg border border-gray-800">
          {[['books', BookOpen, `Books (${books.length})`], ['authors', Users, `Authors (${authors.length})`], ['orders', ShoppingCart, `Orders (${orders.length})`]].map(([key, Icon, label]) => (
            <button key={key} onClick={() => setSubtab(key)}
              className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-md transition-colors ${subtab === key ? 'bg-gray-700 text-white' : 'text-gray-500 hover:text-white'}`}>
              <Icon className="w-3.5 h-3.5" />{label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <button onClick={load} className="p-2 text-gray-500 hover:text-white rounded-lg hover:bg-gray-800 transition-colors" title="Refresh">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {subtab === 'books' && (
            <button onClick={() => setShowAddBook(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-medium rounded-lg transition-colors">
              <Plus className="w-3.5 h-3.5" /> Add Book
            </button>
          )}
        </div>
      </div>

      {/* Add Book Modal */}
      {showAddBook && (
        <div className="bg-gray-900 border border-emerald-700/40 rounded-xl p-5">
          <h4 className="text-sm font-semibold text-gray-300 mb-4">Add New Book</h4>
          <div className="grid grid-cols-3 gap-3">
            {[['Title', 'title', 'text'], ['Genre', 'genre', 'text'], ['Price', 'price', 'number'], ['Stock', 'stock', 'number'], ['ISBN', 'isbn', 'text']].map(([label, key, type]) => (
              <div key={key}>
                <label className="text-xs text-gray-500 block mb-1">{label}</label>
                <input type={type} value={newBook[key]} onChange={e => setNewBook(b => ({ ...b, [key]: e.target.value }))}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500" />
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-600 mt-2">Author will be set to first available: {authors[0]?.name}</p>
          <div className="flex gap-2 mt-4">
            <button onClick={addBook} className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs rounded-lg">Save</button>
            <button onClick={() => setShowAddBook(false)} className="px-4 py-1.5 bg-gray-800 text-gray-400 text-xs rounded-lg hover:text-white">Cancel</button>
          </div>
        </div>
      )}

      {/* Books Grid */}
      {subtab === 'books' && (
        <>
          <input value={searchQ} onChange={e => setSearchQ(e.target.value)} placeholder="Search books by title..."
            className="w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-blue-500" />
          <div className="grid grid-cols-3 gap-4">
            {filtered.map(b => (
              <div key={b.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col gap-2 hover:border-gray-600 transition-colors group">
                <div className="flex items-start justify-between">
                  <div className="w-10 h-12 bg-gradient-to-br from-blue-900 to-purple-900 rounded flex items-center justify-center text-lg">
                    {b.title.charAt(0)}
                  </div>
                  <button onClick={() => deleteBook(b.id)} className="opacity-0 group-hover:opacity-100 p-1 rounded text-gray-600 hover:text-red-400 transition-all">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{b.title}</p>
                  <p className="text-xs text-gray-500">{authorMap[b.author_id] || 'Unknown'}</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <GenreBadge genre={b.genre} />
                </div>
                <div className="flex items-center justify-between mt-auto">
                  <span className="text-sm font-bold text-emerald-400">£{b.price}</span>
                  <span className="text-xs text-gray-500">{b.stock} in stock</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Authors List */}
      {subtab === 'authors' && (
        <div className="space-y-3">
          {authors.map(a => {
            const authorBooks = books.filter(b => b.author_id === a.id)
            return (
              <div key={a.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-center gap-4">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-900 to-blue-900 flex items-center justify-center text-base font-bold text-white">
                  {a.name.charAt(0)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-semibold text-white">{a.name}</p>
                  <p className="text-xs text-gray-500">{a.bio} · Born {a.birth_year}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-white">{authorBooks.length}</p>
                  <p className="text-xs text-gray-500">books</p>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Orders Table */}
      {subtab === 'orders' && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-gray-800 bg-gray-950">
                {['Order ID', 'Customer', 'Items', 'Total', 'Status', 'Date'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-gray-500 font-medium">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map(o => (
                <tr key={o.id} className="border-b border-gray-800/50 hover:bg-gray-800/30 transition-colors">
                  <td className="px-4 py-3 font-mono text-gray-400">{o.id.slice(0, 8)}…</td>
                  <td className="px-4 py-3 text-gray-300">{o.customer_email}</td>
                  <td className="px-4 py-3 text-gray-300">{o.items?.length || 0} items</td>
                  <td className="px-4 py-3 font-bold text-emerald-400">£{o.total}</td>
                  <td className="px-4 py-3">
                    <span className="bg-green-900 text-green-300 px-2 py-0.5 rounded-full text-xs">{o.status}</span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">{o.created_at?.slice(0, 10)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// TAB 4 — OnBase Document Model live predictor
// ══════════════════════════════════════════════════════════════════════════
function DocumentModelTab() {
  const [info, setInfo]       = useState(null)
  const [result, setResult]   = useState(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [error, setError]     = useState(null)
  const [form, setForm]       = useState({
    word_count:      350,
    page_count:      2,
    has_signature:   0,
    has_handwriting: 0,
    table_count:     1,
    image_count:     0,
    form_fields:     10,
    ocr_confidence:  88,
    numeric_ratio:   0.25,
    department:      1,   // 0=HR, 1=Finance
  })

  useEffect(() => {
    jfetch(`${MODEL_URL}/models/document/model-info`).then(setInfo).catch(() => {})
  }, [])

  const predict = async () => {
    setLoading(true); setError(null)
    try {
      const features = [[
        form.word_count, form.page_count, form.has_signature,
        form.has_handwriting, form.table_count, form.image_count,
        form.form_fields, form.ocr_confidence, form.numeric_ratio,
        form.department,
      ]]
      const data = await jfetch(`${MODEL_URL}/models/document/predict`, {
        method: 'POST', body: JSON.stringify({ features }),
      })
      const autoProcess = data.predictions[0] === 1
      const prob        = Math.round(data.probabilities[0][1] * 100)
      const entry       = { ...form, autoProcess, prob, ts: new Date().toLocaleTimeString() }
      setResult(entry)
      setHistory(h => [entry, ...h.slice(0, 7)])
    } catch (e) { setError(e.message) }
    finally { setLoading(false) }
  }

  const Toggle = ({ label, field }) => (
    <div className="flex items-center justify-between">
      <span className="text-xs text-gray-400">{label}</span>
      <button onClick={() => setForm(f => ({ ...f, [field]: f[field] === 1 ? 0 : 1 }))}
        className={`relative inline-flex h-5 w-9 rounded-full transition-colors ${form[field] === 1 ? 'bg-violet-600' : 'bg-gray-700'}`}>
        <span className={`inline-block h-4 w-4 mt-0.5 rounded-full bg-white shadow transition-transform ${form[field] === 1 ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )

  const Slider = ({ label, field, min, max, step = 1, fmt }) => (
    <div>
      <div className="flex justify-between text-xs text-gray-400 mb-1">
        <span>{label}</span>
        <span className="font-mono text-white">{fmt ? fmt(form[field]) : form[field]}</span>
      </div>
      <input type="range" min={min} max={max} step={step} value={form[field]}
        onChange={e => setForm(f => ({ ...f, [field]: parseFloat(e.target.value) }))}
        className="w-full h-1.5 rounded-full accent-violet-500 bg-gray-700 appearance-none cursor-pointer" />
    </div>
  )

  const radialData = [{ name: 'Auto-Process', value: result ? result.prob : 50,
    fill: result?.autoProcess ? '#22c55e' : '#f59e0b' }]

  return (
    <div className="space-y-6">
      {/* Model Info */}
      {info && (
        <div className="grid grid-cols-4 gap-3">
          {[
            { label: 'Algorithm',  value: 'GradientBoosting' },
            { label: 'Estimators', value: info.n_estimators },
            { label: 'Max Depth',  value: info.max_depth },
            { label: 'Features',   value: info.n_features },
          ].map(({ label, value }) => (
            <div key={label} className="bg-gray-900 border border-gray-800 rounded-xl p-4">
              <p className="text-xs text-gray-500">{label}</p>
              <p className="text-lg font-bold text-white mt-1">{value}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid grid-cols-2 gap-6">
        {/* Input Form */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-300">Document Properties</h3>

          {/* Department toggle */}
          <div>
            <p className="text-xs text-gray-500 mb-1.5">Source Department</p>
            <div className="flex gap-2">
              {[['HR', 0], ['Finance', 1]].map(([l, v]) => (
                <button key={v} onClick={() => setForm(f => ({ ...f, department: v }))}
                  className={`flex-1 py-1.5 text-xs rounded-lg border transition-colors ${form.department === v ? 'bg-violet-900 border-violet-600 text-violet-200' : 'border-gray-700 text-gray-500 hover:text-white'}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>

          <Slider label="OCR Confidence" field="ocr_confidence" min={0} max={100} fmt={v => `${v.toFixed(0)}%`} />
          <Slider label="Page Count"     field="page_count"     min={1} max={20} />
          <Slider label="Word Count"     field="word_count"     min={50} max={5000} step={50} />
          <Slider label="Form Fields"    field="form_fields"    min={0}  max={50} />
          <Slider label="Table Count"    field="table_count"    min={0}  max={5} />
          <Slider label="Image Count"    field="image_count"    min={0}  max={10} />
          <Slider label="Numeric Ratio"  field="numeric_ratio"  min={0}  max={1} step={0.05} fmt={v => `${Math.round(v * 100)}%`} />

          <div className="space-y-3 pt-1">
            <Toggle label="Has Signature"    field="has_signature" />
            <Toggle label="Has Handwriting"  field="has_handwriting" />
          </div>

          <button onClick={predict} disabled={loading}
            className="w-full py-2.5 bg-violet-700 hover:bg-violet-600 disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2">
            <Zap className="w-4 h-4" />
            {loading ? 'Predicting...' : 'Predict Processing Route'}
          </button>
          {error && <p className="text-xs text-red-400">{error}</p>}
        </div>

        {/* Result */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 flex flex-col items-center justify-center">
          {!result ? (
            <div className="text-center text-gray-600">
              <FileText className="w-12 h-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm">Configure document properties and click Predict</p>
            </div>
          ) : (
            <div className="text-center w-full">
              <div className={`text-2xl font-black mb-1 ${result.autoProcess ? 'text-green-400' : 'text-amber-400'}`}>
                {result.autoProcess ? '✓ AUTO-PROCESS' : '⚠ MANUAL REVIEW'}
              </div>
              <p className="text-gray-500 text-xs mb-3">
                {result.department === 0 ? 'HR' : 'Finance'} dept · {result.page_count}p · OCR {result.ocr_confidence}%
                {result.has_handwriting ? ' · handwriting detected' : ''}
              </p>
              <ResponsiveContainer width="100%" height={160}>
                <RadialBarChart cx="50%" cy="50%" innerRadius="55%" outerRadius="85%" startAngle={180} endAngle={0} data={radialData}>
                  <RadialBar dataKey="value" cornerRadius={8} background={{ fill: '#1f2937' }} />
                  <Tooltip contentStyle={{ background: '#111', border: 'none', borderRadius: 8, fontSize: 11 }} />
                </RadialBarChart>
              </ResponsiveContainer>
              <p className="text-4xl font-black" style={{ color: result.autoProcess ? '#22c55e' : '#f59e0b' }}>
                {result.prob}%
              </p>
              <p className="text-xs text-gray-500 mt-1">auto-process confidence</p>

              <div className="mt-4 grid grid-cols-2 gap-2 text-left">
                {[
                  { label: 'OCR Confidence', value: `${result.ocr_confidence}%`, flag: result.ocr_confidence >= 75 },
                  { label: 'Handwriting',    value: result.has_handwriting ? 'Detected' : 'None', flag: !result.has_handwriting },
                  { label: 'Form Fields',    value: result.form_fields,   flag: result.form_fields >= 5 },
                  { label: 'Numeric Ratio',  value: `${Math.round(result.numeric_ratio * 100)}%`, flag: result.numeric_ratio >= 0.15 },
                ].map(({ label, value, flag }) => (
                  <div key={label} className="bg-gray-950 rounded-lg px-3 py-2">
                    <p className="text-xs text-gray-600">{label}</p>
                    <p className={`text-sm font-bold ${flag ? 'text-green-400' : 'text-red-400'}`}>{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* History */}
      {history.length > 0 && (
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-300 mb-3">Recent Predictions</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-gray-500 border-b border-gray-800">
                  {['Time', 'Dept', 'OCR%', 'Pages', 'Handwriting', 'Fields', 'Prob', 'Route'].map(h => (
                    <th key={h} className="text-left pb-2 pr-4">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {history.map((h, i) => (
                  <tr key={i} className="border-b border-gray-800/50">
                    <td className="py-2 pr-4 text-gray-500 font-mono">{h.ts}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.department === 0 ? 'HR' : 'Finance'}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.ocr_confidence}%</td>
                    <td className="py-2 pr-4 text-gray-300">{h.page_count}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.has_handwriting ? 'Yes' : 'No'}</td>
                    <td className="py-2 pr-4 text-gray-300">{h.form_fields}</td>
                    <td className="py-2 pr-4 font-bold" style={{ color: h.autoProcess ? '#22c55e' : '#f59e0b' }}>{h.prob}%</td>
                    <td className={`py-2 font-bold text-xs ${h.autoProcess ? 'text-green-400' : 'text-amber-400'}`}>
                      {h.autoProcess ? 'Auto-Process' : 'Manual Review'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// TAB 3 — Microservices topology + live data
// ══════════════════════════════════════════════════════════════════════════
function ServiceBox({ name, icon: Icon, color, port, url, selected, onClick }) {
  const [healthy, setHealthy] = useState(null)

  useEffect(() => {
    fetch(`${url}/health`).then(r => setHealthy(r.ok)).catch(() => setHealthy(false))
    const iv = setInterval(() => {
      fetch(`${url}/health`).then(r => setHealthy(r.ok)).catch(() => setHealthy(false))
    }, 5000)
    return () => clearInterval(iv)
  }, [url])

  return (
    <div onClick={onClick} className={`relative bg-gray-900 border rounded-xl p-5 cursor-pointer transition-all ${selected ? `${color.border} ring-2 ring-offset-2 ring-offset-gray-950 ${color.ring}` : 'border-gray-800 hover:border-gray-600'}`}>
      <div className={`w-10 h-10 rounded-xl ${color.bg} flex items-center justify-center mb-3`}>
        <Icon className={`w-5 h-5 ${color.icon}`} />
      </div>
      <p className="text-sm font-bold text-white">{name}</p>
      <p className="text-xs text-gray-500 font-mono">:{port}</p>
      <div className="flex items-center gap-1.5 mt-2">
        <span className={`w-2 h-2 rounded-full ${healthy === null ? 'bg-gray-600' : healthy ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
        <span className={`text-xs ${healthy === null ? 'text-gray-600' : healthy ? 'text-green-400' : 'text-red-400'}`}>
          {healthy === null ? 'checking…' : healthy ? 'healthy' : 'unreachable'}
        </span>
      </div>
    </div>
  )
}

function MicroservicesTab() {
  const [selected, setSelected] = useState('users')
  const [data, setData] = useState({})
  const [metrics, setMetrics] = useState({})
  const [loading, setLoading] = useState(false)

  const services = [
    { key: 'users',     name: 'Users Service',     icon: Users,       port: 8010, url: USERS_URL,  color: { bg: 'bg-blue-900/40',   icon: 'text-blue-400',   border: 'border-blue-600',   ring: 'ring-blue-500/50' } },
    { key: 'orders',    name: 'Orders Service',    icon: ShoppingCart, port: 8011, url: ORDERS_URL, color: { bg: 'bg-orange-900/40', icon: 'text-orange-400', border: 'border-orange-600', ring: 'ring-orange-500/50' } },
    { key: 'inventory', name: 'Inventory Service', icon: Package,      port: 8012, url: INV_URL,    color: { bg: 'bg-emerald-900/40',icon: 'text-emerald-400',border: 'border-emerald-600',ring: 'ring-emerald-500/50' } },
  ]

  const loadService = useCallback(async (key) => {
    setLoading(true)
    const svc = services.find(s => s.key === key)
    try {
      const endpointMap = { users: '/users', orders: '/orders', inventory: '/inventory' }
      const [liveData, liveMetrics] = await Promise.all([
        jfetch(`${svc.url}${endpointMap[key]}`),
        jfetch(`${svc.url}/metrics`).catch(() => null),
      ])
      setData(d => ({ ...d, [key]: liveData }))
      if (liveMetrics) setMetrics(m => ({ ...m, [key]: liveMetrics }))
    } catch {}
    setLoading(false)
  }, [])

  useEffect(() => { loadService(selected) }, [selected, loadService])

  const sel = services.find(s => s.key === selected)
  const selData = data[selected]
  const selMetrics = metrics[selected]

  const metricsChartData = selMetrics ? [
    { name: 'Requests', value: selMetrics.requests_total, fill: '#6366f1' },
    { name: 'Errors',   value: selMetrics.errors_total,   fill: '#ef4444' },
    { name: 'Conns',    value: selMetrics.active_connections, fill: '#22c55e' },
  ] : []

  const renderData = () => {
    if (!selData) return <p className="text-sm text-gray-600 text-center py-8">Loading…</p>

    if (selected === 'users') {
      const users = selData.users || []
      return (
        <div className="space-y-2">
          {users.map(u => (
            <div key={u.id} className="flex items-center gap-3 bg-gray-950 rounded-lg px-4 py-3">
              <div className="w-8 h-8 rounded-full bg-blue-900 flex items-center justify-center text-xs font-bold text-blue-300">{u.name.charAt(0)}</div>
              <div className="flex-1">
                <p className="text-sm text-white">{u.name}</p>
                <p className="text-xs text-gray-500">{u.email}</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${u.role === 'admin' ? 'bg-yellow-900 text-yellow-300' : 'bg-gray-700 text-gray-400'}`}>{u.role}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${u.active ? 'bg-green-900 text-green-300' : 'bg-red-900 text-red-300'}`}>{u.active ? 'active' : 'inactive'}</span>
            </div>
          ))}
        </div>
      )
    }

    if (selected === 'orders') {
      const orders = selData.orders || []
      return (
        <div className="space-y-2">
          {orders.map(o => (
            <div key={o.id} className="bg-gray-950 rounded-lg px-4 py-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-gray-400">{o.id.slice(0, 12)}…</span>
                <span className="text-xs text-orange-400 font-bold">£{o.total}</span>
              </div>
              <p className="text-xs text-gray-500 mt-1">{o.customer} · {o.items?.length || o.item_count || 1} item(s) · <span className={o.status === 'shipped' ? 'text-green-400' : 'text-yellow-400'}>{o.status}</span></p>
            </div>
          ))}
          {orders.length === 0 && <p className="text-sm text-gray-600 text-center py-6">No orders yet</p>}
        </div>
      )
    }

    if (selected === 'inventory') {
      const items = selData.items || []
      return (
        <div className="space-y-2">
          {items.map(item => (
            <div key={item.id || item.sku} className="flex items-center gap-3 bg-gray-950 rounded-lg px-4 py-3">
              <div className="flex-1">
                <p className="text-sm text-white">{item.name || item.product_name}</p>
                <p className="text-xs text-gray-500">SKU: {item.sku || item.id}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-white">{item.quantity ?? item.stock}</p>
                <p className="text-xs text-gray-500">units</p>
              </div>
              <span className={`text-xs px-2 py-0.5 rounded-full ${(item.quantity ?? item.stock) > 10 ? 'bg-green-900 text-green-300' : 'bg-yellow-900 text-yellow-300'}`}>
                {(item.quantity ?? item.stock) > 10 ? 'In Stock' : 'Low'}
              </span>
            </div>
          ))}
          {items.length === 0 && <p className="text-sm text-gray-600 text-center py-6">No inventory items</p>}
        </div>
      )
    }
  }

  return (
    <div className="space-y-6">
      {/* Architecture Diagram */}
      <div className="bg-gray-900 border border-gray-800 rounded-xl p-6">
        <h3 className="text-sm font-semibold text-gray-400 mb-6">Service Architecture</h3>
        <div className="flex items-center justify-center gap-6">
          {services.map((svc, i) => (
            <React.Fragment key={svc.key}>
              <ServiceBox {...svc} selected={selected === svc.key} onClick={() => setSelected(svc.key)} />
              {i < services.length - 1 && (
                <div className="flex flex-col items-center gap-1">
                  <ChevronRight className="w-5 h-5 text-gray-600" />
                  <span className="text-xs text-gray-700 font-mono">calls</span>
                </div>
              )}
            </React.Fragment>
          ))}
        </div>
        <p className="text-xs text-gray-600 text-center mt-4">Click a service to inspect live data → Chain: orders calls users + inventory for validation</p>
      </div>

      {/* Live Data Panel */}
      {sel && (
        <div className="grid grid-cols-3 gap-4">
          {/* Metrics */}
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-300">Metrics</h3>
              <button onClick={() => loadService(selected)} className="p-1 text-gray-600 hover:text-white rounded">
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
            {selMetrics ? (
              <div className="space-y-3">
                <div><p className="text-xs text-gray-600">Requests</p><p className="text-lg font-bold text-white">{selMetrics.requests_total?.toLocaleString()}</p></div>
                <div><p className="text-xs text-gray-600">Errors</p><p className="text-lg font-bold text-red-400">{selMetrics.errors_total}</p></div>
                <div><p className="text-xs text-gray-600">P99 Latency</p><p className="text-lg font-bold text-yellow-400">{selMetrics.latency_p99_ms?.toFixed(1)}ms</p></div>
                <div><p className="text-xs text-gray-600">Active Connections</p><p className="text-lg font-bold text-green-400">{selMetrics.active_connections}</p></div>
                <ResponsiveContainer width="100%" height={80}>
                  <BarChart data={metricsChartData} margin={{ top: 0, bottom: 0 }}>
                    <Bar dataKey="value" radius={[3,3,0,0]}>{metricsChartData.map((d,i) => <Cell key={i} fill={d.fill} />)}</Bar>
                    <XAxis dataKey="name" tick={{ fontSize: 9, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, fontSize: 10 }} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : <p className="text-xs text-gray-600">Loading metrics…</p>}
          </div>

          {/* Data */}
          <div className="col-span-2 bg-gray-900 border border-gray-800 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-gray-300">
                {sel.name} — Live Data
              </h3>
              <a href={`http://localhost:${sel.port}/docs`} target="_blank" rel="noreferrer"
                className="flex items-center gap-1 text-xs text-gray-500 hover:text-white transition-colors">
                <ExternalLink className="w-3 h-3" /> Open Swagger
              </a>
            </div>
            <div className="max-h-72 overflow-y-auto">{renderData()}</div>
          </div>
        </div>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════════════════════
// Main Page
// ══════════════════════════════════════════════════════════════════════════
const TABS = [
  { key: 'model',     label: 'AI Model (Titanic)',   icon: Brain,     desc: 'Titanic survival predictor — live inference' },
  { key: 'document',  label: 'OnBase Doc Model',     icon: FileText,  desc: 'Document processing classifier — auto-route vs manual review' },
  { key: 'bookstore', label: 'Bookstore API',         icon: BookOpen,  desc: 'CRUD bookstore — browse, add, delete records' },
  { key: 'msvc',      label: 'Microservices',         icon: Network,   desc: 'Service topology — live health + data' },
]

export default function SUTExplorerPage() {
  const [tab, setTab] = useState('model')
  const active = TABS.find(t => t.key === tab)

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-amber-900/40 border border-amber-700/40 flex items-center justify-center">
          <Layers className="w-5 h-5 text-amber-400" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Systems Under Test</h1>
          <p className="text-sm text-gray-500">Interact with the live demo systems that the dashboard is testing</p>
        </div>
      </div>

      {/* System cards */}
      <div className="grid grid-cols-4 gap-4">
        {TABS.map(t => {
          const Icon = t.icon
          const isActive = tab === t.key
          return (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`text-left p-4 rounded-xl border transition-all ${isActive ? 'bg-amber-950/30 border-amber-700/50' : 'bg-gray-900 border-gray-800 hover:border-gray-600'}`}>
              <Icon className={`w-5 h-5 mb-2 ${isActive ? 'text-amber-400' : 'text-gray-500'}`} />
              <p className={`text-sm font-semibold ${isActive ? 'text-white' : 'text-gray-400'}`}>{t.label}</p>
              <p className="text-xs text-gray-600 mt-0.5">{t.desc}</p>
            </button>
          )
        })}
      </div>

      {/* Active tab content */}
      <div>
        {tab === 'model'     && <AIModelTab />}
        {tab === 'document'  && <DocumentModelTab />}
        {tab === 'bookstore' && <BookstoreTab />}
        {tab === 'msvc'      && <MicroservicesTab />}
      </div>
    </div>
  )
}
