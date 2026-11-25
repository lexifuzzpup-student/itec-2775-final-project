export type Comparator<T> = (a: T, b: T) => boolean;
export interface ArrayInserter<T> {
    insert(values: T[], value: T): T[];
    remove(values: T[], value: T): T[];
}

export class SortedArrayInserter<T> implements ArrayInserter<T> {
    public readonly isSortedAfter: Comparator<T>;
    public readonly isEqual: Comparator<T>;

    constructor(options: { isSortedAfter: Comparator<T>, isEqual: Comparator<T> }) {
        this.isSortedAfter = options.isSortedAfter;
        this.isEqual = options.isEqual;
    }

    public insert(values: T[], value: T) {
        const index = values.findIndex(otherValue => this.isSortedAfter(otherValue, value));

        if(index === 0) return [value].concat(values);
        if(index === -1) return values.concat(value);
        else return values.toSpliced(index, 0, value);
    }

    public remove(values: T[], value: T) {
        const index = values.findIndex(otherValue => this.isEqual(otherValue, value));
        
        if(index === -1) return values;
        return values.toSpliced(index, 1);
    }
}