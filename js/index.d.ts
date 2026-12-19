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

export interface T30Timer {
  readonly code: string;
  readonly name: string;
  readonly phase: string;
  readonly durationSeconds: string;
  readonly standard: string;
  readonly summary: string;
  readonly troubleshooting: string;
}

export interface T38SdpAttribute {
  readonly attribute: string;
  readonly standard: string;
  readonly recommendedDefault: string;
  readonly allowedValues: readonly string[];
  readonly summary: string;
  readonly pitfall: string;
}

export interface TranscriptAnalysis {
  outcome:
    | 'delivered'
    | 'failed_media_negotiation'
    | 'failed_call_setup'
    | 'failed_network'
    | 'failed_handshake'
    | 'failed_page_transfer'
    | 'aborted_mid_session'
    | 'inconclusive';
  retryable: boolean | null;
  diagnosis: string;
  phasesReached: string[];
  signalSequence: string[];
  signals: T30Signal[];
  sipErrors: FaxError[];
  timers: T30Timer[];
  recommendations: string[];
}

export declare const T30_SIGNALS: readonly T30Signal[];
export declare const FAX_ERRORS: readonly FaxError[];
export declare const FAX_MODULATIONS: readonly FaxModulation[];
export declare const T30_TIMERS: readonly T30Timer[];
export declare const T38_SDP_ATTRIBUTES: readonly T38SdpAttribute[];

export declare function lookupSignal(code: string): T30Signal | null;
export declare function lookupError(codeOrSip: string | number): FaxError | null;
export declare function lookupModulation(standard: string): FaxModulation | null;
export declare function lookupTimer(code: string): T30Timer | null;
export declare function lookupT38Attribute(attribute: string): T38SdpAttribute | null;
export declare function searchDiagnostics(query: string): {
  signals: T30Signal[];
  errors: FaxError[];
  timers: T30Timer[];
  t38Attributes: T38SdpAttribute[];
};
export declare function analyzeTranscript(logText: string): TranscriptAnalysis;
