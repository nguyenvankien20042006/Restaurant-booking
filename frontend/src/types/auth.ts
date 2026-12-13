export const roleLabels = {
  CUSTOMER: 'Khách hàng',
  RECEPTIONIST: 'Lễ tân',
  ADMIN: 'Quản trị viên',
} as const

export const statusLabels = {
  ACTIVE: 'Đang hoạt động',
  LOCKED: 'Đã khóa',
} as const

export type UserRole = keyof typeof roleLabels
export type AccountStatus = keyof typeof statusLabels
export type Language = 'vi' | 'en'

export type User = {
  id: number
  email: string
  fullName: string
  phone: string
  preferredLanguage: Language
  role: UserRole
  status: AccountStatus
}

export type AuthResponse = { token: string; tokenType: 'Bearer'; expiresIn: number; user: User }
export type LoginInput = { email: string; password: string }
export type CreateReceptionistInput = LoginInput & { fullName: string; phone: string }
export type RegisterInput = CreateReceptionistInput & { confirmPassword: string }
export type ProfileInput = Pick<User, 'fullName' | 'phone' | 'preferredLanguage'>
