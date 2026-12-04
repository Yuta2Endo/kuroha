import { Injectable } from '@nestjs/common';

const SIGNATURES = ['EICAR-STANDARD-ANTIVIRUS-TEST-FILE', '<script', '<?php', '<html', '#!/bin/'];

export type ScanResult = { safe: true } | { safe: false; reason: string };

@Injectable()
export class MediaScannerService {
  scan(buffer: Buffer): ScanResult {
    const head = buffer.subarray(0, Math.min(buffer.length, 512 * 1024)).toString('latin1');
    for (const signature of SIGNATURES) {
      if (head.includes(signature)) {
        return { safe: false, reason: 'MALWARE_SIGNATURE' };
      }
    }
    return { safe: true };
  }
}
