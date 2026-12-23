/** Số ví dụ để so cỡ độ lớn, không phải kết quả đo. */
export const HOST_GB = 16;
export const HOST_OS_GB = 1;
export const APP_GB = 0.25;
export const GUEST_GB = 1.5;
export const VM_BOOT_S = 30;
export const CT_START_S = 0.5;
export type Kind = 'vm' | 'ct';
export const ramOf = (k: Kind, n: number): number => HOST_OS_GB + n * (k === 'vm' ? GUEST_GB + APP_GB : APP_GB);
export const kernels = (k: Kind, n: number): number => (k === 'vm' ? n + 1 : 1);
export const maxFit = (k: Kind): number => Math.floor((HOST_GB - HOST_OS_GB) / (k === 'vm' ? GUEST_GB + APP_GB : APP_GB));
export const startOf = (k: Kind): number => (k === 'vm' ? VM_BOOT_S : CT_START_S);
