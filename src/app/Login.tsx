import { ApiError } from "@/errors";
import { ApiSchema } from "@/schema";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { Link } from "react-router-dom";
import { NetworkResource } from "react-zod-networking";

export function Login({ onLoggedIn }: { onLoggedIn: (session: ApiSchema.UnencryptedSession) => void }) {
    const form = useFormData({
        username: "",
        password: ""
    });

    return <div className="modal">
        <form
            onSubmit={async e => {
                e.preventDefault();
                form.clearErrors();
                const data = form.toJson();

                const response = await NetworkResource.post("/api/login", { data });


                if(response.error) {
                    const { type, error } = response.error;
                    if(type === ApiError.VALIDATION) {
                        form.getField(error.path[0])?.setError(error.message ?? "Error");
                    } else if(type === ApiError.USER_NOT_FOUND) {
                        form.fields.username.setError("Cannot find username or email");
                    } else if(type === ApiError.NO_PASSWORD_SET) {
                        form.fields.password.setError("Account does not have a password set");
                    } else if(type === ApiError.INCORRECT_PASSWORD) {
                        form.fields.password.setError("Incorrect password");
                    }

                    console.error(response);
                } else {
                    const session = ApiSchema.UnencryptedSession.parse(response.content);
                    
                    onLoggedIn(session);
                }
            }}
        >
            <h1>Log into an existing account</h1>
            <FormField type="text" autoComplete="username" displayName="Username or Email" field={form.fields.username} required />
            <FormField type="password" autoComplete="current-password" displayName="Password" field={form.fields.password} required />
            <FormSubmit text="Login" />
            <p>Don't have an account? <Link to="/register">Register instead</Link></p>
        </form>
    </div>
}