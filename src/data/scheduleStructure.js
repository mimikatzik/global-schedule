import COURSES_STRUCTURE from './coursesStructure.json'

export const DAYS = ['\u041f\u043e\u043d\u0435\u0434\u0435\u043b\u044c\u043d\u0438\u043a', '\u0412\u0442\u043e\u0440\u043d\u0438\u043a', '\u0421\u0440\u0435\u0434\u0430', '\u0427\u0435\u0442\u0432\u0435\u0440\u0433', '\u041f\u044f\u0442\u043d\u0438\u0446\u0430', '\u0421\u0443\u0431\u0431\u043e\u0442\u0430']

export const PAIR_TIMES = [
  { start: '08:30', end: '10:05' },
  { start: '10:15', end: '11:50' },
  { start: '12:20', end: '13:55' },
  { start: '14:10', end: '15:20' },
  { start: '15:30', end: '16:40' },
  { start: '16:50', end: '17:40' },
]

export const WEEKS = ['\u041d\u0435\u0434\u0435\u043b\u044f 1', '\u041d\u0435\u0434\u0435\u043b\u044f 2']

export { COURSES_STRUCTURE }

// Одна колонка на (курс, направление, профиль, группа при наличии). subgroupCount — сколько подгрупп в этой колонке (1 или 2).
export function getGroupsForCourse(courseIndex) {
  const course = COURSES_STRUCTURE[courseIndex]
  if (!course) return []
  const result = []
  let colIndex = 0
  for (const dir of course.directions) {
    for (const prof of dir.profiles) {
      const subgroups = prof.subgroups
      const subgroupCounts = prof.subgroupCounts
      if (subgroupCounts) {
        subgroupCounts.forEach((count, groupIdx) => {
          const hasGroups = subgroupCounts.length > 1
          const groupLabelRow4 = hasGroups ? `\u0413\u0440.${groupIdx + 1}` : ''
          const id = hasGroups
            ? `c${course.course}-${dir.shortName}-${prof.shortName}-g${groupIdx + 1}`
            : `c${course.course}-${dir.shortName}-${prof.shortName}`
          result.push({
            id,
            course: course.course,
            courseName: course.courseName,
            directionName: dir.name,
            directionShort: dir.shortName,
            profileName: prof.name,
            profileShort: prof.shortName,
            groupIndex: groupIdx,
            subgroupCount: count,
            groupLabelRow4,
            colIndex: colIndex++,
          })
        })
      } else {
        result.push({
          id: `c${course.course}-${dir.shortName}-${prof.shortName}`,
          course: course.course,
          courseName: course.courseName,
          directionName: dir.name,
          directionShort: dir.shortName,
          profileName: prof.name,
          profileShort: prof.shortName,
          groupIndex: 0,
          subgroupCount: subgroups,
          groupLabelRow4: '',
          colIndex: colIndex++,
        })
      }
    }
  }
  return result
}

export function getAllGroups() {
  return COURSES_STRUCTURE.flatMap((_, i) => getGroupsForCourse(i))
}
