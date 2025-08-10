import { EmailMessage } from '../entities/EmailMessage';
import { Email } from '../value-objects/Email';

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
}

export class EmailValidationService {
  validate(email: EmailMessage): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Validate from address
    try {
      new Email(email.from.address);
    } catch (error) {
      errors.push(`Invalid from address: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }

    // Validate to addresses
    if (email.to.length === 0) {
      errors.push('At least one recipient is required');
    }

    for (const recipient of email.to) {
      try {
        new Email(recipient.address);
      } catch (error) {
        errors.push(`Invalid to address ${recipient.address}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Validate CC addresses
    if (email.cc) {
      for (const recipient of email.cc) {
        try {
          new Email(recipient.address);
        } catch (error) {
          errors.push(`Invalid CC address ${recipient.address}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    }

    // Validate BCC addresses
    if (email.bcc) {
      for (const recipient of email.bcc) {
        try {
          new Email(recipient.address);
        } catch (error) {
          errors.push(`Invalid BCC address ${recipient.address}: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
      }
    }

    // Validate subject
    if (!email.subject.trim()) {
      warnings.push('Email has no subject');
    }

    if (email.subject.length > 998) {
      errors.push('Subject line too long (max 998 characters)');
    }

    // Validate body
    if (!email.body.trim() && !email.htmlBody?.trim() && email.attachments.length === 0) {
      warnings.push('Email has no content');
    }

    // Validate message size
    if (email.size > 25 * 1024 * 1024) { // 25MB
      errors.push('Email exceeds maximum size limit (25MB)');
    }

    // Validate attachments
    for (const attachment of email.attachments) {
      if (!attachment.filename.trim()) {
        errors.push('Attachment missing filename');
      }

      if (attachment.size > 10 * 1024 * 1024) { // 10MB per attachment
        warnings.push(`Attachment ${attachment.filename} is large (${Math.round(attachment.size / 1024 / 1024)}MB)`);
      }

      // Check for potentially dangerous file types
      const dangerousExtensions = ['.exe', '.bat', '.com', '.scr', '.pif', '.cmd'];
      const extension = attachment.filename.toLowerCase().substring(attachment.filename.lastIndexOf('.'));
      
      if (dangerousExtensions.includes(extension)) {
        warnings.push(`Attachment ${attachment.filename} has potentially dangerous file type`);
      }
    }

    // Validate headers
    for (const header of email.headers) {
      if (!header.name.trim()) {
        errors.push('Header missing name');
      }

      if (header.name.includes(' ') || header.name.includes('\n') || header.name.includes('\r')) {
        errors.push(`Invalid header name: ${header.name}`);
      }

      if (header.value.includes('\n') && !header.value.includes('\r\n\t') && !header.value.includes('\r\n ')) {
        errors.push(`Invalid header value format: ${header.name}`);
      }
    }

    // Check for required headers
    const requiredHeaders = ['Message-ID', 'Date', 'From'];
    for (const required of requiredHeaders) {
      const hasHeader = email.headers.some(h => 
        h.name.toLowerCase() === required.toLowerCase()
      );
      
      if (!hasHeader) {
        warnings.push(`Missing recommended header: ${required}`);
      }
    }

    // Validate total recipients count
    const totalRecipients = email.getAllRecipients().length;
    if (totalRecipients > 100) {
      warnings.push(`Large number of recipients (${totalRecipients})`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  validateRecipientList(recipients: string[]): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    if (recipients.length === 0) {
      errors.push('Recipient list is empty');
    }

    const uniqueRecipients = new Set<string>();
    for (const recipient of recipients) {
      try {
        const email = new Email(recipient);
        const address = email.getValue();
        
        if (uniqueRecipients.has(address)) {
          warnings.push(`Duplicate recipient: ${address}`);
        } else {
          uniqueRecipients.add(address);
        }
      } catch (error) {
        errors.push(`Invalid recipient address ${recipient}: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
    };
  }

  isSpamLike(email: EmailMessage): boolean {
    let spamScore = 0;

    // Check subject for spam indicators
    const spamSubjectWords = [
      'urgent', 'winner', 'congratulations', 'free', 'offer', 
      'limited time', 'act now', 'guaranteed', '$$$', '!!!'
    ];
    
    const subject = email.subject.toLowerCase();
    for (const word of spamSubjectWords) {
      if (subject.includes(word)) {
        spamScore += 1;
      }
    }

    // Check for excessive capitalization
    const capsRatio = (email.subject.match(/[A-Z]/g) || []).length / email.subject.length;
    if (capsRatio > 0.6) {
      spamScore += 2;
    }

    // Check for excessive exclamation marks
    const exclamationCount = (email.subject.match(/!/g) || []).length;
    if (exclamationCount > 3) {
      spamScore += 1;
    }

    // Check body content
    const body = email.body.toLowerCase();
    const spamBodyWords = [
      'viagra', 'cialis', 'pharmacy', 'casino', 'lottery',
      'inheritance', 'nigerian prince', 'million dollars'
    ];

    for (const word of spamBodyWords) {
      if (body.includes(word)) {
        spamScore += 3;
      }
    }

    // Check for suspicious links
    const urlRegex = /https?:\/\/[^\s]+/gi;
    const urls = email.body.match(urlRegex) || [];
    const htmlUrls = email.htmlBody?.match(urlRegex) || [];
    const totalUrls = [...urls, ...htmlUrls].length;

    if (totalUrls > 5) {
      spamScore += 2;
    }

    // Check for suspicious domains
    const suspiciousDomains = ['.tk', '.ml', '.ga', '.cf'];
    for (const url of [...urls, ...htmlUrls]) {
      for (const domain of suspiciousDomains) {
        if (url.includes(domain)) {
          spamScore += 2;
        }
      }
    }

    return spamScore >= 5;
  }
}