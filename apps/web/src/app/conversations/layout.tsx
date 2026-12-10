'use client'

import * as React from 'react'
import { usePathname } from 'next/navigation'

import { ConversationListPane, type ListMode } from './_list-pane'

const MODE_KEY = 'cosmika.conversations-mode'

export default function ConversationsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const [mode, setMode] = React.useState<ListMode>('box')
  React.useEffect(() => {
    try {
      if (localStorage.getItem(MODE_KEY) === 'table') setMode('table')
    } catch {
      /* Storage may be unavailable. */
    }
  }, [])
  const changeMode = (next: ListMode) => {
    setMode(next)
    try {
      localStorage.setItem(MODE_KEY, next)
    } catch {
      /* Storage may be unavailable. */
    }
  }
  const pathname = usePathname() ?? ''
  // Below lg we switch between list and detail: /conversations[?…] shows the
  // list; /conversations/<id> shows the detail, which then has the screen to
  // itself (the menu and the list would leave it 208px at 768). The table
  // takes the whole width; opening a conversation puts the list back in Box.
  const onDetail = /\/conversations\/[^/]+/.test(pathname)
  return (
    <div className="flex h-full min-h-0 flex-1 overflow-hidden">
      <div
        className={`min-w-0 w-full ${mode === 'table' && !onDetail ? 'flex-1' : 'md:w-auto md:flex-none'} ${
          onDetail ? 'hidden lg:flex' : 'flex'
        }`}
      >
        <ConversationListPane mode={onDetail ? 'box' : mode} onModeChange={changeMode} />
      </div>
      <div
        className={`min-w-0 flex-1 overflow-hidden ${
          onDetail ? 'flex' : mode === 'table' ? 'hidden' : 'hidden md:flex'
        }`}
      >
        {children}
      </div>
    </div>
  )
}
