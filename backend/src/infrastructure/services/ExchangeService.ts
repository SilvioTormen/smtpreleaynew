import { Client } from '@azure/msal-node';
import * as nodemailer from 'nodemailer';
import axios from 'axios';
import { EmailMessage } from '../../domain';

export interface ExchangeConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
  fromAddress: string;
  smtpHost: string;
  smtpPort: number;
  useOAuth: boolean;
}

export interface TokenResponse {
  accessToken: string;
  refreshToken?: string;
  expiresAt: Date;
}

export class ExchangeService {
  private msalClient: Client;
  private accessToken: string | null = null;
  private tokenExpiresAt: Date | null = null;
  private smtpTransporter: nodemailer.Transporter | null = null;

  constructor(private readonly config: ExchangeConfig) {
    this.msalClient = new Client({
      auth: {
        clientId: this.config.clientId,
        clientSecret: this.config.clientSecret,
        authority: `https://login.microsoftonline.com/${this.config.tenantId}`,
      },
    });
  }

  async initialize(): Promise<void> {
    if (this.config.useOAuth) {
      await this.acquireToken();
      this.createOAuthTransporter();
    } else {
      this.createBasicTransporter();
    }
  }

  async deliverEmail(email: EmailMessage): Promise<void> {
    try {
      if (!this.smtpTransporter) {
        await this.initialize();
      }

      // Ensure token is valid for OAuth
      if (this.config.useOAuth && this.isTokenExpired()) {
        await this.acquireToken();
        this.createOAuthTransporter();
      }

      const mailOptions = this.buildMailOptions(email);
      
      const result = await this.smtpTransporter!.sendMail(mailOptions);
      
      console.log(`Email delivered via Exchange: ${result.messageId}`);
      
    } catch (error) {
      console.error('Exchange delivery error:', error);
      throw new Error(`Exchange delivery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async testConnection(): Promise<boolean> {
    try {
      if (!this.smtpTransporter) {
        await this.initialize();
      }

      if (this.config.useOAuth && this.isTokenExpired()) {
        await this.acquireToken();
      }

      const verified = await this.smtpTransporter!.verify();
      return verified;
    } catch (error) {
      console.error('Exchange connection test failed:', error);
      return false;
    }
  }

  async getMailboxInfo(): Promise<any> {
    if (!this.config.useOAuth) {
      throw new Error('Mailbox info requires OAuth authentication');
    }

    if (this.isTokenExpired()) {
      await this.acquireToken();
    }

    try {
      const response = await axios.get('https://graph.microsoft.com/v1.0/me/mailboxSettings', {
        headers: {
          'Authorization': `Bearer ${this.accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;
    } catch (error) {
      console.error('Error getting mailbox info:', error);
      throw new Error('Failed to get mailbox information');
    }
  }

  async sendTestEmail(to: string, subject = 'SMTP Relay Test'): Promise<void> {
    const testEmail = EmailMessage.create({
      messageId: this.generateMessageId(),
      from: { address: this.config.fromAddress },
      to: [{ address: to }],
      subject,
      body: 'This is a test email from SMTP Relay service.\n\nIf you received this email, the Exchange Online integration is working correctly.',
      attachments: [],
      headers: [
        { name: 'X-Mailer', value: 'SMTP Relay v2.0.0' },
        { name: 'X-Test-Email', value: 'true' },
      ],
      originalHeaders: [],
      status: 'queued' as any,
      priority: 3 as any,
      attempts: 0,
      maxAttempts: 1,
      sourceIp: 'localhost',
      size: 0,
    });

    await this.deliverEmail(testEmail);
  }

  private async acquireToken(): Promise<void> {
    try {
      const clientCredentialRequest = {
        scopes: ['https://graph.microsoft.com/.default'],
      };

      const response = await this.msalClient.acquireTokenSilent(clientCredentialRequest);
      
      if (!response) {
        const tokenResponse = await this.msalClient.acquireTokenByClientCredential(clientCredentialRequest);
        if (!tokenResponse) {
          throw new Error('Failed to acquire access token');
        }
        
        this.accessToken = tokenResponse.accessToken;
        this.tokenExpiresAt = tokenResponse.expiresOn || new Date(Date.now() + 3600000); // 1 hour default
      } else {
        this.accessToken = response.accessToken;
        this.tokenExpiresAt = response.expiresOn || new Date(Date.now() + 3600000);
      }
    } catch (error) {
      console.error('Token acquisition error:', error);
      throw new Error(`Failed to acquire access token: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private isTokenExpired(): boolean {
    if (!this.tokenExpiresAt) {
      return true;
    }
    
    // Consider token expired 5 minutes before actual expiry
    const bufferTime = 5 * 60 * 1000; // 5 minutes
    return new Date(this.tokenExpiresAt.getTime() - bufferTime) <= new Date();
  }

  private createOAuthTransporter(): void {
    this.smtpTransporter = nodemailer.createTransporter({
      host: this.config.smtpHost,
      port: this.config.smtpPort,
      secure: this.config.smtpPort === 465,
      auth: {
        type: 'OAuth2',
        user: this.config.fromAddress,
        accessToken: this.accessToken!,
      },
      tls: {
        ciphers: 'SSLv3',
        rejectUnauthorized: false, // For development - should be true in production
      },
    });
  }

  private createBasicTransporter(): void {
    // Note: Basic auth is deprecated for Exchange Online
    // This is kept for legacy support but OAuth should be preferred
    this.smtpTransporter = nodemailer.createTransporter({
      host: this.config.smtpHost,
      port: this.config.smtpPort,
      secure: this.config.smtpPort === 465,
      auth: {
        user: this.config.fromAddress,
        pass: process.env.EXCHANGE_PASSWORD || '',
      },
      tls: {
        ciphers: 'SSLv3',
        rejectUnauthorized: false,
      },
    });
  }

  private buildMailOptions(email: EmailMessage): nodemailer.SendMailOptions {
    const options: nodemailer.SendMailOptions = {
      from: {
        name: email.from.name || undefined,
        address: this.config.fromAddress, // Override from address
      },
      to: email.to.map(addr => ({
        name: addr.name || undefined,
        address: addr.address,
      })),
      subject: email.subject,
      text: email.body,
      html: email.htmlBody,
      messageId: email.messageId,
      headers: this.buildHeaders(email),
    };

    // Add CC recipients
    if (email.cc && email.cc.length > 0) {
      options.cc = email.cc.map(addr => ({
        name: addr.name || undefined,
        address: addr.address,
      }));
    }

    // Add BCC recipients
    if (email.bcc && email.bcc.length > 0) {
      options.bcc = email.bcc.map(addr => ({
        name: addr.name || undefined,
        address: addr.address,
      }));
    }

    // Add attachments
    if (email.attachments && email.attachments.length > 0) {
      options.attachments = email.attachments.map(att => ({
        filename: att.filename,
        content: att.data,
        contentType: att.contentType,
        cid: att.contentId,
        contentDisposition: att.disposition || 'attachment',
      }));
    }

    return options;
  }

  private buildHeaders(email: EmailMessage): Record<string, string> {
    const headers: Record<string, string> = {};

    // Add original headers (excluding system headers)
    const systemHeaders = new Set([
      'from', 'to', 'cc', 'bcc', 'subject', 'date', 'message-id',
      'mime-version', 'content-type', 'content-transfer-encoding',
    ]);

    for (const header of email.headers) {
      if (!systemHeaders.has(header.name.toLowerCase())) {
        headers[header.name] = header.value;
      }
    }

    // Add relay headers
    headers['X-SMTP-Relay'] = 'v2.0.0';
    headers['X-Original-From'] = email.from.address;
    
    if (email.sourceDevice) {
      headers['X-Source-Device'] = email.sourceDevice;
    }
    
    headers['X-Source-IP'] = email.sourceIp;

    return headers;
  }

  private generateMessageId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const hostname = 'smtp-relay.local';
    return `${timestamp}.${random}@${hostname}`;
  }

  getConnectionStatus(): {
    connected: boolean;
    tokenValid: boolean;
    fromAddress: string;
    useOAuth: boolean;
  } {
    return {
      connected: this.smtpTransporter !== null,
      tokenValid: this.config.useOAuth ? !this.isTokenExpired() : true,
      fromAddress: this.config.fromAddress,
      useOAuth: this.config.useOAuth,
    };
  }

  async disconnect(): Promise<void> {
    if (this.smtpTransporter) {
      this.smtpTransporter.close();
      this.smtpTransporter = null;
    }
    
    this.accessToken = null;
    this.tokenExpiresAt = null;
  }
}