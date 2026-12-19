import type { UserRole } from '../types/auth.ts'

export type RolePortalKey = 'CUSTOMER' | 'RECEPTIONIST' | 'ADMIN'

export type RolePortalLink = {
  label: string
  to: string
  requiresRoles?: UserRole[]
}

export type RolePortalCard = {
  key: RolePortalKey
  title: string
  summary: string
  badge: string
  primaryCta: RolePortalLink
  links: RolePortalLink[]
}

export function getRolePortalCards(currentRole?: UserRole): RolePortalCard[] {
  const customerActive = !currentRole || currentRole === 'CUSTOMER'
  const staffActive = currentRole === 'RECEPTIONIST' || currentRole === 'ADMIN'
  const adminActive = currentRole === 'ADMIN'

  return [
    {
      key: 'CUSTOMER',
      title: 'Khách hàng',
      summary: 'Xem thực đơn tinh tuyển, lọc dị ứng, kiểm tra bàn theo khu vực và đặt bàn kèm đặt trước món.',
      badge: customerActive ? 'Truy cập ngay' : 'Cổng thực khách',
      primaryCta: { label: 'Đặt bàn ngay', to: '/booking' },
      links: [
        { label: 'Thực đơn công khai', to: '/menu' },
        { label: 'Đặt bàn 4 bước & giỏ món', to: '/booking' },
        { label: 'Khu vực & bàn ăn', to: '/tables' },
        { label: 'Đơn của tôi & sửa món', to: '/reservations', requiresRoles: ['CUSTOMER'] },
      ],
    },
    {
      key: 'RECEPTIONIST',
      title: 'Lễ tân',
      summary: 'Duyệt đơn đặt bàn, điều phối bàn, check-in theo mã/SĐT, theo dõi sơ đồ bàn 30 giây và cập nhật món hết.',
      badge: staffActive ? 'Đang hoạt động' : 'Cần đăng nhập Lễ tân',
      primaryCta: { label: 'Mở quầy lễ tân', to: '/staff', requiresRoles: ['RECEPTIONIST', 'ADMIN'] },
      links: [
        { label: 'Danh sách đơn & xử lý', to: '/staff', requiresRoles: ['RECEPTIONIST', 'ADMIN'] },
        { label: 'Check-in nhanh', to: '/staff/check-in', requiresRoles: ['RECEPTIONIST', 'ADMIN'] },
        { label: 'Sơ đồ bàn trực tiếp', to: '/staff/floor-map', requiresRoles: ['RECEPTIONIST', 'ADMIN'] },
        { label: 'Cập nhật tình trạng món', to: '/staff/menu', requiresRoles: ['RECEPTIONIST', 'ADMIN'] },
      ],
    },
    {
      key: 'ADMIN',
      title: 'Quản lý',
      summary: 'Quản trị tài khoản lễ tân, cấu hình danh mục/món ăn, ẩn hiện thực đơn và tổ chức khu vực bàn ăn.',
      badge: adminActive ? 'Đang hoạt động' : 'Cần đăng nhập Quản trị',
      primaryCta: { label: 'Quản trị hệ thống', to: '/admin/users', requiresRoles: ['ADMIN'] },
      links: [
        { label: 'Tài khoản & tạo lễ tân', to: '/admin/users', requiresRoles: ['ADMIN'] },
        { label: 'Quản lý danh mục & món ăn', to: '/admin/menu', requiresRoles: ['ADMIN'] },
        { label: 'Quản lý khu vực & bàn', to: '/admin/floor', requiresRoles: ['ADMIN'] },
      ],
    },
  ]
}

export function resolveRoleLinkTarget(
  link: RolePortalLink,
  currentRole?: UserRole,
): { to: string; state?: { from: string } } {
  if (!link.requiresRoles?.length) {
    return { to: link.to }
  }
  if (currentRole && link.requiresRoles.includes(currentRole)) {
    return { to: link.to }
  }
  return {
    to: '/login',
    state: { from: link.to },
  }
}
