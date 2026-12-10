'use client'

// The situation of a conversation as a tag of industry.css: the same pairs of
// fill and text every record screen uses, all above 4.5:1 in both themes.
import { useTranslations } from 'next-intl'
import type { ConversationStatus } from '@cosmika/shared'

import { Tag, type TagColor } from '../../components/records/tag'

const COLOR: Record<ConversationStatus, TagColor> = {
  OPEN: 'blue',
  PENDING: 'yellow',
  RESOLVED: 'green',
}

export function StatusTag({
  status,
  className,
}: {
  status: ConversationStatus
  className?: string
}) {
  const t = useTranslations()
  return (
    <Tag color={COLOR[status]} className={className} data-testid={`status-tag-${status}`}>
      {t(`conversation.${status.toLowerCase() as 'open' | 'pending' | 'resolved'}`)}
    </Tag>
  )
}
