ONE-TIME GOOGLE OWNER SETUP
1. Visit https://script.google.com and create a Standalone project.
2. Paste Code.gs and add an HTML file named Index; paste Index.html.
3. Run initializeApp('Admin Name','admin','YourStrongPassword10+') in Apps Script editor.
4. Approve Google's permission prompt.
5. Deploy > New deployment > Web app; Execute as Me; Who has access: Anyone.
6. Copy the deployed /exec URL into Android MainActivity.java (APP_URL).
After this one-time owner setup, users can register and Admin can approve them in the app.
Google requires the owner to authorize and deploy the first backend. An APK cannot bypass Google's account consent or deploy itself without this step.
