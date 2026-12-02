# RED · Renewable Energy Division site

Internal portal of the Renewable Energy Division, Market Operations Service, Energy Regulatory Commission.

- **Hosting:** GitHub Pages (this repository, static files only).
- **Data:** Supabase. All records, data sets and uploaded files live in Supabase and are visible only to invited, signed-in users. No division data is stored in this repository.
- **Sign-in:** email link, invited users only (Supabase → Authentication → Users → Invite user).

Files: `index.html` (the portal), `supa.js` (sign-in, data and file storage), `config.js` (Supabase project URL and publishable key), `schema.sql` (database setup).
