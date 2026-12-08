-- Install equipment_report_view.sql before running this script.
-- Traverse the equipment-report rows and summarize catalog coverage.
DELIMITER $$

CREATE PROCEDURE IF NOT EXISTS equipment_step_summary()
    READS SQL DATA
    SQL SECURITY INVOKER
BEGIN
    DECLARE finished BOOLEAN DEFAULT FALSE;
    DECLARE english_steps BIGINT UNSIGNED;
    DECLARE chinese_steps BIGINT UNSIGNED;
    DECLARE english_gaps BIGINT UNSIGNED;
    DECLARE chinese_gaps BIGINT UNSIGNED;
    DECLARE device_count BIGINT UNSIGNED DEFAULT 0;
    DECLARE total_english_steps BIGINT UNSIGNED DEFAULT 0;
    DECLARE total_chinese_steps BIGINT UNSIGNED DEFAULT 0;
    DECLARE missing_english BIGINT UNSIGNED DEFAULT 0;
    DECLARE missing_chinese BIGINT UNSIGNED DEFAULT 0;
    DECLARE devices_with_gaps BIGINT UNSIGNED DEFAULT 0;

    DECLARE devices CURSOR FOR
        SELECT english_step_count, chinese_step_count,
               english_numbering_gap_count, chinese_numbering_gap_count
        FROM equipment_report
        ORDER BY equipment_id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = TRUE;

    OPEN devices;
    scan_devices: LOOP
        FETCH devices INTO english_steps, chinese_steps, english_gaps, chinese_gaps;
        IF finished THEN
            LEAVE scan_devices;
        END IF;

        SET device_count = device_count + 1;
        SET total_english_steps = total_english_steps + english_steps;
        SET total_chinese_steps = total_chinese_steps + chinese_steps;
        SET missing_english = missing_english + (english_steps = 0);
        SET missing_chinese = missing_chinese + (chinese_steps = 0);
        SET devices_with_gaps = devices_with_gaps + (english_gaps > 0 OR chinese_gaps > 0);
    END LOOP;
    CLOSE devices;

    SELECT device_count AS equipment_count,
           total_english_steps AS english_step_count,
           total_chinese_steps AS chinese_step_count,
           missing_english AS equipment_missing_english_steps,
           missing_chinese AS equipment_missing_chinese_steps,
           devices_with_gaps AS equipment_with_numbering_gaps;
END$$

DELIMITER ;

CALL equipment_step_summary();
