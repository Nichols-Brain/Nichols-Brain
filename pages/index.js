import { useState, useEffect, useRef } from 'react'
import Head from 'next/head'

// ---- Screens ----
const SCREEN = { LOGIN: 'login', CHAT: 'chat', INCENTIVES: 'incentives', OWNER: 'owner' }

// ---- Incentive categories ----
const CATEGORIES = [
  { id: 'service_plan', label: 'Service plan signup' },
  { id: 'review', label: 'Review naming engineer' },
  { id: 'quote_small', label: 'Quote won (under £1,500)' },
  { id: 'quote_large', label: 'Quote won (£1,500+)' },
  { id: 'site_content', label: 'Site content (photo/video)' },
  { id: 'overtime', label: 'Overtime hour (Luke only)' },
]

const ENGINEERS = ['George', 'Luke']

function getTaxYear() {
  const now = new Date()
  const year = now.getFullYear()
  const april6 = new Date(year, 3, 6)
  return now >= april6 ? year : year - 1
}

function getMonthKey() {
  const d = new Date()
  return `${d.getFullYear()}-${d.getMonth() + 1}`
}

function loadCounts() {
  try {
    return JSON.parse(localStorage.getItem('incentive_counts') || '{}')
  } catch { return {} }
}

function saveCounts(c) {
  localStorage.setItem('incentive_counts', JSON.stringify(c))
}

function getTaxYearTotal(counts, engineer) {
  const ty = getTaxYear()
  let total = 0
  for (const key of Object.keys(counts)) {
    if (!key.startsWith(engineer + '_')) continue
    const [, yearStr, monthStr, cat] = key.match(/^(.+)_(\d{4})-(\d+)_(.+)$/) || []
    if (!yearStr) continue
    const yr = parseInt(yearStr)
    const mo = parseInt(monthStr)
    const d = new Date(yr, mo - 1, 1)
    const april6 = new Date(ty, 3, 6)
    const april6Next = new Date(ty + 1, 3, 6)
    if (d >= april6 && d < april6Next) {
      total += counts[key] || 0
    }
  }
  return total
}

// ---- Login screen ----
function LoginScreen({ onLogin }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')

  function handleLogin() {
    if (!pw.trim()) return
    onLogin(pw.trim())
    setErr('Wrong password. Try again.')
    setTimeout(() => setErr(''), 2000)
  }

  return (
    <div style={styles.loginWrap}>
      <img src="https://www.nicholsph.com/images/logo.png" alt="Nichols" style={styles.loginLogo} />
      <h1 style={{ fontFamily: 'Saira Condensed', fontSize: 28, color: 'var(--copper)', marginBottom: 8 }}>NICHOLS BRAIN</h1>
      <p style={{ color: 'var(--grey)', marginBottom: 28, fontSize: 13 }}>Team access only</p>
      <input
        type="password"
        placeholder="Team password"
        value={pw}
        onChange={e => setPw(e.target.value)}
        onKeyDown={e => e.key === 'Enter' && handleLogin()}
        style={styles.input}
      />
      {err && <p style={{ color: 'var(--danger)', fontSize: 13, marginTop: 8 }}>{err}</p>}
      <button onClick={handleLogin} style={styles.btnCopper}>Enter</button>
    </div>
  )
}

// ---- Chat screen ----
function ChatScreen({ password }) {
  const [messages, setMessages] = useState([
    { role: 'assistant', content: "Ready. What's the job?" }
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [listening, setListening] = useState(false)
  const bottomRef = useRef(null)
  const recognitionRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage(text) {
    if (!text.trim() || loading) return
    const userMsg = { role: 'user', content: text }
    const newMessages = [...messages.filter(m => m.role !== 'assistant' || messages.indexOf(m) > 0), userMsg]
    setMessages(prev => [...prev, userMsg])
    setInput('')
    setLoading(true)

    // Build message history for API (exclude the initial greeting)
    const apiMessages = newMessages.filter((m, i) => !(i === 0 && m.role === 'assistant'))

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, messages: apiMessages }),
      })
      const data = await res.json()
      if (data.error) {
        setMessages(prev => [...prev, { role: 'assistant', content: `Error: ${data.error}` }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', content: data.reply }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: 'Connection error. Check signal and try again.' }])
    }
    setLoading(false)
  }

  function startVoice() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SpeechRecognition) {
      alert('Voice not supported in this browser. Try Chrome.')
      return
    }
    const rec = new SpeechRecognition()
    rec.lang = 'en-GB'
    rec.interimResults = false
    rec.onresult = e => {
      const transcript = e.results[0][0].transcript
      setInput(transcript)
      setListening(false)
    }
    rec.onerror = () => setListening(false)
    rec.onend = () => setListening(false)
    recognitionRef.current = rec
    rec.start()
    setListening(true)
  }

  function stopVoice() {
    recognitionRef.current?.stop()
    setListening(false)
  }

  return (
    <div style={styles.chatWrap}>
      <div style={styles.chatMessages}>
        {messages.map((m, i) => (
          <div key={i} style={m.role === 'user' ? styles.userBubble : styles.aiBubble}>
            <div style={styles.bubbleLabel}>{m.role === 'user' ? 'You' : 'Brain'}</div>
            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.6 }}>{m.content}</div>
          </div>
        ))}
        {loading && (
          <div style={styles.aiBubble}>
            <div style={styles.bubbleLabel}>Brain</div>
            <div style={{ color: 'var(--copper)', fontFamily: 'IBM Plex Mono' }}>Calculating...</div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      <div style={styles.inputRow}>
        <button
          onPointerDown={startVoice}
          onPointerUp={() => {}}
          onClick={listening ? stopVoice : startVoice}
          style={{ ...styles.micBtn, background: listening ? 'var(--copper)' : 'var(--charcoal-light)' }}
          title="Tap to speak"
        >
          {listening ? '...' : '🎤'}
        </button>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && sendMessage(input)}
          placeholder="Type or tap the mic..."
          style={styles.chatInput}
        />
        <button onClick={() => sendMessage(input)} disabled={loading || !input.trim()} style={styles.sendBtn}>
          Send
        </button>
      </div>

      <button onClick={() => setMessages([{ role: 'assistant', content: "Ready. What's the job?" }])}
        style={styles.clearBtn}>
        Clear chat
      </button>
    </div>
  )
}

// ---- Incentives screen ----
function IncentivesScreen() {
  const [counts, setCounts] = useState(loadCounts)
  const monthKey = getMonthKey()

  function getCount(engineer, cat) {
    return counts[`${engineer}_${monthKey}_${cat}`] || 0
  }

  function adjust(engineer, cat, delta) {
    const key = `${engineer}_${monthKey}_${cat}`
    const next = Math.max(0, (counts[key] || 0) + delta)
    const updated = { ...counts, [key]: next }
    setCounts(updated)
    saveCounts(updated)
  }

  const ty = getTaxYear()

  return (
    <div style={styles.scrollArea}>
      <h2 style={styles.sectionTitle}>Activity Board</h2>
      <p style={{ color: 'var(--grey)', fontSize: 12, marginBottom: 20 }}>
        Tax year: {ty}/{ty + 1} (resets 6 April)
      </p>
      {ENGINEERS.map(eng => (
        <div key={eng} style={styles.engineerCard}>
          <div style={styles.engineerHeader}>
            <span style={{ fontFamily: 'Saira Condensed', fontSize: 20, color: 'var(--copper)' }}>{eng}</span>
            <span style={{ fontFamily: 'IBM Plex Mono', fontSize: 13, color: 'var(--grey)' }}>
              Tax yr total: {getTaxYearTotal(counts, eng)}
            </span>
          </div>
          {CATEGORIES.map(cat => (
            <div key={cat.id} style={styles.catRow}>
              <span style={styles.catLabel}>{cat.label}</span>
              <div style={styles.counter}>
                <button onClick={() => adjust(eng, cat.id, -1)} style={styles.stepBtn}>-</button>
                <span style={{ ...styles.mono, fontSize: 16, minWidth: 28, textAlign: 'center' }}>
                  {getCount(eng, cat.id)}
                </span>
                <button onClick={() => adjust(eng, cat.id, 1)} style={styles.stepBtn}>+</button>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

// ---- Owner panel ----
function OwnerScreen() {
  const [pin, setPin] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [brain, setBrain] = useState('')
  const [style, setStyle] = useState('')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState('')

  async function unlock() {
    const res = await fetch(`/api/owner?pin=${pin}`)
    if (res.ok) {
      const data = await res.json()
      setBrain(data.brain)
      setStyle(data.responseStyle)
      setUnlocked(true)
    } else {
      setMsg('Wrong PIN')
      setTimeout(() => setMsg(''), 2000)
    }
  }

  async function save() {
    setSaving(true)
    await fetch('/api/owner', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin, brain, responseStyle: style }),
    })
    setSaving(false)
    setMsg('Saved. Live on next message.')
    setTimeout(() => setMsg(''), 3000)
  }

  if (!unlocked) {
    return (
      <div style={styles.loginWrap}>
        <h2 style={styles.sectionTitle}>Owner Panel</h2>
        <input type="password" placeholder="PIN" value={pin}
          onChange={e => setPin(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && unlock()}
          style={{ ...styles.input, width: 140 }} />
        {msg && <p style={{ color: 'var(--danger)', fontSize: 13 }}>{msg}</p>}
        <button onClick={unlock} style={styles.btnCopper}>Unlock</button>
      </div>
    )
  }

  return (
    <div style={styles.scrollArea}>
      <h2 style={styles.sectionTitle}>Owner Panel</h2>
      <label style={styles.fieldLabel}>Brain (system rules)</label>
      <textarea value={brain} onChange={e => setBrain(e.target.value)}
        style={{ ...styles.textarea, height: 320 }} />
      <label style={styles.fieldLabel}>Response style</label>
      <textarea value={style} onChange={e => setStyle(e.target.value)}
        style={{ ...styles.textarea, height: 80 }} />
      {msg && <p style={{ color: 'var(--success)', fontSize: 13, marginBottom: 8 }}>{msg}</p>}
      <button onClick={save} disabled={saving} style={styles.btnCopper}>
        {saving ? 'Saving...' : 'Save'}
      </button>
    </div>
  )
}

// ---- Nav ----
function NavBar({ screen, setScreen }) {
  const tabs = [
    { id: SCREEN.CHAT, label: 'Chat' },
    { id: SCREEN.INCENTIVES, label: 'Activity' },
    { id: SCREEN.OWNER, label: 'Owner' },
  ]
  return (
    <nav style={styles.nav}>
      {tabs.map(t => (
        <button key={t.id} onClick={() => setScreen(t.id)}
          style={{ ...styles.navBtn, color: screen === t.id ? 'var(--copper)' : 'var(--grey)' }}>
          {t.label}
        </button>
      ))}
    </nav>
  )
}

// ---- Root ----
export default function Home() {
  const [screen, setScreen] = useState(SCREEN.LOGIN)
  const [password, setPassword] = useState('')

  async function handleLogin(pw) {
    // Try a dummy message to validate password
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw, messages: [{ role: 'user', content: 'ping' }] }),
    })
    if (res.ok) {
      setPassword(pw)
      setScreen(SCREEN.CHAT)
    }
  }

  return (
    <>
      <Head>
        <title>Nichols Brain</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
        <meta name="theme-color" content="#1a1d20" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="manifest" href="/manifest.json" />
      </Head>
      <div style={styles.appShell}>
        {screen === SCREEN.LOGIN ? (
          <LoginScreen onLogin={handleLogin} />
        ) : (
          <>
            <header style={styles.header}>
              <img src="https://www.nicholsph.com/images/logo.png" alt="Nichols" style={{ height: 28 }} />
              <span style={styles.headerTitle}>NICHOLS BRAIN</span>
            </header>
            <main style={styles.main}>
              {screen === SCREEN.CHAT && <ChatScreen password={password} />}
              {screen === SCREEN.INCENTIVES && <IncentivesScreen />}
              {screen === SCREEN.OWNER && <OwnerScreen />}
            </main>
            <NavBar screen={screen} setScreen={setScreen} />
          </>
        )}
      </div>
    </>
  )
}

// ---- Styles ----
const styles = {
  appShell: {
    display: 'flex', flexDirection: 'column', height: '100vh', maxWidth: 600,
    margin: '0 auto', background: 'var(--charcoal)',
  },
  header: {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 16px', background: 'var(--charcoal-mid)',
    borderBottom: '1px solid var(--charcoal-light)',
  },
  headerTitle: {
    fontFamily: 'Saira Condensed', fontSize: 20, color: 'var(--copper)', letterSpacing: '0.05em',
  },
  main: { flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' },
  nav: {
    display: 'flex', borderTop: '1px solid var(--charcoal-light)',
    background: 'var(--charcoal-mid)',
  },
  navBtn: {
    flex: 1, padding: '12px 0', background: 'none', border: 'none',
    fontFamily: 'Saira Condensed', fontSize: 16, letterSpacing: '0.03em',
    transition: 'color 0.15s',
  },
  loginWrap: {
    display: 'flex', flexDirection: 'column', alignItems: 'center',
    justifyContent: 'center', flex: 1, gap: 14, padding: 32,
  },
  loginLogo: { height: 48, marginBottom: 8 },
  input: {
    background: 'var(--charcoal-light)', border: '1px solid var(--grey-light)',
    color: 'var(--white)', padding: '10px 14px', borderRadius: 6,
    fontSize: 15, width: '100%', maxWidth: 280,
    fontFamily: 'IBM Plex Sans',
  },
  btnCopper: {
    background: 'var(--copper)', color: 'var(--charcoal)', border: 'none',
    padding: '10px 28px', borderRadius: 6, fontFamily: 'Saira Condensed',
    fontSize: 17, fontWeight: 700, letterSpacing: '0.03em', cursor: 'pointer',
    marginTop: 4,
  },
  chatWrap: {
    display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden',
  },
  chatMessages: {
    flex: 1, overflowY: 'auto', padding: '16px', display: 'flex',
    flexDirection: 'column', gap: 12,
  },
  userBubble: {
    alignSelf: 'flex-end', background: 'var(--charcoal-light)',
    padding: '10px 14px', borderRadius: '12px 12px 2px 12px', maxWidth: '82%',
  },
  aiBubble: {
    alignSelf: 'flex-start', background: 'var(--charcoal-mid)',
    borderLeft: '3px solid var(--copper)', padding: '10px 14px',
    borderRadius: '0 12px 12px 12px', maxWidth: '90%',
  },
  bubbleLabel: {
    fontFamily: 'Saira Condensed', fontSize: 11, color: 'var(--copper)',
    letterSpacing: '0.08em', marginBottom: 4, textTransform: 'uppercase',
  },
  inputRow: {
    display: 'flex', gap: 8, padding: '10px 12px',
    background: 'var(--charcoal-mid)', borderTop: '1px solid var(--charcoal-light)',
    alignItems: 'center',
  },
  micBtn: {
    width: 40, height: 40, border: 'none', borderRadius: 8,
    fontSize: 18, color: 'var(--white)', flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
  },
  chatInput: {
    flex: 1, background: 'var(--charcoal-light)', border: '1px solid var(--grey-light)',
    color: 'var(--white)', padding: '9px 12px', borderRadius: 6, fontSize: 14,
    fontFamily: 'IBM Plex Sans',
  },
  sendBtn: {
    background: 'var(--copper)', color: 'var(--charcoal)', border: 'none',
    padding: '9px 14px', borderRadius: 6, fontFamily: 'Saira Condensed',
    fontSize: 15, fontWeight: 700, cursor: 'pointer',
  },
  clearBtn: {
    background: 'none', border: 'none', color: 'var(--grey)',
    fontSize: 12, padding: '6px', cursor: 'pointer', textAlign: 'center',
    width: '100%',
  },
  scrollArea: { flex: 1, overflowY: 'auto', padding: '16px' },
  sectionTitle: {
    fontFamily: 'Saira Condensed', fontSize: 22, color: 'var(--copper)',
    letterSpacing: '0.04em', marginBottom: 16,
  },
  engineerCard: {
    background: 'var(--charcoal-mid)', borderRadius: 10,
    padding: '14px 16px', marginBottom: 16,
    border: '1px solid var(--charcoal-light)',
  },
  engineerHeader: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    marginBottom: 12, paddingBottom: 10, borderBottom: '1px solid var(--charcoal-light)',
  },
  catRow: {
    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
    padding: '7px 0', borderBottom: '1px solid var(--charcoal-light)',
  },
  catLabel: { fontSize: 13, color: 'var(--white)', flex: 1, paddingRight: 8 },
  counter: { display: 'flex', alignItems: 'center', gap: 10 },
  stepBtn: {
    background: 'var(--charcoal-light)', color: 'var(--white)', border: 'none',
    width: 28, height: 28, borderRadius: 4, fontSize: 16, cursor: 'pointer',
  },
  mono: { fontFamily: 'IBM Plex Mono' },
  fieldLabel: {
    display: 'block', color: 'var(--grey)', fontSize: 12,
    letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 6, marginTop: 16,
  },
  textarea: {
    width: '100%', background: 'var(--charcoal-light)',
    border: '1px solid var(--grey-light)', color: 'var(--white)',
    padding: '10px 12px', borderRadius: 6, fontSize: 13,
    fontFamily: 'IBM Plex Mono', resize: 'vertical', lineHeight: 1.5,
    marginBottom: 12,
  },
}
