import { execSync } from 'node:child_process';
import { initTransport } from '../src/services/initTransport';
import { loadTransportPlugin } from '../src/utils/loadTransportPlugin';
import type { Configuration } from '../src/config';
import type { LoggerService } from '@tazama-lf/frms-coe-lib';
import apm from '../src/apm';

jest.mock('node:child_process', () => ({ execSync: jest.fn() }));
jest.mock('../src/utils/loadTransportPlugin');
jest.mock('../src/apm', () => ({}));
jest.mock('../src', () => ({ loggerService: { log: jest.fn(), error: jest.fn() } }));

describe('initTransport', () => {
  it.each([
    ['@tazama-lf/nats-relay-plugin@4.1.0-rc.0', '@tazama-lf/nats-relay-plugin'],
    ['@tazama-lf/nats-relay-plugin', '@tazama-lf/nats-relay-plugin'],
    ['test-plugin@1.2.3', 'test-plugin'],
    ['test-plugin', 'test-plugin'],
  ])('installs %s and imports %s', async (pluginSpec, pluginName) => {
    jest.clearAllMocks();
    const logger = { log: jest.fn(), error: jest.fn() } as unknown as LoggerService;
    const transport = { init: jest.fn().mockResolvedValue(undefined), relay: jest.fn() };
    jest.mocked(loadTransportPlugin).mockResolvedValue(transport);

    const result = await initTransport({ DESTINATION_TRANSPORT_TYPE: pluginSpec } as Configuration, logger);

    expect(execSync).toHaveBeenCalledWith(`npm install ${pluginSpec}`, { stdio: 'inherit' });
    expect(loadTransportPlugin).toHaveBeenCalledWith(pluginName, logger, apm);
    expect(transport.init).toHaveBeenCalledWith(logger, apm);
    expect(result).toBe(transport);
  });

  it('rejects a failed versioned install even when an older plugin is available', async () => {
    const pluginSpec = '@tazama-lf/nats-relay-plugin@4.1.0-rc.0';
    const installError = new Error(`Command failed: npm install ${pluginSpec}`);
    const logger = { log: jest.fn(), error: jest.fn() } as unknown as LoggerService;
    const olderPlugin = { init: jest.fn().mockResolvedValue(undefined), relay: jest.fn() };
    jest.mocked(loadTransportPlugin).mockResolvedValue(olderPlugin);
    jest.mocked(execSync).mockImplementationOnce(() => {
      throw installError;
    });

    await expect(initTransport({ DESTINATION_TRANSPORT_TYPE: pluginSpec } as Configuration, logger)).rejects.toBe(installError);

    expect(loadTransportPlugin).not.toHaveBeenCalled();
  });
});
