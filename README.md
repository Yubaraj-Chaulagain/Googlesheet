# Public Sheets App — Web + Android APK

This package includes:
- Apps Script backend (`Code.gs`) that creates a Google Spreadsheet and its `Users`, `Data`, and `Activity` tabs during the one-time owner setup.
- Mobile-friendly web interface (`Index.html`) with registration, Admin approval, login, and a basic editable grid.
- Android WebView wrapper project with your supplied logo/photo as the launcher icon.
- A separate database/spreadsheet graphic asset (`database_icon.png`).
- GitHub Actions workflow to build an APK and publish it to GitHub Releases.

## Important first-time steps
1. Create a project at https://script.google.com/
2. Paste `web/Code.gs` and add an HTML file named `Index`, then paste `web/Index.html`.
3. In Script Properties add `ADMIN_SETUP_KEY` with a one-time secret.
4. Run `setupAdmin('admin','Main Admin','YourStrongPassword10+','your-one-time-key')` with your own values and authorize Google.
5. Deploy as Web App: Execute as **Me**, access **Anyone**.
6. Copy the deployed `/exec` URL into `APP_URL` in `app/src/main/java/com/yubaraj/publicsheets/MainActivity.java`.
7. Push the project to GitHub. The workflow in `.github/workflows/android-release.yml` builds and publishes the APK.

The APK requires the deployed Web App URL and an internet connection. The ZIP cannot deploy a Google Apps Script project by itself. The included grid is a starter spreadsheet-like editor, not the full native Google Sheets editor.
