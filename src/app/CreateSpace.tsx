import { ApiError } from "@/errors";
import type { ApiSchema, DatabaseSchema } from "@/schema";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { NetworkResource } from "react-zod-networking";

export function CreateSpace({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const form = useFormData({
        name: ""
    })

    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <p>Create a space</p>
            
            <form
                onSubmit={async event => {
                    event.preventDefault();
                    
                    const response = await NetworkResource.post("/api/space/create", {
                        data: form.toJson(),
                        authorization: session?.token
                    });

                    if(response.error) {
                        const { type, error } = response.error;

                        if(type === ApiError.VALIDATION) {
                            form.getField(error.path[0])?.setError(error.message ?? "Error");
                        } else {
                            console.error(response);
                        }
                    }
                }}
            >
                <FormField field={form.fields.name} displayName="Space name" type="text" required />
                <FormSubmit text="Create space" />
            </form>
        </div>
    )
}