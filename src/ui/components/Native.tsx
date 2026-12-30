import { useApp } from '../context.ts'

/** La segnaletica è nella lingua che si studia. I contenuti la scrivono in giapponese, qui c'è l'inglese. */
const EN: Record<string, string> = {
  今日: 'Today', 会話: 'Speak', 読解: 'Read', 文法: 'Grammar', 一覧: 'Lists', 設定: 'Settings', 聴解: 'Listen',
  発車: 'Departures', 終点: 'Terminal', 乗換: 'Transfer', 路線図: 'Route map', 例文: 'Examples', 自分: 'You', 相手: 'Partner',
}

export function Native({ children, hidden }: { children: string; hidden?: boolean }) {
  const { course } = useApp()
  return (
    <span lang={course.id} aria-hidden={hidden || undefined}>{course.id === 'en' ? (EN[children] ?? children) : children}</span>
  )
}
