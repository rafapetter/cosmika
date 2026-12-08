'use client'

import * as React from 'react'
import Link from 'next/link'
import type { Route } from 'next'
import { Star } from 'lucide-react'
import { Button, cn } from '@cosmika/ui'
import { useTranslations } from 'next-intl'

import { NAV } from '../nav-items'

type Favorite = { href: string; label: string }
type Context = { pathname: string; items: Favorite[]; toggle: (label: string, href?: string) => void }
const Favorites = React.createContext<Context | null>(null)

export function FavoritesProvider({
  userId,
  accountId,
  pathname,
  children,
}: {
  userId: string
  accountId: string
  pathname: string
  children: React.ReactNode
}) {
  const key = `cosmika.favorites:${userId}:${accountId}`
  const [items, setItems] = React.useState<Favorite[]>([])
  React.useEffect(() => {
    const read = () => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
        setItems(
          Array.isArray(saved)
            ? saved.filter(
                (v): v is Favorite =>
                  typeof v?.href === 'string' &&
                  /^\/(?!\/)/.test(v.href) &&
                  typeof v?.label === 'string'
              )
            : []
        )
      } catch {
        setItems([])
      }
    }
    read()
    window.addEventListener('storage', read)
    return () => window.removeEventListener('storage', read)
  }, [key])
  function toggle(label: string, href = pathname) {
    const next = items.some((v) => v.href === href)
      ? items.filter((v) => v.href !== href)
      : [...items, { href, label }]
    setItems(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
    } catch {
      /* Storage may be unavailable. */
    }
  }
  return <Favorites.Provider value={{ pathname, items, toggle }}>{children}</Favorites.Provider>
}

export function FavoriteButton({ title, href }: { title: React.ReactNode; href?: string }) {
  const ctx = React.useContext(Favorites)
  const t = useTranslations()
  if (!ctx) return null
  const target = href ?? ctx.pathname
  const active = ctx.items.some((v) => v.href === target)
  const item = NAV.filter((v) => target.startsWith(v.href)).sort(
    (a, b) => b.href.length - a.href.length
  )[0]
  const label = typeof title === 'string' ? title : item ? t(item.labelKey) : target
  return (
    <Button
      size="xs"
      variant="ghost"
      aria-label={t(active ? 'recordUi.unfavorite' : 'recordUi.favorite')}
      aria-pressed={active}
      onClick={() => ctx.toggle(label, target)}
      data-testid="page-favorite"
    >
      <Star className={cn('size-4', active && 'fill-current')} />
    </Button>
  )
}

export function FavoriteNav({
  collapsed,
  isAdmin,
  allowed = () => true,
}: {
  collapsed: boolean
  isAdmin: boolean
  /** The role's own rule: a favorite never opens a door the menu keeps shut. */
  allowed?: (href: string) => boolean
}) {
  const ctx = React.useContext(Favorites)
  const t = useTranslations()
  const items =
    ctx?.items.filter((v) =>
      allowed(v.href) &&
      NAV.some((n) => v.href.startsWith(n.href) && (!n.adminOnly || isAdmin))
    ) ?? []
  if (!items.length) return null
  return (
    <section className="mt-3" aria-label={t('recordUi.favorites')}>
      {!collapsed && (
        <h2 className="flex h-7 items-center px-1.5 type-2xs font-semibold text-muted-foreground">
          {t('recordUi.favorites')}
        </h2>
      )}
      <ul className="space-y-0.5">
        {items.map((item) => {
          const Icon = NAV.find((v) => item.href.startsWith(v.href))?.icon ?? Star
          return (
            <li key={item.href}>
              <Link
                href={item.href as Route}
                title={item.label}
                className={cn(
                  'flex h-7 items-center gap-2 rounded-lg px-1.5 type-record font-medium text-muted-foreground hover:bg-foreground/[0.04]',
                  collapsed && 'justify-center',
                  ctx?.pathname === item.href && 'bg-foreground/[0.04] text-foreground'
                )}
              >
                <Icon className="size-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
