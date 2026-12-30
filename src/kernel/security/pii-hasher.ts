import crypto from 'crypto';

/**
 * Immutable Privacy Constraint Alpha: Zero-State PII Persistence
 *
 * Cryptographic hashing function for PII anonymization:
 *   H = SHA-256(PII || Salt_daily)
 */
class PIIHasher {
  private getDailySalt(): string {
    const secret =
      process.env.PII_HASH_SALT_SECRET?.trim() ||
      process.env.TURNSTILE_SECRET_KEY?.trim();

    if (!secret) {
      throw new Error(
        'Fail-closed: PII_HASH_SALT_SECRET (or TURNSTILE_SECRET_KEY) must be configured'
      );
    }

    const now = new Date();
    const dateString = now.toISOString().split('T')[0]; // YYYY-MM-DD
    return crypto
      .createHash('sha256')
      .update(`${dateString}:${secret}`)
      .digest('hex')
      .substring(0, 32);
  }

  /**
   * Anonymize PII using SHA-256 with daily rotation (64-char hex)
   */
  hashPII(pii: string): string {
    const salt = this.getDailySalt();
    return crypto
      .createHash('sha256')
      .update(`${pii}${salt}`)
      .digest('hex');
  }

  /**
   * Anonymize IPv4/IPv6 addresses into a 43-character base64url SHA-256 digest
   * preserving full 256-bit entropy within `@db.VarChar(45)` columns.
   */
  hashIpForStorage(ip: string): string {
    const hexDigest = this.hashPII(ip.trim() || '0.0.0.0');
    return Buffer.from(hexDigest, 'hex').toString('base64url');
  }

  /**
   * Verify that a hash matches the given PII in constant time
   */
  verifyPIIHash(pii: string, hash: string): boolean {
    const expected = Buffer.from(this.hashPII(pii), 'utf8');
    const actual = Buffer.from(hash, 'utf8');
    if (expected.length !== actual.length) {
      return false;
    }
    return crypto.timingSafeEqual(expected, actual);
  }
}

export const piiHasher = new PIIHasher();
export type { PIIHasher };
