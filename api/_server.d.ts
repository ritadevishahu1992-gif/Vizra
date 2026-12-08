import type { Express } from 'express';

export declare function getVercelApp(): Promise<Express>;
export declare function startServer(): Promise<void>;
