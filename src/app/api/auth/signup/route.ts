import { HttpError } from "@/server/http/http-error";
import { readBody, route } from "@/server/http/routes";
import { createUser } from "@/server/services/users";

export const POST = route(async ({ req }) => {
  const { email, password, name } = await readBody(req);

  if (process.env.DISABLE_SIGNUP === "true") {
    throw new HttpError(403, "Signup is disabled on this deployment.");
  }
  if (!email || !password) {
    throw new HttpError(400, "Email and password are required");
  }

  const user = await createUser({ email, password, name });
  if (!user) throw new HttpError(409, "An account with this email already exists");

  return { id: user.id, email: user.email };
});
