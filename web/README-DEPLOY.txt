PUBLIC SHEETS APP — UPGRADE PACKAGE

Included upgrades
- Dynamic form builder: Admin can create forms and fields. A dedicated Google Sheets tab and header row are created automatically for each form.
- Form data create, edit and delete, plus record listing.
- Member management: create, edit, delete; member email, phone, due date, amount and profile photo upload.
- ImgBB image upload from the app, including member profile and custom-form photo fields; key is used only server-side from Apps Script Script Properties.
- Gmail reminders: 3 days before due date, on due date, and daily after due date while the member remains ACTIVE.
- Admin user approval/blocking and existing 50 x 12 quick grid.
- GitHub Actions workflow to sync ImgBB key from GitHub Secrets into Apps Script.

IMPORTANT ONE-TIME SETUP
1. In Apps Script, replace Code.gs and Index.html with the files in /web.
2. Run initializeApp('Admin Name','admin','StrongPassword10+') from the Apps Script editor only if you have not created the database/admin yet. Approve Google permissions.
3. Deploy as Web App: Execute as Me; Who has access: Anyone. After code changes, Manage deployments > Edit > New version > Deploy.
4. Put the exact deployed /exec URL into app/src/main/java/com/yubaraj/publicsheets/MainActivity.java as APP_URL.
5. Rebuild APK through GitHub Actions.

ImgBB GitHub Secrets
Create these repository Actions secrets:
- IMGBB_API_KEY: your ImgBB API key.
- APPS_SCRIPT_WEB_APP_URL: your deployed Apps Script /exec URL.
- APPS_SCRIPT_SYNC_SECRET: a long random secret phrase.

One-time matching Script Property:
- In Apps Script > Project Settings > Script Properties, add GITHUB_SYNC_SECRET with exactly the same value as APPS_SCRIPT_SYNC_SECRET.
- Save. Then run the GitHub Actions workflow “Sync ImgBB Secret to Apps Script” manually, or push the workflow file. It sends the ImgBB key over HTTPS to the Apps Script endpoint, which stores it as the server-side Script Property IMGBB_API_KEY. The key is not written into source files or APK.
- Re-run the sync workflow whenever the ImgBB key changes.

Gmail reminders
- Admin opens Gmail Reminders in the app and enables reminders, selecting the hour.
- The first activation creates a daily Apps Script time trigger and may ask the owner to authorize Gmail/trigger permissions.
- The Google account that owns the Apps Script sends the emails. Ensure the owner account has Gmail enabled.
- The reminder job sends at 3 days before, on the due date, then once each day while overdue. It avoids duplicate messages for the same member/phase/day.

Known scope / honest limitations
- This is an upgraded starter implementation, not a full Google Sheets clone.
- Forms support text, number, date, email, dropdown and photo field types. Records can be created, edited and deleted; photo fields upload to ImgBB and store the returned URL. Replacing/deleting a record does not yet delete the old remote ImgBB image.
- Member profile photo upload/update is supported. User-account profile photo UI and remote ImgBB image deletion are not yet implemented.
- Apps Script and Gmail require owner authorization. A ZIP/APK cannot silently authorize Google or publish the first Apps Script deployment.
- Do not share the /exec URL with untrusted people if you intend the app to be private; registration approval controls app access, but the web app itself is publicly reachable.
