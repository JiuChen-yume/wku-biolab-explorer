import { Router, type ErrorRequestHandler, type RequestHandler } from 'express';
import type { Pool, ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const isLanguage = (value: unknown): value is 'en-US' | 'zh-CN' => value === 'en-US' || value === 'zh-CN';
const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
const optionalText = (value: unknown) => value == null || typeof value === 'string';

function positiveId(value: unknown): number | undefined {
  if (typeof value === 'string' && !/^[1-9]\d*$/.test(value)) return undefined;
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isInteger(number) && number > 0 && number <= 2147483647
    ? number : undefined;
}

function validImageUrl(value: string) {
  if (!value || Array.from(value).length > 500 || /[\u0000-\u0020\\]/.test(value)) return false;
  if (value.startsWith('/')) return !value.startsWith('//');
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password;
  } catch {
    return false;
  }
}

export function equipmentManagementRouter(pool: Pool) {
  const router = Router();

  const saveEquipment: RequestHandler = async (req, res, next) => {
    const editing = req.params.id !== undefined;
    const id = positiveId(req.params.id);
    const { imageUrl, lang, name, purpose, usageScenario, precautions } = req.body ?? {};
    if (editing && !id) return res.status(400).json({ message: 'Invalid equipment ID.' });
    if (!validImageUrl(text(imageUrl))) {
      return res.status(400).json({ message: 'Enter a valid image path or HTTP(S) URL of at most 500 characters.' });
    }
    if (!isLanguage(lang) || !text(name) || Array.from(text(name)).length > 100 ||
        ![purpose, usageScenario, precautions].every(optionalText)) {
      return res.status(400).json({ message: 'Choose a valid language and enter a name of up to 100 characters.' });
    }

    try {
      const connection = await pool.getConnection();
      try {
        await connection.beginTransaction();
        let equipmentId: number;
        if (id !== undefined) {
          const [existing] = await connection.execute<RowDataPacket[]>('SELECT id FROM equipment WHERE id = ? FOR UPDATE', [id]);
          if (existing.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Equipment not found.' });
          }
          await connection.execute('UPDATE equipment SET image_url = ? WHERE id = ?', [text(imageUrl), id]);
          equipmentId = id;
        } else {
          const [result] = await connection.execute<ResultSetHeader>('INSERT INTO equipment (image_url) VALUES (?)', [text(imageUrl)]);
          equipmentId = result.insertId;
        }

        const translation = [text(name), text(purpose) || null, text(usageScenario) || null, text(precautions) || null];
        await connection.execute(
          `INSERT INTO equipment_translations (equipment_id, language_code, name, purpose, usage_scenario, precautions)
           VALUES (?, ?, ?, ?, ?, ?) AS incoming
           ON DUPLICATE KEY UPDATE name = incoming.name, purpose = incoming.purpose,
               usage_scenario = incoming.usage_scenario, precautions = incoming.precautions`,
          [equipmentId, lang, ...translation]
        );
        await connection.commit();
        res.status(editing ? 200 : 201).json({ id: equipmentId });
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      next(error);
    }
  };

  router.post('/', saveEquipment);
  router.patch('/:id', saveEquipment);

  router.delete('/:id', async (req, res, next) => {
    const id = positiveId(req.params.id);
    if (!id) return res.status(400).json({ message: 'Invalid equipment ID.' });
    try {
      const [result] = await pool.execute<ResultSetHeader>('DELETE FROM equipment WHERE id = ?', [id]);
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Equipment not found.' });
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  const saveStep: RequestHandler = async (req, res, next) => {
    const equipmentId = positiveId(req.params.id);
    const editing = req.params.stepId !== undefined;
    const stepId = positiveId(req.params.stepId);
    const { lang, stepOrder, description, tip } = req.body ?? {};
    const order = positiveId(stepOrder);
    if (!equipmentId || (editing && !stepId)) return res.status(400).json({ message: 'Invalid equipment or step ID.' });
    if (!isLanguage(lang) || !order || !text(description) || !optionalText(tip)) {
      return res.status(400).json({ message: 'Enter a valid language, positive step number, and description.' });
    }

    try {
      if (stepId !== undefined) {
        const [result] = await pool.execute<ResultSetHeader>(
          `UPDATE operation_steps SET step_order = ?, description = ?, tip = ?
           WHERE equipment_id = ? AND id = ? AND language_code = ?`,
          [order, text(description), text(tip) || null, equipmentId, stepId, lang]
        );
        if (result.affectedRows === 0) return res.status(404).json({ message: 'Operation step not found.' });
        res.json({ id: stepId });
        return;
      }

      const [result] = await pool.execute<ResultSetHeader>(
        'INSERT INTO operation_steps (equipment_id, language_code, step_order, description, tip) VALUES (?, ?, ?, ?, ?)',
        [equipmentId, lang, order, text(description), text(tip) || null]
      );
      res.status(201).json({ id: result.insertId });
    } catch (error) {
      next(error);
    }
  };

  router.post('/:id/steps', saveStep);
  router.patch('/:id/steps/:stepId', saveStep);

  router.delete('/:id/steps/:stepId', async (req, res, next) => {
    const equipmentId = positiveId(req.params.id);
    const stepId = positiveId(req.params.stepId);
    if (!equipmentId || !stepId) return res.status(400).json({ message: 'Invalid equipment or step ID.' });
    try {
      const [result] = await pool.execute<ResultSetHeader>(
        'DELETE FROM operation_steps WHERE equipment_id = ? AND id = ?', [equipmentId, stepId]
      );
      if (result.affectedRows === 0) return res.status(404).json({ message: 'Operation step not found.' });
      res.sendStatus(204);
    } catch (error) {
      next(error);
    }
  });

  const handleError: ErrorRequestHandler = (error, req, res, _next) => {
    if (error.code === 'ER_DUP_ENTRY') {
      const message = req.params.stepId !== undefined || req.path.includes('/steps')
        ? 'This step number is already used for the selected language.' : 'This image URL is already used by another device.';
      res.status(409).json({ message });
    } else if (error.code === 'ER_NO_REFERENCED_ROW_2') {
      res.status(404).json({ message: 'Equipment not found.' });
    } else {
      console.error('Unable to change equipment:', error.code ?? error.name);
      res.status(500).json({ message: 'Unable to save this change. Please try again.' });
    }
  };
  router.use(handleError);
  return router;
}
