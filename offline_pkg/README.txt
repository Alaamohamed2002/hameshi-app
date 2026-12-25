Hameshi - offline copy for Windows
==================================

What is in this folder
----------------------
1 - Install.bat        one time: makes the Hameshi icon on your desktop
2 - Start Hameshi.bat  opens Hameshi (the app window)
Hameshi.ico            the icon
mklnk.ps1 / mklnk.vbs  the little scripts the install uses to make the icon
runtime\               the Python runtime and its libraries, bundled, nothing to install
app\                   the Hameshi program itself
data\                  your notes and your account, in hameshi.sqlite3

How to use it
-------------
1. Open this folder and double click "1 - Install.bat" once.
   If Windows warns you about the file, click "More info" then
   "Run anyway". (Or right click the .bat, Properties, and tick
   "Unblock" at the bottom.)
2. From then on, double click the Hameshi icon on your desktop.
   It also works by double clicking "2 - Start Hameshi.bat".
3. Hameshi keeps running in a small window titled "Hameshi server".
   Closing that window closes Hameshi.
   Hameshi opens in its own window (Edge or Chrome app mode, no address
   bar and no tabs). If neither is installed it opens in the normal
   browser instead, and the small window says so.

This opens the new Hameshi (the /new/ build). If you have an older
Hameshi folder from before, delete it and keep this one only.

If no icon appears on the desktop, make it by hand:
   - right click "2 - Start Hameshi.bat"
   - "Send to" then "Desktop (create shortcut)"
   - on the desktop, right click the shortcut, Properties, Change Icon,
     Browse, and pick Hameshi.ico in this folder.

It works with no internet. Nothing is sent anywhere: the app runs on
this computer and your notes live in data\hameshi.sqlite3.

Your notes and account
----------------------
This copy starts empty: register with any email and password the first
time (they stay on this computer only, they are not the website login).

Keep the whole folder together. If you move it, make the shortcut again
by running "1 - Install.bat" in the new place.

If Hameshi does not open, send Instinct the newest file in the logs
folder next to this file - it says what happened.

Backup: copy data\hameshi.sqlite3 somewhere safe now and then.
