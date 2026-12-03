import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import type { Pool, ResultSetHeader } from 'mysql2/promise';

export function studentRecordsRouter(pool: Pool, requireManager: RequestHandler) {
  const router = Router();
  router.use(requireManager);

  router.get('/access', (_req, res) => {
    res.json({ allowed: true });
  });

  router.get('/students', async (_req, res, next) => {
    try {
      const [students] = await pool.query(
        `SELECT id, student_number AS studentNumber, name, created_at AS createdAt
         FROM students ORDER BY student_number, id`
      );
      res.json({ students });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/students/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    if (!Number.isSafeInteger(id) || id <= 0 || !name || Array.from(name).length > 100) {
      return res.status(400).json({ message: 'Enter a valid student name of up to 100 characters.' });
    }

    try {
      const [result] = await pool.execute<ResultSetHeader>(
        'UPDATE students SET name = ? WHERE id = ?',
        [name, id]
      );
      if (!result.affectedRows) {
        return res.status(404).json({ message: 'Student record not found.' });
      }
      res.json({ id, name });
    } catch (error) {
      next(error);
    }
  });

  router.get('/quiz-attempts', async (_req, res, next) => {
    try {
      const [attempts] = await pool.query(
        `SELECT a.id, s.student_number AS studentNumber, s.name,
                a.quiz_type AS quizType, a.score, a.total_questions AS totalQuestions,
                a.submitted_at AS submittedAt
         FROM quiz_attempts AS a
         JOIN students AS s ON s.id = a.student_id
         ORDER BY a.submitted_at DESC, a.id DESC`
      );
      res.json({ attempts });
    } catch (error) {
      next(error);
    }
  });

  router.delete('/quiz-attempts/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid attempt ID.' });
    }

    try {
      const [result] = await pool.execute<ResultSetHeader>(
        'DELETE FROM quiz_attempts WHERE id = ?',
        [id]
      );
      if (!result.affectedRows) {
        return res.status(404).json({ message: 'Quiz attempt not found.' });
      }
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error('Unable to manage student records:', error);
    res.status(500).json({ message: 'Unable to access the records. Please try again.' });
  };
  router.use(handleError);

  return router;
}
