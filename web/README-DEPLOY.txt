PUBLIC SHEETS APP – UPGRADE / DEPLOYMENT

1) Open the existing Google Apps Script project connected to this app.
2) Replace Code.gs with web/Code.gs and replace Index.html with web/Index.html.
3) Save both files.
4) Project Settings > Script Properties must contain:
   DB_ID and DB_URL (keep existing values)
   GITHUB_SYNC_SECRET = exactly the value stored in GitHub secret APPS_SCRIPT_SYNC_SECRET
5) Deploy > Manage deployments > Edit (pencil) > Version: New version > Deploy.
   Web app: Execute as Me; Who has access: Anyone.
   Keep the /exec URL in GitHub secret APPS_SCRIPT_WEB_APP_URL and in Android MainActivity.
6) GitHub repository Settings > Secrets and variables > Actions:
   IMGBB_API_KEY
   APPS_SCRIPT_WEB_APP_URL
   APPS_SCRIPT_SYNC_SECRET
7) Commit .github/workflows/sync-imgbb-secret.yml to main. Then Actions > Sync ImgBB Secret to Apps Script > Run workflow.
8) Open the web app /exec, sign in as Admin. Open Gmail Reminders tab and press Enable / Update Daily Reminder. Google will request authorization for spreadsheet, external requests, and sending mail. Approve using the Google account that owns the Apps Script deployment.
9) Add members with a valid email and due date. Daily trigger sends one reminder per member/day for due date -3 days, due date, and every overdue day. Trigger hour follows Apps Script project timezone.

FEATURES
- Admin-created dynamic forms; each form creates a separate spreadsheet tab with headers.
- Form record create, edit, delete; photo field uploads to ImgBB and replaces/deletes previous ImgBB photo when its delete URL is stored.
- Member directory with profile photo, email, due date and amount; update/delete.
- Daily Gmail reminders and ReminderLog.
- User profile photo upload/replace, existing user approval/login, spreadsheet grid.

IMPORTANT LIMITS / SECURITY
- This is an Apps Script web app, not a full Google Sheets clone. Form fields currently support Text, Number, Date, Email, Long text, Dropdown (stored as text; configure options in a future enhancement), and Photo.
- Gmail is sent by the Google account that authorized the Apps Script trigger. The Admin must authorize it once.
- Apps Script daily triggers run approximately within the selected hour, not at an exact minute.
- ImgBB deletion uses the delete_url returned by ImgBB. If ImgBB does not return a delete URL, the app can replace the displayed image URL but cannot remotely delete that image.
- User account photo is uploaded and can be replaced; deleting the account/photo requires additional admin account management and is not exposed in this version.
- The GitHub sync workflow requires a deployed /exec endpoint and Script Property GITHUB_SYNC_SECRET. Never commit API keys or secret values into source code.
- Preserve your existing DB_ID and DB_URL Script Properties. Back up the spreadsheet before deployment.
