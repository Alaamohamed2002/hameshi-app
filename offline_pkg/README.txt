Hameshi on your laptop (offline)
================================

What is in this folder
  runtime\      the program that runs Hameshi (no install needed)
  app\          Hameshi itself
  data\         your notes live here (hameshi.sqlite3)
  logs\         one file per run, written after every start
  1 - Install.bat          run once
  2 - Start Hameshi.bat    starts Hameshi (the desktop icon runs this)
  3 - Diagnose.bat         if it will not start, run this and send a photo
  4 - Stop Hameshi.bat     stops a Hameshi that is still running
  5 - Open the online copy.bat   opens the online version, no server needed

First time
  1. Extract the whole zip into a new folder (keep every folder together).
  2. Double click "1 - Install.bat" once and wait for it to say it is done.
  3. Double click the Hameshi icon on the desktop.

Every time after that
  Double click the Hameshi icon. A small window titled "Hameshi server"
  opens first - that is the program running; closing it stops Hameshi.
  The Hameshi window itself opens a second later.

Your notes
  They are in data\hameshi.sqlite3. Copy that file to back them up, and copy
  it back into data\ to restore them. Do not delete the data folder.

If Hameshi does not open
  1. Run "3 - Diagnose.bat" - it prints what it finds in the window.
  2. Send Instinct a photo of that window.
  The window from "2 - Start Hameshi.bat" also prints the reason and the last
  lines of the server's own output when it fails.

Moving notes between the online copy and this one
  Online: Settings, then "Import / export", then download the export file.
  Here: Settings, then the import card, choose that file, and everything
  arrives with its title, text, tags, type, workspace and paper style.
  Importing the same file twice does not duplicate anything.

Notes about Windows
  If Windows warns you about a file, choose "More info" then "Run anyway".
  Keep the folder somewhere stable (Desktop or Documents) and do not move
  single files out of it.
