-- WKU BioLab Explorer: CPS 3740 outer join queries.
-- Run after importing the catalog and Penny's demo data into wku_biolab_cps3740.

-- 1. LEFT OUTER JOIN: Count attempts for every student, including zero attempts.
SELECT
    s.student_number,
    s.name,
    COUNT(a.id) AS attempt_count
FROM wku_biolab_cps3740.students AS s
LEFT OUTER JOIN wku_biolab_cps3740.quiz_attempts AS a
    ON a.student_id = s.id
GROUP BY s.id, s.student_number, s.name
ORDER BY s.student_number;

-- 2. LEFT OUTER JOIN: Compare both display names for every device.
-- A missing translation appears as NULL in its name column.
SELECT
    e.id AS equipment_id,
    en.name AS english_name,
    zh.name AS chinese_name
FROM wku_biolab_cps3740.equipment AS e
LEFT OUTER JOIN wku_biolab_cps3740.equipment_translations AS en
    ON en.equipment_id = e.id AND en.language_code = 'en-US'
LEFT OUTER JOIN wku_biolab_cps3740.equipment_translations AS zh
    ON zh.equipment_id = e.id AND zh.language_code = 'zh-CN'
ORDER BY e.id;

-- 3. RIGHT OUTER JOIN: Count English steps and nonblank tips for every device.
-- The right-hand equipment table retains devices with no English steps.
SELECT
    e.id AS equipment_id,
    COUNT(o.id) AS english_step_count,
    COUNT(NULLIF(TRIM(o.tip), '')) AS english_steps_with_tips
FROM wku_biolab_cps3740.operation_steps AS o
RIGHT OUTER JOIN wku_biolab_cps3740.equipment AS e
    ON o.equipment_id = e.id AND o.language_code = 'en-US'
GROUP BY e.id
ORDER BY e.id;

-- 4. LEFT OUTER JOIN: Compare stored scores with answer records for every attempt.
SELECT
    a.attempt_ref,
    a.quiz_type,
    a.total_questions,
    COUNT(q.id) AS recorded_answers,
    a.score AS stored_score,
    COUNT(CASE WHEN q.is_correct = 1 THEN 1 END) AS recorded_correct_answers
FROM wku_biolab_cps3740.quiz_attempts AS a
LEFT OUTER JOIN wku_biolab_cps3740.quiz_answers AS q
    ON q.attempt_id = a.id
GROUP BY a.id, a.attempt_ref, a.quiz_type, a.total_questions, a.score
ORDER BY a.attempt_ref;

-- 5. FULL OUTER JOIN behavior: Compare participation in safety quizzes with
-- participation in equipment or molecular quizzes. The LEFT JOIN preserves
-- all safety students, then the RIGHT JOIN adds students from the other group only.
WITH safety_students AS (
    SELECT DISTINCT s.id AS student_id, s.student_number, s.name
    FROM wku_biolab_cps3740.students AS s
    JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
    WHERE a.quiz_type = 'safety'
), subject_students AS (
    SELECT DISTINCT s.id AS student_id, s.student_number, s.name
    FROM wku_biolab_cps3740.students AS s
    JOIN wku_biolab_cps3740.quiz_attempts AS a ON a.student_id = s.id
    WHERE a.quiz_type IN ('equipment', 'molecular')
)
SELECT
    safety_student.student_number AS student_number,
    safety_student.name AS name,
    CASE WHEN subject_student.student_id IS NULL THEN 'Safety only' ELSE 'Both' END AS participation
FROM safety_students AS safety_student
LEFT OUTER JOIN subject_students AS subject_student
    ON subject_student.student_id = safety_student.student_id
UNION ALL
SELECT
    subject_student.student_number,
    subject_student.name,
    'Equipment or molecular only' AS participation
FROM safety_students AS safety_student
RIGHT OUTER JOIN subject_students AS subject_student
    ON subject_student.student_id = safety_student.student_id
WHERE safety_student.student_id IS NULL
ORDER BY student_number;
