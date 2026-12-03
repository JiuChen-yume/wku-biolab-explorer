-- Q1. IN: List attempts belonging to two quiz categories.
SELECT id, quiz_type, score, total_questions
FROM quiz_attempts
WHERE quiz_type IN ('safety', 'equipment')
ORDER BY id;

-- Q2. BETWEEN: List scores from 3 through 4, including both endpoints.
SELECT id, quiz_type, score, total_questions
FROM quiz_attempts
WHERE score BETWEEN 3 AND 4
ORDER BY score, id;

-- Q3. LIKE: Find surnames ending in Chen.
SELECT id, student_number, name
FROM students
WHERE name LIKE '% Chen'
ORDER BY name, id;

-- Q4. Nested query: List students with an attempt above the overall average.
SELECT s.student_number, s.name
FROM students AS s
WHERE EXISTS (
    SELECT 1
    FROM quiz_attempts AS a
    WHERE a.student_id = s.id
      AND a.score / a.total_questions > (
          SELECT AVG(score / total_questions)
          FROM quiz_attempts
      )
)
ORDER BY s.student_number;
