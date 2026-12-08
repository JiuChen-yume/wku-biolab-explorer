-- Run in the BioLab demonstration database after creating the six base tables.
-- One row per device. Step numbers are positive and unique per device and language.
-- A gap is an absent number from 1 through the highest recorded step number.
CREATE OR REPLACE SQL SECURITY INVOKER VIEW equipment_report AS
SELECT
    e.id AS equipment_id,
    en_translation.name AS english_name,
    zh_translation.name AS chinese_name,
    COUNT(CASE WHEN o.language_code = 'en-US' THEN 1 END) AS english_step_count,
    COUNT(CASE WHEN o.language_code = 'zh-CN' THEN 1 END) AS chinese_step_count,
    COALESCE(MAX(CASE WHEN o.language_code = 'en-US' THEN o.step_order END), 0)
        - COUNT(CASE WHEN o.language_code = 'en-US' THEN 1 END) AS english_numbering_gap_count,
    COALESCE(MAX(CASE WHEN o.language_code = 'zh-CN' THEN o.step_order END), 0)
        - COUNT(CASE WHEN o.language_code = 'zh-CN' THEN 1 END) AS chinese_numbering_gap_count
FROM equipment AS e
LEFT JOIN equipment_translations AS en_translation
    ON en_translation.equipment_id = e.id AND en_translation.language_code = 'en-US'
LEFT JOIN equipment_translations AS zh_translation
    ON zh_translation.equipment_id = e.id AND zh_translation.language_code = 'zh-CN'
LEFT JOIN operation_steps AS o
    ON o.equipment_id = e.id AND o.language_code IN ('en-US', 'zh-CN')
GROUP BY e.id, en_translation.name, zh_translation.name;
