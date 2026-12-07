-- WKU BioLab Explorer: CPS 3740 set operator queries.
-- Run after importing penny_demo_data.sql into wku_biolab_cps3740.

-- 1. UNION: Students who took a safety, equipment, or molecular quiz.
-- A student who appears in both groups is listed once.
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
WHERE a.quiz_type = 'safety'
UNION
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
WHERE a.quiz_type IN ('equipment', 'molecular')
ORDER BY student_number;

-- 2. INTERSECT: Students who took both a safety quiz and an equipment quiz.
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
WHERE a.quiz_type = 'safety'
INTERSECT
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
WHERE a.quiz_type = 'equipment'
ORDER BY student_number;

-- 3. EXCEPT: Registered students who have no recorded quiz attempts.
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
EXCEPT
SELECT s.student_number, s.name
FROM wku_biolab_cps3740.students AS s
JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
ORDER BY student_number;
