import { readJson, route } from "@/server/http";
import { resetPassword } from "@/server/services/password-reset";
import { resetPasswordBody } from "@/server/validation/auth";

/** Body { token, password }: sets the new password and signs out every session. */
export const POST = route(async (request) => {
  const { token, password } = resetPasswordBody.parse(await readJson(request));
  await resetPassword(token, password);
  return Response.json({});
});
