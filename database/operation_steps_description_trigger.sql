-- Reject an edit that would leave an operation-step description blank.
DELIMITER $$

CREATE TRIGGER IF NOT EXISTS operation_steps_require_description_on_update
BEFORE UPDATE ON operation_steps
FOR EACH ROW
BEGIN
    IF NEW.description IS NULL OR NOT REGEXP_LIKE(NEW.description, '[^[:space:]]') THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Operation step description cannot be blank.';
    END IF;
END$$

DELIMITER ;
