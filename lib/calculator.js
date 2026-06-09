// NICHOLS BRAIN - Deterministic Pricing Calculator
// All figures ex VAT. Engineers never see this logic.

const BREAK_EVEN_HOURLY = 48.13
const TARGET_MARGIN = 1.30
const FORMULA_RATE = BREAK_EVEN_HOURLY * TARGET_MARGIN // 62.57/hr

// Materials markup tiers
function getMaterialsMarkup(costExVat, competitive = false) {
  let markup
  if (costExVat < 500) markup = 1.25
  else if (costExVat < 1000) markup = 1.20
  else markup = 1.15
  if (competitive) markup -= 0.05
  return markup
}

// Labour table (sub-day jobs)
const LABOUR_TABLE = [
  { maxHours: 1.5, price: 125 },
  { maxHours: 2,   price: 150 },
  { maxHours: 3,   price: 187.71 },
  { maxHours: 4,   price: 250.28 },
  { maxHours: 5,   price: 312.85 },
  { maxHours: 6,   price: 375.42 },
]
const FULL_DAY_RATE = 400

// Pipe inputs ex VAT: [pipe/m, fitting bundle, clip]
const PIPE_DATA = {
  copper: {
    15: [3.97, 2.31, 0.63],
    22: [7.97, 3.83, 0.65],
    28: [9.44, 6.57, 0.73],
  },
  waste: {
    32: [2.90, 1.73, 0.48],
    40: [2.87, 1.73, 0.51],
    50: [5.34, 3.52, 0.99],
  },
  hep2o: {
    15: [1.95, 3.53, 0.63],
    22: [4.00, 4.69, 0.65],
    28: [5.36, 12.60, 0.73],
  },
  soil110: {
    110: [7.92, 13.73, 3.17],
  },
  overflow: {
    22: [0.77, 0.80, 0],
  },
}

// Tracpipe gas: [pipe/m, fitting each] - flat rate, 2 fittings per run
const TRACPIPE_DATA = {
  15: [11, 12],
  22: [14, 19],
  28: [19, 28],
  32: [27, 70],
  40: [33, 89],
}

// Climaflex lagging per 2m length
const LAGGING_DATA = {
  15: 1.20,
  22: 1.48,
  28: 1.69,
  35: 3.12,
  42: 3.41,
  54: 5.13,
}

// Standard tapered fittings/clips count per metre
function getTaperedCount(lengthM, material, sizeNum) {
  if (material === 'soil110') {
    return Math.max(4, 4 + Math.round((lengthM - 3) * 0.75))
  }
  let count = 0
  let remaining = lengthM
  const brackets = [
    { upTo: 3,  rate: 2 },
    { upTo: 15, rate: 1.5 },
    { upTo: 30, rate: 1.25 },
    { upTo: Infinity, rate: 1 },
  ]
  let prev = 0
  for (const b of brackets) {
    if (remaining <= 0) break
    const seg = Math.min(remaining, b.upTo - prev)
    count += seg * b.rate
    remaining -= seg
    prev = b.upTo
  }
  return count
}

// ---- TOOL: price_pipe_run ----
export function price_pipe_run(material, size_mm, length_m, competitive = false) {
  const size = parseInt(size_mm)
  const len = parseFloat(length_m)
  const comp = !!competitive

  if (material === 'tracpipe') {
    const [pipePerM, fittingEach] = TRACPIPE_DATA[size] || [0, 0]
    const costExVat = (pipePerM * len) + (2 * fittingEach)
    const markup = getMaterialsMarkup(costExVat, comp)
    const customerPrice = Math.round(costExVat * markup * 100) / 100
    return {
      material: `Tracpipe ${size}mm`,
      length_m: len,
      cost_ex_vat: Math.round(costExVat * 100) / 100,
      customer_price_ex_vat: customerPrice,
      note: '2 Autoflare fittings included, no taper count',
    }
  }

  if (material === 'lagging') {
    const pricePerLength = LAGGING_DATA[size] || 0
    const lengths = Math.ceil(len / 2)
    const costExVat = lengths * pricePerLength
    const markup = getMaterialsMarkup(costExVat, comp)
    const customerPrice = Math.round(costExVat * markup * 100) / 100
    return {
      material: `Climaflex lagging ${size}mm`,
      length_m: len,
      lengths_ordered: lengths,
      cost_ex_vat: Math.round(costExVat * 100) / 100,
      customer_price_ex_vat: customerPrice,
    }
  }

  const matKey = material === 'soil110' ? 'soil110' : material
  const sizeData = PIPE_DATA[matKey]?.[size]
  if (!sizeData) {
    return { error: `Unknown material/size: ${material} ${size}mm` }
  }

  const [pipePerM, fittingBundle, clipPrice] = sizeData
  const count = getTaperedCount(len, matKey, size)
  const hasClip = clipPrice > 0
  const costExVat = (pipePerM * len) + (fittingBundle * count) + (hasClip ? clipPrice * count : 0)
  const markup = getMaterialsMarkup(costExVat, comp)
  const customerPrice = Math.round(costExVat * markup * 100) / 100

  return {
    material: `${material} ${size}mm`,
    length_m: len,
    fitting_count: Math.round(count * 10) / 10,
    cost_ex_vat: Math.round(costExVat * 100) / 100,
    customer_price_ex_vat: customerPrice,
    competitive: comp,
  }
}

// ---- TOOL: markup_item ----
export function markup_item(cost_ex_vat, competitive = false) {
  const cost = parseFloat(cost_ex_vat)
  const comp = !!competitive
  const markup = getMaterialsMarkup(cost, comp)
  const customerPrice = Math.round(cost * markup * 100) / 100
  return {
    cost_ex_vat: cost,
    markup_applied: `${Math.round((markup - 1) * 100)}%`,
    customer_price_ex_vat: customerPrice,
    competitive: comp,
  }
}

// ---- TOOL: price_labour ----
export function price_labour(man_days, hours) {
  if (man_days && parseFloat(man_days) > 0) {
    const days = parseFloat(man_days)
    return {
      man_days: days,
      labour_price_ex_vat: days * FULL_DAY_RATE,
      note: `${days} man-day${days !== 1 ? 's' : ''} at full day rate`,
    }
  }
  if (hours && parseFloat(hours) > 0) {
    const h = parseFloat(hours)
    if (h > 6) {
      return { hours: h, labour_price_ex_vat: FULL_DAY_RATE, note: 'Over 6hrs, full day rate applied' }
    }
    const row = LABOUR_TABLE.find(r => h <= r.maxHours)
    return {
      hours: h,
      labour_price_ex_vat: row ? row.price : FULL_DAY_RATE,
    }
  }
  return { error: 'Provide either man_days or hours' }
}

// Tool definitions for Claude API
export const TOOL_DEFINITIONS = [
  {
    name: 'price_pipe_run',
    description: 'Calculate the exact customer price (ex VAT) for a pipe run including pipe, fittings, and clips. Use for copper, waste, hep2o, soil110, overflow, tracpipe, or lagging.',
    input_schema: {
      type: 'object',
      properties: {
        material: { type: 'string', enum: ['copper', 'waste', 'hep2o', 'soil110', 'overflow', 'tracpipe', 'lagging'], description: 'Pipe material' },
        size_mm: { type: 'number', description: 'Pipe diameter in mm' },
        length_m: { type: 'number', description: 'Length of run in metres' },
        competitive: { type: 'boolean', description: 'Apply competitive discount flag' },
      },
      required: ['material', 'size_mm', 'length_m'],
    },
  },
  {
    name: 'markup_item',
    description: 'Apply the correct tiered markup to a single item cost to get the customer price ex VAT.',
    input_schema: {
      type: 'object',
      properties: {
        cost_ex_vat: { type: 'number', description: 'Item cost ex VAT from Norden price list' },
        competitive: { type: 'boolean', description: 'Apply competitive discount flag' },
      },
      required: ['cost_ex_vat'],
    },
  },
  {
    name: 'price_labour',
    description: 'Calculate labour price ex VAT. Provide man_days for full/multi-day work, or hours for sub-day jobs.',
    input_schema: {
      type: 'object',
      properties: {
        man_days: { type: 'number', description: 'Number of man-days (for full day or multi-day work)' },
        hours: { type: 'number', description: 'Number of hours on site (for sub-day work)' },
      },
    },
  },
]
