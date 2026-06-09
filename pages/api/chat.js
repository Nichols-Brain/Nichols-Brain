// pages/api/chat.js
// This is the hidden middleman. The phone talks to this.
// This talks to Claude. The API key never leaves the server.

import Anthropic from '@anthropic-ai/sdk'
import { price_pipe_run, markup_item, price_labour, TOOL_DEFINITIONS } from '../../lib/calculator'
import { DEFAULT_BRAIN, DEFAULT_RESPONSE_STYLE } from '../../lib/brain'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

// Fetch the live Norden price sheet from Google Sheets (published as CSV)
let priceCache = { data: null, fetchedAt: 0 }
async function getPriceList() {
  const now = Date.now()
  if (priceCache.data && now - priceCache.fetchedAt < 5 * 60 * 1000) {
    return priceCache.data
  }
  const url = process.env.PRICE_SHEET_CSV_URL
  if (!url) return '(Price sheet not connected yet)'
  try {
    const res = await fetch(url)
    const csv = await res.text()
    priceCache = { data: csv, fetchedAt: now }
    return csv
  } catch {
    return priceCache.data || '(Could not load price sheet)'
  }
}

// Run the deterministic calculator tools
function runTool(name, input) {
  if (name === 'price_pipe_run') return price_pipe_run(input.material, input.size_mm, input.length_m, input.competitive)
  if (name === 'markup_item') return markup_item(input.cost_ex_vat, input.competitive)
  if (name === 'price_labour') return price_labour(input.man_days, input.hours)
  return { error: 'Unknown tool' }
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end()

  // Check team password
  const { password, messages, brain, responseStyle } = req.body
  if (password !== process.env.APP_PASSWORD) {
    return res.status(401).json({ error: 'Incorrect password' })
  }

  const priceList = await getPriceList()
  const systemBrain = brain || DEFAULT_BRAIN
  const style = responseStyle || DEFAULT_RESPONSE_STYLE

  const systemPrompt = `${systemBrain}

RESPONSE STYLE: ${style}

NORDEN PRICE LIST (ex VAT, use for markup_item lookups):
${priceList}
`

  // Agentic loop: Claude may call tools multiple times before giving final answer
  let currentMessages = messages
  let finalText = ''

  for (let i = 0; i < 10; i++) {
    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 4096,
      system: systemPrompt,
      tools: TOOL_DEFINITIONS,
      messages: currentMessages,
    })

    if (response.stop_reason === 'end_turn') {
      finalText = response.content.filter(b => b.type === 'text').map(b => b.text).join('')
      break
    }

    if (response.stop_reason === 'tool_use') {
      const toolUseBlocks = response.content.filter(b => b.type === 'tool_use')
      const toolResults = toolUseBlocks.map(block => ({
        type: 'tool_result',
        tool_use_id: block.id,
        content: JSON.stringify(runTool(block.name, block.input)),
      }))

      currentMessages = [
        ...currentMessages,
        { role: 'assistant', content: response.content },
        { role: 'user', content: toolResults },
      ]
      continue
    }

    break
  }

  res.status(200).json({ reply: finalText })
}
