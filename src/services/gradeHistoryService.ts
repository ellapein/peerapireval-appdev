import { check, supabase, watch } from '../lib/supabase';
import { transmuteToPhGrade } from '../lib/grading';

const toEntry = (r) => ({
  id: String(r.id),
  semester: String(r.semester ?? ''),
  courseCode: String(r.course_code ?? ''),
  gradePercent: Number(r.grade_percent ?? 0),
  phGrade: String(r.ph_grade ?? '3.00'),
  orderIndex: Number(r.order_index ?? 1),
  recordedBy: String(r.user_id ?? ''),
});

async function listEntries(uid) {
  const { data } = check(await supabase.from('grade_history').select('*').eq('user_id', uid));
  return (data ?? [])
    .map(toEntry)
    .sort((a, b) => a.orderIndex - b.orderIndex || a.semester.localeCompare(b.semester));
}

/** LIVE list of a student's recorded previous semester grades, in order. */
export function subscribeStudentGradeHistory(uid, onData, onError) {
  return watch(['grade_history'], () => listEntries(uid), onData, onError);
}

/** CREATE a previous semester grade for the signed-in student. */
export async function addStudentGradeEntry(uid, { semester, courseCode, gradePercent, orderIndex }) {
  const numericGrade = Math.round(Math.min(100, Math.max(0, Number(gradePercent))) * 10) / 10;
  check(
    await supabase.from('grade_history').insert({
      user_id: uid,
      semester: String(semester ?? '').trim().slice(0, 60),
      course_code: String(courseCode ?? '').trim().slice(0, 24),
      grade_percent: numericGrade,
      ph_grade: transmuteToPhGrade(numericGrade).grade,
      order_index: Math.min(100, Math.max(1, Math.round(Number(orderIndex) || 1))),
    }),
  );
}

/** DELETE one of the student's own grade records. */
export async function deleteStudentGradeEntry(uid, entryId) {
  check(await supabase.from('grade_history').delete().eq('id', entryId).eq('user_id', uid));
}
