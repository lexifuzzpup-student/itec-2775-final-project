import { ApiError } from "@/errors";
import { DatabaseSchema, type ApiSchema } from "@/schema";
import { FormField, FormSubmit, useFormData } from "react-lean-forms";
import { useNavigate } from "react-router-dom";
import { NetworkResource } from "react-zod-networking";

export function JoinSpace({ user, session }: { user?: DatabaseSchema.User, session?: ApiSchema.UnencryptedSession }) {
    const navigate = useNavigate();
    const form = useFormData({
        inviteCode: ""
    })

    return (
        <div className="modal" style={{ margin: "0.5rem", padding: "0.5rem" }}>
            <p>Join a space</p>
            
            <form
                onSubmit={async event => {
                    event.preventDefault();
                    
                    const response = await NetworkResource.post("/api/space/join", {
                        data: form.toJson(),
                        authorization: session?.token
                    });

                    if(response.error) {
                        const { type, error } = response.error;

                        if(type === ApiError.VALIDATION) {
                            form.getField(error.path[0])?.setError(error.message ?? "Error");
                        } else if(type === ApiError.INVALID_INVITE) {
                            form.fields.inviteCode.setError("Invalid invite");
                        } else {
                            console.error(response);
                        }
                    } else {
                        const space = DatabaseSchema.Space.parse(response.content);
                        navigate("/space/" + space.space_id);
                    }
                }}
            >
                <FormField field={form.fields.inviteCode} displayName="Invite Code" type="text" required />
                <FormSubmit text="Join space" />
            </form>
        </div>
    )
}