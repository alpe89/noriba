import type { Course, CourseId } from '../domain/course.ts'

/** I contenuti di un corso si scaricano solo quando servono. */
export const COURSES: { id: CourseId; name: string; native: string; about: string; load: () => Promise<Course> }[] = [
  {
    id: 'ja', name: 'Giapponese', native: '日本語', about: 'Da zero al JLPT N5, parlando dal primo giorno',
    load: () => import('./ja/index.ts').then((m) => m.course),
  },
  {
    id: 'en', name: 'Inglese', native: 'English', about: 'Dal livello A2 al C2, con la grammatica che serve agli italiani',
    load: () => import('./en/index.ts').then((m) => m.course),
  },
]
