/** Messages for the `?error=` Auth.js (and /continue) put on the login pages. */
export function signInError(code: string | null | undefined): { title: string; message?: string } | null {
  switch (code) {
    case undefined:
    case null:
    case "":
      return null;
    case "EmailNotVerified":
      return { title: "We couldn't sign you in.", message: "Use a Google account with a verified email address." };
    case "AccountConflict":
      return { title: "This email is linked to another Google account.", message: "Sign in with the Google account you used before, or contact us." };
    case "NotStaff":
      return { title: "This Google account is not a moderator account.", message: "Residents log in from the public site. Ask an admin to add you as staff." };
    case "DemoLogin":
      return { title: "Wrong demo username or password." };
    default:
      return { title: "We couldn't sign you in with Google.", message: "Please try again." };
  }
}
