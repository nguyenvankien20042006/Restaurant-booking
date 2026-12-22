import { Link } from 'react-router'
import type { UserRole } from '../../types/auth'
import { getRolePortalCards, resolveRoleLinkTarget, type RolePortalKey } from '../../utils/rolePortal'

const ROLE_STYLES: Record<
  RolePortalKey,
  {
    numberPrefix: string
    topBar: string
    iconBox: string
    iconName: string
    badgeCls: string
    linkCls: string
    ctaCls: string
  }
> = {
  CUSTOMER: {
    numberPrefix: '1. ',
    topBar: 'bg-gradient-to-r from-emerald-600 to-teal-500',
    iconBox: 'bg-gradient-to-br from-emerald-600 to-teal-600',
    iconName: 'person',
    badgeCls: 'bg-emerald-100 text-emerald-800',
    linkCls: 'text-emerald-700 hover:underline font-label',
    ctaCls: 'bg-gradient-to-r from-emerald-700 to-teal-600',
  },
  RECEPTIONIST: {
    numberPrefix: '2. ',
    topBar: 'bg-gradient-to-r from-amber-500 to-orange-600',
    iconBox: 'bg-gradient-to-br from-amber-500 to-orange-600',
    iconName: 'support_agent',
    badgeCls: 'bg-amber-100 text-amber-900',
    linkCls: 'text-amber-800 hover:underline font-label',
    ctaCls: 'bg-gradient-to-r from-amber-600 to-orange-600',
  },
  ADMIN: {
    numberPrefix: '3. ',
    topBar: 'bg-gradient-to-r from-rose-700 to-amber-700',
    iconBox: 'bg-gradient-to-br from-rose-700 to-amber-700',
    iconName: 'admin_panel_settings',
    badgeCls: 'bg-rose-100 text-rose-900',
    linkCls: 'text-rose-800 hover:underline font-label',
    ctaCls: 'bg-gradient-to-r from-rose-800 to-amber-700',
  },
}

export function RolePortalSection({ currentRole }: { currentRole?: UserRole }) {
  const cards = getRolePortalCards(currentRole)

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="role-portal-title">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <h2
          id="role-portal-title"
          className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface"
        >
          Ba điểm bắt đầu theo vai trò
        </h2>
        <span className="font-body text-body-sm text-light-on-surface-variant">
          Chạm vào từng vai trò để trải nghiệm đầy đủ luồng nghiệp vụ
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
        {cards.map((card) => {
          const style = ROLE_STYLES[card.key]
          const primaryTarget = resolveRoleLinkTarget(card.primaryCta, currentRole)

          return (
            <article
              key={card.key}
              className="bg-white border border-[#E2D6C3] rounded-2xl overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-0.5 transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`h-2 ${style.topBar}`} />
                <div className="p-gutter-lg flex flex-col gap-gutter-md">
                  <div className="flex items-center justify-between">
                    <span className={`w-12 h-12 rounded-xl ${style.iconBox} text-white flex items-center justify-center shadow-sm`}>
                      <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                        {style.iconName}
                      </span>
                    </span>
                    <span className={`px-3 py-1 rounded-full ${style.badgeCls} font-label text-label-sm`}>
                      {card.badge}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-title text-title-lg text-light-on-surface">
                      {style.numberPrefix}
                      {card.title}
                    </h3>
                    <p className="font-body text-body-md text-light-on-surface-variant mt-1">{card.summary}</p>
                  </div>

                  <ul className="flex flex-col gap-2 text-body-sm border-t border-[#EFE6D8] pt-gutter-md list-none pl-0 m-0">
                    {card.links.map((link) => {
                      const target = resolveRoleLinkTarget(link, currentRole)
                      return (
                        <li key={link.to}>
                          <Link to={target.to} state={target.state} className={style.linkCls}>
                            → {link.label}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </div>

              <div className="px-gutter-lg pb-gutter-lg">
                <Link
                  className={`w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-3 rounded-xl ${style.ctaCls} text-white font-label text-label-lg shadow-sm hover:opacity-95 transition`}
                  to={primaryTarget.to}
                  state={primaryTarget.state}
                >
                  <span>{card.primaryCta.label}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                </Link>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
