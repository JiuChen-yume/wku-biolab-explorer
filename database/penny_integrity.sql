-- The demo should contain at least three rows in each table.
SELECT 'students' AS table_name, COUNT(*) AS row_count FROM students
UNION ALL SELECT 'quiz_attempts', COUNT(*) FROM quiz_attempts
UNION ALL SELECT 'quiz_answers', COUNT(*) FROM quiz_answers
UNION ALL SELECT 'equipment', COUNT(*) FROM equipment
UNION ALL SELECT 'equipment_translations', COUNT(*) FROM equipment_translations
UNION ALL SELECT 'operation_steps', COUNT(*) FROM operation_steps;

-- The relationship inventory should show four foreign keys.
SELECT table_name, column_name, referenced_table_name, referenced_column_name
FROM information_schema.key_column_usage
WHERE table_schema = DATABASE() AND referenced_table_name IS NOT NULL
ORDER BY table_name;

-- Zero rows means there are no orphan rows in any of the four relationships.
SELECT 'quiz_attempts' AS child_table, a.id
FROM quiz_attempts AS a LEFT JOIN students AS s ON s.id = a.student_id WHERE s.id IS NULL
UNION ALL
SELECT 'quiz_answers', q.id
FROM quiz_answers AS q LEFT JOIN quiz_attempts AS a ON a.id = q.attempt_id WHERE a.id IS NULL
UNION ALL
SELECT 'equipment_translations', t.id
FROM equipment_translations AS t LEFT JOIN equipment AS e ON e.id = t.equipment_id WHERE e.id IS NULL
UNION ALL
SELECT 'operation_steps', o.id
FROM operation_steps AS o LEFT JOIN equipment AS e ON e.id = o.equipment_id WHERE e.id IS NULL;

-- Zero rows means the seeded attempts agree with their answer details.
SELECT a.attempt_ref, a.total_questions, COUNT(q.id) AS answer_count,
       a.score, COALESCE(SUM(q.is_correct), 0) AS correct_count
FROM quiz_attempts AS a
LEFT JOIN quiz_answers AS q ON q.attempt_id = a.id
WHERE a.attempt_ref IN (
    '37400000-0000-4000-8000-000000000001', '37400000-0000-4000-8000-000000000002',
    '37400000-0000-4000-8000-000000000003', '37400000-0000-4000-8000-000000000004'
)
GROUP BY a.id, a.attempt_ref, a.total_questions, a.score
HAVING answer_count <> a.total_questions OR correct_count <> a.score;
