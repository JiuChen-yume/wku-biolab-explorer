-- Fictional records for the CPS3740 local demonstration.
-- Login for demo-penny-001 only: BioLabDemo2026!
START TRANSACTION;

INSERT INTO students (student_number, name, password_hash) VALUES
('demo-penny-001', 'Avery Chen', '$2b$12$fdiSdfxf0SXSp/KpgRXEPuagcWyRoORI31V84OkGSDQEUcIKPpEY2'),
('demo-penny-002', 'Blair Chen', '$2b$12$.shrqg8Lb7E/zZzl5gTg..S1z5ox.UFPNBk1A/kTpqC4T/Z6eM.t2'),
('demo-penny-003', 'Casey Rivera', '$2b$12$tiAf/T2GxyApdLPz.DWjG.5uUgZkXY1Tsy9AwqoHlrwfnwX0uctmO'),
('demo-penny-004', 'Drew Park', '$2b$12$.gfXBmeRhWK7b9QEAJ9Hx.Z2F1lWRf01SLQldS5e6n4csxEqfWY8K')
ON DUPLICATE KEY UPDATE student_number = students.student_number;

INSERT INTO quiz_attempts (student_id, attempt_ref, quiz_type, score, total_questions, submitted_at)
SELECT s.id, d.attempt_ref, d.quiz_type, d.score, 5, d.submitted_at
FROM students AS s
JOIN (
    SELECT 'demo-penny-001' AS student_number, '37400000-0000-4000-8000-000000000001' AS attempt_ref,
           'safety' AS quiz_type, 4 AS score, '2026-11-16 10:00:00' AS submitted_at
    UNION ALL SELECT 'demo-penny-001', '37400000-0000-4000-8000-000000000002', 'equipment', 5, '2026-11-17 10:00:00'
    UNION ALL SELECT 'demo-penny-002', '37400000-0000-4000-8000-000000000003', 'safety', 3, '2026-11-18 10:00:00'
    UNION ALL SELECT 'demo-penny-003', '37400000-0000-4000-8000-000000000004', 'molecular', 2, '2026-11-19 10:00:00'
) AS d ON s.student_number = d.student_number
ON DUPLICATE KEY UPDATE attempt_ref = quiz_attempts.attempt_ref;

INSERT INTO quiz_answers (attempt_id, question_id, selected_answer, is_correct)
SELECT a.id,
       CONCAT(a.quiz_type, '-', q.question_no),
       CASE
           WHEN a.quiz_type = 'equipment' AND q.question_no = 1 THEN 1
           WHEN q.question_no <= a.score THEN 0
           ELSE 1
       END,
       q.question_no <= a.score
FROM quiz_attempts AS a
CROSS JOIN (
    SELECT 1 AS question_no UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
) AS q
WHERE a.attempt_ref IN (
    '37400000-0000-4000-8000-000000000001', '37400000-0000-4000-8000-000000000002',
    '37400000-0000-4000-8000-000000000003', '37400000-0000-4000-8000-000000000004'
)
ON DUPLICATE KEY UPDATE question_id = quiz_answers.question_id;

COMMIT;
