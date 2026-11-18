import { ApiError } from "@/errors";
import { NetworkResource } from "react-zod-networking";
import { FormField, useFormData } from "react-lean-forms";
import { ApiSchema } from "@/schema";
import { useNavigate } from "react-router-dom";
import { useLocalStorageJson } from "react-zod-localstorage";

export function Register() {
    const navigate = useNavigate();
    const [ _, setSession ] = useLocalStorageJson("session", ApiSchema.UnencryptedSession);

    const form = useFormData({
        username: "",
        email: "",
        password: "",
        passwordConfirm: ""
    });

    return <>
        <form
            onSubmit={async e => {
                e.preventDefault();
                form.clearErrors();
                const data = form.toJson();

                const response = await NetworkResource.post("/api/register", { data });


                if(response.error) {
                    if(response.status === 422) {
                        const { type, error } = response.error;
                        if(type === ApiError.VALIDATION) {
                            const fieldName = error.path.join(".");
                            const field = form.getField(fieldName);

                            if(field != null) {
                                field.setError(error.message ?? "Error");
                                return;
                            }
                        }
                    }

                    console.error(response);
                } else {
                    const session = ApiSchema.UnencryptedSession.parse(response.content);
                    
                    setSession(session);
                    navigate("/");
                }
            }}
        >
            <h1>Register a new account</h1>
            <FormField type="text" displayName="Username" field={form.fields.username} required />
            <FormField type="text" displayName="Email" field={form.fields.email} />
            <FormField type="text" displayName="Password" field={form.fields.password} required />
            <FormField type="text" displayName="Confirm Password" field={form.fields.passwordConfirm} required />
            <input type="submit" value="Register" />
        </form>
    </>
}