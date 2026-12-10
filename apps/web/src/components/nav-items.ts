import type * as React from 'react'
import {
  Bookmark,
  Bot,
  BookOpenCheck,
  BookOpen,
  Inbox,
  Megaphone,
  MessageSquare,
  PieChart,
  Share2,
  Sparkles,
  Tag,
  Tags,
  Ticket,
  Users,
  Workflow,
} from 'lucide-react'

/**
 * The menu, in one place: the sidebar, the command menu (Cmd+K) and the
 * favorites read the same list, so a screen that exists on one exists on the
 * others.
 */
export type NavKey =
  | 'inbox'
  | 'conversations'
  | 'contacts'
  | 'channels'
  | 'agents'
  | 'teams'
  | 'reports'
  | 'automation'
  | 'flows'
  | 'canned'
  | 'broadcasts'
  | 'labels'
  | 'knowledge'
  | 'tickets'
  | 'assistant'

export type NavItem = {
  key: NavKey
  href: string
  icon: React.ComponentType<{ className?: string }>
  labelKey: string
  /** Hidden from anyone who couldn't use the page anyway. */
  adminOnly?: boolean
}

export const NAV: NavItem[] = [
  { key: 'inbox',         href: '/inbox',         icon: Inbox,         labelKey: 'inbox.title' },
  { key: 'conversations', href: '/conversations', icon: MessageSquare, labelKey: 'conversations.title' },
  { key: 'contacts',      href: '/contacts',      icon: Users,         labelKey: 'contacts.title' },
  { key: 'channels',      href: '/inboxes',       icon: Tag,           labelKey: 'inboxes.title' },
  { key: 'agents',        href: '/agent-bots',    icon: Bot,           labelKey: 'agentBots.title' },
  { key: 'flows',         href: '/flows',         icon: Share2,        labelKey: 'flows.title' },
  { key: 'teams',         href: '/teams',         icon: BookOpenCheck, labelKey: 'teams.title' },
  { key: 'automation',    href: '/automation',    icon: Workflow,      labelKey: 'automation.title' },
  { key: 'canned',        href: '/canned-responses', icon: Bookmark,   labelKey: 'cannedResponses.title' },
  { key: 'broadcasts',    href: '/broadcasts',    icon: Megaphone,     labelKey: 'broadcasts.title' },
  { key: 'labels',        href: '/labels',        icon: Tags,          labelKey: 'labels.title' },
  { key: 'knowledge',     href: '/knowledge-base', icon: BookOpen,     labelKey: 'knowledgeBase.title' },
  { key: 'tickets',       href: '/tickets',       icon: Ticket,        labelKey: 'tickets.title' },
  { key: 'reports',       href: '/reports',       icon: PieChart,      labelKey: 'reports.title' },
  { key: 'assistant',     href: '/assistant',     icon: Sparkles,      labelKey: 'assistant.title', adminOnly: true },
]
