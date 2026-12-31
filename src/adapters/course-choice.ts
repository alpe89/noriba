import type { CourseId } from '../domain/course.ts'

const KEY = 'noriba-corso'
const isCourse = (x: unknown): x is CourseId => x === 'ja' || x === 'en'

/** Il corso aperto su questo dispositivo. Un link con ?corso=en lo sceglie da solo. */
export function readCourseChoice(): CourseId | undefined {
  const url = new URL(location.href)
  const asked = url.searchParams.get('corso')
  if (isCourse(asked)) {
    saveCourseChoice(asked)
    url.searchParams.delete('corso')
    history.replaceState(null, '', url)
    return asked
  }
  try {
    const saved = localStorage.getItem(KEY)
    return isCourse(saved) ? saved : undefined
  } catch {
    return undefined
  }
}

export function saveCourseChoice(id: CourseId) {
  try {
    localStorage.setItem(KEY, id)
  } catch {
    // Senza archivio la scelta si ripete alla prossima apertura.
  }
}

/**
 * Ogni corso ha il suo archivio. Il giapponese tiene il nome di sempre, così non si perde niente.
 * `person` separa chi usa lo stesso dispositivo con un altro account.
 */
export const storeName = (id: CourseId, person?: string) =>
  ['noriba', ...(id === 'ja' ? [] : [id]), ...(person ? [person] : [])].join('-')
