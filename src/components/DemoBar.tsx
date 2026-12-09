import { useState } from 'react'
import { demoCurrent, demoSwitchUser } from '../lib/mockSupabase'

export function DemoBar() {
  const [who, setWho] = useState(demoCurrent())
  return (
    <div className="demo-bar">
      <span>Prévia com dados de exemplo · vendo como <strong>{who}</strong></span>
      <button onClick={() => setWho(demoSwitchUser())}>Ver como {who === 'Leticia' ? 'Gabriel' : 'Leticia'}</button>
    </div>
  )
}
