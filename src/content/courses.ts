import type { Course, CourseId } from '../domain/course.ts'

/** I contenuti di un corso si scaricano solo quando servono. */
export const COURSES: { id: CourseId; name: string; load: () => Promise<Course> }[] = [
  { id: 'ja', name: 'Giapponese', load: () => import('./ja/index.ts').then((m) => m.course) },
]
