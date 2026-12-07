-- Device details for the optical microscope. Change the ID to inspect another device.
SELECT
    s.equipment_id,
    s.language_code,
    t.name AS equipment_name,
    s.step_order,
    s.description,
    s.tip
FROM wku_biolab_cps3740.operation_steps AS s
LEFT JOIN wku_biolab_cps3740.equipment_translations AS t
    ON t.equipment_id = s.equipment_id
   AND t.language_code = s.language_code
WHERE s.equipment_id = 1
ORDER BY s.language_code, s.step_order;

-- Report equipment and language pairs with missing steps or gaps in numbering.
SELECT
    e.id AS equipment_id,
    languages.language_code,
    COUNT(s.id) AS step_count,
    MIN(s.step_order) AS first_step,
    MAX(s.step_order) AS last_step
FROM wku_biolab_cps3740.equipment AS e
CROSS JOIN (
    SELECT 'en-US' AS language_code
    UNION ALL
    SELECT 'zh-CN'
) AS languages
LEFT JOIN wku_biolab_cps3740.operation_steps AS s
    ON s.equipment_id = e.id
   AND s.language_code = languages.language_code
GROUP BY e.id, languages.language_code
HAVING COUNT(s.id) = 0
    OR MIN(s.step_order) <> 1
    OR MAX(s.step_order) <> COUNT(s.id)
ORDER BY e.id, languages.language_code;
