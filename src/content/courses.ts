import type { Course, CourseId } from '../domain/course.ts'

/** I contenuti di un corso si scaricano solo quando servono. */
export const COURSES: { id: CourseId; name: string; native: string; about: string; load: () => Promise<Course> }[] = [
  {
    id: 'ja', name: 'Giapponese', native: '日本語', about: 'Da zero al JLPT N5, parlando dal primo giorno',
    load: () => import('./ja/index.ts').then((m) => m.course),
  },
  {
    id: 'en', name: 'Inglese', native: 'English', about: 'Dalle basi da consolidare, livello A2 e B1, verso il C2',
    load: () => import('./en/index.ts').then((m) => m.course),
  },
]
