import { ApiError } from "@/errors";
import { useCallback, useEffect, useRef, useState } from "react";
import z, { ZodAny, ZodType } from "zod";
import { API } from "../api";

interface NetworkJsonResourceOptions<Schema> {
    url: string,
    retryInterval?: (attempt: number) => number,
    maxAttempts?: number,
    schema?: Schema,
    seamless?: boolean,
    fetchImmediately?: boolean,
    authorization?: string
}

type NetworkJsonResourceHook<Schema extends ZodType> = (
    (
        { result: z.infer<Schema>, loaded: true } |
        { result: null, loaded: false }
    ) & {
        error: API.ErrorType | null,
        reload(): Promise<boolean>
    }
);

export function useNetworkJsonResource<Schema extends ZodType = ZodAny>({
    url,
    retryInterval,
    maxAttempts,
    schema,
    fetchImmediately,
    seamless,
    authorization
}: NetworkJsonResourceOptions<Schema>): NetworkJsonResourceHook<Schema> {
    retryInterval ??= () => 5000;
    maxAttempts ??= 1;
    fetchImmediately ??= true;
    seamless ??= false;
    
    const [ loaded, setLoaded ] = useState<boolean>(false);
    const [ status, setStatus ] = useState<number | null>(null);
    const [ result, setResult ] = useState<z.infer<Schema> | null>(null);
    const [ error, setError ] = useState<API.ErrorType | null>(null);
    const attempts = useRef(0);

    const abortControllers = useRef<Set<AbortController>>(new Set);
    useEffect(() => () => {
        for(const abortController of abortControllers.current) {
            abortController.abort();
        }
        abortControllers.current.clear();
    });

    const reload = useCallback(async () => {
        console.log("reload");

        for(const abortController of abortControllers.current) {
            abortController.abort();
        }

        if(!seamless) {
            setLoaded(false);
            setResult(null);
            setError(null);
            setStatus(null);
        }

        try {
            const abortController = new AbortController;

            abortControllers.current.add(abortController);
            const response = await API.get(url, { authorization, signal: abortController.signal });
            abortControllers.current.delete(abortController)

            setStatus(response.status);
            
            if(response.error) {
                setError(response.error);
            } else {
                if(schema) {
                    setResult(schema.parse(response.content));
                } else {
                    setResult(response.content as z.infer<Schema>);
                }

                setLoaded(true);
            }
        } catch(e: any) {
            if(!(e instanceof DOMException)) {
                console.error(e);
            }

            setLoaded(false);
            setResult(null);
            setError({ type: ApiError.UNKNOWN_ERROR });
            setStatus(null);

            return false;
        }

        return true;
    }, [ seamless, url, schema, authorization ]);

    useEffect(() => {
        if(!fetchImmediately) return;

        let timeoutId: number | null = null;

        async function tryFetch() {
            attempts.current++;
            const success = await reload();

            if(success) return;

            if(attempts.current >= maxAttempts!) {
                console.error("Failed to fetch " + url + " after " + attempts.current + " attempt(s)");
                return;
            }

            const nextTimeout = retryInterval!(attempts.current);

            console.error("Failed to fetch " + url + ", retrying in " + nextTimeout + "ms");

            timeoutId = setTimeout(tryFetch, nextTimeout) as any;
        }

        tryFetch();

        return () => {
            if(timeoutId != null) clearInterval(timeoutId);
        }
    }, [ seamless, url, schema, authorization ]);

    /* @ts-ignore-error */
    return { result, loaded, reload, error };
}