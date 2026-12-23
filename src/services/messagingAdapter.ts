import { MessageQueueRecord, SmsGatewayConfig } from '../types';
import { db } from '../db/database';
import { useAppStore } from '../store/useAppStore';

export interface MessagingProvider {
  sendMessage(
    message: MessageQueueRecord
  ): Promise<{ status: MessageQueueRecord['status']; providerResponse?: string }>;
}

export function normalizeBdMobileNumber(raw?: string | null): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('8801') && digits.length === 13) return digits;
  if (digits.startsWith('01') && digits.length === 11) return digits;
  if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
  return digits;
}

class ConfiguredHttpSmsProvider implements MessagingProvider {
  constructor(private config: SmsGatewayConfig) {}

  async sendMessage(
    message: MessageQueueRecord
  ): Promise<{ status: MessageQueueRecord['status']; providerResponse?: string }> {
    if (!this.config.enabled || !this.config.apiUrl?.trim()) {
      return {
        status: 'queued' as const,
        providerResponse: 'SMS Gateway not configured — stored in local queue.',
      };
    }

    let extraParams: Record<string, string> = {};
    if (this.config.extraParamsJson?.trim()) {
      try {
        const parsed = JSON.parse(this.config.extraParamsJson);
        if (parsed && typeof parsed === 'object') {
          extraParams = parsed;
        }
      } catch {
        // ignore invalid extra JSON
      }
    }

    const payload: Record<string, string> = {
      ...extraParams,
      [this.config.toParam || 'to']: normalizeBdMobileNumber(message.contactNumber),
      [this.config.messageParam || 'message']: message.messageText,
      ...(this.config.apiKey ? { [this.config.apiKeyParam || 'api_key']: this.config.apiKey } : {}),
      ...(this.config.senderId ? { [this.config.senderIdParam || 'senderid']: this.config.senderId } : {}),
    };

    // Route through server proxy when available to avoid browser CORS errors
    const response = await fetch('/api/sms/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'BiddalokApp',
      },
      body: JSON.stringify({
        apiUrl: this.config.apiUrl.trim(),
        httpMethod: this.config.httpMethod || 'POST',
        payload,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data?.success) {
      throw new Error(data?.error || data?.providerResponse || `Gateway HTTP ${response.status}`);
    }

    return {
      status: 'provider-accepted' as const,
      providerResponse: data?.providerResponse || 'ACCEPTED',
    };
  }
}

export async function enqueueMessage(
  recipientId: string,
  contactNumber: string,
  messageText: string,
  templateId?: string
): Promise<MessageQueueRecord> {
  const newRecord: MessageQueueRecord = {
    id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`,
    recipientId,
    contactNumber: normalizeBdMobileNumber(contactNumber) || contactNumber,
    messageText,
    templateId,
    status: 'queued',
    createdAt: new Date().toISOString(),
  };

  await db.messageQueue.put(newRecord);
  return newRecord;
}

export async function processMessageQueue(overrideConfig?: SmsGatewayConfig): Promise<{
  sent: number;
  queued: number;
  failed: number;
}> {
  const smsConfig = overrideConfig || useAppStore.getState()?.smsConfig;
  const queuedMessages: MessageQueueRecord[] = await db.messageQueue
    .where('status')
    .equals('queued')
    .toArray();

  if (!smsConfig?.enabled || !smsConfig?.apiUrl?.trim()) {
    return { sent: 0, queued: queuedMessages.length, failed: 0 };
  }

  const provider = new ConfiguredHttpSmsProvider(smsConfig);
  let sent = 0;
  let failed = 0;

  for (const msg of queuedMessages) {
    try {
      msg.status = 'submitted';
      await db.messageQueue.put(msg);

      const result = await provider.sendMessage(msg);
      msg.status = result.status;
      msg.providerResponse = result.providerResponse;
      msg.updatedAt = new Date().toISOString();
      await db.messageQueue.put(msg);
      if (result.status === 'provider-accepted' || result.status === 'delivered') {
        sent += 1;
      }
    } catch (err: any) {
      msg.status = 'failed';
      msg.providerResponse = err?.message || 'Gateway request failed';
      msg.updatedAt = new Date().toISOString();
      await db.messageQueue.put(msg);
      failed += 1;
    }
  }

  return { sent, queued: 0, failed };
}

export function buildDeviceSmsLink(numbers: string[], messageText: string): string {
  const clean = numbers.map(normalizeBdMobileNumber).filter(Boolean);
  const target = clean.join(',');
  return `sms:${target}?body=${encodeURIComponent(messageText)}`;
}
