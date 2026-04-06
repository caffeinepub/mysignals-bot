import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface Signal {
    id: bigint;
    rrr: number;
    status: Status;
    direction: Direction;
    timeframe: string;
    takeProfit: number;
    createdAt: Time;
    pair: string;
    stopLoss: number;
    entryPrice: number;
}
export type Time = bigint;
export interface Summary {
    paperProfit: number;
    totalSignals: bigint;
    activeSignals: bigint;
}
export enum Direction {
    buy = "buy",
    sell = "sell"
}
export enum Status {
    active = "active",
    inactive = "inactive"
}
export interface backendInterface {
    getAllSignals(): Promise<Array<Signal>>;
    getTodaySummary(): Promise<Summary>;
    toggleSignalStatus(id: bigint): Promise<void>;
}
