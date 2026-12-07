-- WKU BioLab Explorer: CPS 3740 nested query.
-- Find the equipment with the most English operation steps, including ties.
WITH english_steps_by_equipment AS (
    SELECT equipment_id, COUNT(*) AS english_step_count
    FROM wku_biolab_cps3740.operation_steps
    WHERE language_code = 'en-US'
    GROUP BY equipment_id
)
SELECT
    counts.equipment_id,
    t.name AS equipment_name,
    counts.english_step_count
FROM english_steps_by_equipment AS counts
LEFT JOIN wku_biolab_cps3740.equipment_translations AS t
    ON t.equipment_id = counts.equipment_id
   AND t.language_code = 'en-US'
WHERE counts.english_step_count = (
    SELECT MAX(english_step_count)
    FROM english_steps_by_equipment
)
ORDER BY counts.equipment_id;
