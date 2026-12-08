-- Run in the BioLab demonstration database after creating the six base tables.
-- One row per attempt, including attempts that have no recorded answers.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW quiz_attempts_report AS
SELECT
    a.id AS attempt_id,
    s.student_number,
    s.name AS student_name,
    a.quiz_type,
    a.score,
    a.total_questions,
    COUNT(q.id) AS recorded_answer_count,
    COUNT(CASE WHEN q.is_correct = 1 THEN 1 END) AS recorded_correct_count,
    a.submitted_at
FROM quiz_attempts AS a
JOIN students AS s ON s.id = a.student_id
LEFT JOIN quiz_answers AS q ON q.attempt_id = a.id
GROUP BY a.id, s.student_number, s.name, a.quiz_type, a.score, a.total_questions, a.submitted_at;
