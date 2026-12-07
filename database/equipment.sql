-- Bilingual equipment catalog in the local demonstration database.
-- A NULL equipment_name identifies a missing translation.
SELECT
    e.id AS equipment_id,
    e.image_url,
    languages.language_code,
    t.name AS equipment_name,
    t.purpose,
    t.usage_scenario,
    t.precautions
FROM wku_biolab_cps3740.equipment AS e
CROSS JOIN (
    SELECT 'en-US' AS language_code
    UNION ALL
    SELECT 'zh-CN'
) AS languages
LEFT JOIN wku_biolab_cps3740.equipment_translations AS t
    ON t.equipment_id = e.id
   AND t.language_code = languages.language_code
ORDER BY e.id, languages.language_code;
