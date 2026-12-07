# Teacher Kiara student portal

Requires Node.js 24. No package installation is needed.

## Preview with sample data

Run `DEMO_MODE=1 node server.mjs` and open port 3000. You can explore the sample dashboard immediately, or open the profile menu to sign in as `sophie@example.com` with password `WelcomeKiara!`. Homework changes made while signed in are saved in the demo database.

## Configure real student access

1. Copy `students.example.json` to `students.json`. Replace the sample entry with one entry per student, keyed by a unique email address. Keep the file private and use stable IDs for assignments and materials.
2. Run `node server.mjs hash` and supply each student's initial password on standard input, then send EOF. Add the generated `salt` and `passwordHash` to that student's entry and share the initial password privately.
3. Enter each student's booking URL, upcoming lesson, lesson counts, homework, and skill scores. Put downloadable text in `content`. For binary files, put the base64 data in `content` and set `encoding` to `base64`.
4. Run `SECURE_COOKIES=1 node server.mjs` behind a TLS-enabled reverse proxy for the portal's domain. Point `STUDENTS_FILE` at the private student file and `DATABASE_PATH` at a persistent SQLite path, if using locations other than the defaults. Back up the student file and database. Restart the server after changing student records.

The portal has no teacher admin interface. The server uses one process and keeps login sessions in memory. Restarting it signs students out. Homework completion persists in SQLite.
