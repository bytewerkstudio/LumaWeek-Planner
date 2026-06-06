/// <reference types="vite/client" />

export type NativeResult = {
  ok: boolean;
  canceled?: boolean;
  path?: string;
  data?: unknown;
};

declare global {
  interface Window {
    lumaWeek?: {
      load: () => Promise<unknown | null>;
      save: (data: unknown) => Promise<NativeResult>;
      importBackup: () => Promise<NativeResult>;
      exportBackup: (data: unknown) => Promise<NativeResult>;
      print: (settings?: unknown) => Promise<NativeResult>;
      exportPdf: (settings?: unknown) => Promise<NativeResult>;
    };
  }
}

export {};
