import { useEffect } from "react";
import { useSSE } from "react-hooks-sse";
import { type NetworkJsonResourceOptions, useNetworkJsonResource } from "react-zod-networking";
import type z from "zod";

export function waitForNetworkResource<T extends z.ZodType>(options: NetworkJsonResourceOptions<T>, callback: (result: z.infer<T>) => void) {
    const networkResource = useNetworkJsonResource(options);

    useEffect(() => {
        if(networkResource.result) callback(networkResource.result);
    }, [ networkResource.result ]);
}

export function jsonSSE<T extends z.ZodType>(eventName: string, schema: T) {
    return useSSE<z.infer<T> | null>(eventName, null, {
        parser: data => schema.parse(JSON.parse(data))
    })
}