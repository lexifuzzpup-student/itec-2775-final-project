import Elysia from "elysia";
import z from "zod";
import { ApiError } from "./errors";

export default new Elysia({ name: "api" })
    .onError(({ code, error }) => {
        if(code == "VALIDATION") {
            return Response.json({ type: ApiError.VALIDATION, error: error.messageValue }, { status: 422 })
        }
    })
    .post("/register", async req => {
        return Response.json({ success: true });
    }, {
        body: z.object({
            username: z.string().trim().min(4, "Must be at least 4 characters").max(50, "Cannot be over 50 characters"),
            email: z.email("Must be a valid email").or(z.literal("")).optional(),
            password: z.string().trim().min(4, "Must be at least 4 characters"),
            passwordConfirm: z.string().trim().min(4, "Must be at least 4 characters"),
        })
    })