export namespace API {
    export type ErrorType = { [ key: string ]: any };

    export type ApiResponse = { status: number } & ({ content: object, error: undefined } | { content: undefined, error: ErrorType });

    export enum ApiEncodingMethod {
        JSON, SEARCH
    }

    export interface FetchOptions {
        data?: object;
        method: string;
        encodingMethod: ApiEncodingMethod;
        authorization?: string;
        signal?: AbortSignal;
    }

    async function apiFetch(url: URL, options: FetchOptions): Promise<ApiResponse> {
        const headers: HeadersInit = {};
        const request: RequestInit = { method: options.method, headers };

        const data = options.data ?? {};

        if(options.authorization != null) {
            headers["Authorization"] = options.authorization;
        }

        if(options.encodingMethod === ApiEncodingMethod.JSON) {
            request.body = JSON.stringify(data);
            headers["Content-Type"] = "application/json";
        } else if(options.encodingMethod === ApiEncodingMethod.SEARCH) {
            for(const [ key, value ] of Object.entries(data)) {
                if(value === undefined) continue;

                if(typeof value != "object") {
                    url.searchParams.set(key, value as any);
                } else {
                    url.searchParams.set(key, JSON.stringify(value));
                }
            }
        }

        const response = await fetch(url, request);

        if(response.ok) {
            return {
                status: response.status,
                error: undefined,
                content: await response.json()
            };
        } else {
            try {
                return {
                    status: response.status,
                    error: await response.json(),
                    content: undefined
                };
            } catch(e) {
                return {
                    status: response.status,
                    error: { message: "Failed to parse error response", cause: e },
                    content: undefined
                };
            }
        }
    }

    export interface WrappedFetchOptions {
        data?: object;
        authorization?: string;
        signal?: AbortSignal;
    }

    export async function get(url: string, options: WrappedFetchOptions = {}) {
        return await apiFetch(
            new URL(url, document.location.origin),
            {
                ...options,
                method: "GET",
                encodingMethod: ApiEncodingMethod.SEARCH
            }
        );
    }
    export async function post(url: string | URL, options: WrappedFetchOptions = {}) {
        return await apiFetch(
            new URL(url, document.location.origin),
            {
                ...options,
                method: "POST",
                encodingMethod: ApiEncodingMethod.JSON
            }
        );
    }
    export async function put(url: string | URL, options: WrappedFetchOptions = {}) {
        return await apiFetch(
            new URL(url, document.location.origin),
            {
                ...options,
                method: "PUT",
                encodingMethod: ApiEncodingMethod.JSON
            }
        );
    }
    export async function del(url: string, options: WrappedFetchOptions = {}) {
        return await apiFetch(
            new URL(url, document.location.origin),
            {
                ...options,
                method: "DELETE",
                encodingMethod: ApiEncodingMethod.JSON
            }
        );
    }
}