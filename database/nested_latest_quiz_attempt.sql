-- Latest quiz attempt for each student, including students with no attempts.
-- When submission times are equal, the larger attempt ID wins.
SELECT
    s.student_number,
    s.name AS student_name,
    a.id AS attempt_id,
    a.quiz_type,
    a.score,
    a.total_questions,
    a.submitted_at
FROM students AS s
LEFT JOIN quiz_attempts AS a ON a.id = (
    SELECT candidate.id
    FROM quiz_attempts AS candidate
    WHERE candidate.student_id = s.id
    ORDER BY candidate.submitted_at DESC, candidate.id DESC
    LIMIT 1
)
ORDER BY s.student_number;
