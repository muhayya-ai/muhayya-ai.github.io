export type ProjectTeamMember = {
  arabicName: string
  approvedEnglishName?: string
  specialization: { ar: string; en: string }
  order: number
  profileUrl?: string
  email: string
  linkedin: string
}

export const projectTeam: ProjectTeamMember[] = [
  { arabicName: 'أجوان تركي', specialization: { ar: 'علم البيانات', en: 'Data Science' }, order: 1, email: 'ajwan1alturki@gmail.com', linkedin: 'https://www.linkedin.com/in/ajwan-turki' },
  { arabicName: 'الهنوف الدعدي', specialization: { ar: 'علم البيانات', en: 'Data Science' }, order: 2, email: '', linkedin: '' },
  { arabicName: 'لينه الحميدي', specialization: { ar: 'علم البيانات', en: 'Data Science' }, order: 3, email: '', linkedin: '' },
  { arabicName: 'وجدان الفهمي', specialization: { ar: 'علم البيانات', en: 'Data Science' }, order: 4, email: '', linkedin: '' },
]

export const academicSupervision = {
  arabicName: 'د. دُنيا باداود',
  approvedEnglishName: '',
  institution: { ar: 'جامعة أم القرى', en: 'Umm Al-Qura University' },
}
