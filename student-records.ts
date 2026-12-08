import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const attemptFields = `a.id, s.student_number AS studentNumber, s.name, a.quiz_type AS quizType,
  a.score, a.total_questions AS totalQuestions, a.submitted_at AS submittedAt`;

interface AttemptWithAnswer extends RowDataPacket {
  id: number;
  studentNumber: string;
  name: string;
  quizType: string;
  score: number;
  totalQuestions: number;
  submittedAt: Date;
  answerId: number | null;
  questionId: string | null;
  selectedAnswer: number | null;
  isCorrect: number | null;
}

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

  router.get('/equipment-translations', async (_req, res, next) => {
    try {
      const [translations] = await pool.query(
        `SELECT id, equipment_id AS equipmentId, language_code AS languageCode, name, purpose,
                usage_scenario AS usageScenario, precautions
         FROM equipment_translations ORDER BY equipment_id, language_code, id`
      );
      res.json({ translations });
    } catch (error) {
      next(error);
    }
  });

  router.patch('/equipment-translations/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    const { name, purpose, usageScenario, precautions } = req.body ?? {};
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    const optionalFields = [purpose, usageScenario, precautions];
    if (!Number.isSafeInteger(id) || id <= 0 || !trimmedName || Array.from(trimmedName).length > 100 ||
        !optionalFields.every(value => value == null || typeof value === 'string')) {
      return res.status(400).json({ message: 'Enter a valid translation name of up to 100 characters.' });
    }
    const [savedPurpose, savedUsage, savedPrecautions] = optionalFields.map(value => value?.trim() || null);

    try {
      const [result] = await pool.execute<ResultSetHeader>(
        'UPDATE equipment_translations SET name = ?, purpose = ?, usage_scenario = ?, precautions = ? WHERE id = ?',
        [trimmedName, savedPurpose, savedUsage, savedPrecautions, id]
      );
      if (!result.affectedRows) return res.status(404).json({ message: 'Equipment translation not found.' });
      res.json({ translation: { id, name: trimmedName, purpose: savedPurpose, usageScenario: savedUsage, precautions: savedPrecautions } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/quiz-attempts', async (_req, res, next) => {
    try {
      const [attempts] = await pool.query(
        `SELECT ${attemptFields}
         FROM quiz_attempts AS a
         JOIN students AS s ON s.id = a.student_id
         ORDER BY a.submitted_at DESC, a.id DESC`
      );
      res.json({ attempts });
    } catch (error) {
      next(error);
    }
  });

  router.get('/quiz-attempts/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ message: 'Invalid attempt ID.' });
    try {
      const [rows] = await pool.execute<AttemptWithAnswer[]>(
        `SELECT ${attemptFields}, q.id AS answerId, q.question_id AS questionId,
                q.selected_answer AS selectedAnswer, q.is_correct AS isCorrect
         FROM quiz_attempts AS a
         JOIN students AS s ON s.id = a.student_id
         LEFT JOIN quiz_answers AS q ON q.attempt_id = a.id
         WHERE a.id = ? ORDER BY q.id`,
        [id]
      );
      const [first] = rows;
      if (!first) return res.status(404).json({ message: 'Quiz attempt not found.' });

      const { studentNumber, name, quizType, score, totalQuestions, submittedAt } = first;
      const answers = rows.flatMap(row => row.answerId === null ? [] : [{
        id: row.answerId, questionId: row.questionId, selectedAnswer: row.selectedAnswer, isCorrect: row.isCorrect,
      }]);
      res.json({ attempt: { id, studentNumber, name, quizType, score, totalQuestions, submittedAt, answers } });
    } catch (error) {
      next(error);
    }
  });

  router.get('/quiz-answers', async (_req, res, next) => {
    try {
      const [answers] = await pool.query(
        `SELECT q.id, q.attempt_id AS attemptId, q.question_id AS questionId,
                q.selected_answer AS selectedAnswer, q.is_correct AS isCorrect,
                s.student_number AS studentNumber, s.name, a.quiz_type AS quizType,
                a.submitted_at AS submittedAt
         FROM quiz_answers AS q
         JOIN quiz_attempts AS a ON a.id = q.attempt_id
         JOIN students AS s ON s.id = a.student_id
         ORDER BY a.submitted_at DESC, a.id DESC, q.id`
      );
      res.json({ answers });
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/quiz-attempts', async (_req, res, next) => {
    try {
      const [report] = await pool.query(
        `SELECT attempt_id AS id, student_number AS studentNumber, student_name AS name,
                quiz_type AS quizType, score, total_questions AS totalQuestions,
                recorded_answer_count AS recordedAnswerCount, recorded_correct_count AS recordedCorrectCount,
                submitted_at AS submittedAt
         FROM quiz_attempts_report
         ORDER BY submitted_at DESC, attempt_id DESC`
      );
      res.json({ report });
    } catch (error) {
      next(error);
    }
  });

  router.get('/reports/equipment', async (_req, res, next) => {
    try {
      const [equipmentReport] = await pool.query(
        `SELECT equipment_id AS id, english_name AS englishName, chinese_name AS chineseName,
                english_step_count AS englishStepCount, chinese_step_count AS chineseStepCount,
                english_numbering_gap_count AS englishNumberingGapCount,
                chinese_numbering_gap_count AS chineseNumberingGapCount
         FROM equipment_report
         ORDER BY equipment_id`
      );
      res.json({ equipmentReport });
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
