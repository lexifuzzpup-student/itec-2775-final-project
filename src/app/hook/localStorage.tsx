import React, { useCallback, useEffect, useMemo, useState } from "react";
import { z, type ZodType } from "zod";

// https://zod.dev/codecs?id=jsonschema#jsonschema
const jsonCodec = <T extends z.core.$ZodType>(schema: T) =>
    z.codec(z.string(), schema, {
        decode: (jsonString, ctx) => {
            try {
                return JSON.parse(jsonString);
            } catch (err: any) {
                ctx.issues.push({
                    code: "invalid_format",
                    format: "json",
                    input: jsonString,
                    message: err.message,
                });
                return z.NEVER;
            }
        },
        encode: (value) => JSON.stringify(value),
    });

interface LocalStorageListener {
    setValue: React.Dispatch<React.SetStateAction<any>>
}
const listeners = new Map<string, Set<LocalStorageListener>>;

export function useLocalStorageJson<Schema extends ZodType>(
    name: string,
    schema?: Schema
): [ z.infer<Schema> | undefined, (value: z.infer<Schema>) => void ] {
    const jsonCodecSchema = useMemo(() => jsonCodec(schema ?? z.any()), [ schema ]);

    const localStorageItem = useMemo(() => jsonCodecSchema.safeParse(localStorage.getItem(name)), [ jsonCodecSchema, name ]);
    const [ item, setItem ] = useState(localStorageItem.data);

    useEffect(() => {
        const listener: LocalStorageListener = { setValue: setItem };

        const set = listeners.getOrInsertComputed(name, () => new Set);
        set.add(listener);
        return () => void set.delete(listener);
    }, [ name ]);

    return [
        item,
        useCallback((value: z.infer<Schema>) => {
            localStorage.setItem(name, jsonCodecSchema.encode(value));
            listeners.get(name)?.forEach(({ setValue }) => setValue(value));
        }, [ name, jsonCodecSchema ])
    ]
}