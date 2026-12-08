# WKU BioLab Explorer

## Run locally

Install Node.js and MySQL 8.4, then run `npm ci`. In MySQL Workbench or the MySQL CLI, create and select a database. Use a new database for the course demonstration so the current table definitions are installed.

```sql
CREATE DATABASE wku_biolab_cps3740 CHARACTER SET utf8mb4;
USE wku_biolab_cps3740;
```

1. Execute `database/wku_lab_equipment.sql` to create all six tables and load the catalog.
2. Execute `database/penny_demo_data.sql` to add the fictional student and quiz records.
3. Execute `database/penny_integrity.sql` to inspect row totals, foreign keys and record consistency. Execute `database/penny_queries.sql` to run the four course queries.
4. Execute `database/quiz_attempts_report_view.sql` and `database/equipment_report_view.sql` to install the MySQL views used by Reports.
5. Execute `database/equipment_step_summary_cursor.sql` and `database/operation_steps_description_trigger.sql` to install the cursor procedure and the operation-step update trigger.
6. Copy `.env.example` to `.env`. Set `DB_NAME` to the database you selected, enter your MySQL connection settings and choose a random `JWT_SECRET`.
7. Run `npm run api` and `npm run dev` in separate terminals, then open the local Vite URL.

The schema file uses `CREATE TABLE IF NOT EXISTS`. Existing databases keep their original table definitions when this file is rerun.

Run `database/nested_latest_quiz_attempt.sql` in the selected schema to see each student's most recent attempt. The cursor script also runs `CALL equipment_step_summary()` to show catalog totals and missing steps.

## Student and quiz record forms

The records pages are available to the operator configured by `BIOLAB_ADMIN_STUDENT_ID` and `BIOLAB_ADMIN_STUDENT_NUMBER` in `.env`. Register a trusted account before configuring it. For the local demonstration database, the fictional account `demo-penny-001` can be used with the password shown in the demo SQL. Select the account ID from MySQL and restart the API after editing `.env`.

```sql
SELECT id, student_number
FROM students
WHERE student_number = 'demo-penny-001';
```

- `/manage/students` lists and searches student records. The operator can edit a student's display name.
- `/manage/quiz-attempts` lists recorded assessments, supports student and category filters, and lets the operator remove an invalid attempt with its answer rows.
- Each quiz attempt opens a details page with the recorded score and individual answers. `/manage/quiz-answers` also lists answers across all attempts.
- `/manage/equipment-translations` lists localized records and lets the operator edit one translation at a time.
- `/manage/reports` shows the Quiz Attempts Report with one row per attempt, including the stored score and the counts of recorded and correct answers.
- `/manage/reports/equipment` shows English and Chinese step counts for each device and flags missing languages or gaps in step numbering.
- Student registration creates accounts. Taking a quiz creates the attempt and its answer rows through the existing submission flow.

See [the editable ERD](docs/WKU_BioLab_ERD.drawio) for the table definitions and relationships.

## Login and Security Notes

The app opens on the main page. Selecting a student area or choosing **Log in** opens the standalone login page at `/login`.

Security protections added:

- Passwords are stored with `bcrypt` instead of plain text or fast SHA256 hashes.
- Login and registration endpoints are rate-limited to reduce brute-force attacks.
- The API signs a JWT token after login, and quiz history endpoints require `Authorization: Bearer <token>`.
- Students can only read or save quiz attempts for their own account.
- Helmet adds common HTTP security headers, and Express JSON body size is limited.

Before deployment, set a long random `JWT_SECRET` in `.env`.
