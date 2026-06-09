// pages/api/owner.js
// PIN-gated endpoint for Louis to read/write the brain and response style.
// In production these would be saved to a database; for now saved in Vercel env or returned as defaults.

import { DEFAULT_BRAIN, DEFAULT_RESPONSE_STYLE } from '../../lib/brain'

// Simple in-memory store (resets on redeploy - see README for persistent upgrade path)
let storedBrain = null
let storedStyle = null

export default function handler(req, res) {
  const { pin } = req.body || req.query

  if (String(pin) !== String(process.env.OWNER_PIN)) {
    return res.status(401).json({ error: 'Incorrect PIN' })
  }

  if (req.method === 'GET') {
    return res.status(200).json({
      brain: storedBrain || DEFAULT_BRAIN,
      responseStyle: storedStyle || DEFAULT_RESPONSE_STYLE,
    })
  }

  if (req.method === 'POST') {
    const { brain, responseStyle } = req.body
    if (brain !== undefined) storedBrain = brain
    if (responseStyle !== undefined) storedStyle = responseStyle
    return res.status(200).json({ ok: true })
  }

  res.status(405).end()
}
