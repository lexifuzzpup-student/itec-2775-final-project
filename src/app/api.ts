export namespace API {
    export type ErrorType = { [ key: string ]: any };

    export type ApiResponse = { status: number } & ({ content: object, error: undefined } | { content: undefined, error: ErrorType });

    export enum ApiEncodingMethod {
        JSON, SEARCH
    }

    async function apiFetch(url: URL, data: any, method: string, encodingMethod: ApiEncodingMethod): Promise<ApiResponse> {
        const headers: HeadersInit = {};
        const request: RequestInit = { method, headers };

        if(encodingMethod === ApiEncodingMethod.JSON) {
            request.body = JSON.stringify(data);
            headers["Content-Type"] = "application/json";
        } else if(encodingMethod === ApiEncodingMethod.SEARCH) {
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

    export async function get(url: string, data: Record<string, string>) {
        return await apiFetch(new URL(url, document.location.origin), data, "GET", ApiEncodingMethod.SEARCH);
    }
    export async function post(url: string | URL, data: Record<string, string>) {
        return await apiFetch(new URL(url, document.location.origin), data, "POST", ApiEncodingMethod.JSON);
    }
    export async function put(url: string | URL, data: Record<string, string>) {
        return await apiFetch(new URL(url, document.location.origin), data, "PUT", ApiEncodingMethod.JSON);
    }
    export async function del(url: string, data: Record<string, string>) {
        return await apiFetch(new URL(url, document.location.origin), data, "DELETE", ApiEncodingMethod.JSON);
    }
}