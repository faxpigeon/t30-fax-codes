export interface T30Signal {
  readonly code: string;
  readonly name: string;
  readonly phase: string;
  readonly direction: 'sender_to_receiver' | 'receiver_to_sender' | 'bidirectional';
  readonly standard: string;
  readonly summary: string;
  readonly troubleshooting: string;
}

export interface FaxError {
  readonly code: string;
  readonly protocol: 'SIP' | 'T.30';
  readonly numericCode: number | null;
  readonly category: 'call_setup' | 'media_negotiation' | 'handshake' | 'page_transfer' | 'protocol' | 'network';
  readonly title: string;
  readonly retryable: boolean;
  readonly summary: string;
  readonly fix: string;
}

export interface FaxModulation {
  readonly standard: string;
  readonly role: string;
  readonly bitRatesBps: readonly number[];
  readonly notes: string;
}

export declare const T30_SIGNALS: readonly T30Signal[];
export declare const FAX_ERRORS: readonly FaxError[];
export declare const FAX_MODULATIONS: readonly FaxModulation[];

export declare function lookupSignal(code: string): T30Signal | null;
export declare function lookupError(codeOrSip: string | number): FaxError | null;
export declare function lookupModulation(standard: string): FaxModulation | null;
export declare function searchDiagnostics(query: string): {
  signals: T30Signal[];
  errors: FaxError[];
};
