import { detectInMessages } from '../core/detectors';
import type { ConversationMessage, DetectionResult } from '../core/types';

export interface DetectionWorkerRequest {
  requestId: number;
  messages: ConversationMessage[];
}

export interface DetectionWorkerResponse {
  requestId: number;
  result: DetectionResult;
}

self.addEventListener('message', (event: MessageEvent<DetectionWorkerRequest>) => {
  const { requestId, messages } = event.data;
  const result = detectInMessages(messages);
  const response: DetectionWorkerResponse = { requestId, result };
  self.postMessage(response);
});
