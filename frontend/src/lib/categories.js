import { Leaf, Recycle, Trash2 } from 'lucide-react'

export const CATEGORIES = ['Biodegradable', 'Recyclable', 'Non-Recyclable']

export const CATEGORY_META = {
  Biodegradable: {
    name: 'Biodegradable',
    short: 'Compostable',
    tagline: 'Food scraps and plant waste that can return to soil.',
    bin_label: 'Compost / green bin',
    examples: ['Fruit and vegetable peels', 'Food scraps', 'Leaves and garden clippings'],
    icon: Leaf,
    hex: '#65a30d',
    text: 'text-lime-700',
    textOnDark: 'text-lime-300',
    bg: 'bg-lime-50',
    bgSolid: 'bg-lime-500',
    border: 'border-lime-200',
    dot: 'bg-lime-500',
    chip: 'bg-lime-100 text-lime-800',
    gradient: 'from-lime-400 to-emerald-500',
    softGradient: 'from-lime-50 to-emerald-50/40',
    ring: 'ring-lime-200',
  },
  Recyclable: {
    name: 'Recyclable',
    short: 'Recyclable',
    tagline: 'Clean bottles, cans, cardboard, and rigid packaging.',
    bin_label: 'Recycling bin',
    examples: ['Plastic bottles', 'Glass bottles and jars', 'Metal cans and cardboard'],
    icon: Recycle,
    hex: '#0284c7',
    text: 'text-sky-700',
    textOnDark: 'text-sky-300',
    bg: 'bg-sky-50',
    bgSolid: 'bg-sky-500',
    border: 'border-sky-200',
    dot: 'bg-sky-500',
    chip: 'bg-sky-100 text-sky-800',
    gradient: 'from-sky-400 to-cyan-500',
    softGradient: 'from-sky-50 to-cyan-50/40',
    ring: 'ring-sky-200',
  },
  'Non-Recyclable': {
    name: 'Non-Recyclable',
    short: 'Residual',
    tagline: 'Residual waste that needs safe, responsible disposal.',
    bin_label: 'General / residual waste',
    examples: ['Contaminated plastic', 'Sanitary waste', 'Mixed-material packaging'],
    icon: Trash2,
    hex: '#64748b',
    text: 'text-slate-700',
    textOnDark: 'text-slate-300',
    bg: 'bg-slate-100',
    bgSolid: 'bg-slate-500',
    border: 'border-slate-200',
    dot: 'bg-slate-500',
    chip: 'bg-slate-200 text-slate-800',
    gradient: 'from-slate-500 to-slate-700',
    softGradient: 'from-slate-50 to-slate-100/60',
    ring: 'ring-slate-200',
  },
}

export const FALLBACK_STYLE = CATEGORY_META['Non-Recyclable']

export function categoryStyle(category) {
  return CATEGORY_META[category] || FALLBACK_STYLE
}

export const DEMO_DISCLAIMER =
  'No trained model is installed, so this prediction comes from a simple colour heuristic — not the CNN. Run python ml/train.py to enable real inference.'
