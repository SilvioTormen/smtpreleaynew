import { SMTPServer, SMTPServerOptions } from 'smtp-server';
import { simpleParser } from 'mailparser';
import { EventEmitter } from 'events';
import * as net from 'net';
import * as tls from 'tls';
import { EmailMessage, EmailStatus, EmailPriority } from '../../domain';

export interface SmtpServerConfig {
  ports: number[];
  hostBindings: string[];
  maxConnections: number;
  maxMessageSize: number;
  authRequired: boolean;
  tlsRequired: boolean;
  banner: string;
  timeout: number;
  tlsOptions?: {
    key: Buffer;
    cert: Buffer;
    ca?: Buffer;
    passphrase?: string;
  };
}

export interface EmailReceivedEvent {
  email: EmailMessage;
  sourceIp: string;
  sourceDevice?: string;
}

export class SmtpServerService extends EventEmitter {
  private servers: SMTPServer[] = [];
  private isRunning = false;

  constructor(
    private readonly config: SmtpServerConfig,
    private readonly onAuthenticate?: (username: string, password: string, clientIp: string) => Promise<boolean>,
    private readonly onValidateRecipient?: (recipient: string, clientIp: string) => Promise<boolean>
  ) {
    super();
  }

  async start(): Promise<void> {
    if (this.isRunning) {
      throw new Error('SMTP server is already running');
    }

    try {
      // Create servers for each port
      for (const port of this.config.ports) {
        const isSecure = port === 465; // SMTPS port
        const server = this.createServer(port, isSecure);
        
        // Start listening
        await new Promise<void>((resolve, reject) => {
          server.listen(port, this.config.hostBindings[0] || '0.0.0.0', (err?: Error) => {
            if (err) {
              reject(err);
            } else {
              console.log(`SMTP server listening on port ${port} (${isSecure ? 'secure' : 'plain'})`);
              resolve();
            }
          });
        });

        this.servers.push(server);
      }

      this.isRunning = true;
      this.emit('started');
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    const closePromises = this.servers.map(server => 
      new Promise<void>((resolve) => {
        server.close(() => {
          resolve();
        });
      })
    );

    await Promise.all(closePromises);
    this.servers = [];
    this.isRunning = false;
    this.emit('stopped');
  }

  getStatus(): { running: boolean; ports: number[]; connections: number } {
    return {
      running: this.isRunning,
      ports: this.config.ports,
      connections: this.servers.reduce((total, server) => {
        return total + (server as any).connections || 0;
      }, 0),
    };
  }

  private createServer(port: number, isSecure: boolean): SMTPServer {
    const options: SMTPServerOptions = {
      banner: this.config.banner,
      size: this.config.maxMessageSize,
      authRequired: this.config.authRequired,
      secure: isSecure,
      
      // TLS options
      ...(this.config.tlsOptions && {
        key: this.config.tlsOptions.key,
        cert: this.config.tlsOptions.cert,
        ca: this.config.tlsOptions.ca,
        passphrase: this.config.tlsOptions.passphrase,
      }),

      // Authentication handler
      onAuth: async (auth, session, callback) => {
        if (!this.onAuthenticate) {
          return callback(null, { user: 'anonymous' });
        }

        try {
          const isValid = await this.onAuthenticate(
            auth.username,
            auth.password,
            session.remoteAddress || 'unknown'
          );

          if (isValid) {
            callback(null, { user: auth.username });
          } else {
            callback(new Error('Invalid credentials'));
          }
        } catch (error) {
          callback(error instanceof Error ? error : new Error('Authentication failed'));
        }
      },

      // Recipient validation
      onRcptTo: async (address, session, callback) => {
        if (!this.onValidateRecipient) {
          return callback();
        }

        try {
          const isValid = await this.onValidateRecipient(
            address.address,
            session.remoteAddress || 'unknown'
          );

          if (isValid) {
            callback();
          } else {
            callback(new Error(`Recipient ${address.address} rejected`));
          }
        } catch (error) {
          callback(error instanceof Error ? error : new Error('Recipient validation failed'));
        }
      },

      // Message handler
      onData: (stream, session, callback) => {
        this.handleMessage(stream, session)
          .then(() => callback())
          .catch(error => callback(error));
      },

      // Connection handler
      onConnect: (session, callback) => {
        const clientIp = session.remoteAddress || 'unknown';
        console.log(`SMTP connection from ${clientIp} on port ${port}`);
        
        this.emit('connection', {
          clientIp,
          port,
          sessionId: session.id,
        });

        callback();
      },

      // Close handler
      onClose: (session) => {
        const clientIp = session.remoteAddress || 'unknown';
        console.log(`SMTP connection closed from ${clientIp}`);
        
        this.emit('disconnection', {
          clientIp,
          sessionId: session.id,
        });
      },
    };

    const server = new SMTPServer(options);

    // Error handling
    server.on('error', (error) => {
      console.error(`SMTP server error on port ${port}:`, error);
      this.emit('error', { port, error });
    });

    return server;
  }

  private async handleMessage(stream: NodeJS.ReadableStream, session: any): Promise<void> {
    try {
      // Parse the email message
      const parsed = await simpleParser(stream, {
        skipHtmlToText: false,
        skipTextToHtml: false,
      });

      // Extract source information
      const sourceIp = session.remoteAddress || 'unknown';
      const sourceDevice = this.extractDeviceInfo(parsed.headers, sourceIp);

      // Create email message entity
      const email = EmailMessage.create({
        messageId: parsed.messageId || this.generateMessageId(),
        from: {
          address: parsed.from?.value?.[0]?.address || 'unknown@unknown.com',
          name: parsed.from?.value?.[0]?.name,
        },
        to: parsed.to?.value?.map(addr => ({
          address: addr.address,
          name: addr.name,
        })) || [],
        cc: parsed.cc?.value?.map(addr => ({
          address: addr.address,
          name: addr.name,
        })),
        bcc: parsed.bcc?.value?.map(addr => ({
          address: addr.address,
          name: addr.name,
        })),
        subject: parsed.subject || '(no subject)',
        body: parsed.text || '',
        htmlBody: parsed.html,
        attachments: parsed.attachments?.map(att => ({
          filename: att.filename || 'attachment',
          contentType: att.contentType,
          size: att.size || att.content?.length || 0,
          data: att.content || Buffer.alloc(0),
          contentId: att.cid,
          disposition: att.contentDisposition,
        })) || [],
        headers: this.extractHeaders(parsed.headers),
        originalHeaders: this.extractHeaders(parsed.headers),
        status: EmailStatus.QUEUED,
        priority: this.determinePriority(parsed.headers),
        attempts: 0,
        maxAttempts: 3,
        sourceDevice,
        sourceIp,
        size: this.calculateMessageSize(parsed),
      });

      // Emit email received event
      this.emit('emailReceived', {
        email,
        sourceIp,
        sourceDevice,
      } as EmailReceivedEvent);

    } catch (error) {
      console.error('Error processing SMTP message:', error);
      throw new Error('Failed to process message');
    }
  }

  private extractDeviceInfo(headers: any, sourceIp: string): string | undefined {
    // Try to extract device information from headers
    const userAgent = headers.get('x-mailer') || headers.get('user-agent');
    const xOriginatingIp = headers.get('x-originating-ip');
    
    if (userAgent) {
      return `${userAgent}@${sourceIp}`;
    }

    return undefined;
  }

  private extractHeaders(headers: any): Array<{ name: string; value: string }> {
    const result: Array<{ name: string; value: string }> = [];
    
    for (const [name, value] of headers) {
      result.push({
        name,
        value: Array.isArray(value) ? value.join(', ') : String(value),
      });
    }
    
    return result;
  }

  private determinePriority(headers: any): EmailPriority {
    const priority = headers.get('x-priority') || headers.get('priority');
    
    if (priority) {
      const priorityNum = parseInt(String(priority).charAt(0));
      if (priorityNum <= 2) return EmailPriority.HIGH;
      if (priorityNum >= 4) return EmailPriority.LOW;
    }
    
    return EmailPriority.NORMAL;
  }

  private calculateMessageSize(parsed: any): number {
    let size = 0;
    
    if (parsed.text) size += Buffer.byteLength(parsed.text);
    if (parsed.html) size += Buffer.byteLength(parsed.html);
    
    if (parsed.attachments) {
      for (const attachment of parsed.attachments) {
        size += attachment.size || attachment.content?.length || 0;
      }
    }
    
    return size;
  }

  private generateMessageId(): string {
    const timestamp = Date.now();
    const random = Math.random().toString(36).substr(2, 9);
    const hostname = process.env.SMTP_HOSTNAME || 'smtp-relay.local';
    return `${timestamp}.${random}@${hostname}`;
  }
}