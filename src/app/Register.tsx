import { ApiError } from "@/errors";
import { ApiSchema } from "@/schema";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { Link } from "react-router-dom";
import { NetworkResource } from "react-zod-networking";

export function Register({ onRegistered }: { onRegistered: (session: ApiSchema.UnencryptedSession) => void }) {
    const form = useFormData({
        username: "",
        email: "",
        password: "",
        passwordConfirm: ""
    });

    return <div className="modal">
        <form
            onSubmit={async e => {
                e.preventDefault();
                form.clearErrors();
                const data = form.toJson();

                if(data.password != data.passwordConfirm) {
                    form.fields.passwordConfirm.setError("Passwords do not match");
                    return;
                }

                const response = await NetworkResource.post("/api/register", { data });

                if(response.error) {
                    const { type, error } = response.error;

                    if(type === ApiError.VALIDATION) {
                        form.getField(error.path[0])?.setError(error.message ?? "Error");
                    } else if(type === ApiError.USERNAME_TAKEN) {
                        form.fields.username.setError("Username taken");
                    } else if(type === ApiError.EMAIL_TAKEN) {
                        form.fields.email.setError("Email taken");
                    } else {
                        console.error(response);
                    }
                } else {
                    const session = ApiSchema.UnencryptedSession.parse(response.content);
                    
                    onRegistered(session);
                }
            }}
        >
            <h1>Register a new account</h1>
            <FormField type="text" autoComplete="username" displayName="Username" field={form.fields.username} required />
            <FormField type="text" autoComplete="email" displayName="Email" field={form.fields.email} />
            <FormField type="password" autoComplete="new-password" displayName="Password" field={form.fields.password} required />
            <FormField type="password" autoComplete="new-password" displayName="Confirm Password" field={form.fields.passwordConfirm} required />
            <FormSubmit text="Register" />
            <p>Already have an account? <Link to="/login">Log in instead</Link></p>
        </form>
    </div>
}