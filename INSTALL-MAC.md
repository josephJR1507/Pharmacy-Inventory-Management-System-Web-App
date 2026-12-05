# Woodwards Pharmacy on a MacBook

This sets up the app on the MacBook that stays in the pharmacy. You do it once. After that, turn on the Mac, sign in, and open **Woodwards Pharmacy** on the Desktop.

The app and its data stay on this Mac. Sales work without internet. Internet is needed only to install and update.

## Part 1: Install (once, about 20 minutes)

**1. Install Node.js.** Go to <https://nodejs.org>, download the **LTS** installer for macOS, open it and follow the steps.

**2. Download the app.** Open **Terminal** (press `Command` + `Space`, type `Terminal`, press `Return`). Paste this line and press `Return`:

```bash
cd ~ && git clone https://github.com/josephJR1507/Pharmacy-Inventory-Management-System-Web-App.git woodwards-pharmacy
```

If the Mac offers to install **command line developer tools**, click **Install**, wait for it to finish, then paste the line again.

Keep the folder where it is. Automatic start does not work if you move it to Desktop, Documents or Downloads.

**3. Run setup.** Paste this and press `Return`:

```bash
bash ~/woodwards-pharmacy/mac/setup.command
```

When asked, type the **owner's email** and a **password**: at least 8 characters with an uppercase letter, a lowercase letter and a number. Nothing appears while you type the password. That is normal.

Write the password down and store it somewhere safe. There is no "forgot password" option for the owner.

When setup finishes, the app opens in the browser. If macOS asks whether to allow incoming connections for **node**, click **Allow** if other devices in the shop will use the app. If macOS says a background item was added, leave it turned on.

## Part 2: Settings on the Mac

Menu names can differ slightly between macOS versions.

- Keep the Mac **plugged in** with the **lid open**.
- In **System Settings > Battery > Options**, turn on **Prevent automatic sleeping on power adapter when the display is off**.
- Keep a password on the Mac's own user account.

## Daily use

1. Turn on the Mac and sign in.
2. Wait about a minute.
3. Double-click **Woodwards Pharmacy** on the Desktop.
4. Sign in with your staff account.

Closing the browser does not stop the app. When the Mac is off or asleep, nobody can use it. Your data stays saved.

Give each staff member their own account under **Staff accounts**. Anyone can change their own password from the menu under their name.

## Other devices in the shop

Connect the device to the same Wi-Fi and open the address that setup printed. It looks like `http://your-mac-name.local:3000`.

If that does not open, use the Mac's number address instead (**System Settings > Wi-Fi > Details**), for example `http://192.168.1.20:3000`.

- Use a Wi-Fi that **only staff** can join. Do not use the customers' Wi-Fi. The connection inside the shop is not encrypted.
- Do not forward this port on the router or otherwise open it to the internet.

## Backups

The app saves a copy of the data when you sign in to the Mac, and at 1 PM and 8 PM. Copies are in `woodwards-pharmacy/backups`. The newest 60 automatic copies are kept.

**A copy on the same Mac is lost if the Mac is lost or broken.** Set up a second copy on a USB drive or a cloud folder:

1. In Terminal, run `open -e ~/woodwards-pharmacy/.env`
2. Put the folder's full path between the quotes, for example `BACKUP_COPY_DIR="/Volumes/PHARMACY-USB"`
3. Save, then double-click `backup-now.command` (in `woodwards-pharmacy/mac`).
4. Open the folder and check that a new file is there. Check again the next day, because macOS may block automatic copies to some folders.

Do not share or post the `.env` file. It holds the app's secret key.

## Other tasks

Double-click these in the `woodwards-pharmacy/mac` folder:

| File | What it does |
|---|---|
| `start.command` | Starts the app and opens it |
| `stop.command` | Stops the app until the next sign-in |
| `backup-now.command` | Saves a copy of the data now |
| `restore.command` | Replaces the data with an earlier copy. Anything entered after that copy is removed |
| `update.command` | Downloads and installs the newest version. Needs internet. Do this outside selling hours |
| `remove-autostart.command` | Turns off automatic start and automatic backups |

If double-clicking is blocked, open Terminal and run, for example, `bash ~/woodwards-pharmacy/mac/start.command`.

## If something goes wrong

| Problem | Try this |
|---|---|
| The page does not open | Wait a minute, then double-click `start.command` |
| It still does not open | Restart the Mac. If that fails, send the file `~/Library/Logs/woodwards-pharmacy.log` to whoever supports the app |
| Other devices cannot connect | Check they are on the same Wi-Fi, the Mac is awake, and try the number address |
| Setup stopped with an error | Check the internet connection and run setup again. It does not erase existing data |

## Before relying on it

- [ ] Restart the Mac and confirm the app opens by itself after you sign in.
- [ ] Enter one test product, receive stock, and make a test sale.
- [ ] Run `backup-now.command`, then practice `restore.command` once.
- [ ] Confirm the second backup copy is arriving.
- [ ] Decide how to record sales if the Mac stops working.
