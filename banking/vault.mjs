import { createPasskeyVault } from '../assets/shared/passkey-vault.mjs';

export const { exists, hasPasskey, hasPassword, unlock, usePasskey, awaitingConfirmation, addPassword, save } =
  createPasskeyVault({ appName: 'Kontoblick', storage: 'banking.vault.v1' });
