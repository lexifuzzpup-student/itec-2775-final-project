import { ApiError } from "@/errors";
import { API } from "./api";
import { FormField, useFormData } from "./component/forms"
import { ApiSchema } from "@/schema";
import { useNavigate } from "react-router-dom";
import { useLocalStorageJson } from "./hook/localStorage";

export function Login() {
    const navigate = useNavigate();
    const [ _, setSession ] = useLocalStorageJson("session", ApiSchema.UnencryptedSession);

    const form = useFormData({
        username: "",
        password: ""
    });

    return <>
        <form
            onSubmit={async e => {
                e.preventDefault();
                form.clearErrors();
                const data = form.toJson();

                const response = await API.post("/api/login", { data });


                if(response.error) {
                    const { type, error } = response.error;
                    if(type === ApiError.VALIDATION) {
                        const fieldName = error.path.join(".");
                        const field = form.getField(fieldName);

                        if(field != null) {
                            field.setError(error.message ?? "Error");
                            return;
                        }
                    } else if(type === ApiError.USER_NOT_FOUND) {
                        form.fields.username.setError("Cannot find username or email");
                        return;
                    } else if(type === ApiError.NO_PASSWORD_SET) {
                        form.fields.password.setError("Account does not have a password set");
                        return;
                    } else if(type === ApiError.INCORRECT_PASSWORD) {
                        form.fields.password.setError("Incorrect password");
                        return;
                    }

                    console.error(response);
                } else {
                    const session = ApiSchema.UnencryptedSession.parse(response.content);
                    
                    setSession(session);
                    navigate("/");
                }
            }}
        >
            <h1>Log into an existing account</h1>
            <FormField type="text" displayName="Username or Email" field={form.fields.username} required />
            <FormField type="text" displayName="Password" field={form.fields.password} required />
            <input type="submit" value="Login" />
        </form>
    </>
}