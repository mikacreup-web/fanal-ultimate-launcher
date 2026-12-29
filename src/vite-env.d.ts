/// <reference types="vite/client" />

interface StudioNative {
  invoke: (channel: string, ...args: unknown[]) => Promise<any>;
  on: (channel: string, cb: (payload: any) => void) => () => void;
}

interface Window {
  studio?: StudioNative;
}
