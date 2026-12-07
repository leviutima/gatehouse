export type RejectionReason =
  | 'unknown_realm'
  | 'unknown_client'
  | 'unregistered_redirect_uri'
  | 'invalid_logout_request';
