import { Link } from 'react-router'
import type { UserRole } from '../../types/auth'
import { getRolePortalCards, resolveRoleLinkTarget, type RolePortalKey } from '../../utils/rolePortal'

function RoleIcon({ role }: { role: RolePortalKey }) {
  if (role === 'CUSTOMER') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    )
  }
  if (role === 'RECEPTIONIST') {
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 19h16" />
        <path d="M6 15a6 6 0 0 1 12 0" />
        <path d="M12 6v3" />
        <path d="M10 6h4" />
      </svg>
    )
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
    </svg>
  )
}

export function RolePortalSection({ currentRole }: { currentRole?: UserRole }) {
  const cards = getRolePortalCards(currentRole)

  return (
    <section className="role-portal" aria-labelledby="role-portal-title">
      <div className="role-portal-heading">
        <h2 id="role-portal-title">Lối vào theo vai trò</h2>
        <p>Chọn khu vực phù hợp với nhu cầu sử dụng của bạn tại Nhà hàng Mộc.</p>
      </div>
      <div className="role-portal-grid">
        {cards.map((card) => {
          const primaryTarget = resolveRoleLinkTarget(card.primaryCta, currentRole)
          const isCurrent =
            (card.key === 'CUSTOMER' && (!currentRole || currentRole === 'CUSTOMER'))
            || (card.key === 'RECEPTIONIST' && (currentRole === 'RECEPTIONIST' || currentRole === 'ADMIN'))
            || (card.key === 'ADMIN' && currentRole === 'ADMIN')

          return (
            <article key={card.key} className="account-card role-card">
              <div className="role-card-head">
                <span className="role-card-icon">
                  <RoleIcon role={card.key} />
                </span>
                <span className={`role-card-badge${isCurrent ? ' role-card-badge--active' : ''}`}>
                  {card.badge}
                </span>
              </div>
              <h3>{card.title}</h3>
              <p className="role-card-summary">{card.summary}</p>
              <ul className="role-card-links">
                {card.links.map((link) => {
                  const target = resolveRoleLinkTarget(link, currentRole)
                  return (
                    <li key={link.to}>
                      <Link to={target.to} state={target.state}>
                        <span>{link.label}</span>
                        <span aria-hidden="true">→</span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
              <Link
                className={`account-button${card.key === 'CUSTOMER' ? ' account-button--primary' : ''} role-card-cta`}
                to={primaryTarget.to}
                state={primaryTarget.state}
              >
                {card.primaryCta.label}
              </Link>
            </article>
          )
        })}
      </div>
    </section>
  )
}
