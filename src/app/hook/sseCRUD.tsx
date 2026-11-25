import { useCallback, useEffect } from "react";
import type { ArrayInserter } from "../arrayInserter";

export interface SSECRUDOptions<T> {
    inserter: ArrayInserter<T>,
    set: React.Dispatch<React.SetStateAction<T[]>>
    add?: T | null,
    remove?: T | null,
    update?: T | null,
    filter?: (value: T) => boolean,
    postAdd?: (value: T) => void,
    postRemove?: (value: T) => void,
    postUpdate?: (value: T) => void,
}

export interface SSECRUDHook<T> {
    add(value: T): void;
    remove(value: T): void;
}
export function useSSECRUD<T>(options: SSECRUDOptions<T>): SSECRUDHook<T> {
    const add = useCallback((value: T) => {
        options.set(list => options.inserter.insert(list, value));
        options.postAdd?.(value);
    }, [ options.inserter, options.add ]);

    useEffect(() => {
        if(options.add != null && options.filter?.(options.add) === true) add(options.add);
    }, [ options.add ]);

    const remove = useCallback((value: T) => {
        options.set(list => options.inserter.remove(list, value));
        options.postRemove?.(value);
    }, [ options.inserter, options.add ]);
    
    useEffect(() => {
        if(options.remove != null && options.filter?.(options.remove) === true) remove(options.remove);
    }, [ options.remove ]);

    return { add, remove };
}