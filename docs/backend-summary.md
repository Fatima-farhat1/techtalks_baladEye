# BaladEye: summary of the backend work

BaladEye lets residents of Lebanon report broken public infrastructure: potholes, dead streetlights,
overflowing bins, water leaks. Moderators check each report, a municipality fixes the problem, and
the resident can follow it until it is done. This document describes the backend: the part of the
system that stores the data, checks who is allowed to do what, and enforces the rules. It was built
with Next.js and a MongoDB database.

## 1. Foundation
- **API structure (TB-54).** The backend is a set of web addresses (an "API") that the screens call to
  read and save data. Each address only receives the request, checks it, and passes it on to the
  part of the code that does the work. This keeps the rules in one place.
- **Database (TB-55, TB-56).** All data is stored in MongoDB: user accounts, reports, flags, login
  attempts, notifications and translations. Photos are stored in the database too, so nothing is
  lost when the website is redeployed. Each report keeps its whole story in one record: who sent it,
  the decision, the assigned municipality, the repair evidence, the rating and a timeline.
- **Settings (TB-57).** Passwords and connection details are kept outside the code, in environment
  settings. The site refuses to start in production without the secret used to protect logins.
- **Error handling (TB-58).** When something goes wrong, the user gets a short, clear message. Internal
  details are logged for the developers and never shown to users.
- **Test data (TB-59).** One command fills the database with demo accounts and about 30 realistic
  reports, so the team can try every screen.

## 2. Accounts and security
- **Sign-up and login (TB-60, TB-61).** Residents create accounts themselves; admin and municipality
  accounts are created by the team. Three wrong passwords lock that email for five minutes, but only
  from the network the guesses came from, so a stranger can't lock someone else out. Twenty wrong
  passwords in an hour, from anywhere, lock the email for fifteen minutes.
- **Password reset.** A resident who forgot their password gets an email with a link. The link works
  once, for one hour, and choosing a new password signs the account out on every device.
- **Limits.** One network can create 5 accounts an hour, a resident can send 10 reports a day, and
  the contact, misuse, flag and reset forms have similar limits, so nobody can flood the site.
- **Passwords and sessions (TB-62).** Passwords are never stored. Only a scrambled version (a "hash")
  is kept, which can't be turned back into the password. After login, the browser gets a protected
  cookie that page scripts can't read. "Keep me logged in" lasts 30 days, otherwise at most 12 hours.
- **Roles (TB-63).** There are three roles: resident, admin and municipality. Every protected request
  checks the role against the database, so changing your role in the browser gives no extra access.
- **Current user (TB-64).** The site can ask "who is signed in?" and always gets the current answer
  from the database.

## 3. Reports
- **Submitting (TB-73).** The server checks every report again, whatever the screen already checked:
  a known category, a description of 20 to 500 characters, an address, and one photo (JPG or PNG,
  4 MB at most). The server checks that the file really is an image, not just that its name ends in
  .jpg. Nothing is saved if anything is wrong. Every photo is made smaller (at most 1600 pixels wide)
  and cleaned of hidden data such as the GPS position where it was taken.
- **Location (TB-72).** A report must be inside Lebanon. The nearest city is worked out from the map
  position.
- **Filtering (TB-71).** Report lists can be filtered by category and status. The public map can never
  show reports that are still waiting for review or were rejected.
- **Privacy.** The public only sees approved reports, never the name or phone number of the person who
  sent them. A pending report and its photo are visible only to the sender and the admins.

## 4. Moderation
- **Review queue (TB-74).** Admins see new reports, newest first, with everything needed to decide.
- **Approve or reject (TB-75).** Approving publishes the report on the public map. Rejecting needs a
  reason, which the sender can see. If two admins decide at the same moment, only one decision
  counts; the other is told the report was already handled.
- **Assigning (TB-76).** An approved report is assigned to a municipality and moves to "in progress".
- **Checking repairs (TB-83, TB-84).** When a municipality sends a photo of the finished repair, an
  admin approves it, which marks the report "resolved", or rejects it with a reason.
- **Admin console (TB-38).** All admin screens now use the real database. Every admin page and action
  checks that the user really is an admin; before this work, none of them did. Pages for residents
  are refused by the server itself, not only hidden by the browser.
- **Flags.** Signed-in residents can press "Report this" on a public report (once each), and the
  misuse form can name a report. Admins can dismiss a flag or take the flagged report off the map.
- **Messages.** Contact and misuse messages are saved and appear on an admin "Messages" page, where
  they can be marked as handled.

## 5. Ratings (TB-85, TB-86)
Once a repair is approved, the resident who sent the report can rate it from 1 to 5 stars, with an
optional comment. Only that resident can rate, only once, and the rating can't be changed later.
Anyone can see a report's rating summary, but not who wrote it.

## 6. Notifications
Every time a report changes status (approved, rejected, in progress, resolved, back under review),
the resident who sent it gets a notification. Admins are notified of new reports, flags, messages and
repair photos; municipalities of reports assigned to them and of rejected repair photos.
Notifications are stored in the database, so they appear on any device, and the bell checks for
new ones every 30 seconds.

## 7. Arabic translation
Every public, resident, sign-in, admin and municipality screen can be switched to Arabic. Hand-written
translations cover the interface, the statuses and categories, city names and error messages, and a
check fails the tests if new text is added without one. What people write is translated
automatically using DeepL, a translation service:
- Interface text with no hand-written translation is translated once, saved in the database, and
  reused for every later visitor. Hand-written translations always take priority.
- Report titles and descriptions written by residents can be shown in Arabic. Text already written in
  Arabic is left as it is.
- To protect the free DeepL allowance, each visitor can only send a limited amount of new text per
  day. Text that is already saved doesn't count.

## 8. Merging with the team's work
The frontend team had added notifications, an Arabic language switch and a rating panel, and had
upgraded the project to newer versions of its main libraries (Next.js 16 and zod 4). The backend was
merged with their work and adapted to the new versions. Their notification bell and rating panel
were connected to the database, with as few changes to their screens as possible.

## 9. Testing
Every task has automated tests that use a real browser and a temporary database. They check normal
use, wrong input, access by the wrong user, and two people acting at the same moment. The tests
never touch the real database, DeepL or Gmail. The code is also checked automatically for common
mistakes (ESLint).

## 10. What is not done yet
- Municipality screens still show sample data. Real municipalities can't yet see their reports, post
  progress or upload repair photos (teammate tasks TB-77, TB-78, TB-82). Until then, real reports
  can't reach "resolved".
- The site has not yet been deployed or tested on the live hosting (Vercel) and cloud database
  (MongoDB Atlas).
- Municipality screens show Arabic interface text and dates when Arabic is selected. Their sample reports use the cached DeepL text translation; real report translation will follow the database path once the municipality API is connected.
- Sending email needs a Gmail account with an app password in the site settings.
