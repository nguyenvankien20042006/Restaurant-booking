import type { Availability, AvailableTable, ReservationSummary } from '../api/bookingApi.ts'

export type ConnectionStatus = 'checking' | 'connected' | 'unavailable'

export type ApiErrorResponse = {
  status: number
  code: string
  message: string
  details?: Record<string, unknown> | null
  traceId?: string | null
  timestamp?: string
}

export type BookingForm = {
  url: string
  date: string | null
  time: string | null
  partySize: number | null
}

export type MenuCard = {
  menuItemId: number
  name: string
  nameVi?: string | null
  imageUrl?: string | null
  description?: string | null
  tags?: string | null
  spicyLevel?: number | null
  vegetarian?: boolean | null
  orderCount?: number | null
  unitPrice: number
  servingSize: number
  quantity: number
  total: number
  allergens: string[] | null
  allergensDeclared?: boolean
}

export type ChatDraft = {
  draftId: string
  expiresAt: string
  startTime: string
  table: AvailableTable
  partySize: number
  items: MenuCard[]
  estimatedTotal: number
}

export type ChatSelection = Pick<MenuCard, 'menuItemId' | 'quantity'>
export type ChatOptions = {
  language?: 'vi' | 'en'
  items?: ChatSelection[]
  tableId?: number
  areaId?: number
}

export type ChatResponse = {
  sessionId: string
  language: 'vi' | 'en'
  reply: string
  fallback: boolean
  cards: MenuCard[]
  bookingForm: BookingForm | null
  availability?: Availability | null
  draft?: ChatDraft | null
  reservations?: ReservationSummary[]
  cart?: MenuCard[]
  intent?: 'MENU' | 'BOOKING' | 'LOOKUP' | 'FAQ' | 'CHITCHAT' | 'HANDOFF' | 'OUT_OF_SCOPE' | 'HELP'
  quickReplies?: string[]
  handoffToStaff?: boolean
  handoffInfo?: { reason: string; hotline?: string | null; email?: string | null } | null
  actions?: ('OPEN_BOOKING_FORM' | 'OPEN_MY_RESERVATIONS' | 'LOGIN_REQUIRED' | 'CONFIRM_DRAFT')[]
  orderGuides?: { code: string; statusText: string; canEditItems: boolean; canCancel: boolean; changeDeadline: string; url: string }[]
  llmUnavailable?: boolean
}

export type MenuItem = {
  id: number
  categoryId: number
  nameVi: string
  nameEn: string | null
  description: string | null
  descriptionEn: string | null
  tags: string | null
  price: number
  priceExact?: string
  imageUrl: string | null
  spicyLevel: number
  servingSize: number
  vegetarian: boolean
  allergensDeclared: boolean
  availability: MenuAvailability
  visible: boolean
  orderable: boolean
  allergens: MenuAllergen[] | null
}

export type MenuAvailability = 'AVAILABLE' | 'SOLD_OUT'
export type MenuAllergen = 'GLUTEN' | 'PEANUT' | 'TREE_NUT' | 'SHELLFISH' | 'FISH' | 'EGG' | 'MILK' | 'SOY' | 'SESAME'

export type MenuCategory = {
  id: number
  name: string
  description: string | null
  sortOrder: number
  active: boolean
}
