import { Router, type ErrorRequestHandler } from 'express';
import type { Pool, RowDataPacket } from 'mysql2/promise';

interface EquipmentSummaryRow extends RowDataPacket {
  id: number;
  imageUrl: string;
  name: string | null;
  purpose: string | null;
}

interface EquipmentDetailRow extends EquipmentSummaryRow {
  usageScenario: string | null;
  precautions: string | null;
  stepId: number | null;
  stepOrder: number | null;
  description: string | null;
  tip: string | null;
}

export function equipmentRouter(pool: Pool) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    const lang = req.query.lang ?? 'en-US';
    if (lang !== 'en-US' && lang !== 'zh-CN') {
      return res.status(400).json({ message: 'Language must be en-US or zh-CN.' });
    }

    try {
      const [equipment] = await pool.execute<EquipmentSummaryRow[]>(
        `SELECT e.id, e.image_url AS imageUrl, t.name, t.purpose
         FROM equipment AS e
         LEFT JOIN equipment_translations AS t
           ON t.equipment_id = e.id AND t.language_code = ?
         ORDER BY e.id`,
        [lang]
      );

      res.json({ equipment });
    } catch (error) {
      next(error);
    }
  });

  router.get('/:id', async (req, res, next) => {
    const id = Number(req.params.id);
    if (!/^[1-9]\d*$/.test(req.params.id) || id > 2147483647) {
      return res.status(400).json({ message: 'Invalid equipment ID.' });
    }

    const lang = req.query.lang ?? 'en-US';
    if (lang !== 'en-US' && lang !== 'zh-CN') {
      return res.status(400).json({ message: 'Language must be en-US or zh-CN.' });
    }

    try {
      const [rows] = await pool.execute<EquipmentDetailRow[]>(
        `SELECT e.id, e.image_url AS imageUrl, t.name, t.purpose,
                t.usage_scenario AS usageScenario, t.precautions,
                s.id AS stepId, s.step_order AS stepOrder, s.description, s.tip
         FROM equipment AS e
         LEFT JOIN equipment_translations AS t
           ON t.equipment_id = e.id AND t.language_code = ?
         LEFT JOIN operation_steps AS s
           ON s.equipment_id = e.id AND s.language_code = ?
         WHERE e.id = ?
         ORDER BY s.step_order`,
        [lang, lang, id]
      );

      const [detail] = rows;
      if (!detail) {
        return res.status(404).json({ message: 'Equipment not found.' });
      }

      const { imageUrl, name, purpose, usageScenario, precautions } = detail;
      const steps = rows.flatMap(({ stepId, stepOrder, description, tip }) =>
        stepId === null ? [] : [{ id: stepId, stepOrder, description, tip }]
      );

      res.json({ equipment: { id, imageUrl, name, purpose, usageScenario, precautions, steps } });
    } catch (error) {
      next(error);
    }
  });

  const handleError: ErrorRequestHandler = (error, _req, res, _next) => {
    console.error('Unable to read equipment:', error);
    res.status(500).json({ message: 'Unable to read equipment. Please try again.' });
  };
  router.use(handleError);

  return router;
}
