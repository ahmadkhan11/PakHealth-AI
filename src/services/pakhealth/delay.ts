import { appConfig } from 'src/config/env';

export function delay(ms = 450) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

export async function withMock<T>(work: () => T | Promise<T>): Promise<T> {
  await delay();
  if (!appConfig.enableMockData) {
    throw new Error('Mock data is turned off, and this demo has no live API connected.');
  }
  return work();
}
