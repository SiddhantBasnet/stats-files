# stats-files

A static Vercel site for automatically downloading organized statistics notes and exchanging files through question sets A–E.

## Notes archive

`public/statistics-notes.zip` groups matching PDF, XLSX, and SAV files into folders named after each report.

## Supabase setup

1. Create a Supabase project.
2. Run `supabase-setup.sql` in its SQL Editor.
3. Copy the project URL and publishable/anonymous key into `public/config.js`.

The public exchange accepts any file type up to 50 MB per file. Duplicate names are retained using unique stored filenames.

## Vercel deployment

Import `SiddhantBasnet/stats-files`, choose the **Other** framework preset, leave the build command empty, and serve the `public` directory.
