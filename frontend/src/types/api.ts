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
  unitPrice: number
  servingSize: number
  quantity: number
  total: number
  allergens: string[] | null
}

export type ChatResponse = {
  sessionId: string
  language: 'vi' | 'en'
  reply: string
  fallback: boolean
  cards: MenuCard[]
  bookingForm: BookingForm | null
}

export type MenuItem = {
  id: number
  categoryId: number
  nameVi: string
  nameEn: string | null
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
