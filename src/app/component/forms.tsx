import { useState, type HTMLInputAutoCompleteAttribute, type HTMLInputTypeAttribute, type ReactNode } from "react";

interface FormFieldHook {
    value: string;
    error?: string;
    setValue(value: string): void;
    setError(error?: string): void;
}

export function useFormField(defaultValue: string): FormFieldHook {
    const [ value, setValue ] = useState<string>(defaultValue);
    const [ error, setError ] = useState<string | undefined>();

    return { value, setValue, error, setError };
}

export type FormDataHook<T> = {
    getField(name: any): FormFieldHook | undefined;
    toJson(): T;
    clearErrors(): void;
    fields: Record<keyof T, FormFieldHook>;
};

export function useFormData<T extends { [ key: string ]: string }>(fields: T): FormDataHook<T> {
    const fieldHooks: Record<any, FormFieldHook> = {};

    for(const [ fieldName, defaultValue ] of Object.entries(fields)) {
        fieldHooks[fieldName] = useFormField(defaultValue);
    }

    return {
        fields: fieldHooks,
        getField: (name: any) => fieldHooks[name],
        toJson: () => {
            const json: Record<string, string> = {};
            for(const [ fieldName, hook ] of Object.entries(fieldHooks)) {
                json[fieldName] = hook.value;
            }
            return json as T;
        },
        clearErrors: () => {
            for(const hook of Object.values(fieldHooks)) {
                hook.setError();
            }
        }
    } satisfies FormDataHook<T>;
}

export interface FormFieldOptions {
    type: HTMLInputTypeAttribute;
    displayName: string;
    field: FormFieldHook;
    autoComplete?: HTMLInputAutoCompleteAttribute;
    required?: boolean;
}

export function FormField({ type, displayName, field, autoComplete, required }: FormFieldOptions) {
    const inputId = "formfield-" + crypto.randomUUID();
    const title = displayName + (required ? " (required)" : "");

    return (
        <div
            className="form-field"
            title={title}
        >
            <label
                htmlFor={inputId}
                className={required ? "required" : undefined}
                title={title}
            >
                {displayName}
            </label>
            <input id={inputId}
                type={type}
                value={field.value}
                autoComplete={autoComplete}
                required={required}
                onChange={(event) => field.setValue(event.target.value)}
                className={ field.error && "error" } 
                title={title} />
            <span className="error">
                {field.error ?? ""}
            </span>
        </div>
    );
}

export function FormRow({ children }: { children: ReactNode }) {
    return <div className="form-row">{ children }</div>
}

export function FormSubmit({ text }: { text?: string }) {
    return <input type="submit" value={ text ?? "Submit" } />
}